/* 晶圓製造大作戰！ The Wafer Manufacturing Process
   純 HTML5 Canvas / 原生 JavaScript / 無外部資源
   雙擊 index.html 即可遊玩。 */
(function () {
'use strict';

const W = 960, H = 540;
const TAU = Math.PI * 2;
const FONT = '"Microsoft JhengHei","Noto Sans TC","PingFang TC",sans-serif';
const INK = '#2b3a55';
const STAGES = [
  { name: '晶圓基片製造', bg: '#fff1bf', edge: '#e0a800', deep: '#8a6400', soft: '#fffbee', accent: '#f3b400' },
  { name: '前段製程・晶圓加工', bg: '#d6f0ff', edge: '#2f8fd8', deep: '#15527f', soft: '#f3fbff', accent: '#2f8fd8' },
  { name: '後段製程・封裝與測試', bg: '#d4f5da', edge: '#2fa24a', deep: '#17692c', soft: '#f4fff6', accent: '#2fa24a' }
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const pad2 = (n) => (n < 10 ? '0' + n : '' + n);
const fmtScore = (n) => String(Math.round(clamp(n, 0, 100)));

/* ---------------- Canvas / DPR ---------------- */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let DPR = 1;
let viewRect = { left: 0, top: 0, width: W, height: H };
let vpW = 0, vpH = 0, vpDpr = 0;

function resize() {
  const vw = Math.max(320, window.innerWidth || W);
  const vh = Math.max(240, window.innerHeight || H);
  vpW = vw; vpH = vh; vpDpr = window.devicePixelRatio || 1;
  const s = Math.min(vw / W, vh / H);
  const cssW = Math.max(1, Math.floor(W * s));
  const cssH = Math.max(1, Math.floor(H * s));
  // 以實際顯示尺寸與 devicePixelRatio 提高背板解析度，上限為邏輯尺寸的 2 倍。
  DPR = Math.min(2, Math.max(1, window.devicePixelRatio || 1, s));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const r = canvas.getBoundingClientRect();
  viewRect = { left: r.left, top: r.top, width: r.width || cssW, height: r.height || cssH };
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
resize();

function checkViewport() {
  const vw = window.innerWidth || W, vh = window.innerHeight || H, dpr = window.devicePixelRatio || 1;
  if (vw !== vpW || vh !== vpH || dpr !== vpDpr) resize();
}

function toLogical(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  return {
    x: clamp((clientX - r.left) / Math.max(1, r.width) * W, 0, W),
    y: clamp((clientY - r.top) / Math.max(1, r.height) * H, 0, H)
  };
}

/* ---------------- Sound ---------------- */
const Sfx = {
  ac: null, master: null, muted: false,
  init() {
    if (this.ac) { this.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ac = new AC();
      this.master = this.ac.createGain();
      this.master.gain.value = 0.2;
      this.master.connect(this.ac.destination);
    } catch (e) { this.ac = null; }
  },
  resume() {
    if (this.ac && this.ac.state === 'suspended') this.ac.resume().catch(() => {});
  },
  beep(freq, dur, type, vol, slide) {
    if (!this.ac || this.muted) return;
    try {
      const t = this.ac.currentTime;
      const o = this.ac.createOscillator();
      const g = this.ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(30, freq), t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.22), t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.035);
    } catch (e) { /* 音訊失敗不影響遊戲 */ }
  },
  click() { this.beep(560, 0.06, 'square', 0.16, 760); },
  good() { this.beep(660, 0.09, 'triangle', 0.2, 990); setTimeout(() => this.beep(990, 0.1, 'sine', 0.14, 1320), 55); },
  perfect() { this.beep(880, 0.1, 'triangle', 0.2, 1320); setTimeout(() => this.beep(1320, 0.16, 'sine', 0.16, 1760), 75); },
  bad() { this.beep(190, 0.16, 'sawtooth', 0.16, 95); },
  warn() { this.beep(760, 0.1, 'square', 0.12, 520); },
  combo(n) {
    const base = n >= 8 ? 660 : n >= 5 ? 560 : 480;
    this.beep(base, 0.08, 'triangle', 0.18, base * 1.5);
    setTimeout(() => this.beep(base * 1.5, 0.12, 'sine', 0.13, base * 2), 70);
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.beep(f, 0.18, 'triangle', 0.18, f * 1.02), i * 110));
  },
  star(i) { this.beep(700 + i * 220, 0.16, 'sine', 0.16, 900 + i * 260); },
  finalTune() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.beep(f, 0.24, 'triangle', 0.17, f), i * 130));
  },
  drop() { this.beep(420, 0.09, 'sine', 0.12, 220); },
  slice() { this.beep(1200, 0.05, 'sawtooth', 0.08, 380); },
  zap() { this.beep(300, 0.07, 'sawtooth', 0.09, 1500); }
};
function ensureAudio() { Sfx.init(); Sfx.resume(); }
window.addEventListener('pointerdown', ensureAudio, { passive: true });
window.addEventListener('keydown', ensureAudio);

function toggleMute() {
  Sfx.muted = !Sfx.muted;
  if (!Sfx.muted) Sfx.click();
}

/* ---------------- Save ---------------- */
const SAVE_KEY = 'waferfab_v1';
const store = { scores: new Array(12).fill(null), best: 0 };
let saveEnabled = true;

function loadStore() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return;
    if (Array.isArray(d.scores) && d.scores.length === 12) {
      for (let i = 0; i < 12; i++) {
        const v = d.scores[i];
        if (v === null || v === undefined) store.scores[i] = null;
        else if (typeof v === 'number' && isFinite(v)) store.scores[i] = clamp(v, 0, 100);
        else store.scores[i] = null;
      }
    }
    if (typeof d.best === 'number' && isFinite(d.best)) store.best = clamp(d.best, 0, 100);
  } catch (e) {
    store.scores = new Array(12).fill(null);
    store.best = 0;
  }
}

function saveStore() {
  if (!saveEnabled) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ scores: store.scores, best: clamp(store.best, 0, 100) }));
  } catch (e) { /* 私密模式等情况下靜默失敗 */ }
}

function starsOf(score) {
  if (score >= 85) return 3;
  if (score >= 60) return 2;
  if (score >= 30) return 1;
  return 0;
}
function gradeOf(score) {
  if (score >= 90) return 'S';
  if (score >= 75) return 'A';
  if (score >= 60) return 'B';
  if (score >= 40) return 'C';
  return 'D';
}
function verdictOf(score) {
  if (score >= 90) return '完美！廠長都驚呆了！';
  if (score >= 75) return '表現優秀，良率漂亮！';
  if (score >= 60) return '合格過關！';
  if (score >= 40) return '勉強可用……良率堪憂。';
  return '整批報廢……再試一次吧！';
}
function allDone() { return store.scores.every((s) => s !== null); }
function composite() {
  if (!allDone()) return null;
  return store.scores.reduce((a, b) => a + b, 0) / 12;
}
function nextUnfinished() {
  for (let i = 0; i < 12; i++) if (store.scores[i] === null) return i;
  return 11;
}
function unlockedCount() {
  let n = 0;
  while (n < 12 && store.scores[n] !== null) n++;
  return Math.min(12, n + 1);
}

/* ---------------- FX manager ---------------- */
const FX = {
  texts: [], parts: [], shake: 0, flashT: 0, flashColor: '255,255,255', comboMsg: null, comboT: 0, rings: [],
  reset() { this.texts.length = 0; this.parts.length = 0; this.rings.length = 0; this.shake = 0; this.flashT = 0; this.comboMsg = null; this.comboT = 0; },
  text(x, y, str, color, size) {
    if (this.texts.length > 70) this.texts.shift();
    this.texts.push({ x, y, text: str, color: color || '#fff', size: size || 22, vy: -48, life: 1, max: 1, rot: rand(-0.08, 0.08) });
  },
  burst(x, y, color, n, speed, kind) {
    const count = Math.min(26, n || 12);
    for (let i = 0; i < count; i++) {
      if (this.parts.length > 480) this.parts.shift();
      const a = rand(0, TAU), sp = rand((speed || 130) * 0.35, speed || 130);
      this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, g: 190, life: rand(0.45, 1), max: 1, size: rand(2.5, 6), color: Array.isArray(color) ? pick(color) : (color || '#ffd54a'), kind: kind || 'dot', rot: rand(0, TAU), vr: rand(-7, 7) });
    }
  },
  stars(x, y, color) {
    for (let i = 0; i < 8; i++) {
      if (this.parts.length > 480) this.parts.shift();
      const a = rand(0, TAU), sp = rand(40, 150);
      this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 70, life: rand(0.6, 1.1), max: 1, size: rand(4, 9), color: color || '#ffd93d', kind: 'star', rot: rand(0, TAU), vr: rand(-5, 5) });
    }
  },
  ring(x, y, color, r0, r1) {
    if (this.rings.length > 18) this.rings.shift();
    this.rings.push({ x, y, r: r0 || 8, r1: r1 || 52, life: 0.4, max: 0.4, color: color || '#ffd54a' });
  },
  shakeIt(v) { this.shake = Math.max(this.shake, v || 8); },
  flash(color) { this.flashT = 0.22; this.flashColor = color || '255,255,255'; },
  combo(txt) { this.comboMsg = txt; this.comboT = 0.8; },
  update(dt) {
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.y += t.vy * dt; t.vy *= 0.97; t.life -= dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.99; p.rot += p.vr * dt; p.life -= dt;
      if (p.life <= 0) this.parts.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt; r.r = lerp(r.r, r.r1, 1 - Math.pow(0.001, dt));
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 34);
    if (this.flashT > 0) this.flashT = Math.max(0, this.flashT - dt);
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.comboMsg = null; }
  },
  drawWorld() {
    for (const r of this.rings) {
      const k = 1 - r.life / r.max;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = r.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke(); ctx.restore();
    }
    for (const p of this.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
      if (p.kind === 'star') drawStarPath(0, 0, p.size, 5, 0.45);
      else if (p.kind === 'spark') { ctx.fillRect(-p.size * 0.22, -p.size, p.size * 0.44, p.size * 2); ctx.fillRect(-p.size, -p.size * 0.22, p.size * 2, p.size * 0.44); }
      else { ctx.beginPath(); ctx.arc(0, 0, p.size, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    for (const t of this.texts) {
      const k = clamp(t.life / t.max, 0, 1);
      const s = t.size * (k < 0.85 ? 1 + (0.85 - k) * 0.6 : 1);
      ctx.save(); ctx.globalAlpha = clamp(k * 1.8, 0, 1); ctx.translate(t.x, t.y); ctx.rotate(t.rot);
      ctx.font = '900 ' + s + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(43,58,85,.65)'; ctx.lineJoin = 'round'; ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color; ctx.fillText(t.text, 0, 0); ctx.restore();
    }
  },
  drawScreen() {
    if (this.flashT > 0) {
      ctx.save(); ctx.globalAlpha = (this.flashT / 0.22) * 0.5; ctx.fillStyle = 'rgb(' + this.flashColor + ')'; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    if (this.comboMsg) {
      const k = clamp(this.comboT / 0.8, 0, 1);
      ctx.save(); ctx.globalAlpha = Math.min(1, k * 2);
      const s = 1 + Math.sin((1 - k) * Math.PI) * 0.12;
      ctx.translate(W / 2, 150); ctx.scale(s, s);
      ctx.font = '900 46px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(43,58,85,.75)'; ctx.strokeText(this.comboMsg, 0, 0);
      const g = ctx.createLinearGradient(0, -24, 0, 24); g.addColorStop(0, '#fff8b0'); g.addColorStop(1, '#ffb300');
      ctx.fillStyle = g; ctx.fillText(this.comboMsg, 0, 0); ctx.restore();
    }
  }
};

/* ---------------- drawing helpers ---------------- */
function rrPath(x, y, w, h, r) {
  r = Math.max(0, Math.min(r == null ? 12 : r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
function fillRR(x, y, w, h, r, fill, stroke, lw) {
  rrPath(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw == null ? 3 : lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function text(s, x, y, size, color, align, weight, stroke, sw) {
  ctx.save();
  ctx.font = (weight || '700') + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineJoin = 'round'; ctx.lineWidth = sw || 5; ctx.strokeStyle = stroke; ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color || INK; ctx.fillText(s, x, y);
  ctx.restore();
}
function wrapText(s, x, y, maxW, size, lh, color, weight, align) {
  ctx.save(); ctx.font = (weight || '600') + ' ' + size + 'px ' + FONT;
  const noStart = '，。！？、；：）」』》〉%…,.!?;:)]}';
  const lines = [];
  const paras = String(s).split('\n');
  for (const para of paras) {
    let line = '';
    for (let i = 0; i < para.length; i++) {
      const ch = para[i];
      const test = line + ch;
      if (line && ctx.measureText(test).width > maxW) {
        if (noStart.indexOf(ch) >= 0 && line.length > 1) {
          const carry = line.slice(-1);
          line = line.slice(0, -1);
          lines.push(line);
          line = carry + ch;
        } else {
          lines.push(line); line = ch;
        }
      } else line = test;
    }
    lines.push(line);
  }
  ctx.restore();
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'top';
  for (let i = 0; i < lines.length; i++) {
    ctx.save(); ctx.font = (weight || '600') + ' ' + size + 'px ' + FONT;
    ctx.fillStyle = color || INK; ctx.textAlign = align || 'left'; ctx.fillText(lines[i], x, y + i * lh); ctx.restore();
  }
  return y + lines.length * lh;
}
function card(x, y, w, h, fill, stroke, r, shadow) {
  if (shadow !== false) {
    ctx.save(); ctx.globalAlpha = 0.16; fillRR(x + 0, y + 7, w, h, r == null ? 18 : r, INK); ctx.restore();
  }
  fillRR(x, y, w, h, r == null ? 18 : r, fill || '#ffffff', stroke === null ? null : (stroke || INK), 3);
}
function drawStarPath(cx, cy, r, pts, inner) {
  ctx.beginPath();
  const n = pts || 5, k = inner || 0.45;
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + i * Math.PI / n;
    const rad = i % 2 === 0 ? r : r * k;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function drawStar(cx, cy, r, color, stroke, rot) {
  ctx.save(); ctx.translate(cx, cy); if (rot) ctx.rotate(rot);
  drawStarPath(0, 0, r, 5, 0.44);
  ctx.fillStyle = color || '#ffd93d'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = stroke || '#c58a00'; ctx.stroke();
  ctx.restore();
}
function drawLock(x, y, s, dim) {
  ctx.save(); ctx.globalAlpha = dim ? 0.55 : 1;
  fillRR(x - s * 0.5, y - s * 0.12, s, s * 0.62, s * 0.12, dim ? '#8895a8' : '#f2c94c', INK, 2.5);
  ctx.beginPath(); ctx.arc(x, y - s * 0.15, s * 0.24, Math.PI, 0);
  ctx.lineWidth = s * 0.13; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y + s * 0.18, s * 0.09, 0, TAU); ctx.fill();
  ctx.fillRect(x - s * 0.035, y + s * 0.18, s * 0.07, s * 0.19);
  ctx.restore();
}
function drawSpeaker(x, y, on) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-3, -2); ctx.lineTo(4, -9); ctx.lineTo(4, 9); ctx.lineTo(-3, 2); ctx.lineTo(-8, 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  if (on) {
    ctx.beginPath(); ctx.arc(6, 0, 6, -0.8, 0.8); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, 0, 11, -0.8, 0.8); ctx.stroke();
  } else {
    ctx.strokeStyle = '#d64545'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(7, -6); ctx.lineTo(17, 6); ctx.moveTo(17, -6); ctx.lineTo(7, 6); ctx.stroke();
  }
  ctx.restore();
}
function drawFlame(x, y, s, t, hot) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const w = Math.sin(t * 11) * 2;
  ctx.fillStyle = hot ? '#ff7a3d' : '#ffb347';
  ctx.beginPath(); ctx.moveTo(0, 14); ctx.bezierCurveTo(-15, 4, -6 + w, -8, 0, -22); ctx.bezierCurveTo(6 + w, -8, 15, 4, 0, 14); ctx.fill();
  ctx.fillStyle = '#ffe16b';
  ctx.beginPath(); ctx.moveTo(0, 11); ctx.bezierCurveTo(-7, 4, -3, -2, 0, -11); ctx.bezierCurveTo(3, -2, 7, 4, 0, 11); ctx.fill();
  ctx.restore();
}
function drawFace(x, y, r, mood, lookX) {
  const lx = (lookX || 0) * r * 0.1;
  ctx.save(); ctx.translate(x + lx, y);
  const ex = r * 0.36, ey = -r * 0.12, er = Math.max(2.2, r * 0.1);
  ctx.fillStyle = '#1f2b42';
  if (mood === 'happy' || mood === 'work') {
    ctx.beginPath(); ctx.arc(-ex, ey, er, 0, TAU); ctx.arc(ex, ey, er, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-ex + er * 0.3, ey - er * 0.35, er * 0.36, 0, TAU); ctx.arc(ex + er * 0.3, ey - er * 0.35, er * 0.36, 0, TAU); ctx.fill();
  } else if (mood === 'wow') {
    ctx.beginPath(); ctx.arc(-ex, ey, er * 1.15, 0, TAU); ctx.arc(ex, ey, er * 1.15, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-ex, ey + er * 0.2, er * 0.4, 0, TAU); ctx.arc(ex, ey + er * 0.2, er * 0.4, 0, TAU); ctx.fill();
  } else if (mood === 'sad') {
    ctx.lineWidth = Math.max(2, er * 0.6); ctx.strokeStyle = '#1f2b42';
    ctx.beginPath(); ctx.moveTo(-ex - er, ey - er * 0.4); ctx.lineTo(-ex + er * 0.6, ey + er * 0.35); ctx.moveTo(ex + er, ey - er * 0.4); ctx.lineTo(ex - er * 0.6, ey + er * 0.35); ctx.stroke();
  } else if (mood === 'angry') {
    ctx.fillStyle = '#1f2b42';
    ctx.beginPath(); ctx.arc(-ex, ey, er, 0, TAU); ctx.arc(ex, ey, er, 0, TAU); ctx.fill();
    ctx.lineWidth = Math.max(2, er * 0.55); ctx.strokeStyle = '#7a2323';
    ctx.beginPath(); ctx.moveTo(-ex - er, ey - er * 1.5); ctx.lineTo(-ex + er * 0.8, ey - er * 0.6); ctx.moveTo(ex + er, ey - er * 1.5); ctx.lineTo(ex - er * 0.8, ey - er * 0.6); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,120,140,.45)';
  ctx.beginPath(); ctx.ellipse(-r * 0.62, r * 0.18, r * 0.13, r * 0.08, 0, 0, TAU); ctx.ellipse(r * 0.62, r * 0.18, r * 0.13, r * 0.08, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#1f2b42'; ctx.lineWidth = Math.max(1.8, r * 0.075); ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'wow') { ctx.fillStyle = '#1f2b42'; ctx.beginPath(); ctx.ellipse(0, r * 0.22, r * 0.11, r * 0.14, 0, 0, TAU); ctx.fill(); }
  else if (mood === 'sad') { ctx.arc(0, r * 0.42, r * 0.22, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
  else if (mood === 'angry') { ctx.moveTo(-r * 0.16, r * 0.28); ctx.lineTo(r * 0.16, r * 0.28); ctx.stroke(); }
  else { ctx.arc(0, r * 0.1, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
  ctx.restore();
}
function drawChef(x, y, o) {
  o = o || {};
  const t = o.t || 0, walk = o.walk || 0, mood = o.mood || 'happy';
  const moving = !!o.moving, working = !!o.working;
  const bob = (moving ? Math.sin(walk * 12) * 1.8 : Math.sin(t * 3) * 0.9) + (working ? Math.sin(t * 20) * 1.2 : 0);
  const dir = o.dir || { x: 0, y: 1 };
  ctx.save(); ctx.translate(x, y + bob);
  ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = '#13233c';
  ctx.beginPath(); ctx.ellipse(0, 5, 23, 8, 0, 0, TAU); ctx.fill(); ctx.restore();
  const swing = moving ? Math.sin(walk * 12) * 7 : 0;
  ctx.strokeStyle = '#3a4d6b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-7, -16); ctx.lineTo(-7 - swing * 0.5, 2); ctx.moveTo(7, -16); ctx.lineTo(7 + swing * 0.5, 2); ctx.stroke();
  ctx.fillStyle = '#ffd05e';
  ctx.beginPath(); ctx.ellipse(-7 - swing * 0.5, 3, 7, 4.5, 0, 0, TAU); ctx.ellipse(7 + swing * 0.5, 3, 7, 4.5, 0, 0, TAU); ctx.fill();
  const bg = ctx.createLinearGradient(-18, -48, 18, -12);
  bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#dfeaf7');
  fillRR(-17, -46, 34, 34, 12, bg, INK, 2.6);
  ctx.fillStyle = '#6ab7ff'; ctx.beginPath(); ctx.moveTo(-13, -42); ctx.lineTo(13, -42); ctx.lineTo(10, -16); ctx.lineTo(-10, -16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; fillRR(-6, -31, 12, 11, 3, '#ffffff');
  const armSwing = working ? Math.sin(t * 18) * 12 : (moving ? -swing : 0);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-15, -38); ctx.lineTo(-24, -26 + armSwing); ctx.moveTo(15, -38); ctx.lineTo(24, -26 - armSwing); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-15, -38); ctx.lineTo(-24, -26 + armSwing); ctx.moveTo(15, -38); ctx.lineTo(24, -26 - armSwing); ctx.stroke();
  ctx.fillStyle = '#ffd9b8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(-24, -25 + armSwing, 5, 0, TAU); ctx.arc(24, -25 - armSwing, 5, 0, TAU); ctx.fill(); ctx.stroke();
  // head
  ctx.fillStyle = '#ffd9b8'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, -60, 18, 0, TAU); ctx.fill(); ctx.stroke();
  // chef hat
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-10, -80, 8, 0, TAU); ctx.arc(0, -86, 10, 0, TAU); ctx.arc(11, -80, 8, 0, TAU);
  ctx.fill(); ctx.stroke();
  fillRR(-17, -80, 34, 10, 4, '#ffffff', INK, 2);
  // eyes / face
  drawFace(0, -60, 17, mood, dir.x);
  ctx.restore();
}
function drawWafer(x, y, r, opt) {
  opt = opt || {};
  ctx.save(); ctx.translate(x, y);
  ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#10233d';
  ctx.beginPath(); ctx.ellipse(2, r * 0.1, r * 0.98, r * 0.9, 0, 0, TAU); ctx.fill(); ctx.restore();
  ctx.save();
  if (opt.rot) ctx.rotate(opt.rot);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip();
  const g = ctx.createRadialGradient(-r * 0.34, -r * 0.38, r * 0.08, 0, 0, r * 1.15);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#eef4fa'); g.addColorStop(0.7, '#c3d0df'); g.addColorStop(1, '#8fa2b8');
  ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
  if (opt.dies !== false) {
    const n = opt.grid || 11, span = r * 1.62, step = span / n;
    ctx.save(); ctx.translate(-span / 2, -span / 2);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const hue = (i * 31 + j * 47 + (opt.hue0 || 0)) % 360;
        ctx.globalAlpha = opt.dieAlpha == null ? 0.5 : opt.dieAlpha;
        ctx.fillStyle = opt.tint === 'bad' ? 'hsl(8,55%,58%)' : opt.tint === 'good' ? 'hsl(132,50%,56%)' : 'hsl(' + hue + ',62%,61%)';
        const cx = i * step + step / 2, cy = j * step + step / 2;
        if (Math.hypot(cx - span / 2, cy - span / 2) < r * 0.92) {
          ctx.fillRect(cx - step * 0.3, cy - step * 0.3, step * 0.6, step * 0.6);
          ctx.strokeStyle = 'rgba(70,100,140,.36)'; ctx.lineWidth = 1; ctx.strokeRect(cx - step * 0.3, cy - step * 0.3, step * 0.6, step * 0.6);
        }
      }
    }
    ctx.restore();
  }
  const hg = ctx.createLinearGradient(-r, -r, r, r);
  hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(0.42, 'rgba(255,255,255,0)');
  hg.addColorStop(0.5, 'rgba(255,255,255,.62)'); hg.addColorStop(0.58, 'rgba(255,255,255,0)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hg; ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.lineWidth = Math.max(2, r * 0.035); ctx.strokeStyle = '#65788f'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.94, Math.PI * 1.05, Math.PI * 1.7); ctx.lineWidth = Math.max(2, r * 0.024); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
  // notch
  ctx.beginPath(); ctx.moveTo(-r * 0.1, r * 0.99); ctx.lineTo(0, r * 0.86); ctx.lineTo(r * 0.1, r * 0.99); ctx.closePath();
  ctx.fillStyle = opt.bg || '#d6f0ff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#65788f'; ctx.stroke();
  if (opt.face) drawFace(0, 0, r * 0.52, opt.face, opt.look);
  ctx.restore();
}

/* ---------------- UI buttons / input ---------------- */
let scene = 'TITLE';
let sceneT = 0;
const pointer = { x: W / 2, y: H / 2, down: false, id: null };
let BTNS = [];
let keys = {};
let curIdx = 0;
let selectedIdx = 0;
let briefOpen = false;
let play = null;
let result = null;
let finalData = null;
let combo = 0, maxCombo = 0;

const BTN_STYLE = {
  yellow: ['#ffe584', '#ffc02e', INK],
  blue: ['#8fdcff', '#35a6e8', '#ffffff'],
  green: ['#a3f2b9', '#3fc96c', '#ffffff'],
  white: ['#ffffff', '#e4f0fb', INK],
  gray: ['#e2e9f2', '#b2c0d0', INK],
  red: ['#ffaaaa', '#e85252', '#ffffff']
};

function button(id, x, y, w, h, label, fn, opt) {
  opt = opt || {};
  const hover = pointer.x >= x && pointer.x <= x + w && pointer.y >= y && pointer.y <= y + h;
  const b = { id, x, y, w, h, fn, disabled: !!opt.disabled };
  BTNS.push(b);
  const cs = BTN_STYLE[opt.color || 'yellow'] || BTN_STYLE.yellow;
  ctx.save();
  if (b.disabled) ctx.globalAlpha = 0.5;
  const lift = hover && !b.disabled ? -2 : 0;
  fillRR(x, y + 5, w, h, opt.radius == null ? 14 : opt.radius, 'rgba(30,48,76,.22)');
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, cs[0]); g.addColorStop(1, cs[1]);
  fillRR(x, y + lift, w, h, opt.radius == null ? 14 : opt.radius, g, INK, 3);
  if (hover && !b.disabled) {
    fillRR(x + 7, y + lift + 6, w - 14, h * 0.32, 8, 'rgba(255,255,255,.3)');
  }
  if (label) {
    text(label, x + w / 2, y + lift + h / 2 + 1, opt.size || 20, cs[2], 'center', '900', cs[2] === '#ffffff' ? 'rgba(28,48,72,.6)' : null, 4);
  }
  ctx.restore();
  return b;
}
function muteButton(x, y) {
  const b = button('mute', x, y, 46, 40, '', () => toggleMute(), { color: 'white', radius: 13 });
  drawSpeaker(x + 23, y + 20, !Sfx.muted);
  return b;
}
function hitButtons(x, y) {
  for (let i = BTNS.length - 1; i >= 0; i--) {
    const b = BTNS[i];
    if (b.disabled) continue;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      if (b.fn) b.fn();
      return true;
    }
  }
  return false;
}
function goScene(s) {
  scene = s;
  sceneT = 0;
  BTNS.length = 0;
  pointer.down = false;
  FX.rings.length = 0;
}
function startBriefing(i) {
  if (i < 0 || i > 11) return;
  selectedIdx = i; curIdx = i; briefOpen = false;
  goScene('BRIEFING');
}
function backToMap() { result = null; finalData = null; goScene('MAP'); }

const noStart = '，。！？、；：）」』》〉%…,.!?;:)]}';

function drawBackdrop(opt) {
  opt = opt || {};
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, opt.top || '#f2fcff');
  g.addColorStop(1, opt.bottom || '#cbe9fb');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const t = sceneT;
  ctx.save(); ctx.globalAlpha = 0.11; ctx.strokeStyle = '#4f88b6'; ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  ctx.save(); ctx.globalAlpha = 0.35;
  for (let i = 0; i < 7; i++) {
    const x = (i * 173 + t * (6 + i)) % (W + 120) - 60;
    const y = 80 + ((i * 83 + Math.sin(t * 0.6 + i) * 14) % 400);
    ctx.fillStyle = i % 2 ? '#ffffff' : '#bfe9ff';
    ctx.beginPath(); ctx.arc(x, y, 8 + (i % 3) * 6, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function drawMiniIcon(kind, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  if (kind === 'flame') drawFlame(0, 0, s / 18, sceneT * 2, true);
  else if (kind === 'chip') {
    fillRR(-s, -s, s * 2, s * 2, 3, '#3a4d6b', INK, 1.5);
    ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 1.6;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.6, i * s * 0.4); ctx.lineTo(s * 0.6, i * s * 0.4); ctx.stroke(); }
  } else if (kind === 'drop') {
    ctx.fillStyle = '#6cc6ff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.bezierCurveTo(s, 0, s * 0.8, s, 0, s); ctx.bezierCurveTo(-s * 0.8, s, -s, 0, 0, -s); ctx.fill(); ctx.stroke();
  } else if (kind === 'gear') {
    ctx.fillStyle = '#8fd0a0'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU, r = i % 2 ? s * 0.68 : s;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.28, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
  } else if (kind === 'bolt') {
    ctx.fillStyle = '#ffe16b'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-s * 0.2, -s); ctx.lineTo(s * 0.7, -s * 0.1); ctx.lineTo(s * 0.15, -s * 0.1); ctx.lineTo(s * 0.35, s); ctx.lineTo(-s * 0.7, s * 0.05); ctx.lineTo(-s * 0.1, s * 0.05); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (kind === 'box') {
    fillRR(-s, -s * 0.7, s * 2, s * 1.4, 3, '#d9a966', INK, 1.4);
    ctx.strokeStyle = '#8a6235'; ctx.beginPath(); ctx.moveTo(0, -s * 0.7); ctx.lineTo(0, s * 0.7); ctx.stroke();
  } else if (kind === 'wafer') {
    ctx.fillStyle = '#dfeaf5'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#9db2c8'; ctx.beginPath(); ctx.arc(0, 0, s * 0.55, 0, TAU); ctx.stroke();
  } else if (kind === 'star') {
    drawStar(0, 0, s, '#ffe16b', INK);
  } else {
    ctx.fillStyle = '#ff9f68'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

/* ---------------- TITLE ---------------- */
function drawTitle() {
  const t = sceneT;
  drawBackdrop({ top: '#f4fdff', bottom: '#bfe6ff' });
  ctx.save();
  ctx.globalAlpha = 0.9;
  for (let i = 0; i < 10; i++) {
    const a = t * 0.25 + i * TAU / 10;
    const x = 480 + Math.cos(a) * 250, y = 258 + Math.sin(a) * 128;
    const kinds = ['flame', 'chip', 'drop', 'gear', 'wafer', 'bolt', 'star', 'box', 'chip', 'drop'];
    drawMiniIcon(kinds[i], x, y, 13, Math.sin(t + i) * 0.15);
  }
  ctx.restore();
  text('晶圓製造大作戰！', 480, 68, 47, '#ffffff', 'center', '900', INK, 11);
  text('The Wafer Manufacturing Process', 480, 108, 18, '#2b5d8a', 'center', '700');
  const wy = 246 + Math.sin(t * 2.1) * 7;
  ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(480, wy, 104 + Math.sin(t * 2.1) * 3, 0, TAU); ctx.fill(); ctx.restore();
  drawWafer(480, wy, 82, { rot: t * 0.38, face: 'happy', look: Math.sin(t * 1.3), bg: '#d9f1ff', grid: 9 });
  for (let i = 0; i < 4; i++) {
    const a = t * 1.2 + i * TAU / 4;
    drawStar(480 + Math.cos(a) * 108, wy + Math.sin(a) * 108, 7 + Math.sin(t * 3 + i) * 2, '#fff2a3', '#c58a00');
  }
  const hasProgress = store.scores.some((v) => v !== null);
  button('start', 330, 356, 300, 60, hasProgress ? '繼續遊戲 ▶' : '開始遊戲 ▶', () => { Sfx.click(); goScene('MAP'); }, { color: 'yellow', size: 25, radius: 18 });
  const doneCount = store.scores.filter((v) => v !== null).length;
  text('歷史最佳綜合良率：' + (store.best > 0 ? store.best.toFixed(1) + '%' : '—'), 480, 448, 18, '#214a6b', 'center', '800');
  text('已完成的關卡：' + doneCount + ' / 12', 480, 474, 15, '#3b6b8c', 'center', '700');
  text('WASD / 方向鍵移動　·　E / Space 互動　·　M 靜音', 480, 510, 15, '#355d7a', 'center', '700');
  muteButton(902, 10);
}

/* ---------------- MAP ---------------- */
const MAP_BANDS = [
  { stage: 0, x: 38, y: 78, w: 884, h: 122, nodes: [[242, 139], [408, 139], [574, 139], [740, 139]] },
  { stage: 1, x: 38, y: 206, w: 884, h: 142, nodes: [[218, 277], [340, 277], [462, 277], [584, 277], [706, 277], [828, 277]] },
  { stage: 2, x: 38, y: 354, w: 884, h: 118, nodes: [[438, 414], [650, 414]] }
];
const MAP_POS = (() => {
  const out = [];
  MAP_BANDS.forEach((b) => b.nodes.forEach((p, j) => out.push({ x: p[0], y: p[1], stage: b.stage, local: j })));
  return out;
})();
function mapNodeUnlocked(i) { return i < unlockedCount(); }

function drawMap() {
  const t = sceneT;
  drawBackdrop({ top: '#effbff', bottom: '#c6e9fb' });
  button('home', 14, 12, 104, 34, '← 標題', () => { Sfx.click(); goScene('TITLE'); }, { color: 'white', size: 16, radius: 11 });
  text('製程地圖', 480, 38, 30, '#ffffff', 'center', '900', INK, 8);
  text('歷史最佳 ' + (store.best > 0 ? store.best.toFixed(1) + '%' : '—'), 738, 40, 15, '#2d6288', 'left', '800');
  muteButton(902, 10);

  // bands
  MAP_BANDS.forEach((b) => {
    const st = STAGES[b.stage];
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    g.addColorStop(0, st.bg); g.addColorStop(1, st.soft);
    fillRR(b.x, b.y, b.w, b.h, 18, g, st.edge, 3);
    fillRR(b.x + 10, b.y + 10, 150, b.h - 20, 13, 'rgba(255,255,255,.6)');
    const names = st.name.split('・');
    text(names[0], b.x + 86, b.y + b.h / 2 - 12, 17, st.deep, 'center', '900');
    text(names[1] || '', b.x + 86, b.y + b.h / 2 + 12, 17, st.deep, 'center', '900');
    text(['STEP 01–04', 'STEP 05–10', 'STEP 11–12'][b.stage], b.x + 86, b.y + b.h - 18, 11, st.deep, 'center', '700');
  });

  // connectors
  ctx.save(); ctx.setLineDash([8, 7]); ctx.lineWidth = 3;
  for (let i = 0; i < MAP_POS.length - 1; i++) {
    const a = MAP_POS[i], b = MAP_POS[i + 1];
    ctx.strokeStyle = STAGES[b.stage].edge + '99';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.restore();

  const nextIdx = allDone() ? -1 : nextUnfinished();
  const now = Date.now() / 1000;
  MAP_POS.forEach((p, i) => {
    const st = STAGES[p.stage];
    const unlocked = mapNodeUnlocked(i);
    const done = store.scores[i] !== null;
    const isNext = i === nextIdx;
    const pulse = isNext ? 1 + Math.sin(t * 5) * 0.06 : 1;
    const r = 25 * pulse;
    if (isNext) {
      ctx.save(); ctx.globalAlpha = 0.35 + Math.sin(t * 5) * 0.18;
      ctx.fillStyle = st.edge; ctx.beginPath(); ctx.arc(p.x, p.y, 38 + Math.sin(t * 5) * 3, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 24, 25, 8, 0, 0, TAU); ctx.fill(); ctx.restore();
    const g = ctx.createLinearGradient(p.x, p.y - r, p.x, p.y + r);
    g.addColorStop(0, unlocked ? '#ffffff' : '#eef1f5'); g.addColorStop(1, unlocked ? '#e4f3ff' : '#c9d2dd');
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3.2; ctx.strokeStyle = unlocked ? st.edge : '#8f9bab'; ctx.stroke();
    if (unlocked) {
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '23px ' + FONT; ctx.fillText(LEVELS[i].icon, p.x, p.y + 1); ctx.restore();
    } else {
      drawLock(p.x, p.y - 2, 23, true);
    }
    if (done) {
      const ns = starsOf(store.scores[i]);
      for (let k = 0; k < 3; k++) {
        drawStar(p.x - 17 + k * 17, p.y - 37, 6.5, k < ns ? '#ffd83d' : 'rgba(255,255,255,.6)', k < ns ? '#b78200' : '#aeb9c6');
      }
      text(fmtScore(store.scores[i]) + '分', p.x, p.y + 37, 12, st.deep, 'center', '900');
    } else {
      text('STEP ' + pad2(i + 1), p.x, p.y + 37, 11, unlocked ? st.deep : '#7e8b9c', 'center', '800');
    }
  });

  if (allDone()) {
    button('final', 330, 486, 300, 44, '🏆 最終成績', () => { Sfx.click(); openFinal(); }, { color: 'green', size: 20, radius: 13 });
  } else {
    const n = nextUnfinished();
    button('next', 330, 486, 300, 44, '▶ 第 ' + (n + 1) + ' 步', () => { Sfx.click(); startBriefing(n); }, { color: 'yellow', size: 20, radius: 13 });
  }
  text('點擊已解鎖的關卡即可重玩', 760, 508, 13, '#35617f', 'center', '700');
}

function mapHit(x, y) {
  for (let i = 0; i < MAP_POS.length; i++) {
    const p = MAP_POS[i];
    if (dist(x, y, p.x, p.y) <= 32) {
      if (mapNodeUnlocked(i)) { Sfx.click(); startBriefing(i); }
      else { Sfx.bad(); FX.shakeIt(3); }
      return true;
    }
  }
  return false;
}

/* ---------------- BRIEFING ---------------- */
function drawBriefing() {
  const lv = LEVELS[selectedIdx];
  const st = STAGES[lv.stage - 1];
  drawBackdrop({ top: '#f7fdff', bottom: st.bg });
  button('home', 14, 12, 104, 34, '← 地圖', () => { Sfx.click(); backToMap(); }, { color: 'white', size: 16, radius: 11 });
  muteButton(902, 10);

  card(38, 54, 884, 420, '#ffffff', INK, 20);
  fillRR(38, 54, 884, 76, 20, st.edge, INK, 3);
  fillRR(38, 100, 884, 30, 0, st.edge);
  text('STEP ' + pad2(selectedIdx + 1), 68, 92, 16, '#ffffff', 'left', '900', st.deep, 4);
  text(lv.name, 176, 92, 29, '#ffffff', 'left', '900', st.deep, 6);
  text(lv.real + ' · ' + lv.en, 900, 92, 13, '#ffffff', 'right', '700', st.deep, 3);

  fillRR(62, 148, 244, 240, 16, st.soft, st.edge, 2);
  drawMiniIcon(lv.mini, 184, 226, 42, Math.sin(sceneT * 1.5) * 0.08);
  text(st.name.split('・')[0], 184, 296, 15, st.deep, 'center', '900');
  text('歷史最佳', 184, 334, 12, '#6b7c8f', 'center', '700');
  text(store.scores[selectedIdx] !== null ? fmtScore(store.scores[selectedIdx]) + ' 分' : '尚未挑戰', 184, 356, 20, st.deep, 'center', '900');

  text('任務目標', 330, 167, 17, st.deep, 'left', '900');
  fillRR(322, 157, 4, 22, 2, st.edge);
  wrapText(lv.goal, 332, 192, 560, 17, 26, INK, '600');

  text('怎麼玩', 330, 264, 17, st.deep, 'left', '900');
  fillRR(322, 254, 4, 22, 2, st.edge);
  wrapText(lv.how, 332, 289, 560, 15, 23, '#41556d', '600');

  button('know', 330, 374, 260, 36, briefOpen ? '📘 收起製程小知識' : '📘 展開製程小知識', () => { Sfx.click(); briefOpen = !briefOpen; }, { color: 'white', size: 15, radius: 11 });
  if (briefOpen) {
    fillRR(610, 330, 286, 128, 14, st.soft, st.edge, 2);
    wrapText(lv.knowledge, 626, 344, 254, 13, 20, '#35506b', '600');
  } else {
    text('真實製程知識藏在這裡，不影響操作。', 618, 392, 12, '#71849a', 'left', '600');
  }

  button('toMap', 278, 486, 168, 40, '◀ 地圖', () => { Sfx.click(); backToMap(); }, { color: 'white', size: 17, radius: 12 });
  button('go', 494, 482, 226, 46, '開始！ ▶', () => { Sfx.click(); startLevel(selectedIdx); }, { color: 'yellow', size: 22, radius: 14 });
  text('按 Enter 也可以開始', 790, 506, 11, '#4e6d86', 'center', '600');
}

/* ---------------- RESULT ---------------- */
function updateResult(dt) {
  if (!result) return;
  result.t += dt;
  const target = result.score;
  result.shown = target * Math.min(1, result.t / 1.15);
  if (result.stars > 0) {
    for (let i = 0; i < result.stars; i++) {
      const at = 0.62 + i * 0.22;
      if (result.t >= at && result.sfxStar < i) {
        result.sfxStar = i; Sfx.star(i); FX.stars(480 - 80 + i * 80, 272, '#ffd93d');
      }
    }
  }
  if (!result.confetti && result.stars === 3 && result.t > 1.1) {
    result.confetti = true;
    for (let i = 0; i < 4; i++) FX.burst(rand(280, 680), rand(120, 300), ['#ffd93d', '#7fe0a0', '#7fd4ff', '#ff9db0'], 18, 220, 'star');
  }
}
function drawResult() {
  if (!result) { backToMap(); return; }
  const lv = LEVELS[result.idx];
  const st = STAGES[lv.stage - 1];
  drawBackdrop({ top: '#f8feff', bottom: st.bg });
  FX.drawWorld();
  card(226, 38, 508, 432, '#ffffff', INK, 22);
  fillRR(226, 38, 508, 74, 22, st.edge, INK, 3);
  fillRR(226, 88, 508, 24, 0, st.edge);
  text('完成！', 250, 74, 15, '#ffffff', 'left', '800', st.deep, 3);
  text('STEP ' + pad2(result.idx + 1) + ' · ' + lv.name, 480, 74, 22, '#ffffff', 'center', '900', st.deep, 5);
  muteButton(902, 10);

  text('本關分數', 480, 132, 14, '#64778c', 'center', '800');
  text(String(Math.round(result.shown)), 480, 188, 66, st.deep, 'center', '900');
  const sc = clamp(result.shown / 100, 0, 1);
  fillRR(310, 228, 340, 10, 5, '#e4ebf3');
  fillRR(310, 228, 340 * sc, 10, 5, st.edge);

  const visStars = result.t > 0.55 ? Math.min(result.stars, Math.floor((result.t - 0.55) / 0.22) + 1) : 0;
  for (let i = 0; i < 3; i++) {
    const on = i < result.stars && i < visStars;
    const sc2 = on ? 1 + Math.sin(Math.min(1, (result.t - (0.55 + i * 0.22)) / 0.22) * Math.PI) * 0.18 : 1;
    drawStar(480 + (i - 1) * 82, 282, 31 * sc2, on ? '#ffd83d' : '#e7edf3', on ? '#b78200' : '#b6c3d1');
  }
  text(result.t > 1.15 ? result.verdict : '計分中……', 480, 337, 19, result.t > 1.15 ? INK : '#8497aa', 'center', '900');
  const best = store.scores[result.idx];
  text('歷史最佳：' + (best == null ? '—' : fmtScore(best) + ' 分'), 480, 372, 15, '#4e6a84', 'center', '800');
  if (result.bonus > 0) text('Combo 加分 +' + result.bonus, 480, 396, 13, '#8a6400', 'center', '800');
  if (result.newRecord && result.t > 1.2) {
    ctx.save(); ctx.translate(606, 372); ctx.rotate(-0.1);
    fillRR(-48, -16, 96, 32, 10, '#ffd84a', INK, 2.5);
    text('NEW RECORD', 0, 1, 13, INK, 'center', '900');
    ctx.restore();
  }

  button('retry', 140, 486, 178, 44, '↻ 重試', () => { Sfx.click(); startLevel(result.idx); }, { color: 'white', size: 18, radius: 13 });
  button('map', 348, 486, 156, 44, '地圖', () => { Sfx.click(); backToMap(); }, { color: 'white', size: 18, radius: 13 });
  button('next', 534, 482, 226, 48, '下一步 ▶', () => { Sfx.click(); resultNext(); }, { color: 'yellow', size: 20, radius: 14 });
  text('Enter 前往下一步', 720, 474, 10, '#4e6d86', 'center', '600');
}
function resultNext() {
  if (!result) { backToMap(); return; }
  if (result.idx >= 11) {
    if (allDone()) openFinal(); else backToMap();
  } else startLevel(result.idx + 1);
}

/* ---------------- FINAL ---------------- */
function openFinal() {
  if (!allDone()) { backToMap(); return; }
  const avg = composite();
  let newBest = false;
  if (avg > store.best + 0.0001) { store.best = avg; newBest = true; saveStore(); }
  finalData = { avg, newBest, best: store.best, confirm: false, t: 0 };
  goScene('FINAL');
  Sfx.finalTune();
}
function drawFinalWafer(cx, cy, r, ratio) {
  drawWafer(cx, cy, r, { dies: false, bg: '#eafaf0', rot: 0 });
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r * 0.93, 0, TAU); ctx.clip();
  const n = 13, span = r * 1.72, step = span / n;
  let inside = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const px = cx - span / 2 + i * step, py = cy - span / 2 + j * step;
      if (Math.hypot(px + step / 2 - cx, py + step / 2 - cy) <= r * 0.94) inside++;
    }
  }
  const good = Math.round(inside * clamp(ratio, 0, 1));
  let count = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const px = cx - span / 2 + i * step, py = cy - span / 2 + j * step;
      if (Math.hypot(px + step / 2 - cx, py + step / 2 - cy) > r * 0.94) continue;
      const isGood = count < good; count++;
      ctx.fillStyle = isGood ? '#54c96f' : '#e46a63';
      ctx.globalAlpha = 0.87;
      fillRR(px + 1, py + 1, step - 2, step - 2, 2, ctx.fillStyle);
      ctx.globalAlpha = 0.35; ctx.strokeStyle = '#2b3a55'; ctx.lineWidth = 1;
      ctx.strokeRect(px + 1, py + 1, step - 2, step - 2);
    }
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.lineWidth = 4; ctx.strokeStyle = '#65788f'; ctx.stroke();
  drawFace(cx, cy, r * 0.32, ratio >= 0.6 ? 'happy' : 'sad');
}
function drawFinal() {
  drawBackdrop({ top: '#f5fff7', bottom: '#bfe9c9' });
  text('🏆 最終成績', 480, 40, 30, '#ffffff', 'center', '900', '#17692c', 8);
  button('home', 14, 12, 104, 34, '← 地圖', () => { Sfx.click(); backToMap(); }, { color: 'white', size: 16, radius: 11 });
  muteButton(902, 10);
  if (!finalData || !allDone()) {
    card(280, 170, 400, 180, '#fff', INK, 18);
    text('尚未完成全部 12 關', 480, 230, 24, INK, 'center', '900');
    text('先回到地圖，把剩下的關卡完成吧！', 480, 272, 16, '#546b82', 'center', '700');
    button('map', 390, 300, 180, 42, '◀ 回地圖', () => { Sfx.click(); backToMap(); }, { color: 'yellow', size: 17 });
    return;
  }
  const avg = finalData.avg;
  const grade = gradeOf(avg);
  const values = store.scores;
  const totalStars = values.reduce((a, b) => a + starsOf(b), 0);

  card(38, 74, 408, 392, '#ffffff', INK, 20);
  card(460, 74, 462, 392, '#ffffff', INK, 20);
  text('綜合良率', 72, 108, 15, '#5c738a', 'left', '800');
  text(avg.toFixed(1) + '%', 72, 156, 46, '#17692c', 'left', '900');
  const gradeColors = { S: '#ffcf3d', A: '#63d98a', B: '#5eb8f0', C: '#f0a95e', D: '#e46a63' };
  fillRR(364, 96, 56, 56, 15, gradeColors[grade], INK, 3);
  text(grade, 392, 124, 32, '#ffffff', 'center', '900', 'rgba(43,58,85,.55)', 3);
  drawFinalWafer(240, 302, 106, avg / 100);
  text('★ ' + totalStars + ' / 36 顆星', 240, 432, 17, '#3f5d48', 'center', '900');
  text('晶粒綠色＝良品　紅色＝不良品', 240, 454, 11, '#70857a', 'center', '600');

  text('12 關卡成績', 492, 104, 16, '#41586f', 'left', '900');
  const stageAvgs = [0, 1, 2].map((si) => {
    const vv = values.filter((v, i) => LEVELS[i].stage === si + 1);
    return vv.length ? vv.reduce((a, b) => a + b, 0) / vv.length : 0;
  });
  ['階段一', '階段二', '階段三'].forEach((nm, i) => {
    const px = 492 + i * 134;
    fillRR(px, 120, 126, 25, 8, STAGES[i].bg, STAGES[i].edge, 1.5);
    text(nm + ' 平均 ' + stageAvgs[i].toFixed(1), px + 63, 133, 10, STAGES[i].deep, 'center', '800');
  });
  const baseY = 390, maxH = 222;
  for (let i = 0; i < 12; i++) {
    const x = 508 + i * 33;
    const v = clamp(values[i] || 0, 0, 100);
    const h = maxH * v / 100;
    const st = STAGES[LEVELS[i].stage - 1];
    fillRR(x, baseY - maxH, 23, maxH, 5, 'rgba(43,58,85,.08)');
    fillRR(x, baseY - h, 23, Math.max(3, h), 5, st.edge);
    text(String(Math.round(v)), x + 11.5, baseY - h - 12, 11, st.deep, 'center', '900');
    text(String(i + 1), x + 11.5, baseY + 16, 10, '#5f7488', 'center', '800');
    const sn = starsOf(v);
    text('★'.repeat(sn) || '·', x + 11.5, baseY + 29, 8, sn > 0 ? '#c58a00' : '#aab8c6', 'center', '900');
  }
  ctx.strokeStyle = '#9aabbd'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(498, baseY + 0.5); ctx.lineTo(906, baseY + 0.5); ctx.stroke();
  wrapText(verdictOf(avg), 492, 430, 400, 14, 18, '#2b3a55', '700');
  text('歷史最佳綜合良率：' + finalData.best.toFixed(1) + '%' + (finalData.newBest ? '　新紀錄！' : ''), 492, 456, 11, '#4f6a53', 'left', '800');

  button('map', 236, 490, 170, 40, '◀ 地圖', () => { Sfx.click(); backToMap(); }, { color: 'white', size: 17, radius: 12 });
  const label = finalData.confirm ? '⚠ 再按一次清除本輪' : '↻ 重新開始一輪';
  button('restart', 434, 484, 300, 48, label, () => {
    if (!finalData.confirm) { finalData.confirm = true; Sfx.warn(); return; }
    Sfx.click();
    store.scores = new Array(12).fill(null);
    saveStore();
    result = null; finalData = null;
    goScene('MAP');
  }, { color: finalData.confirm ? 'red' : 'green', size: 18, radius: 14 });
}

/* ---------------- KITCHEN / PLAY HUD ---------------- */
function ellipsis(s, maxW, size, weight) {
  ctx.save(); ctx.font = (weight || '700') + ' ' + size + 'px ' + FONT;
  if (ctx.measureText(s).width <= maxW) { ctx.restore(); return s; }
  let out = s;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxW) out = out.slice(0, -1);
  ctx.restore(); return out + '…';
}

function drawGameHUD() {
  const lv = LEVELS[curIdx];
  const st = STAGES[lv.stage - 1];
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,.93)'; ctx.fillRect(0, 0, W, 72);
  ctx.fillStyle = st.accent; ctx.fillRect(0, 0, 9, 72);
  ctx.fillStyle = 'rgba(43,58,85,.16)'; ctx.fillRect(0, 71, W, 2);
  text('STEP ' + pad2(curIdx + 1) + ' · ' + lv.name, 20, 22, 20, INK, 'left', '900');
  text(ellipsis(lv.goal, 508, 12, '700'), 20, 49, 12, '#516980', 'left', '700');
  let hud = play.phase === 'working' ? '設備啟動中…' : '前往工作站';
  if (play.phase !== 'working' && play.level && play.level.hud) hud = String(play.level.hud);
  text(ellipsis(hud, 138, 12, '900'), 520, 49, 12, st.deep, 'left', '900');
  if (combo >= 2) {
    const on = Math.sin(sceneT * 8) * 2;
    fillRR(532, 9 + on, Math.max(78, 46 + String(combo).length * 9), 23, 8, 'rgba(255,206,64,.95)', '#b78200', 2);
    text('COMBO ×' + combo, 532 + Math.max(78, 46 + String(combo).length * 9) / 2, 21 + on, 12, INK, 'center', '900');
  }
  const time = play.level ? play.level.time : null;
  if (time !== null && time !== undefined) {
    const tmax = play.level.timeMax || 1;
    const urgent = time <= 5;
    text('剩餘時間', 664, 20, 11, '#5b7186', 'left', '800');
    text(Math.ceil(Math.max(0, time)) + 's', 880, 31, 25, urgent ? '#d64545' : INK, 'right', '900');
    fillRR(664, 53, 216, 9, 4, '#dfe7f0');
    fillRR(664, 53, 216 * clamp(time / tmax, 0, 1), 9, 4, urgent ? '#e85252' : st.accent);
    if (urgent) text('急！', 902, 55, 11, '#d64545', 'center', '900');
  } else {
    text('任務進行中', 880, 40, 14, st.deep, 'right', '800');
  }
  muteButton(902, 13);
  ctx.restore();
}

function drawCounter(x, y, w, h, icon, label) {
  ctx.save(); ctx.globalAlpha = 0.72;
  fillRR(x, y, w, h, 14, 'rgba(255,255,255,.75)', '#8ea6bd', 2);
  drawMiniIcon(icon, x + w / 2, y + h / 2 - 7, 16, 0);
  text(label, x + w / 2, y + h - 15, 10, '#526b80', 'center', '800');
  ctx.restore();
}

function drawKitchen() {
  const lv = LEVELS[curIdx];
  const st = STAGES[lv.stage - 1];
  const g = ctx.createLinearGradient(0, 72, 0, H);
  g.addColorStop(0, st.soft); g.addColorStop(1, st.bg);
  ctx.fillStyle = g; ctx.fillRect(0, 72, W, H - 72);
  ctx.save(); ctx.globalAlpha = 0.18; ctx.strokeStyle = st.edge; ctx.lineWidth = 1;
  for (let x = 30; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 72); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 92; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  // walls / decorations
  fillRR(0, 72, W, 12, 0, st.edge);
  drawCounter(58, 110, 148, 84, 'flame', '熔爐');
  drawCounter(754, 110, 148, 84, 'gear', '拋光機');
  drawCounter(58, 382, 148, 84, 'drop', '塗佈機');
  drawCounter(754, 382, 148, 84, 'chip', '測試台');
  drawCounter(300, 100, 110, 54, 'wafer', '清洗槽');
  drawCounter(550, 100, 110, 54, 'bolt', '曝光機');

  const sx = play.station.x, sy = play.station.y;
  const near = dist(play.chef.x, play.chef.y, 480, 330) < 82;
  // floor ring
  ctx.save(); ctx.globalAlpha = 0.28 + Math.sin(sceneT * 3) * 0.08;
  ctx.strokeStyle = st.edge; ctx.lineWidth = 4; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.ellipse(480, 346, 112, 40, 0, 0, TAU); ctx.stroke(); ctx.restore();
  // station
  ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(sx, sy + 82, 102, 20, 0, 0, TAU); ctx.fill(); ctx.restore();
  const sg = ctx.createLinearGradient(0, sy - 68, 0, sy + 68);
  sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, st.soft);
  fillRR(sx - 100, sy - 68, 200, 142, 24, sg, INK, 4);
  fillRR(sx - 84, sy - 52, 168, 76, 16, st.bg, st.edge, 3);
  drawMiniIcon(lv.mini, sx, sy - 14, 27, Math.sin(sceneT * 2) * 0.06);
  text(lv.name, sx, sy + 46, 17, INK, 'center', '900');
  text(lv.real, sx, sy + 64, 10, st.deep, 'center', '700');
  // legs
  fillRR(sx - 78, sy + 72, 24, 20, 5, '#c7d5e4', INK, 2);
  fillRR(sx + 54, sy + 72, 24, 20, 5, '#c7d5e4', INK, 2);

  const bob = Math.sin(sceneT * 4) * 7;
  ctx.save(); ctx.globalAlpha = 0.9;
  text('▼', sx, sy - 86 + bob, 26, st.edge, 'center', '900', '#ffffff', 5);
  ctx.restore();

  drawChef(play.chef.x, play.chef.y, {
    t: sceneT, walk: play.chef.walk, moving: play.chef.moving,
    dir: play.chef.dir, mood: play.chef.mood, working: play.chef.working
  });

  if (near) {
    const bw = 250;
    fillRR(480 - bw / 2, 438, bw, 38, 14, 'rgba(255,255,255,.95)', INK, 2.5);
    text('按 E / Space 或點擊工作站開始', 480, 457, 14, INK, 'center', '900');
  } else {
    fillRR(270, 492, 420, 32, 12, 'rgba(255,255,255,.7)');
    text('用 WASD / 方向鍵走到發光的工作站，或直接點擊它', 480, 508, 12, '#415d75', 'center', '700');
  }
}

function drawPrep() {
  ctx.save();
  ctx.fillStyle = 'rgba(15,32,54,.45)'; ctx.fillRect(0, 0, W, H);
  const n = Math.ceil((play.prepT - 0.55) / 0.6);
  const label = n >= 3 ? '3' : n === 2 ? '2' : n === 1 ? '1' : '開始！';
  text('準備……', 480, 208, 30, '#ffffff', 'center', '900', INK, 7);
  const s = 1 + Math.sin(sceneT * 7) * 0.05;
  ctx.save(); ctx.translate(480, 292); ctx.scale(s, s);
  text(label, 0, 0, 84, '#ffe16b', 'center', '900', INK, 12);
  ctx.restore();
  text(LEVELS[curIdx].how, 480, 382, 15, '#ffffff', 'center', '700', INK, 4);
  ctx.restore();
}

function togglePause() {
  if (!play) return;
  play.paused = !play.paused;
  if (play.paused) Sfx.click(); else Sfx.click();
}
function drawPause() {
  ctx.save(); ctx.fillStyle = 'rgba(15,32,54,.6)'; ctx.fillRect(0, 0, W, H);
  card(318, 128, 324, 276, '#ffffff', INK, 20);
  text('暫停中', 480, 172, 28, INK, 'center', '900');
  text('晶片廚房暫時休息一下', 480, 204, 13, '#5b7186', 'center', '600');
  button('resume', 368, 230, 224, 44, '繼續做晶片 ▶', () => { Sfx.click(); play.paused = false; }, { color: 'yellow', size: 18, radius: 13 });
  button('pmap', 368, 286, 224, 40, '◀ 回到地圖', () => { Sfx.click(); play = null; backToMap(); }, { color: 'white', size: 16, radius: 12 });
  muteButton(368, 340);
  text('音效開關', 414, 360, 12, '#5b7186', 'left', '700');
  text('按 Esc 繼續', 480, 384, 11, '#7b8ea0', 'center', '600');
  ctx.restore();
}

function startLevel(i, testMode) {
  curIdx = clamp(i, 0, 11);
  combo = 0; maxCombo = 0;
  FX.reset();
  play = {
    idx: curIdx, phase: 'prep', prepT: testMode ? 0.01 : 2.4,
    chef: { x: 480, y: 468, tx: 480, ty: 468, walk: 0, moving: false, dir: { x: 0, y: 1 }, mood: 'happy', working: false },
    level: null, paused: false, overT: 0, safety: 0, finished: false, test: !!testMode,
    station: { x: 480, y: 252 }
  };
  keys = {};
  goScene('PLAY');
  if (testMode) { play.phase = 'walk'; play.prepT = 0; }
}
function enterStation() {
  if (!play || play.phase !== 'walk') return;
  play.phase = 'working';
  play.workT = 0.7;
  try {
    play.level = LEVELS[curIdx].create();
  } catch (e) {
    console.error('level create failed', e);
    play.level = { time: 1, over: true, hud: '', update() {}, draw() {}, score: () => 0 };
  }
  play.safety = 0;
  play.chef.mood = 'work';
  play.chef.working = true;
  play.level.timeMax = play.level.time != null ? play.level.time : null;
  FX.text(480, 208, '啟動設備！', '#ffe16b', 24);
  FX.burst(480, 318, ['#ffe16b', '#ffffff', '#8fd9ff'], 14, 130, 'spark');
  Sfx.good();
}
function updateChef(dt) {
  const c = play.chef;
  let vx = 0, vy = 0;
  if (keys['w'] || keys['W'] || keys['ArrowUp']) vy -= 1;
  if (keys['s'] || keys['S'] || keys['ArrowDown']) vy += 1;
  if (keys['a'] || keys['A'] || keys['ArrowLeft']) vx -= 1;
  if (keys['d'] || keys['D'] || keys['ArrowRight']) vx += 1;
  let moving = false;
  if (vx || vy) {
    const len = Math.hypot(vx, vy) || 1;
    vx /= len; vy /= len;
    c.tx = c.x; c.ty = c.y;
    c.x += vx * 250 * dt; c.y += vy * 250 * dt;
    c.dir = { x: vx, y: vy }; moving = true;
  } else {
    const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
    if (d > 3) {
      const sp = Math.min(d, 280 * dt);
      c.x += dx / d * sp; c.y += dy / d * sp;
      c.dir = { x: dx / d, y: dy / d }; moving = true;
    }
  }
  c.x = clamp(c.x, 68, W - 68); c.y = clamp(c.y, 128, 505);
  c.moving = moving;
  if (moving) c.walk += dt * 1.6; else c.walk *= 0.9;
  c.mood = 'happy';
  if (dist(c.x, c.y, 480, 330) < 80) {
    c.tx = 480; c.ty = 340;
    enterStation();
  }
}
function finishAttempt() {
  if (!play || play.finished) return;
  play.finished = true;
  let raw = 0;
  try { raw = Number(play.level.score()); } catch (e) { raw = 0; }
  if (!isFinite(raw)) raw = 0;
  raw = clamp(raw, 0, 100);
  const bonus = Math.min(6, Math.floor(maxCombo * 0.5));
  const score = clamp(Math.round(raw + bonus), 0, 100);
  const prev = store.scores[curIdx];
  const record = prev === null || score > prev;
  if (record) store.scores[curIdx] = score;
  const avg = composite();
  if (avg !== null && avg > store.best) store.best = avg;
  saveStore();
  result = {
    idx: curIdx, raw, bonus, score, prevBest: prev, newRecord: record,
    stars: starsOf(score), shown: 0, t: 0, sfxStar: -1, verdict: verdictOf(score), confetti: false
  };
  goScene('RESULT');
  Sfx.win();
  if (score >= 85) FX.flash('255,245,190');
}
function updatePlay(dt) {
  if (!play) { backToMap(); return; }
  if (play.paused) return;
  if (play.phase === 'prep') {
    play.prepT -= dt;
    if (play.prepT <= 0) {
      play.phase = 'walk';
      FX.text(480, 200, '開始！', '#ffe16b', 34);
      Sfx.good();
    }
    return;
  }
  if (play.phase === 'walk') { updateChef(dt); return; }
  if (play.phase === 'working') {
    play.workT -= dt;
    play.chef.working = true;
    if (Math.random() < 0.35) FX.burst(480 + rand(-50, 50), 310 + rand(-20, 30), ['#ffe16b', '#ffffff', '#8fd9ff'], 2, 80, 'spark');
    if (play.workT <= 0) {
      play.phase = 'game';
      play.chef.working = false;
      if (play.level && play.level.time != null) play.level.timeMax = play.level.time;
      FX.text(480, 218, '開始！', '#ffe16b', 32);
      Sfx.good();
    }
    return;
  }
  const lv = play.level;
  if (!lv) { finishAttempt(); return; }
  if (!lv.over) {
    if (lv.time !== null && lv.time !== undefined) {
      if (play.prevTime == null) play.prevTime = 99;
      lv.time = Math.max(0, lv.time - dt);
      if (lv.time <= 5 && play.prevTime > 5) { Sfx.warn(); FX.text(480, 100, '剩 5 秒！', '#ffb060', 18); }
      else if (lv.time <= 3 && play.prevTime > 3) { Sfx.warn(); FX.text(480, 100, '剩 3 秒！', '#ff9a7a', 18); }
      play.prevTime = lv.time;
      if (lv.time <= 0) {
        if (typeof lv.onTimeout === 'function') lv.onTimeout();
        else lv.over = true;
      }
    }
    play.safety += dt;
    try { lv.update(dt); } catch (e) { console.error('level update failed', e); lv.over = true; }
    if (play.safety > 120 && !lv.over) lv.over = true;
    if (lv.over) play.overT = 0;
  } else {
    play.overT += dt;
    if (play.overT >= 0.85) finishAttempt();
  }
}
function drawPlay() {
  if (!play) { backToMap(); return; }
  if (play.phase === 'prep' || play.phase === 'walk' || play.phase === 'working') {
    drawKitchen();
    FX.drawWorld();
  } else {
    const st = STAGES[LEVELS[curIdx].stage - 1];
    const g = ctx.createLinearGradient(0, 72, 0, H);
    g.addColorStop(0, st.soft); g.addColorStop(1, st.bg);
    ctx.fillStyle = g; ctx.fillRect(0, 72, W, H - 72);
    ctx.save(); ctx.globalAlpha = 0.12; ctx.strokeStyle = st.edge; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 72); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 72; y < H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();
    try { if (play.level && play.level.draw) play.level.draw(); } catch (e) { console.error('level draw failed', e); }
    FX.drawWorld();
    if (play.level && play.level.over) {
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(0, 72, W, H - 72);
      const s = 1 + Math.sin(sceneT * 8) * 0.04;
      ctx.translate(480, 270); ctx.scale(s, s);
      text('完成！', 0, 0, 54, '#2f8f52', 'center', '900', '#ffffff', 9);
      ctx.restore();
    }
  }
  drawGameHUD();
  if (play.phase === 'prep') drawPrep();
  if (play.paused) {
    BTNS.length = 0;
    drawPause();
  }
}

/* ---------------- shared combo helpers ---------------- */
function addCombo() {
  combo++;
  if (combo > maxCombo) maxCombo = combo;
  if (combo === 3) { FX.combo('NICE！'); Sfx.combo(3); }
  else if (combo === 5) { FX.combo('GREAT！'); Sfx.combo(5); }
  else if (combo === 8) { FX.combo('AMAZING！'); Sfx.combo(8); }
  else if (combo > 8 && combo % 5 === 0) { FX.combo('COMBO ×' + combo + '！'); Sfx.combo(combo); }
}
function breakCombo() {
  if (combo >= 3) FX.text(480, 120, 'COMBO 中斷', '#ff9a9a', 16);
  combo = 0;
}

/* ---------------- STEP 01 沙子大掃除 ---------------- */
function G_purify() {
  const o = { time: 20, over: false, hud: '雜質 0/24' };
  const px = 480, py = 322, PR = 182;
  const imp = [];
  const colors = ['#6b4a2f', '#89919d', '#c74b4b'];
  for (let i = 0; i < 24; i++) {
    const a = rand(0, TAU), rr = Math.sqrt(Math.random()) * PR * 0.78;
    imp.push({
      x: px + Math.cos(a) * rr, y: py + Math.sin(a) * rr * 0.82,
      a: rand(0, TAU), sp: rand(9, 26), r: 15, c: colors[i % 3], alive: true,
      wob: rand(0, TAU), faceT: rand(0, 5)
    });
  }
  let cleaned = 0, mistakes = 0, t = 0, doneT = 0;
  const purityText = () => {
    const ratio = cleaned / 24;
    if (cleaned >= 24) return '99.999999999%';
    return (99 + 0.999999999 * ratio).toFixed(4) + '%';
  };
  o.down = (x, y) => {
    if (o.over) return;
    for (const q of imp) {
      if (q.alive && dist(x, y, q.x, q.y) < q.r + 11) {
        q.alive = false; cleaned++;
        FX.burst(q.x, q.y, [q.c, '#ffe9a8', '#ffffff'], 14, 160);
        FX.ring(q.x, q.y, '#ffe16b', 6, 34);
        FX.text(q.x, q.y - 18, pick(['乾淨！', '+1', 'OUT！']), '#fff6b0', 18);
        addCombo(); Sfx.good(); o.hud = '雜質 ' + cleaned + '/24';
        if (cleaned >= 24) { doneT = 0.0001; FX.flash('255,240,170'); Sfx.perfect(); }
        return;
      }
    }
    const nx = (x - px) / (PR * 0.95), ny = (y - py) / (PR * 0.82);
    if (nx * nx + ny * ny <= 1) {
      mistakes++;
      FX.text(x, y - 16, pick(['那是好材料啦！', '沙子不能吃啦！', '別挖好砂！']), '#ffb0a0', 18);
      FX.burst(x, y, ['#e8c56a', '#c59a3a'], 10, 120);
      FX.shakeIt(6); breakCombo(); Sfx.bad();
    }
  };
  o.move = () => {};
  o.up = () => {};
  o.key = () => {};
  o.update = (dt) => {
    t += dt;
    for (const q of imp) {
      if (!q.alive) continue;
      q.a += Math.sin(t * 1.7 + q.wob) * dt * 2.2;
      q.x += Math.cos(q.a) * q.sp * dt;
      q.y += Math.sin(q.a) * q.sp * dt * 0.8;
      const nx = (q.x - px) / (PR * 0.8), ny = (q.y - py) / (PR * 0.66);
      if (nx * nx + ny * ny > 1) {
        q.x = lerp(q.x, px, 0.04); q.y = lerp(q.y, py, 0.04);
        q.a = Math.atan2(py - q.y, px - q.x) + rand(-0.7, 0.7);
      }
      q.x = clamp(q.x, px - PR * 0.82, px + PR * 0.82);
      q.y = clamp(q.y, py - PR * 0.7, py + PR * 0.7);
    }
    // keep the impurities from stacking on top of each other
    for (let i = 0; i < imp.length; i++) {
      const a1 = imp[i]; if (!a1.alive) continue;
      for (let j = i + 1; j < imp.length; j++) {
        const b1 = imp[j]; if (!b1.alive) continue;
        const dx = b1.x - a1.x, dy = b1.y - a1.y;
        const d = Math.hypot(dx, dy);
        const minD = a1.r + b1.r + 5;
        if (d > 0.01 && d < minD) {
          const push = (minD - d) * 0.5;
          a1.x -= dx / d * push; a1.y -= dy / d * push;
          b1.x += dx / d * push; b1.y += dy / d * push;
        }
      }
      a1.x = clamp(a1.x, px - PR * 0.82, px + PR * 0.82);
      a1.y = clamp(a1.y, py - PR * 0.7, py + PR * 0.7);
    }
    if (doneT > 0) { doneT += dt; if (doneT > 0.75) o.over = true; }
  };
  o.score = () => clamp(cleaned / 24 * 100 - mistakes * 4, 0, 100);
  o.draw = () => {
    // pot
    ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(px + 2, py + 122, PR * 1.01, 34, 0, 0, TAU); ctx.fill(); ctx.restore();
    const body = ctx.createLinearGradient(px - PR, py - 80, px + PR, py + 140);
    body.addColorStop(0, '#8497ad'); body.addColorStop(0.5, '#c7d4e1'); body.addColorStop(1, '#7c8fa6');
    fillRR(px - PR, py - 52, PR * 2, 200, 46, body, INK, 4);
    ctx.save(); ctx.beginPath(); ctx.ellipse(px, py, PR * 0.98, PR * 0.72, 0, 0, TAU); ctx.clip();
    const sand = ctx.createRadialGradient(px - 50, py - 40, 20, px, py, PR);
    sand.addColorStop(0, '#ffeaa0'); sand.addColorStop(0.6, '#f2ca62'); sand.addColorStop(1, '#d9a634');
    ctx.fillStyle = sand; ctx.fillRect(px - PR, py - PR, PR * 2, PR * 2);
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#8b6516';
    for (let i = 0; i < 90; i++) {
      const a = i * 2.399, r = Math.sqrt(i / 90) * PR * 0.9;
      ctx.beginPath(); ctx.arc(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.72, 1.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = 4; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.ellipse(px, py, PR * 0.99, PR * 0.73, 0, 0, TAU); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.6)';
    ctx.beginPath(); ctx.ellipse(px, py, PR * 0.9, PR * 0.66, 0, Math.PI * 1.05, Math.PI * 1.65); ctx.stroke();
    drawFace(px, py + 104, 27, mistakes > 5 ? 'sad' : 'happy');
    for (const q of imp) {
      if (!q.alive) continue;
      const wob = Math.sin(t * 5 + q.wob) * 2;
      ctx.save(); ctx.translate(q.x, q.y + wob);
      ctx.globalAlpha = 0.25; ctx.fillStyle = '#573c1a';
      ctx.beginPath(); ctx.ellipse(1, q.r + 3, q.r * 0.8, q.r * 0.3, 0, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(-q.r * 0.3, -q.r * 0.4, 2, 0, 0, q.r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.2, q.c); g.addColorStop(0.75, q.c); g.addColorStop(1, '#354152');
      ctx.fillStyle = g; ctx.strokeStyle = '#2b3a55'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * TAU, rr = q.r * (k % 2 ? 0.76 : 0.95);
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      drawFace(0, 0, q.r * 0.8, 'angry');
      ctx.restore();
    }
    // info card
    fillRR(742, 86, 186, 78, 14, 'rgba(255,255,255,.9)', INK, 2.5);
    text('材料純度', 760, 104, 12, '#6b5a2e', 'left', '800');
    text(purityText(), 760, 128, 16, '#8a6400', 'left', '900');
    text('誤點 ' + mistakes + ' 次', 760, 148, 11, mistakes ? '#c84b4b' : '#7a8a99', 'left', '700');
    text('點掉 24 顆生氣雜質，別打到好沙子！', px, 505, 14, INK, 'center', '700');
  };
  return o;
}

/* ---------------- STEP 02 神奇熔爐 ---------------- */
function G_crystal() {
  const o = { time: 16, over: false, hud: '拉速 50%' };
  let holding = false, speed = 0.5, t = 0, goodT = 0, totalT = 0;
  let boost = 0, boostT = 0, warned = false, surgeDone = false, inZone = false, comboT = 0;
  const segs = [];
  let segT = 0;
  const centerAt = (tt) => 0.5 + Math.sin(tt * (0.85 + boost * 1.1)) * (0.23 + boost * 0.03) + Math.sin(tt * 2.7) * 0.05;
  const half = 0.105;
  o.down = () => { holding = true; };
  o.up = () => { holding = false; };
  o.move = () => {};
  o.key = (k, down) => { if (k === ' ' || k === 'e' || k === 'E') holding = down; };
  o.update = (dt) => {
    t += dt;
    totalT += dt;
    speed = clamp(speed + (holding ? 0.9 : -0.72) * dt, 0, 1);
    if (t > 5.2 && t < 6.5 && !warned) { warned = true; FX.text(480, 120, '⚠ 熔爐突然升溫！', '#ffb060', 19); Sfx.warn(); }
    if (t > 6.5 && !surgeDone) { surgeDone = true; boostT = 2.2; }
    if (boostT > 0) { boostT -= dt; boost = clamp(boost + dt * 2, 0, 1); } else boost = clamp(boost - dt * 2, 0, 1);
    const c = centerAt(t);
    const nowIn = speed >= c - half && speed <= c + half;
    if (nowIn) {
      goodT += dt; comboT += dt;
      if (comboT > 0.65) { comboT = 0; addCombo(); }
    } else {
      if (inZone) breakCombo();
      comboT = 0;
    }
    inZone = nowIn;
    segT += dt;
    if (segT > 0.18) {
      segT = 0;
      segs.push({ w: clamp(1 - (speed - c) * 1.8, 0.55, 1.5), good: nowIn });
      if (segs.length > 46) segs.shift();
    }
    o.hud = '拉速 ' + Math.round(speed * 100) + '% · 安全 ' + (goodT / Math.max(0.01, totalT) * 100).toFixed(0) + '%';
  };
  o.score = () => clamp(goodT / Math.max(0.01, totalT) * 100, 0, 100);
  o.draw = () => {
    const c = centerAt(t);
    // furnace
    ctx.save();
    const fg = ctx.createLinearGradient(0, 300, 0, 510);
    fg.addColorStop(0, '#5b6d85'); fg.addColorStop(1, '#2f4058');
    fillRR(112, 352, 300, 150, 26, fg, INK, 4);
    fillRR(144, 326, 236, 54, 20, '#8b9cb1', INK, 3);
    ctx.save(); ctx.beginPath(); ctx.ellipse(262, 352, 112, 30, 0, 0, TAU); ctx.clip();
    const mg = ctx.createRadialGradient(262, 352, 8, 262, 352, 120);
    mg.addColorStop(0, '#fff0a0'); mg.addColorStop(0.4, '#ff9b32'); mg.addColorStop(1, '#b23b16');
    ctx.fillStyle = mg; ctx.fillRect(140, 318, 250, 70); ctx.restore();
    ctx.beginPath(); ctx.ellipse(262, 352, 112, 30, 0, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    drawFlame(160, 420, 1.2, t, true); drawFlame(360, 430, 1.05, t + 1, false);
    text('1420°C', 262, 470, 24, '#ffe16b', 'center', '900', '#7a2c10', 5);
    text('熔融矽', 262, 492, 12, '#ffd6a0', 'center', '700');
    ctx.restore();
    // rod segments (drawn as an overlapping column so it reads as one crystal)
    const baseY = 402;
    for (let i = 0; i < segs.length; i++) {
      const sg = segs[i];
      const y = baseY - i * 6.5;
      const w = 26 * sg.w;
      const g = ctx.createLinearGradient(262 - w / 2, 0, 262 + w / 2, 0);
      if (sg.good) { g.addColorStop(0, '#879bb1'); g.addColorStop(0.42, '#ffffff'); g.addColorStop(1, '#7488a0'); }
      else { g.addColorStop(0, '#a8423b'); g.addColorStop(0.42, '#ff9a7f'); g.addColorStop(1, '#8f2c27'); }
      ctx.fillStyle = g;
      ctx.fillRect(262 - w / 2, y - 4.7, w, 9.6);
      ctx.fillStyle = 'rgba(255,255,255,.38)';
      ctx.fillRect(262 - w * 0.2, y - 4.2, Math.max(1.5, w * 0.08), 8.6);
    }
    if (segs.length > 1) {
      ctx.beginPath();
      for (let i = 0; i < segs.length; i++) {
        const y = baseY - i * 6.5, w = 26 * segs[i].w;
        if (i === 0) ctx.moveTo(262 - w / 2, y); else ctx.lineTo(262 - w / 2, y);
      }
      for (let i = segs.length - 1; i >= 0; i--) {
        const y = baseY - i * 6.5, w = 26 * segs[i].w;
        ctx.lineTo(262 + w / 2, y);
      }
      ctx.closePath();
      ctx.strokeStyle = segs[segs.length - 1].good ? '#586a80' : '#7e2621';
      ctx.lineWidth = 1.8; ctx.stroke();
    }
    if (segs.length > 2) {
      const topY = baseY - segs.length * 6.5;
      const topW = 26 * segs[segs.length - 1].w;
      ctx.save(); ctx.translate(262, topY - 8);
      ctx.fillStyle = segs[segs.length - 1].good ? '#dbe6f2' : '#ffb3a0';
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, topW / 2 + 3, 7, 0, 0, TAU); ctx.fill(); ctx.stroke();
      drawFace(0, -2, topW * 0.32, inZone ? 'happy' : 'wow');
      ctx.restore();
    }
    // heat waves
    ctx.save(); ctx.globalAlpha = 0.45; ctx.strokeStyle = '#ffcf7a'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      for (let k = 0; k <= 20; k++) {
        const x = 150 + i * 62 + Math.sin(t * 4 + k * 0.5 + i) * 5;
        const y = 330 - k * 5;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    // gauge
    const gx = 700, gy = 128, gw = 208, gh = 330;
    card(gx, gy, gw, gh, 'rgba(255,255,255,.94)', INK, 16);
    text('拉速儀表', gx + gw / 2, gy + 22, 15, INK, 'center', '900');
    const top = gy + 46, bottom = gy + gh - 36;
    const yOf = (v) => bottom - v * (bottom - top);
    fillRR(gx + 34, top, 46, bottom - top, 14, '#e4ecf4', INK, 2);
    const zy1 = yOf(clamp(c + half, 0, 1)), zy2 = yOf(clamp(c - half, 0, 1));
    fillRR(gx + 34, zy1, 46, Math.max(8, zy2 - zy1), 8, '#79df98', '#2f9e57', 2);
    for (let i = 0; i <= 4; i++) {
      const yy = yOf(i / 4);
      ctx.strokeStyle = 'rgba(43,58,85,.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gx + 26, yy); ctx.lineTo(gx + 90, yy); ctx.stroke();
      text(String(i * 25), gx + 98, yy, 10, '#5d7187', 'left', '700');
    }
    const ny = yOf(speed);
    const ng = ctx.createLinearGradient(gx + 90, 0, gx + 184, 0);
    ng.addColorStop(0, inZone ? '#3ec96b' : '#e85252'); ng.addColorStop(1, inZone ? '#a3f2b9' : '#ffb0a0');
    fillRR(gx + 90, ny - 9, 92, 18, 9, ng, INK, 2.5);
    text(Math.round(speed * 100) + '%', gx + 136, ny, 11, '#ffffff', 'center', '900');
    if (boost > 0.1) text('升溫中！', gx + gw / 2, gy + gh + 16, 13, '#d64545', 'center', '900');
    else text('按住加速 · 放開減速', gx + gw / 2, gy + gh + 16, 12, '#516980', 'center', '700');
    // stats
    const ctr = 510;
    fillRR(ctr - 92, 102, 184, 58, 14, 'rgba(255,255,255,.9)', INK, 2.5);
    text('晶棒直徑', ctr, 120, 11, '#5d7187', 'center', '800');
    text(Math.round(210 * clamp(1 - (speed - c) * 1.8, 0.6, 1.4)) + ' mm', ctr, 142, 20, (speed > c + half || speed < c - half) ? '#c84b4b' : '#2f8f52', 'center', '900');
    text(inZone ? '安全區內！' : speed > c ? '拉太快，晶棒變細！' : '拉太慢，晶棒變粗！', ctr, 180, 14, inZone ? '#2f8f52' : '#c84b4b', 'center', '800');
    text('安全區佔比 ' + Math.round(goodT / Math.max(0.01, totalT) * 100) + '%', ctr, 205, 12, '#4e6a84', 'center', '700');
    // event banner
    if (t < 6.5 && t > 5.2) {
      fillRR(380, 226, 200, 30, 12, 'rgba(255,190,90,.95)', '#a86400', 2);
      text('⚠ 熔爐開始升溫…', 480, 241, 13, '#5c3500', 'center', '900');
    }
  };
  return o;
}

/* ---------------- STEP 03 切切樂 ---------------- */
function G_slice() {
  const o = { time: null, over: false, hud: '切片 0/8' };
  const sawX = 430, target = 56, maxLen = target * 2.3;
  let len = 0, speed = 62, busy = 0, done = 0;
  const slices = [];
  const fly = [];
  const result = [];
  const spawnCut = (auto) => {
    if (busy > 0 || done >= 8) return;
    busy = 0.55;
    const err = Math.abs(len - target);
    const sc = clamp(100 - err / target * 250, 0, 100);
    const col = sc >= 72 ? '#5bd47e' : sc >= 42 ? '#ffd04a' : '#ef6a5f';
    result.push(sc);
    done++;
    o.hud = '切片 ' + done + '/8';
    slices.push({ col, sc });
    fly.push({ x: sawX + len, y: 282, vx: rand(-160, -60), vy: rand(-180, -60), r: 24, rot: 0, t: 0, col });
    if (sc >= 72) { addCombo(); Sfx.good(); FX.text(sawX + len, 240, pick(['漂亮！', '切得剛剛好！', 'PERFECT！']), '#d9ffe4', 18); }
    else { breakCombo(); Sfx.bad(); FX.text(sawX + len, 240, err > target ? '太厚了！' : '太薄啦！', '#ffb0a0', 18); }
    if (auto) FX.text(sawX + len, 215, '自動切下', '#ffb0a0', 13);
    FX.burst(sawX + len, 282, ['#ffffff', '#ffe16b', col], 12, 150, 'spark');
    Sfx.slice();
    len = 0;
    speed = rand(48, 90) + done * 4.2;
    if (done >= 8) { o.over = true; }
  };
  o.down = () => { if (busy <= 0) spawnCut(false); };
  o.move = () => {};
  o.up = () => {};
  o.key = (k, down) => { if (down && (k === ' ' || k === 'Enter' || k === 'e' || k === 'E')) { if (busy <= 0) spawnCut(false); } };
  o.update = (dt) => {
    if (busy > 0) {
      busy -= dt;
      if (busy <= 0) { len = 0; }
    } else if (done < 8) {
      len += speed * dt;
      if (len >= maxLen) spawnCut(true);
    }
    for (let i = fly.length - 1; i >= 0; i--) {
      const f = fly[i]; f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 320 * dt; f.rot += dt * 5;
      if (f.y > 470) { f.y = 470; f.vy *= -0.25; f.vx *= 0.7; }
      if (f.t > 1.6) fly.splice(i, 1);
    }
  };
  o.score = () => result.length ? result.reduce((a, b) => a + b, 0) / result.length : 0;
  o.draw = () => {
    // feed belt
    fillRR(60, 440, 840, 60, 18, 'rgba(120,140,160,.28)', '#8798aa', 2);
    ctx.save(); ctx.strokeStyle = 'rgba(43,58,85,.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const x = 80 + ((i * 70 + sceneT * 70) % 840);
      ctx.beginPath(); ctx.moveTo(x, 456); ctx.lineTo(x - 12, 470); ctx.lineTo(x, 484); ctx.stroke();
    }
    ctx.restore();
    // target zone
    ctx.save(); ctx.setLineDash([9, 7]); ctx.lineWidth = 3; ctx.strokeStyle = '#2f9e57';
    ctx.beginPath(); ctx.moveTo(sawX + target, 138); ctx.lineTo(sawX + target, 430); ctx.stroke(); ctx.restore();
    text('目標 56', sawX + target, 124, 13, '#2f7a45', 'center', '900');
    // ingot
    const tip = sawX + Math.max(0, len);
    const ig = ctx.createLinearGradient(0, 228, 0, 336);
    ig.addColorStop(0, '#f4f8fd'); ig.addColorStop(0.4, '#b9c8da'); ig.addColorStop(0.6, '#879cb4'); ig.addColorStop(1, '#d7e2ee');
    fillRR(tip, 230, 940 - tip, 106, 16, ig, INK, 3.5);
    ctx.save(); ctx.globalAlpha = 0.35;
    for (let i = 0; i < 14; i++) {
      const x = tip + 12 + i * 34;
      if (x > 940) break;
      ctx.strokeStyle = '#6f849c'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, 240); ctx.lineTo(x, 326); ctx.stroke();
    }
    ctx.restore();
    text('← 送料中', 870, 214, 12, '#4d657c', 'right', '800');
    // current thickness marker
    if (len > 2) {
      const col = Math.abs(len - target) < 10 ? '#2f9e57' : Math.abs(len - target) < 24 ? '#d5a300' : '#c84b4b';
      ctx.save(); ctx.fillStyle = col; ctx.fillRect(tip - 3, 226, 6, 114); ctx.restore();
      text('厚度 ' + Math.round(len), tip + 14, 216, 13, col, 'left', '900');
    }
    // saw
    ctx.save(); ctx.translate(sawX, 282);
    ctx.fillStyle = '#5a6d84'; fillRR(-18, -90, 36, 180, 12, '#5a6d84', INK, 3);
    const spin = sceneT * 18;
    ctx.save(); ctx.rotate(spin);
    ctx.fillStyle = '#c9d6e4'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, rr = i % 2 ? 48 : 38;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fillStyle = '#8fd9ff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    drawFace(0, 0, 14, 'happy');
    ctx.restore();
    // slots
    for (let i = 0; i < 8; i++) {
      const x = 284 + i * 56;
      ctx.beginPath(); ctx.arc(x, 486, 21, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fill();
      ctx.strokeStyle = '#9aabba'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
      if (slices[i]) {
        drawWafer(x, 486, 18, { dies: true, grid: 5, tint: slices[i].sc >= 72 ? 'good' : slices[i].sc < 42 ? 'bad' : null, bg: '#eef7ff' });
        text(String(Math.round(slices[i].sc)), x, 486, 10, '#26364d', 'center', '900');
      }
    }
    // flying slices
    for (const f of fly) {
      drawWafer(f.x, f.y, f.r, { dies: true, grid: 5, tint: f.col === '#5bd47e' ? 'good' : f.col === '#ef6a5f' ? 'bad' : null, rot: f.rot, bg: '#eef7ff' });
    }
    text('點擊 / 空白鍵：在綠色目標線切下！', 480, 522, 14, INK, 'center', '800');
  };
  return o;
}

/* ---------------- STEP 04 晶圓美容師 ---------------- */
function G_polish() {
  const o = { time: 16, over: false, hud: '平坦 0%' };
  const cx = 480, cy = 312, R = 184, N = 14;
  const cells = [];
  const step = R * 1.78 / N;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = cx - R * 0.89 + (i + 0.5) * step;
      const y = cy - R * 0.89 + (j + 0.5) * step;
      if (Math.hypot(x - cx, y - cy) < R * 0.92) cells.push({ x, y, rough: 1, hue: (i * 27 + j * 41) % 360, size: step * 0.86 });
    }
  }
  const pad = { x: cx, y: cy, down: false, px: cx, py: cy, angle: 0 };
  let t = 0, doneT = 0, comboT = 0;
  const ratio = () => cells.reduce((a, c) => a + (c.rough <= 0.05 ? 1 : 0), 0) / Math.max(1, cells.length);
  o.down = (x, y) => { pad.down = true; pad.x = x; pad.y = y; };
  o.move = (x, y) => { pad.x = x; pad.y = y; };
  o.up = () => { pad.down = false; pad.px = pad.x; pad.py = pad.y; };
  o.key = (k, down) => { if (down && k === ' ') pad.down = !pad.down; };
  o.update = (dt) => {
    t += dt;
    const moved = Math.hypot(pad.x - pad.px, pad.y - pad.py);
    if (pad.down && moved > 0.7) {
      for (const c of cells) {
        if (c.rough <= 0) continue;
        const d = dist(pad.x, pad.y, c.x, c.y);
        if (d < 54) {
          c.rough = Math.max(0, c.rough - dt * 3.3 * (1 - d / 72));
          if (c.rough <= 0.05 && Math.random() < 0.18) FX.burst(c.x, c.y, ['#ffffff', 'hsl(' + c.hue + ',80%,75%)'], 3, 60, 'spark');
        }
      }
      comboT += dt;
      if (comboT > 0.55) { comboT = 0; addCombo(); }
      if (Math.random() < 0.5) FX.burst(pad.x + rand(-30, 30), pad.y + rand(-30, 30), ['#ffffff', '#bfeaff'], 2, 70, 'spark');
      Sfx.beep(rand(700, 1100), 0.03, 'sine', 0.035);
    } else comboT = 0;
    pad.px = pad.x; pad.py = pad.y;
    pad.angle += dt * (pad.down ? 5 : 1);
    const r = ratio();
    o.hud = '平坦 ' + Math.round(r * 100) + '%';
    if (r >= 0.999) { if (doneT === 0) { Sfx.perfect(); FX.flash('255,255,220'); } doneT += dt; if (doneT > 0.7) o.over = true; }
  };
  o.score = () => ratio() * 100;
  o.draw = () => {
    drawWafer(cx, cy, R, { dies: false, bg: '#eef7ff' });
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.94, 0, TAU); ctx.clip();
    for (const c of cells) {
      if (c.rough > 0.05) {
        ctx.globalAlpha = 0.2 + c.rough * 0.65;
        fillRR(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size, 4, '#69747f');
        ctx.globalAlpha = 0.18 * c.rough;
        fillRR(c.x - c.size * 0.32, c.y - c.size * 0.32, c.size * 0.55, c.size * 0.4, 3, '#3d4652');
      } else {
        ctx.globalAlpha = 0.22;
        fillRR(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size, 4, 'hsl(' + c.hue + ',80%,68%)');
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(c.x - c.size * 0.3, c.y + c.size * 0.25); ctx.lineTo(c.x + c.size * 0.18, c.y - c.size * 0.28); ctx.stroke();
      }
    }
    ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.7; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.84, Math.PI * 1.08, Math.PI * 1.55); ctx.stroke(); ctx.restore();
    text('平坦面積 ' + Math.round(ratio() * 100) + '%', cx, 96, 16, '#2f6c8a', 'center', '900');
    text('按住並拖動研磨墊，原地不動沒有效果！', cx, 518, 13, INK, 'center', '700');
    if (pad.x > 60 && pad.x < 900 && pad.y > 90 && pad.y < 520) {
      ctx.save(); ctx.translate(pad.x, pad.y);
      if (!pad.down) ctx.globalAlpha = 0.68;
      else { ctx.globalAlpha = 0.25; ctx.fillStyle = '#8fd9ff'; ctx.beginPath(); ctx.arc(0, 0, 54, 0, TAU); ctx.fill(); }
      ctx.save(); ctx.rotate(pad.angle);
      const pg = ctx.createRadialGradient(-14, -16, 5, 0, 0, 48);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.6, '#9fe3ff'); pg.addColorStop(1, '#3ba6df');
      ctx.fillStyle = pg; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 45, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); ctx.stroke();
      }
      ctx.restore();
      drawFace(0, 0, 25, pad.down ? 'work' : 'happy');
      ctx.restore();
    }
  };
  return o;
}

/* ---------------- STEP 05 烤箱溫度大挑戰 ---------------- */
function G_thermal() {
  const o = { time: 18, over: false, hud: '三區升溫中' };
  const zones = [];
  const zx = [128, 386, 644], zw = 214, zy = 188, zh = 172;
  for (let i = 0; i < 3; i++) zones.push({ t: rand(972, 1028), decay: rand(6, 10), heat: 0, cold: 0, good: 0 });
  let elapsed = 0, decayT = 0, nextEvent = 5.4, eventState = 0, warnT = 0, coldZone = 0, coldT = 0, comboT = 0;
  const inRange = (z) => z.t >= 970 && z.t <= 1030;
  const heat = (i) => {
    const z = zones[i];
    z.t = Math.min(1180, z.t + 28);
    z.heat = 1;
    Sfx.beep(300 + i * 90, 0.08, 'square', 0.09, 520 + i * 90);
    FX.burst(zx[i] + zw / 2, zy + zh - 18, ['#ffb347', '#ffe16b'], 8, 90);
  };
  o.down = (x, y) => {
    for (let i = 0; i < 3; i++) {
      if (x >= zx[i] && x <= zx[i] + zw && y >= zy && y <= zy + zh) { heat(i); return; }
    }
  };
  o.move = () => {};
  o.up = () => {};
  o.key = (k, down) => {
    if (!down) return;
    if (k === '1') heat(0);
    else if (k === '2') heat(1);
    else if (k === '3') heat(2);
  };
  o.update = (dt) => {
    elapsed += dt;
    decayT += dt;
    if (decayT > 3) {
      decayT = 0;
      zones.forEach((z) => { z.decay = rand(5.5, 13); });
    }
    if (eventState === 0 && elapsed > nextEvent) { eventState = 1; warnT = 1.3; coldZone = randi(0, 2); Sfx.warn(); }
    if (eventState === 1) {
      warnT -= dt;
      if (warnT <= 0) { eventState = 2; coldT = 2.8; zones[coldZone].cold = 2.8; FX.text(zx[coldZone] + zw / 2, zy - 16, '冷氣流！', '#5db8ff', 20); Sfx.bad(); }
    } else if (eventState === 2) {
      coldT -= dt;
      if (coldT <= 0) { eventState = 0; nextEvent = elapsed + 5.6; }
    }
    let all = true;
    zones.forEach((z, i) => {
      const cold = z.cold > 0;
      z.t -= z.decay * (cold ? 2.2 : 1) * dt;
      z.t = clamp(z.t, 500, 1180);
      z.cold = Math.max(0, z.cold - dt);
      z.heat = Math.max(0, z.heat - dt * 2.4);
      if (inRange(z)) z.good += dt; else all = false;
    });
    if (all) {
      comboT += dt;
      if (comboT > 0.7) { comboT = 0; addCombo(); }
      o.hud = '三區溫度完美！';
    } else {
      comboT = 0;
      let n = 0; zones.forEach((z) => { if (inRange(z)) n++; });
      o.hud = '達標 ' + n + '/3 區';
    }
  };
  o.score = () => {
    const avg = zones.reduce((a, z) => a + z.good / Math.max(0.01, elapsed), 0) / 3;
    return clamp(avg * 100, 0, 100);
  };
  o.draw = () => {
    const ox = 76, oy = 136, ow = 808, oh = 320;
    ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = INK;
    fillRR(ox, oy + 12, ow, oh, 26, INK); ctx.restore();
    const shell = ctx.createLinearGradient(0, oy, 0, oy + oh);
    shell.addColorStop(0, '#ffffff'); shell.addColorStop(1, '#cfdae7');
    fillRR(ox, oy, ow, oh, 26, shell, INK, 4);
    fillRR(ox + 12, oy + 12, ow - 24, oh - 60, 18, '#7b8ea4', INK, 3);
    text('大型烘烤爐', 480, 158, 15, '#3d4d63', 'center', '900');
    zones.forEach((z, i) => {
      const x = zx[i], y = zy;
      const ok = inRange(z);
      const cold = z.cold > 0;
      const bg = ctx.createLinearGradient(0, y, 0, y + zh);
      if (cold) { bg.addColorStop(0, '#d9f3ff'); bg.addColorStop(1, '#6ab5e8'); }
      else if (ok) { bg.addColorStop(0, '#fff4c9'); bg.addColorStop(1, '#ffb347'); }
      else if (z.t < 970) { bg.addColorStop(0, '#dceeff'); bg.addColorStop(1, '#86b7d9'); }
      else { bg.addColorStop(0, '#ffe0d0'); bg.addColorStop(1, '#e57b5b'); }
      fillRR(x, y, zw, zh, 14, bg, INK, 3.5);
      // horizontal temperature gauge
      const tOf = (temp) => x + 22 + clamp((temp - 850) / 300, 0, 1) * (zw - 44);
      fillRR(x + 22, y + 120, zw - 44, 11, 5, 'rgba(255,255,255,.55)');
      fillRR(tOf(970), y + 120, Math.max(3, tOf(1030) - tOf(970)), 11, 5, '#46cf74');
      ctx.fillStyle = ok ? '#2f7a45' : cold ? '#16628f' : '#b5352b';
      ctx.fillRect(tOf(z.t) - 2, y + 114, 4, 23);
      text(Math.round(z.t) + '°', x + zw / 2, y + 58, 38, ok ? '#2f7a45' : cold ? '#16628f' : '#9c3227', 'center', '900', '#ffffff', 5);
      text('區域 ' + (i + 1), x + 20, y + 22, 12, 'rgba(43,58,85,.72)', 'left', '900');
      text(ok ? '合格' : z.t < 970 ? '太冷' : '太熱', x + zw - 20, y + 22, 12, ok ? '#2f7a45' : '#9c3227', 'right', '900');
      text('目標 970〜1030°C', x + zw / 2, y + 96, 9, 'rgba(43,58,85,.62)', 'center', '700');
      // heat flames
      for (let k = 0; k < 4; k++) drawFlame(x + 34 + k * (zw - 68) / 3, y + zh - 12, 0.55 + z.heat * 0.35, sceneT * 2 + k + i, z.heat > 0.4);
      if (cold) {
        ctx.save(); ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
        for (let k = 0; k < 2; k++) {
          const sx = k === 0 ? x + 28 : x + zw - 28, sy = y + 62 + Math.sin(sceneT * 3 + k) * 4;
          ctx.beginPath(); ctx.moveTo(sx - 7, sy); ctx.lineTo(sx + 7, sy); ctx.moveTo(sx, sy - 7); ctx.lineTo(sx, sy + 7); ctx.moveTo(sx - 5, sy - 5); ctx.lineTo(sx + 5, sy + 5); ctx.moveTo(sx + 5, sy - 5); ctx.lineTo(sx - 5, sy + 5); ctx.stroke();
        }
        ctx.restore();
      }
      text('達標 ' + Math.round(z.good / Math.max(0.01, elapsed) * 100) + '%', x + zw / 2, y + zh - 22, 10, 'rgba(43,58,85,.7)', 'center', '800');
    });
    drawFace(480, 420, 22, zones.every(inRange) ? 'happy' : zones.some((z) => z.t > 1080) ? 'wow' : 'sad');
    // footer info
    fillRR(300, 470, 360, 38, 13, 'rgba(255,255,255,.86)', INK, 2);
    text('目標 970〜1030°C　點區域 / 按 1、2、3 加熱 +28°C', 480, 489, 12, INK, 'center', '800');
    if (eventState === 1) {
      fillRR(342, 94, 276, 30, 12, 'rgba(255,210,120,.96)', '#a86400', 2);
      text('❄ 冷氣流逼近區域 ' + (coldZone + 1) + '！', 480, 109, 13, '#5c3500', 'center', '900');
    } else if (eventState === 2) {
      text('❄ 區域 ' + (coldZone + 1) + ' 降溫加倍！', 480, 104, 14, '#16628f', 'center', '900');
    }
  };
  return o;
}

/* ---------------- STEP 06 均勻抹醬大作戰 ---------------- */
function G_coating() {
  const o = { time: 13, over: false, hud: '對準中心滴下' };
  const cx = 480, cy = 338, R = 148;
  let phase = 'aim', aimT = 5, dropScore = 0, spin = 0, spinT = 8, goodT = 0, t = 0, nozzleX = 480;
  let dropAnim = 0, dropX = 480, comboT = 0;
  const targetMin = 2600, targetMax = 3400;
  function doDrop() {
    if (phase !== 'aim') return;
    const err = Math.abs(nozzleX - cx);
    dropScore = clamp(100 - err / 170 * 100, 0, 100);
    dropAnim = 0.45; dropX = nozzleX;
    phase = 'spin';
    o.time = 8; o.timeMax = 8;
    o.hud = '轉速 0 rpm';
    FX.burst(cx, cy - 10, ['#9fe38a', '#d8ffcc'], 14, 130);
    Sfx.drop();
    if (dropScore > 75) { addCombo(); FX.text(cx, cy - 70, '滴得漂亮！', '#d4ffc4', 20); }
    else { breakCombo(); FX.text(cx, cy - 70, dropScore > 40 ? '有點偏…' : '偏太多了！', '#ffd0a0', 18); }
  }
  o.down = (x, y) => {
    if (phase === 'aim') doDrop();
    else if (phase === 'spin') {
      spin = Math.min(4600, spin + 600);
      comboT += 0.4;
      FX.burst(cx + rand(-60, 60), cy + rand(-60, 60), ['#a7e68f', '#ffffff'], 3, 80);
      Sfx.beep(360 + spin * 0.12, 0.04, 'sine', 0.05, 420 + spin * 0.12);
      if (spin >= targetMin && spin <= targetMax && comboT >= 0.5) { comboT = 0; addCombo(); }
    }
  };
  o.move = () => {};
  o.up = () => {};
  o.key = (k, down) => {
    if (!down) return;
    if (k === ' ' || k === 'Enter' || k === 'e' || k === 'E') {
      if (phase === 'aim') doDrop();
      else { spin = Math.min(4600, spin + 600); comboT += 0.4; if (spin >= targetMin && spin <= targetMax && comboT >= 0.5) { comboT = 0; addCombo(); } }
    }
  };
  o.onTimeout = () => {
    if (phase === 'aim') doDrop();
    else o.over = true;
  };
  o.update = (dt) => {
    t += dt;
    if (phase === 'aim') {
      aimT -= dt;
      nozzleX = cx + Math.sin(t * (1.55 + (5 - aimT) * 0.06)) * 172;
      if (aimT <= 0) doDrop();
    } else if (phase === 'spin') {
      spin *= Math.pow(0.52, dt);
      spin = Math.max(0, spin - 28 * dt);
      spinT -= dt;
      if (spin >= targetMin && spin <= targetMax) goodT += dt;
      o.hud = '轉速 ' + Math.round(spin) + ' rpm';
      if (spinT <= 0) { o.over = true; }
    }
    if (dropAnim > 0) dropAnim -= dt;
  };
  o.score = () => {
    const ratio = goodT / Math.max(0.01, 8);
    return clamp(0.35 * dropScore + 0.65 * ratio * 100, 0, 100);
  };
  o.draw = () => {
    // rail and nozzle
    fillRR(236, 108, 488, 16, 8, '#8a9bb0', INK, 2.5);
    const nx = nozzleX;
    ctx.save(); ctx.translate(nx, 124);
    fillRR(-15, 0, 30, 34, 8, '#c9d7e5', INK, 3);
    text('▼', 0, 44, 20, '#4e9cd6', 'center', '900');
    drawFace(0, 16, 9, 'happy');
    ctx.restore();
    // wafer
    drawWafer(cx, cy, R, { dies: false, bg: '#eef7ff' });
    // target center ring
    ctx.save(); ctx.strokeStyle = phase === 'aim' ? '#2f9e57' : 'rgba(80,120,150,.4)'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, TAU); ctx.stroke(); ctx.restore();
    // coating film
    const spread = phase === 'aim' ? 6 + (dropAnim > 0 ? (1 - dropAnim / 0.45) * 34 : 0) : 42 + clamp(spin / 3400, 0, 1.15) * 128;
    const wetGood = spin >= targetMin && spin <= targetMax;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.94, 0, TAU); ctx.clip();
    const fg = ctx.createRadialGradient(cx - 30, cy - 40, 8, cx, cy, Math.max(20, spread));
    fg.addColorStop(0, wetGood ? '#b7f08d' : '#d6f5b8');
    fg.addColorStop(0.6, wetGood ? '#7ed47a' : '#9bd87d');
    fg.addColorStop(1, 'rgba(120,210,110,.32)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(cx, cy, spread, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(cx, cy, spread * i / 3.4, 0, TAU); ctx.stroke(); }
    ctx.restore();
    // falling droplet
    if (dropAnim > 0) {
      const k = 1 - dropAnim / 0.45;
      const dy = lerp(158, cy, k);
      ctx.fillStyle = '#9fe38a'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(dropX, dy, 8, 11, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
    if (phase === 'aim') {
      text('第 1 階段：對準晶圓中心，點擊滴下光阻', cx, 182, 15, INK, 'center', '800');
      text('噴嘴會越來越快！', cx, 204, 12, '#6b7f92', 'center', '700');
      text('偏離中心 ' + Math.round(Math.abs(nozzleX - cx)) + ' px', cx, 468, 13, Math.abs(nozzleX - cx) < 32 ? '#2f7a45' : '#8a6400', 'center', '800');
      fillRR(354, 444, 252, 10, 5, '#dfe8f1');
      fillRR(480 - Math.min(172, Math.abs(nozzleX - cx)) * 1.1, 444, Math.min(172, Math.abs(nozzleX - cx)) * 2.2, 10, 5, Math.abs(nozzleX - cx) < 32 ? '#2f9e57' : '#e8a33d');
    } else {
      text('第 2 階段：連點加速，維持 2600〜3400 rpm！', cx, 182, 14, INK, 'center', '800');
      // rpm gauge
      const gx = 706, gy = 142, gw = 190, gh = 300;
      card(gx, gy, gw, gh, 'rgba(255,255,255,.93)', INK, 15);
      text('轉速表', gx + gw / 2, gy + 20, 13, INK, 'center', '900');
      text(Math.round(spin), gx + gw / 2, gy + 68, 38, wetGood ? '#2f8f52' : '#c84b4b', 'center', '900');
      text('rpm', gx + gw / 2, gy + 96, 12, '#60758b', 'center', '700');
      const top = gy + 118, bottom = gy + 236;
      fillRR(gx + 34, top, 34, bottom - top, 10, '#e3ebf4', INK, 2);
      const y1 = bottom - clamp(targetMax / 4600, 0, 1) * (bottom - top);
      const y2 = bottom - clamp(targetMin / 4600, 0, 1) * (bottom - top);
      fillRR(gx + 34, y1, 34, y2 - y1, 6, '#7bd996', '#2f9e57', 2);
      const yy = bottom - clamp(spin / 4600, 0, 1) * (bottom - top);
      ctx.fillStyle = wetGood ? '#2f9e57' : '#e85252'; ctx.fillRect(gx + 22, yy - 3, 58, 6);
      text('2600〜3400', gx + gw / 2, gy + 260, 11, '#2f7a45', 'center', '800');
      text('目標區間', gx + gw / 2, gy + 278, 10, '#6a7f93', 'center', '700');
      text('快速連點！', cx, 468, 15, '#2f7a45', 'center', '900');
    }
    // phase dots
    for (let i = 0; i < 2; i++) {
      ctx.beginPath(); ctx.arc(448 + i * 26, 508, 6, 0, TAU);
      ctx.fillStyle = (phase === 'aim' ? 0 : 1) >= i ? '#2f9e57' : '#c8d5e1'; ctx.fill();
    }
  };
  return o;
}

/* ---------------- STEP 07 印花大師 ---------------- */
function G_exposure() {
  const o = { time: 10, over: false, hud: '第 1/3 層' };
  const cx = 512, cy = 330, R = 142;
  let layer = 0;
  const layerErrs = [];
  let ox = rand(-34, 34), oy = rand(-30, 30);
  let drag = false, dragX = 0, dragY = 0, startOx = 0, startOy = 0;
  let t = 0, busy = 0, errShown = 0, flashT = 0;
  const driftSeed = rand(0, 10);
  function expose() {
    if (busy > 0 || o.over) return;
    const err = Math.hypot(ox, oy);
    const sc = clamp(100 - err * 3.5, 0, 100);
    layerErrs.push(sc);
    FX.flash('190,140,255');
    FX.burst(cx, cy, ['#c7a4ff', '#ffffff', '#9d7bff'], 20, 190, 'star');
    Sfx.beep(420, 0.12, 'sawtooth', 0.12, 1200);
    Sfx.beep(880, 0.18, 'sine', 0.14, 1320);
    if (sc >= 72) { addCombo(); FX.text(cx, cy - 60, '對準！', '#e2d0ff', 22); }
    else { breakCombo(); FX.text(cx, cy - 60, sc >= 42 ? '差一點點…' : '偏太多了！', '#ffc0b0', 20); }
    flashT = 0.4;
    if (layer >= 2) { o.over = true; return; }
    layer++;
    ox = rand(-32, 32); oy = rand(-28, 28);
    o.time = 10; o.timeMax = 10;
    o.hud = '第 ' + (layer + 1) + '/3 層';
    busy = 0.55;
    FX.text(cx, 110, '第 ' + (layer + 1) + ' 層開始！', '#6a3fbf', 18);
  }
  o.down = (x, y) => {
    if (busy > 0 || o.over) return;
    if (dist(x, y, cx, cy) < R + 90) {
      drag = true; dragX = x; dragY = y; startOx = ox; startOy = oy;
    }
  };
  o.move = (x, y) => {
    if (!drag || busy > 0) return;
    ox = clamp(startOx + (x - dragX), -54, 54);
    oy = clamp(startOy + (y - dragY), -54, 54);
  };
  o.up = () => { drag = false; };
  o.key = (k, down) => {
    if (down && (k === 'Enter' || k === 'e' || k === 'E')) { expose(); return; }
    if (!down || busy > 0) return;
    const step = keys['Shift'] ? 2 : 7;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') ox = clamp(ox - step, -54, 54);
    if (k === 'ArrowRight' || k === 'd' || k === 'D') ox = clamp(ox + step, -54, 54);
    if (k === 'ArrowUp' || k === 'w' || k === 'W') oy = clamp(oy - step, -54, 54);
    if (k === 'ArrowDown' || k === 's' || k === 'S') oy = clamp(oy + step, -54, 54);
  };
  o.onTimeout = () => { if (busy <= 0) expose(); };
  o.update = (dt) => {
    t += dt;
    if (busy > 0) busy -= dt;
    if (flashT > 0) flashT -= dt;
    if (!drag) {
      ox += Math.sin(t * 0.9 + driftSeed) * 5.5 * dt;
      oy += Math.sin(t * 1.27 + driftSeed * 2) * 4.5 * dt;
      ox = clamp(ox, -54, 54); oy = clamp(oy, -54, 54);
    }
    errShown = Math.hypot(ox, oy);
    o.hud = '第' + (layer + 1) + '/3層 · 誤差' + Math.round(errShown) + 'nm';
  };
  o.score = () => layerErrs.length ? layerErrs.reduce((a, b) => a + b, 0) / 3 : 0;
  o.draw = () => {
    drawWafer(cx, cy, R, { dies: true, grid: 9, dieAlpha: 0.28, bg: '#eef7ff', rot: 0.05 });
    // already exposed layers
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, 0, TAU); ctx.clip();
    for (let l = 0; l < layer; l++) {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = ['#7c4dff', '#42a5f5', '#ef6a9a'][l];
      for (let i = 0; i < 5; i++) ctx.fillRect(cx - 70 + i * 30, cy - 62 + l * 20, 18, 12);
    }
    ctx.restore();
    // alignment crosses on wafer
    const marks = [[-74, -74], [74, -74], [-74, 74], [74, 74]];
    ctx.save(); ctx.strokeStyle = '#29607f'; ctx.lineWidth = 2.5;
    for (const m of marks) {
      const x = cx + m[0], y = cy + m[1];
      ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y); ctx.moveTo(x, y - 12); ctx.lineTo(x, y + 12); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    // mask
    const mx = cx + ox, my = cy + oy;
    ctx.save();
    ctx.translate(mx, my);
    ctx.globalAlpha = 0.33;
    fillRR(-R * 0.84, -R * 0.84, R * 1.68, R * 1.68, 18, '#8b5cf6', '#5b2bb5', 3);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#d9c6ff'; ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * 34, -R * 0.8); ctx.lineTo(i * 34, R * 0.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-R * 0.8, i * 34); ctx.lineTo(R * 0.8, i * 34); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    for (const m of marks) {
      ctx.beginPath(); ctx.moveTo(m[0] - 14, m[1]); ctx.lineTo(m[0] + 14, m[1]); ctx.moveTo(m[0], m[1] - 14); ctx.lineTo(m[0], m[1] + 14); ctx.stroke();
    }
    ctx.restore();
    // drag hint handle
    ctx.save(); ctx.globalAlpha = 0.8;
    fillRR(mx - 34, my + R * 0.84 - 4, 68, 16, 8, 'rgba(255,255,255,.9)', '#5b2bb5', 2);
    text('拖曳光罩', mx, my + R * 0.84 + 4, 9, '#5b2bb5', 'center', '900');
    ctx.restore();
    if (flashT > 0) { ctx.save(); ctx.globalAlpha = flashT * 1.6; ctx.fillStyle = '#d9c6ff'; ctx.beginPath(); ctx.arc(cx, cy, R * (1 - flashT), 0, TAU); ctx.fill(); ctx.restore(); }
    // magnifier panel
    const px = 44, py = 118, pw = 232, ph = 318;
    card(px, py, pw, ph, 'rgba(255,255,255,.95)', INK, 16);
    text('對準放大鏡', px + pw / 2, py + 20, 13, INK, 'center', '900');
    const err = Math.hypot(ox, oy);
    const zoom = err > 12 ? 1.5 : 5;
    const mcx = px + pw / 2, mcy = py + 146;
    ctx.save(); ctx.beginPath(); ctx.arc(mcx, mcy, 84, 0, TAU); ctx.fillStyle = '#eaf6ff'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); ctx.clip();
    ctx.translate(mcx, mcy);
    ctx.strokeStyle = '#29607f'; ctx.lineWidth = Math.max(1.5, 2.2 / zoom);
    ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(34, 0); ctx.moveTo(0, -34); ctx.lineTo(0, 34); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = Math.max(1, 2.4 / zoom);
    ctx.beginPath(); ctx.moveTo(-34 + ox * zoom, oy * zoom); ctx.lineTo(34 + ox * zoom, oy * zoom); ctx.moveTo(ox * zoom, -34 + oy * zoom); ctx.lineTo(ox * zoom, 34 + oy * zoom); ctx.stroke();
    ctx.restore();
    text('誤差 ' + Math.round(err) + ' nm', px + pw / 2, py + 254, 24, err < 10 ? '#2f7a45' : err < 20 ? '#8a6400' : '#c84b4b', 'center', '900');
    text('放大 ×' + zoom, px + pw / 2, py + 282, 12, '#5d7187', 'center', '700');
    text('誤差越小，圖案越準！', px + pw / 2, py + 302, 10, '#708396', 'center', '600');
    // layer status
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(px + 88 + i * 28, py + 322, 7, 0, TAU);
      ctx.fillStyle = i < layer || (i === layer && layerErrs.length > layer) ? '#7c4dff' : i === layer ? '#d9c6ff' : '#d7e1ea'; ctx.fill();
      ctx.strokeStyle = '#7c4dff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // controls
    fillRR(670, 468, 276, 40, 13, 'rgba(255,255,255,.9)', INK, 2);
    text('拖曳光罩或方向鍵（Shift 微調）', 808, 488, 11, INK, 'center', '700');
    button('expose', 792, 410, 152, 46, '⚡ 曝光', () => { Sfx.click(); expose(); }, { color: 'blue', size: 18, radius: 14, disabled: busy > 0 || o.over });
    text('Enter 也可以曝光', 868, 394, 10, '#5d7187', 'center', '600');
  };
  return o;
}

/* ---------------- STEP 08 挖洞高手 ---------------- */
function G_etch() {
  const o = { time: null, over: false, hud: '溝槽 1/5 · 深度 0' };
  const surface = 162, layer1 = 62, layer2 = 92, baseBottom = 472;
  const gx = 480, halfW = 58;
  let depth = 0, speed = 42, target = 132, cuts = 0, state = 'dig', resultT = 0, gapT = 0, scList = [], lastSc = 0, t = 0;
  const nextTarget = () => 118 + randi(0, 22);
  function finishCut(auto) {
    if (state !== 'dig') return;
    const over = depth > target + 18;
    const err = Math.abs(depth - target);
    const sc = over ? 0 : clamp(100 - err * 2.2, 0, 100);
    cuts++; lastSc = sc; scList.push(sc);
    o.hud = '溝槽 ' + Math.min(5, cuts + 1) + '/5 · 完成 ' + sc.toFixed(0) + ' 分';
    if (sc >= 70) { addCombo(); Sfx.good(); FX.text(gx, 150, pick(['精準！', '深度剛好！', '漂亮！']), '#d4ffc4', 22); }
    else { breakCombo(); Sfx.bad(); FX.text(gx, 150, over ? '過頭啦！' : '還差一點…', '#ffb0a0', 22); }
    if (auto) FX.text(gx, 180, '挖穿啦！自動停止', '#ffb0a0', 13);
    FX.burst(gx, surface + depth, ['#ffe16b', '#ffffff', '#9db2c8'], 18, 180);
    FX.shakeIt(7);
    resultT = 0.85;
    state = 'result';
  }
  o.down = (x, y) => { if (state === 'dig') finishCut(false); };
  o.move = () => {};
  o.up = () => {};
  o.key = (k, down) => { if (down && (k === ' ' || k === 'Enter' || k === 'e' || k === 'E')) { if (state === 'dig') finishCut(false); } };
  o.update = (dt) => {
    t += dt;
    if (state === 'dig') {
      depth += speed * dt;
      speed += 7 * dt;
      if (Math.random() < 0.7) FX.burst(gx + rand(-halfW, halfW), surface + depth + 6, ['#ffe16b', '#d6c28a', '#ffffff'], 2, 130);
      if (depth > target + 80) finishCut(true);
      o.hud = '溝槽 ' + Math.min(5, cuts + 1) + '/5 · 深度 ' + Math.round(depth);
    } else if (state === 'result') {
      resultT -= dt;
      if (resultT <= 0) {
        if (cuts >= 5) o.over = true;
        else { state = 'gap'; gapT = 0.55; }
      }
    } else if (state === 'gap') {
      gapT -= dt;
      if (gapT <= 0) {
        depth = 0; speed = 42 + cuts * 7; target = nextTarget(); state = 'dig';
        o.hud = '溝槽 ' + (cuts + 1) + '/5 · 深度 0';
      }
    }
  };
  o.score = () => scList.length ? scList.reduce((a, b) => a + b, 0) / 5 : 0;
  o.draw = () => {
    // frame
    card(206, 120, 548, 370, 'rgba(255,255,255,.55)', INK, 18);
    const x0 = 262, x1 = 698;
    // layers
    fillRR(x0, surface, x1 - x0, layer1, 6, '#ef8a7a', '#a84438', 2.5);
    fillRR(x0, surface + layer1, x1 - x0, layer2, 6, '#76b8ea', '#2f6f9f', 2.5);
    fillRR(x0, surface + layer1 + layer2, x1 - x0, baseBottom - (surface + layer1 + layer2), 6, '#b8c2cc', '#6d7d8c', 2.5);
    ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 22; i++) {
      const yy = surface + 14 + (i * 37) % 280;
      ctx.beginPath(); ctx.arc(x0 + 20 + (i * 71) % 400, yy, 2.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // labels
    text('紅色保護層', x0 + 10, surface + 18, 11, '#7a2a20', 'left', '800');
    text('藍色中間層', x0 + 10, surface + layer1 + 18, 11, '#1d587f', 'left', '800');
    text('灰色基底', x0 + 10, surface + layer1 + layer2 + 20, 11, '#48555f', 'left', '800');
    // target line
    const ty = surface + target;
    ctx.save(); ctx.setLineDash([8, 6]); ctx.strokeStyle = '#2f9e57'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0 + 4, ty); ctx.lineTo(x1 - 4, ty); ctx.stroke(); ctx.restore();
    text('目標深度', x1 - 12, ty - 12, 11, '#2f7a45', 'right', '900');
    // trench cut
    const bottom = surface + depth;
    ctx.save();
    ctx.fillStyle = '#243445';
    ctx.fillRect(gx - halfW, surface, halfW * 2, depth);
    const tg = ctx.createLinearGradient(gx - halfW, 0, gx + halfW, 0);
    tg.addColorStop(0, 'rgba(255,255,255,.18)'); tg.addColorStop(0.5, 'rgba(255,255,255,0)'); tg.addColorStop(1, 'rgba(0,0,0,.22)');
    ctx.fillStyle = tg; ctx.fillRect(gx - halfW, surface, halfW * 2, depth);
    // excavation teeth
    ctx.strokeStyle = '#ffe16b'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const xx = gx - halfW + i * (halfW * 2 / 6);
      ctx.beginPath(); ctx.moveTo(xx, bottom); ctx.lineTo(xx + 7, bottom - 8); ctx.stroke();
    }
    ctx.restore();
    // depth marker
    text(Math.round(depth) + ' px', gx + halfW + 12, bottom - 4, 13, '#26364d', 'left', '900');
    // dig machine
    if (state === 'dig') {
      ctx.save(); ctx.translate(gx, surface + depth);
      fillRR(-26, -44, 52, 34, 8, '#ffd05e', INK, 2.5);
      drawFace(0, -27, 13, 'work');
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(-18, 12); ctx.moveTo(14, -10); ctx.lineTo(18, 12); ctx.stroke();
      ctx.restore();
    }
    // result overlay
    if (state === 'result' || state === 'gap') {
      const col = lastSc >= 70 ? '#2f7a45' : lastSc > 0 ? '#8a6400' : '#b5352b';
      fillRR(360, 96, 240, 44, 14, 'rgba(255,255,255,.94)', col, 3);
      text((lastSc > 0 ? '本溝槽 ' : '這道報廢 ') + Math.round(lastSc) + ' 分', 480, 118, 18, col, 'center', '900');
    }
    // progress
    for (let i = 0; i < 5; i++) {
      const done = i < scList.length;
      ctx.beginPath(); ctx.arc(408 + i * 36, 506, 9, 0, TAU);
      ctx.fillStyle = done ? (scList[i] >= 70 ? '#5bd47e' : scList[i] > 0 ? '#ffd04a' : '#ef6a5f') : '#d7e1ea';
      ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    text('點擊 / 空白鍵：在綠色深度線停下！', 480, 526, 13, INK, 'center', '800');
  };
  return o;
}

/* ---------------- STEP 09 神奇調味師 ---------------- */
function G_implant() {
  const o = { time: 9, over: false, hud: '第 1/3 波' };
  const cols = 6, rows = 4, cw = 74, ch = 62, gap = 7;
  const x0 = 300, y0 = 196;
  let wave = 1, hits = new Array(24).fill(0), open = [], exactTotal = 0, waste = 0, t = 0, waveT = 9;
  let offsetX = 0, busy = 0;
  const beams = [];
  function newWave() {
    hits = new Array(24).fill(0);
    open = [];
    while (open.length < 7) {
      const i = randi(0, 23);
      if (open.indexOf(i) < 0) open.push(i);
    }
    waveT = 9; o.time = 9; o.timeMax = 9;
    busy = 0;
    o.hud = '第 ' + wave + '/3 波';
  }
  function endWave() {
    let exact = 0;
    for (const idx of open) if (hits[idx] === 3) exact++;
    exactTotal += exact;
    if (wave >= 3) { o.over = true; return; }
    wave++;
    newWave();
    FX.text(480, 132, '第 ' + wave + ' 波！', '#fff6b0', 22);
    Sfx.beep(660, 0.12, 'triangle', 0.16, 880);
  }
  newWave();
  const cellAt = (x, y) => {
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const cx = x0 + offsetX + i * (cw + gap), cy = y0 + j * (ch + gap);
        if (x >= cx && x <= cx + cw && y >= cy && y <= cy + ch) return j * cols + i;
      }
    }
    return -1;
  };
  const cellCenter = (idx) => {
    const i = idx % cols, j = Math.floor(idx / cols);
    return { x: x0 + offsetX + i * (cw + gap) + cw / 2, y: y0 + j * (ch + gap) + ch / 2 };
  };
  function shoot(idx) {
    if (idx < 0 || o.over) return;
    const c = cellCenter(idx);
    beams.push({ x1: 236, y1: 330, x2: c.x, y2: c.y, life: 0.22 });
    const isOpen = open.indexOf(idx) >= 0;
    if (!isOpen) {
      waste++;
      FX.burst(c.x, c.y, ['#ff8a7a', '#ffd1c8'], 10, 140);
      FX.text(c.x, c.y - 22, '浪費！', '#ffb0a0', 15);
      breakCombo(); Sfx.bad();
    } else {
      hits[idx]++;
      if (hits[idx] === 3) {
        addCombo(); Sfx.good();
        FX.burst(c.x, c.y, ['#ffe16b', '#b8f0ff', '#ffffff'], 12, 150, 'spark');
        FX.text(c.x, c.y - 22, '剛好！', '#fff6b0', 15);
      } else if (hits[idx] > 3) {
        waste++;
        FX.text(c.x, c.y - 22, '過量！', '#ffb0a0', 16);
        breakCombo(); Sfx.bad();
      } else {
        Sfx.zap();
        FX.burst(c.x, c.y, ['#9fe3ff'], 4, 80);
      }
    }
    o.hud = '第' + wave + '/3波 · 浪費' + waste;
  }
  o.down = (x, y) => { if (busy <= 0) shoot(cellAt(x, y)); };
  o.move = () => {};
  o.up = () => {};
  o.key = (k, down) => {
    if (!down) return;
    if (k === '1') { let n = 0; for (let i = 0; i < 24; i++) if (open.indexOf(i) >= 0) { shoot(i); if (++n >= 1) break; } }
    if (k === ' ' || k === 'Enter') {
      // 空白鍵自動打第一個還沒滿的開窗格
      let target = -1;
      for (const idx of open) if (hits[idx] < 3) { target = idx; break; }
      if (target >= 0) shoot(target);
    }
  };
  o.onTimeout = () => { if (busy <= 0) endWave(); };
  o.update = (dt) => {
    t += dt;
    waveT -= dt;
    offsetX = Math.sin(t * 1.7) * 8;
    for (let i = beams.length - 1; i >= 0; i--) { beams[i].life -= dt; if (beams[i].life <= 0) beams.splice(i, 1); }
    if (Math.random() < 0.25) {
      const c = cellCenter(randi(0, 23));
      FX.burst(c.x, c.y, ['#b8f0ff'], 1, 30);
    }
    if (busy > 0) busy -= dt;
  };
  o.score = () => clamp((exactTotal - waste * 0.3) / 21 * 100, 0, 100);
  o.draw = () => {
    // emitter
    fillRR(196, 150, 82, 340, 20, '#7c8ea5', INK, 3);
    fillRR(210, 182, 54, 56, 12, '#b9e4ff', INK, 2);
    drawFace(237, 210, 17, 'happy');
    ctx.save(); ctx.translate(237, 300); ctx.rotate(Math.sin(t * 2) * 0.08);
    fillRR(-23, -30, 46, 70, 12, '#ffd05e', INK, 3);
    ctx.fillStyle = '#4aa3e8'; ctx.beginPath(); ctx.arc(0, 40, 15, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    text('能量發射器', 237, 512, 11, '#41586f', 'center', '800');

    // table
    fillRR(276 + offsetX, 174, 506, 296, 20, 'rgba(255,255,255,.5)', '#6d8094', 2.5);
    // cells
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const idx = j * cols + i;
        const cx = x0 + offsetX + i * (cw + gap), cy = y0 + j * (ch + gap);
        const isOpen = open.indexOf(idx) >= 0;
        const h = hits[idx];
        if (isOpen) {
          const good = h === 3;
          const over = h > 3;
          fillRR(cx, cy, cw, ch, 10, over ? '#ffd0c8' : good ? '#d8ffe2' : '#ffffff', over ? '#c84b4b' : good ? '#2f9e57' : '#4f89b5', 2.5);
          text('開窗', cx + cw / 2, cy + 15, 10, over ? '#b5352b' : '#2f6f9f', 'center', '800');
          for (let k = 0; k < 3; k++) {
            ctx.beginPath(); ctx.arc(cx + cw / 2 - 18 + k * 18, cy + ch - 17, 5.5, 0, TAU);
            ctx.fillStyle = k < Math.min(3, h) ? (over ? '#e85252' : '#2f9e57') : '#dbe5ee'; ctx.fill();
            ctx.strokeStyle = '#6d8094'; ctx.lineWidth = 1.5; ctx.stroke();
          }
          if (over) text('+' + (h - 3), cx + cw - 9, cy + ch - 16, 9, '#c84b4b', 'center', '900');
        } else {
          fillRR(cx, cy, cw, ch, 10, '#ef8a7a', '#a84438', 2.5);
          ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = '#7a2a20'; ctx.lineWidth = 1.5;
          for (let k = -2; k <= 2; k++) {
            ctx.beginPath(); ctx.moveTo(cx + 8, cy + 24 + k * 10); ctx.lineTo(cx + cw - 8, cy + 16 + k * 10); ctx.stroke();
          }
          ctx.restore();
          text('保護層', cx + cw / 2, cy + ch / 2, 10, '#7a2a20', 'center', '800');
        }
      }
    }
    // beams
    for (const b of beams) {
      const a = clamp(b.life / 0.22, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.strokeStyle = '#bff0ff'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(lerp(b.x1, b.x2, 1 - a), lerp(b.y1, b.y2, 1 - a));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(lerp(b.x1, b.x2, 1 - a), lerp(b.y1, b.y2, 1 - a));
      ctx.stroke(); ctx.restore();
    }
    // info
    fillRR(802, 150, 130, 110, 14, 'rgba(255,255,255,.9)', INK, 2.5);
    text('第 ' + wave + ' / 3 波', 867, 170, 14, INK, 'center', '900');
    text('開窗 ' + open.length, 867, 196, 12, '#2f6f9f', 'center', '700');
    text('剛好 ' + exactTotal, 867, 218, 12, '#2f7a45', 'center', '800');
    text('浪費 ' + waste, 867, 240, 12, waste ? '#c84b4b' : '#6a7f93', 'center', '800');
    text('點擊白色開窗格，每格剛好 3 發！', 480, 518, 13, INK, 'center', '800');
    text('紅色保護層別打喔', 480, 534, 10, '#7a2a20', 'center', '600');
  };
  return o;
}

/* ---------------- STEP 10 找碴大師 ---------------- */
function G_inspect() {
  const o = { time: 25, over: false, hud: '缺陷 0/8' };
  const cx = 480, cy = 316, R = 208, N = 11;
  const span = 372, step = span / N;
  const dies = [];
  const types = ['particle', 'scratch', 'discolor', 'missing'];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = cx - span / 2 + (i + 0.5) * step;
      const y = cy - span / 2 + (j + 0.5) * step;
      if (Math.hypot(x - cx, y - cy) < R * 0.94) {
        dies.push({ x, y, i, j, defect: null, found: false, wrong: 0, seed: Math.random() });
      }
    }
  }
  const defectIdx = [];
  while (defectIdx.length < 8) {
    const k = randi(0, dies.length - 1);
    if (defectIdx.indexOf(k) < 0) defectIdx.push(k);
  }
  defectIdx.forEach((k, n) => { dies[k].defect = types[n % 4]; });
  let found = 0, mistakes = 0, t = 0, doneT = 0;
  let mx = 480, my = 316, lensOn = false, press = null;
  function dieAt(x, y) {
    let best = null, bd = 1e9;
    for (const d of dies) {
      const dd = dist(x, y, d.x, d.y);
      if (dd < bd && dd <= step * 0.82) { bd = dd; best = d; }
    }
    return best;
  }
  function inspectAt(x, y) {
    const d = dieAt(x, y);
    if (!d || d.found) return;
    if (d.defect) {
      d.found = true; found++;
      addCombo(); Sfx.good();
      FX.burst(d.x, d.y, ['#8dffa8', '#ffffff', '#ffe16b'], 14, 150, 'star');
      FX.text(d.x, d.y - 22, pick(['抓到！', '缺陷！', 'GOOD！']), '#d4ffc4', 17);
      o.hud = '缺陷 ' + found + '/8';
      if (found >= 8) { FX.flash('200,255,210'); Sfx.perfect(); }
    } else {
      d.wrong = 0.7; mistakes++;
      breakCombo(); Sfx.bad(); FX.shakeIt(5);
      FX.text(d.x, d.y - 22, '這是好的！', '#ffb0a0', 16);
      o.hud = '缺陷 ' + found + '/8 · 誤判 ' + mistakes;
    }
  }
  o.down = (x, y) => {
    if (o.over) return;
    lensOn = true; mx = x; my = y;
    press = { x, y, moved: false };
  };
  o.move = (x, y) => {
    lensOn = true; mx = x; my = y;
    if (press && dist(x, y, press.x, press.y) > 8) press.moved = true;
  };
  o.up = () => {
    const pr = press;
    press = null;
    if (!pr || pr.moved || o.over) return;
    inspectAt(pr.x, pr.y);
  };
  o.key = () => {};
  o.update = (dt) => {
    t += dt;
    for (const d of dies) if (d.wrong > 0) d.wrong -= dt;
    if (found >= 8) { doneT += dt; if (doneT > 0.8) o.over = true; }
  };
  o.score = () => clamp(found / 8 * 100 - mistakes * 8, 0, 100);
  function drawDie(d, x, y, size, showFound) {
    const def = d.defect;
    const bg = ctx.createLinearGradient(x - size / 2, y - size / 2, x + size / 2, y + size / 2);
    if (def === 'discolor') { bg.addColorStop(0, '#b58ae0'); bg.addColorStop(1, '#7d4bb5'); }
    else { bg.addColorStop(0, '#4c87b3'); bg.addColorStop(1, '#24506f'); }
    fillRR(x - size / 2, y - size / 2, size, size, Math.max(2, size * 0.12), bg, '#1e3d55', Math.max(1, size * 0.045));
    ctx.save(); ctx.globalAlpha = 0.8;
    if (def !== 'missing') {
      ctx.strokeStyle = '#ffd86b'; ctx.lineWidth = Math.max(1, size * 0.05);
      ctx.beginPath();
      ctx.moveTo(x - size * 0.24, y + size * 0.2);
      ctx.lineTo(x - size * 0.05, y + size * 0.2);
      ctx.lineTo(x + size * 0.12, y - size * 0.15);
      ctx.lineTo(x + size * 0.3, y - size * 0.15);
      ctx.stroke();
    }
    if (def === 'particle') {
      ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.arc(x + size * 0.16, y - size * 0.1, Math.max(1.4, size * 0.08), 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(x + size * 0.13, y - size * 0.13, size * 0.025, 0, TAU); ctx.fill();
    } else if (def === 'scratch') {
      ctx.strokeStyle = '#ffd0d0'; ctx.lineWidth = Math.max(1, size * 0.055);
      ctx.beginPath(); ctx.moveTo(x - size * 0.28, y + size * 0.28); ctx.lineTo(x + size * 0.25, y - size * 0.27); ctx.stroke();
    }
    ctx.restore();
    if (d.wrong > 0) {
      ctx.strokeStyle = '#ff5252'; ctx.lineWidth = Math.max(2, size * 0.1);
      ctx.beginPath(); ctx.moveTo(x - size * 0.23, y - size * 0.23); ctx.lineTo(x + size * 0.23, y + size * 0.23); ctx.moveTo(x + size * 0.23, y - size * 0.23); ctx.lineTo(x - size * 0.23, y + size * 0.23); ctx.stroke();
    }
    if (showFound && d.found) {
      ctx.strokeStyle = '#6dff92'; ctx.lineWidth = Math.max(2, size * 0.1);
      ctx.beginPath(); ctx.moveTo(x - size * 0.22, y); ctx.lineTo(x - size * 0.04, y + size * 0.2); ctx.lineTo(x + size * 0.26, y - size * 0.2); ctx.stroke();
    }
  }
  o.draw = () => {
    drawWafer(cx, cy, R, { dies: false, bg: '#eef7ff' });
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.96, 0, TAU); ctx.clip();
    for (const d of dies) drawDie(d, d.x, d.y, step * 0.84, true);
    ctx.restore();
    // info
    fillRR(48, 88, 184, 74, 14, 'rgba(255,255,255,.92)', INK, 2.5);
    text('放大鏡 2.2×', 64, 106, 12, '#41586f', 'left', '800');
    text('缺陷 ' + found + ' / 8', 64, 130, 16, '#2f7a45', 'left', '900');
    text('誤判 ' + mistakes + ' 次', 64, 150, 11, mistakes ? '#c84b4b' : '#6a7f93', 'left', '700');
    fillRR(730, 88, 182, 74, 14, 'rgba(255,255,255,.92)', INK, 2.5);
    text('找什麼？', 748, 106, 12, '#41586f', 'left', '800');
    text('黑點・刮痕・變色・缺線', 748, 128, 11, INK, 'left', '700');
    text('點錯扣 8 分', 748, 148, 10, '#c84b4b', 'left', '700');
    // lens
    if (lensOn) {
      const lensX = mx, lensY = Math.max(150, my - 88);
      const nearDie = dieAt(mx, my);
      ctx.save();
      ctx.strokeStyle = 'rgba(43,58,85,.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(lensX, lensY); ctx.stroke();
      ctx.beginPath(); ctx.arc(lensX, lensY, 58, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
      ctx.clip();
      if (nearDie) {
        drawDie(nearDie, lensX, lensY, step * 0.84 * 2.2, true);
      } else {
        text('移動放大鏡…', lensX, lensY, 11, '#7b8ea1', 'center', '700');
      }
      ctx.restore();
      ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(lensX, lensY, 58, 0, TAU); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lensX, lensY, 58, 0, TAU); ctx.stroke(); ctx.restore();
      if (nearDie) {
        ctx.save(); ctx.strokeStyle = 'rgba(255,220,90,.8)'; ctx.lineWidth = 2;
        ctx.strokeRect(mx - step * 0.46, my - step * 0.46, step * 0.92, step * 0.92); ctx.restore();
      }
    } else {
      text('移動滑鼠 / 手指，放大鏡就會出現', 480, 96, 11, '#5d7187', 'center', '700');
    }
    text('移動滑鼠 / 手指找出 8 顆缺陷晶粒', 480, 526, 12, INK, 'center', '800');
  };
  return o;
}

/* ---------------- STEP 11 精準切切樂 ---------------- */
function G_dicing() {
  const o = { time: null, over: false, hud: '切割 1/5' };
  const waferCX = 560, waferCY = 300, waferR = 212;
  const startX = 372, endX = 752;
  let cut = 0, bx = startX, by = 300, vy = 0, desiredY = 300, slope = 0.06, baseY = 300;
  let hitT = 0, totalT = 0, cutScores = [], trail = [], state = 'run', gapT = 0, t = 0;
  let vib = 0, vibWarn = false, vibDone = false, cutT = 0;
  function newCut() {
    cut++;
    baseY = 300 + rand(-26, 26);
    slope = rand(-0.13, 0.13);
    bx = startX; desiredY = baseY; by = baseY; vy = 0;
    hitT = 0; totalT = 0; trail = []; state = 'run'; cutT = 0; vib = 0; vibWarn = false; vibDone = false;
    o.hud = '切割 ' + cut + '/5';
  }
  const targetAt = (x) => baseY + (x - startX) * slope;
  o.down = (x, y) => { desiredY = y; };
  o.move = (x, y) => { desiredY = y; };
  o.up = () => {};
  o.key = (k, down) => {
    if (!down) return;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') desiredY -= 22;
    if (k === 'ArrowDown' || k === 's' || k === 'S') desiredY += 22;
  };
  o.update = (dt) => {
    t += dt;
    if (state === 'gap') {
      gapT -= dt;
      if (gapT <= 0) newCut();
      return;
    }
    cutT += dt;
    if (cutT > 1.15 && !vibWarn) { vibWarn = true; FX.text(bx, 160, '⚠ 設備準備震動！', '#ffb060', 14); Sfx.warn(); }
    if (cutT > 1.75 && !vibDone) { vibDone = true; vib = rand(-110, 110); FX.text(bx, 180, '震動！', '#ffb060', 16); }
    vib *= Math.pow(0.12, dt);
    const pull = (desiredY - by) * 9;
    vy += pull * dt;
    vy *= Math.pow(0.06, dt);
    by += (vy + vib) * dt;
    by = clamp(by, 150, 470);
    bx += (178 + cut * 21) * dt;
    const ty = targetAt(bx);
    const err = Math.abs(by - ty);
    totalT += dt;
    if (err <= 7) hitT += dt;
    trail.push({ x: bx, y: by, good: err <= 7 });
    if (trail.length > 90) trail.shift();
    o.hud = '切割 ' + cut + '/5 · 命中 ' + Math.round(hitT / Math.max(0.01, totalT) * 100) + '%';
    if (bx >= endX) {
      const rate = clamp(hitT / Math.max(0.01, totalT) * 100, 0, 100);
      cutScores.push(rate);
      if (rate >= 70) { addCombo(); Sfx.good(); FX.text(waferCX, 130, '命中 ' + Math.round(rate) + '%！', '#d4ffc4', 20); }
      else { breakCombo(); Sfx.bad(); FX.text(waferCX, 130, '歪了… ' + Math.round(rate) + '%', '#ffb0a0', 20); }
      FX.burst(endX, targetAt(endX), ['#ffe16b', '#ffffff'], 12, 140, 'spark');
      if (cut >= 5) { o.over = true; }
      else { state = 'gap'; gapT = 0.5; }
    }
  };
  o.score = () => cutScores.length ? cutScores.reduce((a, b) => a + b, 0) / 5 : 0;
  o.draw = () => {
    drawWafer(waferCX, waferCY, waferR, { dies: true, grid: 13, dieAlpha: 0.36, bg: '#eef7ff', rot: 0.02 });
    // scribe lines of previous cuts
    ctx.save(); ctx.globalAlpha = 0.45; ctx.strokeStyle = '#3d6d52'; ctx.lineWidth = 2;
    for (let i = 0; i < cut - 1; i++) {
      const yy = 300 + (i - 2) * 34;
      ctx.beginPath(); ctx.moveTo(waferCX - 150, yy - 60); ctx.lineTo(waferCX + 150, yy + 40); ctx.stroke();
    }
    ctx.restore();
    if (state === 'run') {
      // cut line
      ctx.save(); ctx.setLineDash([9, 7]); ctx.strokeStyle = '#ffd53d'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(startX, targetAt(startX)); ctx.lineTo(endX, targetAt(endX)); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      // trail
      for (const p of trail) {
        ctx.fillStyle = p.good ? 'rgba(45,90,60,.55)' : 'rgba(220,70,60,.75)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.good ? 3 : 4, 0, TAU); ctx.fill();
      }
      // blade
      ctx.save(); ctx.translate(bx, by);
      ctx.fillStyle = 'rgba(20,35,55,.18)'; ctx.beginPath(); ctx.ellipse(2, 16, 28, 9, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.rotate(t * 22);
      ctx.fillStyle = '#c9d7e5'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * TAU, rr = i % 2 ? 33 : 25;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fillStyle = '#8fd9ff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      drawFace(0, 0, 13, 'work');
      ctx.restore();
      // guidance
      text('沿著黃色切割線前進', waferCX, 100, 13, '#6b5a1e', 'center', '800');
      text('差 ' + Math.round(Math.abs(by - targetAt(bx))) + ' px', bx + 42, by - 26, 12, Math.abs(by - targetAt(bx)) < 7 ? '#2f7a45' : '#b5352b', 'left', '900');
    } else if (state === 'gap') {
      text('換下一刀…', waferCX, 100, 16, INK, 'center', '800');
    }
    // progress dots
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.arc(436 + i * 30, 514, 8, 0, TAU);
      ctx.fillStyle = i < cutScores.length ? (cutScores[i] >= 70 ? '#5bd47e' : cutScores[i] >= 40 ? '#ffd04a' : '#ef6a5f') : '#d7e1ea';
      ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    text('上下移動滑鼠 / 手指 / ↑↓ 控制刀片', 480, 528, 11, '#41586f', 'center', '700');
  };
  return o;
}

/* ---------------- STEP 12 晶片出貨大考驗 ---------------- */
function G_package() {
  const o = { time: null, over: false, hud: '第 1/14 顆' };
  let idx = 0, correct = 0, wrong = 0, phase = 'judge', timer = 4.6, limit = 4.6;
  let chip = null, flyT = 0, flyPass = true, feedback = null, feedbackT = 0, doneT = 0;
  const boxX = 106, boxY = 420, binX = 402, binY = 420;
  function makeChip() {
    let v = rand(3.25, 3.36), le = rand(10, 34), te = rand(42, 72), bad = Math.random() < 0.45;
    let why = '';
    if (bad) {
      const k = randi(0, 2);
      if (k === 0) { v = Math.random() < 0.5 ? rand(3.08, 3.185) : rand(3.415, 3.49); why = '電壓超規'; }
      else if (k === 1) { le = rand(52, 68); why = '漏電流超規'; }
      else { te = rand(87, 98); why = '溫度超規'; }
    }
    const badNow = v < 3.2 || v > 3.4 || le > 50 || te > 85;
    return { v, le: Math.round(le), te: Math.round(te), bad: badNow, why: why || '規格正常' };
  }
  function nextChip() {
    chip = makeChip();
    phase = 'judge';
    limit = lerp(4.6, 1.8, idx / 13);
    timer = limit;
    feedback = null;
    o.hud = '第 ' + (idx + 1) + '/14 顆';
  }
  function resolve(isPass, timeout) {
    if (phase !== 'judge' || !chip) return;
    const right = !timeout && (isPass !== chip.bad);
    if (right) { correct++; addCombo(); Sfx.good(); } else { wrong++; breakCombo(); Sfx.bad(); }
    feedback = {
      right, pass: isPass, timeout: !!timeout, bad: chip.bad, why: chip.why,
      text: timeout ? '太慢了！' : right ? '判斷正確！' : '看錯了！'
    };
    feedbackT = 0;
    phase = 'fly'; flyT = 0; flyPass = isPass;
    Sfx.beep(isPass ? 620 : 260, 0.09, 'square', 0.12, isPass ? 880 : 180);
  }
  function advance() {
    idx++;
    if (idx >= 14) {
      o.over = true;
      o.hud = '測試完成';
      return;
    }
    nextChip();
  }
  nextChip();
  o.down = () => {};
  o.move = () => {};
  o.up = () => {};
  o.key = (k, down) => {
    if (!down || phase !== 'judge') return;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') resolve(true, false);
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') resolve(false, false);
  };
  o.update = (dt) => {
    if (phase === 'judge') {
      timer -= dt;
      if (timer <= 0) resolve(false, true);
    } else if (phase === 'fly') {
      flyT += dt;
      feedbackT += dt;
      if (flyT > 0.6) { advance(); }
    }
    if (o.over && doneT === 0) doneT = 0.001;
  };
  o.score = () => clamp(correct / 14 * 100, 0, 100);
  function drawChipShape(x, y, w, h, c) {
    ctx.save(); ctx.translate(x, y);
    fillRR(-w / 2, -h / 2, w, h, 7, '#3b4e6b', INK, 2.5);
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, '#9fd8ff'); g.addColorStop(1, '#3a87bd');
    fillRR(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 4, g, '#204b68', 1.5);
    ctx.fillStyle = '#ffd86b';
    ctx.fillRect(-w * 0.16, -h * 0.22, w * 0.32, h * 0.06);
    ctx.fillRect(-w * 0.04, -h * 0.22, w * 0.06, h * 0.44);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#c9b27a';
      ctx.fillRect(-w / 2 - 5, -h * 0.28 + i * h * 0.26, 5, h * 0.13);
      ctx.fillRect(w / 2, -h * 0.28 + i * h * 0.26, 5, h * 0.13);
    }
    drawFace(0, h * 0.12, w * 0.22, 'happy');
    ctx.restore();
  }
  o.draw = () => {
    // conveyor
    fillRR(60, 296, 420, 26, 10, '#7d8fa4', INK, 2.5);
    ctx.save(); for (let i = 0; i < 9; i++) { ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(78 + i * 44 + (sceneT * 30 % 44), 302, 16, 4); } ctx.restore();
    // probe
    fillRR(128, 128, 24, 150, 8, '#6b7f96', INK, 2.5);
    fillRR(96, 108, 90, 42, 12, '#c6d6e5', INK, 2.5);
    text('測試探針台', 141, 268, 10, '#41586f', 'center', '700');
    drawFace(141, 148, 11, 'work');
    // box & bin
    const bg = ctx.createLinearGradient(boxX - 54, boxY - 40, boxX + 54, boxY + 40);
    bg.addColorStop(0, '#e2b877'); bg.addColorStop(1, '#b8833e');
    fillRR(boxX - 58, boxY - 44, 116, 88, 10, bg, INK, 3);
    text('出貨箱', boxX, boxY + 8, 14, '#5c3e16', 'center', '900');
    ctx.strokeStyle = '#8a6235'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(boxX, boxY - 44); ctx.lineTo(boxX, boxY + 44); ctx.stroke();
    fillRR(binX - 54, binY - 42, 108, 84, 12, '#9aa6b2', INK, 3);
    text('報廢桶', binX, binY + 8, 13, '#394653', 'center', '900');
    ctx.strokeStyle = '#56616d'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(binX - 34, binY - 20 + i * 16); ctx.lineTo(binX + 34, binY - 20 + i * 16); ctx.stroke(); }
    // chip
    if (chip && (phase === 'judge' || phase === 'fly')) {
      let x = 340, y = 236, rot = 0;
      if (phase === 'fly') {
        const k = clamp(flyT / 0.6, 0, 1);
        const destX = flyPass ? boxX : binX, destY = flyPass ? boxY - 18 : binY - 16;
        x = lerp(340, destX, easeOut(k));
        y = lerp(236, destY, easeOut(k)) - Math.sin(k * Math.PI) * 90;
        rot = k * 7;
      } else {
        y = 236 + Math.sin(sceneT * 3) * 4;
      }
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      drawChipShape(0, 0, 84, 64, chip);
      ctx.restore();
      if (phase === 'judge') {
        text('DIE #' + (idx + 1), 340, 170, 13, '#41586f', 'center', '800');
      }
    }
    // feedback
    if (feedback) {
      const col = feedback.right ? '#2f7a45' : '#b5352b';
      fillRR(230, 100, 250, 60, 14, 'rgba(255,255,255,.95)', col, 2.5);
      text(feedback.text, 355, 120, 16, col, 'center', '900');
      text((feedback.bad ? '不合格' : '合格') + '：' + feedback.why, 355, 143, 11, '#5d7187', 'center', '700');
    }
    // info panel
    card(560, 92, 348, 298, 'rgba(255,255,255,.95)', INK, 18);
    text('晶片規格檢查', 734, 116, 18, INK, 'center', '900');
    text('合格規格', 734, 140, 11, '#6a7f93', 'center', '700');
    const rows = [
      { name: '電壓', val: chip ? chip.v.toFixed(2) + ' V' : '--', ok: chip && chip.v >= 3.2 && chip.v <= 3.4, spec: '3.20 ～ 3.40 V' },
      { name: '漏電流', val: chip ? chip.le + ' µA' : '--', ok: chip && chip.le <= 50, spec: '≤ 50 µA' },
      { name: '溫度', val: chip ? chip.te + ' °C' : '--', ok: chip && chip.te <= 85, spec: '≤ 85 °C' }
    ];
    rows.forEach((r, i) => {
      const y = 172 + i * 62;
      fillRR(586, y, 296, 52, 12, r.ok ? '#f1fff5' : '#fff1ef', r.ok ? '#7fd096' : '#eaa59c', 2);
      text(r.name, 604, y + 16, 13, '#41586f', 'left', '800');
      text(r.spec, 604, y + 36, 10, '#7a8fa2', 'left', '600');
      text(r.val, 864, y + 25, 23, r.ok ? '#2f7a45' : '#b5352b', 'right', '900');
    });
    // timer bar
    const ratio = phase === 'judge' ? clamp(timer / Math.max(0.1, limit), 0, 1) : 0;
    fillRR(586, 358, 296, 10, 5, '#e1e9f1');
    fillRR(586, 358, 296 * ratio, 10, 5, ratio < 0.28 ? '#e85252' : '#2f9fd8');
    text(phase === 'judge' ? '剩餘 ' + timer.toFixed(1) + ' 秒' : '搬運中…', 734, 380, 11, '#5d7187', 'center', '700');
    // buttons
    button('pass', 560, 414, 164, 64, 'PASS ✓', () => { if (phase === 'judge') resolve(true, false); }, { color: 'green', size: 20, radius: 16, disabled: phase !== 'judge' });
    button('fail', 744, 414, 164, 64, 'FAIL ✗', () => { if (phase === 'judge') resolve(false, false); }, { color: 'red', size: 20, radius: 16, disabled: phase !== 'judge' });
    text('→ PASS　·　← FAIL', 734, 496, 12, '#41586f', 'center', '800');
    text('出貨 ' + correct + '　報廢 ' + wrong + '　· 正確判斷 ' + correct + '/14', 480, 520, 12, INK, 'center', '800');
  };
  return o;
}

/* ---------------- LEVEL DATA ---------------- */
const LEVELS = [
  {
    name: '沙子大掃除', icon: '🏜️', real: '矽砂提煉', en: 'Sand Purification', stage: 1, mini: 'flame',
    goal: '20 秒內點掉 24 顆生氣雜質，把沙子純化成電子級材料！點到好沙子會扣 4 分。',
    how: '用滑鼠或手指點擊畫面上的雜質。雜質會慢慢亂跑，動作要快！',
    knowledge: '石英砂（SiO₂）先與碳在電弧爐中還原成冶金級矽，再經西門子法等化學純化，製成電子級多晶矽。純度可達 99.999999999%（11 個 9）。',
    create: G_purify
  },
  {
    name: '神奇熔爐', icon: '🔥', real: '柴氏長晶法', en: 'Czochralski Growth', stage: 1, mini: 'flame',
    goal: '16 秒內讓拉速指針盡量待在綠色安全區間，長出一根粗細均勻的單晶矽棒。',
    how: '按住滑鼠／手指／空白鍵加速，放開減速。指針太低就加速，太高就放開。',
    knowledge: '柴氏長晶法把晶種浸入約 1420°C 的熔融矽，一邊旋轉一邊緩慢上拉，長成單晶矽棒。拉速會影響晶棒直徑：太快變細，太慢變粗。',
    create: G_crystal
  },
  {
    name: '切切樂', icon: '🪚', real: '晶圓切片', en: 'Wafer Slicing', stage: 1, mini: 'wafer',
    goal: '把晶棒切成 8 片晶圓。每片厚度越接近 56 px 分數越高，太厚太薄都不行！',
    how: '晶棒會持續送料。在厚度標記接近綠色目標線時點擊或按空白鍵切下。',
    knowledge: '使用鑽石線鋸將晶棒切成薄片。12 吋晶圓厚度約 775 µm，厚度不均會影響後續製程與良率。',
    create: G_slice
  },
  {
    name: '晶圓美容師', icon: '✨', real: '研磨與拋光', en: 'Grinding & CMP', stage: 1, mini: 'gear',
    goal: '16 秒內把晶圓表面的粗糙斑點全部磨亮。平坦面積越高，分數越高！',
    how: '按住研磨墊並拖動。原地不動沒有效果，要來回移動才能磨平。',
    knowledge: '先研磨去除切割損傷層，再透過化學機械研磨（CMP）把表面磨成平坦鏡面。表面夠平，後續微影圖案才印得準。',
    create: G_polish
  },
  {
    name: '烤箱溫度大挑戰', icon: '🌡️', real: '氧化與薄膜沉積', en: 'Oxidation & Deposition', stage: 2, mini: 'flame',
    goal: '18 秒內讓烤箱三個區域都維持在 970〜1030°C。三區達標時間越長越好！',
    how: '點擊烤箱區域，或按鍵盤 1、2、3 加熱，每次 +28°C。小心冷氣流偷襲！',
    knowledge: '高溫氧氣可使矽表面長出二氧化矽絕緣層；CVD 則利用氣體反應沉積薄膜。溫度均勻才能讓整片晶圓的膜厚一致。',
    create: G_thermal
  },
  {
    name: '均勻抹醬大作戰', icon: '💧', real: '光阻塗佈', en: 'Photoresist Coating', stage: 2, mini: 'drop',
    goal: '先對準晶圓中心滴下光阻，再於 8 秒內把轉速維持在 2600〜3400 rpm。',
    how: '第一階段點擊滴下；第二階段快速連點提高轉速。轉速會自然下降，要持續補！',
    knowledge: '將液態光阻滴在晶圓中心，再以每分鐘數千轉高速旋轉，靠離心力讓液體均勻分布成薄膜。轉速決定膜厚。',
    create: G_coating
  },
  {
    name: '印花大師', icon: '🔦', real: '光刻曝光', en: 'Photolithography', stage: 2, mini: 'bolt',
    goal: '依序對準三層圖案並曝光。對準誤差越小，每層分數越高！',
    how: '拖曳紫色光罩或按方向鍵移動（Shift 精細調整）。對準後按 ⚡曝光 或 Enter。',
    knowledge: '透過光罩使用 DUV／EUV 紫外光，把電路圖案轉印到光阻上。每一層都需要精準對準，誤差可能只有幾奈米。',
    create: G_exposure
  },
  {
    name: '挖洞高手', icon: '🫧', real: '蝕刻', en: 'Etching', stage: 2, mini: 'bolt',
    goal: '精準挖出 5 道溝槽。挖到綠色目標深度線就停手，過頭這道就報廢！',
    how: '溝槽會自動往下挖，速度越來越快。看準綠色深度線，點擊或按空白鍵停止。',
    knowledge: '使用化學藥液或電漿移除沒有受到光阻保護的材料。蝕刻深度必須精準控制，太深或太淺都會影響元件。',
    create: G_etch
  },
  {
    name: '神奇調味師', icon: '⚡', real: '離子植入', en: 'Ion Implantation', stage: 2, mini: 'bolt',
    goal: '3 波挑戰，每波 9 秒。讓每個白色開窗格剛好被打中 3 發，別浪費能量！',
    how: '點擊白色開窗格發射光束。打中紅色保護層或超過 3 發都會浪費分數。',
    knowledge: '將硼、磷等離子加速後打進矽晶格，改變局部導電特性。劑量必須恰到好處，過多或不足都會讓晶片特性跑掉。',
    create: G_implant
  },
  {
    name: '找碴大師', icon: '🔍', real: '晶圓檢測', en: 'Wafer Inspection', stage: 2, mini: 'wafer',
    goal: '25 秒內在晶圓上找出 8 顆缺陷晶粒。點錯會扣 8 分，看清楚再點！',
    how: '移動放大鏡觀察晶粒，點擊可疑的晶粒。缺陷可能是黑點、刮痕、變色或缺少金色線路。',
    knowledge: '利用光學或電子束設備掃描晶圓，尋找微粒、刮傷、圖案缺陷，並進行晶圓電性測試，及早攔截不良品。',
    create: G_inspect
  },
  {
    name: '精準切切樂', icon: '🔪', real: '晶圓切割', en: 'Wafer Dicing', stage: 3, mini: 'gear',
    goal: '沿著黃色切割線切完 5 刀。刀片落在 7 px 內都算命中，平均命中率越高越好！',
    how: '上下移動滑鼠／手指，或用 ↑↓ 控制刀片。刀片有慣性，還會遇到設備震動。',
    knowledge: '使用鑽石刀片或雷射沿著晶粒之間的切割道（Scribe Line），把晶圓切成獨立晶粒（Die）。偏移會切壞晶粒。',
    create: G_dicing
  },
  {
    name: '晶片出貨大考驗', icon: '📦', real: '封裝與測試', en: 'Packaging & Final Test', stage: 3, mini: 'chip',
    goal: '幫 14 顆晶片做最終判斷。電壓 3.20〜3.40V、漏電流 ≤50µA、溫度 ≤85°C 才能 PASS。',
    how: '按 → 或 PASS 按鈕讓合格品出貨；按 ← 或 FAIL 按鈕把不良品報廢。時間會越來越短！',
    knowledge: '將晶粒黏到基板、進行打線或覆晶、封膠成為 IC，再進行最終測試（FT）。只有符合規格的良品才能出貨。',
    create: G_package
  }
];

/* ---------------- input ---------------- */
function onDown(x, y) {
  if (hitButtons(x, y)) return;
  if (scene === 'TITLE') return;
  if (scene === 'MAP') { mapHit(x, y); return; }
  if (scene === 'BRIEFING') return;
  if (scene === 'RESULT' || scene === 'FINAL') return;
  if (scene === 'PLAY' && play) {
    if (play.paused || play.phase === 'prep') return;
    if (play.phase === 'walk') {
      const onStation = x > 350 && x < 610 && y > 150 && y < 370;
      play.chef.tx = onStation ? 480 : clamp(x, 70, 890);
      play.chef.ty = onStation ? 340 : clamp(y, 128, 505);
      return;
    }
    if (play.phase === 'game' && play.level && !play.level.over && play.level.down) play.level.down(x, y);
  }
}
function onMove(x, y) {
  if (scene === 'PLAY' && play && !play.paused) {
    if (play.phase === 'walk') {
      // 觸控拖曳也能移動
      if (pointer.down) {
        play.chef.tx = clamp(x, 70, 890);
        play.chef.ty = clamp(y, 128, 505);
      }
    } else if (play.phase === 'game' && play.level && play.level.move) play.level.move(x, y);
  }
}
function onUp(x, y) {
  if (scene === 'PLAY' && play && !play.paused && play.phase === 'game' && play.level && play.level.up) play.level.up(x, y);
}
function escapeAction() {
  if (scene === 'TITLE') return;
  if (scene === 'MAP') { Sfx.click(); goScene('TITLE'); return; }
  if (scene === 'BRIEFING') { Sfx.click(); backToMap(); return; }
  if (scene === 'PLAY') { Sfx.click(); togglePause(); return; }
  if (scene === 'RESULT') { Sfx.click(); backToMap(); return; }
  if (scene === 'FINAL') { Sfx.click(); backToMap(); return; }
}
function handleKey(k, down) {
  if (scene === 'TITLE') {
    if (down && (k === 'Enter' || k === ' ')) { Sfx.click(); goScene('MAP'); }
  } else if (scene === 'MAP') {
    if (down && k === 'Enter') { Sfx.click(); startBriefing(allDone() ? 11 : nextUnfinished()); }
  } else if (scene === 'BRIEFING') {
    if (down && k === 'Enter') { Sfx.click(); startLevel(selectedIdx); }
  } else if (scene === 'RESULT') {
    if (down && k === 'Enter') { Sfx.click(); resultNext(); }
  } else if (scene === 'PLAY' && play) {
    if (play.paused) return;
    if (play.phase === 'walk') {
      if (down && (k === 'e' || k === 'E' || k === ' ' || k === 'Enter')) {
        if (dist(play.chef.x, play.chef.y, 480, 330) < 100) enterStation();
      }
      return;
    }
    if (play.phase === 'game' && play.level && play.level.key && !play.level.over) play.level.key(k, down);
  }
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  ensureAudio();
  const p = toLogical(e.clientX, e.clientY);
  pointer.x = p.x; pointer.y = p.y; pointer.down = true; pointer.id = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  onDown(p.x, p.y);
}, { passive: false });
window.addEventListener('pointermove', (e) => {
  const p = toLogical(e.clientX, e.clientY);
  pointer.x = p.x; pointer.y = p.y;
  onMove(p.x, p.y);
}, { passive: true });
window.addEventListener('pointerup', (e) => {
  if (!pointer.down) return;
  const p = toLogical(e.clientX, e.clientY);
  pointer.x = p.x; pointer.y = p.y;
  pointer.down = false;
  onUp(p.x, p.y);
}, { passive: true });
window.addEventListener('pointercancel', () => {
  pointer.down = false;
  onUp(pointer.x, pointer.y);
});

window.addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === ' ' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Enter') e.preventDefault();
  ensureAudio();
  keys[k] = true;
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  if (k === 'Escape') { escapeAction(); return; }
  if (scene === 'PLAY' && play && play.paused) return;
  handleKey(k, true);
}, { passive: false });
window.addEventListener('keyup', (e) => {
  keys[e.key] = false;
  if (scene === 'PLAY' && play && play.phase === 'game' && play.level && play.level.key) play.level.key(e.key, false);
});
window.addEventListener('blur', () => {
  keys = {};
  if (play && play.level && play.level.key) play.level.key(' ', false);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) lastFrame = performance.now();
});

/* ---------------- scene loop ---------------- */
function update(dt) {
  sceneT += dt;
  FX.update(dt);
  if (scene === 'PLAY') updatePlay(dt);
  else if (scene === 'RESULT') updateResult(dt);
}
function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  BTNS.length = 0;
  ctx.save();
  if (FX.shake > 0) {
    ctx.translate(rand(-FX.shake, FX.shake) * 0.35, rand(-FX.shake, FX.shake) * 0.35);
  }
  if (scene === 'TITLE') drawTitle();
  else if (scene === 'MAP') drawMap();
  else if (scene === 'BRIEFING') drawBriefing();
  else if (scene === 'PLAY') drawPlay();
  else if (scene === 'RESULT') drawResult();
  else if (scene === 'FINAL') drawFinal();
  ctx.restore();
  FX.drawScreen();
}
function drawCrash(err) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = 'rgba(20,30,45,.92)'; ctx.fillRect(0, 0, W, H);
  text('遊戲發生錯誤', 480, 220, 28, '#ffb0a0', 'center', '900');
  text(String(err && err.message || err).slice(0, 80), 480, 262, 13, '#ffffff', 'center', '600');
  text('按 F5 重新載入，或回報此訊息。', 480, 298, 14, '#b9cee0', 'center', '700');
}
let lastFrame = performance.now();
function frame(now) {
  let dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (!isFinite(dt) || dt < 0) dt = 0;
  if (dt > 0.05) dt = 0.05;
  checkViewport();
  try { update(dt); } catch (e) { console.error('update error', e); }
  try { draw(); } catch (e) { console.error('draw error', e); drawCrash(e); }
  requestAnimationFrame(frame);
}

/* ---------------- debug ---------------- */
window.__wf = {
  jump(n) {
    const i = clamp((parseInt(n, 10) || 1) - 1, 0, 11);
    startLevel(i, true);
    enterStation();
    return this.state();
  },
  tick(dt, times) {
    const d = clamp(Number(dt) || 0.016, 0.001, 0.05);
    const n = clamp(parseInt(times, 10) || 1, 1, 20000);
    for (let i = 0; i < n; i++) update(d);
    return this.state();
  },
  reset() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    store.scores = new Array(12).fill(null);
    store.best = 0;
    saveEnabled = false;
    result = null; finalData = null; play = null;
    goScene('TITLE');
    return this.state();
  },
  state() {
    let live = null;
    try { if (play && play.level) live = play.level.score(); } catch (e) { live = null; }
    return {
      scene, level: curIdx + 1, phase: play ? play.phase : null,
      paused: play ? !!play.paused : false,
      time: play && play.level ? play.level.time : null,
      over: play && play.level ? !!play.level.over : false,
      live, scores: store.scores.slice(), best: store.best, combo
    };
  },
  levels: () => LEVELS.length
};

function runSelfTest() {
  const snapScores = store.scores.slice();
  const snapBest = store.best;
  const prevSave = saveEnabled;
  saveEnabled = false;
  const out = { levels: [], errors: [], draws: [], checks: {} };
  const runOne = (i, mode) => {
    result = null; play = null;
    startLevel(i, true);
    enterStation();
    try { draw(); } catch (e) { out.draws.push('L' + (i + 1) + ' draw: ' + (e && e.message)); }
    let steps = 0;
    while (scene === 'PLAY' && steps < 6000) {
      if (mode === 'fuzz') {
        const gp = play && play.level;
        if (gp) {
          if (steps % 7 === 0 && gp.down) gp.down(rand(20, 940), rand(80, 530));
          else if (steps % 7 === 2 && gp.move) gp.move(rand(20, 940), rand(80, 530));
          else if (steps % 7 === 4 && gp.up) gp.up(rand(20, 940), rand(80, 530));
          if (steps % 11 === 0 && gp.key) gp.key(pick([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'e', '1', '2', '3', 'Enter', 'Shift']), true);
          if (steps % 23 === 0 && gp.key) gp.key(pick([' ', 'ArrowUp', 'ArrowLeft', 'Enter']), false);
        }
      }
      update(0.05);
      steps++;
    }
    const sc = result ? result.score : null;
    const ok = scene === 'RESULT' && sc !== null && sc >= 0 && sc <= 100;
    out.levels.push({ level: i + 1, mode, scene, score: sc, steps, ok });
    if (!ok) out.errors.push('L' + (i + 1) + '/' + mode + ' -> ' + scene + ' score=' + sc + ' steps=' + steps);
    goScene('MAP');
  };
  try {
    for (let i = 0; i < 12; i++) { runOne(i, 'idle'); runOne(i, 'fuzz'); }
    ['TITLE', 'MAP'].forEach((s) => { goScene(s); try { draw(); } catch (e) { out.draws.push(s + ': ' + e.message); } });
    startBriefing(0); try { draw(); } catch (e) { out.draws.push('BRIEFING: ' + e.message); }
    result = { idx: 0, raw: 90, bonus: 4, score: 94, prevBest: 80, newRecord: true, stars: 3, shown: 0, t: 0, sfxStar: -1, verdict: verdictOf(94), confetti: false };
    goScene('RESULT'); try { draw(); } catch (e) { out.draws.push('RESULT: ' + e.message); }
    store.scores = new Array(12).fill(82);
    store.best = 64;
    openFinal(); try { draw(); } catch (e) { out.draws.push('FINAL: ' + e.message); }
    out.checks.stars = starsOf(85) === 3 && starsOf(84) === 2 && starsOf(60) === 2 && starsOf(59) === 1 && starsOf(30) === 1 && starsOf(29) === 0;
    out.checks.composite = Math.abs((composite() || 0) - 82) < 0.001;
    out.checks.finalScene = scene === 'FINAL';
    out.checks.levelCount = LEVELS.length === 12 && new Set(LEVELS.map((l) => l.name)).size === 12;
    out.checks.clamp = [clamp(-5, 0, 100), clamp(150, 0, 100)].join(',') === '0,100';
    out.checks.draws = out.draws.length === 0;
    out.checks.allLevels = out.levels.every((r) => r.ok);

    // 按鈕導覽：標題 → 地圖 → 說明 → 遊玩
    store.scores = new Array(12).fill(null);
    result = null; play = null;
    goScene('TITLE'); try { draw(); } catch (e) { out.draws.push('NAV/TITLE: ' + e.message); }
    onDown(480, 386);
    const nav1 = scene === 'MAP';
    try { draw(); } catch (e) { out.draws.push('NAV/MAP: ' + e.message); }
    onDown(480, 508);
    const nav2 = scene === 'BRIEFING';
    try { draw(); } catch (e) { out.draws.push('NAV/BRIEF: ' + e.message); }
    onDown(607, 505);
    const nav3 = scene === 'PLAY' && !!play && play.phase === 'prep';
    try { draw(); } catch (e) { out.draws.push('NAV/PLAY: ' + e.message); }
    out.checks.nav = nav1 && nav2 && nav3;

    // 12 關連續結算 → 最終成績
    store.scores = new Array(12).fill(null);
    result = null; play = null;
    let chainOk = true;
    for (let i = 0; i < 12; i++) {
      startLevel(i, true);
      enterStation();
      if (!play || !play.level) { chainOk = false; break; }
      play.level.over = true;
      let guard = 0;
      while (scene === 'PLAY' && guard < 60) { update(0.05); guard++; }
      if (scene !== 'RESULT') { chainOk = false; break; }
      resultNext();
    }
    out.checks.chain = chainOk && scene === 'FINAL' && allDone();
    try { draw(); } catch (e) { out.draws.push('CHAIN/FINAL: ' + e.message); }

    // localStorage 寫入／讀取往返（檔案模式不支援時標記 skip）
    let rawSave = null;
    try {
      rawSave = localStorage.getItem(SAVE_KEY);
      saveEnabled = true;
      store.scores = [11, 22, 33, 44, 55, 66, 77, 88, 99, 12, 34, 56];
      store.best = 55;
      saveStore();
      const parsed = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
      store.scores = new Array(12).fill(null); store.best = 0;
      loadStore();
      out.checks.storage = Array.isArray(parsed.scores) && parsed.scores.length === 12 && parsed.scores[0] === 11 && store.scores[11] === 56 && Math.abs(store.best - 55) < 0.001;
    } catch (e) {
      out.checks.storage = 'skip';
    }
    try {
      if (rawSave === null) localStorage.removeItem(SAVE_KEY);
      else localStorage.setItem(SAVE_KEY, rawSave);
    } catch (e) {}
  } catch (e) {
    out.errors.push('FATAL ' + (e && e.stack || e));
  }
  store.scores = snapScores; store.best = snapBest; saveEnabled = prevSave;
  result = null; finalData = null; play = null;
  goScene('TITLE');
  out.pass = out.errors.length === 0 && out.checks.allLevels && out.checks.draws && out.checks.nav === true && out.checks.chain === true && (out.checks.storage === true || out.checks.storage === 'skip');
  return out;
}

/* ---------------- demo / init ---------------- */
function applyDemo() {
  const qs = new URLSearchParams(location.search);
  const d = qs.get('demo');
  if (!d) return false;
  const lv = clamp((parseInt(qs.get('level') || '1', 10) || 1) - 1, 0, 11);
  if (d === 'title') { goScene('TITLE'); return true; }
  if (d === 'map') {
    for (let i = 0; i < lv; i++) store.scores[i] = 74 + ((i * 9) % 24);
    goScene('MAP'); return true;
  }
  if (d === 'briefing') { store.scores[lv] = 78; startBriefing(lv); return true; }
  if (d === 'play') {
    store.scores[lv] = 79;
    startLevel(lv, true);
    if (qs.get('walk') === '1') { play.phase = 'walk'; play.prepT = 2.4; }
    else enterStation();
    const tt = clamp(parseFloat(qs.get('t') || '0') || 0, 0, 20);
    if (tt > 0) { const n = Math.round(tt / 0.05); for (let k = 0; k < n; k++) update(0.05); }
    return true;
  }
  if (d === 'result') {
    store.scores[lv] = 81;
    startBriefing(lv); goScene('RESULT');
    result = { idx: lv, raw: 86, bonus: 4, score: 90, prevBest: 81, newRecord: true, stars: 3, shown: 90, t: 2, sfxStar: 2, verdict: verdictOf(90), confetti: false };
    return true;
  }
  if (d === 'final') {
    store.scores = store.scores.map((_, i) => 68 + ((i * 7) % 29));
    openFinal();
    return true;
  }
  return false;
}

loadStore();
applyDemo();
requestAnimationFrame(frame);

if (/[?&]selftest=1/.test(location.search)) {
  setTimeout(() => {
    let res;
    try { res = runSelfTest(); } catch (e) { res = { pass: false, errors: ['FATAL ' + (e && e.stack || e)] }; }
    try {
      const pre = document.createElement('pre');
      pre.id = 'wf-test-result';
      pre.style.display = 'none';
      pre.textContent = 'WFTEST ' + JSON.stringify(res);
      document.body.appendChild(pre);
      document.title = res.pass ? 'WFTEST-PASS' : 'WFTEST-FAIL';
    } catch (e) {}
  }, 350);
}

})();
