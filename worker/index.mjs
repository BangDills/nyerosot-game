import { DurableObject } from 'cloudflare:workers';
import GameCoreModule from '../shared/game-core.js';

const GC = GameCoreModule?.default || GameCoreModule;

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TICK_HZ = 30;
const TICK_DT = 1 / TICK_HZ;
const BOT_NAMES = ['Bot Udin', 'Bot Siti', 'Bot Budi', 'Bot Rina'];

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

function buildPlayerDefs(membersMap, fillBots) {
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
      isBot: false
    });
  }

  if (fillBots) {
    const availRiders = GC.RIDER_IDS.filter((id) => !usedRiders.has(id));
    const availMounts = GC.MOUNT_IDS.filter((id) => !usedMounts.has(id));
    let botIdx = 0;
    while (defs.length < GC.MAX_PLAYERS) {
      const rId = availRiders.length ? availRiders.shift() : GC.RIDER_IDS[defs.length % GC.RIDER_IDS.length];
      const mId = availMounts.length ? availMounts.shift() : GC.MOUNT_IDS[defs.length % GC.MOUNT_IDS.length];
      defs.push({
        id: `bot_${botIdx + 1}`,
        name: BOT_NAMES[botIdx % BOT_NAMES.length],
        riderId: rId,
        mountId: mId,
        isBot: true
      });
      botIdx += 1;
    }
  }
  return defs;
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

    this.ctx.blockConcurrencyWhile(async () => {
      await this.rehydrate();
    });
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
        slotOrder: att.slotOrder || 0,
        input: GC.defaultInput()
      });
    }
    this.slotCounter = maxOrder;

    if (this.members.size === 0) {
      if (this.meta) {
        this.meta = null;
        await this.ctx.storage.delete('meta');
      }
      return;
    }

    if (this.meta && !this.members.has(this.meta.hostId)) {
      const firstId = this.members.keys().next().value;
      this.meta.hostId = firstId || null;
      await this.ctx.storage.put('meta', this.meta);
    }
  }

  serializeLobby() {
    const list = Array.from(this.members.values()).map((m, idx) => ({
      id: m.id,
      slot: idx,
      name: m.name,
      riderId: m.riderId,
      mountId: m.mountId,
      isHost: Boolean(this.meta && m.id === this.meta.hostId),
      isBot: false
    }));
    return {
      type: 'lobby',
      code: this.meta ? this.meta.code : '',
      hostId: this.meta ? this.meta.hostId : null,
      fillBots: this.meta ? Boolean(this.meta.fillBots) : true,
      status: this.world ? 'playing' : 'lobby',
      members: list
    };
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
    const defs = buildPlayerDefs(this.members, this.meta.fillBots);
    if (defs.length < 2) {
      return false;
    }

    this.stopLoop();
    this.world = GC.createWorld(defs);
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
    const upgrade = (request.headers.get('Upgrade') || '').toLowerCase();
    if (upgrade !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const roomCode = (request.headers.get('X-Room-Code') || '').toUpperCase().trim().slice(0, 4);
    const action = (request.headers.get('X-Room-Action') || 'join').toLowerCase();

    if (this.members.size === 0 && this.meta) {
      this.stopLoop();
      this.world = null;
      this.meta = null;
      await this.ctx.storage.delete('meta');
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
      this.slotCounter += 1;

      this.world = null;
      this.stopLoop();
      this.meta = {
        code,
        hostId: att.id,
        fillBots: true,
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
        slotOrder: this.slotCounter
      };
      ws.serializeAttachment(newAtt);

      this.members.set(att.id, {
        id: att.id,
        ws,
        name,
        riderId,
        mountId,
        slotOrder: this.slotCounter,
        input: GC.defaultInput()
      });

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
      this.slotCounter += 1;

      const newAtt = {
        id: att.id,
        joined: true,
        roomCode: this.meta.code,
        action: 'join',
        name,
        riderId,
        mountId,
        slotOrder: this.slotCounter
      };
      ws.serializeAttachment(newAtt);

      this.members.set(att.id, {
        id: att.id,
        ws,
        name,
        riderId,
        mountId,
        slotOrder: this.slotCounter,
        input: GC.defaultInput()
      });

      sendJson(ws, { type: 'room_joined', code: this.meta.code, playerId: att.id });
      this.broadcast(this.serializeLobby());
      return;
    }

    if (!this.meta) return;
    const member = this.members.get(att.id);
    if (!member) return;

    if (msg.type === 'update_loadout') {
      if (GC.RIDERS[msg.riderId]) member.riderId = msg.riderId;
      if (GC.MOUNTS[msg.mountId]) member.mountId = msg.mountId;
      if (typeof msg.name === 'string') member.name = sanitizeName(msg.name, member.name);
      ws.serializeAttachment({
        ...att,
        name: member.name,
        riderId: member.riderId,
        mountId: member.mountId
      });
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
      const ok = this.startMatch();
      if (!ok) {
        sendJson(ws, { type: 'error', message: 'Minimal butuh 2 pemain (atau aktifkan Bot AI).' });
      }
      return;
    }

    if (msg.type === 'rematch') {
      if (this.meta.hostId !== att.id) return;
      this.startMatch();
      return;
    }

    if (msg.type === 'back_to_lobby') {
      if (this.meta.hostId !== att.id) return;
      this.stopLoop();
      this.world = null;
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
    ws.serializeAttachment({ ...att, joined: false });

    if (this.members.size === 0) {
      this.stopLoop();
      this.world = null;
      this.meta = null;
      await this.ctx.storage.delete('meta');
      return;
    }

    if (this.meta && this.meta.hostId === att.id) {
      const nextHostId = this.members.keys().next().value || null;
      this.meta.hostId = nextHostId;
      await this.ctx.storage.put('meta', this.meta);

      if (this.world) {
        this.broadcast({ type: 'host_changed', hostId: this.meta.hostId });
        return;
      }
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
      return new Response(
        JSON.stringify({ ok: true, runtime: 'cloudflare-do', regionHint: 'apac' }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-store'
          }
        }
      );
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
