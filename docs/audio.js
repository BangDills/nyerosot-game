(function (root) {
  'use strict';

  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureCtx();
  }

  function setMuted(val) {
    muted = Boolean(val);
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function tone(freqStart, freqEnd, dur, type, vol, delay) {
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.14, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, freq, vol) {
    const c = ensureCtx();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq || 1100;
    const gain = c.createGain();
    gain.gain.value = vol || 0.12;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  function playAnimal(mountId) {
    if (mountId === 'domba') {
      // Bouncy mbeek!
      tone(420, 480, 0.08, 'triangle', 0.12, 0);
      tone(470, 390, 0.10, 'triangle', 0.11, 0.06);
      tone(430, 360, 0.11, 'triangle', 0.10, 0.13);
    } else if (mountId === 'kuda_poni') {
      // Cute neigh
      tone(520, 780, 0.11, 'sawtooth', 0.08, 0);
      tone(760, 620, 0.14, 'sawtooth', 0.07, 0.09);
    } else if (mountId === 'ayam') {
      // Petok!
      tone(680, 1080, 0.07, 'square', 0.06, 0);
      tone(980, 520, 0.09, 'square', 0.05, 0.08);
    } else if (mountId === 'kangguru') {
      // Energetic boing + punchy kick thump
      tone(240, 560, 0.11, 'triangle', 0.13, 0);
      tone(160, 68, 0.12, 'square', 0.08, 0.07);
    } else if (mountId === 'panda') {
      // Playful deep rolling rumble + pop
      tone(150, 92, 0.18, 'triangle', 0.15, 0);
      tone(280, 420, 0.09, 'sine', 0.11, 0.10);
    } else if (mountId === 'harimau') {
      // Fierce low roar sweep + growl burst
      tone(195, 78, 0.28, 'sawtooth', 0.13, 0);
      tone(130, 64, 0.26, 'square', 0.08, 0.04);
      noiseBurst(0.24, 520, 0.11);
    } else if (mountId === 'merak') {
      // Sparkling high upward peacock trill
      tone(740, 1180, 0.08, 'sine', 0.10, 0);
      tone(980, 1480, 0.09, 'triangle', 0.09, 0.06);
      tone(1160, 1660, 0.10, 'sine', 0.08, 0.12);
    } else {
      // Kerbau Mini mooo!
      tone(190, 155, 0.28, 'sawtooth', 0.09, 0);
    }
  }

  function playDash(mountId, ratio) {
    tone(220 + (ratio || 0.5) * 140, 520 + (ratio || 0.5) * 200, 0.14, 'triangle', 0.12, 0);
    noiseBurst(0.12, 900, 0.06);
    if ((ratio || 0) > 0.65) playAnimal(mountId);
  }

  function playBonk(mountId, isCounter) {
    tone(210, 68, 0.16, 'triangle', 0.24, 0);
    noiseBurst(0.09, 650, 0.14);
    if (isCounter) {
      tone(520, 880, 0.14, 'square', 0.07, 0.03);
    }
    if (mountId) playAnimal(mountId);
  }

  function playClash() {
    tone(320, 110, 0.22, 'sawtooth', 0.18, 0);
    tone(640, 260, 0.18, 'square', 0.09, 0.02);
    noiseBurst(0.16, 1400, 0.15);
  }

  function playSkid() {
    tone(920, 320, 0.26, 'sine', 0.08, 0);
    noiseBurst(0.28, 2400, 0.06);
  }

  function playSplash() {
    noiseBurst(0.32, 720, 0.16);
    tone(280, 95, 0.22, 'sine', 0.13, 0);
  }

  function playSkill(mountId) {
    if (mountId === 'harimau') {
      tone(220, 62, 0.36, 'sawtooth', 0.18, 0);
      noiseBurst(0.32, 460, 0.16);
      return;
    }
    if (mountId === 'merak') {
      tone(520, 1320, 0.18, 'sine', 0.12, 0);
      noiseBurst(0.16, 2800, 0.06);
      playAnimal(mountId);
      return;
    }
    tone(380, 720, 0.14, 'triangle', 0.13, 0);
    playAnimal(mountId);
  }

  function playPowerup() {
    tone(523, 659, 0.09, 'triangle', 0.12, 0);
    tone(659, 784, 0.09, 'triangle', 0.12, 0.08);
    tone(784, 1046, 0.14, 'triangle', 0.14, 0.16);
  }

  function playWarn() {
    tone(480, 420, 0.11, 'square', 0.06, 0);
    tone(480, 420, 0.11, 'square', 0.06, 0.18);
  }

  function playWin() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, idx) => tone(f, f * 1.02, 0.18, 'triangle', 0.13, idx * 0.10));
  }

  function playClick() {
    tone(540, 660, 0.055, 'triangle', 0.08, 0);
  }

  function playIceCrack() {
    tone(1400, 620, 0.08, 'triangle', 0.16, 0);
    tone(920, 420, 0.10, 'sawtooth', 0.09, 0.03);
    noiseBurst(0.09, 3200, 0.14);
  }

  function playIceBreak() {
    noiseBurst(0.26, 2600, 0.20);
    tone(1200, 280, 0.18, 'sawtooth', 0.14, 0);
    tone(1850, 760, 0.12, 'triangle', 0.12, 0.04);
    tone(1450, 520, 0.14, 'sine', 0.10, 0.09);
  }

  root.SoundFX = {
    unlock,
    setMuted,
    isMuted,
    playAnimal,
    playDash,
    playBonk,
    playClash,
    playSkid,
    playSplash,
    playSkill,
    playPowerup,
    playWarn,
    playWin,
    playClick,
    playIceCrack,
    playIceBreak
  };
})(window);
