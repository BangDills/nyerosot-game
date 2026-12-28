(function () {
  'use strict';

  const GC = window.GameCore;
  const SL = window.SpriteLib;
  const SFX = window.SoundFX;

  const urlParams = new URLSearchParams(location.search);

  function normalizeWsBase(raw) {
    const trimmed = String(raw || '').trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    if (/^wss?:\/\//i.test(trimmed)) return trimmed;
    if (/^https:\/\//i.test(trimmed)) return trimmed.replace(/^https:\/\//i, 'wss://');
    if (/^http:\/\//i.test(trimmed)) return trimmed.replace(/^http:\/\//i, 'ws://');
    return '';
  }

  function resolveServerWsBase() {
    const paramServer = urlParams.get('server');
    if (paramServer) {
      const normalized = normalizeWsBase(paramServer);
      if (normalized) return normalized;
    }
    const cfgServer = window.NYEROSOT_CONFIG && window.NYEROSOT_CONFIG.serverUrl;
    if (cfgServer) {
      const normalized = normalizeWsBase(cfgServer);
      if (normalized) return normalized;
    }
    const forceP2P = Boolean(window.STANDALONE_OFFLINE)
      || /(^|\.)github\.io$/i.test(location.hostname)
      || location.protocol === 'file:'
      || urlParams.get('p2p') === '1';
    if (forceP2P) return '';
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}`;
  }

  const serverWsBase = resolveServerWsBase();
  const useP2P = !serverWsBase;

  const state = {
    mode: 'solo', // 'solo' | 'online'
    screen: 'home',
    name: (() => { try { return localStorage.getItem('nyerosot_name') || ''; } catch (_e) { return ''; } })(),
    riderId: 'bocah',
    mountId: 'domba',
    lobbyTab: 'rider',
    roomCode: null,
    myId: 'p_local',
    hostId: 'p_local',
    fillBots: true,
    members: [],
    net: null,
    connecting: false,
    pingMs: null,
    pingTimer: null,
    wsConnectTimer: null,
    lastPingText: '',
    lastPingLevel: '',
    lastSentIdle: false,
    lastSentCharging: false,
    localWorld: null,
    renderState: null,
    smoothPos: {},
    rafId: null,
    lastFrameTime: 0,
    shakeTimer: 0,
    shakeMag: 0,
    particles: [],
    floatTexts: [],
    skidMarks: [],
    fallingIce: [],
    shockwaves: [],
    alertText: '',
    alertTimer: 0,
    input: {
      dx: 0,
      dy: 0,
      charging: false,
      releaseDash: false,
      skill: false
    },
    kb: { up: false, down: false, left: false, right: false, charge: false },
    joy: { activeId: null, touchId: null, dx: 0, dy: 0 },
    pushPointerId: null,
    pushTouchId: null,
    lastInputSend: 0,
    lastScoreHtml: '',
    lastTimerText: '',
    lastTimerDanger: null,
    lastSkillText: '',
    lastSkillCooling: null,
    previewPoseTimer: null,
    previewPose: 'normal'
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const screens = {
    home: $('screen-home'),
    lobby: $('screen-lobby'),
    game: $('screen-game'),
    podium: $('screen-podium')
  };

  function resetTouchControls() {
    state.joy.activeId = null;
    state.joy.touchId = null;
    state.joy.dx = 0;
    state.joy.dy = 0;
    state.pushPointerId = null;
    state.pushTouchId = null;
    state.kb.up = false;
    state.kb.down = false;
    state.kb.left = false;
    state.kb.right = false;
    state.kb.charge = false;
    state.input.dx = 0;
    state.input.dy = 0;
    state.input.charging = false;
    state.input.releaseDash = false;
    state.input.skill = false;
    const knob = $('joy-knob');
    if (knob) {
      knob.style.transform = 'translate(0px, 0px)';
      knob.classList.remove('active');
    }
    const base = $('joy-base');
    if (base) base.classList.remove('active');
    const pushBtn = $('btn-push');
    if (pushBtn) pushBtn.classList.remove('charging');
    const skillBtn = $('btn-skill');
    if (skillBtn) skillBtn.classList.remove('pressed');
  }

  function showScreen(name) {
    state.screen = name;
    const inGame = name === 'game';
    document.documentElement.classList.toggle('in-game', inGame);
    document.body.classList.toggle('in-game', inGame);
    Object.keys(screens).forEach((k) => {
      screens[k].classList.toggle('hidden', k !== name);
    });
    if (inGame) {
      resizeCanvas();
      startLoop();
    } else {
      resetTouchControls();
      stopLoop();
    }
  }

  function showHomeStatus(msg, isInfo) {
    const el = $('home-status');
    el.textContent = msg;
    el.className = `status-banner${isInfo ? ' info' : ''}`;
  }

  function clearHomeStatus() {
    $('home-status').classList.add('hidden');
  }

  function initHomeParade() {
    const el = $('home-parade');
    el.innerHTML = GC.MOUNT_IDS.map((id) => `<img src="${SL.getMountSrc(id)}" alt="${GC.MOUNTS[id].name}" />`).join('');
  }

  // --- LOBBY UI ---
  function renderLobby() {
    const isOnline = state.mode === 'online';
    const isHost = !isOnline || state.hostId === state.myId;
    $('lobby-mode-badge').textContent = isOnline ? `ROOM: ${state.roomCode}` : 'SOLO vs 3 BOT';
    $('btn-copy-link').classList.toggle('hidden', !isOnline);
    $('bot-fill-row').classList.toggle('hidden', !isOnline);
    $('toggle-bots').checked = state.fillBots;
    $('toggle-bots').disabled = !isHost;
    $('btn-start-game').disabled = !isHost;
    $('btn-start-game').textContent = isHost ? 'Mulai Main!' : 'Menunggu Host Memulai...';

    // Preview
    const r = GC.RIDERS[state.riderId];
    const m = GC.MOUNTS[state.mountId];
    $('preview-combo-tag').textContent = `${r.shortName} + ${m.name}`;
    $('preview-pair-holder').innerHTML = SL.renderCompositeHtml(state.riderId, state.mountId, state.previewPose, 102);

    // Tabs
    $('tab-rider').classList.toggle('active', state.lobbyTab === 'rider');
    $('tab-mount').classList.toggle('active', state.lobbyTab === 'mount');
    $('picker-rider-panel').classList.toggle('hidden', state.lobbyTab !== 'rider');
    $('picker-mount-panel').classList.toggle('hidden', state.lobbyTab !== 'mount');

    // Rider grid
    $('rider-pick-grid').innerHTML = GC.RIDER_IDS.map((id) => {
      const item = GC.RIDERS[id];
      const sel = id === state.riderId ? ' selected' : '';
      return `
        <button type="button" class="pick-card${sel}" data-rider="${id}">
          <div class="rider-thumb">${SL.renderRiderSvg(id, 'normal', 'w-full-h-full')}</div>
          <div class="pick-title">${item.name}</div>
          <div class="pick-sub" style="color:${item.color};font-weight:800;">${item.slotLabel}</div>
        </button>
      `;
    }).join('');
    $('rider-pick-grid').querySelectorAll('[data-rider]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SFX.playClick();
        state.riderId = btn.dataset.rider;
        syncLoadout();
        renderLobby();
      });
    });
    $('rider-pick-info').innerHTML = `<strong>${r.name}:</strong> ${r.desc}`;

    // Mount grid
    $('mount-pick-grid').innerHTML = GC.MOUNT_IDS.map((id) => {
      const item = GC.MOUNTS[id];
      const sel = id === state.mountId ? ' selected' : '';
      return `
        <button type="button" class="pick-card${sel}" data-mount="${id}">
          <img src="${SL.getMountSrc(id)}" alt="${item.name}" />
          <div class="pick-title">${item.name}</div>
          <div class="pick-sub">${item.role.split('/')[0].trim()}</div>
        </button>
      `;
    }).join('');
    $('mount-pick-grid').querySelectorAll('[data-mount]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mountId = btn.dataset.mount;
        SFX.playAnimal(state.mountId);
        syncLoadout();
        renderLobby();
      });
    });

    const statBar = (label, v, danger) => `
      <div class="stat-row">
        <span class="stat-label">${label}</span>
        <div class="stat-track"><div class="stat-fill${danger ? ' danger' : ''}" style="width:${(v / 5) * 100}%"></div></div>
        <strong style="width:14px;text-align:right;">${v}</strong>
      </div>
    `;
    $('mount-pick-info').innerHTML = `
      ${statBar('Massa', m.bars.massa, false)}
      ${statBar('Power', m.bars.power, false)}
      ${statBar('Grip', m.bars.grip, false)}
      ${statBar('Risiko Selip', m.bars.slip, true)}
      <div style="margin-top:6px;padding-top:6px;border-top:1px solid #CBD5E1;">
        <strong>SKILL (${m.skillName}):</strong> ${m.skillDesc}
      </div>
    `;

    // 4 slots summary
    const slots = [];
    if (isOnline) {
      for (const mem of state.members) {
        slots.push({
          color: GC.PLAYER_COLORS[mem.slot % 4],
          label: `${mem.name}${mem.isHost ? ' ★' : ''} (${GC.MOUNTS[mem.mountId].name})`
        });
      }
      if (state.fillBots) {
        let bIdx = 1;
        while (slots.length < 4) {
          slots.push({ color: GC.PLAYER_COLORS[slots.length % 4], label: `Bot ${bIdx++} (AI)` });
        }
      }
    } else {
      slots.push({ color: GC.PLAYER_COLORS[0], label: `${state.name || r.shortName} (Kamu)` });
      for (let i = 1; i < 4; i++) {
        slots.push({ color: GC.PLAYER_COLORS[i], label: `Bot AI ${i}` });
      }
    }
    $('lobby-slots').innerHTML = slots.map((s) => `
      <div class="slot-chip">
        <span class="slot-dot" style="background:${s.color}"></span>
        <span class="slot-text">${s.label}</span>
      </div>
    `).join('');
  }

  function triggerPreviewPop() {
    SFX.playAnimal(state.mountId);
    const holder = $('preview-pair-holder');
    holder.classList.remove('pop');
    void holder.offsetWidth;
    holder.classList.add('pop');
    const poses = ['charge', 'panic', 'normal'];
    state.previewPose = poses[(poses.indexOf(state.previewPose) + 1) % poses.length];
    holder.innerHTML = SL.renderCompositeHtml(state.riderId, state.mountId, state.previewPose, 102);
    if (state.previewPoseTimer) clearTimeout(state.previewPoseTimer);
    state.previewPoseTimer = setTimeout(() => {
      state.previewPose = 'normal';
      if (state.screen === 'lobby') {
        $('preview-pair-holder').innerHTML = SL.renderCompositeHtml(state.riderId, state.mountId, 'normal', 102);
      }
    }, 900);
  }

  function setConnecting(val) {
    state.connecting = Boolean(val);
    $('btn-create-room').disabled = state.connecting;
    $('btn-join-room').disabled = state.connecting;
  }

  function updatePingHud() {
    const el = $('hud-ping');
    if (!el) return;
    if (state.mode !== 'online' || useP2P || state.pingMs === null) {
      el.classList.add('hidden');
      state.lastPingText = '';
      state.lastPingLevel = '';
      return;
    }
    el.classList.remove('hidden');
    const txt = `${state.pingMs} ms`;
    const lvl = state.pingMs >= 150 ? 'bad' : state.pingMs >= 70 ? 'mid' : 'good';
    if (txt !== state.lastPingText) {
      state.lastPingText = txt;
      el.textContent = txt;
    }
    if (lvl !== state.lastPingLevel) {
      state.lastPingLevel = lvl;
      el.classList.toggle('mid', lvl === 'mid');
      el.classList.toggle('bad', lvl === 'bad');
    }
  }

  function clearWsTimers() {
    if (state.pingTimer) {
      clearInterval(state.pingTimer);
      state.pingTimer = null;
    }
    if (state.wsConnectTimer) {
      clearTimeout(state.wsConnectTimer);
      state.wsConnectTimer = null;
    }
  }

  function disconnectOnline() {
    setConnecting(false);
    clearWsTimers();
    state.pingMs = null;
    state.lastSentIdle = false;
    state.lastSentCharging = false;
    if (state.net) {
      const old = state.net;
      state.net = null;
      try { old.close(); } catch (_e) {}
    }
    updatePingHud();
  }

  function syncLoadout() {
    if (state.mode === 'online' && state.net) {
      state.net.send({
        type: 'update_loadout',
        name: state.name,
        riderId: state.riderId,
        mountId: state.mountId
      });
    }
  }

  function handleNetMessage(msg) {
    if (!msg || typeof msg.type !== 'string') return;
    if (msg.type === 'welcome') {
      state.myId = msg.playerId;
    } else if (msg.type === 'pong') {
      if (typeof msg.t === 'number') {
        state.pingMs = Math.max(0, Math.round(Date.now() - msg.t));
        updatePingHud();
      }
    } else if (msg.type === 'host_changed') {
      state.hostId = msg.hostId;
      const isHost = state.mode === 'solo' || state.hostId === state.myId;
      if (state.screen === 'podium') {
        $('btn-rematch').disabled = !isHost;
        $('btn-change-loadout').disabled = !isHost;
      } else if (state.screen === 'lobby') {
        renderLobby();
      }
    } else if (msg.type === 'room_joined') {
      setConnecting(false);
      state.mode = 'online';
      state.roomCode = msg.code;
      state.myId = msg.playerId;
      clearHomeStatus();
      showScreen('lobby');
    } else if (msg.type === 'lobby') {
      state.roomCode = msg.code;
      state.hostId = msg.hostId;
      state.fillBots = Boolean(msg.fillBots);
      state.members = msg.members || [];
      if (state.screen === 'game' || state.screen === 'podium') {
        showScreen('lobby');
      }
      renderLobby();
    } else if (msg.type === 'match_start') {
      resetVisualEffects();
      state.lastSentIdle = false;
      state.lastSentCharging = false;
      state.renderState = msg.state;
      showScreen('game');
      updatePingHud();
    } else if (msg.type === 'state') {
      state.renderState = msg.state;
      if (Array.isArray(msg.events)) {
        msg.events.forEach(handleGameEvent);
      }
      if (msg.state.phase === 'match_over' && state.screen !== 'podium') {
        openPodium(msg.state);
      }
    } else if (msg.type === 'error') {
      setConnecting(false);
      showHomeStatus(msg.message || 'Terjadi kesalahan.', false);
    }
  }

  function handleNetClose(reason) {
    setConnecting(false);
    clearWsTimers();
    state.pingMs = null;
    state.net = null;
    updatePingHud();
    if (state.mode === 'online' && state.screen !== 'home') {
      showHomeStatus(reason || 'Koneksi ke room terputus.', false);
      state.mode = 'solo';
      state.roomCode = null;
      showScreen('home');
    } else if (reason) {
      showHomeStatus(reason, false);
    }
  }

  function connectWebSocket(queryPath, onOpenAction) {
    disconnectOnline();
    setConnecting(true);
    let opened = false;
    const ws = new WebSocket(`${serverWsBase}/ws${queryPath}`);
    const adapter = {
      send: (obj) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(obj));
        }
      },
      close: () => {
        try { ws.close(); } catch (_e) {}
      }
    };
    state.net = adapter;

    state.wsConnectTimer = setTimeout(() => {
      if (!opened && state.net === adapter) {
        disconnectOnline();
        showHomeStatus('Koneksi ke server habis waktu. Coba lagi ya.', false);
      }
    }, 10000);

    ws.onopen = () => {
      if (state.net !== adapter) return;
      opened = true;
      if (state.wsConnectTimer) {
        clearTimeout(state.wsConnectTimer);
        state.wsConnectTimer = null;
      }
      adapter.send({ type: 'ping', t: Date.now() });
      state.pingTimer = setInterval(() => {
        if (state.net === adapter && ws.readyState === WebSocket.OPEN) {
          adapter.send({ type: 'ping', t: Date.now() });
        }
      }, 3000);
      onOpenAction(adapter);
    };
    ws.onerror = () => {
      if (state.net !== adapter) return;
      setConnecting(false);
      showHomeStatus('Gagal terhubung ke server mabar. Coba lagi atau main Solo vs 3 Bot.', false);
    };
    ws.onclose = () => {
      if (state.net === adapter) {
        handleNetClose(opened ? 'Koneksi ke room terputus.' : '');
      }
    };
    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch (_e) {
        return;
      }
      handleNetMessage(msg);
    };
  }

  function createOnlineRoom() {
    if (state.connecting) return;
    const profile = { name: state.name, riderId: state.riderId, mountId: state.mountId };
    if (useP2P) {
      if (!window.P2PNet || !window.P2PNet.isAvailable()) {
        showHomeStatus('Fitur mabar belum siap dimuat. Muat ulang halaman lalu coba lagi.', false);
        return;
      }
      disconnectOnline();
      setConnecting(true);
      showHomeStatus('Membuat room online...', true);
      state.net = window.P2PNet.createRoom(profile, {
        onMessage: handleNetMessage,
        onError: (msg) => {
          disconnectOnline();
          showHomeStatus(msg, false);
        },
        onClose: handleNetClose
      });
      return;
    }

    showHomeStatus('Membuat room online...', true);
    connectWebSocket('?action=create', (net) => {
      net.send({
        type: 'create_room',
        name: profile.name,
        riderId: profile.riderId,
        mountId: profile.mountId
      });
    });
  }

  function joinOnlineRoom(code) {
    if (state.connecting) return;
    const profile = { name: state.name, riderId: state.riderId, mountId: state.mountId };
    if (useP2P) {
      if (!window.P2PNet || !window.P2PNet.isAvailable()) {
        showHomeStatus('Fitur mabar belum siap dimuat. Muat ulang halaman lalu coba lagi.', false);
        return;
      }
      disconnectOnline();
      setConnecting(true);
      showHomeStatus(`Menghubungkan ke room ${code}...`, true);
      state.net = window.P2PNet.joinRoom(code, profile, {
        onMessage: handleNetMessage,
        onError: (msg) => {
          disconnectOnline();
          showHomeStatus(msg, false);
        },
        onClose: handleNetClose
      });
      return;
    }

    showHomeStatus(`Menghubungkan ke room ${code}...`, true);
    connectWebSocket(`?action=join&room=${encodeURIComponent(code)}`, (net) => {
      net.send({
        type: 'join_room',
        code,
        name: profile.name,
        riderId: profile.riderId,
        mountId: profile.mountId
      });
    });
  }

  // --- SOLO ENGINE ---
  function startSoloMatch() {
    state.mode = 'solo';
    state.myId = 'p_local';
    state.hostId = 'p_local';

    const usedRiders = new Set([state.riderId]);
    const usedMounts = new Set([state.mountId]);
    const availRiders = GC.RIDER_IDS.filter((id) => !usedRiders.has(id));
    const availMounts = GC.MOUNT_IDS.filter((id) => !usedMounts.has(id));
    const botNames = ['Bot Udin', 'Bot Siti', 'Bot Budi'];

    const defs = [
      {
        id: 'p_local',
        name: state.name || GC.RIDERS[state.riderId].shortName,
        riderId: state.riderId,
        mountId: state.mountId,
        isBot: false
      }
    ];
    for (let i = 0; i < 3; i++) {
      defs.push({
        id: `bot_${i + 1}`,
        name: botNames[i],
        riderId: availRiders[i % availRiders.length],
        mountId: availMounts[i % availMounts.length],
        isBot: true
      });
    }

    resetVisualEffects();
    state.localWorld = GC.createWorld(defs);
    state.renderState = GC.serializeWorld(state.localWorld);
    showScreen('game');
  }

  function resetVisualEffects() {
    state.smoothPos = {};
    state.particles = [];
    state.floatTexts = [];
    state.skidMarks = [];
    state.fallingIce = [];
    state.shockwaves = [];
    state.shakeTimer = 0;
    state.alertTimer = 0;
    $('round-overlay').classList.add('hidden');
    $('alert-banner').classList.add('hidden');
  }

  // --- VFX EVENTS ---
  function addParticles(x, y, count, color, speedMin, speedMax, size) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speedMin + Math.random() * (speedMax - speedMin);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.28 + Math.random() * 0.28,
        maxLife: 0.56,
        color,
        size: size || (3 + Math.random() * 4)
      });
    }
  }

  function addFloatText(x, y, text, color, scale) {
    state.floatTexts.push({
      x, y, text,
      color: color || '#FFE066',
      scale: scale || 1,
      life: 0.95,
      maxLife: 0.95
    });
  }

  function handleGameEvent(evt) {
    if (!evt) return;
    if (evt.type === 'dash') {
      SFX.playDash(evt.mountId, evt.ratio);
      addParticles(evt.x, evt.y + 8, 8, evt.chili ? '#FB923C' : '#E0F2FE', 50, 140, 4);
    } else if (evt.type === 'bonk') {
      SFX.playBonk(evt.mountId, evt.counter);
      state.shakeTimer = evt.counter ? 0.2 : 0.12;
      state.shakeMag = evt.counter ? 9 : 6;
      addParticles(evt.x, evt.y - 6, evt.counter ? 18 : 12, '#FDE047', 80, 240, 5.5);
      addFloatText(evt.x, evt.y - 44, evt.counter ? 'COUNTER BONK!' : 'BONK!', evt.counter ? '#FB7185' : '#FFE066', evt.counter ? 1.25 : 1.05);
    } else if (evt.type === 'clash') {
      SFX.playClash();
      state.shakeTimer = 0.24;
      state.shakeMag = 11;
      addParticles(evt.x, evt.y - 8, 24, '#FFFFFF', 100, 280, 6);
      addFloatText(evt.x, evt.y - 48, 'CLASH!', '#FFFFFF', 1.35);
    } else if (evt.type === 'reflect') {
      SFX.playBonk('domba', true);
      state.shakeTimer = 0.16;
      state.shakeMag = 8;
      addParticles(evt.x, evt.y, 16, '#FFFFFF', 80, 220, 6);
      addFloatText(evt.x, evt.y - 42, 'MEMBAL!', '#67E8F9', 1.2);
    } else if (evt.type === 'skid') {
      SFX.playSkid();
      addFloatText(evt.x, evt.y - 38, 'NYEROSOT!', '#BAE6FD', 0.96);
    } else if (evt.type === 'skill') {
      SFX.playSkill(evt.mountId);
      addFloatText(evt.x, evt.y - 52, evt.label || 'SKILL!', '#6EE7B7', 1.02);
      if (evt.radius) {
        state.shockwaves.push({ x: evt.x, y: evt.y, r: 16, maxR: evt.radius, life: 0.35, maxLife: 0.35, color: '#FACC15' });
      }
      addParticles(evt.x, evt.y, 12, '#A7F3D0', 60, 170, 5);
    } else if (evt.type === 'powerup_pick') {
      SFX.playPowerup();
      addFloatText(evt.x, evt.y - 40, evt.kind === 'chili' ? 'CABAI! +POWER' : 'ANTI-SELIP!', evt.kind === 'chili' ? '#FB923C' : '#38BDF8', 1.05);
      addParticles(evt.x, evt.y, 14, evt.kind === 'chili' ? '#F97316' : '#38BDF8', 70, 180, 5);
    } else if (evt.type === 'ko') {
      SFX.playSplash();
      state.shakeTimer = 0.18;
      state.shakeMag = 7;
      addParticles(evt.x, evt.y, 20, '#E0F2FE', 60, 220, 6);
      addFloatText(evt.x, evt.y - 34, `CEBUR! +1 ${evt.attackerName}`, '#FFE066', 1.08);
    } else if (evt.type === 'self_fall') {
      SFX.playSplash();
      addParticles(evt.x, evt.y, 18, '#E0F2FE', 50, 190, 5.5);
      addFloatText(evt.x, evt.y - 30, 'KECEBUR!', '#93C5FD', 1.05);
    } else if (evt.type === 'shrink_warn') {
      SFX.playWarn();
      state.alertText = evt.label || 'Es luar retak!';
      state.alertTimer = 2.8;
    } else if (evt.type === 'shrink_drop') {
      SFX.playSplash();
      state.shakeTimer = 0.22;
      state.shakeMag = 8;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rMid = (evt.prevRadius + evt.radius) / 2;
        state.fallingIce.push({
          x: Math.cos(a) * rMid,
          y: Math.sin(a) * rMid,
          vx: Math.cos(a) * (40 + Math.random() * 60),
          vy: Math.sin(a) * (40 + Math.random() * 60),
          rot: Math.random() * Math.PI,
          size: 16 + Math.random() * 16,
          life: 1.0
        });
      }
      if (evt.suddenDeath) {
        state.alertText = 'SUDDEN DEATH! SUPER LICIN!';
        state.alertTimer = 3.0;
      }
    } else if (evt.type === 'round_win') {
      SFX.playWin();
      $('round-title').textContent = `${evt.winnerName} Menang Ronde ${evt.round}!`;
      $('round-subtitle').textContent = '+2 Poin Bertahan Terakhir';
      $('round-overlay').classList.remove('hidden');
    } else if (evt.type === 'round_draw') {
      $('round-title').textContent = `Ronde ${evt.round} Seri!`;
      $('round-subtitle').textContent = 'Semua tercebur bareng!';
      $('round-overlay').classList.remove('hidden');
    } else if (evt.type === 'round_start') {
      $('round-overlay').classList.add('hidden');
      state.smoothPos = {};
      state.skidMarks = [];
      state.alertText = `RONDE ${evt.round}!`;
      state.alertTimer = 1.6;
    } else if (evt.type === 'match_over') {
      SFX.playWin();
      $('round-overlay').classList.add('hidden');
    }
  }

  // --- PODIUM ---
  function openPodium(worldState) {
    showScreen('podium');
    const podium = worldState.podium || [];
    const winner = podium[0];
    $('podium-winner-sub').textContent = winner ? `${winner.name} (${winner.score} Poin) menguasai arena es!` : 'Pertandingan selesai!';

    // Display 2nd, 1st, 3rd classic order
    const ordered = [podium[1], podium[0], podium[2]].filter(Boolean);
    $('podium-grid').innerHTML = ordered.map((pl) => `
      <div class="podium-col rank-${pl.rank}">
        <div style="font-size:12px;font-weight:900;color:#0F172A;">${pl.name}</div>
        <div>${SL.renderCompositeHtml(pl.riderId, pl.mountId, pl.rank === 1 ? 'normal' : 'panic', pl.rank === 1 ? 82 : 68)}</div>
        <div class="podium-base">
          <div>#${pl.rank}</div>
          <div style="font-size:12px;">${pl.score} Poin</div>
        </div>
      </div>
    `).join('');

    const titles = worldState.titles || [];
    $('podium-titles').innerHTML = titles.map((t) => `
      <div class="title-row">
        <span class="title-name">🏅 ${t.title}</span>
        <span>${t.name} (${t.value})</span>
      </div>
    `).join('');

    const isHost = state.mode === 'solo' || state.hostId === state.myId;
    $('btn-rematch').disabled = !isHost;
    $('btn-change-loadout').disabled = !isHost;
  }

  // --- INPUT HANDLING (Multi-touch + PC Keyboard) ---
  function gatherCombinedInput() {
    let dx = state.joy.dx;
    let dy = state.joy.dy;
    if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) {
      if (state.kb.left) dx -= 1;
      if (state.kb.right) dx += 1;
      if (state.kb.up) dy -= 1;
      if (state.kb.down) dy += 1;
    }
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    state.input.dx = dx;
    state.input.dy = dy;
    state.input.charging = (state.pushTouchId !== null) || (state.pushPointerId !== null) || state.kb.charge;
  }

  function setupControls() {
    const gameScreen = $('screen-game');
    const joyZone = $('joy-zone');
    const joyBase = $('joy-base');
    const joyKnob = $('joy-knob');
    const btnPush = $('btn-push');
    const btnSkill = $('btn-skill');
    const maxR = 44;
    let usingTouch = false;
    let skillPressTimer = null;

    function isHudTarget(target) {
      return Boolean(target && target.closest && target.closest('.hud-right'));
    }

    function distToCenter(rect, x, y) {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = x - cx;
      const dy = y - cy;
      return Math.sqrt(dx * dx + dy * dy);
    }

    function hitTestControl(x, y) {
      const sr = btnSkill.getBoundingClientRect();
      if (sr.width > 0 && distToCenter(sr, x, y) <= sr.width / 2 + 16) return 'skill';

      const pr = btnPush.getBoundingClientRect();
      if (pr.width > 0 && distToCenter(pr, x, y) <= pr.width / 2 + 28) return 'push';

      const jr = joyZone.getBoundingClientRect();
      const vw = window.innerWidth || 390;
      const vh = window.innerHeight || 844;
      if ((jr.width > 0 && distToCenter(jr, x, y) <= jr.width / 2 + 42) || (x < vw * 0.5 && y > vh * 0.45)) {
        return 'joy';
      }
      if (x >= vw * 0.58 && y > vh * 0.62) return 'push';
      return null;
    }

    function updateKnobFromXY(clientX, clientY) {
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rx = clientX - cx;
      const ry = clientY - cy;
      const d = Math.sqrt(rx * rx + ry * ry);
      const clamped = Math.min(maxR, d);
      const nx = d > 0.1 ? (rx / d) : 0;
      const ny = d > 0.1 ? (ry / d) : 0;
      joyKnob.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
      joyBase.classList.add('active');
      joyKnob.classList.add('active');
      state.joy.dx = (nx * clamped) / maxR;
      state.joy.dy = (ny * clamped) / maxR;
    }

    function clearJoystick() {
      state.joy.activeId = null;
      state.joy.touchId = null;
      state.joy.dx = 0;
      state.joy.dy = 0;
      joyKnob.style.transform = 'translate(0px, 0px)';
      joyBase.classList.remove('active');
      joyKnob.classList.remove('active');
    }

    function triggerSkillTap() {
      state.input.skill = true;
      sendOnlineInputNow();
      btnSkill.classList.add('pressed');
      if (skillPressTimer) clearTimeout(skillPressTimer);
      skillPressTimer = setTimeout(() => {
        btnSkill.classList.remove('pressed');
      }, 160);
    }

    function findTouchById(touchList, id) {
      if (!touchList || id === null) return null;
      for (let i = 0; i < touchList.length; i++) {
        if (touchList[i].identifier === id) return touchList[i];
      }
      return null;
    }

    // --- JALUR A: UNIFIED SINGLE-SURFACE MULTI-TOUCH ---
    gameScreen.addEventListener('touchstart', (ev) => {
      if (state.screen !== 'game' || isHudTarget(ev.target)) return;
      usingTouch = true;
      ev.preventDefault();
      SFX.unlock();

      for (let i = 0; i < ev.changedTouches.length; i++) {
        const t = ev.changedTouches[i];
        const hit = hitTestControl(t.clientX, t.clientY);
        if (hit === 'skill') {
          triggerSkillTap();
        } else if (hit === 'push' && state.pushTouchId === null && t.identifier !== state.joy.touchId) {
          state.pushTouchId = t.identifier;
          btnPush.classList.add('charging');
        } else if (hit === 'joy' && state.joy.touchId === null && t.identifier !== state.pushTouchId) {
          state.joy.touchId = t.identifier;
          updateKnobFromXY(t.clientX, t.clientY);
        }
      }

      if (state.joy.touchId !== null) {
        const heldJoy = findTouchById(ev.touches, state.joy.touchId);
        if (heldJoy) updateKnobFromXY(heldJoy.clientX, heldJoy.clientY);
      }
    }, { passive: false });

    window.addEventListener('touchmove', (ev) => {
      if (state.screen !== 'game') return;
      const inArena = ev.target === gameScreen || (gameScreen.contains && gameScreen.contains(ev.target) && !isHudTarget(ev.target));
      if (state.joy.touchId !== null || state.pushTouchId !== null || inArena) {
        ev.preventDefault();
      }
      if (state.joy.touchId !== null) {
        const heldJoy = findTouchById(ev.touches, state.joy.touchId);
        if (heldJoy) updateKnobFromXY(heldJoy.clientX, heldJoy.clientY);
      }
    }, { passive: false });

    function syncTouchesAfterEnd(ev) {
      if (state.screen !== 'game') return;
      if (state.joy.touchId !== null) {
        const heldJoy = findTouchById(ev.touches, state.joy.touchId);
        if (heldJoy) {
          updateKnobFromXY(heldJoy.clientX, heldJoy.clientY);
        } else {
          clearJoystick();
        }
      }
      if (state.pushTouchId !== null) {
        const heldPush = findTouchById(ev.touches, state.pushTouchId);
        if (!heldPush) {
          state.pushTouchId = null;
          btnPush.classList.remove('charging');
          state.input.releaseDash = true;
          sendOnlineInputNow();
        }
      }
    }
    window.addEventListener('touchend', syncTouchesAfterEnd, { passive: false });
    window.addEventListener('touchcancel', syncTouchesAfterEnd, { passive: false });
    window.addEventListener('gesturestart', (ev) => {
      if (state.screen === 'game') ev.preventDefault();
    }, { passive: false });
    window.addEventListener('gesturechange', (ev) => {
      if (state.screen === 'game') ev.preventDefault();
    }, { passive: false });

    // --- JALUR B: MULTI-POINTER FALLBACK (Desktop / Mouse saat !usingTouch) ---
    gameScreen.addEventListener('pointerdown', (ev) => {
      if (usingTouch || state.screen !== 'game' || isHudTarget(ev.target)) return;
      const hit = hitTestControl(ev.clientX, ev.clientY);
      if (!hit) return;
      ev.preventDefault();
      SFX.unlock();
      if (hit === 'skill') {
        triggerSkillTap();
      } else if (hit === 'push' && state.pushPointerId === null && ev.pointerId !== state.joy.activeId) {
        state.pushPointerId = ev.pointerId;
        btnPush.classList.add('charging');
      } else if (hit === 'joy' && state.joy.activeId === null && ev.pointerId !== state.pushPointerId) {
        state.joy.activeId = ev.pointerId;
        updateKnobFromXY(ev.clientX, ev.clientY);
      }
    });
    window.addEventListener('pointermove', (ev) => {
      if (usingTouch || state.screen !== 'game') return;
      if (ev.pointerId !== state.joy.activeId) return;
      ev.preventDefault();
      updateKnobFromXY(ev.clientX, ev.clientY);
    });
    function releasePointer(ev) {
      if (usingTouch || state.screen !== 'game') return;
      if (ev.pointerId === state.joy.activeId) {
        clearJoystick();
      }
      if (ev.pointerId === state.pushPointerId) {
        state.pushPointerId = null;
        btnPush.classList.remove('charging');
        state.input.releaseDash = true;
        sendOnlineInputNow();
      }
    }
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    // PC Keyboard fallback
    window.addEventListener('keydown', (ev) => {
      if (state.screen !== 'game') return;
      if (ev.code === 'ArrowUp' || ev.code === 'KeyW') { state.kb.up = true; ev.preventDefault(); }
      if (ev.code === 'ArrowDown' || ev.code === 'KeyS') { state.kb.down = true; ev.preventDefault(); }
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') { state.kb.left = true; ev.preventDefault(); }
      if (ev.code === 'ArrowRight' || ev.code === 'KeyD') { state.kb.right = true; ev.preventDefault(); }
      if (ev.code === 'Space' && !ev.repeat) {
        SFX.unlock();
        state.kb.charge = true;
        btnPush.classList.add('charging');
        ev.preventDefault();
      }
      if ((ev.code === 'ShiftLeft' || ev.code === 'ShiftRight' || ev.code === 'KeyE') && !ev.repeat) {
        SFX.unlock();
        state.input.skill = true;
        sendOnlineInputNow();
        ev.preventDefault();
      }
    });
    window.addEventListener('keyup', (ev) => {
      if (ev.code === 'ArrowUp' || ev.code === 'KeyW') state.kb.up = false;
      if (ev.code === 'ArrowDown' || ev.code === 'KeyS') state.kb.down = false;
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') state.kb.left = false;
      if (ev.code === 'ArrowRight' || ev.code === 'KeyD') state.kb.right = false;
      if (ev.code === 'Space') {
        if (state.kb.charge) {
          state.kb.charge = false;
          btnPush.classList.remove('charging');
          state.input.releaseDash = true;
          sendOnlineInputNow();
        }
      }
    });
  }

  function sendOnlineInputNow() {
    if (state.mode !== 'online' || !state.net) return;
    gatherCombinedInput();
    const dx = Number(state.input.dx.toFixed(2));
    const dy = Number(state.input.dy.toFixed(2));
    const charging = Boolean(state.input.charging);
    const hasAction = Boolean(state.input.releaseDash || state.input.skill);
    const chargingChanged = charging !== state.lastSentCharging;
    const isIdle = dx === 0 && dy === 0 && !charging && !hasAction;

    if (isIdle && !chargingChanged && state.lastSentIdle) {
      return;
    }

    state.net.send({
      type: 'input',
      dx,
      dy,
      charging,
      releaseDash: state.input.releaseDash,
      skill: state.input.skill
    });
    state.lastSentIdle = isIdle;
    state.lastSentCharging = charging;
    state.input.releaseDash = false;
    state.input.skill = false;
  }

  // --- CANVAS RENDERER ---
  const canvas = $('game-canvas');
  const ctx = canvas.getContext('2d');
  let viewW = 400;
  let viewH = 700;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', () => {
    if (state.screen === 'game') resizeCanvas();
  });

  function startLoop() {
    stopLoop();
    state.lastFrameTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - state.lastFrameTime) / 1000);
      state.lastFrameTime = now;
      updateFrame(dt, now);
      drawFrame(now / 1000);
      state.rafId = requestAnimationFrame(tick);
    };
    state.rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function updateFrame(dt, now) {
    gatherCombinedInput();

    if (state.mode === 'solo' && state.localWorld) {
      // Feed inputs
      for (const p of state.localWorld.players) {
        if (p.isBot) {
          p.input = GC.computeBotInput(state.localWorld, p, dt);
        } else {
          p.input.dx = state.input.dx;
          p.input.dy = state.input.dy;
          p.input.charging = state.input.charging;
          if (state.input.releaseDash) {
            p.input.releaseDash = true;
            state.input.releaseDash = false;
          }
          if (state.input.skill) {
            p.input.skill = true;
            state.input.skill = false;
          }
        }
      }
      GC.stepWorld(state.localWorld, dt);
      const events = state.localWorld.events.splice(0, state.localWorld.events.length);
      events.forEach(handleGameEvent);
      state.renderState = GC.serializeWorld(state.localWorld);
      if (state.localWorld.phase === 'match_over' && state.screen !== 'podium') {
        openPodium(state.renderState);
        return;
      }
    } else if (state.mode === 'online') {
      const chargingChanged = Boolean(state.input.charging) !== state.lastSentCharging;
      if (chargingChanged || state.input.releaseDash || state.input.skill || now - state.lastInputSend >= 45) {
        state.lastInputSend = now;
        sendOnlineInputNow();
      }
    }

    // Visual trail ticks & smooth 60 FPS interpolation for online mode
    const ws = state.renderState;
    if (ws && ws.players) {
      const lerpAlpha = Math.min(1, dt * 22);
      for (const p of ws.players) {
        if (state.mode === 'online') {
          let sp = state.smoothPos[p.id];
          if (!sp || Math.hypot(p.x - sp.x, p.y - sp.y) > 120) {
            sp = { x: p.x, y: p.y };
            state.smoothPos[p.id] = sp;
          } else {
            sp.x += (p.x - sp.x) * lerpAlpha;
            sp.y += (p.y - sp.y) * lerpAlpha;
          }
        }
        if ((p.state === 'SKIDDING' || p.state === 'DASHING') && Math.random() < 0.72) {
          const tx = state.mode === 'online' && state.smoothPos[p.id] ? state.smoothPos[p.id].x : p.x;
          const ty = state.mode === 'online' && state.smoothPos[p.id] ? state.smoothPos[p.id].y : p.y;
          state.skidMarks.push({
            x: tx + (Math.random() - 0.5) * 12,
            y: ty + 12,
            r: p.state === 'DASHING' ? 6 : 5,
            life: 0.7,
            maxLife: 0.7,
            color: p.chiliTimer > 0 ? '#FB923C' : 'rgba(255,255,255,0.75)'
          });
        }
      }
    }

    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.alertTimer > 0) {
      state.alertTimer = Math.max(0, state.alertTimer - dt);
      $('alert-banner').textContent = state.alertText;
      $('alert-banner').classList.remove('hidden');
    } else {
      $('alert-banner').classList.add('hidden');
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floatTexts.length - 1; i >= 0; i--) {
      const ft = state.floatTexts[i];
      ft.y -= 42 * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatTexts.splice(i, 1);
    }
    for (let i = state.skidMarks.length - 1; i >= 0; i--) {
      state.skidMarks[i].life -= dt;
      if (state.skidMarks[i].life <= 0) state.skidMarks.splice(i, 1);
    }
    for (let i = state.fallingIce.length - 1; i >= 0; i--) {
      const fi = state.fallingIce[i];
      fi.x += fi.vx * dt;
      fi.y += fi.vy * dt;
      fi.rot += 1.6 * dt;
      fi.life -= dt;
      if (fi.life <= 0) state.fallingIce.splice(i, 1);
    }
    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) state.shockwaves.splice(i, 1);
    }

    updateHud();
  }

  function updateHud() {
    const ws = state.renderState;
    if (!ws) return;

    const scoreHtml = ws.players.map((p) => `
      <span class="score-pill${p.state === 'OUT' ? ' out' : ''}">
        <span class="dot" style="background:${p.color}"></span>
        <span>${p.score}/${ws.targetScore}</span>
      </span>
    `).join('');
    if (scoreHtml !== state.lastScoreHtml) {
      state.lastScoreHtml = scoreHtml;
      $('hud-scores').innerHTML = scoreHtml;
    }

    const sec = Math.floor(ws.roundTime || 0);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    const timerText = ws.suddenDeath ? `SD ${mm}:${ss}` : `${mm}:${ss}`;
    const timerDanger = Boolean(ws.suddenDeath || ws.warningRadius);
    if (timerText !== state.lastTimerText || timerDanger !== state.lastTimerDanger) {
      const timerEl = $('hud-timer');
      if (timerText !== state.lastTimerText) {
        state.lastTimerText = timerText;
        timerEl.textContent = timerText;
      }
      if (timerDanger !== state.lastTimerDanger) {
        state.lastTimerDanger = timerDanger;
        timerEl.classList.toggle('danger', timerDanger);
      }
    }

    const me = ws.players.find((p) => p.id === state.myId);
    const skillCooling = Boolean(me && me.skillCd > 0);
    const skillText = skillCooling ? `${me.skillCd.toFixed(1)}s` : 'SKILL';
    if (skillCooling !== state.lastSkillCooling || skillText !== state.lastSkillText) {
      if (skillCooling !== state.lastSkillCooling) {
        state.lastSkillCooling = skillCooling;
        $('btn-skill').classList.toggle('cooling', skillCooling);
      }
      if (skillText !== state.lastSkillText) {
        state.lastSkillText = skillText;
        $('btn-skill-label').textContent = skillText;
      }
    }
  }

  function drawFrame(time) {
    const ws = state.renderState;
    if (!ws) return;

    // Deep arctic ocean backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, viewH);
    bgGrad.addColorStop(0, '#1C6EA4');
    bgGrad.addColorStop(0.55, '#124A77');
    bgGrad.addColorStop(1, '#092B48');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle animated ocean waves
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const wy = ((i * 96 + time * 10) % (viewH + 60)) - 30;
      const wx = (i * 137) % Math.max(200, viewW - 80);
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 24, wy - 7, wx + 48, wy);
      ctx.stroke();
    }

    // Center camera slightly above bottom touch controls on portrait phones
    const arenaBaseDiam = GC.ARENA_CONFIG.initialRadius * 2 + 64;
    const isPortrait = viewH > viewW;
    const availH = isPortrait ? viewH - 270 : viewH - 80;
    const scale = Math.min(viewW / arenaBaseDiam, availH / arenaBaseDiam, 1.15);
    const centerX = viewW / 2;
    const centerY = isPortrait ? Math.max(viewH * 0.38, (viewH - 220) / 2 + 10) : viewH / 2 + 8;

    let sx = 0;
    let sy = 0;
    if (state.shakeTimer > 0) {
      sx = (Math.random() - 0.5) * 2 * state.shakeMag;
      sy = (Math.random() - 0.5) * 2 * state.shakeMag;
    }

    ctx.save();
    ctx.translate(centerX + sx, centerY + sy);
    ctx.scale(scale, scale);

    // Falling ice shards in water
    for (const fi of state.fallingIce) {
      ctx.save();
      ctx.translate(fi.x, fi.y);
      ctx.rotate(fi.rot);
      ctx.globalAlpha = Math.max(0, fi.life);
      ctx.fillStyle = '#B8EBFF';
      ctx.strokeStyle = '#3C9FD6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-fi.size / 2, -fi.size / 2, fi.size, fi.size * 0.72, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    const r = ws.radius;

    // 3D floating ice rim thickness (Polar Panic feel)
    ctx.fillStyle = '#1B6596';
    ctx.beginPath();
    ctx.arc(0, 26, r + 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3EA7DE';
    ctx.beginPath();
    ctx.arc(0, 14, r + 3, 0, Math.PI * 2);
    ctx.fill();

    // Ice surface top
    const iceGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.28, 20, 0, 0, r);
    iceGrad.addColorStop(0, '#F0FBFF');
    iceGrad.addColorStop(0.55, '#BCEEFF');
    iceGrad.addColorStop(1, '#7ED2FA');
    ctx.fillStyle = iceGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Glossy white ice sheen & cracks
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.3, r * 0.44, r * 0.22, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(45, 140, 196, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, r * 0.35);
    ctx.lineTo(-r * 0.38, r * 0.22);
    ctx.lineTo(-r * 0.25, r * 0.42);
    ctx.stroke();

    // Danger shrinking warning ring
    if (ws.warningRadius) {
      const pulse = 0.45 + 0.35 * Math.sin(time * 16);
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.lineWidth = Math.max(8, r - ws.warningRadius);
      ctx.beginPath();
      ctx.arc(0, 0, (r + ws.warningRadius) / 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, ws.warningRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Skid marks
    for (const sm of state.skidMarks) {
      ctx.globalAlpha = Math.max(0, (sm.life / sm.maxLife) * 0.7);
      ctx.fillStyle = sm.color;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Crisp white edge outline
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Shockwaves
    for (const sw of state.shockwaves) {
      ctx.save();
      ctx.globalAlpha = sw.life / sw.maxLife;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Power-ups on ice
    for (const pu of ws.powerups || []) {
      const bob = Math.sin(time * 5 + pu.id) * 4;
      ctx.save();
      ctx.translate(pu.x, pu.y + bob);
      ctx.fillStyle = 'rgba(12, 46, 74, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 14 - bob, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pu.kind === 'chili' ? '#FEF08A' : '#E0F2FE';
      ctx.strokeStyle = pu.kind === 'chili' ? '#DC2626' : '#0284C7';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '20px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pu.kind === 'chili' ? '🌶️' : '👟', 0, 1);
      ctx.restore();
    }

    // Players sorted by Y for clean 2.5D overlap
    const sortedPlayers = (ws.players || []).map((p) => {
      if (state.mode === 'online' && state.smoothPos[p.id]) {
        const sp = state.smoothPos[p.id];
        return Object.assign({}, p, { x: sp.x, y: sp.y });
      }
      return p;
    }).sort((a, b) => a.y - b.y);
    for (const p of sortedPlayers) {
      SL.drawMountedPlayer(ctx, p, time, p.id === state.myId);
    }

    // Particles
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating event texts
    for (const ft of state.floatTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.translate(ft.x, ft.y);
      ctx.scale(ft.scale, ft.scale);
      ctx.globalAlpha = alpha;
      ctx.font = '900 18px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 5;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  // --- WIRE BUTTONS ---
  function wireUi() {
    const nameInput = $('player-name');
    nameInput.value = state.name;
    nameInput.addEventListener('input', () => {
      state.name = nameInput.value.trim().slice(0, 14);
      try { localStorage.setItem('nyerosot_name', state.name); } catch (_e) {}
    });

    $('btn-solo').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      disconnectOnline();
      state.mode = 'solo';
      state.myId = 'p_local';
      state.hostId = 'p_local';
      clearHomeStatus();
      renderLobby();
      showScreen('lobby');
    });

    $('btn-create-room').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      createOnlineRoom();
    });

    $('btn-join-room').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      const code = $('join-code').value.toUpperCase().trim();
      if (code.length !== 4) {
        showHomeStatus('Masukkan kode room 4 huruf dulu ya.', false);
        return;
      }
      joinOnlineRoom(code);
    });

    $('btn-lobby-back').addEventListener('click', () => {
      SFX.playClick();
      if (state.mode === 'online' && state.net) {
        state.net.send({ type: 'leave_room' });
      }
      disconnectOnline();
      state.mode = 'solo';
      state.roomCode = null;
      clearHomeStatus();
      showScreen('home');
    });

    $('preview-stage').addEventListener('click', () => {
      SFX.unlock();
      triggerPreviewPop();
    });

    $('tab-rider').addEventListener('click', () => {
      SFX.playClick();
      state.lobbyTab = 'rider';
      renderLobby();
    });
    $('tab-mount').addEventListener('click', () => {
      SFX.playClick();
      state.lobbyTab = 'mount';
      renderLobby();
    });

    $('toggle-bots').addEventListener('change', (ev) => {
      if (state.mode === 'online' && state.net) {
        state.net.send({ type: 'toggle_bots', fillBots: ev.target.checked });
      }
    });

    $('btn-copy-link').addEventListener('click', async () => {
      const shareParams = new URLSearchParams();
      shareParams.set('room', state.roomCode);
      const paramServer = urlParams.get('server');
      if (paramServer) shareParams.set('server', paramServer);
      const url = `${location.origin}${location.pathname}?${shareParams.toString()}`;
      try {
        await navigator.clipboard.writeText(url);
        $('btn-copy-link').textContent = 'Link Disalin! Kirim ke Teman';
      } catch (_e) {
        $('btn-copy-link').textContent = `Kode: ${state.roomCode}`;
      }
      setTimeout(() => {
        $('btn-copy-link').textContent = 'Salin Link Room';
      }, 2200);
    });

    $('btn-start-game').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      if (state.mode === 'solo') {
        startSoloMatch();
      } else if (state.net) {
        state.net.send({ type: 'start_match' });
      }
    });

    $('btn-mute').addEventListener('click', () => {
      const m = SFX.setMuted(!SFX.isMuted());
      $('btn-mute').textContent = m ? '🔇' : '🔊';
    });

    $('btn-exit-game').addEventListener('click', () => {
      SFX.playClick();
      state.localWorld = null;
      if (state.mode === 'online' && state.net) {
        if (state.hostId === state.myId) {
          state.net.send({ type: 'back_to_lobby' });
        } else {
          state.net.send({ type: 'leave_room' });
          disconnectOnline();
          state.mode = 'solo';
          state.roomCode = null;
          clearHomeStatus();
          showScreen('home');
          return;
        }
      }
      renderLobby();
      showScreen('lobby');
    });

    $('btn-rematch').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      if (state.mode === 'solo') {
        startSoloMatch();
      } else if (state.net) {
        state.net.send({ type: 'rematch' });
      }
    });

    $('btn-change-loadout').addEventListener('click', () => {
      SFX.playClick();
      if (state.mode === 'online' && state.net) {
        state.net.send({ type: 'back_to_lobby' });
      } else {
        renderLobby();
        showScreen('lobby');
      }
    });
  }

  // Boot
  initHomeParade();
  wireUi();
  setupControls();
  SL.preloadAssets();

  // Auto-fill room code from ?room=XXXX link (works on GitHub Pages too!)
  const autoRoom = urlParams.get('room');
  if (autoRoom) {
    const cleanCode = autoRoom.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (cleanCode.length === 4) {
      $('join-code').value = cleanCode;
      showHomeStatus(`Kode room ${cleanCode} siap! Isi namamu lalu tekan GABUNG.`, true);
    }
  }
})();
