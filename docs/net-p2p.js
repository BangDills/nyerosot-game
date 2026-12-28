(function (root) {
  'use strict';

  const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const ID_PREFIX = 'nyerosot-v1-';
  const TICK_HZ = 30;
  const TICK_MS = Math.round(1000 / TICK_HZ);
  const BOT_NAMES = ['Bot Udin', 'Bot Siti', 'Bot Budi', 'Bot Rina'];

  const PEER_OPTS = {
    debug: 0,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' }
      ]
    }
  };

  function getPeerCtor() {
    return root.Peer || (root.peerjs && root.peerjs.Peer) || null;
  }

  function isAvailable() {
    return Boolean(getPeerCtor());
  }

  function makeRoomCode() {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    return code;
  }

  function makePlayerId() {
    return 'p_' + Math.random().toString(36).slice(2, 10);
  }

  function sanitizeName(raw, fallback) {
    const cleaned = String(raw || '').replace(/[^\w\s\-'.]/g, '').trim().slice(0, 14);
    return cleaned || fallback;
  }

  function safeSend(conn, payload) {
    try {
      if (conn && conn.open) {
        conn.send(payload);
      }
    } catch (_e) {
      // Ignore transient send error on closing channel
    }
  }

  function createRoom(profile, handlers) {
    const PeerCtor = getPeerCtor();
    const GC = root.GameCore;
    if (!PeerCtor) {
      if (handlers && handlers.onError) handlers.onError('Fitur mabar belum siap dimuat. Muat ulang halaman lalu coba lagi.');
      return null;
    }

    let closed = false;
    let peer = null;
    let roomCode = '';
    let tries = 0;
    let fillBots = true;
    let gameMode = profile.gameMode === 'coop' ? 'coop' : 'ffa';
    let mapId = profile.mapId === 'ice_wall' ? 'ice_wall' : 'normal';
    let world = null;
    let tickInterval = null;
    let heartbeatInterval = null;
    let lastTickAt = Date.now();
    const members = new Map();
    const pendingConns = new Set();

    const hostId = 'p_host';

    function pickAutoTeam() {
      let blueCount = 0;
      for (const m of members.values()) {
        if (m.team !== 'red') blueCount += 1;
      }
      return blueCount < 2 ? 'blue' : 'red';
    }

    function rebalanceTeams() {
      let blueCount = 0;
      let redCount = 0;
      for (const m of members.values()) {
        let t = m.team === 'red' ? 'red' : 'blue';
        if (t === 'blue' && blueCount >= 2) t = 'red';
        else if (t === 'red' && redCount >= 2) t = 'blue';
        m.team = t;
        if (t === 'blue') blueCount += 1;
        else redCount += 1;
      }
    }

    function serializeLobby() {
      const list = Array.from(members.values()).map((m, idx) => ({
        id: m.id,
        slot: idx,
        name: m.name,
        riderId: m.riderId,
        mountId: m.mountId,
        team: m.team === 'red' ? 'red' : 'blue',
        ready: Boolean(m.ready),
        isHost: m.id === hostId,
        isBot: false
      }));
      return {
        type: 'lobby',
        code: roomCode,
        roomName: profile.roomName || '',
        hostId,
        fillBots,
        gameMode,
        mapId,
        status: world ? 'playing' : 'lobby',
        members: list
      };
    }

    function broadcast(payload) {
      if (closed) return;
      if (handlers && handlers.onMessage) {
        handlers.onMessage(payload);
      }
      for (const m of members.values()) {
        if (m.conn) {
          safeSend(m.conn, payload);
        }
      }
    }

    function stopLoop() {
      if (tickInterval) {
        clearInterval(tickInterval);
        tickInterval = null;
      }
    }

    function stopHeartbeat() {
      if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
      }
    }

    function buildPlayerDefs() {
      const defs = [];
      const usedRiders = new Set();
      const usedMounts = new Set();

      for (const m of members.values()) {
        usedRiders.add(m.riderId);
        usedMounts.add(m.mountId);
        defs.push({
          id: m.id,
          name: m.name,
          riderId: m.riderId,
          mountId: m.mountId,
          team: gameMode === 'coop' ? (m.team === 'red' ? 'red' : 'blue') : null,
          isBot: false
        });
      }

      if (fillBots) {
        const availRiders = GC.RIDER_IDS.filter((id) => !usedRiders.has(id));
        const availMounts = GC.MOUNT_IDS.filter((id) => !usedMounts.has(id));
        let botIdx = 0;
        if (gameMode === 'coop') {
          const counts = { blue: 0, red: 0 };
          for (const d of defs) counts[d.team === 'red' ? 'red' : 'blue'] += 1;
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

      if (gameMode === 'coop') {
        const hasBlue = defs.some((d) => d.team === 'blue');
        const hasRed = defs.some((d) => d.team === 'red');
        if (!hasBlue || !hasRed) return null;
      }
      return defs;
    }

    function startMatch() {
      const defs = buildPlayerDefs();
      if (!defs) {
        if (handlers && handlers.onMessage) {
          handlers.onMessage({ type: 'error', message: 'Mode 2v2 butuh minimal 1 pemain di Tim Biru & Tim Merah (aktifkan Bot AI atau pindah tim).' });
        }
        return false;
      }
      if (defs.length < 2) {
        if (handlers && handlers.onMessage) {
          handlers.onMessage({ type: 'error', message: 'Minimal butuh 2 pemain (atau aktifkan Bot AI).' });
        }
        return false;
      }
      stopLoop();
      world = GC.createWorld(defs, { gameMode, mapId, maxRounds: GC.MAX_ROUNDS });
      lastTickAt = Date.now();
      broadcast({
        type: 'match_start',
        code: roomCode,
        state: GC.serializeWorld(world)
      });

      tickInterval = setInterval(() => {
        if (closed || !world) {
          stopLoop();
          return;
        }
        const now = Date.now();
        const dt = Math.min(0.05, Math.max(0.01, (now - lastTickAt) / 1000));
        lastTickAt = now;

        for (const p of world.players) {
          if (p.isBot) {
            p.input = GC.computeBotInput(world, p, dt);
          } else {
            const member = members.get(p.id);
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
              // Disconnected guest -> Bot AI takes over smoothly
              p.input = GC.computeBotInput(world, p, dt);
            }
          }
        }

        GC.stepWorld(world, dt);
        const events = world.events.splice(0, world.events.length);
        broadcast({
          type: 'state',
          state: GC.serializeWorld(world),
          events
        });
      }, TICK_MS);

      return true;
    }

    function applyInputToMember(member, msg) {
      const dx = Number(msg.dx);
      const dy = Number(msg.dy);
      member.input.dx = Number.isFinite(dx) ? Math.max(-1, Math.min(1, dx)) : 0;
      member.input.dy = Number.isFinite(dy) ? Math.max(-1, Math.min(1, dy)) : 0;
      member.input.charging = Boolean(msg.charging);
      if (msg.releaseDash) member.input.releaseDash = true;
      if (msg.skill) member.input.skill = true;
    }

    function attachGuestConnection(conn) {
      pendingConns.add(conn);
      let guestId = null;

      function removeGuest() {
        pendingConns.delete(conn);
        if (!guestId) return;
        const removed = members.delete(guestId);
        guestId = null;
        if (removed && !world && !closed) {
          broadcast(serializeLobby());
        }
      }

      conn.on('data', (msg) => {
        if (closed || !msg || typeof msg.type !== 'string') return;
        if (msg.type === 'pong' || msg.type === 'ping') return;

        if (!guestId) {
          if (msg.type !== 'hello') return;
          if (world && world.phase !== 'match_over') {
            safeSend(conn, { type: 'error', message: `Room "${roomCode}" sedang bertanding. Tunggu ronde selesai.` });
            setTimeout(() => { try { conn.close(); } catch (_e) {} }, 150);
            return;
          }
          if (members.size >= GC.MAX_PLAYERS) {
            safeSend(conn, { type: 'error', message: `Room "${roomCode}" sudah penuh (maks 4 pemain).` });
            setTimeout(() => { try { conn.close(); } catch (_e) {} }, 150);
            return;
          }

          guestId = makePlayerId();
          pendingConns.delete(conn);
          const usedRiders = new Set(Array.from(members.values()).map((m) => m.riderId));
          const fallbackRider = GC.RIDER_IDS.find((id) => !usedRiders.has(id)) || 'bocah';
          const riderId = GC.RIDERS[msg.riderId] ? msg.riderId : fallbackRider;
          const mountId = GC.MOUNTS[msg.mountId] ? msg.mountId : GC.MOUNT_IDS[members.size % GC.MOUNT_IDS.length];
          const name = sanitizeName(msg.name, GC.RIDERS[riderId].shortName);

          members.set(guestId, {
            id: guestId,
            name,
            riderId,
            mountId,
            team: pickAutoTeam(),
            ready: false,
            conn,
            input: GC.defaultInput()
          });

          safeSend(conn, { type: 'room_joined', code: roomCode, playerId: guestId });
          broadcast(serializeLobby());
          return;
        }

        const member = members.get(guestId);
        if (!member) return;

        if (msg.type === 'update_loadout') {
          const prevRider = member.riderId;
          const prevMount = member.mountId;
          if (GC.RIDERS[msg.riderId]) member.riderId = msg.riderId;
          if (GC.MOUNTS[msg.mountId]) member.mountId = msg.mountId;
          if (typeof msg.name === 'string') member.name = sanitizeName(msg.name, member.name);
          if (member.riderId !== prevRider || member.mountId !== prevMount) {
            member.ready = false;
          }
          broadcast(serializeLobby());
        } else if (msg.type === 'set_ready') {
          member.ready = Boolean(msg.ready);
          broadcast(serializeLobby());
        } else if (msg.type === 'set_team') {
          const nextTeam = msg.team === 'red' ? 'red' : 'blue';
          let count = 0;
          for (const m of members.values()) {
            if (m.id !== member.id && (m.team === 'red' ? 'red' : 'blue') === nextTeam) count += 1;
          }
          if (count < 2) {
            member.team = nextTeam;
            member.ready = false;
            broadcast(serializeLobby());
          } else {
            safeSend(conn, { type: 'error', message: 'Tim tersebut sudah penuh (maks 2 pemain).' });
          }
        } else if (msg.type === 'input') {
          applyInputToMember(member, msg);
        } else if (msg.type === 'leave_room') {
          removeGuest();
          try { conn.close(); } catch (_e) {}
        }
      });

      conn.on('close', removeGuest);
      conn.on('error', removeGuest);
    }

    function openHostPeer() {
      if (closed) return;
      tries += 1;
      roomCode = makeRoomCode();
      const nextPeer = new PeerCtor(ID_PREFIX + roomCode, PEER_OPTS);
      peer = nextPeer;

      nextPeer.on('open', () => {
        if (closed) {
          try { nextPeer.destroy(); } catch (_e) {}
          return;
        }
        const riderId = GC.RIDERS[profile.riderId] ? profile.riderId : 'bocah';
        const mountId = GC.MOUNTS[profile.mountId] ? profile.mountId : 'domba';
        const name = sanitizeName(profile.name, GC.RIDERS[riderId].shortName);

        members.set(hostId, {
          id: hostId,
          name,
          riderId,
          mountId,
          team: 'blue',
          ready: false,
          conn: null,
          input: GC.defaultInput()
        });

        heartbeatInterval = setInterval(() => {
          if (closed) return;
          for (const m of members.values()) {
            if (m.conn) safeSend(m.conn, { type: 'ping' });
          }
        }, 5000);

        if (handlers && handlers.onMessage) {
          handlers.onMessage({ type: 'room_joined', code: roomCode, playerId: hostId });
          handlers.onMessage(serializeLobby());
        }
      });

      nextPeer.on('connection', (conn) => {
        if (closed) {
          try { conn.close(); } catch (_e) {}
          return;
        }
        attachGuestConnection(conn);
      });

      nextPeer.on('error', (err) => {
        if (closed) return;
        if (err && err.type === 'unavailable-id' && tries < 4) {
          try { nextPeer.destroy(); } catch (_e) {}
          openHostPeer();
          return;
        }
        if (!members.size) {
          closed = true;
          stopLoop();
          stopHeartbeat();
          try { nextPeer.destroy(); } catch (_e) {}
          if (handlers && handlers.onError) {
            handlers.onError('Gagal membuat room online. Periksa koneksi internet lalu coba lagi.');
          }
        }
      });
    }

    function send(msg) {
      if (closed || !msg || typeof msg.type !== 'string') return;
      const hostMember = members.get(hostId);
      if (msg.type === 'update_loadout' && hostMember) {
        const prevRider = hostMember.riderId;
        const prevMount = hostMember.mountId;
        if (GC.RIDERS[msg.riderId]) hostMember.riderId = msg.riderId;
        if (GC.MOUNTS[msg.mountId]) hostMember.mountId = msg.mountId;
        if (typeof msg.name === 'string') hostMember.name = sanitizeName(msg.name, hostMember.name);
        if (hostMember.riderId !== prevRider || hostMember.mountId !== prevMount) {
          hostMember.ready = false;
        }
        broadcast(serializeLobby());
      } else if (msg.type === 'set_ready' && hostMember) {
        hostMember.ready = Boolean(msg.ready);
        broadcast(serializeLobby());
      } else if (msg.type === 'update_room_settings') {
        if (msg.gameMode !== undefined) {
          gameMode = msg.gameMode === 'coop' ? 'coop' : 'ffa';
          if (gameMode === 'coop') rebalanceTeams();
        }
        if (msg.mapId !== undefined) {
          mapId = msg.mapId === 'ice_wall' ? 'ice_wall' : 'normal';
        }
        broadcast(serializeLobby());
      } else if (msg.type === 'set_team') {
        const target = (msg.targetId && members.get(msg.targetId)) || hostMember;
        if (!target) return;
        const nextTeam = msg.team === 'red' ? 'red' : 'blue';
        let count = 0;
        for (const m of members.values()) {
          if (m.id !== target.id && (m.team === 'red' ? 'red' : 'blue') === nextTeam) count += 1;
        }
        if (count < 2) {
          target.team = nextTeam;
          target.ready = false;
          broadcast(serializeLobby());
        } else if (handlers && handlers.onMessage) {
          handlers.onMessage({ type: 'error', message: 'Tim tersebut sudah penuh (maks 2 pemain).' });
        }
      } else if (msg.type === 'toggle_bots') {
        fillBots = Boolean(msg.fillBots);
        broadcast(serializeLobby());
      } else if (msg.type === 'start_match') {
        const allReady = members.size > 0 && Array.from(members.values()).every((m) => m.ready);
        if (!allReady) {
          if (handlers && handlers.onMessage) {
            handlers.onMessage({ type: 'error', message: 'Semua pemain harus klik SIAP dulu sebelum Host bisa mulai!' });
          }
          return;
        }
        startMatch();
      } else if (msg.type === 'rematch') {
        startMatch();
      } else if (msg.type === 'back_to_lobby') {
        stopLoop();
        world = null;
        for (const m of members.values()) {
          m.ready = false;
        }
        broadcast(serializeLobby());
      } else if (msg.type === 'input' && hostMember) {
        applyInputToMember(hostMember, msg);
      } else if (msg.type === 'leave_room') {
        close(true);
      }
    }

    function close(notifyGuests) {
      if (closed) return;
      closed = true;
      stopLoop();
      stopHeartbeat();
      if (notifyGuests) {
        for (const m of members.values()) {
          if (m.conn) safeSend(m.conn, { type: 'host_closed' });
        }
      }
      for (const m of members.values()) {
        if (m.conn) {
          try { m.conn.close(); } catch (_e) {}
        }
      }
      for (const c of pendingConns) {
        try { c.close(); } catch (_e) {}
      }
      members.clear();
      pendingConns.clear();
      if (peer) {
        try { peer.destroy(); } catch (_e) {}
        peer = null;
      }
    }

    openHostPeer();

    return {
      isHost: true,
      send,
      close: () => close(true)
    };
  }

  function joinRoom(rawCode, profile, handlers) {
    const PeerCtor = getPeerCtor();
    if (!PeerCtor) {
      if (handlers && handlers.onError) handlers.onError('Fitur mabar belum siap dimuat. Muat ulang halaman lalu coba lagi.');
      return null;
    }

    const code = String(rawCode || '').toUpperCase().trim().slice(0, 4);
    let closed = false;
    let connected = false;
    let joined = false;
    let conn = null;
    let connectTimer = null;
    const peer = new PeerCtor(PEER_OPTS);

    function clearTimers() {
      if (connectTimer) {
        clearTimeout(connectTimer);
        connectTimer = null;
      }
    }

    function failAndClose(msg, isCloseEvent) {
      if (closed) return;
      closed = true;
      clearTimers();
      try { if (conn) conn.close(); } catch (_e) {}
      try { peer.destroy(); } catch (_e) {}
      if (isCloseEvent && handlers && handlers.onClose) {
        handlers.onClose(msg);
      } else if (handlers && handlers.onError) {
        handlers.onError(msg);
      }
    }

    connectTimer = setTimeout(() => {
      if (!connected) {
        failAndClose('Room tidak ditemukan atau koneksi habis waktu. Pastikan kode benar dan Host masih di dalam room.', false);
      }
    }, 12000);

    peer.on('open', () => {
      if (closed) return;
      conn = peer.connect(ID_PREFIX + code, { reliable: true, serialization: 'json' });

      conn.on('open', () => {
        if (closed) return;
        connected = true;
        clearTimers();
        safeSend(conn, {
          type: 'hello',
          name: profile.name,
          riderId: profile.riderId,
          mountId: profile.mountId
        });
      });

      conn.on('data', (msg) => {
        if (closed || !msg || typeof msg.type !== 'string') return;
        if (msg.type === 'ping') {
          safeSend(conn, { type: 'pong' });
          return;
        }
        if (msg.type === 'host_closed') {
          failAndClose('Host menutup room.', true);
          return;
        }
        if (msg.type === 'room_joined') {
          joined = true;
        }
        if (handlers && handlers.onMessage) {
          handlers.onMessage(msg);
        }
      });

      conn.on('close', () => {
        if (closed) return;
        if (joined) {
          failAndClose('Koneksi ke Host terputus.', true);
        } else {
          failAndClose(`Gagal masuk ke room "${code}". Coba periksa kodenya.`, false);
        }
      });

      conn.on('error', () => {
        if (closed) return;
        failAndClose('Koneksi ke room bermasalah. Coba ulangi.', joined);
      });
    });

    peer.on('error', (err) => {
      if (closed) return;
      if (err && err.type === 'peer-unavailable') {
        failAndClose(`Room "${code}" tidak ditemukan. Pastikan kode 4 huruf benar dan Host sudah membuka room.`, false);
      } else if (!connected) {
        failAndClose('Gagal terhubung ke room online. Periksa koneksi internet lalu coba lagi.', false);
      }
    });

    function send(msg) {
      if (closed || !msg) return;
      if (msg.type === 'leave_room') {
        safeSend(conn, msg);
        close();
        return;
      }
      safeSend(conn, msg);
    }

    function close() {
      if (closed) return;
      closed = true;
      clearTimers();
      try { if (conn) conn.close(); } catch (_e) {}
      try { peer.destroy(); } catch (_e) {}
    }

    return {
      isHost: false,
      send,
      close
    };
  }

  root.P2PNet = {
    isAvailable,
    createRoom,
    joinRoom
  };
})(window);
