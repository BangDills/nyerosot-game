import { DurableObject } from 'cloudflare:workers';
import GameCoreModule from '../shared/game-core.js';

const GC = GameCoreModule?.default || GameCoreModule;

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TICK_HZ = 30;
const TICK_DT = 1 / TICK_HZ;
const BOT_NAMES = ['Bot Udin', 'Bot Siti', 'Bot Budi', 'Bot Rina'];
const DIR_TTL_MS = 20 * 60 * 1000;

function makeRoomCode() {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

function makePlayerId() {
  return `p_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;
}

function sanitizeName(raw, fallback) {
  const cleaned = String(raw || '').replace(/[^\w\s\-'.]/g, '').trim().slice(0, 14);
  return cleaned || fallback;
}

function sanitizeRoomName(raw, fallback) {
  const cleaned = String(raw || '').replace(/[^\w\s\-'.,!()]/g, '').trim().slice(0, 22);
  return cleaned || fallback;
}

function sendJson(ws, payload) {
  try {
    ws.send(JSON.stringify(payload));
  } catch (_e) {
    // Ignore send errors on closing sockets
  }
}

function wsErrorResponse(message) {
  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);
  server.accept();
  sendJson(server, { type: 'error', message });
  try {
    server.close(1000, 'error');
  } catch (_e) {
    // Ignore close errors
  }
  return new Response(null, { status: 101, webSocket: client });
}

function corsJson(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Cache-Control': 'no-store'
    }
  });
}

function normalizeGameMode(raw) {
  return raw === 'coop' ? 'coop' : 'ffa';
}

function normalizeMapId(raw) {
  return raw === 'ice_wall' ? 'ice_wall' : 'normal';
}

function pickAutoTeam(membersMap) {
  let blueCount = 0;
  for (const m of membersMap.values()) {
    if (m.team !== 'red') blueCount += 1;
  }
  return blueCount < 2 ? 'blue' : 'red';
}

function rebalanceTeams(membersMap) {
  let blueCount = 0;
  let redCount = 0;
  for (const m of membersMap.values()) {
    let t = m.team === 'red' ? 'red' : 'blue';
    if (t === 'blue' && blueCount >= 2) t = 'red';
    else if (t === 'red' && redCount >= 2) t = 'blue';
    m.team = t;
    if (t === 'blue') blueCount += 1;
    else redCount += 1;
  }
}

function buildPlayerDefs(membersMap, fillBots, gameMode) {
  const mode = normalizeGameMode(gameMode);
  const defs = [];
  const usedRiders = new Set();
  const usedMounts = new Set();

  for (const m of membersMap.values()) {
    usedRiders.add(m.riderId);
    usedMounts.add(m.mountId);
    defs.push({
      id: m.id,
      name: m.name,
      riderId: m.riderId,
      mountId: m.mountId,
      team: mode === 'coop' ? (m.team === 'red' ? 'red' : 'blue') : null,
      isBot: false
    });
  }

  if (fillBots) {
    const availRiders = GC.RIDER_IDS.filter((id) => !usedRiders.has(id));
    const availMounts = GC.MOUNT_IDS.filter((id) => !usedMounts.has(id));
    let botIdx = 0;
    if (mode === 'coop') {
      const counts = { blue: 0, red: 0 };
      for (const d of defs) {
        counts[d.team === 'red' ? 'red' : 'blue'] += 1;
      }
      for (const teamId of ['blue', 'red']) {
        while (counts[teamId] < 2) {
          const rId = availRiders.length ? availRiders.shift() : GC.RIDER_IDS[defs.length % GC.RIDER_IDS.length];
          const mId = availMounts.length ? availMounts.shift() : GC.MOUNT_IDS[defs.length % GC.MOUNT_IDS.length];
          defs.push({
            id: `bot_${botIdx + 1}`,
            name: BOT_NAMES[botIdx % BOT_NAMES.length],
            riderId: rId,
            mountId: mId,
            team: teamId,
            isBot: true
          });
          counts[teamId] += 1;
          botIdx += 1;
        }
      }
    } else {
      while (defs.length < GC.MAX_PLAYERS) {
        const rId = availRiders.length ? availRiders.shift() : GC.RIDER_IDS[defs.length % GC.RIDER_IDS.length];
        const mId = availMounts.length ? availMounts.shift() : GC.MOUNT_IDS[defs.length % GC.MOUNT_IDS.length];
        defs.push({
          id: `bot_${botIdx + 1}`,
          name: BOT_NAMES[botIdx % BOT_NAMES.length],
          riderId: rId,
          mountId: mId,
          team: null,
          isBot: true
        });
        botIdx += 1;
      }
    }
  }

  if (mode === 'coop') {
    const hasBlue = defs.some((d) => d.team === 'blue');
    const hasRed = defs.some((d) => d.team === 'red');
    if (!hasBlue || !hasRed) {
      return null;
    }
  }
  return defs;
}

export class RoomDirectory extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.env = env;
    this.rooms = {};

    this.ctx.blockConcurrencyWhile(async () => {
      const stored = await this.ctx.storage.get('rooms');
      if (stored && typeof stored === 'object') {
        this.rooms = stored;
      }
    });
  }

  pruneStale() {
    const now = Date.now();
    let changed = false;
    for (const [code, info] of Object.entries(this.rooms)) {
      if (!info || info.playerCount <= 0 || now - (info.updatedAt || 0) > DIR_TTL_MS) {
        delete this.rooms[code];
        changed = true;
      }
    }
    return changed;
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/upsert') {
      let body;
      try {
        body = await request.json();
      } catch (_e) {
        return new Response('bad json', { status: 400 });
      }
      if (!body || !body.code) return new Response('missing code', { status: 400 });
      this.pruneStale();
      const code = String(body.code).toUpperCase().slice(0, 4);
      const playerCount = Math.max(0, Number(body.playerCount) || 0);
      if (playerCount <= 0) {
        delete this.rooms[code];
      } else {
        this.rooms[code] = {
          code,
          roomName: sanitizeRoomName(body.roomName, `Room ${body.hostName || code}`),
          hostName: sanitizeName(body.hostName, 'Host'),
          playerCount,
          maxPlayers: Number(body.maxPlayers) || GC.MAX_PLAYERS,
          status: body.status === 'playing' ? 'playing' : 'lobby',
          updatedAt: Number(body.updatedAt) || Date.now()
        };
      }
      await this.ctx.storage.put('rooms', this.rooms);
      return corsJson({ ok: true });
    }

    if (request.method === 'POST' && url.pathname === '/remove') {
      let body;
      try {
        body = await request.json();
      } catch (_e) {
        return new Response('bad json', { status: 400 });
      }
      const code = body && body.code ? String(body.code).toUpperCase().slice(0, 4) : '';
      if (code && this.rooms[code]) {
        delete this.rooms[code];
        await this.ctx.storage.put('rooms', this.rooms);
      }
      return corsJson({ ok: true });
    }

    if (request.method === 'GET' && url.pathname === '/list') {
      if (this.pruneStale()) {
        await this.ctx.storage.put('rooms', this.rooms);
      }
      const list = Object.values(this.rooms).sort((a, b) => {
        if (a.status !== b.status) return a.status === 'lobby' ? -1 : 1;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
      return corsJson({ rooms: list });
    }

    return new Response('Not found', { status: 404 });
  }
}

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.env = env;
    this.members = new Map();
    this.meta = null;
    this.world = null;
    this.tickInterval = null;
    this.lastTickAt = 0;
    this.slotCounter = 0;
    this.dirRooms = null;

    this.ctx.blockConcurrencyWhile(async () => {
      await this.rehydrate();
    });
  }

  async ensureDirLoaded() {
    if (this.dirRooms === null) {
      const stored = await this.ctx.storage.get('dir_rooms');
      this.dirRooms = stored && typeof stored === 'object' ? stored : {};
    }
  }

  pruneDirStale() {
    const now = Date.now();
    let changed = false;
    for (const [code, info] of Object.entries(this.dirRooms)) {
      if (!info || info.playerCount <= 0 || now - (info.updatedAt || 0) > DIR_TTL_MS) {
        delete this.dirRooms[code];
        changed = true;
      }
    }
    return changed;
  }

  async handleDirectoryFetch(request, url) {
    if (request.method === 'POST' && url.pathname === '/__dir/upsert') {
      let body;
      try {
        body = await request.json();
      } catch (_e) {
        return new Response('bad json', { status: 400 });
      }
      if (!body || !body.code) return new Response('missing code', { status: 400 });
      await this.ensureDirLoaded();
      this.pruneDirStale();
      const code = String(body.code).toUpperCase().slice(0, 4);
      const playerCount = Math.max(0, Number(body.playerCount) || 0);
      if (playerCount <= 0) {
        delete this.dirRooms[code];
      } else {
        this.dirRooms[code] = {
          code,
          roomName: sanitizeRoomName(body.roomName, `Room ${body.hostName || code}`),
          hostName: sanitizeName(body.hostName, 'Host'),
          playerCount,
          maxPlayers: Number(body.maxPlayers) || GC.MAX_PLAYERS,
          gameMode: normalizeGameMode(body.gameMode),
          mapId: normalizeMapId(body.mapId),
          status: body.status === 'playing' ? 'playing' : 'lobby',
          updatedAt: Number(body.updatedAt) || Date.now()
        };
      }
      await this.ctx.storage.put('dir_rooms', this.dirRooms);
      return corsJson({ ok: true });
    }

    if (request.method === 'POST' && url.pathname === '/__dir/remove') {
      let body;
      try {
        body = await request.json();
      } catch (_e) {
        return new Response('bad json', { status: 400 });
      }
      await this.ensureDirLoaded();
      const code = body && body.code ? String(body.code).toUpperCase().slice(0, 4) : '';
      if (code && this.dirRooms[code]) {
        delete this.dirRooms[code];
        await this.ctx.storage.put('dir_rooms', this.dirRooms);
      }
      return corsJson({ ok: true });
    }

    if (request.method === 'GET' && url.pathname === '/__dir/list') {
      await this.ensureDirLoaded();
      if (this.pruneDirStale()) {
        await this.ctx.storage.put('dir_rooms', this.dirRooms);
      }
      const list = Object.values(this.dirRooms).sort((a, b) => {
        if (a.status !== b.status) return a.status === 'lobby' ? -1 : 1;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
      return corsJson({ rooms: list });
    }

    return new Response('Not found', { status: 404 });
  }

  getDirectoryStub() {
    if (!this.env.GAME_ROOM) return null;
    const id = this.env.GAME_ROOM.idFromName('__directory__');
    return this.env.GAME_ROOM.get(id, { locationHint: 'apac' });
  }

  async syncDirectory(removeCode) {
    const stub = this.getDirectoryStub();
    if (!stub) return;
    try {
      if (removeCode || !this.meta || this.members.size === 0) {
        const code = removeCode || (this.meta && this.meta.code) || '';
        if (!code) return;
        await stub.fetch(new Request('https://nyerosot.internal/__dir/remove', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code })
        }));
        return;
      }
      const host = this.members.get(this.meta.hostId);
      await stub.fetch(new Request('https://nyerosot.internal/__dir/upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: this.meta.code,
          roomName: this.meta.roomName || `Room ${(host && host.name) || this.meta.code}`,
          hostName: (host && host.name) || 'Host',
          playerCount: this.members.size,
          maxPlayers: GC.MAX_PLAYERS,
          gameMode: normalizeGameMode(this.meta.gameMode),
          mapId: normalizeMapId(this.meta.mapId),
          status: this.world && this.world.phase !== 'match_over' ? 'playing' : 'lobby',
          updatedAt: Date.now()
        })
      }));
    } catch (_e) {
      // Directory sync is best-effort so gameplay never breaks
    }
  }

  async rehydrate() {
    this.meta = (await this.ctx.storage.get('meta')) || null;
    this.members.clear();

    const sockets = this.ctx.getWebSockets();
    const joined = [];
    for (const ws of sockets) {
      const att = ws.deserializeAttachment();
      if (att && att.joined) {
        joined.push({ ws, att });
      }
    }
    joined.sort((a, b) => (a.att.slotOrder || 0) - (b.att.slotOrder || 0));

    let maxOrder = 0;
    for (const { ws, att } of joined) {
      if ((att.slotOrder || 0) > maxOrder) maxOrder = att.slotOrder;
      this.members.set(att.id, {
        id: att.id,
        ws,
        name: att.name,
        riderId: GC.RIDERS[att.riderId] ? att.riderId : 'bocah',
        mountId: GC.MOUNTS[att.mountId] ? att.mountId : 'domba',
        team: att.team === 'red' ? 'red' : 'blue',
        ready: Boolean(att.ready),
        slotOrder: att.slotOrder || 0,
        input: GC.defaultInput()
      });
    }
    this.slotCounter = maxOrder;

    if (this.members.size === 0) {
      if (this.meta) {
        const oldCode = this.meta.code;
        this.meta = null;
        await this.ctx.storage.delete('meta');
        await this.syncDirectory(oldCode);
      }
      return;
    }

    if (this.meta && !this.members.has(this.meta.hostId)) {
      const firstId = this.members.keys().next().value;
      this.meta.hostId = firstId || null;
      await this.ctx.storage.put('meta', this.meta);
      await this.syncDirectory();
    }
  }

  serializeLobby() {
    const list = Array.from(this.members.values()).map((m, idx) => ({
      id: m.id,
      slot: idx,
      name: m.name,
      riderId: m.riderId,
      mountId: m.mountId,
      team: m.team === 'red' ? 'red' : 'blue',
      ready: Boolean(m.ready),
      isHost: Boolean(this.meta && m.id === this.meta.hostId),
      isBot: false
    }));
    return {
      type: 'lobby',
      code: this.meta ? this.meta.code : '',
      roomName: this.meta ? (this.meta.roomName || '') : '',
      hostId: this.meta ? this.meta.hostId : null,
      fillBots: this.meta ? Boolean(this.meta.fillBots) : true,
      gameMode: this.meta ? normalizeGameMode(this.meta.gameMode) : 'ffa',
      mapId: this.meta ? normalizeMapId(this.meta.mapId) : 'normal',
      status: this.world ? 'playing' : 'lobby',
      members: list
    };
  }

  areAllReady() {
    if (this.members.size === 0) return false;
    for (const m of this.members.values()) {
      if (!m.ready) return false;
    }
    return true;
  }

  resetAllReady() {
    for (const m of this.members.values()) {
      m.ready = false;
      const att = m.ws.deserializeAttachment();
      if (att) {
        m.ws.serializeAttachment({ ...att, ready: false });
      }
    }
  }

  broadcast(payload) {
    const encoded = JSON.stringify(payload);
    for (const member of this.members.values()) {
      try {
        member.ws.send(encoded);
      } catch (_e) {
        // Ignore broken sockets; close handler will clean them up
      }
    }
  }

  stopLoop() {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }

  startMatch() {
    if (!this.meta) return false;
    const gameMode = normalizeGameMode(this.meta.gameMode);
    const mapId = normalizeMapId(this.meta.mapId);
    const defs = buildPlayerDefs(this.members, this.meta.fillBots, gameMode);
    if (!defs) {
      return 'coop_teams';
    }
    if (defs.length < 2) {
      return false;
    }

    this.stopLoop();
    this.world = GC.createWorld(defs, { gameMode, mapId, maxRounds: GC.MAX_ROUNDS });
    this.lastTickAt = Date.now();

    this.broadcast({
      type: 'match_start',
      code: this.meta.code,
      state: GC.serializeWorld(this.world)
    });

    this.tickInterval = setInterval(() => {
      this.stepTick();
    }, Math.round(TICK_DT * 1000));

    return true;
  }

  stepTick() {
    if (!this.world) {
      this.stopLoop();
      return;
    }

    const now = Date.now();
    const dt = Math.min(0.05, Math.max(0.01, (now - this.lastTickAt) / 1000));
    this.lastTickAt = now;

    for (const p of this.world.players) {
      if (p.isBot) {
        p.input = GC.computeBotInput(this.world, p, dt);
      } else {
        const member = this.members.get(p.id);
        if (member) {
          p.input.dx = member.input.dx;
          p.input.dy = member.input.dy;
          p.input.charging = member.input.charging;
          if (member.input.releaseDash) {
            p.input.releaseDash = true;
            member.input.releaseDash = false;
          }
          if (member.input.skill) {
            p.input.skill = true;
            member.input.skill = false;
          }
        } else {
          // Disconnected mid-match -> autopilot bot takes over smoothly
          p.input = GC.computeBotInput(this.world, p, dt);
        }
      }
    }

    GC.stepWorld(this.world, dt);
    const events = this.world.events.splice(0, this.world.events.length);
    this.broadcast({
      type: 'state',
      state: GC.serializeWorld(this.world),
      events
    });

    if (this.world.phase === 'match_over') {
      // Stop ticking on Podium so the Durable Object can hibernate cleanly
      this.stopLoop();
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/__dir/')) {
      return this.handleDirectoryFetch(request, url);
    }

    const upgrade = (request.headers.get('Upgrade') || '').toLowerCase();
    if (upgrade !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const roomCode = (request.headers.get('X-Room-Code') || '').toUpperCase().trim().slice(0, 4);
    const action = (request.headers.get('X-Room-Action') || 'join').toLowerCase();

    if (this.members.size === 0 && this.meta) {
      const oldCode = this.meta.code;
      this.stopLoop();
      this.world = null;
      this.meta = null;
      await this.ctx.storage.delete('meta');
      await this.syncDirectory(oldCode);
    }

    if (action === 'create' && this.members.size > 0) {
      return new Response('taken', { status: 409 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const playerId = makePlayerId();

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      id: playerId,
      joined: false,
      roomCode,
      action,
      ready: false,
      slotOrder: 0
    });

    sendJson(server, { type: 'welcome', playerId });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    let msg;
    try {
      const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
      msg = JSON.parse(text);
    } catch (_e) {
      return;
    }

    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'ping') {
      sendJson(ws, { type: 'pong', t: msg.t });
      return;
    }

    const att = ws.deserializeAttachment();
    if (!att || !att.id) return;

    if (msg.type === 'create_room') {
      if (this.members.size > 0) {
        sendJson(ws, { type: 'error', message: 'Room sedang dipakai. Coba lagi.' });
        try { ws.close(1000, 'taken'); } catch (_e) {}
        return;
      }

      const code = att.roomCode || makeRoomCode();
      const riderId = GC.RIDERS[msg.riderId] ? msg.riderId : 'bocah';
      const mountId = GC.MOUNTS[msg.mountId] ? msg.mountId : 'domba';
      const name = sanitizeName(msg.name, GC.RIDERS[riderId].shortName);
      const roomName = sanitizeRoomName(msg.roomName, `Room ${name}`);
      this.slotCounter += 1;

      this.world = null;
      this.stopLoop();
      this.meta = {
        code,
        roomName,
        hostId: att.id,
        fillBots: true,
        gameMode: normalizeGameMode(msg.gameMode),
        mapId: normalizeMapId(msg.mapId),
        created: Date.now()
      };
      await this.ctx.storage.put('meta', this.meta);

      const newAtt = {
        id: att.id,
        joined: true,
        roomCode: code,
        action: 'create',
        name,
        riderId,
        mountId,
        team: 'blue',
        ready: false,
        slotOrder: this.slotCounter
      };
      ws.serializeAttachment(newAtt);

      this.members.set(att.id, {
        id: att.id,
        ws,
        name,
        riderId,
        mountId,
        team: 'blue',
        ready: false,
        slotOrder: this.slotCounter,
        input: GC.defaultInput()
      });

      await this.syncDirectory();
      sendJson(ws, { type: 'room_joined', code, playerId: att.id });
      this.broadcast(this.serializeLobby());
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || att.roomCode || '').toUpperCase().trim().slice(0, 4);
      if (!this.meta || this.members.size === 0 || (this.meta.code && code !== this.meta.code)) {
        sendJson(ws, { type: 'error', message: `Room "${code}" tidak ditemukan.` });
        try { ws.close(1000, 'not_found'); } catch (_e) {}
        return;
      }
      if (this.world && this.world.phase !== 'match_over') {
        sendJson(ws, { type: 'error', message: `Room "${code}" sedang bertanding. Tunggu ronde selesai.` });
        try { ws.close(1000, 'in_match'); } catch (_e) {}
        return;
      }
      if (this.members.size >= GC.MAX_PLAYERS) {
        sendJson(ws, { type: 'error', message: `Room "${code}" sudah penuh (maks 4 pemain).` });
        try { ws.close(1000, 'full'); } catch (_e) {}
        return;
      }

      const usedRiders = new Set(Array.from(this.members.values()).map((m) => m.riderId));
      const fallbackRider = GC.RIDER_IDS.find((id) => !usedRiders.has(id)) || 'bocah';
      const riderId = GC.RIDERS[msg.riderId] ? msg.riderId : fallbackRider;
      const mountId = GC.MOUNTS[msg.mountId] ? msg.mountId : GC.MOUNT_IDS[this.members.size % GC.MOUNT_IDS.length];
      const name = sanitizeName(msg.name, GC.RIDERS[riderId].shortName);
      const team = pickAutoTeam(this.members);
      this.slotCounter += 1;

      const newAtt = {
        id: att.id,
        joined: true,
        roomCode: this.meta.code,
        action: 'join',
        name,
        riderId,
        mountId,
        team,
        ready: false,
        slotOrder: this.slotCounter
      };
      ws.serializeAttachment(newAtt);

      this.members.set(att.id, {
        id: att.id,
        ws,
        name,
        riderId,
        mountId,
        team,
        ready: false,
        slotOrder: this.slotCounter,
        input: GC.defaultInput()
      });

      await this.syncDirectory();
      sendJson(ws, { type: 'room_joined', code: this.meta.code, playerId: att.id });
      this.broadcast(this.serializeLobby());
      return;
    }

    if (!this.meta) return;
    const member = this.members.get(att.id);
    if (!member) return;

    if (msg.type === 'update_loadout') {
      const prevRider = member.riderId;
      const prevMount = member.mountId;
      const prevName = member.name;
      if (GC.RIDERS[msg.riderId]) member.riderId = msg.riderId;
      if (GC.MOUNTS[msg.mountId]) member.mountId = msg.mountId;
      if (typeof msg.name === 'string') member.name = sanitizeName(msg.name, member.name);
      if (member.riderId !== prevRider || member.mountId !== prevMount) {
        member.ready = false;
      }
      ws.serializeAttachment({
        ...att,
        name: member.name,
        riderId: member.riderId,
        mountId: member.mountId,
        team: member.team || 'blue',
        ready: member.ready
      });
      if (this.meta.hostId === att.id && member.name !== prevName) {
        await this.syncDirectory();
      }
      this.broadcast(this.serializeLobby());
      return;
    }

    if (msg.type === 'set_ready') {
      member.ready = Boolean(msg.ready);
      ws.serializeAttachment({
        ...att,
        ready: member.ready
      });
      this.broadcast(this.serializeLobby());
      return;
    }

    if (msg.type === 'update_room_settings') {
      if (this.meta.hostId !== att.id) return;
      if (msg.gameMode !== undefined) {
        this.meta.gameMode = normalizeGameMode(msg.gameMode);
        if (this.meta.gameMode === 'coop') {
          rebalanceTeams(this.members);
          for (const m of this.members.values()) {
            const mAtt = m.ws.deserializeAttachment();
            if (mAtt) m.ws.serializeAttachment({ ...mAtt, team: m.team });
          }
        }
      }
      if (msg.mapId !== undefined) {
        this.meta.mapId = normalizeMapId(msg.mapId);
      }
      await this.ctx.storage.put('meta', this.meta);
      await this.syncDirectory();
      this.broadcast(this.serializeLobby());
      return;
    }

    if (msg.type === 'set_team') {
      const target = (msg.targetId && this.meta.hostId === att.id && this.members.get(msg.targetId)) || member;
      const nextTeam = msg.team === 'red' ? 'red' : 'blue';
      let count = 0;
      for (const m of this.members.values()) {
        if (m.id !== target.id && (m.team === 'red' ? 'red' : 'blue') === nextTeam) count += 1;
      }
      if (count >= 2) {
        sendJson(ws, { type: 'error', message: 'Tim tersebut sudah penuh (maks 2 pemain).' });
        return;
      }
      target.team = nextTeam;
      target.ready = false;
      const tAtt = target.ws.deserializeAttachment();
      if (tAtt) {
        target.ws.serializeAttachment({ ...tAtt, team: nextTeam, ready: false });
      }
      this.broadcast(this.serializeLobby());
      return;
    }

    if (msg.type === 'toggle_bots') {
      if (this.meta.hostId !== att.id) return;
      this.meta.fillBots = Boolean(msg.fillBots);
      await this.ctx.storage.put('meta', this.meta);
      this.broadcast(this.serializeLobby());
      return;
    }

    if (msg.type === 'start_match') {
      if (this.meta.hostId !== att.id) return;
      if (!this.areAllReady()) {
        sendJson(ws, { type: 'error', message: 'Semua pemain harus klik SIAP dulu sebelum Host bisa mulai!' });
        return;
      }
      const ok = this.startMatch();
      if (ok === 'coop_teams') {
        sendJson(ws, { type: 'error', message: 'Mode 2v2 butuh minimal 1 pemain di Tim Biru & Tim Merah (aktifkan Bot AI atau pindah tim).' });
        return;
      }
      if (!ok) {
        sendJson(ws, { type: 'error', message: 'Minimal butuh 2 pemain (atau aktifkan Bot AI).' });
        return;
      }
      await this.syncDirectory();
      return;
    }

    if (msg.type === 'rematch') {
      if (this.meta.hostId !== att.id) return;
      const ok = this.startMatch();
      if (ok === 'coop_teams') {
        sendJson(ws, { type: 'error', message: 'Mode 2v2 butuh minimal 1 pemain di Tim Biru & Tim Merah (aktifkan Bot AI atau pindah tim).' });
        return;
      }
      if (ok) await this.syncDirectory();
      return;
    }

    if (msg.type === 'back_to_lobby') {
      if (this.meta.hostId !== att.id) return;
      this.stopLoop();
      this.world = null;
      this.resetAllReady();
      await this.syncDirectory();
      this.broadcast(this.serializeLobby());
      return;
    }

    if (msg.type === 'leave_room') {
      await this.removeMember(ws);
      sendJson(ws, { type: 'left_room' });
      return;
    }

    if (msg.type === 'input') {
      const dx = Number(msg.dx);
      const dy = Number(msg.dy);
      member.input.dx = Number.isFinite(dx) ? Math.max(-1, Math.min(1, dx)) : 0;
      member.input.dy = Number.isFinite(dy) ? Math.max(-1, Math.min(1, dy)) : 0;
      member.input.charging = Boolean(msg.charging);
      if (msg.releaseDash) member.input.releaseDash = true;
      if (msg.skill) member.input.skill = true;
    }
  }

  async removeMember(ws) {
    const att = ws.deserializeAttachment();
    if (!att || !att.id || !att.joined) return;

    const existing = this.members.get(att.id);
    if (!existing || existing.ws !== ws) return;

    this.members.delete(att.id);
    ws.serializeAttachment({ ...att, joined: false, ready: false });

    if (this.members.size === 0) {
      const oldCode = this.meta ? this.meta.code : att.roomCode;
      this.stopLoop();
      this.world = null;
      this.meta = null;
      await this.ctx.storage.delete('meta');
      await this.syncDirectory(oldCode);
      return;
    }

    if (this.meta && this.meta.hostId === att.id) {
      const nextHostId = this.members.keys().next().value || null;
      this.meta.hostId = nextHostId;
      await this.ctx.storage.put('meta', this.meta);

      await this.syncDirectory();
      if (this.world) {
        this.broadcast({ type: 'host_changed', hostId: this.meta.hostId });
        return;
      }
    } else {
      await this.syncDirectory();
    }

    if (!this.world) {
      this.broadcast(this.serializeLobby());
    }
  }

  async webSocketClose(ws) {
    await this.removeMember(ws);
  }

  async webSocketError(ws) {
    await this.removeMember(ws);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return corsJson({ ok: true, runtime: 'cloudflare-do', regionHint: 'apac' });
    }

    if (url.pathname === '/api/rooms') {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type'
          }
        });
      }
      try {
        if (!env.GAME_ROOM) {
          return corsJson({ rooms: [], error: 'GAME_ROOM binding missing' }, 500);
        }
        const id = env.GAME_ROOM.idFromName('__directory__');
        const stub = env.GAME_ROOM.get(id, { locationHint: 'apac' });
        return await stub.fetch(new Request('https://nyerosot.internal/__dir/list', { method: 'GET' }));
      } catch (err) {
        return corsJson({ rooms: [], error: (err && err.message) || 'directory_error' }, 500);
      }
    }

    if (url.pathname === '/ws') {
      const upgrade = (request.headers.get('Upgrade') || '').toLowerCase();
      if (upgrade !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 });
      }

      const action = (url.searchParams.get('action') || '').toLowerCase();
      const rawRoom = url.searchParams.get('room') || '';

      if (action === 'join' || rawRoom) {
        const code = rawRoom.toUpperCase().trim();
        if (!/^[A-Z0-9]{4}$/.test(code)) {
          return wsErrorResponse('Kode room harus 4 huruf/angka.');
        }
        const headers = new Headers(request.headers);
        headers.set('X-Room-Code', code);
        headers.set('X-Room-Action', 'join');
        const id = env.GAME_ROOM.idFromName(`room:${code}`);
        const stub = env.GAME_ROOM.get(id, { locationHint: 'apac' });
        return stub.fetch(new Request(request.url, { method: request.method, headers }));
      }

      for (let attempt = 0; attempt < 6; attempt++) {
        const code = makeRoomCode();
        const headers = new Headers(request.headers);
        headers.set('X-Room-Code', code);
        headers.set('X-Room-Action', 'create');
        const id = env.GAME_ROOM.idFromName(`room:${code}`);
        const stub = env.GAME_ROOM.get(id, { locationHint: 'apac' });
        const resp = await stub.fetch(new Request(request.url, { method: request.method, headers }));
        if (resp.status !== 409) {
          return resp;
        }
      }

      return wsErrorResponse('Server room sedang sibuk. Coba lagi sebentar.');
    }

    return env.ASSETS.fetch(request);
  }
};
