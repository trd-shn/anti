// Procedural Web Audio Engine — Real-time + Deterministic OfflineAudioContext Export
// Supports Splitworks machines, Stone ASMR, 3D Knife Chops, Marimba/Piano Scales, Roulette Ticks & Laser Snips
(function () {
  const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

  const SOUND_PACKS = [
    { id: 'pop', name: 'Klasik Pop' },
    { id: 'stone', name: 'Taş Kırma (ASMR)' },
    { id: 'glass', name: 'Kristal Cam' },
    { id: 'wood', name: 'Ahşap' },
    { id: 'bubble', name: 'Baloncuk' },
    { id: 'bell', name: 'Çan' },
  ];

  // Shared deterministic noise buffer helper
  function makeNoiseBuffer(ctx, dur, decayPow = 2.0) {
    const len = Math.max(64, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 1337;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      const rnd = (seed / 1073741823.5) - 1;
      data[i] = rnd * Math.pow(1 - i / len, decayPow);
    }
    return buf;
  }

  function scheduleSound(ctx, dest, ev, time) {
    const pack = ev.pack || 'pop';
    const intensity = Math.min(1, Math.max(0.12, ev.intensity ?? 0.72));
    const variant = ev.variant ?? 0.5;
    const t = Math.max(0.001, time);

    // 1. Hyper-Natural Organic ASMR Knife Chop (Stereo Pan + 2-Mode Wood Knock + Material Foley + Subtle Steel Ring)
    if (ev.type === 'chop') {
      const mat = ev.material || 'crisp'; // juicy | crisp | crunchy | soft | jelly
      const panVal = Math.max(-0.75, Math.min(0.75, ev.pan || 0));
      let outNode = dest;
      if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(panVal, t);
        panner.connect(dest);
        outNode = panner;
      }

      const hasBoardHit = ev.boardHit !== false;

      // Layer A: Natural 2-mode wooden cutting board knock (ONLY when blade hits the board!)
      if (hasBoardHit) {
        const woodBody = ctx.createOscillator();
        const wbGain = ctx.createGain();
        woodBody.type = 'sine';
        const bf = 118 + variant * 34 + (ev.pitchBoost || 0) * 32;
        woodBody.frequency.setValueAtTime(bf * 1.35, t);
        woodBody.frequency.exponentialRampToValueAtTime(bf * 0.58, t + 0.042);
        wbGain.gain.setValueAtTime((mat === 'jelly' ? 0.20 : 0.32) * intensity, t);
        wbGain.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
        woodBody.connect(wbGain).connect(outNode);
        woodBody.start(t);
        woodBody.stop(t + 0.056);

        const woodTap = ctx.createOscillator();
        const wtGain = ctx.createGain();
        woodTap.type = 'triangle';
        const tf = 310 + variant * 115;
        woodTap.frequency.setValueAtTime(tf, t);
        woodTap.frequency.exponentialRampToValueAtTime(tf * 0.42, t + 0.018);
        wtGain.gain.setValueAtTime(0.18 * intensity, t);
        wtGain.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
        woodTap.connect(wtGain).connect(outNode);
        woodTap.start(t);
        woodTap.stop(t + 0.026);
      } else {
        // Horizontal / mid-air slice: smooth blade-through-flesh shear glide (NO board knock)
        const glideSrc = ctx.createBufferSource();
        glideSrc.buffer = makeNoiseBuffer(ctx, 0.095, 2.0);
        const gbp = ctx.createBiquadFilter();
        gbp.type = 'bandpass';
        gbp.frequency.setValueAtTime(1350 + variant * 450, t);
        gbp.frequency.exponentialRampToValueAtTime(2650 + variant * 650, t + 0.088);
        gbp.Q.value = 2.1;
        const gg = ctx.createGain();
        gg.gain.setValueAtTime(0.001, t);
        gg.gain.linearRampToValueAtTime(0.22 * intensity, t + 0.016);
        gg.gain.exponentialRampToValueAtTime(0.001, t + 0.092);
        glideSrc.connect(gbp).connect(gg).connect(outNode);
        glideSrc.start(t);
      }

      const foleyBoost = hasBoardHit ? 1.0 : 1.18;

      // Layer B: Material-Specific Organic Foley (juicy squelch / crisp snap / crunchy micro-crackles / soft jelly)
      if (mat === 'crunchy') {
        // 3 tiny staggered crisp crust/sand crackle grains
        for (let k = 0; k < 3; k++) {
          const dtK = k * 0.011;
          const src = ctx.createBufferSource();
          src.buffer = makeNoiseBuffer(ctx, 0.032, 1.5);
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 2800 + k * 950 + variant * 700;
          bp.Q.value = 1.25;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime((0.22 - k * 0.04) * intensity * foleyBoost, t + dtK);
          ng.gain.exponentialRampToValueAtTime(0.001, t + dtK + 0.030);
          src.connect(bp).connect(ng).connect(outNode);
          src.start(t + dtK);
        }
      } else if (mat === 'juicy') {
        // Wet juicy slice: swept resonant liquid filter + crisp rind snap
        const src = ctx.createBufferSource();
        src.buffer = makeNoiseBuffer(ctx, 0.075, 1.6);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1100 + variant * 500, t);
        bp.frequency.exponentialRampToValueAtTime(3100 + variant * 800, t + 0.068);
        bp.Q.value = 2.4;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.26 * intensity * foleyBoost, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.072);
        src.connect(bp).connect(ng).connect(outNode);
        src.start(t);
      } else if (mat === 'jelly' || mat === 'soft') {
        // Cushioned wet gel/soft slice (warm low-mid swoop, gentle high end)
        const src = ctx.createBufferSource();
        src.buffer = makeNoiseBuffer(ctx, 0.065, 2.4);
        const lp = ctx.createBiquadFilter();
        lp.type = 'bandpass';
        lp.frequency.setValueAtTime(mat === 'jelly' ? 950 : 1450, t);
        lp.frequency.exponentialRampToValueAtTime(mat === 'jelly' ? 420 : 780, t + 0.06);
        lp.Q.value = 1.9;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.18 * intensity * foleyBoost, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.062);
        src.connect(lp).connect(ng).connect(outNode);
        src.start(t);
      } else {
        // Crisp plant-cell snap (apple, avocado, onion)
        const src = ctx.createBufferSource();
        src.buffer = makeNoiseBuffer(ctx, 0.048, 1.8);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2400 + variant * 1300;
        bp.Q.value = 1.55;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.24 * intensity * foleyBoost, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.046);
        src.connect(bp).connect(ng).connect(outNode);
        src.start(t);
      }

      // Layer C: Faint brushed-steel blade shimmer (~1.2 kHz & ~1.6 kHz partials)
      for (const [freq, amp] of [[1205, 0.028], [1610, 0.020]]) {
        const sOsc = ctx.createOscillator();
        const sg = ctx.createGain();
        sOsc.type = 'sine';
        sOsc.frequency.setValueAtTime(freq + variant * 42, t);
        sg.gain.setValueAtTime(amp * intensity, t);
        sg.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
        sOsc.connect(sg).connect(outNode);
        sOsc.start(t);
        sOsc.stop(t + 0.125);
      }
      return;
    }

    // 1b. Organic wooden cube clatter/patter when diced pieces tumble onto the board
    if (ev.type === 'patter') {
      const panVal = Math.max(-0.75, Math.min(0.75, ev.pan || (variant - 0.5) * 1.1));
      let outNode = dest;
      if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(panVal, t);
        panner.connect(dest);
        outNode = panner;
      }
      for (let k = 0; k < 2; k++) {
        const dtK = k * (0.016 + variant * 0.014);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const f = 220 + ((variant * 310 + k * 140) % 280);
        osc.frequency.setValueAtTime(f, t + dtK);
        osc.frequency.exponentialRampToValueAtTime(f * 0.52, t + dtK + 0.024);
        g.gain.setValueAtTime((0.10 - k * 0.025) * intensity, t + dtK);
        g.gain.exponentialRampToValueAtTime(0.001, t + dtK + 0.028);
        osc.connect(g).connect(outNode);
        osc.start(t + dtK);
        osc.stop(t + dtK + 0.032);
      }
      return;
    }

    // 1c. RainbowASMR Snappy Mid-Air Knife Slash (Crisp Triangle Punch + Tight High-Freq Steel Slice, Rising Pitch!)
    if (ev.type === 'air_slash') {
      const spd = Math.max(0, Math.min(1, ev.spd || 0));
      const pv = 0.94 + variant * 0.12;
      const panVal = Math.max(-0.7, Math.min(0.7, ev.pan || (variant - 0.5) * 0.9));
      let outNode = dest;
      if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(panVal, t);
        panner.connect(dest);
        outNode = panner;
      }

      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      const f = (185 + spd * 140) * pv;
      osc.frequency.setValueAtTime(f * 1.45, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.52, t + 0.032);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.linearRampToValueAtTime((ev.fin ? 0.34 : 0.42) * intensity, t + 0.002);
      og.gain.exponentialRampToValueAtTime(0.0001, t + (spd > 0.6 ? 0.024 : 0.045));
      osc.connect(og).connect(outNode);
      osc.start(t);
      osc.stop(t + 0.05);

      const dur = spd > 0.7 ? 0.018 : 0.036;
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, dur + 0.015, 1.3);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((2400 + spd * 2200) * pv, t);
      bp.Q.value = 2.1;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime((ev.fin ? 0.42 : 0.30) * intensity, t + 0.002);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp).connect(ng).connect(outNode);
      src.start(t);
      return;
    }

    // 1d. RainbowASMR Juicy Fruit Split / Splat Drop Sound
    if (ev.type === 'splat') {
      const pv = 0.94 + variant * 0.12;
      const dur = 0.14;
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, dur + 0.02, 1.4);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900 * pv, t);
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.42 * intensity, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp).connect(g).connect(dest);
      src.start(t);
      return;
    }

    // 1e. RainbowASMR Crisp Rising Air Whoosh (Round Transition)
    if (ev.type === 'air_whoosh') {
      const dur = 0.14;
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, dur + 0.02, 1.5);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, t);
      bp.frequency.exponentialRampToValueAtTime(1600, t + 0.11);
      bp.Q.value = 2.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18 * intensity, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp).connect(g).connect(dest);
      src.start(t);
      return;
    }

    // 2. Fragment Cascade / Crunchy Crumble Whoosh
    if (ev.type === 'whoosh') {
      const dur = 0.42;
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, dur, 1.5);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, t);
      bp.frequency.exponentialRampToValueAtTime(520, t + dur);
      bp.Q.value = 0.85;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.34 * intensity, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(bp).connect(ng).connect(dest);
      src.start(t);
      return;
    }

    // 3. Ascending Musical Marimba / Kalimba Note (Planet Merge, 25k Cuts, Pixel Fruit)
    if (ev.type === 'marimba' || ev.type === 'piano') {
      const idx = ev.noteIdx != null
        ? Math.abs(Math.floor(ev.noteIdx)) % PENTATONIC.length
        : Math.floor((ev.pitchBoost || variant) * PENTATONIC.length) % PENTATONIC.length;
      const freq = PENTATONIC[idx] * (ev.octave || 1);

      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = ev.type === 'piano' ? 'triangle' : 'sine';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * (ev.type === 'piano' ? 2.0 : 3.98), t);

      const dur = ev.type === 'piano' ? 0.22 : 0.16;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24 * intensity, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.08 * intensity, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.45);

      osc.connect(g).connect(dest);
      osc2.connect(g2).connect(dest);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + dur + 0.01);
      osc2.stop(t + dur + 0.01);
      return;
    }

    // 4. Mechanical Wheel Tick (Every Spin Roulette / Cup Shuffle)
    if (ev.type === 'tick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const f = 780 + variant * 280 + (ev.pitchBoost || 0) * 350;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.022);
      g.gain.setValueAtTime(0.20 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.026);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.03);
      return;
    }

    // 5. Crisp Laser / String Snip (Country Line War)
    if (ev.type === 'snip') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const f = 920 + variant * 850 + (ev.pitchBoost || 0) * 400;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, t + 0.028);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f * 1.2;
      bp.Q.value = 3.0;
      g.gain.setValueAtTime(0.16 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      osc.connect(bp).connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.036);
      return;
    }

    // 6. Heavy Hydraulic Impact Boom (Every Spin ram / Glass Press / Elimination)
    if (ev.type === 'boom') {
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(140, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.28);
      sg.gain.setValueAtTime(0.50 * intensity, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
      sub.connect(sg).connect(dest);
      sub.start(t);
      sub.stop(t + 0.32);

      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.16, 2.2);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.28 * intensity, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      src.connect(lp).connect(ng).connect(dest);
      src.start(t);
      return;
    }

    // 7. Victory Fanfare Chord
    if (ev.type === 'fanfare') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const st = t + idx * 0.06;
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.18, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.65);
        osc.connect(g).connect(dest);
        osc.start(st);
        osc.stop(st + 0.68);
      });
      return;
    }

    // 8. Heavy Metallic / Glass Ring Shatter
    if (ev.type === 'shatter') {
      const dur = 0.65;
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, dur, 1.8);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, t);
      bp.frequency.exponentialRampToValueAtTime(320, t + dur);
      bp.Q.value = 0.9;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.45, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(bp).connect(ng).connect(dest);
      src.start(t);

      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(135, t);
      sub.frequency.exponentialRampToValueAtTime(36, t + 0.42);
      sg.gain.setValueAtTime(0.55, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      sub.connect(sg).connect(dest);
      sub.start(t);
      sub.stop(t + 0.46);

      [620, 945, 1480].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + idx * 0.015);
        osc.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.35);
        g.gain.setValueAtTime(0.12, t + idx * 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(g).connect(dest);
        osc.start(t + idx * 0.015);
        osc.stop(t + 0.38);
      });
      return;
    }

    if (ev.type === 'crack') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const f = 900 + variant * 600;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.055);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 450;
      g.gain.setValueAtTime(0.14 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(hp).connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.065);
      return;
    }

    if (ev.type === 'thud') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(105 + variant * 25, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.08);
      g.gain.setValueAtTime(0.18 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.095);
      return;
    }

    // Default: 'pop' (ball/stone crush & split)
    if (pack === 'stone') {
      const dur = 0.068;
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, dur, 2.4);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100 + variant * 1400 + (ev.pitchBoost || 0) * 600;
      bp.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.32 * intensity, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(bp).connect(ng).connect(dest);
      src.start(t);

      const tap = ctx.createOscillator();
      const tg = ctx.createGain();
      tap.type = 'triangle';
      const bf = 175 + variant * 140;
      tap.frequency.setValueAtTime(bf * 1.4, t);
      tap.frequency.exponentialRampToValueAtTime(bf * 0.55, t + 0.032);
      tg.gain.setValueAtTime(0.24 * intensity, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.036);
      tap.connect(tg).connect(dest);
      tap.start(t);
      tap.stop(t + 0.04);
    } else if (pack === 'pop') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const base = 260 + variant * 340 + (ev.pitchBoost || 0) * 260;
      osc.frequency.setValueAtTime(base * 1.65, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.48, t + 0.042);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24 * intensity, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.052);
    } else if (pack === 'glass') {
      const f = 1400 + variant * 1100 + (ev.pitchBoost || 0) * 500;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc2.frequency.setValueAtTime(f * 2.41, t);
      g.gain.setValueAtTime(0.16 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(g);
      osc2.connect(g);
      g.connect(dest);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.09);
      osc2.stop(t + 0.09);
    } else if (pack === 'wood') {
      const f = 420 + variant * 360 + (ev.pitchBoost || 0) * 200;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 1.15, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.85, t + 0.05);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f * 1.2;
      bp.Q.value = 3.5;
      g.gain.setValueAtTime(0.28 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(bp).connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.06);
    } else if (pack === 'bubble') {
      const f = 320 + variant * 280 + (ev.pitchBoost || 0) * 240;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.72, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.95, t + 0.052);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22 * intensity, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.056);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.06);
    } else if (pack === 'bell') {
      const noteIdx = Math.floor((variant * 0.5 + (ev.pitchBoost || 0) * 0.5) * PENTATONIC.length) % PENTATONIC.length;
      const f = PENTATONIC[noteIdx] * (variant > 0.75 ? 1.5 : 1);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.15 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.15);
    }
  }

  class LiveAudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.muted = true;
      this.pack = 'pop';
      this._lastRateTime = 0;
    }

    ensureContext() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -12;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.002;
        this.compressor.release.value = 0.08;

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.85;
        this.compressor.connect(this.master).connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (!this.muted) this.ensureContext();
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.015);
      }
    }

    setPack(pack) {
      this.pack = pack || 'pop';
    }

    play(ev) {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (ev.type === 'pop' || ev.type === 'chop' || ev.type === 'snip' || ev.type === 'tick') {
        if (now - this._lastRateTime < 0.024) return;
        this._lastRateTime = now;
      }
      scheduleSound(ctx, this.compressor, { ...ev, pack: ev.pack || this.pack }, now);
    }

    async renderOfflineTrack(events, durationSec, sampleRate = 48000) {
      const length = Math.max(sampleRate, Math.ceil((durationSec + 0.8) * sampleRate));
      const offCtx = new OfflineAudioContext(2, length, sampleRate);
      const comp = offCtx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 16;
      comp.ratio.value = 5;
      comp.attack.value = 0.002;
      comp.release.value = 0.08;
      const gain = offCtx.createGain();
      gain.gain.value = 0.88;
      comp.connect(gain).connect(offCtx.destination);

      let lastDenseT = -1;
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        const t = Math.max(0.001, Math.min(durationSec + 0.05, ev.t));
        if (ev.type === 'pop' || ev.type === 'chop' || ev.type === 'snip' || ev.type === 'tick') {
          if (t - lastDenseT < 0.020) continue;
          lastDenseT = t;
        }
        scheduleSound(offCtx, comp, ev, t);
      }
      return await offCtx.startRendering();
    }
  }

  window.TRD = window.TRD || {};
  window.TRD.audio = new LiveAudioEngine();
  window.TRD.SOUND_PACKS = SOUND_PACKS;
})();
