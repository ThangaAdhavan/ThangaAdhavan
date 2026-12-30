(() => {
  'use strict';

  /* Default palette: Most Wanted 20XX Crimson */
  const PALETTE = ['#6e0b08', '#9c110c', '#c9180f', '#e62a1d', '#ff5a43', '#ffffff'];

  /* Mode order: Decode remains default; double-click/double-tap cycles through the rest */
  const MODES = ['decode', 'turbo', 'wave', 'rain'];

  const DECODE_PHRASES = [
    'MOST WANTED 20XX',
    'CRIMSON EDITION',
    'THANGA ADHAVAN',
    'GITHUB FRONTEND',
  ];

  /* Crisp 5x5 bitmap font (full A-Z and 0-9) */
  const GLYPHS = {
    A: ['01110', '10001', '11111', '10001', '10001'],
    B: ['11110', '10001', '11110', '10001', '11110'],
    C: ['01111', '10000', '10000', '10000', '01111'],
    D: ['11110', '10001', '10001', '10001', '11110'],
    E: ['11111', '10000', '11110', '10000', '11111'],
    F: ['11111', '10000', '11110', '10000', '10000'],
    G: ['01111', '10000', '10111', '10001', '01111'],
    H: ['10001', '10001', '11111', '10001', '10001'],
    I: ['111', '010', '010', '010', '111'],
    J: ['00111', '00010', '00010', '10010', '01100'],
    K: ['10001', '10010', '11100', '10010', '10001'],
    L: ['10000', '10000', '10000', '10000', '11111'],
    M: ['10001', '11011', '10101', '10001', '10001'],
    N: ['10001', '11001', '10101', '10011', '10001'],
    O: ['01110', '10001', '10001', '10001', '01110'],
    P: ['11110', '10001', '11110', '10000', '10000'],
    Q: ['01110', '10001', '10101', '10010', '01101'],
    R: ['11110', '10001', '11110', '10010', '10001'],
    S: ['01111', '10000', '01110', '00001', '11110'],
    T: ['11111', '00100', '00100', '00100', '00100'],
    U: ['10001', '10001', '10001', '10001', '01110'],
    V: ['10001', '10001', '10001', '01010', '00100'],
    W: ['10001', '10001', '10101', '11011', '10001'],
    X: ['10001', '01010', '00100', '01010', '10001'],
    Y: ['10001', '01010', '00100', '00100', '00100'],
    Z: ['11111', '00010', '00100', '01000', '11111'],
    '0': ['01110', '10011', '10101', '11001', '01110'],
    '1': ['010', '110', '010', '010', '111'],
    '2': ['11110', '00001', '01110', '10000', '11111'],
    '3': ['11110', '00001', '01110', '00001', '11110'],
    '4': ['10010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '11110'],
    '6': ['01110', '10000', '11110', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '00100'],
    '8': ['01110', '10001', '01110', '10001', '01110'],
    '9': ['01110', '10001', '01111', '00001', '01110'],
    ' ': ['00', '00', '00', '00', '00'],
  };

  const canvas = document.getElementById('pixel-canvas');
  const ctx = canvas.getContext('2d');
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    mode: 'decode',
    pixelSize: 6,
    speed: 1.8,
    paused: prefersReduced,
    cols: 160,
    rows: 20,
    time: 0,
    hoverBoost: 0,
    streaks: [],
    drops: [],
    sparks: [],
  };

  function colorAt(t) {
    const clamped = Math.max(0, Math.min(0.999, t));
    return PALETTE[Math.floor(clamped * PALETTE.length)];
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(240, Math.floor(rect.width));
    const height = Math.max(80, Math.floor(rect.height));
    state.cols = Math.max(48, Math.floor(width / state.pixelSize));
    state.rows = Math.max(14, Math.floor(height / state.pixelSize));
    canvas.width = state.cols;
    canvas.height = state.rows;
    ctx.imageSmoothingEnabled = false;
    seedStreams();
    renderFrame(0);
  }

  function seedStreams() {
    state.streaks = Array.from({ length: Math.max(16, Math.floor(state.rows * 1.4)) }, (_, i) => ({
      x: Math.random() * state.cols,
      y: Math.floor(Math.random() * state.rows),
      len: 4 + Math.floor(Math.random() * 16),
      spd: 14 + Math.random() * 34,
      laneBias: (i % 3) * 0.14,
    }));

    state.drops = Array.from({ length: state.cols }, () => ({
      y: Math.random() * -state.rows * 1.5,
      len: 2 + Math.floor(Math.random() * Math.max(3, Math.floor(state.rows * 0.65))),
      spd: 5 + Math.random() * 11,
    }));
  }

  function spawnSparks(gridX, gridY, count = 16) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = 4 + Math.random() * 18;
      state.sparks.push({
        x: gridX,
        y: gridY,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag * 0.7,
        life: 0.4 + Math.random() * 0.55,
        maxLife: 0.95,
        colorIdx: Math.min(0.99, Math.max(0, gridX / Math.max(1, state.cols) + (Math.random() - 0.5) * 0.25)),
      });
    }
    if (state.sparks.length > 160) {
      state.sparks.splice(0, state.sparks.length - 160);
    }
  }

  function cycleMode(burstX, burstY) {
    const nextIdx = (MODES.indexOf(state.mode) + 1) % MODES.length;
    state.mode = MODES[nextIdx];
    canvas.dataset.mode = state.mode;
    if (state.mode === 'decode') {
      state.time = 0;
    }
    spawnSparks(burstX, burstY, 26);
    renderFrame(0);
  }

  function drawBackground() {
    ctx.fillStyle = '#090a0f';
    ctx.fillRect(0, 0, state.cols, state.rows);
    ctx.fillStyle = '#11131d';
    for (let y = 0; y < state.rows; y += 2) {
      for (let x = y % 4 === 0 ? 0 : 1; x < state.cols; x += 2) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function drawTurbo(dt) {
    const accel = 1 + state.hoverBoost * 1.4;
    const mid = Math.floor(state.rows / 2);
    for (let x = 0; x < state.cols; x++) {
      const wave = Math.sin(x * 0.14 - state.time * 4.5) * 0.5 + 0.5;
      if (wave > 0.3) {
        ctx.globalAlpha = 0.18 + wave * 0.25;
        ctx.fillStyle = colorAt(x / state.cols);
        ctx.fillRect(x, mid, 1, 1);
      }
    }
    ctx.globalAlpha = 1;

    for (const s of state.streaks) {
      s.x += s.spd * dt * state.speed * accel;
      if (s.x - s.len > state.cols) {
        s.x = -Math.random() * 8;
        s.y = Math.floor(Math.random() * state.rows);
        s.len = 4 + Math.floor(Math.random() * 16);
      }
      const headX = Math.floor(s.x);
      for (let k = 0; k < s.len; k++) {
        const px = headX - k;
        if (px < 0 || px >= state.cols) continue;
        ctx.globalAlpha = (1 - k / s.len) * (k === 0 ? 1 : 0.72);
        const gradPos = (px / state.cols) * 0.85 + s.laneBias * 0.2;
        ctx.fillStyle = k === 0 ? PALETTE[5] : colorAt(gradPos);
        ctx.fillRect(px, s.y, 1, 1);
      }
    }
    ctx.globalAlpha = 1;

    const activeCols = Math.floor(
      ((Math.sin(state.time * 2.1) * 0.5 + 0.5) * 0.65 + 0.28 + state.hoverBoost * 0.18) * state.cols
    );
    for (let x = 0; x < Math.min(state.cols, activeCols); x += 2) {
      ctx.fillStyle = colorAt(x / state.cols);
      ctx.fillRect(x, state.rows - 1, 1, 1);
      ctx.fillRect(state.cols - 1 - x, 0, 1, 1);
    }
  }

  function drawWave() {
    const center = (state.rows - 1) / 2;
    for (let x = 0; x < state.cols; x++) {
      const amp =
        Math.sin(x * 0.19 - state.time * 3.8) * 0.45 +
        Math.sin(x * 0.07 + state.time * 2.1) * 0.35 +
        Math.cos(x * 0.33 - state.time * 5.2) * 0.2;
      const height = Math.max(1, Math.round(Math.abs(amp) * (state.rows * 0.8)));
      const yTop = Math.max(0, Math.round(center - height / 2));
      for (let h = 0; h < height; h++) {
        const y = yTop + h;
        if (y < 0 || y >= state.rows) continue;
        const isEdge = h === 0 || h === height - 1;
        ctx.fillStyle = isEdge ? PALETTE[5] : colorAt(x / state.cols);
        ctx.globalAlpha = isEdge ? 0.95 : 0.78;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRain(dt) {
    for (let x = 0; x < state.cols; x++) {
      const d = state.drops[x];
      d.y += d.spd * dt * state.speed * (1 + state.hoverBoost);
      if (d.y - d.len > state.rows) {
        d.y = -Math.random() * 6;
        d.len = 2 + Math.floor(Math.random() * Math.max(3, Math.floor(state.rows * 0.7)));
        d.spd = 5 + Math.random() * 12;
      }
      const hy = Math.floor(d.y);
      for (let k = 0; k < d.len; k++) {
        const py = hy - k;
        if (py < 0 || py >= state.rows) continue;
        ctx.globalAlpha = 1 - k / d.len;
        ctx.fillStyle = k === 0 ? PALETTE[5] : colorAt(x / state.cols);
        ctx.fillRect(x, py, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  function measureGlyphWord(text) {
    let w = 0;
    for (const ch of text) {
      w += (GLYPHS[ch] || GLYPHS[' '])[0].length + 1;
    }
    return Math.max(0, w - 1);
  }

  function drawDecode() {
    const phraseDuration = 4.2;
    const safeTime = Math.max(0, state.time);
    const phraseIdx =
      ((Math.floor(safeTime / phraseDuration) % DECODE_PHRASES.length) + DECODE_PHRASES.length) %
      DECODE_PHRASES.length;
    const localT = safeTime % phraseDuration;
    const text = DECODE_PHRASES[phraseIdx];
    const textW = measureGlyphWord(text);
    const scale = state.rows >= 16 && textW * 2 <= state.cols - 4 ? 2 : 1;
    const startX = Math.floor((state.cols - textW * scale) / 2);
    const startY = Math.floor((state.rows - 5 * scale) / 2);
    const reveal = state.paused ? 1 : Math.min(1, localT / 1.35);
    const scrambleChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

    /* Vertical scan beam */
    const beamX = Math.floor(((state.time * 0.55) % 1) * state.cols);
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = colorAt(beamX / state.cols);
    ctx.fillRect(beamX, 0, 2, state.rows);
    ctx.globalAlpha = 1;

    let cursorX = startX;
    for (let i = 0; i < text.length; i++) {
      const locked = i / Math.max(1, text.length) < reveal;
      const rawChar = text[i];
      const shownChar =
        locked || rawChar === ' '
          ? rawChar
          : scrambleChars[Math.floor(state.time * 24 + i * 7) % scrambleChars.length];
      const g = GLYPHS[shownChar] || GLYPHS[' '];

      for (let ry = 0; ry < g.length; ry++) {
        for (let rx = 0; rx < g[ry].length; rx++) {
          if (g[ry][rx] !== '1') continue;
          const px = cursorX + rx * scale;
          const py = startY + ry * scale;
          if (px < 0 || px >= state.cols) continue;
          ctx.fillStyle = locked ? colorAt(px / state.cols) : PALETTE[5];
          ctx.fillRect(px, py, scale, scale);
        }
      }
      cursorX += (g[0].length + 1) * scale;
    }

    /* Bottom pixel progress ticks */
    const barCols = Math.floor((localT / phraseDuration) * state.cols);
    for (let x = 0; x < barCols; x += 2) {
      ctx.fillStyle = colorAt(x / state.cols);
      ctx.fillRect(x, state.rows - 1, 1, 1);
    }
  }

  function updateSparks(dt) {
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const p = state.sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        state.sparks.splice(i, 1);
        continue;
      }
      const px = Math.floor(p.x);
      const py = Math.floor(p.y);
      if (px < 0 || px >= state.cols || py < 0 || py >= state.rows) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.life > 0.65 ? PALETTE[5] : colorAt(p.colorIdx);
      ctx.fillRect(px, py, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function renderFrame(dt) {
    drawBackground();
    if (state.mode === 'decode') drawDecode();
    else if (state.mode === 'turbo') drawTurbo(dt);
    else if (state.mode === 'wave') drawWave();
    else drawRain(dt);
    updateSparks(dt);
  }

  let lastTs = null;
  function tick(ts) {
    if (lastTs === null) lastTs = ts;
    const dt = Math.max(0, Math.min(0.05, (ts - lastTs) / 1000));
    lastTs = ts;
    state.hoverBoost = Math.max(0, state.hoverBoost - dt * 1.8);
    if (!state.paused) {
      state.time += dt * state.speed;
      renderFrame(dt);
    } else if (state.sparks.length > 0) {
      renderFrame(dt);
    }
    requestAnimationFrame(tick);
  }

  function pointerToGrid(ev) {
    const rect = canvas.getBoundingClientRect();
    return [
      ((ev.clientX - rect.left) / rect.width) * state.cols,
      ((ev.clientY - rect.top) / rect.height) * state.rows,
    ];
  }

  /* Mouse hover + spark bursts */
  canvas.addEventListener('pointermove', (ev) => {
    state.hoverBoost = 0.85;
    if (Math.random() < 0.32) {
      const [gx, gy] = pointerToGrid(ev);
      spawnSparks(gx, gy, 3);
    }
  });

  /* Single tap/click spark + touch double-tap mode cycle */
  let lastTouchTap = 0;
  canvas.addEventListener('pointerdown', (ev) => {
    const [gx, gy] = pointerToGrid(ev);
    spawnSparks(gx, gy, 16);
    state.hoverBoost = 1;
    if (ev.pointerType === 'touch') {
      const now = performance.now();
      if (now - lastTouchTap < 320) {
        lastTouchTap = 0;
        cycleMode(gx, gy);
      } else {
        lastTouchTap = now;
      }
    }
  });

  /* Double-click cycles Decode -> Turbo -> Wave -> Rain -> Decode */
  canvas.addEventListener('dblclick', (ev) => {
    ev.preventDefault();
    const [gx, gy] = pointerToGrid(ev);
    cycleMode(gx, gy);
  });

  /* Keyboard support when canvas is focused */
  canvas.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      cycleMode(state.cols / 2, state.rows / 2);
    }
  });

  /* Subtle 3D tilt on wordmark */
  const emblemStage = document.getElementById('emblem-stage');
  const emblemImg = document.getElementById('emblem-image');
  if (!prefersReduced && emblemStage && emblemImg) {
    emblemStage.addEventListener('pointermove', (ev) => {
      const rect = emblemStage.getBoundingClientRect();
      const nx = (ev.clientX - rect.left) / rect.width - 0.5;
      const ny = (ev.clientY - rect.top) / rect.height - 0.5;
      emblemImg.style.transform = `rotateY(${(nx * 5).toFixed(2)}deg) rotateX(${(-ny * 4).toFixed(2)}deg) scale(1.01)`;
    });
    emblemStage.addEventListener('pointerleave', () => {
      emblemImg.style.transform = '';
    });
  }

  canvas.dataset.mode = state.mode;
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  requestAnimationFrame(tick);
})();
