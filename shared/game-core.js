(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GameCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TARGET_SCORE = 5;
  const MAX_PLAYERS = 4;

  const PLAYER_COLORS = ['#E53935', '#F5B82E', '#7E57C2', '#00897B'];

  const RIDERS = {
    bocah: {
      id: 'bocah',
      name: 'Bocah Kampung',
      shortName: 'Bocah',
      slotLabel: 'P1',
      color: '#E53935',
      desc: 'Kaos merah, celana biru, sandal jepit. Ekspresi paling heboh saat nyerosot!'
    },
    pakrt: {
      id: 'pakrt',
      name: 'Pak RT',
      shortName: 'Pak RT',
      slotLabel: 'P2',
      color: '#F5B82E',
      desc: 'Peci hitam & batik emas. Sok tenang, tapi pecinya terbang pas panik.'
    },
    anakkos: {
      id: 'anakkos',
      name: 'Anak Kos',
      shortName: 'Anak Kos',
      slotLabel: 'P3',
      color: '#7E57C2',
      desc: 'Hoodie ungu & sandal rumah. Ngantuk pas santai, langsung melek pas meleset.'
    },
    mbaktangguh: {
      id: 'mbaktangguh',
      name: 'Mbak Tangguh',
      shortName: 'Mbak',
      slotLabel: 'P4',
      color: '#00897B',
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
      skillDesc: '1,5 dtk bulu membal — penabrak justru terpental balik!',
      slipLabel: 'Sedang',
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
      skillDesc: 'Rem mendadak saat nyerosot sambil menendang musuh di belakang.',
      slipLabel: 'Sangat Tinggi',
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
      skillDesc: 'Kepak sayap 0,45 dtk untuk lompat & menyelamatkan diri di bibir es!',
      slipLabel: 'Rendah',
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
      skillDesc: 'Hentak es (area kejut) + tahan dorongan selama 1,2 dtk.',
      slipLabel: 'Sedang',
      bars: { massa: 5, power: 4, grip: 2, slip: 3 }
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

  function makePlayerState(def, slot, spawnAngle, spawnDist) {
    const mountId = MOUNTS[def.mountId] ? def.mountId : MOUNT_IDS[slot % MOUNT_IDS.length];
    const riderId = RIDERS[def.riderId] ? def.riderId : RIDER_IDS[slot % RIDER_IDS.length];
    const x = Math.cos(spawnAngle) * spawnDist;
    const y = Math.sin(spawnAngle) * spawnDist;
    const faceAngle = Math.atan2(-y, -x);
    return {
      id: def.id,
      slot,
      name: (def.name || RIDERS[riderId].shortName).slice(0, 14),
      isBot: Boolean(def.isBot),
      color: PLAYER_COLORS[slot % PLAYER_COLORS.length],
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
      airTimer: 0,
      airHeight: 0,
      chiliTimer: 0,
      gripTimer: 0,
      lastHitBy: null,
      lastHitTime: -999,
      hitFlash: 0,
      input: defaultInput(),
      stats: {
        kos: 0,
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
    const world = {
      phase: 'playing', // playing, round_end, match_over
      round: 1,
      time: 0,
      roundTime: 0,
      hitstop: 0,
      radius: ARENA_CONFIG.initialRadius,
      warningRadius: null,
      shrinkIndex: 0,
      suddenDeath: false,
      nextPowerupAt: 7.5,
      powerupSeq: 1,
      powerups: [],
      roundEndTimer: 0,
      roundWinnerId: null,
      matchWinnerId: null,
      podium: [],
      titles: [],
      targetScore: opts.targetScore || TARGET_SCORE,
      players: [],
      events: []
    };

    const count = playerDefs.length;
    const spawnDist = ARENA_CONFIG.initialRadius * 0.56;
    for (let i = 0; i < count; i++) {
      const a = (-Math.PI * 0.75) + (i * (Math.PI * 2)) / count;
      world.players.push(makePlayerState(playerDefs[i], i, a, spawnDist));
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
    world.nextPowerupAt = 7.0;
    world.powerups = [];
    world.roundEndTimer = 0;
    world.roundWinnerId = null;

    const count = world.players.length;
    const spawnDist = ARENA_CONFIG.initialRadius * 0.56;
    const offset = (world.round - 1) * (Math.PI / 4);
    for (let i = 0; i < count; i++) {
      const p = world.players[i];
      const a = offset + (-Math.PI * 0.75) + (i * (Math.PI * 2)) / count;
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
      p.airTimer = 0;
      p.airHeight = 0;
      p.chiliTimer = 0;
      p.gripTimer = 0;
      p.lastHitBy = null;
      p.lastHitTime = -999;
      p.hitFlash = 0;
      p.input = defaultInput();
    }
    world.events.push({ type: 'round_start', round: world.round });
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
    if (p.state === 'FALLING' || p.state === 'OUT' || p.skillCd > 0) return false;
    const m = MOUNTS[p.mountId];
    p.skillCd = m.skillCd;

    if (p.mountId === 'domba') {
      p.woolTimer = 1.5;
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: p.x, y: p.y, label: 'WOOL PUFF!' });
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
        if (t.id === p.id || t.state === 'FALLING' || t.state === 'OUT') continue;
        const d = hypot(t.x - bx, t.y - by);
        if (d <= 85) {
          const nx = d > 1 ? (t.x - p.x) / hypot(t.x - p.x, t.y - p.y) : -Math.cos(p.angle);
          const ny = d > 1 ? (t.y - p.y) / hypot(t.x - p.x, t.y - p.y) : -Math.sin(p.angle);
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
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: bx, y: by, angle: p.angle, label: 'BRAKE KICK!' });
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
      p.state = 'MOVE';
      p.skidTimer = 0;
      p.dashTimer = 0;
      p.vx = dx * 290;
      p.vy = dy * 290;
      p.angle = Math.atan2(dy, dx);
      if (Math.abs(dx) > 0.15) p.facing = dx >= 0 ? 1 : -1;
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: p.x, y: p.y, label: 'PANIC FLAP!' });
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
        if (t.id === p.id || t.state === 'FALLING' || t.state === 'OUT') continue;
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
      emit(world, { type: 'skill', id: p.id, mountId: p.mountId, x: p.x, y: p.y, radius: 115, label: 'HEAVY STOMP!' });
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
    return titles;
  }

  function finishMatch(world) {
    world.phase = 'match_over';
    const sorted = world.players.slice().sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.stats.wins !== a.stats.wins) return b.stats.wins - a.stats.wins;
      return b.stats.kos - a.stats.kos;
    });
    world.matchWinnerId = sorted[0] ? sorted[0].id : null;
    world.podium = sorted.slice(0, 4).map((p, idx) => ({
      rank: idx + 1,
      id: p.id,
      name: p.name,
      color: p.color,
      riderId: p.riderId,
      mountId: p.mountId,
      score: p.score,
      kos: p.stats.kos,
      slips: p.stats.slips,
      wins: p.stats.wins
    }));
    world.titles = computeTitles(world);
    emit(world, { type: 'match_over', winnerId: world.matchWinnerId });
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
        const hasWinner = world.players.some(p => p.score >= world.targetScore);
        if (hasWinner) {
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
      if (p.chiliTimer > 0) p.chiliTimer = Math.max(0, p.chiliTimer - dt);
      if (p.gripTimer > 0) p.gripTimer = Math.max(0, p.gripTimer - dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.botMem.nearMissCd > 0) p.botMem.nearMissCd -= dt;

      if (p.airTimer > 0) {
        p.airTimer = Math.max(0, p.airTimer - dt);
        const progress = 1 - p.airTimer / 0.45;
        p.airHeight = Math.sin(progress * Math.PI) * 34;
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

      // Check skill activation
      if (inp.skill) {
        inp.skill = false;
        activateSkill(world, p, inp);
      }

      const ix = clamp(inp.dx || 0, -1, 1);
      const iy = clamp(inp.dy || 0, -1, 1);
      const imag = hypot(ix, iy);
      const nx = imag > 1 ? ix / imag : ix;
      const ny = imag > 1 ? iy / imag : iy;

      // Friction adjusted by power-up & sudden death
      const baseFriction = p.gripTimer > 0 ? 0.87 : Math.min(0.992, m.friction * slipFactor);

      if (p.state === 'MOVE') {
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

          const aDash = a.state === 'DASHING';
          const bDash = b.state === 'DASHING';

          if (aDash && bDash) {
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
          recentAttacker.score += 1;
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
    if (aliveCount <= 1 && (world.players.length <= 1 || fallingCount === 0 || aliveCount === 0)) {
      world.phase = 'round_end';
      world.roundEndTimer = 2.8;
      if (lastAlive) {
        lastAlive.score += 2;
        lastAlive.stats.wins += 1;
        world.roundWinnerId = lastAlive.id;
        emit(world, { type: 'round_win', winnerId: lastAlive.id, winnerName: lastAlive.name, round: world.round });
      } else {
        world.roundWinnerId = null;
        emit(world, { type: 'round_draw', round: world.round });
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
    if (world.phase !== 'playing' || bot.state === 'FALLING' || bot.state === 'OUT') {
      return out;
    }

    const m = MOUNTS[bot.mountId];
    const mem = bot.botMem;
    mem.thinkTimer -= dt;

    const distCenter = hypot(bot.x, bot.y);
    const safeRadius = world.radius * 0.76;

    // Emergency skill use
    if (bot.skillCd <= 0) {
      if (bot.mountId === 'ayam' && distCenter > world.radius * 0.86) {
        out.skill = true;
      } else if (bot.mountId === 'kuda_poni' && bot.state === 'SKIDDING' && distCenter > world.radius * 0.72) {
        out.skill = true;
      } else if (bot.mountId === 'domba') {
        const threat = world.players.some(o => o.id !== bot.id && o.state === 'DASHING' && hypot(o.x - bot.x, o.y - bot.y) < 120);
        if (threat) out.skill = true;
      } else if (bot.mountId === 'kerbau_mini') {
        const closeEnemy = world.players.some(o => o.id !== bot.id && o.state !== 'OUT' && o.state !== 'FALLING' && hypot(o.x - bot.x, o.y - bot.y) < 95);
        if (closeEnemy) out.skill = true;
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
        if (o.id === bot.id || o.state === 'FALLING' || o.state === 'OUT') continue;
        const d = hypot(o.x - bot.x, o.y - bot.y);
        const edgeBonus = hypot(o.x, o.y) * 0.65;
        const skidBonus = o.state === 'SKIDDING' ? 95 : 0;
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
      round: world.round,
      time: Number(world.time.toFixed(2)),
      roundTime: Number(world.roundTime.toFixed(2)),
      radius: Number(world.radius.toFixed(1)),
      warningRadius: world.warningRadius,
      suddenDeath: world.suddenDeath,
      targetScore: world.targetScore,
      roundWinnerId: world.roundWinnerId,
      matchWinnerId: world.matchWinnerId,
      podium: world.podium,
      titles: world.titles,
      powerups: world.powerups.map(pu => ({ id: pu.id, kind: pu.kind, x: Math.round(pu.x), y: Math.round(pu.y), radius: pu.radius })),
      players: world.players.map(p => ({
        id: p.id,
        slot: p.slot,
        name: p.name,
        isBot: p.isBot,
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
        airHeight: Number(p.airHeight.toFixed(1)),
        chiliTimer: Number(p.chiliTimer.toFixed(2)),
        gripTimer: Number(p.gripTimer.toFixed(2)),
        hitFlash: Number(p.hitFlash.toFixed(2))
      }))
    };
  }

  return {
    TARGET_SCORE,
    MAX_PLAYERS,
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
