(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GameCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MAX_ROUNDS = 5;
  const TARGET_SCORE = MAX_ROUNDS;
  const MAX_PLAYERS = 4;
  const WALL_COUNT = 8;

  const PLAYER_COLORS = ['#E53935', '#F5B82E', '#7E57C2', '#00897B'];

  const GAME_MODES = {
    ffa: { id: 'ffa', name: 'Free For All', shortName: 'FFA' },
    coop: { id: 'coop', name: 'Co-op 2v2', shortName: '2v2' }
  };

  const MAPS = {
    normal: { id: 'normal', name: 'Normal', icon: '🧊' },
    ice_wall: { id: 'ice_wall', name: 'Tembok Es', icon: '🧱' }
  };

  const TEAMS = {
    blue: { id: 'blue', name: 'Tim Biru', color: '#0284C7' },
    red: { id: 'red', name: 'Tim Merah', color: '#E11D48' }
  };

  const RIDERS = {
    bocah: {
      id: 'bocah',
      name: 'Bocah Kampung',
      shortName: 'Bocah',
      slotLabel: 'P1',
      role: 'Si Gesit Heboh',
      color: '#E53935',
      theme: ['#EF4444', '#991B1B'],
      bannerBg: '#FFE066',
      stars: 4,
      desc: 'Kaos merah, celana biru, sandal jepit. Ekspresi paling heboh saat nyerosot!'
    },
    pakrt: {
      id: 'pakrt',
      name: 'Pak RT',
      shortName: 'Pak RT',
      slotLabel: 'P2',
      role: 'Tetua Arena',
      color: '#F5B82E',
      theme: ['#F59E0B', '#B45309'],
      bannerBg: '#FEF08A',
      stars: 4,
      desc: 'Peci hitam & batik emas. Sok tenang, tapi pecinya terbang pas panik.'
    },
    anakkos: {
      id: 'anakkos',
      name: 'Anak Kos',
      shortName: 'Anak Kos',
      slotLabel: 'P3',
      role: 'Santuy Tapi Ngeri',
      color: '#7E57C2',
      theme: ['#8B5CF6', '#4C1D95'],
      bannerBg: '#FDE047',
      stars: 4,
      desc: 'Hoodie ungu & sandal rumah. Ngantuk pas santai, langsung melek pas meleset.'
    },
    mbaktangguh: {
      id: 'mbaktangguh',
      name: 'Mbak Tangguh',
      shortName: 'Mbak',
      slotLabel: 'P4',
      role: 'Petarung Fokus',
      color: '#00897B',
      theme: ['#14B8A6', '#0F766E'],
      bannerBg: '#FFE066',
      stars: 5,
      desc: 'Ikat kepala emerald & rompi tosca. Fokus dan tangguh saat tabrakan.'
    }
  };

  const MOUNTS = {
    domba: {
      id: 'domba',
      name: 'Domba',
      role: 'All-Rounder / Bouncy',
      w: 260,
      h: 247,
      anchor: { x: 0.292, y: 0.446 },
      riderScale: 0.72,
      riderOffsetY: 5,
      drawScale: 0.34,
      mass: 1.0,
      power: 1.0,
      accel: 680,
      maxSpeed: 235,
      friction: 0.968,
      skidDur: 0.85,
      radius: 28,
      bounce: 1.35,
      skillCd: 6.0,
      skillName: 'Wool Puff',
      skillIcon: '🐑',
      skillDesc: '1,5 dtk bulu membal — penabrak justru terpental balik!',
      slipLabel: 'Sedang',
      theme: ['#38BDF8', '#0369A1'],
      bannerBg: '#FFE066',
      stars: 4,
      bars: { massa: 3, power: 3, grip: 3, slip: 3 }
    },
    kuda_poni: {
      id: 'kuda_poni',
      name: 'Kuda Poni',
      role: 'Heavy Charger',
      w: 260,
      h: 243,
      anchor: { x: 0.400, y: 0.497 },
      riderScale: 0.72,
      riderOffsetY: 8,
      drawScale: 0.365,
      mass: 1.25,
      power: 1.42,
      accel: 760,
      maxSpeed: 265,
      friction: 0.978,
      skidDur: 1.30,
      radius: 30,
      bounce: 1.05,
      skillCd: 5.5,
      skillName: 'Brake Kick',
      skillIcon: '🐴',
      skillDesc: 'Rem mendadak saat nyerosot sambil menendang musuh di belakang.',
      slipLabel: 'Sangat Tinggi',
      theme: ['#F43F5E', '#9F1239'],
      bannerBg: '#FFE066',
      stars: 4,
      bars: { massa: 4, power: 5, grip: 2, slip: 5 }
    },
    ayam: {
      id: 'ayam',
      name: 'Ayam Jago',
      role: 'Agile / Clutch',
      w: 260,
      h: 246,
      anchor: { x: 0.400, y: 0.500 },
      riderScale: 0.68,
      riderOffsetY: 4,
      drawScale: 0.32,
      mass: 0.72,
      power: 0.82,
      accel: 820,
      maxSpeed: 260,
      friction: 0.955,
      skidDur: 0.62,
      radius: 25,
      bounce: 1.10,
      skillCd: 5.0,
      skillName: 'Panic Flap',
      skillIcon: '🐓',
      skillDesc: 'Kepak sayap 0,45 dtk untuk lompat & menyelamatkan diri di bibir es!',
      slipLabel: 'Rendah',
      theme: ['#FB923C', '#B45309'],
      bannerBg: '#FEF08A',
      stars: 3,
      bars: { massa: 1, power: 2, grip: 4, slip: 2 }
    },
    kerbau_mini: {
      id: 'kerbau_mini',
      name: 'Kerbau Mini',
      role: 'Tank',
      w: 260,
      h: 212,
      anchor: { x: 0.358, y: 0.395 },
      riderScale: 0.72,
      riderOffsetY: 10,
      drawScale: 0.395,
      mass: 1.55,
      power: 1.22,
      accel: 540,
      maxSpeed: 205,
      friction: 0.962,
      skidDur: 0.95,
      radius: 32,
      bounce: 1.00,
      skillCd: 6.5,
      skillName: 'Heavy Stomp',
      skillIcon: '🐃',
      skillDesc: 'Hentak es (area kejut) + tahan dorongan selama 1,2 dtk.',
      slipLabel: 'Sedang',
      theme: ['#64748B', '#1E293B'],
      bannerBg: '#FFE066',
      stars: 5,
      bars: { massa: 5, power: 4, grip: 2, slip: 3 }
    },
    kangguru: {
      id: 'kangguru',
      name: 'Kangguru',
      role: 'Brawler / Kicker',
      w: 251,
      h: 260,
      anchor: { x: 0.527, y: 0.531 },
      riderScale: 0.68,
      riderOffsetY: 6,
      drawScale: 0.365,
      mass: 1.05,
      power: 1.25,
      accel: 760,
      maxSpeed: 255,
      friction: 0.966,
      skidDur: 0.88,
      radius: 28,
      bounce: 1.20,
      skillCd: 5.5,
      skillName: 'Kangaroo Kick',
      skillIcon: '🦵',
      skillDesc: 'Tendangan lompat ke depan — melontarkan musuh dengan keras!',
      slipLabel: 'Sedang',
      theme: ['#F97316', '#C2410C'],
      bannerBg: '#FFE066',
      stars: 4,
      bars: { massa: 3, power: 4, grip: 3, slip: 3 }
    },
    panda: {
      id: 'panda',
      name: 'Panda',
      role: 'Rolling Tank',
      w: 260,
      h: 212,
      anchor: { x: 0.306, y: 0.361 },
      riderScale: 0.70,
      riderOffsetY: 10,
      drawScale: 0.385,
      mass: 1.48,
      power: 1.15,
      accel: 590,
      maxSpeed: 215,
      friction: 0.972,
      skidDur: 1.05,
      radius: 31,
      bounce: 1.45,
      skillCd: 6.0,
      skillName: 'Panda Roll',
      skillIcon: '🐼',
      skillDesc: 'Menggulung jadi bola bulat 1,1 dtk — dorong & pantulkan semua musuh sekitar!',
      slipLabel: 'Tinggi',
      theme: ['#10B981', '#047857'],
      bannerBg: '#FFE066',
      stars: 5,
      bars: { massa: 5, power: 4, grip: 3, slip: 4 }
    },
    harimau: {
      id: 'harimau',
      name: 'Harimau',
      role: 'Apex Stunner',
      w: 260,
      h: 197,
      anchor: { x: 0.427, y: 0.435 },
      riderScale: 0.68,
      riderOffsetY: 9,
      drawScale: 0.385,
      mass: 1.22,
      power: 1.35,
      accel: 790,
      maxSpeed: 268,
      friction: 0.970,
      skidDur: 1.00,
      radius: 29,
      bounce: 1.05,
      skillCd: 6.5,
      skillName: 'Auman Maut',
      skillIcon: '🐯',
      skillDesc: 'Mengaum keras di area sekitar — bikin musuh terdekat STUN 1,5 dtk!',
      slipLabel: 'Sedang',
      theme: ['#F59E0B', '#B91C1C'],
      bannerBg: '#FFE066',
      stars: 5,
      bars: { massa: 4, power: 5, grip: 3, slip: 3 }
    },
    merak: {
      id: 'merak',
      name: 'Burung Merak',
      role: 'Acrobat / Evade',
      w: 253,
      h: 260,
      anchor: { x: 0.550, y: 0.542 },
      riderScale: 0.64,
      riderOffsetY: 5,
      drawScale: 0.365,
      mass: 0.78,
      power: 0.90,
      accel: 830,
      maxSpeed: 262,
      friction: 0.958,
      skidDur: 0.68,
      radius: 26,
      bounce: 1.15,
      skillCd: 4.8,
      skillName: 'Lompat Merak',
      skillIcon: '🦚',
      skillDesc: 'Loncat tinggi 0,65 dtk (EVADE) — kebal tabrakan, skill musuh, & pinggir es!',
      slipLabel: 'Rendah',
      theme: ['#06B6D4', '#6D28D9'],
      bannerBg: '#FEF08A',
      stars: 4,
      bars: { massa: 2, power: 2, grip: 4, slip: 2 }
    }
  };

  const RIDER_IDS = Object.keys(RIDERS);
  const MOUNT_IDS = Object.keys(MOUNTS);

  const ARENA_CONFIG = {
    initialRadius: 285,
    minRadius: 132,
    shrinkSchedule: [
      { warnAt: 15, dropAt: 18, nextRadius: 240, label: 'Es luar retak!' },
      { warnAt: 24, dropAt: 27, nextRadius: 195, label: 'Arena menyusut!' },
      { warnAt: 33, dropAt: 36, nextRadius: 150, label: 'Hati-hati pinggir!' },
      { warnAt: 42, dropAt: 45, nextRadius: 132, label: 'SUDDEN DEATH!' }
    ],
    powerupInterval: 11.0,
    powerupMax: 2,
    powerupRadius: 20,
    powerupDuration: 5.0
  };

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function hypot(x, y) {
    return Math.sqrt(x * x + y * y);
  }

  function defaultInput() {
    return {
      dx: 0,
      dy: 0,
      charging: false,
      releaseDash: false,
      skill: false
    };
  }

  function createWalls(mapId) {
    if (mapId !== 'ice_wall') return [];
    const walls = [];
    for (let i = 0; i < WALL_COUNT; i++) {
      walls.push({ id: i, hp: 2, maxHp: 2, hitCd: 0, flash: 0 });
    }
    return walls;
  }

  function isEnemy(world, a, b) {
    if (!a || !b || a.id === b.id) return false;
    if (world.gameMode === 'coop') return a.team !== b.team;
    return true;
  }

  function computeSpawnAngles(players, gameMode, round) {
    const count = players.length;
    const angles = new Array(count).fill(0);
    if (gameMode === 'coop') {
      const shift = (round - 1) * 0.25;
      const blueBase = [Math.PI * 0.78, -Math.PI * 0.78];
      const redBase = [-Math.PI * 0.22, Math.PI * 0.22];
      let bIdx = 0;
      let rIdx = 0;
      for (let i = 0; i < count; i++) {
        if (players[i].team === 'red') {
          angles[i] = redBase[rIdx % redBase.length] + shift + (Math.floor(rIdx / 2) * 0.22);
          rIdx += 1;
        } else {
          angles[i] = blueBase[bIdx % blueBase.length] + shift + (Math.floor(bIdx / 2) * 0.22);
          bIdx += 1;
        }
      }
      return angles;
    }
    const offset = (round - 1) * (Math.PI / 4);
    for (let i = 0; i < count; i++) {
      angles[i] = offset + (-Math.PI * 0.75) + (i * (Math.PI * 2)) / count;
    }
    return angles;
  }

  function makePlayerState(def, slot, spawnAngle, spawnDist, gameMode) {
    const mountId = MOUNTS[def.mountId] ? def.mountId : MOUNT_IDS[slot % MOUNT_IDS.length];
    const riderId = RIDERS[def.riderId] ? def.riderId : RIDER_IDS[slot % RIDER_IDS.length];
    const team = gameMode === 'coop' ? (def.team === 'red' ? 'red' : 'blue') : null;
    const x = Math.cos(spawnAngle) * spawnDist;
    const y = Math.sin(spawnAngle) * spawnDist;
    const faceAngle = Math.atan2(-y, -x);
    return {
      id: def.id,
      slot,
      name: (def.name || RIDERS[riderId].shortName).slice(0, 14),
      isBot: Boolean(def.isBot),
      team,
      color: team ? TEAMS[team].color : PLAYER_COLORS[slot % PLAYER_COLORS.length],
      riderId,
      mountId,
      score: 0,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: faceAngle,
      facing: Math.cos(faceAngle) >= 0 ? 1 : -1,
      state: 'MOVE', // MOVE, CHARGING, DASHING, SKIDDING, FALLING, OUT
      chargeTime: 0,
      chargeRatio: 0,
      dashTimer: 0,
      dashDirX: Math.cos(faceAngle),
      dashDirY: Math.sin(faceAngle),
      dashHit: false,
      skidTimer: 0,
      stunTimer: 0,
      fallTimer: 0,
      fallScale: 1,
      skillCd: 0,
      woolTimer: 0,
      anchorTimer: 0,
      ballTimer: 0,
      ballHitCds: {},
      roarStunTimer: 0,
      evadeTimer: 0,
      airTimer: 0,
      airMaxDur: 0.45,
      airPeak: 34,
      airHeight: 0,
      chiliTimer: 0,
      gripTimer: 0,
      lastHitBy: null,
      lastHitTime: -999,
      hitFlash: 0,
      input: defaultInput(),
      stats: {
        kos: 0,
        friendlyKills: 0,
        wins: 0,
        slips: 0,
        dodges: 0,
        selfFalls: 0,
        clashes: 0
      },
      botMem: {
        thinkTimer: 0,
        targetId: null,
        jitterAngle: 0,
        wantCharge: 0,
        wanderAngle: Math.random() * Math.PI * 2,
        nearMissCd: 0
      }
    };
  }

  function createWorld(playerDefs, options) {
    const opts = options || {};
    const gameMode = opts.gameMode === 'coop' ? 'coop' : 'ffa';
    const mapId = opts.mapId === 'ice_wall' ? 'ice_wall' : 'normal';
    const maxRounds = opts.maxRounds || MAX_ROUNDS;
    const world = {
      phase: 'playing', // playing, round_end, match_over
      gameMode,
      mapId,
      round: 1,
      maxRounds,
      time: 0,
      roundTime: 0,
      hitstop: 0,
      radius: ARENA_CONFIG.initialRadius,
      warningRadius: null,
      shrinkIndex: 0,
      suddenDeath: false,
      walls: createWalls(mapId),
      nextPowerupAt: 7.5,
      powerupSeq: 1,
      powerups: [],
      roundEndTimer: 0,
      roundWinnerId: null,
      roundWinnerTeam: null,
      matchWinnerId: null,
      matchWinnerTeam: null,
      isDraw: false,
      teamScores: { blue: 0, red: 0 },
      podium: [],
      titles: [],
      targetScore: maxRounds,
      players: [],
      events: []
    };

    const count = playerDefs.length;
    const spawnDist = ARENA_CONFIG.initialRadius * 0.56;
    const normalizedForAngles = playerDefs.map((d) => ({
      team: gameMode === 'coop' ? (d.team === 'red' ? 'red' : 'blue') : null
    }));
    const angles = computeSpawnAngles(normalizedForAngles, gameMode, 1);
    for (let i = 0; i < count; i++) {
      world.players.push(makePlayerState(playerDefs[i], i, angles[i], spawnDist, gameMode));
    }
    return world;
  }

  function resetRound(world) {
    world.phase = 'playing';
    world.round += 1;
    world.roundTime = 0;
    world.hitstop = 0;
    world.radius = ARENA_CONFIG.initialRadius;
    world.warningRadius = null;
    world.shrinkIndex = 0;
    world.suddenDeath = false;
    world.walls = createWalls(world.mapId);
    world.nextPowerupAt = 7.0;
    world.powerups = [];
    world.roundEndTimer = 0;
    world.roundWinnerId = null;
    world.roundWinnerTeam = null;

    const count = world.players.length;
    const spawnDist = ARENA_CONFIG.initialRadius * 0.56;
    const angles = computeSpawnAngles(world.players, world.gameMode, world.round);
    for (let i = 0; i < count; i++) {
      const p = world.players[i];
      const a = angles[i];
      p.x = Math.cos(a) * spawnDist;
      p.y = Math.sin(a) * spawnDist;
      p.vx = 0;
      p.vy = 0;
      p.angle = Math.atan2(-p.y, -p.x);
      p.facing = Math.cos(p.angle) >= 0 ? 1 : -1;
      p.state = 'MOVE';
      p.chargeTime = 0;
      p.chargeRatio = 0;
      p.dashTimer = 0;
      p.dashHit = false;
      p.skidTimer = 0;
      p.stunTimer = 0;
      p.fallTimer = 0;
      p.fallScale = 1;
      p.skillCd = 0;
      p.woolTimer = 0;
      p.anchorTimer = 0;
      p.ballTimer = 0;
      p.ballHitCds = {};
      p.roarStunTimer = 0;
      p.evadeTimer = 0;
      p.airTimer = 0;
      p.airMaxDur = 0.45;
      p.airPeak = 34;
      p.airHeight = 0;
      p.chiliTimer = 0;
      p.gripTimer = 0;
      p.lastHitBy = null;
      p.lastHitTime = -999;
      p.hitFlash = 0;
      p.input = defaultInput();
    }
    world.events.push({ type: 'round_start', round: world.round, maxRounds: world.maxRounds });
  }

  function emit(world, evt) {
    world.events.push(evt);
  }

  function getPlayerById(world, id) {
    for (let i = 0; i < world.players.length; i++) {
      if (world.players[i].id === id) return world.players[i];
    }
    return null;
  }

  function activateSkill(world, p, input) {
    if (p.state === 'FALLING' || p.state === 'OUT' || p.skillCd > 0 || p.roarStunTimer > 0) return false;
    const m = MOUNTS[p.mountId];
    p.skillCd = m.skillCd;

    if (p.mountId === 'domba') {
      p.woolTimer = 1.5;
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: p.x, y: p.y, color: '#E0F2FE', label: 'WOOL PUFF!' });
      return true;
    }

    if (p.mountId === 'kuda_poni') {
      // Brake immediately + kick enemies behind
      p.vx *= 0.2;
      p.vy *= 0.2;
      if (p.state === 'SKIDDING' || p.state === 'DASHING') {
        p.state = 'MOVE';
        p.skidTimer = 0;
        p.dashTimer = 0;
      }
      const bx = p.x - Math.cos(p.angle) * 34;
      const by = p.y - Math.sin(p.angle) * 34;
      for (let i = 0; i < world.players.length; i++) {
        const t = world.players[i];
        if (t.id === p.id || t.state === 'FALLING' || t.state === 'OUT' || t.evadeTimer > 0) continue;
        const d = hypot(t.x - bx, t.y - by);
        if (d <= 85) {
          const distP = hypot(t.x - p.x, t.y - p.y) || 1;
          const nx = d > 1 ? (t.x - p.x) / distP : -Math.cos(p.angle);
          const ny = d > 1 ? (t.y - p.y) / distP : -Math.sin(p.angle);
          const tm = MOUNTS[t.mountId];
          const anchorMult = t.anchorTimer > 0 ? 0.35 : 1.0;
          const kb = 420 * (1.15 / tm.mass) * anchorMult;
          t.vx = nx * kb;
          t.vy = ny * kb;
          t.lastHitBy = p.id;
          t.lastHitTime = world.time;
          t.hitFlash = 0.16;
          emit(world, { type: 'bonk', x: t.x, y: t.y, mountId: p.mountId, power: 0.75 });
        }
      }
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: bx, y: by, angle: p.angle, color: '#FDE047', label: 'BRAKE KICK!' });
      return true;
    }

    if (p.mountId === 'ayam') {
      // Emergency wing flap toward joystick or center of arena
      let dx = input.dx;
      let dy = input.dy;
      const mag = hypot(dx, dy);
      if (mag > 0.25) {
        dx /= mag;
        dy /= mag;
      } else {
        const distCenter = hypot(p.x, p.y);
        if (distCenter > 5) {
          dx = -p.x / distCenter;
          dy = -p.y / distCenter;
        } else {
          dx = Math.cos(p.angle);
          dy = Math.sin(p.angle);
        }
      }
      p.airTimer = 0.45;
      p.airMaxDur = 0.45;
      p.airPeak = 34;
      p.state = 'MOVE';
      p.skidTimer = 0;
      p.dashTimer = 0;
      p.vx = dx * 290;
      p.vy = dy * 290;
      p.angle = Math.atan2(dy, dx);
      if (Math.abs(dx) > 0.15) p.facing = dx >= 0 ? 1 : -1;
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: p.x, y: p.y, color: '#FEF08A', label: 'PANIC FLAP!' });
      return true;
    }

    if (p.mountId === 'kerbau_mini') {
      // Heavy stomp shockwave + anchor resist
      p.anchorTimer = 1.2;
      p.vx *= 0.25;
      p.vy *= 0.25;
      if (p.state === 'SKIDDING') {
        p.state = 'MOVE';
        p.skidTimer = 0;
      }
      for (let i = 0; i < world.players.length; i++) {
        const t = world.players[i];
        if (t.id === p.id || t.state === 'FALLING' || t.state === 'OUT' || t.evadeTimer > 0) continue;
        const dx = t.x - p.x;
        const dy = t.y - p.y;
        const d = hypot(dx, dy);
        if (d <= 115 && d > 0.1) {
          const tm = MOUNTS[t.mountId];
          const nx = dx / d;
          const ny = dy / d;
          const anchorMult = t.anchorTimer > 0 ? 0.35 : 1.0;
          const kb = (380 - d * 1.1) * (1.25 / tm.mass) * anchorMult;
          t.vx += nx * Math.max(180, kb);
          t.vy += ny * Math.max(180, kb);
          t.lastHitBy = p.id;
          t.lastHitTime = world.time;
          t.hitFlash = 0.16;
        }
      }
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: p.x, y: p.y, radius: 115, color: '#FACC15', label: 'HEAVY STOMP!' });
      return true;
    }

    if (p.mountId === 'kangguru') {
      // Jump-kick forward launching enemies in front
      const fx = Math.cos(p.angle);
      const fy = Math.sin(p.angle);
      if (p.state === 'SKIDDING' || p.state === 'CHARGING') {
        p.state = 'MOVE';
        p.skidTimer = 0;
        p.chargeTime = 0;
        p.chargeRatio = 0;
      }
      p.airTimer = 0.24;
      p.airMaxDur = 0.24;
      p.airPeak = 22;
      p.vx = fx * 220;
      p.vy = fy * 220;

      const kx = p.x + fx * 44;
      const ky = p.y + fy * 44;
      let hitAny = false;
      for (let i = 0; i < world.players.length; i++) {
        const t = world.players[i];
        if (t.id === p.id || t.state === 'FALLING' || t.state === 'OUT' || t.evadeTimer > 0) continue;
        const dx = t.x - p.x;
        const dy = t.y - p.y;
        const dP = hypot(dx, dy);
        const dK = hypot(t.x - kx, t.y - ky);
        const dotFwd = dP > 0.1 ? (dx * fx + dy * fy) / dP : 1;
        if (dK <= 68 || (dP <= 96 && dotFwd > 0.2)) {
          const tm = MOUNTS[t.mountId];
          const nx = dP > 0.1 ? (dx / dP) * 0.45 + fx * 0.55 : fx;
          const ny = dP > 0.1 ? (dy / dP) * 0.45 + fy * 0.55 : fy;
          const nlen = hypot(nx, ny) || 1;
          const anchorMult = t.anchorTimer > 0 ? 0.35 : 1.0;
          const counterMult = t.state === 'SKIDDING' ? 1.25 : 1.0;
          const kb = 540 * (1.25 / tm.mass) * anchorMult * counterMult;
          t.vx = (nx / nlen) * kb;
          t.vy = (ny / nlen) * kb;
          t.stunTimer = 0.30;
          t.lastHitBy = p.id;
          t.lastHitTime = world.time;
          t.hitFlash = 0.22;
          if (t.state === 'CHARGING') {
            t.state = 'MOVE';
            t.chargeTime = 0;
            t.chargeRatio = 0;
          }
          hitAny = true;
          emit(world, { type: 'bonk', x: t.x, y: t.y, mountId: p.mountId, counter: counterMult > 1, power: 0.9 });
        }
      }
      if (hitAny) {
        p.vx *= 0.25;
        p.vy *= 0.25;
      }
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: p.x + fx * 36, y: p.y + fy * 36, radius: 75, color: '#FB923C', label: 'TENDANG!' });
      return true;
    }

    if (p.mountId === 'panda') {
      // Curl into a round bouncing ball & blast surrounding enemies
      p.ballTimer = 1.1;
      p.ballHitCds = {};
      if (p.state === 'SKIDDING' || p.state === 'CHARGING') {
        p.state = 'MOVE';
        p.skidTimer = 0;
        p.chargeTime = 0;
        p.chargeRatio = 0;
      }
      for (let i = 0; i < world.players.length; i++) {
        const t = world.players[i];
        if (t.id === p.id || t.state === 'FALLING' || t.state === 'OUT' || t.evadeTimer > 0) continue;
        const dx = t.x - p.x;
        const dy = t.y - p.y;
        const d = hypot(dx, dy);
        if (d <= 118 && d > 0.1) {
          const tm = MOUNTS[t.mountId];
          const nx = dx / d;
          const ny = dy / d;
          const anchorMult = t.anchorTimer > 0 ? 0.35 : 1.0;
          const kb = 420 * (1.2 / tm.mass) * anchorMult;
          t.vx += nx * kb;
          t.vy += ny * kb;
          t.lastHitBy = p.id;
          t.lastHitTime = world.time;
          t.hitFlash = 0.18;
          emit(world, { type: 'bonk', x: t.x, y: t.y, mountId: p.mountId, power: 0.72 });
        }
      }
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: p.x, y: p.y, radius: 118, color: '#34D399', label: 'PANDA BALL!' });
      return true;
    }

    if (p.mountId === 'harimau') {
      // Fierce roar stuns all nearby enemies for 1.5s
      if (p.state === 'SKIDDING') {
        p.state = 'MOVE';
        p.skidTimer = 0;
      }
      for (let i = 0; i < world.players.length; i++) {
        const t = world.players[i];
        if (t.id === p.id || t.state === 'FALLING' || t.state === 'OUT' || t.evadeTimer > 0) continue;
        const dx = t.x - p.x;
        const dy = t.y - p.y;
        const d = hypot(dx, dy);
        if (d <= 155) {
          const tm = MOUNTS[t.mountId];
          const nx = d > 0.1 ? dx / d : Math.cos(p.angle);
          const ny = d > 0.1 ? dy / d : Math.sin(p.angle);
          t.roarStunTimer = 1.5;
          if (t.state === 'CHARGING') {
            t.state = 'MOVE';
            t.chargeTime = 0;
            t.chargeRatio = 0;
          }
          const push = 135 / tm.mass;
          t.vx += nx * push;
          t.vy += ny * push;
          t.lastHitBy = p.id;
          t.lastHitTime = world.time;
          t.hitFlash = 0.25;
          emit(world, { type: 'stun', x: t.x, y: t.y, targetId: t.id });
        }
      }
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: p.x, y: p.y, radius: 155, color: '#F97316', label: 'AUMAN STUN!' });
      return true;
    }

    if (p.mountId === 'merak') {
      // High acrobatic evade leap (invulnerable to collisions, skills & ring-out)
      const distCenter = hypot(p.x, p.y);
      let dx = input.dx;
      let dy = input.dy;
      const mag = hypot(dx, dy);
      if (distCenter > world.radius * 0.85 && distCenter > 5) {
        dx = -p.x / distCenter;
        dy = -p.y / distCenter;
      } else if (mag > 0.25) {
        dx /= mag;
        dy /= mag;
      } else if (distCenter > 5) {
        dx = -p.x / distCenter;
        dy = -p.y / distCenter;
      } else {
        dx = Math.cos(p.angle);
        dy = Math.sin(p.angle);
      }

      p.airTimer = 0.65;
      p.airMaxDur = 0.65;
      p.airPeak = 52;
      p.evadeTimer = 0.65;
      p.state = 'MOVE';
      p.skidTimer = 0;
      p.dashTimer = 0;
      p.chargeTime = 0;
      p.chargeRatio = 0;
      p.vx = dx * 280;
      p.vy = dy * 280;
      p.angle = Math.atan2(dy, dx);
      if (Math.abs(dx) > 0.15) p.facing = dx >= 0 ? 1 : -1;

      const dodgedDash = world.players.some(
        (o) => o.id !== p.id && o.state === 'DASHING' && hypot(o.x - p.x, o.y - p.y) < 160
      );
      if (dodgedDash) p.stats.dodges += 1;

      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: p.x, y: p.y, radius: 72, color: '#22D3EE', label: 'EVADE!' });
      return true;
    }

    return false;
  }

  function startDash(world, p) {
    const m = MOUNTS[p.mountId];
    const ratio = p.chargeTime < 0.18 ? 0.35 : clamp(p.chargeTime / 1.0, 0.35, 1.0);
    p.chargeRatio = ratio;
    p.chargeTime = 0;
    p.state = 'DASHING';
    p.dashHit = false;
    p.dashTimer = 0.22 + 0.14 * ratio;
    const dx = Math.cos(p.angle);
    const dy = Math.sin(p.angle);
    p.dashDirX = dx;
    p.dashDirY = dy;
    const chiliMult = p.chiliTimer > 0 ? 1.38 : 1.0;
    const dashSpeed = (390 + 360 * ratio) * chiliMult * (0.9 + 0.1 * m.power);
    p.vx = dx * dashSpeed;
    p.vy = dy * dashSpeed;
    emit(world, { type: 'dash', id: p.id, mountId: p.mountId, x: p.x, y: p.y, ratio, chili: p.chiliTimer > 0 });
  }

  function computeTitles(world) {
    const players = world.players.slice();
    const bySlips = players.slice().sort((a, b) => b.stats.slips - a.stats.slips);
    const byKos = players.slice().sort((a, b) => b.stats.kos - a.stats.kos);
    const byDodges = players.slice().sort((a, b) => b.stats.dodges - a.stats.dodges);

    const titles = [];
    if (byKos[0]) {
      titles.push({ title: 'Tukang Seruduk', playerId: byKos[0].id, name: byKos[0].name, value: `${byKos[0].stats.kos} KO` });
    }
    if (bySlips[0]) {
      titles.push({ title: 'Raja Nyerosot', playerId: bySlips[0].id, name: bySlips[0].name, value: `${bySlips[0].stats.slips}x selip` });
    }
    if (byDodges[0]) {
      titles.push({ title: 'Si Paling Licin', playerId: byDodges[0].id, name: byDodges[0].name, value: `${byDodges[0].stats.dodges}x gocek` });
    }
    if (world.gameMode === 'coop') {
      const byFk = players.slice().sort((a, b) => (b.stats.friendlyKills || 0) - (a.stats.friendlyKills || 0));
      if (byFk[0] && (byFk[0].stats.friendlyKills || 0) > 0) {
        titles.push({
          title: 'Pengkhianat Tim',
          playerId: byFk[0].id,
          name: byFk[0].name,
          value: `${byFk[0].stats.friendlyKills}x friendly kill`
        });
      }
    }
    return titles;
  }

  function finishMatch(world) {
    world.phase = 'match_over';
    if (world.gameMode === 'coop') {
      const blueKos = world.players.filter((p) => p.team === 'blue').reduce((s, p) => s + p.stats.kos, 0);
      const redKos = world.players.filter((p) => p.team === 'red').reduce((s, p) => s + p.stats.kos, 0);
      if (world.teamScores.blue > world.teamScores.red) {
        world.matchWinnerTeam = 'blue';
      } else if (world.teamScores.red > world.teamScores.blue) {
        world.matchWinnerTeam = 'red';
      } else if (blueKos > redKos) {
        world.matchWinnerTeam = 'blue';
      } else if (redKos > blueKos) {
        world.matchWinnerTeam = 'red';
      } else {
        world.matchWinnerTeam = 'draw';
      }
      world.isDraw = world.matchWinnerTeam === 'draw';
      const sorted = world.players.slice().sort((a, b) => {
        if (world.matchWinnerTeam !== 'draw') {
          const aWin = a.team === world.matchWinnerTeam ? 1 : 0;
          const bWin = b.team === world.matchWinnerTeam ? 1 : 0;
          if (bWin !== aWin) return bWin - aWin;
        }
        return b.stats.kos - a.stats.kos;
      });
      world.matchWinnerId = !world.isDraw && sorted[0] ? sorted[0].id : null;
      world.podium = sorted.slice(0, 4).map((p) => ({
        rank: world.isDraw ? 1 : (p.team === world.matchWinnerTeam ? 1 : 2),
        id: p.id,
        name: p.name,
        team: p.team,
        color: p.color,
        riderId: p.riderId,
        mountId: p.mountId,
        score: world.teamScores[p.team] || 0,
        kos: p.stats.kos,
        friendlyKills: p.stats.friendlyKills || 0,
        slips: p.stats.slips,
        wins: p.stats.wins
      }));
    } else {
      const sorted = world.players.slice().sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.stats.kos !== a.stats.kos) return b.stats.kos - a.stats.kos;
        return a.stats.selfFalls - b.stats.selfFalls;
      });
      world.isDraw = sorted.length >= 2
        && sorted[0].score === sorted[1].score
        && sorted[0].stats.kos === sorted[1].stats.kos;
      world.matchWinnerTeam = null;
      world.matchWinnerId = sorted[0] ? sorted[0].id : null;
      world.podium = sorted.slice(0, 4).map((p, idx) => ({
        rank: idx + 1,
        id: p.id,
        name: p.name,
        team: null,
        color: p.color,
        riderId: p.riderId,
        mountId: p.mountId,
        score: p.score,
        kos: p.stats.kos,
        friendlyKills: 0,
        slips: p.stats.slips,
        wins: p.stats.wins
      }));
    }
    world.titles = computeTitles(world);
    emit(world, {
      type: 'match_over',
      winnerId: world.matchWinnerId,
      winnerTeam: world.matchWinnerTeam,
      isDraw: world.isDraw
    });
  }

  function stepWorld(world, dtRaw) {
    const dt = clamp(dtRaw, 0, 0.05);
    world.time += dt;

    if (world.phase === 'match_over') {
      return;
    }

    if (world.phase === 'round_end') {
      world.roundEndTimer -= dt;
      if (world.roundEndTimer <= 0) {
        if (world.round >= world.maxRounds) {
          finishMatch(world);
        } else {
          resetRound(world);
        }
      }
      return;
    }

    if (world.hitstop > 0) {
      world.hitstop -= dt;
      return;
    }

    world.roundTime += dt;

    if (world.walls && world.walls.length) {
      for (let wi = 0; wi < world.walls.length; wi++) {
        const w = world.walls[wi];
        if (w.hitCd > 0) w.hitCd = Math.max(0, w.hitCd - dt);
        if (w.flash > 0) w.flash = Math.max(0, w.flash - dt);
      }
    }

    // Shrinking ring schedule
    if (world.shrinkIndex < ARENA_CONFIG.shrinkSchedule.length) {
      const stage = ARENA_CONFIG.shrinkSchedule[world.shrinkIndex];
      if (world.roundTime >= stage.warnAt && world.warningRadius !== stage.nextRadius) {
        world.warningRadius = stage.nextRadius;
        emit(world, { type: 'shrink_warn', radius: stage.nextRadius, label: stage.label });
      }
      if (world.roundTime >= stage.dropAt) {
        const prevRadius = world.radius;
        world.radius = stage.nextRadius;
        world.warningRadius = null;
        world.shrinkIndex += 1;
        if (world.radius <= ARENA_CONFIG.minRadius) {
          world.suddenDeath = true;
          if (world.mapId === 'ice_wall' && world.walls && world.walls.length) {
            for (let wi = 0; wi < world.walls.length; wi++) {
              const w = world.walls[wi];
              if (w.hp > 0) {
                w.hp = 0;
                const midAng = -Math.PI + (w.id + 0.5) * ((Math.PI * 2) / WALL_COUNT);
                emit(world, {
                  type: 'wall_break',
                  segId: w.id,
                  x: Math.cos(midAng) * world.radius,
                  y: Math.sin(midAng) * world.radius,
                  angle: midAng
                });
              }
            }
          }
        }
        emit(world, { type: 'shrink_drop', prevRadius, radius: world.radius, suddenDeath: world.suddenDeath });
      }
    }

    // Power-up spawning
    if (world.roundTime >= world.nextPowerupAt && world.powerups.length < ARENA_CONFIG.powerupMax) {
      world.nextPowerupAt = world.roundTime + ARENA_CONFIG.powerupInterval;
      const angle = Math.random() * Math.PI * 2;
      const dist = (0.15 + Math.random() * 0.55) * Math.max(80, world.radius - 42);
      const kind = Math.random() < 0.5 ? 'chili' : 'grip';
      world.powerups.push({
        id: world.powerupSeq++,
        kind,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        spawnTime: world.time,
        radius: ARENA_CONFIG.powerupRadius
      });
      emit(world, { type: 'powerup_spawn', kind });
    }

    const slipFactor = world.suddenDeath ? 1.008 : 1.0;

    // Update each player
    for (let i = 0; i < world.players.length; i++) {
      const p = world.players[i];
      const m = MOUNTS[p.mountId];
      const inp = p.input || defaultInput();

      if (p.skillCd > 0) p.skillCd = Math.max(0, p.skillCd - dt);
      if (p.woolTimer > 0) p.woolTimer = Math.max(0, p.woolTimer - dt);
      if (p.anchorTimer > 0) p.anchorTimer = Math.max(0, p.anchorTimer - dt);
      if (p.ballTimer > 0) p.ballTimer = Math.max(0, p.ballTimer - dt);
      if (p.roarStunTimer > 0) p.roarStunTimer = Math.max(0, p.roarStunTimer - dt);
      if (p.evadeTimer > 0) p.evadeTimer = Math.max(0, p.evadeTimer - dt);
      if (p.chiliTimer > 0) p.chiliTimer = Math.max(0, p.chiliTimer - dt);
      if (p.gripTimer > 0) p.gripTimer = Math.max(0, p.gripTimer - dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.botMem.nearMissCd > 0) p.botMem.nearMissCd -= dt;
      if (p.ballHitCds) {
        const cdKeys = Object.keys(p.ballHitCds);
        for (let k = 0; k < cdKeys.length; k++) {
          const cid = cdKeys[k];
          p.ballHitCds[cid] -= dt;
          if (p.ballHitCds[cid] <= 0) delete p.ballHitCds[cid];
        }
      }

      if (p.airTimer > 0) {
        p.airTimer = Math.max(0, p.airTimer - dt);
        const dur = p.airMaxDur || 0.45;
        const peak = p.airPeak || 34;
        const progress = clamp(1 - p.airTimer / dur, 0, 1);
        p.airHeight = Math.sin(progress * Math.PI) * peak;
      } else {
        p.airHeight = 0;
      }

      if (p.state === 'OUT') continue;

      if (p.state === 'FALLING') {
        p.fallTimer -= dt;
        p.fallScale = clamp(p.fallTimer / 0.65, 0.08, 1);
        p.x += p.vx * dt * 0.4;
        p.y += p.vy * dt * 0.4;
        if (p.fallTimer <= 0) {
          p.state = 'OUT';
          p.fallScale = 0;
        }
        continue;
      }

      const isRoarStunned = p.roarStunTimer > 0;
      const isBall = p.ballTimer > 0;

      // Check skill activation (blocked while stunned by Harimau roar)
      if (inp.skill) {
        inp.skill = false;
        if (!isRoarStunned) {
          activateSkill(world, p, inp);
        }
      }

      const ix = clamp(inp.dx || 0, -1, 1);
      const iy = clamp(inp.dy || 0, -1, 1);
      const imag = hypot(ix, iy);
      const nx = imag > 1 ? ix / imag : ix;
      const ny = imag > 1 ? iy / imag : iy;

      // Friction adjusted by power-up & sudden death
      const baseFriction = p.gripTimer > 0 ? 0.87 : Math.min(0.992, m.friction * slipFactor);

      if (isRoarStunned) {
        // Hard stun from Harimau roar: ignore charge/dash/movement acceleration, only ice drag applies
        inp.releaseDash = false;
        if (p.state === 'CHARGING') {
          p.state = 'MOVE';
          p.chargeTime = 0;
          p.chargeRatio = 0;
        }
        const drag = Math.pow(baseFriction, dt * 60);
        p.vx *= drag;
        p.vy *= drag;
      } else if (isBall) {
        // Panda Roll: immune to SKIDDING, boosted speed cap and smooth steering
        inp.releaseDash = false;
        if (p.state !== 'MOVE') {
          p.state = 'MOVE';
          p.skidTimer = 0;
          p.dashTimer = 0;
          p.chargeTime = 0;
          p.chargeRatio = 0;
        }
        p.vx += nx * m.accel * 1.15 * dt;
        p.vy += ny * m.accel * 1.15 * dt;
        if (imag > 0.14) {
          p.angle = Math.atan2(ny, nx);
          if (Math.abs(nx) > 0.12) p.facing = nx >= 0 ? 1 : -1;
        }
        const drag = Math.pow(Math.min(0.992, baseFriction * 1.004), dt * 60);
        p.vx *= drag;
        p.vy *= drag;
        const sp = hypot(p.vx, p.vy);
        const cap = m.maxSpeed * 1.25 * (p.chiliTimer > 0 ? 1.18 : 1.0);
        if (sp > cap) {
          const nextSp = sp * 0.90 + cap * 0.10;
          p.vx = (p.vx / sp) * nextSp;
          p.vy = (p.vy / sp) * nextSp;
        }
      } else if (p.state === 'MOVE') {
        if (inp.charging) {
          p.state = 'CHARGING';
          p.chargeTime = dt;
          p.chargeRatio = clamp(p.chargeTime / 1.0, 0, 1);
        }
        const accelMult = p.stunTimer > 0 ? 0.4 : (p.gripTimer > 0 ? 1.38 : 1.0);
        p.vx += nx * m.accel * accelMult * dt;
        p.vy += ny * m.accel * accelMult * dt;

        if (imag > 0.14) {
          const targetA = Math.atan2(ny, nx);
          p.angle = targetA;
          if (Math.abs(nx) > 0.12) p.facing = nx >= 0 ? 1 : -1;
        }

        const drag = Math.pow(baseFriction, dt * 60);
        p.vx *= drag;
        p.vy *= drag;

        const sp = hypot(p.vx, p.vy);
        const cap = m.maxSpeed * (p.chiliTimer > 0 ? 1.18 : 1.0) * (p.gripTimer > 0 ? 1.1 : 1.0);
        if (sp > cap) {
          // Soft clamp so knockback decays naturally instead of snapping instantly
          const blend = p.stunTimer > 0 ? 0.96 : 0.90;
          const nextSp = sp * blend + cap * (1 - blend);
          p.vx = (p.vx / sp) * nextSp;
          p.vy = (p.vy / sp) * nextSp;
        }
      } else if (p.state === 'CHARGING') {
        p.chargeTime = Math.min(1.0, p.chargeTime + dt);
        p.chargeRatio = p.chargeTime;

        // Polar Panic feel: still drift/slide slowly while aiming & holding push
        p.vx += nx * m.accel * 0.42 * dt;
        p.vy += ny * m.accel * 0.42 * dt;
        if (imag > 0.14) {
          p.angle = Math.atan2(ny, nx);
          if (Math.abs(nx) > 0.12) p.facing = nx >= 0 ? 1 : -1;
        }
        const drag = Math.pow(baseFriction, dt * 60);
        p.vx *= drag;
        p.vy *= drag;

        if (inp.releaseDash || !inp.charging) {
          inp.releaseDash = false;
          startDash(world, p);
        }
      } else if (p.state === 'DASHING') {
        p.dashTimer -= dt;
        // Very slight mid-dash steering
        p.vx += nx * 120 * dt;
        p.vy += ny * 120 * dt;
        if (p.dashTimer <= 0) {
          if (!p.dashHit) {
            // Missed! Enter SKIDDING (NYEROSOT!)
            p.state = 'SKIDDING';
            p.skidTimer = m.skidDur * (0.45 + 0.65 * p.chargeRatio) * (p.gripTimer > 0 ? 0.45 : 1.0);
            p.stats.slips += 1;
            emit(world, { type: 'skid', id: p.id, mountId: p.mountId, x: p.x, y: p.y });
          } else {
            p.state = 'MOVE';
          }
          p.chargeRatio = 0;
        }
      } else if (p.state === 'SKIDDING') {
        p.skidTimer -= dt;
        // Very weak steering control while slipping!
        const steer = p.gripTimer > 0 ? 0.55 : 0.18;
        p.vx += nx * m.accel * steer * dt;
        p.vy += ny * m.accel * steer * dt;
        const skidFriction = p.gripTimer > 0 ? 0.90 : 0.988;
        const drag = Math.pow(skidFriction, dt * 60);
        p.vx *= drag;
        p.vy *= drag;
        if (p.skidTimer <= 0) {
          p.state = 'MOVE';
        }
      }

      // Clear one-shot flag
      inp.releaseDash = false;

      // Integrate position
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Power-up pickups
      for (let k = world.powerups.length - 1; k >= 0; k--) {
        const pu = world.powerups[k];
        if (hypot(p.x - pu.x, p.y - pu.y) <= m.radius + pu.radius) {
          if (pu.kind === 'chili') {
            p.chiliTimer = ARENA_CONFIG.powerupDuration;
          } else {
            p.gripTimer = ARENA_CONFIG.powerupDuration;
          }
          emit(world, { type: 'powerup_pick', id: p.id, kind: pu.kind, x: pu.x, y: pu.y });
          world.powerups.splice(k, 1);
        }
      }
    }

    // Player-vs-player collisions
    for (let i = 0; i < world.players.length; i++) {
      const a = world.players[i];
      if (a.state === 'FALLING' || a.state === 'OUT') continue;
      const ma = MOUNTS[a.mountId];

      for (let j = i + 1; j < world.players.length; j++) {
        const b = world.players[j];
        if (b.state === 'FALLING' || b.state === 'OUT') continue;
        const mb = MOUNTS[b.mountId];

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = hypot(dx, dy);
        const minDist = ma.radius + mb.radius;

        // Merak Evade leaps cleanly over all collisions & dashes!
        if (a.evadeTimer > 0 || b.evadeTimer > 0) {
          if (dist < minDist + 24) {
            if (a.evadeTimer > 0 && b.state === 'DASHING' && a.botMem.nearMissCd <= 0) {
              a.stats.dodges += 1;
              a.botMem.nearMissCd = 0.8;
            } else if (b.evadeTimer > 0 && a.state === 'DASHING' && b.botMem.nearMissCd <= 0) {
              b.stats.dodges += 1;
              b.botMem.nearMissCd = 0.8;
            }
          }
          continue;
        }

        if (dist < minDist) {
          const nx = dist > 0.01 ? dx / dist : 1;
          const ny = dist > 0.01 ? dy / dist : 0;
          const overlap = minDist - dist;

          // Separate proportionally to inverse mass
          const totalMass = ma.mass + mb.mass;
          a.x -= nx * overlap * (mb.mass / totalMass);
          a.y -= ny * overlap * (mb.mass / totalMass);
          b.x += nx * overlap * (ma.mass / totalMass);
          b.y += ny * overlap * (ma.mass / totalMass);

          const aBall = a.ballTimer > 0;
          const bBall = b.ballTimer > 0;
          const aDash = a.state === 'DASHING';
          const bDash = b.state === 'DASHING';

          if (aBall || bBall) {
            const applyBallBounce = (roller, opp, dirX, dirY) => {
              const oppM = MOUNTS[opp.mountId];
              const oppAnchor = opp.anchorTimer > 0 ? 0.35 : 1.0;
              if (!roller.ballHitCds[opp.id]) {
                const kb = 390 * (1.15 / oppM.mass) * oppAnchor;
                opp.vx = dirX * kb;
                opp.vy = dirY * kb;
                opp.lastHitBy = roller.id;
                opp.lastHitTime = world.time;
                opp.hitFlash = 0.16;
                if (opp.state === 'DASHING') {
                  opp.state = 'MOVE';
                  opp.dashHit = true;
                  roller.vx += -dirX * kb * 0.45;
                  roller.vy += -dirY * kb * 0.45;
                }
                roller.ballHitCds[opp.id] = 0.28;
                emit(world, { type: 'bonk', x: (roller.x + opp.x) / 2, y: (roller.y + opp.y) / 2, mountId: roller.mountId, power: 0.72 });
              }
            };
            if (aBall && bBall) {
              applyBallBounce(a, b, nx, ny);
              applyBallBounce(b, a, -nx, -ny);
            } else if (aBall) {
              applyBallBounce(a, b, nx, ny);
            } else {
              applyBallBounce(b, a, -nx, -ny);
            }
          } else if (aDash && bDash) {
            // HEAD-ON CLASH!
            const aStr = ma.mass + ma.power * (0.7 + a.chargeRatio * 0.5) * (a.chiliTimer > 0 ? 1.25 : 1);
            const bStr = mb.mass + mb.power * (0.7 + b.chargeRatio * 0.5) * (b.chiliTimer > 0 ? 1.25 : 1);
            const kbA = 360 * (bStr / aStr) * (a.anchorTimer > 0 ? 0.4 : 1);
            const kbB = 360 * (aStr / bStr) * (b.anchorTimer > 0 ? 0.4 : 1);
            a.vx = -nx * kbA;
            a.vy = -ny * kbA;
            b.vx = nx * kbB;
            b.vy = ny * kbB;
            a.state = 'MOVE';
            b.state = 'MOVE';
            a.dashHit = true;
            b.dashHit = true;
            a.stunTimer = 0.25;
            b.stunTimer = 0.25;
            a.hitFlash = 0.2;
            b.hitFlash = 0.2;
            a.lastHitBy = b.id;
            a.lastHitTime = world.time;
            b.lastHitBy = a.id;
            b.lastHitTime = world.time;
            a.stats.clashes += 1;
            b.stats.clashes += 1;
            world.hitstop = 0.08;
            emit(world, { type: 'clash', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, aMount: a.mountId, bMount: b.mountId });
          } else if (aDash && !bDash) {
            resolveDashHit(world, a, b, nx, ny);
          } else if (bDash && !aDash) {
            resolveDashHit(world, b, a, -nx, -ny);
          } else {
            // Soft bump between moving riders
            const bounce = Math.max(ma.bounce, mb.bounce);
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const jImp = (-(1 + 0.55 * bounce) * vn) / (1 / ma.mass + 1 / mb.mass);
              a.vx -= (jImp / ma.mass) * nx;
              a.vy -= (jImp / ma.mass) * ny;
              b.vx += (jImp / mb.mass) * nx;
              b.vy += (jImp / mb.mass) * ny;
              if (Math.abs(vn) > 120) {
                emit(world, { type: 'bump', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
              }
            }
          }
        } else if (dist < minDist + 32) {
          // Near-miss dodge stat for bragging title
          if (a.state === 'DASHING' && !bDashCheck(b) && b.botMem.nearMissCd <= 0) {
            b.stats.dodges += 1;
            b.botMem.nearMissCd = 1.6;
          } else if (b.state === 'DASHING' && !bDashCheck(a) && a.botMem.nearMissCd <= 0) {
            a.stats.dodges += 1;
            a.botMem.nearMissCd = 1.6;
          }
        }
      }
    }

    // Ice Wall border collision (mapId === 'ice_wall')
    if (world.mapId === 'ice_wall' && world.walls && world.walls.length === WALL_COUNT) {
      for (let i = 0; i < world.players.length; i++) {
        const p = world.players[i];
        if (p.state === 'OUT' || p.state === 'FALLING' || p.airTimer > 0 || p.evadeTimer > 0) continue;
        const m = MOUNTS[p.mountId];
        const wallLimit = world.radius - m.radius * 0.45;
        const dist = hypot(p.x, p.y);
        if (dist >= wallLimit) {
          const ang = Math.atan2(p.y, p.x);
          const segIdx = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * WALL_COUNT) & (WALL_COUNT - 1);
          const seg = world.walls[segIdx];
          if (seg && seg.hp > 0) {
            const nx = p.x / (dist || 1);
            const ny = p.y / (dist || 1);
            const vOut = p.vx * nx + p.vy * ny;
            const recentlyHit = Boolean(p.lastHitBy && (world.time - p.lastHitTime <= 2.2));
            const isForceful = vOut >= 105 || (vOut >= 45 && (recentlyHit || p.state === 'SKIDDING' || p.state === 'DASHING' || p.ballTimer > 0));
            if (isForceful && seg.hitCd <= 0) {
              seg.hp -= 1;
              seg.hitCd = 0.40;
              seg.flash = 0.25;
              const tx = -ny;
              const ty = nx;
              if (seg.hp >= 1) {
                p.x = nx * (wallLimit - 2);
                p.y = ny * (wallLimit - 2);
                const vTan = (p.vx * tx + p.vy * ty) * 0.78;
                const bounceSpeed = clamp(Math.abs(vOut) * 0.72, 150, 340);
                p.vx = tx * vTan - nx * bounceSpeed;
                p.vy = ty * vTan - ny * bounceSpeed;
                if (p.state === 'DASHING') {
                  p.state = 'MOVE';
                  p.dashHit = true;
                }
                emit(world, { type: 'wall_crack', segId: segIdx, x: nx * world.radius, y: ny * world.radius, angle: ang });
              } else {
                if (vOut > 0) {
                  const vTan = p.vx * tx + p.vy * ty;
                  const thruSpeed = Math.max(vOut * 0.85, recentlyHit ? 190 : vOut * 0.85);
                  p.vx = tx * vTan + nx * thruSpeed;
                  p.vy = ty * vTan + ny * thruSpeed;
                }
                emit(world, { type: 'wall_break', segId: segIdx, x: nx * world.radius, y: ny * world.radius, angle: ang });
              }
            } else {
              p.x = nx * wallLimit;
              p.y = ny * wallLimit;
              if (vOut > 0) {
                p.vx -= nx * vOut;
                p.vy -= ny * vOut;
              }
            }
          }
        }
      }
    }

    // Check ring-out / fall into icy water
    let aliveCount = 0;
    let lastAlive = null;
    for (let i = 0; i < world.players.length; i++) {
      const p = world.players[i];
      if (p.state === 'OUT') continue;
      if (p.state === 'FALLING') continue;

      const distCenter = hypot(p.x, p.y);
      if (distCenter > world.radius + 10 && p.airTimer <= 0) {
        p.state = 'FALLING';
        p.fallTimer = 0.65;
        p.fallScale = 1;
        const recentAttacker = p.lastHitBy && (world.time - p.lastHitTime <= 3.5) && p.lastHitBy !== p.id
          ? getPlayerById(world, p.lastHitBy)
          : null;
        if (recentAttacker) {
          if (world.gameMode === 'coop' && recentAttacker.team && recentAttacker.team === p.team) {
            recentAttacker.stats.friendlyKills += 1;
            emit(world, {
              type: 'friendly_ko',
              victimId: p.id,
              victimName: p.name,
              attackerId: recentAttacker.id,
              attackerName: recentAttacker.name,
              x: p.x,
              y: p.y
            });
          } else {
            recentAttacker.stats.kos += 1;
            emit(world, {
              type: 'ko',
              victimId: p.id,
              victimName: p.name,
              attackerId: recentAttacker.id,
              attackerName: recentAttacker.name,
              x: p.x,
              y: p.y
            });
          }
        } else {
          p.stats.selfFalls += 1;
          emit(world, {
            type: 'self_fall',
            victimId: p.id,
            victimName: p.name,
            x: p.x,
            y: p.y
          });
        }
        continue;
      }

      aliveCount += 1;
      lastAlive = p;
    }

    // Check round end
    const fallingCount = world.players.filter(p => p.state === 'FALLING').length;
    if (world.gameMode === 'coop') {
      const aliveTeams = new Set();
      for (let i = 0; i < world.players.length; i++) {
        const pl = world.players[i];
        if (pl.state !== 'OUT' && pl.state !== 'FALLING') {
          aliveTeams.add(pl.team);
        }
      }
      if (aliveTeams.size <= 1 && (fallingCount === 0 || aliveTeams.size === 0)) {
        world.phase = 'round_end';
        world.roundEndTimer = 2.6;
        if (aliveTeams.size === 1) {
          const winTeam = Array.from(aliveTeams)[0];
          world.teamScores[winTeam] += 1;
          for (let i = 0; i < world.players.length; i++) {
            const pl = world.players[i];
            if (pl.team === winTeam) {
              pl.score = world.teamScores[winTeam];
              pl.stats.wins += 1;
            }
          }
          world.roundWinnerTeam = winTeam;
          world.roundWinnerId = null;
          emit(world, {
            type: 'round_win',
            gameMode: 'coop',
            winnerTeam: winTeam,
            winnerName: TEAMS[winTeam].name,
            round: world.round,
            maxRounds: world.maxRounds,
            teamScores: { blue: world.teamScores.blue, red: world.teamScores.red }
          });
        } else {
          world.roundWinnerTeam = null;
          world.roundWinnerId = null;
          emit(world, { type: 'round_draw', round: world.round, maxRounds: world.maxRounds });
        }
      }
    } else if (aliveCount <= 1 && (world.players.length <= 1 || fallingCount === 0 || aliveCount === 0)) {
      world.phase = 'round_end';
      world.roundEndTimer = 2.6;
      if (lastAlive) {
        lastAlive.score += 1;
        lastAlive.stats.wins += 1;
        world.roundWinnerId = lastAlive.id;
        emit(world, {
          type: 'round_win',
          gameMode: 'ffa',
          winnerId: lastAlive.id,
          winnerName: lastAlive.name,
          round: world.round,
          maxRounds: world.maxRounds
        });
      } else {
        world.roundWinnerId = null;
        emit(world, { type: 'round_draw', round: world.round, maxRounds: world.maxRounds });
      }
    }
  }

  function bDashCheck(p) {
    return p.state === 'DASHING';
  }

  function resolveDashHit(world, attacker, target, nx, ny) {
    const ma = MOUNTS[attacker.mountId];
    const mt = MOUNTS[target.mountId];
    attacker.dashHit = true;

    // Domba Wool Puff active reflects the attacker!
    if (target.woolTimer > 0) {
      const refl = (360 + 280 * attacker.chargeRatio) * 1.35 * (1 / ma.mass);
      attacker.vx = -nx * refl;
      attacker.vy = -ny * refl;
      attacker.state = 'SKIDDING';
      attacker.skidTimer = 0.55;
      attacker.lastHitBy = target.id;
      attacker.lastHitTime = world.time;
      attacker.hitFlash = 0.22;
      target.hitFlash = 0.14;
      world.hitstop = 0.055;
      emit(world, { type: 'reflect', x: (attacker.x + target.x) / 2, y: (attacker.y + target.y) / 2, targetId: target.id });
      return;
    }

    const isCounter = target.state === 'SKIDDING';
    const counterMult = isCounter ? 1.25 : 1.0;
    const anchorMult = target.anchorTimer > 0 ? 0.35 : 1.0;
    const chiliMult = attacker.chiliTimer > 0 ? 1.4 : 1.0;
    const bounceBonus = mt.id === 'domba' ? 0.85 : 1.0;

    const kb = (340 + 460 * attacker.chargeRatio) * (ma.power / mt.mass) * counterMult * anchorMult * chiliMult;
    target.vx = nx * kb;
    target.vy = ny * kb;
    target.stunTimer = (0.24 + 0.16 * attacker.chargeRatio) * bounceBonus;
    target.lastHitBy = attacker.id;
    target.lastHitTime = world.time;
    target.hitFlash = 0.2;
    if (target.state === 'CHARGING') {
      target.state = 'MOVE';
      target.chargeTime = 0;
      target.chargeRatio = 0;
    }

    // Impact Stop: attacker brakes safely upon hitting target!
    attacker.vx *= 0.18;
    attacker.vy *= 0.18;
    attacker.state = 'MOVE';
    attacker.chargeRatio = 0;

    world.hitstop = isCounter || attacker.chargeRatio > 0.72 ? 0.065 : 0.04;
    emit(world, {
      type: 'bonk',
      x: (attacker.x + target.x) / 2,
      y: (attacker.y + target.y) / 2,
      mountId: attacker.mountId,
      counter: isCounter,
      power: attacker.chargeRatio
    });
  }

  function computeBotInput(world, bot, dt) {
    const out = defaultInput();
    if (world.phase !== 'playing' || bot.state === 'FALLING' || bot.state === 'OUT' || bot.roarStunTimer > 0) {
      return out;
    }

    const m = MOUNTS[bot.mountId];
    const mem = bot.botMem;
    mem.thinkTimer -= dt;

    const distCenter = hypot(bot.x, bot.y);
    const safeRadius = world.radius * 0.76;

    // Emergency & tactical skill use
    if (bot.skillCd <= 0) {
      if (bot.mountId === 'ayam' && distCenter > world.radius * 0.86) {
        out.skill = true;
      } else if (bot.mountId === 'merak') {
        const threat = world.players.some(o => isEnemy(world, bot, o) && o.state === 'DASHING' && hypot(o.x - bot.x, o.y - bot.y) < 135);
        if (threat || distCenter > world.radius * 0.84) out.skill = true;
      } else if (bot.mountId === 'kuda_poni' && bot.state === 'SKIDDING' && distCenter > world.radius * 0.72) {
        out.skill = true;
      } else if (bot.mountId === 'domba') {
        const threat = world.players.some(o => isEnemy(world, bot, o) && o.state === 'DASHING' && hypot(o.x - bot.x, o.y - bot.y) < 120);
        if (threat) out.skill = true;
      } else if (bot.mountId === 'kerbau_mini') {
        const closeEnemy = world.players.some(o => isEnemy(world, bot, o) && o.state !== 'OUT' && o.state !== 'FALLING' && hypot(o.x - bot.x, o.y - bot.y) < 95);
        if (closeEnemy) out.skill = true;
      } else if (bot.mountId === 'panda') {
        const closeEnemy = world.players.some(o => isEnemy(world, bot, o) && o.state !== 'OUT' && o.state !== 'FALLING' && hypot(o.x - bot.x, o.y - bot.y) < 105);
        if (closeEnemy) out.skill = true;
      } else if (bot.mountId === 'harimau') {
        const closeEnemy = world.players.some(o => isEnemy(world, bot, o) && o.state !== 'OUT' && o.state !== 'FALLING' && hypot(o.x - bot.x, o.y - bot.y) < 140);
        if (closeEnemy) out.skill = true;
      } else if (bot.mountId === 'kangguru') {
        const fx = Math.cos(bot.angle);
        const fy = Math.sin(bot.angle);
        const inFront = world.players.some(o => {
          if (!isEnemy(world, bot, o) || o.state === 'OUT' || o.state === 'FALLING') return false;
          const dx = o.x - bot.x;
          const dy = o.y - bot.y;
          const d = hypot(dx, dy);
          return d < 92 && d > 1 && ((dx * fx + dy * fy) / d) > 0.35;
        });
        if (inFront) out.skill = true;
      }
    }

    // If too close to edge, steer back toward center!
    if (distCenter > safeRadius) {
      const len = distCenter || 1;
      out.dx = -bot.x / len;
      out.dy = -bot.y / len;
      if (bot.state === 'CHARGING') {
        // Abort risky charge near edge by releasing weakly toward center
        if (Math.cos(bot.angle) * out.dx + Math.sin(bot.angle) * out.dy > 0.75) {
          out.releaseDash = true;
        }
      }
      return out;
    }

    // Pick target
    if (mem.thinkTimer <= 0 || !mem.targetId) {
      mem.thinkTimer = 0.45 + Math.random() * 0.5;
      mem.jitterAngle = (Math.random() - 0.5) * 0.34; // playful imperfection so bots also slip!
      let best = null;
      let bestScore = -9999;
      for (let i = 0; i < world.players.length; i++) {
        const o = world.players[i];
        if (!isEnemy(world, bot, o) || o.state === 'FALLING' || o.state === 'OUT') continue;
        const d = hypot(o.x - bot.x, o.y - bot.y);
        const edgeBonus = hypot(o.x, o.y) * 0.65;
        const skidBonus = o.state === 'SKIDDING' || o.roarStunTimer > 0 ? 95 : 0;
        const score = edgeBonus + skidBonus - d;
        if (score > bestScore) {
          bestScore = score;
          best = o;
        }
      }
      mem.targetId = best ? best.id : null;
    }

    const target = mem.targetId ? getPlayerById(world, mem.targetId) : null;
    if (!target || target.state === 'FALLING' || target.state === 'OUT') {
      mem.wanderAngle += dt * 1.1;
      out.dx = Math.cos(mem.wanderAngle) * 0.5;
      out.dy = Math.sin(mem.wanderAngle) * 0.5;
      return out;
    }

    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = hypot(dx, dy);
    const desiredAngle = Math.atan2(dy, dx) + mem.jitterAngle;

    out.dx = Math.cos(desiredAngle);
    out.dy = Math.sin(desiredAngle);

    if (bot.state === 'CHARGING') {
      out.charging = true;
      mem.wantCharge -= dt;
      if (mem.wantCharge <= 0 || dist < 68) {
        out.charging = false;
        out.releaseDash = true;
      }
    } else if (bot.state === 'MOVE' && dist < 210 && dist > 55) {
      // Only dash if destination is somewhat away from own edge risk
      const chargeChance = m.id === 'kuda_poni' ? 0.032 : 0.042;
      if (Math.random() < chargeChance && distCenter < world.radius * 0.68) {
        out.charging = true;
        mem.wantCharge = 0.25 + Math.random() * 0.52;
      }
    }

    return out;
  }

  function serializeWorld(world) {
    return {
      phase: world.phase,
      gameMode: world.gameMode,
      mapId: world.mapId,
      round: world.round,
      maxRounds: world.maxRounds,
      time: Number(world.time.toFixed(2)),
      roundTime: Number(world.roundTime.toFixed(2)),
      radius: Number(world.radius.toFixed(1)),
      warningRadius: world.warningRadius,
      suddenDeath: world.suddenDeath,
      targetScore: world.targetScore,
      teamScores: { blue: world.teamScores.blue, red: world.teamScores.red },
      roundWinnerId: world.roundWinnerId,
      roundWinnerTeam: world.roundWinnerTeam,
      matchWinnerId: world.matchWinnerId,
      matchWinnerTeam: world.matchWinnerTeam,
      isDraw: Boolean(world.isDraw),
      walls: (world.walls || []).map(w => ({ id: w.id, hp: w.hp, flash: Number(w.flash.toFixed(2)) })),
      podium: world.podium,
      titles: world.titles,
      powerups: world.powerups.map(pu => ({ id: pu.id, kind: pu.kind, x: Math.round(pu.x), y: Math.round(pu.y), radius: pu.radius })),
      players: world.players.map(p => ({
        id: p.id,
        slot: p.slot,
        name: p.name,
        isBot: p.isBot,
        team: p.team || null,
        color: p.color,
        riderId: p.riderId,
        mountId: p.mountId,
        score: p.score,
        x: Number(p.x.toFixed(1)),
        y: Number(p.y.toFixed(1)),
        vx: Number(p.vx.toFixed(1)),
        vy: Number(p.vy.toFixed(1)),
        angle: Number(p.angle.toFixed(3)),
        facing: p.facing,
        state: p.state,
        chargeRatio: Number(p.chargeRatio.toFixed(2)),
        fallScale: Number(p.fallScale.toFixed(2)),
        skillCd: Number(p.skillCd.toFixed(2)),
        woolTimer: Number(p.woolTimer.toFixed(2)),
        anchorTimer: Number(p.anchorTimer.toFixed(2)),
        ballTimer: Number(p.ballTimer.toFixed(2)),
        roarStunTimer: Number(p.roarStunTimer.toFixed(2)),
        evadeTimer: Number(p.evadeTimer.toFixed(2)),
        airHeight: Number(p.airHeight.toFixed(1)),
        chiliTimer: Number(p.chiliTimer.toFixed(2)),
        gripTimer: Number(p.gripTimer.toFixed(2)),
        hitFlash: Number(p.hitFlash.toFixed(2))
      }))
    };
  }

  return {
    MAX_ROUNDS,
    TARGET_SCORE,
    MAX_PLAYERS,
    WALL_COUNT,
    GAME_MODES,
    MAPS,
    TEAMS,
    PLAYER_COLORS,
    RIDERS,
    MOUNTS,
    RIDER_IDS,
    MOUNT_IDS,
    ARENA_CONFIG,
    defaultInput,
    createWorld,
    resetRound,
    stepWorld,
    computeBotInput,
    serializeWorld,
    activateSkill
  };
});
