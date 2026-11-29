// Confetti Pop renderer. Every frame is a pure function of time t,
// so the live preview and the exported video always match.

export const FORMATS = {
  vertical: { id: 'vertical', label: '9:16 Vertical', hint: 'Stories, Reels, TikTok, WhatsApp', w: 720, h: 1280 },
  square: { id: 'square', label: '1:1 Square', hint: 'Feeds and group chats', w: 720, h: 720 },
  landscape: { id: 'landscape', label: '16:9 Landscape', hint: 'TV, YouTube, laptop', w: 1280, h: 720 },
};

export const COLORS = {
  yellow: '#FFE14D', pink: '#FF3D8B', blue: '#2546F0', ink: '#1A1036', white: '#FFFFFF', cream: '#FFF8E1',
};

export const INTRO = 3.2;
export const OUTRO = 4;
const ENTER = 0.55;
const EXIT = 0.35;
const HEAD = "'Fredoka', 'Arial Rounded MT Bold', sans-serif";

export function totalDuration(p) {
  return INTRO + p.photos.length * p.perPhoto + OUTRO;
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const easeInBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return c3 * x * x * x - c1 * x * x; };
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

// Deterministic pseudo-random numbers so confetti looks the same every play.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const PALETTE = [COLORS.pink, COLORS.blue, COLORS.ink, COLORS.white, COLORS.pink, COLORS.blue];
const FALLING = (() => {
  const r = rng(7);
  return Array.from({ length: 70 }, () => ({
    x: r(), off: r() * 1.3, speed: 0.12 + r() * 0.16, size: 0.6 + r() * 0.8,
    color: PALETTE[Math.floor(r() * PALETTE.length)], spin: (r() - 0.5) * 8, sway: r() * 6.28, shape: r() < 0.3 ? 'dot' : 'rect',
  }));
})();
function burstParticles(seed) {
  const r = rng(seed * 97 + 3);
  return Array.from({ length: 44 }, () => ({
    a: r() * Math.PI * 2, v: 0.5 + r() * 0.9, size: 0.7 + r() * 0.9,
    color: PALETTE[Math.floor(r() * PALETTE.length)], spin: (r() - 0.5) * 14, shape: r() < 0.3 ? 'dot' : 'rect',
  }));
}
const BURSTS = Array.from({ length: 64 }, (_, i) => burstParticles(i));

function piece(ctx, x, y, size, color, rot, shape, u) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  if (shape === 'dot') {
    ctx.beginPath(); ctx.arc(0, 0, 6 * size * u, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.scale(1, Math.cos(rot * 1.7));
    ctx.fillRect(-6 * size * u, -10 * size * u, 12 * size * u, 20 * size * u);
  }
  ctx.restore();
}

function drawFalling(ctx, W, H, t, u, density = 1) {
  const n = Math.floor(FALLING.length * density);
  for (let i = 0; i < n; i++) {
    const c = FALLING[i];
    const prog = ((t * c.speed * 1.6 + c.off) % 1.3) - 0.15;
    const x = c.x * W + Math.sin(t * 1.5 + c.sway) * 18 * u;
    piece(ctx, x, prog * H, c.size, c.color, t * c.spin + c.sway, c.shape, u);
  }
}

function drawBurst(ctx, cx, cy, lt, seed, W, H, u) {
  if (lt < 0 || lt > 1.8) return;
  const parts = BURSTS[seed % BURSTS.length];
  const reach = Math.max(W, H) * 0.55;
  ctx.globalAlpha = clamp(1.8 - lt);
  for (const p of parts) {
    const d = easeOut(clamp(lt / 1.2)) * p.v * reach;
    const x = cx + Math.cos(p.a) * d;
    const y = cy + Math.sin(p.a) * d + lt * lt * 260 * u;
    piece(ctx, x, y, p.size, p.color, lt * p.spin + p.a, p.shape, u);
  }
  ctx.globalAlpha = 1;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(ctx, text, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

// Big chunky text with a hard ink shadow.
function popText(ctx, text, x, y, size, fill, u, maxW, shadow = true) {
  ctx.font = `700 ${size}px ${HEAD}`;
  let s = size;
  while (maxW && ctx.measureText(text).width > maxW && s > 12) { s *= 0.92; ctx.font = `700 ${s}px ${HEAD}`; }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (shadow) { ctx.fillStyle = COLORS.ink; ctx.fillText(text, x + 0.06 * s, y + 0.06 * s); }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function backdrop(ctx, W, H, t, u) {
  ctx.fillStyle = COLORS.yellow;
  ctx.fillRect(0, 0, W, H);
  // Slow-drifting big dots for depth.
  const dots = [
    [0.12, 0.18, 120, COLORS.pink], [0.88, 0.3, 160, COLORS.blue], [0.2, 0.86, 180, COLORS.blue], [0.85, 0.82, 110, COLORS.pink],
  ];
  ctx.globalAlpha = 0.14;
  for (const [x, y, r, c] of dots) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x * W + Math.sin(t * 0.4 + r) * 20 * u, y * H + Math.cos(t * 0.3 + r) * 20 * u, r * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function watermark(ctx, W, H, u) {
  const text = 'MADE WITH MYBIRTHDAYVIDEO.COM';
  ctx.font = `700 ${16 * u}px Inter, Arial, sans-serif`;
  const tw = ctx.measureText(text).width;
  const pw = tw + 24 * u, ph = 32 * u;
  const x = W - pw - 18 * u, y = H - ph - 18 * u;
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = COLORS.ink;
  roundRect(ctx, x, y, pw, ph, 8 * u); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.white;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + pw / 2, y + ph / 2 + 1 * u);
}

function headline(p) {
  return p.name ? `HAPPY BIRTHDAY ${p.name.toUpperCase()}!` : 'HAPPY BIRTHDAY!';
}

function drawIntro(ctx, W, H, p, lt, u) {
  const big = p.age ? String(p.age) : '';
  const landscape = W > H;
  const cy = landscape ? H * 0.4 : H * 0.42;
  if (big) {
    const s = lt < 0.15 ? 0 : easeOutBack(clamp((lt - 0.15) / 0.6));
    const wob = Math.sin(lt * 5) * 0.03;
    ctx.save();
    ctx.translate(W / 2, cy);
    ctx.scale(s, s);
    ctx.rotate(wob);
    popText(ctx, big, 0, 0, (landscape ? 330 : 380) * u, COLORS.pink, u);
    ctx.restore();
  }
  const k = easeOutBack(clamp((lt - 0.7) / 0.5));
  ctx.save();
  ctx.globalAlpha = clamp((lt - 0.7) / 0.25);
  ctx.translate(0, (1 - k) * 60 * u);
  const ty = big ? cy + (landscape ? 230 : 270) * u : H * 0.5;
  if (big) {
    popText(ctx, 'HAPPY BIRTHDAY', W / 2, ty, 64 * u, COLORS.white, u, W * 0.88);
    if (p.name) popText(ctx, p.name.toUpperCase() + '!', W / 2, ty + 78 * u, 72 * u, COLORS.blue, u, W * 0.88);
  } else {
    popText(ctx, 'HAPPY BIRTHDAY', W / 2, ty - 50 * u, 84 * u, COLORS.pink, u, W * 0.88);
    if (p.name) popText(ctx, p.name.toUpperCase() + '!', W / 2, ty + 50 * u, 92 * u, COLORS.blue, u, W * 0.88);
  }
  ctx.restore();
  drawBurst(ctx, W / 2, cy, lt - 0.3, 1, W, H, u);
}

function cardBox(W, H) {
  if (W > H) return { cx: W * 0.5, cy: H * 0.47, w: W * 0.46, h: H * 0.66 };
  if (W === H) return { cx: W * 0.5, cy: H * 0.47, w: W * 0.66, h: H * 0.6 };
  return { cx: W * 0.5, cy: H * 0.46, w: W * 0.8, h: H * 0.5 };
}

function drawPhoto(ctx, W, H, p, i, lt, u) {
  const ph = p.photos[i];
  const dur = p.perPhoto;
  const box = cardBox(W, H);
  const tilt = (i % 2 ? 1 : -1) * 0.045;
  let scale = 1, rot = tilt, dx = 0;
  if (lt < ENTER) {
    const k = easeOutBack(clamp(lt / ENTER));
    scale = 0.25 + 0.75 * k;
    rot = tilt + (1 - k) * (i % 2 ? 0.4 : -0.4);
  } else if (lt > dur - EXIT) {
    const k = easeInBack(clamp((lt - (dur - EXIT)) / EXIT));
    dx = k * W * (i % 2 ? -1.1 : 1.1);
    rot = tilt + k * (i % 2 ? -0.5 : 0.5);
  }
  const bob = Math.sin(lt * 2.6) * 8 * u;

  // Small name chip at the top keeps the birthday in view.
  if (p.name || p.age) {
    const chip = [p.name ? p.name.toUpperCase() : '', p.age ? String(p.age) : ''].filter(Boolean).join(' · ');
    ctx.font = `700 ${30 * u}px ${HEAD}`;
    const cw = ctx.measureText(chip).width + 40 * u, chh = 54 * u;
    const top = W > H ? 26 * u : 60 * u;
    ctx.fillStyle = COLORS.ink;
    roundRect(ctx, W / 2 - cw / 2 + 4 * u, top + 4 * u, cw, chh, chh / 2); ctx.fill();
    ctx.fillStyle = COLORS.pink;
    roundRect(ctx, W / 2 - cw / 2, top, cw, chh, chh / 2); ctx.fill();
    ctx.fillStyle = COLORS.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(chip, W / 2, top + chh / 2 + 2 * u);
  }

  ctx.save();
  ctx.translate(box.cx + dx, box.cy + bob);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  const bw = box.w, bh = box.h, border = 14 * u, r = 34 * u;
  ctx.fillStyle = COLORS.ink;
  roundRect(ctx, -bw / 2 + 12 * u, -bh / 2 + 12 * u, bw, bh, r); ctx.fill();
  ctx.fillStyle = COLORS.white;
  roundRect(ctx, -bw / 2, -bh / 2, bw, bh, r); ctx.fill();
  const iw = bw - border * 2, ih = bh - border * 2;
  ctx.save();
  roundRect(ctx, -iw / 2, -ih / 2, iw, ih, r - border * 0.6);
  ctx.clip();
  const img = ph.bitmap;
  if (img) {
    const zoom = 1 + 0.08 * clamp(lt / dur);
    const s = Math.max(iw / img.width, ih / img.height) * zoom;
    const dw = img.width * s, dh = img.height * s;
    // Bias the crop upward a little: faces tend to sit in the upper third.
    const oy = (dh - ih) * 0.35;
    ctx.drawImage(img, -dw / 2, -ih / 2 - oy, dw, dh);
  } else {
    ctx.fillStyle = COLORS.blue; ctx.fillRect(-iw / 2, -ih / 2, iw, ih);
  }
  ctx.restore();
  ctx.restore();

  if (ph.caption) {
    const a = clamp((lt - 0.4) / 0.3) * (1 - clamp((lt - (dur - EXIT)) / 0.2));
    ctx.globalAlpha = a;
    ctx.font = `700 ${46 * u}px ${HEAD}`;
    const lines = wrapLines(ctx, ph.caption, W * 0.86).slice(0, 2);
    const base = box.cy + box.h / 2 + (W > H ? 52 : 80) * u;
    lines.forEach((ln, k) => popText(ctx, ln, W / 2, base + k * 54 * u, 46 * u, COLORS.white, u, W * 0.9));
    ctx.globalAlpha = 1;
  }
  drawBurst(ctx, box.cx, box.cy, lt - 0.1, i + 2, W, H, u);
}

function drawOutro(ctx, W, H, p, lt, u) {
  const k = easeOutBack(clamp(lt / 0.6));
  const landscape = W > H;
  ctx.save();
  ctx.translate(W / 2, H * (landscape ? 0.36 : 0.36));
  ctx.scale(k, k);
  popText(ctx, 'HAPPY', 0, -70 * u, 120 * u, COLORS.pink, u, W * 0.9);
  popText(ctx, 'BIRTHDAY!', 0, 60 * u, 120 * u, COLORS.blue, u, W * 0.9);
  ctx.restore();
  if (p.message) {
    ctx.globalAlpha = clamp((lt - 0.6) / 0.4);
    ctx.font = `600 ${44 * u}px ${HEAD}`;
    const lines = wrapLines(ctx, p.message, W * 0.82).slice(0, 4);
    const top = H * (landscape ? 0.66 : 0.6);
    ctx.fillStyle = COLORS.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((ln, i) => ctx.fillText(ln, W / 2, top + i * 56 * u));
    ctx.globalAlpha = 1;
  }
  drawBurst(ctx, W / 2, H * 0.36, lt - 0.1, 0, W, H, u);
  drawBurst(ctx, W * 0.25, H * 0.7, lt - 0.8, 40, W, H, u);
  drawBurst(ctx, W * 0.75, H * 0.65, lt - 1.4, 41, W, H, u);
  // Fade to yellow at the very end so a loop looks clean.
  const fade = clamp((lt - (OUTRO - 0.5)) / 0.5);
  if (fade > 0) { ctx.globalAlpha = fade; ctx.fillStyle = COLORS.yellow; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}

export function drawFrame(ctx, W, H, p, t) {
  const u = Math.min(W, H) / 720;
  backdrop(ctx, W, H, t, u);
  drawFalling(ctx, W, H, t, u, 0.7);
  const n = p.photos.length;
  if (t < INTRO) {
    drawIntro(ctx, W, H, p, t, u);
  } else if (t < INTRO + n * p.perPhoto) {
    const i = Math.floor((t - INTRO) / p.perPhoto);
    drawPhoto(ctx, W, H, p, i, t - INTRO - i * p.perPhoto, u);
  } else {
    drawOutro(ctx, W, H, p, t - INTRO - n * p.perPhoto, u);
  }
  if (p.watermark) watermark(ctx, W, H, u);
}

export { headline };
