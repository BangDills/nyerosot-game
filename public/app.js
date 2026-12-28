(function () {
  'use strict';

  const GC = window.GameCore;
  const SL = window.SpriteLib;
  const SFX = window.SoundFX;

  const urlParams = new URLSearchParams(location.search);

  function escapeHtml(raw) {
    return String(raw || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeBaseUrls(raw) {
    const trimmed = String(raw || '').trim().replace(/\/+$/, '');
    if (!trimmed) return null;
    if (/^https:\/\//i.test(trimmed)) {
      return { httpBase: trimmed, wsBase: trimmed.replace(/^https:\/\//i, 'wss://') };
    }
    if (/^http:\/\//i.test(trimmed)) {
      return { httpBase: trimmed, wsBase: trimmed.replace(/^http:\/\//i, 'ws://') };
    }
    if (/^wss:\/\//i.test(trimmed)) {
      return { httpBase: trimmed.replace(/^wss:\/\//i, 'https://'), wsBase: trimmed };
    }
    if (/^ws:\/\//i.test(trimmed)) {
      return { httpBase: trimmed.replace(/^ws:\/\//i, 'http://'), wsBase: trimmed };
    }
    return null;
  }

  function resolveServerBase() {
    const paramServer = urlParams.get('server');
    if (paramServer) {
      const parsed = normalizeBaseUrls(paramServer);
      if (parsed) return parsed;
    }

    const forceP2P = Boolean(window.STANDALONE_OFFLINE)
      || location.protocol === 'file:'
      || urlParams.get('p2p') === '1';
    if (forceP2P) {
      return { httpBase: '', wsBase: '' };
    }

    const host = location.hostname || '';
    const isLocalOrWorker = host === 'localhost'
      || host === '127.0.0.1'
      || host.endsWith('.workers.dev');
    if (isLocalOrWorker) {
      const parsed = normalizeBaseUrls(location.origin);
      if (parsed) return parsed;
    }

    const cfgServer = window.NYEROSOT_CONFIG && window.NYEROSOT_CONFIG.serverUrl;
    if (cfgServer) {
      const parsed = normalizeBaseUrls(cfgServer);
      if (parsed) return parsed;
    }

    if (/(^|\.)github\.io$/i.test(host)) {
      return { httpBase: '', wsBase: '' };
    }

    const parsed = normalizeBaseUrls(location.origin);
    return parsed || { httpBase: '', wsBase: '' };
  }

  const serverBase = resolveServerBase();
  const serverHttpBase = serverBase.httpBase;
  const serverWsBase = serverBase.wsBase;
  const useP2P = !serverWsBase;

  const state = {
    mode: 'solo', // 'solo' | 'online'
    screen: 'home',
    selectStep: 'rider', // 'rider' | 'mount'
    name: (() => { try { return localStorage.getItem('nyerosot_name') || ''; } catch (_e) { return ''; } })(),
    roomName: '',
    riderId: 'bocah',
    mountId: 'domba',
    roomCode: null,
    myId: 'p_local',
    hostId: 'p_local',
    fillBots: true,
    gameMode: 'ffa', // 'ffa' | 'coop'
    mapId: 'normal', // 'normal' | 'ice_wall'
    members: [],
    net: null,
    connecting: false,
    roomPollTimer: null,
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
    mp: $('screen-multiplayer'),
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

  function showBanner(id, msg, isInfo) {
    const el = $(id);
    if (!el) return;
    el.textContent = msg;
    el.className = `status-banner${isInfo ? ' info' : ''}`;
  }

  function clearBanner(id) {
    const el = $(id);
    if (el) el.classList.add('hidden');
  }

  function showHomeStatus(msg, isInfo) { showBanner('home-status', msg, isInfo); }
  function clearHomeStatus() { clearBanner('home-status'); }

  function showActiveStatus(msg, isInfo) {
    if (state.screen === 'mp') {
      showBanner('mp-status', msg, isInfo);
    } else if (state.screen === 'lobby') {
      showBanner('lobby-status', msg, isInfo);
    } else {
      showBanner('home-status', msg, isInfo);
    }
  }

  function clearAllStatuses() {
    clearBanner('home-status');
    clearBanner('mp-status');
    clearBanner('lobby-status');
  }

  function stopRoomPolling() {
    if (state.roomPollTimer) {
      clearInterval(state.roomPollTimer);
      state.roomPollTimer = null;
    }
  }

  function startRoomPolling() {
    stopRoomPolling();
    if (useP2P || !serverHttpBase) return;
    state.roomPollTimer = setInterval(() => {
      if (state.screen === 'mp') {
        fetchRooms(true);
      } else {
        stopRoomPolling();
      }
    }, 4000);
  }

  function showScreen(name) {
    state.screen = name;
    const inGame = name === 'game';
    document.documentElement.classList.toggle('in-game', inGame);
    document.body.classList.toggle('in-game', inGame);
    Object.keys(screens).forEach((k) => {
      if (screens[k]) screens[k].classList.toggle('hidden', k !== name);
    });
    if (name === 'mp') {
      if ($('mp-player-name')) $('mp-player-name').value = state.name;
      fetchRooms(false);
      startRoomPolling();
    } else {
      stopRoomPolling();
    }
    if (inGame) {
      resizeCanvas();
      startLoop();
    } else {
      resetTouchControls();
      stopLoop();
    }
  }

  function initHomeParade() {
    const el = $('home-parade');
    el.innerHTML = GC.MOUNT_IDS.map((id) => `<img src="${SL.getMountSrc(id)}" alt="${GC.MOUNTS[id].name}" />`).join('');
  }

  // --- MULTIPLAYER HUB (ROOM BROWSER) ---
  async function fetchRooms(silent) {
    const listEl = $('room-list');
    const badgeEl = $('room-count-badge');
    if (!listEl || !badgeEl) return;

    if (useP2P || !serverHttpBase) {
      badgeEl.textContent = 'Kode Invit';
      listEl.innerHTML = '<div class="room-empty">Daftar room otomatis aktif di server online. Pakai kode invit 4 huruf di bawah!</div>';
      return;
    }

    if (!silent) {
      listEl.innerHTML = '<div class="room-empty">Memuat daftar room...</div>';
    }

    try {
      const resp = await fetch(`${serverHttpBase}/api/rooms`, { cache: 'no-store' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      renderRoomList(Array.isArray(data.rooms) ? data.rooms : []);
    } catch (_e) {
      if (!silent) {
        badgeEl.textContent = 'Offline';
        listEl.innerHTML = '<div class="room-empty">Belum bisa memuat daftar room. Coba tekan ↻ atau masukkan kode invit.</div>';
      }
    }
  }

  function renderRoomList(rooms) {
    const listEl = $('room-list');
    const badgeEl = $('room-count-badge');
    if (!listEl || !badgeEl) return;

    badgeEl.textContent = `${rooms.length} room`;
    if (!rooms.length) {
      listEl.innerHTML = '<div class="room-empty">Belum ada room terbuka. Jadi Host pertama yuk!</div>';
      return;
    }

    listEl.innerHTML = rooms.map((rm) => {
      const isPlaying = rm.status === 'playing';
      const isFull = rm.playerCount >= (rm.maxPlayers || 4);
      const disabled = isPlaying || isFull;
      const btnText = isPlaying ? 'Main' : isFull ? 'Penuh' : 'Gabung';
      const btnClass = disabled ? 'btn btn-sm' : 'btn btn-success btn-sm';
      const modeTag = rm.gameMode === 'coop' ? '2v2' : 'FFA';
      const mapTag = rm.mapId === 'ice_wall' ? '🧱 Tembok Es' : '🧊 Normal';
      return `
        <div class="room-item${isPlaying ? ' playing' : ''}">
          <div class="room-item-info">
            <div class="room-item-name">${escapeHtml(rm.roomName || ('Room ' + rm.hostName))}</div>
            <div class="room-item-sub">★ ${escapeHtml(rm.hostName || 'Host')} • ${modeTag} • ${mapTag} • ${escapeHtml(rm.code)}</div>
          </div>
          <div class="room-item-right">
            <span class="room-cap-pill">${rm.playerCount}/${rm.maxPlayers || 4}</span>
            <button type="button" class="${btnClass}" data-join-code="${escapeHtml(rm.code)}"${disabled ? ' disabled' : ''}>${btnText}</button>
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-join-code]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SFX.unlock();
        SFX.playClick();
        const code = btn.dataset.joinCode;
        if (code) joinOnlineRoom(code);
      });
    });
  }

  function syncModeMapButtons() {
    const isCoop = state.gameMode === 'coop';
    const isIce = state.mapId === 'ice_wall';
    const toggleActive = (id, active) => {
      const el = $(id);
      if (el) el.classList.toggle('active', Boolean(active));
    };
    toggleActive('mp-mode-ffa', !isCoop);
    toggleActive('mp-mode-coop', isCoop);
    toggleActive('mp-map-normal', !isIce);
    toggleActive('mp-map-ice', isIce);
    toggleActive('btn-mode-ffa', !isCoop);
    toggleActive('btn-mode-coop', isCoop);
    toggleActive('btn-map-normal', !isIce);
    toggleActive('btn-map-ice', isIce);
  }

  // --- PORTRAIT HERO PROFILE LOBBY (2-STEP) ---
  function starsText(count) {
    const n = Math.max(1, Math.min(5, count || 4));
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  function renderHeroPreviewContent() {
    const holder = $('preview-pair-holder');
    if (!holder) return;
    if (state.selectStep === 'rider') {
      holder.innerHTML = `<div style="width:120px;height:128px;">${SL.renderRiderSvg(state.riderId, state.previewPose, 'w-full-h-full')}</div>`;
    } else {
      holder.innerHTML = SL.renderCompositeHtml(state.riderId, state.mountId, state.previewPose, 100);
    }
  }

  function renderLobby() {
    const isOnline = state.mode === 'online';
    const isHost = !isOnline || state.hostId === state.myId;
    const isStep1 = state.selectStep === 'rider';
    const isCoop = state.gameMode === 'coop';

    const r = GC.RIDERS[state.riderId];
    const m = GC.MOUNTS[state.mountId];

    // Top bar
    $('lobby-step-badge').textContent = isStep1 ? '1/2 KARAKTER' : '2/2 HEWAN';
    $('lobby-room-pill').textContent = isOnline && state.roomCode ? state.roomCode : '';
    $('lobby-room-pill').classList.toggle('hidden', !isOnline || !state.roomCode);
    $('btn-copy-link').classList.toggle('hidden', !isOnline || !state.roomCode);

    // Hero Card theme & identity
    const cardEl = $('hero-profile-card');
    const theme = isStep1 ? (r.theme || ['#EF4444', '#991B1B']) : (m.theme || ['#38BDF8', '#0369A1']);
    const bannerBg = isStep1 ? (r.bannerBg || '#FFE066') : (m.bannerBg || '#FFE066');
    cardEl.style.setProperty('--card-from', theme[0]);
    cardEl.style.setProperty('--card-to', theme[1]);
    cardEl.style.setProperty('--banner-bg', bannerBg);

    $('hero-name-banner').textContent = isStep1 ? r.name : m.name;
    $('hero-role-badge').textContent = isStep1 ? (r.role || r.slotLabel) : m.role;
    $('hero-stars').textContent = starsText(isStep1 ? r.stars : m.stars);
    $('hero-desc').textContent = isStep1 ? r.desc : `${r.shortName} menaiki ${m.name} — klik kartu di bawah untuk ganti!`;
    renderHeroPreviewContent();

    // Slanted dark HUD panel inside hero card
    const hudPanel = $('hero-hud-panel');
    if (isStep1) {
      hudPanel.innerHTML = `
        <div class="expr-row">
          <div class="expr-tile">
            <div class="expr-tile-svg">${SL.renderRiderSvg(state.riderId, 'normal', 'w-full-h-full')}</div>
            <span class="expr-tile-label">Santai</span>
          </div>
          <div class="expr-tile">
            <div class="expr-tile-svg">${SL.renderRiderSvg(state.riderId, 'charge', 'w-full-h-full')}</div>
            <span class="expr-tile-label">Dorong</span>
          </div>
          <div class="expr-tile">
            <div class="expr-tile-svg">${SL.renderRiderSvg(state.riderId, 'panic', 'w-full-h-full')}</div>
            <span class="expr-tile-label">Nyerosot!</span>
          </div>
        </div>
      `;
    } else {
      const statBar = (label, v, danger) => `
        <div class="stat-row">
          <span class="stat-label">${label}</span>
          <div class="stat-track"><div class="stat-fill${danger ? ' danger' : ''}" style="width:${(v / 5) * 100}%"></div></div>
          <span class="stat-val">${v}</span>
        </div>
      `;
      hudPanel.innerHTML = `
        <div class="skill-showcase">
          <div class="skill-icon-box">${m.skillIcon || '⚡'}</div>
          <div class="skill-info">
            <div class="skill-name">SKILL: ${escapeHtml(m.skillName)}</div>
            <div class="skill-desc">${escapeHtml(m.skillDesc)}</div>
          </div>
        </div>
        <div class="stat-grid-2x2">
          ${statBar('Massa', m.bars.massa, false)}
          ${statBar('Power', m.bars.power, false)}
          ${statBar('Grip', m.bars.grip, false)}
          ${statBar('Selip', m.bars.slip, true)}
        </div>
      `;
    }

    // Roster Panels toggle
    $('picker-rider-panel').classList.toggle('hidden', !isStep1);
    $('picker-mount-panel').classList.toggle('hidden', isStep1);

    // Match Mode & Map bar (Step 2, Solo or Online)
    const matchBar = $('lobby-match-bar');
    if (matchBar) {
      matchBar.classList.toggle('hidden', isStep1);
      syncModeMapButtons();
      const lockSettings = isOnline && !isHost;
      ['btn-mode-ffa', 'btn-mode-coop', 'btn-map-normal', 'btn-map-ice'].forEach((id) => {
        if ($(id)) $(id).disabled = lockSettings;
      });
      if ($('coop-ff-note')) {
        $('coop-ff-note').classList.toggle('hidden', isStep1 || !isCoop);
      }
    }

    if (isStep1) {
      $('rider-pick-grid').innerHTML = GC.RIDER_IDS.map((id) => {
        const item = GC.RIDERS[id];
        const sel = id === state.riderId ? ' selected' : '';
        return `
          <button type="button" class="pick-card${sel}" data-rider="${id}">
            <div class="rider-thumb">${SL.renderRiderSvg(id, 'normal', 'w-full-h-full')}</div>
            <div class="pick-title">${escapeHtml(item.shortName)}</div>
          </button>
        `;
      }).join('');
      $('rider-pick-grid').querySelectorAll('[data-rider]').forEach((btn) => {
        btn.addEventListener('click', () => {
          SFX.unlock();
          SFX.playClick();
          state.riderId = btn.dataset.rider;
          state.previewPose = 'normal';
          syncLoadout();
          renderLobby();
        });
      });
    } else {
      $('mount-pick-grid').innerHTML = GC.MOUNT_IDS.map((id) => {
        const item = GC.MOUNTS[id];
        const sel = id === state.mountId ? ' selected' : '';
        const shortLabel = item.name.replace('Burung ', '').replace('Kerbau ', 'Kerbau');
        return `
          <button type="button" class="pick-card${sel}" data-mount="${id}">
            <img src="${SL.getMountSrc(id)}" alt="${escapeHtml(item.name)}" />
            <div class="pick-title">${escapeHtml(shortLabel)}</div>
          </button>
        `;
      }).join('');
      $('mount-pick-grid').querySelectorAll('[data-mount]').forEach((btn) => {
        btn.addEventListener('click', () => {
          SFX.unlock();
          state.mountId = btn.dataset.mount;
          state.previewPose = 'normal';
          SFX.playAnimal(state.mountId);
          syncLoadout();
          renderLobby();
        });
      });
    }

    // Multiplayer roster & Ready states
    const slotsWrap = $('lobby-slots-wrap');
    slotsWrap.classList.toggle('hidden', !isOnline);
    if (isOnline) {
      const slots = [];
      if (isCoop) {
        const blueHumans = state.members.filter((x) => x.team !== 'red');
        const redHumans = state.members.filter((x) => x.team === 'red');
        const pushTeamMember = (mem, teamId) => {
          const canSwap = mem.id === state.myId || isHost;
          slots.push({
            team: teamId,
            color: teamId === 'red' ? '#E11D48' : '#0284C7',
            label: `${mem.name}${mem.isHost ? ' ★' : ''}`,
            badgeClass: mem.ready ? 'ready-pill is-ready' : 'ready-pill',
            badgeText: mem.ready ? 'SIAP ✓' : 'Pilih...',
            swapId: mem.id,
            canSwap
          });
        };
        let bIdx = 1;
        const fillTeamBots = (arr, teamId) => {
          for (const mem of arr) pushTeamMember(mem, teamId);
          if (state.fillBots) {
            let count = arr.length;
            while (count < 2) {
              slots.push({
                team: teamId,
                color: teamId === 'red' ? '#E11D48' : '#0284C7',
                label: `Bot ${bIdx++}`,
                badgeClass: 'ready-pill is-bot',
                badgeText: 'BOT',
                swapId: null,
                canSwap: false
              });
              count += 1;
            }
          }
        };
        fillTeamBots(blueHumans, 'blue');
        fillTeamBots(redHumans, 'red');
      } else {
        for (const mem of state.members) {
          slots.push({
            team: null,
            color: GC.PLAYER_COLORS[mem.slot % 4],
            label: `${mem.name}${mem.isHost ? ' ★' : ''}`,
            badgeClass: mem.ready ? 'ready-pill is-ready' : 'ready-pill',
            badgeText: mem.ready ? 'SIAP ✓' : 'Pilih...',
            swapId: null,
            canSwap: false
          });
        }
        if (state.fillBots) {
          let bIdx = 1;
          while (slots.length < 4) {
            slots.push({
              team: null,
              color: GC.PLAYER_COLORS[slots.length % 4],
              label: `Bot ${bIdx++}`,
              badgeClass: 'ready-pill is-bot',
              badgeText: 'BOT',
              swapId: null,
              canSwap: false
            });
          }
        }
      }

      $('lobby-slots').innerHTML = slots.map((s) => {
        const teamClass = s.team ? ` team-${s.team}` : '';
        const teamBtn = s.team && s.swapId
          ? `<button type="button" class="team-swap-btn ${s.team}" data-swap-id="${escapeHtml(s.swapId)}" data-next-team="${s.team === 'blue' ? 'red' : 'blue'}"${s.canSwap ? '' : ' disabled'}>${s.team === 'blue' ? 'BIRU⇄' : 'MERAH⇄'}</button>`
          : '';
        return `
          <div class="slot-chip${teamClass}">
            <div class="slot-left">
              <span class="slot-dot" style="background:${s.color}"></span>
              <span class="slot-text">${escapeHtml(s.label)}</span>
            </div>
            ${teamBtn}
            <span class="${s.badgeClass}">${s.badgeText}</span>
          </div>
        `;
      }).join('');

      $('lobby-slots').querySelectorAll('[data-swap-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (state.mode !== 'online' || !state.net) return;
          SFX.unlock();
          SFX.playClick();
          state.net.send({
            type: 'set_team',
            targetId: btn.dataset.swapId,
            team: btn.dataset.nextTeam
          });
        });
      });

      $('bot-fill-row').classList.toggle('hidden', isStep1 || !isHost);
      $('toggle-bots').checked = state.fillBots;
      $('toggle-bots').disabled = !isHost;
    }

    // Action bar toggle
    $('lobby-actions-step1').classList.toggle('hidden', !isStep1);
    $('lobby-actions-step2').classList.toggle('hidden', isStep1);

    if (!isStep1) {
      const readyBtn = $('btn-ready-toggle');
      const startBtn = $('btn-start-game');
      const myMem = state.members.find((x) => x.id === state.myId);
      const myReady = Boolean(myMem && myMem.ready);
      const totalHumans = state.members.length;
      const readyCount = state.members.filter((x) => x.ready).length;
      const allReady = totalHumans > 0 && readyCount === totalHumans;

      if (!isOnline) {
        readyBtn.classList.add('hidden');
        startBtn.classList.remove('hidden');
        startBtn.disabled = false;
        startBtn.textContent = 'Mulai Main!';
      } else {
        readyBtn.classList.remove('hidden');
        readyBtn.textContent = myReady ? 'Batal Siap' : 'Siap!';
        readyBtn.classList.toggle('btn-ready-active', myReady);

        if (isHost) {
          startBtn.classList.remove('hidden');
          startBtn.disabled = !allReady;
          startBtn.textContent = allReady ? 'Mulai Main!' : `Tunggu (${readyCount}/${totalHumans})`;
        } else {
          startBtn.classList.add('hidden');
        }
      }
    }
  }

  function triggerPreviewPop() {
    if (state.selectStep === 'mount') {
      SFX.playAnimal(state.mountId);
    } else {
      SFX.playClick();
    }
    const holder = $('preview-pair-holder');
    if (!holder) return;
    holder.classList.remove('pop');
    void holder.offsetWidth;
    holder.classList.add('pop');
    const poses = ['charge', 'panic', 'normal'];
    state.previewPose = poses[(poses.indexOf(state.previewPose) + 1) % poses.length];
    renderHeroPreviewContent();
    if (state.previewPoseTimer) clearTimeout(state.previewPoseTimer);
    state.previewPoseTimer = setTimeout(() => {
      state.previewPose = 'normal';
      if (state.screen === 'lobby') {
        renderHeroPreviewContent();
      }
    }, 900);
  }

  function setConnecting(val) {
    state.connecting = Boolean(val);
    if ($('btn-create-room')) $('btn-create-room').disabled = state.connecting;
    if ($('btn-join-room')) $('btn-join-room').disabled = state.connecting;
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
      state.selectStep = 'rider';
      clearAllStatuses();
      showScreen('lobby');
    } else if (msg.type === 'lobby') {
      state.roomCode = msg.code;
      state.roomName = msg.roomName || '';
      state.hostId = msg.hostId;
      state.fillBots = Boolean(msg.fillBots);
      state.gameMode = msg.gameMode === 'coop' ? 'coop' : 'ffa';
      state.mapId = msg.mapId === 'ice_wall' ? 'ice_wall' : 'normal';
      state.members = msg.members || [];
      if (state.screen === 'game' || state.screen === 'podium') {
        state.selectStep = 'mount';
        clearBanner('lobby-status');
        showScreen('lobby');
      }
      renderLobby();
    } else if (msg.type === 'match_start') {
      resetVisualEffects();
      clearAllStatuses();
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
      showActiveStatus(msg.message || 'Terjadi kesalahan.', false);
    }
  }

  function handleNetClose(reason) {
    setConnecting(false);
    clearWsTimers();
    state.pingMs = null;
    state.net = null;
    updatePingHud();
    if (state.mode === 'online' && state.screen !== 'home' && state.screen !== 'mp') {
      state.mode = 'solo';
      state.roomCode = null;
      showScreen('mp');
      showBanner('mp-status', reason || 'Koneksi ke room terputus.', false);
    } else if (reason) {
      showActiveStatus(reason, false);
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
        showActiveStatus('Koneksi ke server habis waktu. Coba lagi ya.', false);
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
      showActiveStatus('Gagal terhubung ke server mabar. Coba lagi atau main Solo vs 3 Bot.', false);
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

  function createOnlineRoom(roomNameRaw) {
    if (state.connecting) return;
    const profile = {
      name: state.name,
      roomName: roomNameRaw || '',
      riderId: state.riderId,
      mountId: state.mountId,
      gameMode: state.gameMode,
      mapId: state.mapId
    };
    if (useP2P) {
      if (!window.P2PNet || !window.P2PNet.isAvailable()) {
        showBanner('mp-status', 'Fitur mabar belum siap dimuat. Muat ulang halaman lalu coba lagi.', false);
        return;
      }
      disconnectOnline();
      setConnecting(true);
      showBanner('mp-status', 'Membuat room online...', true);
      state.net = window.P2PNet.createRoom(profile, {
        onMessage: handleNetMessage,
        onError: (msg) => {
          disconnectOnline();
          showBanner('mp-status', msg, false);
        },
        onClose: handleNetClose
      });
      return;
    }

    showBanner('mp-status', 'Membuat room online...', true);
    connectWebSocket('?action=create', (net) => {
      net.send({
        type: 'create_room',
        name: profile.name,
        roomName: profile.roomName,
        riderId: profile.riderId,
        mountId: profile.mountId,
        gameMode: profile.gameMode,
        mapId: profile.mapId
      });
    });
  }

  function joinOnlineRoom(code) {
    if (state.connecting) return;
    const profile = { name: state.name, riderId: state.riderId, mountId: state.mountId };
    if (useP2P) {
      if (!window.P2PNet || !window.P2PNet.isAvailable()) {
        showBanner('mp-status', 'Fitur mabar belum siap dimuat. Muat ulang halaman lalu coba lagi.', false);
        return;
      }
      disconnectOnline();
      setConnecting(true);
      showBanner('mp-status', `Menghubungkan ke room ${code}...`, true);
      state.net = window.P2PNet.joinRoom(code, profile, {
        onMessage: handleNetMessage,
        onError: (msg) => {
          disconnectOnline();
          showBanner('mp-status', msg, false);
        },
        onClose: handleNetClose
      });
      return;
    }

    showBanner('mp-status', `Menghubungkan ke room ${code}...`, true);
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
    const isCoop = state.gameMode === 'coop';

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
        team: isCoop ? 'blue' : null,
        isBot: false
      }
    ];
    for (let i = 0; i < 3; i++) {
      defs.push({
        id: `bot_${i + 1}`,
        name: botNames[i],
        riderId: availRiders[i % availRiders.length],
        mountId: availMounts[i % availMounts.length],
        team: isCoop ? (i === 0 ? 'blue' : 'red') : null,
        isBot: true
      });
    }

    resetVisualEffects();
    state.localWorld = GC.createWorld(defs, {
      gameMode: state.gameMode,
      mapId: state.mapId,
      maxRounds: GC.MAX_ROUNDS
    });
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
      addFloatText(evt.x, evt.y - 52, evt.label || 'SKILL!', evt.color || '#6EE7B7', 1.06);
      if (evt.radius) {
        state.shockwaves.push({ x: evt.x, y: evt.y, r: 16, maxR: evt.radius, life: 0.35, maxLife: 0.35, color: evt.color || '#FACC15' });
      }
      addParticles(evt.x, evt.y, 14, evt.color || '#A7F3D0', 60, 175, 5);
    } else if (evt.type === 'stun') {
      addFloatText(evt.x, evt.y - 56, 'STUN!', '#FACC15', 1.15);
      addParticles(evt.x, evt.y - 16, 10, '#FDE047', 50, 140, 4.5);
    } else if (evt.type === 'wall_crack') {
      SFX.playIceCrack();
      state.shakeTimer = 0.12;
      state.shakeMag = 5;
      addParticles(evt.x, evt.y, 12, '#BAE6FD', 60, 190, 5);
      addFloatText(evt.x, evt.y - 34, 'RETAK!', '#BAE6FD', 1.12);
    } else if (evt.type === 'wall_break') {
      SFX.playIceBreak();
      state.shakeTimer = 0.22;
      state.shakeMag = 10;
      addParticles(evt.x, evt.y, 24, '#E0F2FE', 80, 260, 6);
      const baseAng = typeof evt.angle === 'number' ? evt.angle : Math.atan2(evt.y, evt.x);
      for (let i = 0; i < 5; i++) {
        const a = baseAng + (Math.random() - 0.5) * 0.65;
        state.fallingIce.push({
          x: evt.x,
          y: evt.y,
          vx: Math.cos(a) * (70 + Math.random() * 90),
          vy: Math.sin(a) * (70 + Math.random() * 90),
          rot: Math.random() * Math.PI,
          size: 12 + Math.random() * 14,
          life: 0.9
        });
      }
      addFloatText(evt.x, evt.y - 38, 'HANCUR! 💥', '#38BDF8', 1.25);
    } else if (evt.type === 'powerup_pick') {
      SFX.playPowerup();
      addFloatText(evt.x, evt.y - 40, evt.kind === 'chili' ? 'CABAI! +POWER' : 'ANTI-SELIP!', evt.kind === 'chili' ? '#FB923C' : '#38BDF8', 1.05);
      addParticles(evt.x, evt.y, 14, evt.kind === 'chili' ? '#F97316' : '#38BDF8', 70, 180, 5);
    } else if (evt.type === 'friendly_ko') {
      SFX.playSplash();
      state.shakeTimer = 0.20;
      state.shakeMag = 8;
      addParticles(evt.x, evt.y, 22, '#FDA4AF', 70, 230, 6);
      addFloatText(evt.x, evt.y - 36, 'FRIENDLY KILL! 💀', '#FB7185', 1.18);
    } else if (evt.type === 'ko') {
      SFX.playSplash();
      state.shakeTimer = 0.18;
      state.shakeMag = 7;
      addParticles(evt.x, evt.y, 20, '#E0F2FE', 60, 220, 6);
      addFloatText(evt.x, evt.y - 34, `CEBUR! (${evt.attackerName})`, '#FFE066', 1.05);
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
      const maxR = evt.maxRounds || 5;
      $('round-title').textContent = `${evt.winnerName} Menang Ronde ${evt.round}/${maxR}!`;
      if (evt.gameMode === 'coop' && evt.teamScores) {
        $('round-subtitle').textContent = `Skor Tim: Biru ${evt.teamScores.blue} - ${evt.teamScores.red} Merah`;
      } else {
        $('round-subtitle').textContent = '+1 Poin Ronde';
      }
      $('round-overlay').classList.remove('hidden');
    } else if (evt.type === 'round_draw') {
      const maxR = evt.maxRounds || 5;
      $('round-title').textContent = `Ronde ${evt.round}/${maxR} Seri!`;
      $('round-subtitle').textContent = 'Semua tercebur bareng!';
      $('round-overlay').classList.remove('hidden');
    } else if (evt.type === 'round_start') {
      const maxR = evt.maxRounds || 5;
      $('round-overlay').classList.add('hidden');
      state.smoothPos = {};
      state.skidMarks = [];
      state.alertText = `RONDE ${evt.round}/${maxR}!`;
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
    const maxR = worldState.maxRounds || 5;
    const isCoop = worldState.gameMode === 'coop';
    const podiumEl = $('podium-grid');

    if (isCoop) {
      const ts = worldState.teamScores || { blue: 0, red: 0 };
      if (worldState.matchWinnerTeam === 'blue') {
        $('podium-winner-sub').textContent = `TIM BIRU JUARA! (${ts.blue} - ${ts.red})`;
      } else if (worldState.matchWinnerTeam === 'red') {
        $('podium-winner-sub').textContent = `TIM MERAH JUARA! (${ts.red} - ${ts.blue})`;
      } else {
        $('podium-winner-sub').textContent = `HASIL SERI! (Biru ${ts.blue} - ${ts.red} Merah)`;
      }
      podiumEl.className = 'podium-grid podium-grid-4';
      podiumEl.innerHTML = podium.map((pl) => `
        <div class="podium-col rank-${pl.rank}">
          <span class="podium-team-tag ${pl.team === 'red' ? 'red' : 'blue'}">${pl.team === 'red' ? 'TIM MERAH' : 'TIM BIRU'}</span>
          <div style="font-size:12px;font-weight:900;color:#0F172A;">${escapeHtml(pl.name)}</div>
          <div>${SL.renderCompositeHtml(pl.riderId, pl.mountId, pl.rank === 1 ? 'normal' : 'panic', 64)}</div>
          <div class="podium-base" style="height:56px;">
            <div>${pl.rank === 1 ? '🏆 #1' : '#2'}</div>
            <div style="font-size:11px;">${pl.score} Ronde • ${pl.kos} KO</div>
          </div>
        </div>
      `).join('');
    } else {
      const winner = podium[0];
      if (worldState.isDraw && winner) {
        $('podium-winner-sub').textContent = `SERI! ${winner.score}/${maxR} Ronde — mantap semua!`;
      } else {
        $('podium-winner-sub').textContent = winner
          ? `${winner.name} (${winner.score}/${maxR} Ronde) menguasai arena es!`
          : 'Pertandingan selesai!';
      }
      podiumEl.className = 'podium-grid';
      // Display 2nd, 1st, 3rd classic order
      const ordered = [podium[1], podium[0], podium[2]].filter(Boolean);
      podiumEl.innerHTML = ordered.map((pl) => `
        <div class="podium-col rank-${pl.rank}">
          <div style="font-size:12px;font-weight:900;color:#0F172A;">${escapeHtml(pl.name)}</div>
          <div>${SL.renderCompositeHtml(pl.riderId, pl.mountId, pl.rank === 1 ? 'normal' : 'panic', pl.rank === 1 ? 82 : 68)}</div>
          <div class="podium-base">
            <div>#${pl.rank}</div>
            <div style="font-size:12px;">${pl.score} Ronde</div>
          </div>
        </div>
      `).join('');
    }

    const titles = worldState.titles || [];
    $('podium-titles').innerHTML = titles.map((t) => `
      <div class="title-row">
        <span class="title-name">🏅 ${escapeHtml(t.title)}</span>
        <span>${escapeHtml(t.name)} (${escapeHtml(t.value)})</span>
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

    const roundHtml = `<span class="round-pill">R${ws.round || 1}/${ws.maxRounds || 5}</span>`;
    let scoreHtml = '';
    if (ws.gameMode === 'coop') {
      const ts = ws.teamScores || { blue: 0, red: 0 };
      const blueDots = ws.players
        .filter((p) => p.team !== 'red')
        .map((p) => `<span class="tdot blue${p.state === 'OUT' || p.state === 'FALLING' ? ' out' : ''}"></span>`)
        .join('');
      const redDots = ws.players
        .filter((p) => p.team === 'red')
        .map((p) => `<span class="tdot red${p.state === 'OUT' || p.state === 'FALLING' ? ' out' : ''}"></span>`)
        .join('');
      scoreHtml = `${roundHtml}<span class="team-score-pill"><span class="team-alive-dots">${blueDots}</span><span style="color:#38BDF8;">${ts.blue}</span><span style="opacity:0.6;">–</span><span style="color:#FB7185;">${ts.red}</span><span class="team-alive-dots">${redDots}</span></span>`;
    } else {
      const pills = ws.players.map((p) => `
        <span class="score-pill${p.state === 'OUT' ? ' out' : ''}">
          <span class="dot" style="background:${p.color}"></span>
          <span>${p.score}</span>
        </span>
      `).join('');
      scoreHtml = `${roundHtml}${pills}`;
    }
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

    // Breakable 3D Ice Wall Border (mapId === 'ice_wall')
    if (ws.mapId === 'ice_wall' && Array.isArray(ws.walls)) {
      const wallCount = GC.WALL_COUNT || 8;
      const segArc = (Math.PI * 2) / wallCount;
      const pad = 0.04;
      const rIn = r - 4;
      const rOut = r + 13;
      const rMid = (rIn + rOut) / 2;

      const traceSeg = (a0, a1, ox, oy) => {
        ctx.beginPath();
        ctx.arc(ox, oy, rOut, a0, a1);
        ctx.arc(ox, oy, rIn, a1, a0, true);
        ctx.closePath();
      };

      for (const w of ws.walls) {
        if (!w || w.hp <= 0) continue;
        const a0 = -Math.PI + w.id * segArc + pad;
        const a1 = -Math.PI + (w.id + 1) * segArc - pad;

        // 3D underside rim
        ctx.fillStyle = '#0369A1';
        traceSeg(a0, a1, 0, 6);
        ctx.fill();

        // Top glossy ice wall block
        const isCracked = w.hp === 1;
        ctx.fillStyle = w.flash > 0 ? '#FEF08A' : (isCracked ? '#BAE6FD' : '#E0F2FE');
        ctx.strokeStyle = '#0F3E64';
        ctx.lineWidth = 3;
        traceSeg(a0, a1, 0, 0);
        ctx.fill();
        ctx.stroke();

        if (!isCracked) {
          // Crisp specular highlight arc on intact walls
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, rMid + 1.5, a0 + 0.08, a1 - 0.08);
          ctx.stroke();
        } else {
          // Unmistakable jagged crack zig-zags on cracked walls (1 hit left)
          const aMid = (a0 + a1) / 2;
          ctx.strokeStyle = '#0C4A6E';
          ctx.lineWidth = 2.6;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          const drawCrack = (angC, spread) => {
            ctx.beginPath();
            ctx.moveTo(Math.cos(angC - spread * 0.6) * (rIn + 1), Math.sin(angC - spread * 0.6) * (rIn + 1));
            ctx.lineTo(Math.cos(angC + spread * 0.3) * rMid, Math.sin(angC + spread * 0.3) * rMid);
            ctx.lineTo(Math.cos(angC - spread * 0.25) * (rMid + 3), Math.sin(angC - spread * 0.25) * (rMid + 3));
            ctx.lineTo(Math.cos(angC + spread * 0.5) * (rOut - 1), Math.sin(angC + spread * 0.5) * (rOut - 1));
            ctx.stroke();
          };
          drawCrack(aMid, 0.08);
          drawCrack(a0 + segArc * 0.26, 0.06);
          drawCrack(a1 - segArc * 0.26, -0.06);
        }
      }
    }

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
  function setSharedName(val) {
    state.name = String(val || '').trim().slice(0, 14);
    try { localStorage.setItem('nyerosot_name', state.name); } catch (_e) {}
    if ($('player-name') && $('player-name').value !== val) $('player-name').value = val;
    if ($('mp-player-name') && $('mp-player-name').value !== val) $('mp-player-name').value = val;
  }

  function wireUi() {
    const nameInput = $('player-name');
    const mpNameInput = $('mp-player-name');
    nameInput.value = state.name;
    mpNameInput.value = state.name;

    nameInput.addEventListener('input', () => setSharedName(nameInput.value));
    mpNameInput.addEventListener('input', () => setSharedName(mpNameInput.value));

    $('btn-solo').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      disconnectOnline();
      state.mode = 'solo';
      state.myId = 'p_local';
      state.hostId = 'p_local';
      state.selectStep = 'rider';
      state.previewPose = 'normal';
      clearAllStatuses();
      renderLobby();
      showScreen('lobby');
    });

    $('btn-open-mp').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      clearAllStatuses();
      syncModeMapButtons();
      showScreen('mp');
    });

    const applyModeChoice = (nextMode, isHub) => {
      SFX.unlock();
      SFX.playClick();
      if (!isHub && state.mode === 'online') {
        if (state.hostId === state.myId && state.net) {
          state.net.send({ type: 'update_room_settings', gameMode: nextMode });
        }
        return;
      }
      state.gameMode = nextMode === 'coop' ? 'coop' : 'ffa';
      syncModeMapButtons();
      if (state.screen === 'lobby') renderLobby();
    };

    const applyMapChoice = (nextMap, isHub) => {
      SFX.unlock();
      SFX.playClick();
      if (!isHub && state.mode === 'online') {
        if (state.hostId === state.myId && state.net) {
          state.net.send({ type: 'update_room_settings', mapId: nextMap });
        }
        return;
      }
      state.mapId = nextMap === 'ice_wall' ? 'ice_wall' : 'normal';
      syncModeMapButtons();
      if (state.screen === 'lobby') renderLobby();
    };

    if ($('mp-mode-ffa')) $('mp-mode-ffa').addEventListener('click', () => applyModeChoice('ffa', true));
    if ($('mp-mode-coop')) $('mp-mode-coop').addEventListener('click', () => applyModeChoice('coop', true));
    if ($('mp-map-normal')) $('mp-map-normal').addEventListener('click', () => applyMapChoice('normal', true));
    if ($('mp-map-ice')) $('mp-map-ice').addEventListener('click', () => applyMapChoice('ice_wall', true));
    if ($('btn-mode-ffa')) $('btn-mode-ffa').addEventListener('click', () => applyModeChoice('ffa', false));
    if ($('btn-mode-coop')) $('btn-mode-coop').addEventListener('click', () => applyModeChoice('coop', false));
    if ($('btn-map-normal')) $('btn-map-normal').addEventListener('click', () => applyMapChoice('normal', false));
    if ($('btn-map-ice')) $('btn-map-ice').addEventListener('click', () => applyMapChoice('ice_wall', false));

    $('btn-mp-back').addEventListener('click', () => {
      SFX.playClick();
      clearAllStatuses();
      showScreen('home');
    });

    $('btn-refresh-rooms').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      fetchRooms(false);
    });

    $('btn-create-room').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      const customRoomName = $('room-name-input') ? $('room-name-input').value.trim().slice(0, 22) : '';
      createOnlineRoom(customRoomName);
    });

    $('btn-join-room').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      const code = $('join-code').value.toUpperCase().trim();
      if (code.length !== 4) {
        showBanner('mp-status', 'Masukkan kode room 4 huruf dulu ya.', false);
        return;
      }
      joinOnlineRoom(code);
    });

    $('btn-lobby-back').addEventListener('click', () => {
      SFX.playClick();
      clearAllStatuses();
      if (state.mode === 'online') {
        if (state.net) {
          state.net.send({ type: 'leave_room' });
        }
        disconnectOnline();
        state.mode = 'solo';
        state.roomCode = null;
        showScreen('mp');
        return;
      }
      showScreen('home');
    });

    $('preview-stage').addEventListener('click', () => {
      SFX.unlock();
      triggerPreviewPop();
    });

    $('hero-stage-tap').addEventListener('click', (ev) => {
      ev.stopPropagation();
      SFX.unlock();
      triggerPreviewPop();
    });

    $('btn-next-mount').addEventListener('click', () => {
      SFX.unlock();
      state.selectStep = 'mount';
      state.previewPose = 'normal';
      SFX.playAnimal(state.mountId);
      clearBanner('lobby-status');
      renderLobby();
    });

    $('btn-prev-rider').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      state.selectStep = 'rider';
      state.previewPose = 'normal';
      renderLobby();
    });

    $('btn-ready-toggle').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      if (state.mode !== 'online' || !state.net) return;
      const myMem = state.members.find((x) => x.id === state.myId);
      const nextReady = !(myMem && myMem.ready);
      clearBanner('lobby-status');
      state.net.send({ type: 'set_ready', ready: nextReady });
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
        $('btn-copy-link').textContent = '✓';
        showBanner('lobby-status', `Link undangan disalin! (Kode: ${state.roomCode})`, true);
      } catch (_e) {
        $('btn-copy-link').textContent = '!';
        showBanner('lobby-status', `Salin kode ini ke teman: ${state.roomCode}`, true);
      }
      setTimeout(() => {
        if ($('btn-copy-link')) $('btn-copy-link').textContent = '🔗';
      }, 1800);
    });

    $('btn-start-game').addEventListener('click', () => {
      SFX.unlock();
      SFX.playClick();
      if (state.mode === 'solo') {
        startSoloMatch();
      } else if (state.net) {
        const allReady = state.members.length > 0 && state.members.every((x) => x.ready);
        if (!allReady) {
          showBanner('lobby-status', 'Semua pemain harus klik SIAP dulu sebelum Host bisa mulai!', false);
          return;
        }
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
          clearAllStatuses();
          showScreen('mp');
          return;
        }
      }
      state.selectStep = 'mount';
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
        state.selectStep = 'rider';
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

  // Auto-open Multiplayer Hub with room code pre-filled from ?room=XXXX invite link
  const autoRoom = urlParams.get('room');
  if (autoRoom) {
    const cleanCode = autoRoom.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (cleanCode.length === 4) {
      $('join-code').value = cleanCode;
      showScreen('mp');
      showBanner('mp-status', `Kode room ${cleanCode} siap! Pastikan namamu terisi lalu klik GABUNG.`, true);
    }
  }
})();
