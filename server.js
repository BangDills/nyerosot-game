const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const { WebSocketServer } = require('ws');
const GameCore = require('./shared/game-core');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

app.use(express.static(path.join(__dirname, 'public')));
app.get('/shared/game-core.js', (_req, res) => {
  res.sendFile(path.join(__dirname, 'shared', 'game-core.js'));
});
app.get('/health', (_req, res) => {
  res.json({ ok: true });
});
app.get('/api/rooms', (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  const list = [];
  for (const room of rooms.values()) {
    if (room.members.size <= 0) continue;
    const host = room.members.get(room.hostId);
    list.push({
      code: room.code,
      roomName: room.roomName || `Room ${(host && host.name) || room.code}`,
      hostName: (host && host.name) || 'Host',
      playerCount: room.members.size,
      maxPlayers: GameCore.MAX_PLAYERS,
      gameMode: room.gameMode === 'coop' ? 'coop' : 'ffa',
      mapId: room.mapId === 'ice_wall' ? 'ice_wall' : 'normal',
      status: room.world && room.world.phase !== 'match_over' ? 'playing' : 'lobby',
      updatedAt: room.lastActiveAt || Date.now()
    });
  }
  list.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'lobby' ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
  res.json({ rooms: list });
});

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TICK_HZ = 30;
const TICK_DT = 1 / TICK_HZ;
const ROOM_IDLE_TTL_MS = 15 * 60 * 1000;

const rooms = new Map();
const BOT_NAMES = ['Bot Udin', 'Bot Siti', 'Bot Budi', 'Bot Rina'];

function makeId(prefix) {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function makeRoomCode() {
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(2).toString('hex').toUpperCase();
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
  if (ws && ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room, payload) {
  const msg = JSON.stringify(payload);
  for (const member of room.members.values()) {
    if (member.ws && member.ws.readyState === member.ws.OPEN) {
      member.ws.send(msg);
    }
  }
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

function serializeLobby(room) {
  const members = Array.from(room.members.values()).map((m, idx) => ({
    id: m.id,
    slot: idx,
    name: m.name,
    riderId: m.riderId,
    mountId: m.mountId,
    team: m.team === 'red' ? 'red' : 'blue',
    ready: Boolean(m.ready),
    isHost: m.id === room.hostId,
    isBot: false
  }));
  return {
    type: 'lobby',
    code: room.code,
    roomName: room.roomName || '',
    hostId: room.hostId,
    fillBots: room.fillBots,
    gameMode: normalizeGameMode(room.gameMode),
    mapId: normalizeMapId(room.mapId),
    status: room.world ? 'playing' : 'lobby',
    members
  };
}

function buildPlayerDefs(room) {
  const mode = normalizeGameMode(room.gameMode);
  const defs = [];
  const usedRiders = new Set();
  const usedMounts = new Set();

  for (const m of room.members.values()) {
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

  if (room.fillBots) {
    const availRiders = GameCore.RIDER_IDS.filter(id => !usedRiders.has(id));
    const availMounts = GameCore.MOUNT_IDS.filter(id => !usedMounts.has(id));
    let botIdx = 0;
    if (mode === 'coop') {
      const counts = { blue: 0, red: 0 };
      for (const d of defs) counts[d.team === 'red' ? 'red' : 'blue'] += 1;
      for (const teamId of ['blue', 'red']) {
        while (counts[teamId] < 2) {
          const rId = availRiders.length ? availRiders.shift() : GameCore.RIDER_IDS[defs.length % GameCore.RIDER_IDS.length];
          const mId = availMounts.length ? availMounts.shift() : GameCore.MOUNT_IDS[defs.length % GameCore.MOUNT_IDS.length];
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
      while (defs.length < GameCore.MAX_PLAYERS) {
        const rId = availRiders.length ? availRiders.shift() : GameCore.RIDER_IDS[defs.length % GameCore.RIDER_IDS.length];
        const mId = availMounts.length ? availMounts.shift() : GameCore.MOUNT_IDS[defs.length % GameCore.MOUNT_IDS.length];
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
    const hasBlue = defs.some(d => d.team === 'blue');
    const hasRed = defs.some(d => d.team === 'red');
    if (!hasBlue || !hasRed) return null;
  }
  return defs;
}

function stopRoomLoop(room) {
  if (room.interval) {
    clearInterval(room.interval);
    room.interval = null;
  }
}

function startMatch(room) {
  const defs = buildPlayerDefs(room);
  if (!defs) {
    return 'coop_teams';
  }
  if (defs.length < 2) {
    return false;
  }
  stopRoomLoop(room);
  room.world = GameCore.createWorld(defs, {
    gameMode: normalizeGameMode(room.gameMode),
    mapId: normalizeMapId(room.mapId),
    maxRounds: GameCore.MAX_ROUNDS
  });
  room.lastActiveAt = Date.now();
  room.lastTickAt = Date.now();
  broadcastRoom(room, {
    type: 'match_start',
    code: room.code,
    state: GameCore.serializeWorld(room.world)
  });

  room.interval = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.05, Math.max(0.01, (now - room.lastTickAt) / 1000));
    room.lastTickAt = now;

    if (!room.world) {
      stopRoomLoop(room);
      return;
    }

    // Apply latest human inputs and compute AI inputs
    for (const p of room.world.players) {
      if (p.isBot) {
        p.input = GameCore.computeBotInput(room.world, p, dt);
      } else {
        const member = room.members.get(p.id);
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
          p.input = GameCore.computeBotInput(room.world, p, dt);
        }
      }
    }

    GameCore.stepWorld(room.world, dt);
    const events = room.world.events.splice(0, room.world.events.length);
    broadcastRoom(room, {
      type: 'state',
      state: GameCore.serializeWorld(room.world),
      events
    });

    if (room.world.phase === 'match_over') {
      stopRoomLoop(room);
    }
  }, Math.round(TICK_DT * 1000));

  return true;
}

function removeClientFromRoom(client) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.members.delete(client.id);
  room.lastActiveAt = Date.now();

  if (room.members.size === 0) {
    stopRoomLoop(room);
    rooms.delete(room.code);
    return;
  }

  let hostChanged = false;
  if (room.hostId === client.id) {
    const first = room.members.keys().next().value;
    room.hostId = first || null;
    hostChanged = true;
  }

  if (!room.world) {
    broadcastRoom(room, serializeLobby(room));
  } else if (hostChanged) {
    broadcastRoom(room, { type: 'host_changed', hostId: room.hostId });
  }
}

wss.on('connection', (ws) => {
  const client = {
    id: makeId('p'),
    ws,
    roomCode: null
  };

  sendJson(ws, { type: 'welcome', playerId: client.id });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'ping') {
      sendJson(ws, { type: 'pong', t: msg.t });
      return;
    }

    if (msg.type === 'create_room') {
      removeClientFromRoom(client);
      const code = makeRoomCode();
      const riderId = GameCore.RIDERS[msg.riderId] ? msg.riderId : 'bocah';
      const mountId = GameCore.MOUNTS[msg.mountId] ? msg.mountId : 'domba';
      const name = sanitizeName(msg.name, GameCore.RIDERS[riderId].shortName);
      const roomName = sanitizeRoomName(msg.roomName, `Room ${name}`);
      const room = {
        code,
        roomName,
        hostId: client.id,
        fillBots: true,
        gameMode: normalizeGameMode(msg.gameMode),
        mapId: normalizeMapId(msg.mapId),
        members: new Map(),
        world: null,
        interval: null,
        lastActiveAt: Date.now(),
        lastTickAt: Date.now()
      };
      room.members.set(client.id, {
        id: client.id,
        ws,
        name,
        riderId,
        mountId,
        team: 'blue',
        ready: false,
        input: GameCore.defaultInput()
      });
      rooms.set(code, room);
      client.roomCode = code;
      sendJson(ws, { type: 'room_joined', code, playerId: client.id });
      broadcastRoom(room, serializeLobby(room));
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').toUpperCase().trim().slice(0, 4);
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, { type: 'error', message: `Room "${code}" tidak ditemukan.` });
        return;
      }
      if (room.world && room.world.phase !== 'match_over') {
        sendJson(ws, { type: 'error', message: `Room "${code}" sedang bertanding. Tunggu ronde selesai.` });
        return;
      }
      if (room.members.size >= GameCore.MAX_PLAYERS) {
        sendJson(ws, { type: 'error', message: `Room "${code}" sudah penuh (maks 4 pemain).` });
        return;
      }

      removeClientFromRoom(client);
      const usedRiders = new Set(Array.from(room.members.values()).map(m => m.riderId));
      const fallbackRider = GameCore.RIDER_IDS.find(id => !usedRiders.has(id)) || 'bocah';
      const riderId = GameCore.RIDERS[msg.riderId] ? msg.riderId : fallbackRider;
      const mountId = GameCore.MOUNTS[msg.mountId] ? msg.mountId : GameCore.MOUNT_IDS[room.members.size % GameCore.MOUNT_IDS.length];
      const name = sanitizeName(msg.name, GameCore.RIDERS[riderId].shortName);

      room.members.set(client.id, {
        id: client.id,
        ws,
        name,
        riderId,
        mountId,
        team: pickAutoTeam(room.members),
        ready: false,
        input: GameCore.defaultInput()
      });
      room.lastActiveAt = Date.now();
      client.roomCode = code;
      sendJson(ws, { type: 'room_joined', code, playerId: client.id });
      broadcastRoom(room, serializeLobby(room));
      return;
    }

    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room) return;
    const member = room.members.get(client.id);
    if (!member) return;
    room.lastActiveAt = Date.now();

    if (msg.type === 'update_loadout') {
      const prevRider = member.riderId;
      const prevMount = member.mountId;
      if (GameCore.RIDERS[msg.riderId]) member.riderId = msg.riderId;
      if (GameCore.MOUNTS[msg.mountId]) member.mountId = msg.mountId;
      if (typeof msg.name === 'string') member.name = sanitizeName(msg.name, member.name);
      if (member.riderId !== prevRider || member.mountId !== prevMount) {
        member.ready = false;
      }
      broadcastRoom(room, serializeLobby(room));
      return;
    }

    if (msg.type === 'set_ready') {
      member.ready = Boolean(msg.ready);
      broadcastRoom(room, serializeLobby(room));
      return;
    }

    if (msg.type === 'update_room_settings') {
      if (room.hostId !== client.id) return;
      if (msg.gameMode !== undefined) {
        room.gameMode = normalizeGameMode(msg.gameMode);
        if (room.gameMode === 'coop') rebalanceTeams(room.members);
      }
      if (msg.mapId !== undefined) {
        room.mapId = normalizeMapId(msg.mapId);
      }
      broadcastRoom(room, serializeLobby(room));
      return;
    }

    if (msg.type === 'set_team') {
      const target = (msg.targetId && room.hostId === client.id && room.members.get(msg.targetId)) || member;
      const nextTeam = msg.team === 'red' ? 'red' : 'blue';
      let count = 0;
      for (const m of room.members.values()) {
        if (m.id !== target.id && (m.team === 'red' ? 'red' : 'blue') === nextTeam) count += 1;
      }
      if (count >= 2) {
        sendJson(ws, { type: 'error', message: 'Tim tersebut sudah penuh (maks 2 pemain).' });
        return;
      }
      target.team = nextTeam;
      target.ready = false;
      broadcastRoom(room, serializeLobby(room));
      return;
    }

    if (msg.type === 'toggle_bots') {
      if (room.hostId !== client.id) return;
      room.fillBots = Boolean(msg.fillBots);
      broadcastRoom(room, serializeLobby(room));
      return;
    }

    if (msg.type === 'start_match') {
      if (room.hostId !== client.id) return;
      const allReady = room.members.size > 0 && Array.from(room.members.values()).every(m => m.ready);
      if (!allReady) {
        sendJson(ws, { type: 'error', message: 'Semua pemain harus klik SIAP dulu sebelum Host bisa mulai!' });
        return;
      }
      const ok = startMatch(room);
      if (ok === 'coop_teams') {
        sendJson(ws, { type: 'error', message: 'Mode 2v2 butuh minimal 1 pemain di Tim Biru & Tim Merah (aktifkan Bot AI atau pindah tim).' });
      } else if (!ok) {
        sendJson(ws, { type: 'error', message: 'Minimal butuh 2 pemain (atau aktifkan Bot AI).' });
      }
      return;
    }

    if (msg.type === 'rematch') {
      if (room.hostId !== client.id) return;
      const ok = startMatch(room);
      if (ok === 'coop_teams') {
        sendJson(ws, { type: 'error', message: 'Mode 2v2 butuh minimal 1 pemain di Tim Biru & Tim Merah (aktifkan Bot AI atau pindah tim).' });
      }
      return;
    }

    if (msg.type === 'back_to_lobby') {
      if (room.hostId !== client.id) return;
      stopRoomLoop(room);
      room.world = null;
      for (const m of room.members.values()) {
        m.ready = false;
      }
      broadcastRoom(room, serializeLobby(room));
      return;
    }

    if (msg.type === 'leave_room') {
      removeClientFromRoom(client);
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
  });

  ws.on('close', () => {
    removeClientFromRoom(client);
  });
});

// Cleanup idle rooms periodically
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.lastActiveAt > ROOM_IDLE_TTL_MS || room.members.size === 0) {
      stopRoomLoop(room);
      rooms.delete(code);
    }
  }
}, 60 * 1000).unref();

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

server.listen(port, host, () => {
  console.log(`NYEROSOT server running at http://localhost:${port}`);
});
