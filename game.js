/* 晶圓製造大作戰！ The Wafer Manufacturing Process
   純 HTML5 Canvas / 原生 JavaScript / 無外部資源
   雙擊 index.html 即可遊玩。 */
(function () {
'use strict';

/* ---------------- 語系 / Language ----------------
   優先順序：網址 ?lang=en|zh → 已儲存的選擇 → 瀏覽器語言（zh* 用中文，其餘用英文）。
   切換語系時儲存選擇並重新載入頁面，讓所有文字（含關卡資料）一次換好。 */
const LANG_KEY = 'waferfab_lang';
const LANG = (() => {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'en' || q === 'zh') { localStorage.setItem(LANG_KEY, q); return q; }
    const s = localStorage.getItem(LANG_KEY);
    if (s === 'en' || s === 'zh') return s;
  } catch (e) { /* 無法存取 localStorage 時改用瀏覽器語言 */ }
  return /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
})();
const EN = LANG === 'en';
const L = (zh, en) => (EN ? en : zh);
function setLang(lang) {
  try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  location.replace(u.toString());
}
(function applyDocLang() {
  document.documentElement.lang = EN ? 'en' : 'zh-Hant';
  document.title = EN ? 'Wafer Rush! The Wafer Manufacturing Process' : '晶圓製造大作戰！ The Wafer Manufacturing Process';
  const md = document.querySelector('meta[name="description"]');
  if (md && EN) md.setAttribute('content', 'Wafer Rush! Run a busy chip fab floor and turn sand into chips ready to ship.');
  const hint = document.getElementById('rotate-hint');
  if (hint && EN) hint.textContent = '↻ Rotate your phone to landscape for easier controls';
  const cv = document.getElementById('game');
  if (cv && EN) cv.setAttribute('aria-label', 'Wafer Rush game screen');
})();

const W = 960, H = 540;
const TAU = Math.PI * 2;
const FONT = '"Microsoft JhengHei","Noto Sans TC","PingFang TC",sans-serif';
const INK = '#2b3a55';
const STAGES = [
  { name: L('做出晶圓', 'Make the Wafer'), bg: '#fff1bf', edge: '#e0a800', deep: '#8a6400', soft: '#fffbee', accent: '#f3b400' },
  { name: L('在晶圓上做電路', 'Build the Circuits'), bg: '#d6f0ff', edge: '#2f8fd8', deep: '#15527f', soft: '#f3fbff', accent: '#2f8fd8' },
  { name: L('切開・包裝・品檢', 'Cut, Pack & Check'), bg: '#d4f5da', edge: '#2fa24a', deep: '#17692c', soft: '#f4fff6', accent: '#2fa24a' }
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
const SAVE_KEY = 'waferfab_v2';
const LEGACY_SAVE_KEY = 'waferfab_v1';
const store = { scores: new Array(3).fill(null), best: 0 };
let saveEnabled = true;

/* ---------------- 輕鬆模式（給小朋友、第一次玩的人） ----------------
   開關存在 EASY_KEY；輕鬆模式的成績另外存在 EASY_SAVE_KEY（格式同 v2），
   不會跟一般模式的最高分、解鎖混在一起。 */
const EASY_KEY = 'waferfab_easy';
const EASY_SAVE_KEY = 'waferfab_easy_v2';
const EASY = {
  time: 1.4,          // 班次時間 ×1.4
  patience: 1.6,      // 客人耐心 ×1.6
  action: 1.5,        // 小遊戲時間 ×1.5
  orders: [1, 1, 2],  // 同時的訂單數（一般模式 1／2／3）
  autoQMin: 80        // 自動設備放久了品質最低 80，也不會燒壞
};
let easyMode = false;
try {
  if (/[?&]easy=1/.test(location.search)) easyMode = true;
  else easyMode = localStorage.getItem(EASY_KEY) === '1';
} catch (e) { /* 無法讀取時用一般模式 */ }
function activeSaveKey() { return easyMode ? EASY_SAVE_KEY : SAVE_KEY; }
function setEasyMode(on) {
  easyMode = !!on;
  try { localStorage.setItem(EASY_KEY, easyMode ? '1' : '0'); } catch (e) { /* ignore */ }
  loadStore();
}
function shiftDef(i) {
  const d = SHIFTS[clamp(i, 0, 2)];
  if (!easyMode) return d;
  return Object.assign({}, d, { time: Math.round(d.time * EASY.time), patience: Math.round(d.patience * EASY.patience) });
}

function loadStore() {
  store.scores = new Array(3).fill(null);
  store.best = 0;
  try {
    let raw = localStorage.getItem(activeSaveKey());
    let migrate = false;
    if (!raw && !easyMode) {
      // 沒有 v2 時才讀舊版 v1：3 班格式才搬過來，舊的 12 關格式直接忽略。
      // 不刪除 v1，舊版本仍可讀回自己的進度。
      raw = localStorage.getItem(LEGACY_SAVE_KEY);
      migrate = !!raw;
    }
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return;
    if (!Array.isArray(d.scores) || d.scores.length !== 3) return;
    for (let i = 0; i < 3; i++) {
      const v = d.scores[i];
      if (v === null || v === undefined) store.scores[i] = null;
      else if (typeof v === 'number' && isFinite(v)) store.scores[i] = clamp(v, 0, 100);
      else store.scores[i] = null;
    }
    if (typeof d.best === 'number' && isFinite(d.best)) store.best = clamp(d.best, 0, 100);
    if (migrate) saveStore();
  } catch (e) {
    store.scores = new Array(3).fill(null);
    store.best = 0;
  }
}

function saveStore() {
  if (!saveEnabled) return;
  try {
    localStorage.setItem(activeSaveKey(), JSON.stringify({ scores: store.scores, best: clamp(store.best, 0, 100) }));
  } catch (e) { /* 私密模式等情况下靜默失敗 */ }
}

/* ---------------- 第一次到工站的知識卡 ----------------
   已看過的工站存在獨立的 key，不寫進遊戲存檔。 */
const SEEN_KEY = 'waferfab_seen';
let seenStations = new Set();
function loadSeen() {
  try {
    const a = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
    if (Array.isArray(a)) seenStations = new Set(a.filter((n) => Number.isInteger(n) && n >= 0 && n < 12));
  } catch (e) { seenStations = new Set(); }
}
function saveSeen() {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seenStations])); } catch (e) {}
}
function resetSeen() {
  seenStations = new Set();
  try { localStorage.removeItem(SEEN_KEY); } catch (e) {}
}
function openCard(i) {
  if (!shift || i < 0 || i >= STATIONS.length) return;
  shift.card = i;
  seenStations.add(i);
  saveSeen();
  Sfx.click();
}
function dismissCard() {
  if (shift && shift.card != null) { shift.card = null; Sfx.click(); }
}
function nearbyUnseenStation() {
  // 只對「手上晶圓真正要去的下一站」彈卡：避免出生點剛好靠近別站就誤觸。
  if (!shift || shift.phase !== 'play' || !shift.wafer) return -1;
  const i = shift.wafer.step;
  if (i < 0 || i >= STATIONS.length || seenStations.has(i)) return -1;
  return dist(shift.player.x, shift.player.y, STATIONS[i].x, STATIONS[i].y) < 92 ? i : -1;
}

/* ---------------- 遊戲速度 / Game speed ----------------
   只影響班次中的世界時間（班次倒數、客人耐心、工站操作、角色移動），
   選單動畫維持原速。設定存在 localStorage。 */
const SPEED_KEY = 'waferfab_speed';
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];
let gameSpeed = 1;
try {
  const v = parseFloat(localStorage.getItem(SPEED_KEY));
  if (SPEEDS.indexOf(v) >= 0) gameSpeed = v;
} catch (e) { /* 無法讀取時用 1× */ }
function speedLabel(v) { return (v === undefined ? gameSpeed : v) + '×'; }
function cycleSpeed() {
  const i = SPEEDS.indexOf(gameSpeed);
  gameSpeed = SPEEDS[(i + 1) % SPEEDS.length];
  try { localStorage.setItem(SPEED_KEY, String(gameSpeed)); } catch (e) { /* ignore */ }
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
  if (score >= 90) return L('完美！廠長都驚呆了！', 'Perfect! The fab manager is speechless!');
  if (score >= 75) return L('表現優秀，好晶片好多！', 'Excellent work, lots of good chips!');
  if (score >= 60) return L('合格過關！', 'Passed!');
  if (score >= 40) return L('勉強可用……壞晶片有點多。', 'Barely OK... quite a few bad chips.');
  return L('整批報廢……再試一次吧！', 'Whole batch scrapped... try again!');
}
function allDone() { return store.scores.every((s) => s !== null); }
function composite() {
  if (!allDone()) return null;
  return store.scores.reduce((a, b) => a + b, 0) / 3;
}
function nextUnfinished() {
  for (let i = 0; i < 3; i++) if (store.scores[i] === null) return i;
  return 2;
}
function unlockedCount() {
  let n = 0;
  while (n < 3 && store.scores[n] !== null) n++;
  return Math.min(3, n + 1);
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
      const s = 1 + Math.sin((1 - k) * Math.PI) * 0.08;
      // 放在 HUD 與工站卡片之間，不要蓋住卡片上的文字。
      ctx.translate(W / 2, 102); ctx.scale(s, s);
      ctx.font = '900 30px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(43,58,85,.75)'; ctx.strokeText(this.comboMsg, 0, 0);
      const g = ctx.createLinearGradient(0, -16, 0, 16); g.addColorStop(0, '#fff8b0'); g.addColorStop(1, '#ffb300');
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
    if (EN) {
      // 英文以單字換行，避免把單字從中間切斷。
      for (const word of para.split(' ')) {
        const test = line ? line + ' ' + word : word;
        if (line && ctx.measureText(test).width > maxW) { lines.push(line); line = word; }
        else line = test;
      }
      lines.push(line);
      continue;
    }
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

/* ================================================================
   晶圓製造大作戰！— 連續製程廚房
   同一個廚房、12 個工作站、即時搬運與加工、訂單與耐心。
   ================================================================ */
let scene = 'TITLE';
let sceneT = 0;
const pointer = { x: W / 2, y: H / 2, down: false, id: null };
let BTNS = [];
let keys = {};
let selectedShift = 0;
let curShift = 0;
let shift = null;
let result = null;
let finalData = null;
let briefOpen = false;
let combo = 0, maxCombo = 0;

const SHIFTS = [
  {
    name: L('早班・暖機', 'Morning · Warm-up'), short: L('早班', 'Morning'), stage: 1, icon: '🏜️',
    goal: 2, time: 160, patience: 82,
    desc: L('先熟悉 12 個步驟，把第一批晶片準時送到出貨台。', 'Learn the 12 steps and ship your first chips on time.'),
    focus: L('做出晶圓：洗沙子、拉晶棒、切薄片、磨成鏡面。', 'Make the wafer: wash sand, pull a crystal, slice, polish.')
  },
  {
    name: L('中班・量產', 'Day · Mass Run'), short: L('中班', 'Day'), stage: 2, icon: '⚙️',
    goal: 3, time: 182, patience: 68,
    desc: L('訂單變多、客人耐心變短。保持品質，也保持節奏。', 'More orders, less patience. Keep both quality and pace.'),
    focus: L('在晶圓上做電路：長保護膜、塗感光膠、照光印電路、挖出線路、打入原子、找瑕疵。', 'Build the circuits: grow a film, coat, print with light, carve, add atoms, find flaws.')
  },
  {
    name: L('夜班・趕出貨', 'Night · Rush Order'), short: L('夜班', 'Night'), stage: 3, icon: '📦',
    goal: 4, time: 210.5, patience: 56,
    desc: L('最後一班，四片晶片都要出貨。手腳要快，品質也要顧。', 'Final shift: ship all four chips. Be fast, but keep quality up.'),
    focus: L('切開・包裝・品檢：切成小晶片，裝進外殼再測試。', 'Cut, pack & check: cut into chips, put them in cases, then test.')
  }
];

const STATIONS = [
  { name: L('洗沙子', 'Wash Sand'), real: L('像淘米洗乾淨', 'Like rinsing rice'), icon: 'sand', stage: 1, action: 'purify', tip: L('把沙子裡的髒東西洗掉，矽要非常非常純才能做晶片。', 'Wash out the dirt. Silicon must be super pure to make chips.'), why: L('沙子裡的髒東西會讓晶片出錯，越乾淨越穩。', 'Impurities make chips fail, so purer silicon is more reliable.') },
  { name: L('拉晶棒', 'Pull Crystal'), real: L('像拉麥芽糖', 'Like pulling taffy'), icon: 'crystal', stage: 1, action: 'crystal', tip: L('把熔化的矽像拉麥芽糖一樣慢慢往上拉，變成一根大晶棒。', 'Slowly pull melted silicon up, like stretching taffy, into a big crystal rod.'), why: L('把散沙變成一整根整齊的晶體，之後才切得出平整薄片。', 'Turning loose sand into one neat crystal makes flat wafers possible.') },
  { name: L('切薄片', 'Slice'), real: L('像切餅乾', 'Like cutting cookies'), icon: 'saw', stage: 1, action: 'slice', tip: L('把晶棒切成像餅乾一樣的薄片，這一片就叫「晶圓」。', 'Slice the rod into thin discs like crackers. Each disc is called a wafer.'), why: L('整根晶棒太厚，要切成薄片才能一層一層做電路。', 'The rod is too thick; thin slices are the base for building circuits.') },
  { name: L('磨成鏡面', 'Polish'), real: L('磨到像鏡子', 'Shiny as a mirror'), icon: 'polish', stage: 1, action: 'polish', tip: L('把表面磨得比鏡子還平，電路才畫得上去。', 'Polish it flatter than a mirror so circuits can be drawn on it.'), why: L('表面不平，電路會印歪，所以要先磨平。', 'An uneven surface prints crooked circuits, so polish it first.') },
  { name: L('長保護膜', 'Grow Film'), real: L('像烤出一層脆皮', 'Like baking a crust'), icon: 'oven', stage: 2, action: 'thermal', tip: L('放進高溫爐，讓表面長出一層薄薄的保護膜。', 'Bake it in a hot oven so a thin protective film grows on top.'), why: L('先鋪一層保護層，後面才能挑地方挖線路。', 'A protective layer lets you carve the circuit where you want.') },
  { name: L('塗感光膠', 'Coat'), real: L('像甩披薩麵皮', 'Like spinning dough'), icon: 'drop', stage: 2, action: 'coating', tip: L('在中間滴一滴「照到光會變化」的膠，再快速旋轉把它甩平。', 'Drop light-sensitive goo in the middle and spin it flat.'), why: L('這層膠照到光會變化，電路圖案才印得上去。', 'This coat reacts to light so the circuit pattern can be printed.') },
  { name: L('照光印電路', 'Print Circuit'), real: L('像洗照片', 'Like printing photos'), icon: 'mask', stage: 2, action: 'exposure', tip: L('像洗照片一樣，用光把電路圖案印上去，位置要對得很準。', 'Like developing a photo, light prints the circuit. Line it up exactly.'), why: L('用光把電路圖案印到晶圓上，就像洗照片。', 'Light prints the circuit onto the wafer, like developing a photo.') },
  { name: L('挖出線路', 'Carve'), real: L('像刻印章', 'Like carving a stamp'), icon: 'etch', stage: 2, action: 'etch', tip: L('把沒被保護的地方挖掉，留下電路的形狀。', 'Carve away the unprotected parts to leave the circuit shape.'), why: L('把不要的部分挖掉，留下來的線就是電路。', 'Carve away the extra material so the remaining lines become the circuit.') },
  { name: L('打入原子', 'Add Atoms'), real: L('像醃肉入味', 'Like marinating meat'), icon: 'ion', stage: 2, action: 'implant', tip: L('把特別的原子打進矽裡，電才會照我們想要的路線跑。', 'Shoot special atoms into the silicon so it carries electricity the way we want.'), why: L('加一點特別的原子，電才會乖乖照設計走。', 'Adding the right atoms makes silicon conduct the way the design needs.') },
  { name: L('找瑕疵', 'Find Flaws'), real: L('像挑水果', 'Like picking fruit'), icon: 'scan', stage: 2, action: 'inspect', tip: L('用放大鏡檢查有沒有灰塵、刮傷或畫歪的地方。', 'Check with a magnifier for dust, scratches or crooked lines.'), why: L('先挑出壞晶片，才不會把不良品交給客人。', 'Catch bad chips early so customers never get them.') },
  { name: L('切小晶片', 'Cut Chips'), real: L('像切巧克力', 'Like cutting fudge'), icon: 'blade', stage: 3, action: 'dicing', tip: L('沿著格線把一整片晶圓切成一顆顆小晶片。', 'Cut along the grid lines to split the wafer into little chips.'), why: L('一片晶圓上有幾百顆晶片，切開才能各自裝殼。', 'A wafer holds hundreds of chips; cut them apart to package each one.') },
  { name: L('包裝品檢', 'Pack & Check'), real: L('像裝便當再試吃', 'Pack it, then test it'), icon: 'box', stage: 3, action: 'package', tip: L('把小晶片裝進外殼，測試合格的才能出貨。', 'Put each chip in a case. Only chips that pass the test can ship.'), why: L('裝好外殼再測一次，確定到客人手上能正常用。', 'After packaging, test again so it works in the customer hands.') }
];
STATIONS.forEach((s, i) => {
  s.idx = i;
  s.w = 122; s.h = 76;
  if (i < 6) { s.x = 160 + i * 140; s.y = 146; s.row = 'top'; s.approachY = s.y + 76; }
  else { s.x = 860 - (i - 6) * 140; s.y = 420; s.row = 'bottom'; s.approachY = s.y - 76; }
});
/* ---- 第一階段多工：自動設備、暫存台、多片晶圓 ----
   自動設備：放入晶圓後自行加工，完成後要在時限內取出，否則品質下降、最後報廢。 */
const AUTO_DUR = { 1: 8, 4: 7, 5: 5, 7: 6, 8: 5 };   // 站別索引 → 加工秒數
const AUTO_PERFECT = 2;   // 完成後 2 秒內取出：品質 100
const AUTO_GRACE = 8;     // 2〜8 秒：品質從 100 線性降到 60；之後進入警示
const AUTO_BURN = 13;     // 超過 13 秒：晶圓報廢
const MAX_WAFERS = 4;     // 產線上同時最多幾片晶圓
STATIONS.forEach((s, i) => { s.auto = AUTO_DUR[i] != null; s.dur = AUTO_DUR[i] || 0; });
const SHELVES = [360, 480, 600].map((x) => ({ x, y: 283, w: 56, h: 36 }));
function autoQ(t) {
  if (easyMode) return Math.max(EASY.autoQMin, autoQNormal(t));
  return autoQNormal(t);
}
function autoQNormal(t) {
  if (t <= AUTO_PERFECT) return 100;
  if (t <= AUTO_GRACE) return lerp(100, 60, (t - AUTO_PERFECT) / (AUTO_GRACE - AUTO_PERFECT));
  return 40;
}

const SOURCE = { x: 86, y: 230, w: 120, h: 58, name: L('原料砂', 'Raw Sand'), icon: 'sand', approachX: 176 };
const SHIPPING = { x: 86, y: 330, w: 120, h: 58, name: L('出貨台', 'Shipping'), icon: 'box', approachX: 176 };
const MAP_CARDS = [
  { x: 58, y: 118, w: 272, h: 300 },
  { x: 344, y: 118, w: 272, h: 300 },
  { x: 630, y: 118, w: 272, h: 300 }
];

const BTN_STYLE = {
  yellow: ['#ffe584', '#ffc02e', INK],
  blue: ['#8fdcff', '#35a6e8', '#ffffff'],
  green: ['#a3f2b9', '#3fc96c', '#ffffff'],
  white: ['#ffffff', '#e4f0fb', INK],
  gray: ['#e2e9f2', '#b2c0d0', INK],
  red: ['#ffaaaa', '#e85252', '#ffffff']
};

const TAP_MIN_CSS = 44;   // 觸控目標至少 44×44 CSS px
const TAP_MAX_PAD = 22;   // 單邊最多放寬 18 邏輯 px，避免整排按鈕互相蓋住
function tapPadFor(w, h, s) {
  // s = 1 邏輯 px 等於幾個 CSS px；預設用畫布實際縮放（可能留黑邊）。
  const cssPerLogical = s == null ? 1 / Math.max(1e-6, uiScale()) : s;
  const need = cssPerLogical > 0 ? TAP_MIN_CSS / cssPerLogical : TAP_MIN_CSS;   // 44 CSS px 換算成邏輯 px
  return { x: clamp((need - w) / 2, 0, TAP_MAX_PAD), y: clamp((need - h) / 2, 0, TAP_MAX_PAD) };
}
function button(id, x, y, w, h, label, fn, opt) {
  opt = opt || {};
  const hover = pointer.x >= x && pointer.x <= x + w && pointer.y >= y && pointer.y <= y + h;
  const b = { id, x, y, w, h, fn, disabled: !!opt.disabled };
  BTNS.push(b);
  const cs = BTN_STYLE[opt.color || 'yellow'] || BTN_STYLE.yellow;
  ctx.save();
  if (b.disabled) ctx.globalAlpha = 0.48;
  const lift = hover && !b.disabled ? -2 : 0;
  fillRR(x, y + 5, w, h, opt.radius == null ? 14 : opt.radius, 'rgba(30,48,76,.22)');
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, cs[0]); g.addColorStop(1, cs[1]);
  fillRR(x, y + lift, w, h, opt.radius == null ? 14 : opt.radius, g, INK, 3);
  if (hover && !b.disabled) fillRR(x + 7, y + lift + 6, w - 14, h * 0.3, 8, 'rgba(255,255,255,.3)');
  if (label) text(label, x + w / 2, y + lift + h / 2 + 1, opt.size || 20, cs[2], 'center', '900', cs[2] === '#ffffff' ? 'rgba(28,48,72,.6)' : null, 4);
  ctx.restore();
  return b;
}
function speedButton(x, y, w, h) {
  // 點一下切換下一檔速度：0.5× → 0.75× → 1× → 1.25× → 1.5×
  return button('speed', x, y, w || 112, h || 44, L('速度 ', 'Speed ') + speedLabel(), () => { Sfx.click(); cycleSpeed(); }, { color: gameSpeed === 1 ? 'white' : 'blue', size: 16, radius: 13 });
}
function easyButton(x, y, w, h) {
  return button('easy', x, y, w || 150, h || 44, (w || 150) >= 190 ? (easyMode ? L('輕鬆模式 ✓（點我換）', 'Easy mode ✓ (tap)') : L('一般模式（點我換輕鬆）', 'Normal (tap for Easy)')) : (easyMode ? L('輕鬆模式 ✓', 'Easy ✓') : L('一般模式', 'Normal')), () => {
    Sfx.click();
    setEasyMode(!easyMode);
    FX.text(x + (w || 150) / 2, y + (h || 44) + 24, easyMode ? L('時間變多、機器不會壞', 'More time, machines never break') : L('一般難度', 'Normal difficulty'), '#2f6fb0', 15);
  }, { color: easyMode ? 'green' : 'white', size: 16, radius: 13 });
}
function muteButton(x, y) {
  const b = button('mute', x, y, 46, 44, '', () => toggleMute(), { color: 'white', radius: 13 });
  drawSpeaker(x + 23, y + 22, !Sfx.muted);
  return b;
}
function langButton(x, y) {
  // 語系切換：顯示「要切換成的語言」。
  return button('lang', x, y, 62, 44, EN ? '中文' : 'EN', () => { Sfx.click(); setLang(EN ? 'zh' : 'en'); }, { color: 'white', size: 16, radius: 13 });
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
  // 觸控容錯：44×44 CSS px 的目標。精準命中失敗時，找「最近的按鈕」，
  // 只有當點擊落在放寬後的範圍內才算點到，避免相鄰按鈕互搶。
  let best = null, bestD = Infinity;
  for (let i = BTNS.length - 1; i >= 0; i--) {
    const b = BTNS[i];
    if (b.disabled) continue;
    const pad = tapPadFor(b.w, b.h);
    const dx = Math.max(0, b.x - x, x - (b.x + b.w));
    const dy = Math.max(0, b.y - y, y - (b.y + b.h));
    if (dx <= pad.x && dy <= pad.y) {
      const d = Math.hypot(dx, dy);
      if (d < bestD) { bestD = d; best = b; }
    }
  }
  if (best) { if (best.fn) best.fn(); return true; }
  return false;
}
function goScene(s) {
  scene = s;
  sceneT = 0;
  BTNS.length = 0;
  pointer.down = false;
  FX.rings.length = 0;
}
function backToMap() {
  result = null; finalData = null; shift = null; briefOpen = false;
  goScene('MAP');
}
function startBriefing(i) {
  selectedShift = clamp(i, 0, 2);
  briefOpen = false;
  goScene('BRIEFING');
}

/* ---------------- backdrop / icons ---------------- */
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
  ctx.save(); ctx.globalAlpha = 0.32;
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
  const t = sceneT || 0;
  if (kind === 'flame') drawFlame(0, 0, s / 18, t * 2, true);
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
  } else if (kind === 'bolt' || kind === 'ion') {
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
  } else if (kind === 'sand') {
    ctx.fillStyle = '#f2ca62'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, s * 0.15, s, s * 0.62, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffeaa0'; ctx.beginPath(); ctx.ellipse(0, s * 0.06, s * 0.72, s * 0.4, 0, 0, TAU); ctx.fill();
  } else if (kind === 'crystal') {
    ctx.fillStyle = '#cfdbe8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-s * 0.32, -s); ctx.lineTo(s * 0.32, -s); ctx.lineTo(s * 0.4, s * 0.8); ctx.lineTo(-s * 0.4, s * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd05e'; ctx.beginPath(); ctx.ellipse(0, s * 0.8, s * 0.72, s * 0.24, 0, 0, TAU); ctx.fill(); ctx.stroke();
  } else if (kind === 'saw') {
    ctx.fillStyle = '#d2deea'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, rr = i % 2 ? s : s * 0.78; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8fd9ff'; ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
  } else if (kind === 'polish') {
    ctx.fillStyle = '#dfeaf5'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#9fe3ff'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.62, Math.PI * 0.1, Math.PI * 0.7); ctx.stroke();
    drawStar(s * 0.52, -s * 0.5, s * 0.3, '#fff3a3', '#c58a00');
  } else if (kind === 'oven') {
    fillRR(-s, -s * 0.7, s * 2, s * 1.4, 3, '#9aa8b8', INK, 1.4);
    fillRR(-s * 0.72, -s * 0.42, s * 1.44, s * 0.8, 2, '#ffe0a0', '#a86400', 1);
    drawFlame(0, s * 0.2, s * 0.045, t * 3, true);
  } else if (kind === 'mask') {
    ctx.fillStyle = 'rgba(140,92,246,.8)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.fillRect(-s, -s, s * 2, s * 2); ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.7); ctx.lineTo(0, s * 0.7); ctx.moveTo(-s * 0.7, 0); ctx.lineTo(s * 0.7, 0); ctx.stroke();
  } else if (kind === 'etch') {
    fillRR(-s, -s * 0.6, s * 2, s * 0.5, 2, '#ef8a7a', INK, 1.2);
    fillRR(-s, -s * 0.1, s * 2, s * 0.5, 2, '#76b8ea', INK, 1.2);
    fillRR(-s, s * 0.4, s * 2, s * 0.5, 2, '#b8c2cc', INK, 1.2);
    ctx.fillStyle = '#243445'; ctx.fillRect(-s * 0.22, -s * 0.6, s * 0.44, s * 0.9);
  } else if (kind === 'scan') {
    ctx.strokeStyle = INK; ctx.fillStyle = 'rgba(190,235,255,.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-s * 0.14, -s * 0.14, s * 0.62, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.lineWidth = s * 0.18; ctx.beginPath(); ctx.moveTo(s * 0.32, s * 0.32); ctx.lineTo(s * 0.9, s * 0.9); ctx.stroke();
  } else if (kind === 'blade') {
    ctx.fillStyle = '#d2deea'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-s, s * 0.7); ctx.lineTo(s, s * 0.7); ctx.lineTo(0, -s); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#8fd9ff'; ctx.beginPath(); ctx.moveTo(0, -s * 0.4); ctx.lineTo(0, s * 0.5); ctx.stroke();
  } else {
    ctx.fillStyle = '#ff9f68'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawStarsRow(x, y, count, size, gap) {
  for (let i = 0; i < 3; i++) {
    drawStar(x + (i - 1) * (gap || size * 2.3), y, size, i < count ? '#ffd83d' : 'rgba(255,255,255,.7)', i < count ? '#b78200' : '#aeb9c6');
  }
}

/* ---------------- title ---------------- */
function drawTitle() {
  const t = sceneT;
  drawBackdrop({ top: '#f4fdff', bottom: '#bfe6ff' });
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const a = t * 0.22 + i * TAU / 12;
    if (Math.abs(Math.cos(a)) < 0.4) continue;
    const x = 480 + Math.cos(a) * 262, y = 258 + Math.sin(a) * 90;
    drawMiniIcon(STATIONS[i].icon, x, y, 11, Math.sin(t + i) * 0.12);
  }
  ctx.restore();
  text(L('晶圓製造大作戰！', 'Wafer Rush!'), 480, 66, 47, '#ffffff', 'center', '900', INK, 11);
  text('The Wafer Manufacturing Process', 480, 106, 18, '#2b5d8a', 'center', '700');
  text(L('從沙子變成晶片的 12 個步驟', 'From sand to chip in 12 steps'), 480, 132, 13, '#3f6b8d', 'center', '700');
  const wy = 246 + Math.sin(t * 2.1) * 7;
  ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(480, wy, 104 + Math.sin(t * 2.1) * 3, 0, TAU); ctx.fill(); ctx.restore();
  drawWafer(480, wy, 82, { rot: t * 0.38, face: 'happy', look: Math.sin(t * 1.3), bg: '#d9f1ff', grid: 9 });
  for (let i = 0; i < 4; i++) {
    const a = t * 1.2 + i * TAU / 4;
    drawStar(480 + Math.cos(a) * 108, wy + Math.sin(a) * 108, 7 + Math.sin(t * 3 + i) * 2, '#fff2a3', '#c58a00');
  }
  const hasProgress = store.scores.some((v) => v !== null);
  button('start', 330, 356, 300, 60, hasProgress ? L('繼續班表 ▶', 'Continue ▶') : L('開始遊戲 ▶', 'Start Game ▶'), () => { Sfx.click(); goScene('MAP'); }, { color: 'yellow', size: 25, radius: 18 });
  easyButton(380, 424, 200, 40);
  text(L('歷史最佳合格率：', 'Best pass rate: ') + (store.best > 0 ? store.best.toFixed(1) + '%' : L('—', '—')) + L('　·　完成班次：', '  ·  Shifts cleared: ') + store.scores.filter((v) => v !== null).length + ' / 3', 480, 488, 15, '#214a6b', 'center', '800');
  text(L('WASD / 方向鍵移動　·　E / Space 互動　·　M 靜音', 'WASD / Arrows to move  ·  E / Space to interact  ·  M to mute'), 480, 516, 14, '#355d7a', 'center', '700');
  muteButton(902, 10);
  langButton(834, 10);
  speedButton(716, 10);
}

/* ---------------- map ---------------- */
function drawMap() {
  const t = sceneT;
  drawBackdrop({ top: '#effbff', bottom: '#c6e9fb' });
  button('home', 14, 12, 104, 44, L('← 標題', '← Title'), () => { Sfx.click(); goScene('TITLE'); }, { color: 'white', size: 16, radius: 11 });
  text(L('班次選擇', 'Choose a Shift'), 480, 38, 30, '#ffffff', 'center', '900', INK, 8);
  text(L('歷史最佳 ', 'Best ') + (store.best > 0 ? store.best.toFixed(1) + '%' : L('—', '—')), 700, 40, 15, '#2d6288', 'left', '800');
  muteButton(902, 10);
  langButton(834, 10);
  speedButton(14, 474, 150, 44);
  easyButton(14, 420, 150, 44);
  text(L('每一班都要把晶圓走完 12 個步驟，品質越好，合格率越高！', 'Every shift takes each wafer through all 12 steps. Better quality, higher pass rate!'), 480, 76, 13, '#3d6582', 'center', '700');

  const nextIdx = allDone() ? -1 : nextUnfinished();
  SHIFTS.forEach((base, i) => {
    const sh = shiftDef(i);
    const c = MAP_CARDS[i];
    const st = STAGES[sh.stage - 1];
    const unlocked = i < unlockedCount();
    const done = store.scores[i] !== null;
    const isNext = i === nextIdx;
    if (isNext) {
      ctx.save(); ctx.globalAlpha = 0.3 + Math.sin(t * 5) * 0.12; ctx.fillStyle = st.edge;
      fillRR(c.x - 8, c.y - 8, c.w + 16, c.h + 16, 26); ctx.restore();
    }
    const g = ctx.createLinearGradient(0, c.y, 0, c.y + c.h);
    g.addColorStop(0, unlocked ? '#ffffff' : '#eef2f6'); g.addColorStop(1, unlocked ? st.soft : '#d8e0e8');
    fillRR(c.x, c.y, c.w, c.h, 22, g, unlocked ? st.edge : '#9aabba', 3);
    fillRR(c.x, c.y, c.w, 78, 20, unlocked ? st.edge : '#aab7c5');
    fillRR(c.x, c.y + 58, c.w, 20, 0, unlocked ? st.edge : '#aab7c5');
    text(sh.icon, c.x + 42, c.y + 39, 30, '#ffffff', 'center', '900');
    text('SHIFT ' + (i + 1), c.x + 76, c.y + 26, 12, '#ffffff', 'left', '900', st.deep, 3);
    text(sh.name, c.x + 76, c.y + 50, 19, '#ffffff', 'left', '900', st.deep, 4);

    if (!unlocked) {
      drawLock(c.x + c.w / 2, c.y + 138, 42, true);
      text(L('完成前一班才能解鎖', 'Clear the previous shift to unlock'), c.x + c.w / 2, c.y + 210, 13, '#708396', 'center', '700');
    } else {
      text(L('目標：出貨 ', 'Goal: ship ') + sh.goal + L(' 片晶片', ' chips'), c.x + c.w / 2, c.y + 116, 16, st.deep, 'center', '900');
      text(L('時間 ', 'Time ') + sh.time + L(' 秒　·　客人耐心 ', 's  ·  Patience ') + sh.patience + L(' 秒', 's'), c.x + c.w / 2, c.y + 144, 12, '#536b80', 'center', '700');
      drawStarsRow(c.x + c.w / 2, c.y + 184, done ? starsOf(store.scores[i]) : 0, 17, 40);
      text(done ? L('最高 ', 'Best ') + fmtScore(store.scores[i]) + L(' 分', ' pts') : L('尚未完成', 'Not cleared yet'), c.x + c.w / 2, c.y + 222, 14, done ? st.deep : '#7b8ea1', 'center', '800');
      if (!done) text(L('點擊卡片開始', 'Click the card to start'), c.x + c.w / 2, c.y + 252, 12, st.edge, 'center', '900');
    }
    text(L('第 ', 'Shift ') + (i + 1) + L(' 班', ''), c.x + c.w / 2, c.y + c.h - 18, 12, unlocked ? st.deep : '#8090a0', 'center', '800');
  });

  if (allDone()) {
    button('final', 330, 470, 300, 48, L('🏆 最終成績', '🏆 Final Results'), () => { Sfx.click(); openFinal(); }, { color: 'green', size: 20, radius: 14 });
  } else {
    const n = nextUnfinished();
    button('next', 330, 470, 300, 48, L('▶ 開始第 ', '▶ Start Shift ') + (n + 1) + L(' 班', ''), () => { Sfx.click(); startBriefing(n); }, { color: 'yellow', size: 20, radius: 14 });
  }
  text(L('每一班都是同一個連續廚房，12 個工作站依序完成', 'Every shift uses the same fab floor: finish the 12 stations in order'), 480, 532,12, '#4b6b84', 'center', '600');
}
function mapHit(x, y) {
  for (let i = 0; i < 3; i++) {
    const c = MAP_CARDS[i];
    if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
      if (i < unlockedCount()) { Sfx.click(); startBriefing(i); }
      else { Sfx.bad(); FX.shakeIt(3); FX.text(x, y, L('先完成前一班！', 'Clear the previous shift first!'), '#ffd0c0', 16); }
      return true;
    }
  }
  return false;
}

/* ---------------- briefing ---------------- */
function drawBriefing() {
  const sh = shiftDef(selectedShift);
  const st = STAGES[sh.stage - 1];
  drawBackdrop({ top: '#f7fdff', bottom: st.bg });
  button('home', 14, 12, 104, 44, L('← 班表', '← Shifts'), () => { Sfx.click(); backToMap(); }, { color: 'white', size: 16, radius: 11 });
  muteButton(902, 10);
  speedButton(784, 10);

  card(38, 54, 884, 420, '#ffffff', INK, 20);
  fillRR(38, 54, 884, 76, 20, st.edge, INK, 3);
  fillRR(38, 105, 884, 25, 0, st.edge);
  text('SHIFT ' + (selectedShift + 1), 68, 92, 16, '#ffffff', 'left', '900', st.deep, 4);
  text(sh.name, 190, 92, 30, '#ffffff', 'left', '900', st.deep, 6);
  text(st.name, 900, 92, 14, '#ffffff', 'right', '700', st.deep, 3);

  fillRR(62, 148, 250, 248, 16, st.soft, st.edge, 2);
  drawMiniIcon(STATIONS[sh.stage === 1 ? 1 : sh.stage === 2 ? 6 : 11].icon, 187, 210, 36, Math.sin(sceneT * 1.4) * 0.06);
  text(L('本班目標', 'Shift Goal'), 187, 270, 12, '#60758a', 'center', '700');
  text(L('出貨 ', 'Ship ') + sh.goal + L(' 片晶片', ' chips'), 187, 298, 24, st.deep, 'center', '900');
  text(L('時間 ', 'Time ') + Math.round(sh.time) + L(' 秒', 's'), 187, 330, 14, '#405a70', 'center', '800');
  text(L('客人耐心 ', 'Patience ') + sh.patience + L(' 秒', 's'), 187, 352, 13, '#405a70', 'center', '700');
  const best = store.scores[selectedShift];
  text(best !== null ? L('最高 ', 'Best ') + fmtScore(best) + L(' 分', ' pts') : L('尚未挑戰', 'Not played yet'), 187, 380, 12, '#6b7f92', 'center', '700');

  text(L('任務說明', 'Mission'), 340, 165, 17, st.deep, 'left', '900');
  fillRR(332, 155, 4, 22, 2, st.edge);
  wrapText(sh.desc, 344, 188, 546, 16, 25, INK, '600');
  text(L('操作方式', 'Controls'), 340, 238, 17, st.deep, 'left', '900');
  fillRR(332, 228, 4, 22, 2, st.edge);
  wrapText(L('WASD／方向鍵移動，走到工作站按 E／Space 或直接點擊。手上會拿著晶圓，依 STEP 1→12 加工，最後到出貨台交給客人。', 'Move with WASD / arrow keys. At a station press E / Space, or just click it. Carry the wafer through STEP 1→12, then hand it to the customer at Shipping.'), 344, 262, 546, 14, 22, '#41566d', '600');
  text(L('這班會做什麼', 'What You Will Do'), 340, 322, 17, st.deep, 'left', '900');
  fillRR(332, 312, 4, 22, 2, st.edge);
  wrapText(sh.focus, 344, 346, 546, 13, 20, '#526a80', '600');

  // process strip
  const stripY = 404;
  for (let i = 0; i < 12; i++) {
    const x = 344 + i * 45;
    ctx.beginPath(); ctx.arc(x, stripY, 11, 0, TAU);
    ctx.fillStyle = STAGES[STATIONS[i].stage - 1].bg; ctx.fill();
    ctx.strokeStyle = STAGES[STATIONS[i].stage - 1].edge; ctx.lineWidth = 2; ctx.stroke();
    text(String(i + 1), x, stripY,12, INK, 'center', '900');
  }
  text(L('原料', 'Sand'), 310, stripY,12, '#5d7187', 'center', '800');
  text(L('出貨', 'Ship'), 344 + 12 * 45, stripY,12, '#5d7187', 'center', '800');

  if (easyMode) text(L('輕鬆模式：標「自動」的機器放進去就會自己做，做好再回來拿，不會壞掉。', 'Easy mode: AUTO machines work by themselves. Come back when done. Nothing breaks.'), 480, 440, 12, '#2f7a45', 'center', '800');
  else text(L('新玩法：標「自動」的設備放入晶圓就會自己跑，跑完要及時取出，放太久會報廢；晶圓可以先放在中間的暫存台。', 'AUTO machines run on their own. Collect in time or the wafer is scrapped. Park wafers on the middle racks.'), 480, 440, 12, '#5a7287', 'center', '700');
  if (easyMode) text(L('訂單：每張要一種晶片，做好交給要那種晶片的客人。點上方訂單卡換目標。', 'Orders: each wants one chip type. Deliver the right type. Tap an order card to switch.'), 480, 460, 12, '#2f6fb0', 'center', '800');
  else text(L('訂單：每張要一種晶片，只能交同種的。工站上標「×2」的那步算分加倍。點上方訂單卡換目標。', 'Orders: each wants one chip type; only that type fills it. Steps marked x2 count double. Tap an order card to switch.'), 480, 460, 12, '#2f6fb0', 'center', '800');

  button('toMap', 278, 486, 168, 44, L('◀ 班表', '◀ Shifts'), () => { Sfx.click(); backToMap(); }, { color: 'white', size: 17, radius: 12 });
  button('go', 494, 482, 226, 46, L('開工！ ▶', 'Start Shift! ▶'), () => { Sfx.click(); startShift(selectedShift); }, { color: 'yellow', size: 22, radius: 14 });
  text(L('按 Enter 也可以開工', 'Or press Enter'), 790, 506,12, '#4e6d86', 'center', '600');
}

/* ================================================================
   連續廚房班次
   ================================================================ */
const APANEL = { x: 236, y: 124, w: 488, h: 326 };
const AINNER = { x: 264, y: 188, w: 432, h: 196 };
// 第二階段多工：訂單會指定晶圓路線（A 標準／B 高效能／C 低功耗／D 車用），
// 只有同路線的晶圓才能交那張訂單。路線由訂單提示決定，取原料時跟著目前聚焦的訂單。
// focus：這種晶片「算分加倍」的工站（0 起算），工站卡上會標 ×2。
const ROUTE_FOCUS_WEIGHT = 2;
const ROUTES = [
  { key: 'A', name: L('標準', 'Standard'), chip: L('手機晶片', 'Phone Chip'), short: L('手機晶片', 'Phone'), focus: [], color: '#8fd9ff', dark: '#2f6fb0', hint: L('手機晶片：12 步一樣重要，照順序做完', 'Phone chip: all 12 steps count the same') },
  { key: 'B', name: L('高效能', 'High Perf'), chip: L('AI 晶片', 'AI Chip'), short: L('AI 晶片', 'AI'), focus: [2, 3], color: '#ffe16b', dark: '#8a6a00', hint: L('AI 晶片：切薄片、磨鏡面算分加倍', 'AI chip: Slice and Polish count double') },
  { key: 'C', name: L('低功耗', 'Low Power'), chip: L('手錶晶片', 'Watch Chip'), short: L('手錶晶片', 'Watch'), focus: [3, 5], color: '#a3f2b9', dark: '#2f7a45', hint: L('手錶晶片：磨鏡面、塗感光膠算分加倍', 'Watch chip: Polish and Coat count double') },
  { key: 'D', name: L('車用', 'Automotive'), chip: L('車用晶片', 'Car Chip'), short: L('車用晶片', 'Car'), focus: [9, 11], color: '#ffb0a0', dark: '#a4442f', hint: L('車用晶片：找瑕疵、包裝品檢算分加倍', 'Car chip: Find Flaws and Pack & Check count double') }
];
const ROUTE_MAP = {};
ROUTES.forEach((r) => { ROUTE_MAP[r.key] = r; });
const routeOf = (k) => ROUTE_MAP[k] || ROUTES[0];
const isRouteFocus = (k, idx) => !easyMode && routeOf(k).focus.indexOf(idx) >= 0;
const ORDERS_PER_SHIFT = [1, 2, 3];   // 早班 1 張、中班 2 張、夜班 3 張訂單同時存在
let orderSeq = 0;

function addCombo() {
  combo++;
  if (combo > maxCombo) maxCombo = combo;
  if (combo === 3) { FX.combo(L('NICE！', 'NICE!')); Sfx.combo(3); }
  else if (combo === 5) { FX.combo(L('GREAT！', 'GREAT!')); Sfx.combo(5); }
  else if (combo === 8) { FX.combo(L('AMAZING！', 'AMAZING!')); Sfx.combo(8); }
  else if (combo > 8 && combo % 5 === 0) { FX.combo('COMBO ×' + combo + L('！', '!')); Sfx.combo(combo); }
}
function breakCombo() {
  if (combo >= 3) FX.text(480, 144, L('連擊中斷', 'COMBO BROKEN'), '#ff9a9a', 16);
  combo = 0;
}
function say(msg, color) {
  if (!shift) return;
  shift.msg = msg;
  shift.msgT = 2.2;
  shift.msgColor = color || '#ffffff';
}

function boxOf(o) { return { x: o.x - o.w / 2, y: o.y - o.h / 2, w: o.w, h: o.h }; }

function startShift(i, testMode) {
  curShift = clamp(i, 0, 2);
  const def = shiftDef(curShift);
  combo = 0; maxCombo = 0;
  FX.reset();
  shift = {
    idx: curShift, def,
    phase: testMode ? 'play' : 'prep',
    prepT: testMode ? 0 : 2.4,
    time: def.time, timeMax: def.time,
    served: 0, expired: 0, deliveries: [],
    order: null, orders: [], focus: 0, routeSlots: [],
    player: { x: 480, y: 340, tx: 480, ty: 340, slide: 0, dir: { x: 0, y: 1 }, walk: 0, moving: false, working: false, mood: 'happy' },
    wafer: null, action: null, pending: null, target: null, touchE: false, touchBtn: null, card: null,
    paused: false, msg: L('先到左側原料砂區拿一片晶圓', 'Grab a wafer from the Raw Sand on the left'), msgT: 3, msgColor: '#ffffff',
    eventT: easyMode ? 0 : 30 - curShift * 3, eventWarn: false,
    lastWarn: 999, orderWarn: 999,
    endT: 0, success: false, test: !!testMode,
    st: STATIONS.map(() => ({ wafer: null, mode: 'idle', t: 0, beep: 0 })),
    shelves: SHELVES.map(() => null),
    scrapped: 0
  };
  shift.routeSlots = shuffledRoutes((easyMode ? EASY.orders : ORDERS_PER_SHIFT)[clamp(curShift, 0, 2)]);
  shift.orders = shift.routeSlots.map((rk) => makeOrder(rk));
  shift.focus = 0;
  syncOrder();
  goScene('PLAY');
}
function makeOrder(routeKey) {
  const max = shift.def.patience;
  const route = ROUTE_MAP[routeKey] ? routeKey : pick(ROUTES).key;
  return { id: ++orderSeq, route, name: routeOf(route).chip, patience: max, max, mood: pick(['happy', 'happy', 'wow']) };
}
function slotRoute(i) {
  // 每個訂單欄位的路線在整班固定：出貨後只換客人，產線上的晶圓不會突然變成孤兒。
  if (shift && shift.routeSlots && shift.routeSlots[i]) return shift.routeSlots[i];
  return ROUTES[0].key;
}
function shuffledRoutes(n) {
  const keys = ROUTES.map((r) => r.key);
  for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = keys[i]; keys[i] = keys[j]; keys[j] = t; }
  return keys.slice(0, clamp(n, 1, keys.length));
}
function focusedOrder() {
  if (!shift || !shift.orders || !shift.orders.length) return null;
  return shift.orders[shift.focus] || shift.orders[0] || null;
}
function syncOrder() {
  // shift.order 是舊程式碼的相容別名，永遠指向目前聚焦的訂單。
  if (!shift) return;
  shift.order = focusedOrder();
}
function matchingOrderIndex(route) {
  if (!shift || !shift.orders) return -1;
  for (let i = 0; i < shift.orders.length; i++) if (shift.orders[i] && shift.orders[i].route === route) return i;
  return -1;
}
function orderRatio(o) {
  const ord = o || (shift && shift.order);
  return ord ? clamp(ord.patience / ord.max, 0, 1) : 0;
}
function waferCompletion(w) {
  const x = w || (shift && shift.wafer);
  if (!x || !x.q) return 0;
  return clamp(x.q.filter((q) => q >= 45).length / 12 * 100, 0, 100);
}
function waferAvg(w) {
  const x = w || (shift && shift.wafer);
  if (!x || !x.q || !x.q.length) return 0;
  // 加權平均：這種晶片的「算分加倍」工站權重 ROUTE_FOCUS_WEIGHT，其餘 1。
  let sum = 0, wt = 0;
  x.q.forEach((q, i) => { const k = isRouteFocus(x.route, i) ? ROUTE_FOCUS_WEIGHT : 1; sum += q * k; wt += k; });
  return wt ? sum / wt : 0;
}
function nextStationIndex() {
  if (!shift || !shift.wafer) return -1;
  return shift.wafer.step < 12 ? shift.wafer.step : -1;
}
function endShift(success) {
  if (!shift || shift.phase === 'done') return;
  shift.phase = 'done';
  shift.success = !!success;
  shift.endT = success ? 1.25 : 1.0;
  shift.action = null;
  shift.player.working = false;
  if (success) { Sfx.win(); FX.flash('255,245,190'); }
  else { Sfx.bad(); FX.flash('255,120,100'); }
}
function finishShift() {
  if (!shift) return;
  const def = shift.def;
  const goal = Math.max(1, def.goal);
  // 三塊分數：完成度 20%、品質 60%、速度 20%；沒賣滿 goal 就按比例少拿。
  const sumOf = (k) => shift.deliveries.reduce((a, d) => a + (Number(d[k]) || 0), 0);
  const completionPart = sumOf('completion') / goal;
  const qualityPart = sumOf('quality') / goal;
  const speedPart = sumOf('speed') / goal;
  const base = completionPart * 0.2 + qualityPart * 0.6 + speedPart * 0.2;
  const complete = shift.served >= def.goal;
  const completeBonus = complete ? 8 : 0;
  const speedBonus = complete ? clamp(shift.time / def.time, 0, 1) * 7 : 0;
  const penalty = shift.expired * 5 + shift.scrapped * 3;
  const score = clamp(Math.round(base + completeBonus + speedBonus - penalty), 0, 100);
  const avgQ = shift.deliveries.length ? shift.deliveries.reduce((a, d) => a + d.quality, 0) / shift.deliveries.length : 0;
  const avgOf = (k) => (shift.deliveries.length ? shift.deliveries.reduce((a, d) => a + (Number(d[k]) || 0), 0) / shift.deliveries.length : 0);
  const avgCompletion = avgOf('completion'), avgSpeed = avgOf('speed');
  const prev = store.scores[curShift];
  const record = complete && (prev === null || score > prev);
  if (record) store.scores[curShift] = score;
  const comp = composite();
  if (comp !== null && comp > store.best) store.best = comp;
  saveStore();
  let verdict;
  if (!complete) verdict = L('訂單沒出完……再挑戰一次！', 'Orders not finished... try again!');
  else if (score >= 90) verdict = L('完美出貨！廠長都驚呆了！', 'Perfect delivery! The fab manager is speechless!');
  else if (score >= 75) verdict = L('表現優秀，產線超順！', 'Excellent, the line ran smoothly!');
  else if (score >= 60) verdict = L('合格收工！', 'Shift passed!');
  else verdict = L('驚險出貨，品質要再加油。', 'Close call. Work on that quality.');
  result = {
    idx: curShift, def, score, stars: complete ? starsOf(score) : 0, prevBest: prev, record,
    served: shift.served, goal: def.goal, avgQ, expired: shift.expired,
    completion: Math.round(avgCompletion), quality: Math.round(avgQ), speedScore: Math.round(avgSpeed),
    timeLeft: shift.time, complete, verdict, scrapped: shift.scrapped,
    shown: 0, t: 0, sfxStar: -1, confetti: false, speed: gameSpeed
  };
  shift = null;
  goScene('RESULT');
}
function updateShift(dt) {
  if (!shift) { backToMap(); return; }
  if (shift.paused) return;
  if (shift.card != null) return;   // 知識卡打開時，班次時間、耐心、設備全部暫停
  if (shift.phase === 'prep') {
    shift.prepT -= dt;
    if (shift.prepT <= 0) {
      shift.phase = 'play';
      FX.text(480, 190, L('開工！', 'GO!'), '#ffe16b', 36);
      Sfx.good();
    }
    return;
  }
  if (shift.phase === 'done') {
    shift.endT -= dt;
    if (shift.endT <= 0) finishShift();
    return;
  }
  // 第一次走到沒看過的工站：先停下來看一張知識卡。
  if (!shift.test && !shift.action) {
    const ci = nearbyUnseenStation();
    if (ci >= 0) { openCard(ci); return; }
  }
  shift.time = Math.max(0, shift.time - dt);
  if (shift.time <= 0) { endShift(false); return; }
  if (shift.time <= 15 && shift.lastWarn > 15) { Sfx.warn(); FX.text(480, 118, L('剩 15 秒！', '15 seconds left!'), '#ffb060', 18); }
  else if (shift.time <= 10 && shift.lastWarn > 10) { Sfx.warn(); FX.text(480, 118, L('剩 10 秒！', '10 seconds left!'), '#ff9a7a', 18); }
  else if (shift.time <= 5 && shift.lastWarn > 5) { Sfx.warn(); FX.text(480, 118, L('剩 5 秒！', '5 seconds left!'), '#ff8070', 20); }
  shift.lastWarn = shift.time;

  if (shift.orders && shift.orders.length) {
    // 多張訂單同時倒數，各自到期；一張走了就補一張新路線的單。
    for (let i = 0; i < shift.orders.length; i++) {
      const o = shift.orders[i];
      if (!o) continue;
      o.patience -= dt;
      if (o.patience > 0) continue;
      shift.expired++;
      const lost = o.name;
      shift.orders[i] = makeOrder(slotRoute(i));
      if (shift.focus === i) shift.focus = 0;
      breakCombo();
      Sfx.bad(); FX.shakeIt(7);
      FX.text(86, 300, lost + L(' 客人走了！', ' customer left!'), '#ffb0a0', 16);
      FX.burst(86, 320, ['#ff9a8a', '#ffd0c0'], 14, 150);
      say(L('客人等太久走掉了！耐心歸零會扣分', 'The customer waited too long and left! Running out of patience costs points'), '#ffc0b0');
      break;
    }
    syncOrder();
    const fo = focusedOrder();
    if (fo && fo.patience <= 10 && shift.orderWarn > 10) { Sfx.warn(); shift.orderWarn = fo.patience; }
    else shift.orderWarn = fo ? fo.patience : 999;
  } else if (shift.order) {
    shift.order.patience -= dt;
    if (shift.order.patience <= 0) {
      shift.expired++;
      const lost = shift.order.name;
      shift.order = makeOrder();
      breakCombo();
      Sfx.bad(); FX.shakeIt(7);
      FX.text(86, 300, lost + L(' 客人走了！', ' customer left!'), '#ffb0a0', 16);
      FX.burst(86, 320, ['#ff9a8a', '#ffd0c0'], 14, 150);
      say(L('客人等太久走掉了！耐心歸零會扣分', 'The customer waited too long and left! Running out of patience costs points'), '#ffc0b0');
    } else if (shift.order.patience <= 10 && shift.orderWarn > 10) {
      Sfx.warn();
      shift.orderWarn = shift.order.patience;
    } else {
      shift.orderWarn = shift.order.patience;
    }
  }

  if (shift.eventT > 0) {
    shift.eventT -= dt;
    if (shift.eventT <= 1.6 && !shift.eventWarn) {
      shift.eventWarn = true;
      Sfx.warn();
      FX.text(480, 160, L('⚠ 廠長要來催單了！', '⚠ The fab manager is coming to rush you!'), '#ffd080', 18);
    }
    if (shift.eventT <= 0) {
      shift.eventT = 28 + rand(0, 12);
      shift.eventWarn = false;
      if (shift.order) shift.order.patience = Math.max(4, shift.order.patience - 12);
      FX.text(86, 300, L('耐心 -12s！', 'Patience -12s!'), '#ffb0a0', 16);
      Sfx.bad();
      say(L('廠長催單！客人耐心被砍了 12 秒', 'Rushed by the manager! Customer patience cut by 12 seconds'), '#ffc0b0');
    }
  }

  updateMachines(dt);
  if (shift.action) {
    const a = shift.action;
    a.t += dt;
    try { a.update(dt); } catch (e) { console.error('action update failed', e); a.done = true; a.forceQ = 0; }
    if (!a.done && a.t >= a.limit) a.done = true;
    if (a.done) completeStationAction();
  } else {
    updatePlayer(dt);
  }
  if (shift && shift.msgT > 0) shift.msgT -= dt;
}

/* ---------------- movement / interaction ---------------- */
function playerRadius() { return 16; }
function obstacles() {
  const arr = [];
  for (const s of STATIONS) arr.push({ x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h });
  arr.push({ x: SOURCE.x - SOURCE.w / 2, y: SOURCE.y - SOURCE.h / 2, w: SOURCE.w, h: SOURCE.h });
  arr.push({ x: SHIPPING.x - SHIPPING.w / 2, y: SHIPPING.y - SHIPPING.h / 2, w: SHIPPING.w, h: SHIPPING.h });
  for (const b of SHELVES) arr.push({ x: b.x - b.w / 2, y: b.y - b.h / 2, w: b.w, h: b.h });
  return arr;
}
function collideMove(x, y) {
  const r = playerRadius();
  x = clamp(x, 42, 918); y = clamp(y, 100, 518);
  const boxes = obstacles();
  for (let pass = 0; pass < 2; pass++) {
    for (const b of boxes) {
      const cx = clamp(x, b.x, b.x + b.w), cy = clamp(y, b.y, b.y + b.h);
      let dx = x - cx, dy = y - cy;
      let d = Math.hypot(dx, dy);
      if (d < r) {
        if (d < 0.001) {
          const left = x - b.x, right = b.x + b.w - x, top = y - b.y, bottom = b.y + b.h - y;
          const m = Math.min(left, right, top, bottom);
          if (m === left) x = b.x - r;
          else if (m === right) x = b.x + b.w + r;
          else if (m === top) y = b.y - r;
          else y = b.y + b.h + r;
        } else {
          x += dx / d * (r - d); y += dy / d * (r - d);
        }
      }
    }
  }
  return { x: clamp(x, 42, 918), y: clamp(y, 100, 518) };
}
function approachPoint(kind, idx) {
  if (kind === 'source') return { x: SOURCE.approachX, y: SOURCE.y };
  if (kind === 'shipping') return { x: SHIPPING.approachX, y: SHIPPING.y };
  if (kind === 'shelf') {
    const b = SHELVES[idx];
    return { x: b.x, y: shift && shift.player.y < b.y ? b.y - 44 : b.y + 44 };
  }
  const s = STATIONS[idx];
  return { x: s.x, y: s.approachY };
}
function interactCenter(kind, idx) {
  if (kind === 'source') return { x: SOURCE.x, y: SOURCE.y, r: 105 };
  if (kind === 'shipping') return { x: SHIPPING.x, y: SHIPPING.y, r: 105 };
  if (kind === 'shelf') return { x: SHELVES[idx].x, y: SHELVES[idx].y, r: 58 };
  const s = STATIONS[idx];
  return { x: s.x, y: s.y, r: 94 };
}
function updatePlayer(dt) {
  const p = shift.player;
  let vx = 0, vy = 0;
  if (keys['w'] || keys['W'] || keys['ArrowUp']) vy -= 1;
  if (keys['s'] || keys['S'] || keys['ArrowDown']) vy += 1;
  if (keys['a'] || keys['A'] || keys['ArrowLeft']) vx -= 1;
  if (keys['d'] || keys['D'] || keys['ArrowRight']) vx += 1;
  let moving = false;
  if (vx || vy) {
    shift.pending = null; shift.target = null;
    const len = Math.hypot(vx, vy) || 1;
    vx /= len; vy /= len;
    const pt = collideMove(p.x + vx * 265 * dt, p.y + vy * 265 * dt);
    p.x = pt.x; p.y = pt.y;
    p.dir = { x: vx, y: vy };
    moving = true;
  } else if (shift.target) {
    const dx = shift.target.x - p.x, dy = shift.target.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 3) {
      const step = Math.min(d, 270 * dt);
      const ux = dx / d, uy = dy / d;
      let pt = collideMove(p.x + ux * step, p.y + uy * step);
      if (d - Math.hypot(shift.target.x - pt.x, shift.target.y - pt.y) < step * 0.3) {
        // 正面被擋住：沿著障礙物側滑，直到能繼續朝目標前進
        if (!p.slide) p.slide = (Math.abs(ux) < Math.abs(uy) ? (shift.target.x >= p.x ? -1 : 1) * Math.sign(uy || 1) : (shift.target.y >= p.y ? 1 : -1) * Math.sign(ux || 1)) || 1;
        let alt = collideMove(p.x - uy * p.slide * step, p.y + ux * p.slide * step);
        if (Math.hypot(alt.x - p.x, alt.y - p.y) < step * 0.3) {
          p.slide = -p.slide;
          alt = collideMove(p.x - uy * p.slide * step, p.y + ux * p.slide * step);
        }
        pt = alt;
      } else p.slide = 0;
      p.x = pt.x; p.y = pt.y;
      p.dir = { x: dx / d, y: dy / d };
      moving = true;
    } else {
      shift.target = null;
      if (shift.pending) {
        const pend = shift.pending;
        shift.pending = null;
        interact(pend.kind, pend.idx);
        return;
      }
    }
  }
  p.moving = moving;
  if (moving) p.walk += dt * 1.7;
  p.mood = 'happy';
  if (shift.pending) {
    const c = interactCenter(shift.pending.kind, shift.pending.idx);
    if (dist(p.x, p.y, c.x, c.y) <= c.r) {
      const pend = shift.pending;
      shift.pending = null;
      shift.target = null;
      interact(pend.kind, pend.idx);
    }
  }
}
function nearestInteract() {
  if (!shift) return null;
  const p = shift.player;
  let best = null, bd = 1e9;
  const consider = (kind, idx, c) => {
    const d = dist(p.x, p.y, c.x, c.y);
    if (d <= c.r && d < bd) { bd = d; best = { kind, idx }; }
  };
  // 空手時原料區優先；完成後出貨台優先，避免被旁邊的工作站搶走互動。
  if (!shift.wafer) {
    const c = interactCenter('source', 0);
    if (dist(p.x, p.y, c.x, c.y) <= c.r) return { kind: 'source', idx: 0 };
  }
  if (shift.wafer && shift.wafer.step >= 12) {
    const c = interactCenter('shipping', 0);
    if (dist(p.x, p.y, c.x, c.y) <= c.r) return { kind: 'shipping', idx: 0 };
  }
  for (let i = 0; i < 12; i++) consider('station', i, interactCenter('station', i));
  for (let i = 0; i < SHELVES.length; i++) consider('shelf', i, interactCenter('shelf', i));
  return best;
}
function activeWaferCount() {
  if (!shift) return 0;
  let n = shift.wafer ? 1 : 0;
  shift.shelves.forEach((w) => { if (w) n++; });
  shift.st.forEach((m) => { if (m.wafer) n++; });
  return n;
}
function readyMachine() {
  // 回傳已完成、等待取出的自動設備（警示中的優先）
  let best = -1;
  shift.st.forEach((m, i) => {
    if (!m.wafer || m.mode === 'running') return;
    if (best < 0 || m.t > shift.st[best].t) best = i;
  });
  return best;
}
function updateMachines(dt) {
  for (let i = 0; i < STATIONS.length; i++) {
    const s = STATIONS[i], m = shift.st[i];
    if (!s.auto || !m.wafer) continue;
    m.t += dt;
    if (m.mode === 'running') {
      if (m.t >= s.dur) {
        m.mode = 'done'; m.t = 0;
        Sfx.good();
        FX.text(s.x, s.y - 50, L('完成！快取出', 'Done! Collect it'), '#d4ffc4', 16);
      }
    } else if (m.mode === 'done' && m.t >= AUTO_GRACE && !easyMode) {
      m.mode = 'hot'; m.beep = 0;
      Sfx.warn();
      say(L('STEP ', 'STEP ') + (i + 1) + '・' + s.name + L(' 放太久了，快取出！', ' has waited too long. Collect it now!'), '#ffc0b0');
    } else if (m.mode === 'hot') {
      m.beep -= dt;
      if (m.beep <= 0) { Sfx.warn(); m.beep = 1; }
      if (m.t >= AUTO_BURN) {
        m.wafer = null; m.mode = 'idle'; m.t = 0;
        shift.scrapped++;
        breakCombo(); Sfx.bad(); FX.shakeIt(6);
        FX.burst(s.x, s.y, ['#ff9a8a', '#5b4a4a', '#ffd0c0'], 18, 170);
        FX.text(s.x, s.y - 50, L('放太久，壞掉了！', 'Left too long, ruined!'), '#ffb0a0', 18);
        say(L('晶圓在 STEP ', 'The wafer in STEP ') + (i + 1) + L(' 放太久，報廢了！', ' waited too long and was scrapped!'), '#ffc0b0');
      }
    }
  }
}
function stationResultFx(step, q) {
  if (q >= 70) addCombo(); else breakCombo();
  const s = STATIONS[step];
  const col = q >= 85 ? '#d4ffc4' : q >= 55 ? '#fff0a0' : '#ffb0a0';
  const word = q >= 85 ? L('PERFECT！', 'PERFECT!') : q >= 70 ? L('漂亮！', 'Nice!') : q >= 45 ? L('還可以', 'OK') : q >= 20 ? L('勉強…', 'Barely…') : L('失敗…', 'Failed…');
  FX.text(s.x, s.y - 50, word + ' ' + Math.round(q), col, 18);
  FX.burst(s.x, s.y, q >= 70 ? ['#8dffa8', '#ffffff', '#ffe16b'] : ['#ff9a8a', '#ffd0c0'], 12, 130, q >= 70 ? 'star' : 'dot');
  if (q >= 70) Sfx.good(); else Sfx.bad();
  const w = shift.wafer;
  if (w && w.step >= 12) {
    say(L('12 個步驟完成！帶到左側出貨台交付', 'All 12 steps done! Deliver it at Shipping on the left'), '#d4ffc4');
    FX.text(480, 210, L('晶圓完成！', 'Wafer done!'), '#ffe16b', 26);
  } else if (w) {
    const nx = STATIONS[w.step];
    say(L('下一個：STEP ', 'Next: STEP ') + (w.step + 1) + '・' + nx.name + (nx.auto ? L('（自動設備）', ' (auto)') : ''), '#ffffff');
  }
}
function wrongStep(s) {
  const need = shift.wafer.step + 1;
  const now = STATIONS[shift.wafer.step].name;
  say(L('這片晶圓下一步是 STEP ', 'This wafer needs STEP ') + need + '・' + now + L('！', '!'), '#ffd0a0');
  FX.text(s.x, s.y - 46, L('順序不對', 'Wrong order'), '#ffb0a0', 15);
  Sfx.bad();
}
function interact(kind, idx) {
  if (!shift || shift.action || shift.phase !== 'play') return;
  const held = shift.wafer;
  if (kind === 'source') {
    if (held) { say(L('手上已經有晶圓了，可以先放到中間的暫存台', 'Your hands are full. Park the wafer on a middle rack first'), '#ffd0a0'); Sfx.bad(); return; }
    if (activeWaferCount() >= MAX_WAFERS) { say(L('產線上已經有 ', 'Already ') + MAX_WAFERS + L(' 片晶圓，先把它們做完', ' wafers on the line. Finish some first'), '#ffd0a0'); Sfx.bad(); return; }
    const fo = focusedOrder();
    shift.wafer = { step: 0, q: [], route: fo ? fo.route : ROUTES[0].key };
    FX.burst(SOURCE.x, SOURCE.y - 20, ['#ffe16b', '#ffeaa0', '#ffffff'], 14, 160);
    FX.text(SOURCE.x + 70, SOURCE.y - 30, L('拿到晶圓！', 'Got a wafer!'), '#fff6b0', 18);
    Sfx.good();
    const r = routeOf(shift.wafer.route);
    say((easyMode ? L('拿到', 'Got a ') + r.chip : r.hint) + L('。先到 1 洗沙子', '. Start at 1 Wash Sand'), '#ffffff');
    return;
  }
  if (kind === 'shipping') {
    if (!held || held.step < 12) { say(L('晶片還沒完成 12 個步驟，不能出貨！', 'The chip has not finished all 12 steps yet. It cannot ship!'), '#ffd0a0'); Sfx.bad(); return; }
    const oi = matchingOrderIndex(held.route);
    if (oi < 0) {
      const r = routeOf(held.route);
      say(L('目前沒有人要', 'Nobody is waiting for a ') + r.chip + L('：先放暫存台等單', ' right now. Park it on a rack'), '#ffd0a0');
      FX.text(SHIPPING.x + 100, SHIPPING.y - 22, L('晶片種類不符', 'Wrong chip type'), '#ffb0a0', 15);
      Sfx.bad();
      return;
    }
    deliverWafer(oi);
    return;
  }
  if (kind === 'shelf') {
    const sh = SHELVES[idx], on = shift.shelves[idx];
    if (!held && !on) { say(L('暫存台是空的', 'This rack is empty'), '#ffd0a0'); return; }
    shift.shelves[idx] = held || null;
    shift.wafer = on || null;
    Sfx.drop();
    FX.text(sh.x, sh.y - 34, held && on ? L('交換', 'Swap') : held ? L('放下', 'Parked') : L('拿起', 'Picked up'), '#ffffff', 14);
    return;
  }
  const s = STATIONS[idx];
  if (s.auto) { interactAuto(idx); return; }
  if (!held) { say(L('手上沒有晶圓：到原料砂拿新的，或到暫存台拿', 'Empty-handed: grab a new wafer at Raw Sand or take one from a rack'), '#ffd0a0'); Sfx.bad(); return; }
  if (held.step >= 12) { say(L('晶圓已完成，帶到出貨台交給客人！', 'Wafer finished! Take it to Shipping for the customer!'), '#d4ffc4'); return; }
  if (held.step !== idx) { wrongStep(s); return; }
  startStationAction(idx);
}
function interactAuto(idx) {
  const s = STATIONS[idx], m = shift.st[idx], held = shift.wafer;
  if (m.wafer && m.mode !== 'running') {
    if (held) { say(L('手上已經有晶圓，先放到暫存台再來取', 'Hands full. Park your wafer on a rack, then collect'), '#ffd0a0'); Sfx.bad(); return; }
    const q = autoQ(m.t), w = m.wafer;
    m.wafer = null; m.mode = 'idle'; m.t = 0;
    w.q.push(q); w.step++;
    shift.wafer = w;
    stationResultFx(idx, q);
    return;
  }
  if (m.wafer) { say(s.name + L(' 加工中，還要 ', ' is running: ') + Math.ceil(s.dur - m.t) + L(' 秒', 's left'), '#ffffff'); return; }
  if (!held) { say(L('拿著要做 STEP ', 'Bring a wafer that needs STEP ') + (idx + 1) + L(' 的晶圓才能放進來', ' to load this machine'), '#ffd0a0'); Sfx.bad(); return; }
  if (held.step >= 12) { say(L('晶圓已完成，帶到出貨台交給客人！', 'Wafer finished! Take it to Shipping for the customer!'), '#d4ffc4'); return; }
  if (held.step !== idx) { wrongStep(s); return; }
  m.wafer = held; m.mode = 'running'; m.t = 0;
  shift.wafer = null;
  Sfx.drop();
  FX.text(s.x, s.y - 50, L('自動加工中', 'Running'), '#d4f0ff', 15);
  say(L('自動加工開始！可以先去做別的事，記得回來取', 'Machine running! Go do something else and come back to collect'), '#d4f0ff');
}
function startStationAction(idx) {
  if (!shift || shift.action || STATIONS[idx].auto) return;
  const a = makeAction(STATIONS[idx].action);
  if (!a) return;
  a.station = idx;
  a.t = 0;
  a.done = false;
  a.limit = Math.max(1.7, a.limit * [1, 0.94, 0.88][shift.idx]) * (easyMode ? EASY.action : 1);
  shift.action = a;
  shift.player.working = true;
  shift.player.mood = 'work';
  Sfx.click();
}
function completeStationAction() {
  if (!shift || !shift.action) return;
  const a = shift.action;
  let q = 0;
  try { q = Number(a.score()); } catch (e) { q = 0; }
  if (!isFinite(q)) q = 0;
  q = clamp(q, 0, 100);
  shift.action = null;
  shift.player.working = false;
  shift.player.mood = 'happy';
  if (shift.wafer && shift.wafer.step < 12) {
    const step = shift.wafer.step;
    shift.wafer.q.push(q);
    shift.wafer.step++;
    stationResultFx(step, q);
  }
}
function deliverWafer(orderIdx) {
  if (!shift || !shift.wafer || shift.wafer.step < 12) return;
  const route = shift.wafer.route || ROUTES[0].key;
  let idx = orderIdx;
  if (idx == null || !shift.orders[idx] || shift.orders[idx].route !== route) idx = matchingOrderIndex(route);
  if (idx < 0) return;
  const order = shift.orders[idx];
  // 計分拆成三塊：完成度（12 步中有幾步做得好）、品質（平均）、速度（交貨時剩多少耐心）。
  const quality = waferAvg();
  const completion = waferCompletion();
  const speed = orderRatio(order) * 100;
  const comboBonus = Math.min(6, combo * 0.4);
  const dscore = clamp(completion * 0.2 + quality * 0.6 + speed * 0.2 + comboBonus, 0, 100);
  shift.deliveries.push({ route, quality, completion, speed, score: dscore });
  shift.served++;
  const doneName = order.name;
  shift.wafer = null;
  Sfx.perfect();
  FX.flash('220,255,210');
  FX.burst(SHIPPING.x + 30, SHIPPING.y, ['#8dffa8', '#ffe16b', '#ffffff', '#8fd9ff'], 24, 210, 'star');
  FX.text(SHIPPING.x + 100, SHIPPING.y - 34, L('出貨 +1　', 'Shipped +1  ') + fmtScore(dscore) + L(' 分', ' pts'), '#d4ffc4', 20);
  FX.text(SHIPPING.x + 100, SHIPPING.y - 8, doneName + L(' 的客人很滿意！', ' customer is happy!'), '#ffffff', 14);
  shift.orders[idx] = makeOrder(slotRoute(idx));
  if (shift.focus === idx) shift.focus = 0;
  syncOrder();
  if (shift.served >= shift.def.goal) {
    endShift(true);
  } else {
    say(L('出貨成功！還有 ', 'Shipped! ') + shift.orders.length + L(' 張訂單在等，繼續做其他晶圓', ' more orders are waiting. Keep the other wafers moving'), '#d4ffc4');
  }
}
function togglePause() {
  if (!shift || shift.phase === 'done' || shift.phase === 'prep') return;
  shift.paused = !shift.paused;
  Sfx.click();
}

/* ---------------- drawing the shift ---------------- */
function drawShift() {
  if (!shift) { backToMap(); return; }
  drawKitchen();
  FX.drawWorld();
  if (shift.action) drawActionPanel();
  drawShiftHUD();
  drawTouchControls();
  if (shift.phase === 'prep') drawPrepOverlay();
  if (shift.phase === 'done') drawDoneOverlay();
  if (shift.paused) {
    BTNS.length = 0;
    drawPauseOverlay();
  }
  if (shift.card != null) drawKnowledgeCard();
}

function drawKnowledgeCard() {
  const i = shift.card, s = STATIONS[i], st = STAGES[s.stage - 1];
  BTNS.length = 0;
  ctx.save();
  ctx.fillStyle = 'rgba(15,32,54,.58)'; ctx.fillRect(0, 0, W, H);
  card(200, 70, 560, 420, '#ffffff', INK, 22);
  fillRR(200, 70, 560, 70, 20, st.edge);
  fillRR(200, 110, 560, 30, 0, st.edge);
  drawMiniIcon(s.icon, 238, 105, 15);
  text('STEP ' + (i + 1) + ' · ' + s.name, 270, 101, 22, '#ffffff', 'left', '900', st.deep, 5);
  text(L('第一次到這站', 'First visit'), 738, 101, 13, '#ffffff', 'right', '800', st.deep, 3);
  text(L('這站在做什麼？', 'What happens here?'), 228, 168, 15, st.deep, 'left', '900');
  wrapText(s.tip, 228, 192, 504, 14, 20, '#33475f', '700', 'left');
  text(L('為什麼要做這一步？', 'Why do we do it?'), 228, 244, 15, st.deep, 'left', '900');
  wrapText(s.why || '', 228, 268, 504, 14, 20, '#33475f', '700', 'left');
  text(L('怎麼玩？', 'How to play'), 228, 320, 15, st.deep, 'left', '900');
  wrapText(s.auto
    ? L('走過去按 E 或點擊，把晶圓放進去；看到「完成」再回來按 E 取出。', 'Press E or click to load. When it says done, come back and press E to collect.')
    : L('走過去按 E 或點擊開始，照畫面上的提示完成小遊戲。', 'Press E or click to start, then follow the on-screen mini-game.'),
    228, 344, 504, 14, 20, '#33475f', '700', 'left');
  button('cardok', 370, 430, 220, 44, L('知道了！', 'Got it!'), () => dismissCard(), { color: 'yellow', size: 18, radius: 13 });
  ctx.restore();
}

/* 觸控裝置：右側一顆大「互動」按鈕（等同 E），支援長按（給之後的按住修理使用）。
   按鈕尺寸換算成至少 44 CSS px。 */
let touchMode = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
function uiScale() { const r = canvas.getBoundingClientRect(); return r.width ? W / r.width : 1; }
function touchRadius() { return clamp(30 * uiScale(), 34, 64); }
function drawTouchControls() {
  if (!shift) return;
  if (!touchMode || shift.phase !== 'play' || shift.paused || shift.card != null || shift.action) { shift.touchBtn = null; return; }
  const r = touchRadius(), cx = W - r - 14, cy = 285;
  shift.touchBtn = { x: cx, y: cy, r };
  ctx.save();
  ctx.globalAlpha = shift.touchE ? 0.95 : 0.82;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
  ctx.fillStyle = '#ffe16b'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  text(L('互動', 'Use'), cx, cy - r * 0.12, Math.min(20, r * 0.5), INK, 'center', '900');
  text('E', cx, cy + r * 0.52, Math.min(14, r * 0.32), '#6b5a1e', 'center', '800');
}

function drawKitchen() {
  const def = shift.def;
  const st = STAGES[def.stage - 1];
  const g = ctx.createLinearGradient(0, 72, 0, H);
  g.addColorStop(0, st.soft); g.addColorStop(1, st.bg);
  ctx.fillStyle = g; ctx.fillRect(0, 72, W, H - 72);
  ctx.save(); ctx.globalAlpha = 0.18; ctx.strokeStyle = st.edge; ctx.lineWidth = 1;
  for (let x = 20; x < W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 72); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 72; y < H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  // top wall and pipes
  fillRR(0, 72, W, 12, 0, st.edge);
  ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = st.deep; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(24, 95); ctx.lineTo(250, 95); ctx.quadraticCurveTo(270, 95, 270, 112); ctx.lineTo(270, 126); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(700, 95); ctx.lineTo(940, 95); ctx.stroke();
  ctx.restore();

  // production route
  const pts = [{ x: SOURCE.x + 40, y: SOURCE.y }].concat(
    STATIONS.map((s) => ({ x: s.x, y: s.y })),
    [{ x: SHIPPING.x + 40, y: SHIPPING.y }]
  );
  ctx.save(); ctx.globalAlpha = 0.26; ctx.setLineDash([8, 9]); ctx.lineWidth = 4;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    ctx.strokeStyle = STAGES[Math.min(2, Math.floor(i / 4))].edge;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.save(); ctx.translate(mx, my); ctx.rotate(ang);
    ctx.fillStyle = STAGES[Math.min(2, Math.floor(i / 4))].edge;
    ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -6); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  ctx.restore();

  // stations
  const next = nextStationIndex();
  for (const s of STATIONS) {
    drawStation(s, next);
  }
  drawSourceShipping();
  drawShelves();
  drawChef(shift.player.x, shift.player.y, {
    t: sceneT, walk: shift.player.walk, moving: shift.player.moving,
    dir: shift.player.dir, mood: shift.player.mood, working: shift.player.working
  });
  if (shift.wafer) drawCarriedWafer();
  drawPrompt();
}

function drawStation(s, next) {
  const st = STAGES[s.stage - 1];
  const isNext = next === s.idx;
  const done = shift.wafer && s.idx < shift.wafer.step;
  const active = shift.action && shift.action.station === s.idx;
  const p = shift.player;
  const near = dist(p.x, p.y, s.x, s.y) < 94;
  ctx.save();
  if (isNext) {
    ctx.globalAlpha = 0.25 + Math.sin(sceneT * 5) * 0.12;
    fillRR(s.x - s.w / 2 - 8, s.y - s.h / 2 - 8, s.w + 16, s.h + 16, 20, st.edge);
    ctx.globalAlpha = 1;
  }
  if (active) {
    ctx.globalAlpha = 0.4 + Math.sin(sceneT * 12) * 0.15;
    fillRR(s.x - s.w / 2 - 5, s.y - s.h / 2 - 5, s.w + 10, s.h + 10, 18, '#ffe16b');
    ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 0.2; ctx.fillStyle = '#10233d';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + s.h / 2 + 6, s.w * 0.45, 9, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  const bg = ctx.createLinearGradient(0, s.y - s.h / 2, 0, s.y + s.h / 2);
  bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, st.soft);
  fillRR(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, 14, bg, isNext ? st.edge : INK, isNext ? 4 : 2.5);
  ctx.beginPath(); ctx.arc(s.x - s.w / 2 + 17, s.y - s.h / 2 + 17, 11, 0, TAU);
  ctx.fillStyle = done ? '#3ec96b' : st.edge; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  text(String(s.idx + 1), s.x - s.w / 2 + 17, s.y - s.h / 2 + 17,12, '#ffffff', 'center', '900');
  drawMiniIcon(s.icon, s.x + s.w / 2 - 17, s.y - s.h / 2 + 17, 10, 0);
  text(s.name, s.x, s.y - s.h / 2 + 18, fitSize(s.name, 66, 13, '900', 10), INK, 'center', '900');
  text(s.real, s.x, s.y - s.h / 2 + 34, fitSize(s.real, 110, 12, '700', 10), st.deep, 'center', '700');
  if (s.auto) drawMachineState(s);
  const fr = shift.wafer ? shift.wafer.route : (focusedOrder() || {}).route;
  if (fr && isRouteFocus(fr, s.idx)) {
    const rr = routeOf(fr);
    fillRR(s.x - s.w / 2 + 5, s.y + s.h / 2 - 21, 28, 16, 6, rr.color, rr.dark, 1.5);
    text('×2', s.x - s.w / 2 + 19, s.y + s.h / 2 - 13, 12, INK, 'center', '900');
  }
  if (done && !s.auto) {
    ctx.strokeStyle = '#3ec96b'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(s.x + s.w / 2 - 40, s.y + 5); ctx.lineTo(s.x + s.w / 2 - 34, s.y + 11); ctx.lineTo(s.x + s.w / 2 - 25, s.y - 2); ctx.stroke();
  }
  if (isNext) {
    const bob = Math.sin(sceneT * 5) * 3;
    text('▼', s.x, s.y - s.h / 2 - 20 + bob, 18, st.edge, 'center', '900', '#ffffff', 4);
    text(L('下一個', 'Next'), s.x, s.y + s.h / 2 + 16,12, st.deep, 'center', '900');
  } else if (near && s.auto && shift.st[s.idx].wafer && shift.st[s.idx].mode !== 'running' && !shift.wafer) {
    fillRR(s.x - 34, s.y + s.h / 2 + 6, 68, 20, 8, 'rgba(255,255,255,.9)', st.edge, 1.5);
    text(L('E 取出', 'E: collect'), s.x, s.y + s.h / 2 + 16,12, st.deep, 'center', '900');
  } else if (near && shift.wafer && shift.wafer.step === s.idx) {
    fillRR(s.x - 34, s.y + s.h / 2 + 6, 68, 20, 8, 'rgba(255,255,255,.9)', st.edge, 1.5);
    text(s.auto ? L('E 放入', 'E: load') : L('E 加工', 'E: process'), s.x, s.y + s.h / 2 + 16,12, st.deep, 'center', '900');
  }
  ctx.restore();
}

function drawShelves() {
  SHELVES.forEach((b, i) => {
    const w = shift.shelves[i];
    ctx.save();
    ctx.globalAlpha = 0.2; ctx.fillStyle = '#10233d';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + b.h / 2 + 5, b.w * 0.5, 6, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    fillRR(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 9, '#eef3f8', INK, 2);
    fillRR(b.x - b.w / 2 + 5, b.y - b.h / 2 + 5, b.w - 10, 5, 2, '#c9d6e2');
    if (w) {
      drawWafer(b.x, b.y + 2, 13, { grid: 4, bg: 'transparent' });
      fillRR(b.x + 2, b.y - b.h / 2 - 16, 38, 18, 6, 'rgba(255,255,255,.95)', INK, 1.2);
      text(w.step >= 12 ? '✓' : w.step + '/12', b.x + 21, b.y - b.h / 2 - 7,12, w.step >= 12 ? '#2f9a52' : INK, 'center', '900');
    } else {
      text(L('暫存', 'Rack'), b.x, b.y + 4,12, '#7b8ea1', 'center', '800');
    }
    ctx.restore();
  });
}
function drawMachineState(s) {
  const m = shift.st[s.idx];
  const y = s.y + 21, bw = 86;
  if (m.mode === 'running') {
    const r = clamp(m.t / s.dur, 0, 1);
    fillRR(s.x - 48, y - 5, 70, 10, 5, '#dfe8f1');
    fillRR(s.x - 48, y - 5, 70 * r, 10, 5, '#4aa8e8');
    text(Math.ceil(s.dur - m.t) + 's', s.x + 58, y, 12, '#2f6fb0', 'right', '900');
  } else if (m.mode === 'done' || m.mode === 'hot') {
    const hot = m.mode === 'hot';
    const pulse = 0.75 + Math.sin(sceneT * (hot ? 14 : 6)) * 0.25;
    ctx.save(); ctx.globalAlpha = pulse;
    fillRR(s.x - 48, y - 9, 96, 18, 8, hot ? '#ff7a6a' : '#5bd47e', INK, 1.2);
    ctx.restore();
    const label = hot ? L('⚠ 快取出 ', '⚠ Take out ') + Math.ceil(AUTO_BURN - m.t) + 's' : L('✓ 完成・取出', '✓ Done · collect');
    text(ellipsisText(label, 92, 12), s.x, y,12, hot ? '#ffffff' : INK, 'center', '900');
  } else {
    fillRR(s.x - 28, y - 8, 56, 16, 6, 'rgba(74,168,232,.15)', '#4aa8e8', 1);
    text(L('自動', 'AUTO'), s.x, y,12, '#2f6fb0', 'center', '900');
  }
}
function drawSourceShipping() {
  const empty = !shift.wafer;
  const readyShip = shift.wafer && shift.wafer.step >= 12;
  // source
  ctx.save();
  if (empty) {
    ctx.globalAlpha = 0.3 + Math.sin(sceneT * 4) * 0.12;
    fillRR(SOURCE.x - 68, SOURCE.y - 37, 136, 74, 18, '#ffd54a'); ctx.globalAlpha = 1;
  }
  fillRR(SOURCE.x - 60, SOURCE.y - 29, 120, 58, 14, '#fff5cf', INK, 2.5);
  drawMiniIcon('sand', SOURCE.x, SOURCE.y - 6, 13);
  text(L('原料砂', 'Raw Sand'), SOURCE.x, SOURCE.y + 16,12, '#7a5b15', 'center', '900');
  const fo = focusedOrder();
  if (fo) {
    const r = routeOf(fo.route);
    text(fo.route + '・' + r.chip, SOURCE.x + 72, SOURCE.y - 12, 12, r.dark, 'left', '900');
  }
  text(L('E 拿晶圓', 'E: grab'), SOURCE.x + 72, SOURCE.y + 8, 12, '#6b5a1e', 'left', '800');
  ctx.restore();
  // shipping
  ctx.save();
  if (readyShip) {
    ctx.globalAlpha = 0.3 + Math.sin(sceneT * 4) * 0.12;
    fillRR(SHIPPING.x - 68, SHIPPING.y - 37, 136, 74, 18, '#5bd47e'); ctx.globalAlpha = 1;
  }
  fillRR(SHIPPING.x - 60, SHIPPING.y - 29, 120, 58, 14, '#eefaf0', INK, 2.5);
  drawMiniIcon('box', SHIPPING.x, SHIPPING.y - 5, 15);
  text(L('出貨台', 'Shipping'), SHIPPING.x, SHIPPING.y + 17,12, '#2f6b40', 'center', '900');
  text(L('E 交貨', 'E: deliver'), SHIPPING.x + 72, SHIPPING.y,12, '#2f6b40', 'left', '800');
  // waiting customer face
  if (shift.order) {
    const happy = orderRatio() > 0.45;
    ctx.beginPath(); ctx.arc(SHIPPING.x, SHIPPING.y - 42, 17, 0, TAU);
    ctx.fillStyle = '#ffd9b8'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    drawFace(SHIPPING.x, SHIPPING.y - 42, 15, happy ? 'happy' : orderRatio() > 0.2 ? 'wow' : 'sad');
    fillRR(SHIPPING.x + 20, SHIPPING.y - 60, 110, 28, 9, 'rgba(255,255,255,.92)', INK, 1.5);
    text(shift.order.name, SHIPPING.x + 75, SHIPPING.y - 46,12, INK, 'center', '800');
  }
  ctx.restore();
}

function drawCarriedWafer() {
  const p = shift.player;
  const w = shift.wafer;
  const wx = p.x + 34, wy = p.y - 56;
  const avg = waferAvg();
  const tint = w.q.length === 0 ? null : avg >= 65 ? 'good' : avg < 40 ? 'bad' : null;
  drawWafer(wx, wy, 18, { grid: 5, tint, bg: 'transparent', rot: sceneT * 0.9 });
  ctx.save();
  fillRR(wx + 11, wy - 11, 36, 20, 6, 'rgba(255,255,255,.95)', INK, 1.5);
  text((w.step >= 12 ? '✓' : w.step + '/12'), wx + 29, wy - 1,12, w.step >= 12 ? '#2f9a52' : INK, 'center', '900');
  if (w.q.length) {
    fillRR(wx - 26, wy + 19, 52, 6, 3, '#dfe8f1');
    fillRR(wx - 26, wy + 19, 52 * avg / 100, 6, 3, avg >= 65 ? '#3ec96b' : avg >= 40 ? '#f0b23d' : '#e85252');
  }
  const r = routeOf(w.route);
  fillRR(wx - 26, wy + 27, 52, 15, 5, r.color, INK, 1.5);
  text(w.route + ' ' + r.name, wx, wy + 35, 12, INK, 'center', '900');
  ctx.restore();
}

function drawPrompt() {
  if (shift.action) return;
  let msg = shift.msg || '';
  if (shift.msgT <= 0) {
    if (shift.action) msg = L('加工中，訂單時間仍在跑！', 'Processing — the order clock is still running!');
    else if (shift.wafer && shift.wafer.step >= 12) msg = L('帶到左側「出貨台」，按 E 或點擊交貨', 'Take it to Shipping on the left, then press E or click to deliver');
    else if (!shift.wafer && readyMachine() >= 0) msg = L('STEP ', 'STEP ') + (readyMachine() + 1) + '・' + STATIONS[readyMachine()].name + L(' 已完成，快去取出！', ' is done. Go collect it!');
    else if (!shift.wafer) msg = L('到左側「原料砂」按 E 拿一片晶圓，或到暫存台拿', 'Grab a wafer at Raw Sand on the left, or take one from a rack');
    else msg = L('前往 STEP ', 'Head to STEP ') + (shift.wafer.step + 1) + '・' + STATIONS[shift.wafer.step].name + L('，按 E 或點擊工作站', ', then press E or click the station');
  }
  const near = nearestInteract();
  if (!shift.action && near) {
    if (near.kind === 'source' && !shift.wafer) msg = L('按 E / 點擊：拿取原料晶圓', 'E / click: grab a raw wafer');
    else if (near.kind === 'shipping' && shift.wafer && shift.wafer.step >= 12) msg = L('按 E / 點擊：交出晶圓，完成訂單', 'E / click: hand over the wafer and complete the order');
    else if (near.kind === 'shelf') {
      const on = shift.shelves[near.idx];
      if (shift.wafer && on) msg = L('按 E / 點擊：和暫存台上的晶圓交換', 'E / click: swap with the wafer on the rack');
      else if (shift.wafer) msg = L('按 E / 點擊：把晶圓放在暫存台', 'E / click: park the wafer on this rack');
      else if (on) msg = L('按 E / 點擊：拿起暫存台上的晶圓（STEP ', 'E / click: pick up the wafer (next STEP ') + Math.min(12, on.step + 1) + L('）', ')');
    } else if (near.kind === 'station' && STATIONS[near.idx].auto && shift.st[near.idx].wafer) {
      const s = STATIONS[near.idx], m = shift.st[near.idx];
      if (m.mode === 'running') msg = s.name + L(' 加工中，還要 ', ' is running: ') + Math.ceil(s.dur - m.t) + L(' 秒', 's left');
      else if (shift.wafer) msg = L('手上有晶圓：先放到暫存台，再來取出 ', 'Hands full: park your wafer, then collect from ') + s.name;
      else msg = L('按 E / 點擊：取出晶圓', 'E / click: collect the wafer');
    } else if (near.kind === 'station') {
      const s = STATIONS[near.idx];
      if (shift.wafer && shift.wafer.step === near.idx) msg = (s.auto ? L('按 E / 點擊：放入自動設備 STEP ', 'E / click: load auto machine STEP ') : L('按 E / 點擊：開始 STEP ', 'E / click: start STEP ')) + (near.idx + 1) + '・' + s.name;
      else if (shift.wafer && shift.wafer.step < 12) msg = L('這站不是下一步：先去 STEP ', 'Not the next step. Go to STEP ') + (shift.wafer.step + 1) + '・' + STATIONS[shift.wafer.step].name;
    }
  }
  if (!msg) msg = '';
  fillRR(140, 496, 680, 32, 12, 'rgba(255,255,255,.85)', 'rgba(43,58,85,.25)', 1.5);
  text(ellipsisText(msg, 640, 13), 480, 512, 13, INK, 'center', '700');
  if (!shift.wafer) {
    text(L('WASD / 方向鍵移動　·　點擊工作站自動前往　·　E / Space 互動', 'WASD / Arrows to move  ·  click a station to walk there  ·  E / Space to interact'), 480, 532,12, '#5d7187', 'center', '600');
  }
}
// 文字太長時縮小字級（最小 minSize），讓英文名稱也能放進工作站卡片。
function fitSize(s, maxW, size, weight, minSize) {
  ctx.save();
  let sz = size;
  while (sz > minSize) {
    ctx.font = (weight || '700') + ' ' + sz + 'px ' + FONT;
    if (ctx.measureText(s).width <= maxW) break;
    sz -= 0.5;
  }
  ctx.restore();
  return sz;
}
function ellipsisText(s, maxW, size) {
  ctx.save(); ctx.font = '800 ' + size + 'px ' + FONT;
  if (ctx.measureText(s).width <= maxW) { ctx.restore(); return s; }
  let out = s;
  while (out.length > 1 && ctx.measureText(out + L('…', '…')).width > maxW) out = out.slice(0, -1);
  ctx.restore(); return out + L('…', '…');
}

function drawShiftHUD() {
  const def = shift.def;
  const st = STAGES[def.stage - 1];
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fillRect(0, 0, W, 72);
  ctx.fillStyle = st.accent; ctx.fillRect(0, 0, 9, 72);
  ctx.fillStyle = 'rgba(43,58,85,.16)'; ctx.fillRect(0, 71, W, 2);
  text('SHIFT ' + (shift.idx + 1) + ' · ' + def.name, 18, 21, 18, INK, 'left', '900');
  let wmsg;
  const rm = readyMachine();
  if (!shift.wafer && rm >= 0) wmsg = L('空手　·　STEP ', 'Empty  ·  STEP ') + (rm + 1) + L(' 完成，去取出', ' done, collect it');
  else if (!shift.wafer && activeWaferCount() >= MAX_WAFERS) wmsg = L('空手　·　到暫存台拿晶圓', 'Empty  ·  take a wafer from a rack');
  else if (!shift.wafer) wmsg = L('空手　·　前往原料砂拿晶圓', 'Empty  ·  grab a wafer at Raw Sand');
  else if (shift.wafer.step >= 12) wmsg = L('晶圓完成　·　帶到出貨台', 'Wafer done  ·  take it to Shipping');
  else wmsg = 'STEP ' + (shift.wafer.step + 1) + '/12 ' + STATIONS[shift.wafer.step].name + L('　·　品質 ', '  ·  Quality ') + Math.round(waferAvg()) + '%';
  wmsg += L('　·　產線 ', '  ·  On line ') + activeWaferCount() + '/' + MAX_WAFERS;
  text(ellipsisText(wmsg, 326, 12), 18, 49, 12, shift.wafer ? st.deep : '#c05a2a', 'left', '800');

  // orders：多張訂單同時存在，點擊切換要做的路線
  const ox = 352, ow = 252;
  const os = shift.orders || [];
  text(L('訂單 ', 'Orders ') + shift.served + '/' + def.goal + (os.length > 1 ? L('　·　點卡片換目標', '  ·  tap a card to switch') : ''), ox, 18, 12, '#41586f', 'left', '900');
  const gap = 6;
  const cw = Math.floor((ow - Math.max(0, os.length - 1) * gap) / Math.max(1, os.length));
  os.forEach((o, i) => {
    const x = ox + i * (cw + gap), y = 24, ch = 44;
    const r = routeOf(o.route);
    const focused = i === shift.focus;
    const or = orderRatio(o);
    fillRR(x, y, cw, ch, 9, focused ? '#ffffff' : 'rgba(255,255,255,.7)', focused ? r.color : 'rgba(43,58,85,.2)', focused ? 2.5 : 1.5);
    fillRR(x + 5, y + 5, 18, 15, 4, r.color, INK, 1);
    text(o.route, x + 14, y + 13, 12, INK, 'center', '900');
    text(ellipsisText(r.short || o.name, cw - 32, 12), x + 27, y + 13, 12, INK, 'left', '800');
    fillRR(x + 5, y + 24, cw - 10, 8, 4, '#e3ebf3');
    fillRR(x + 5, y + 24, (cw - 10) * or, 8, 4, or < 0.25 ? '#e85252' : or < 0.5 ? '#f0a23d' : '#3ec96b');
    text(Math.ceil(o.patience) + 's', x + cw - 5, y + 39, 12, or < 0.25 ? '#c84b4b' : '#5d7187', 'right', '800');
    if (focused) text(L('目標', 'Target'), x + 5, y + 39, 12, r.dark, 'left', '800');
  });
  if (combo >= 2) {
    fillRR(612, 24, 60, 22, 8, 'rgba(255,206,64,.95)', '#b78200', 1.5);
    text('×' + combo, 642, 35, 12, INK, 'center', '900');
  }

  // timer
  const time = Math.max(0, shift.time);
  const urgent = time <= 15;
  text(L('班次剩餘', 'Shift time') + (gameSpeed !== 1 ? '　' + L('速度 ', 'Speed ') + speedLabel() : ''), 680, 18,12, gameSpeed !== 1 ? '#2f6fb0' : '#5b7186', 'left', '800');
  text(Math.ceil(time) + 's', 844, 33, 24, urgent ? '#d64545' : INK, 'right', '900');
  fillRR(680, 51, 164, 9, 4, '#dfe7f0');
  fillRR(680, 51, 164 * clamp(time / shift.timeMax, 0, 1), 9, 4, urgent ? '#e85252' : st.accent);
  button('pause', 850, 14, 44, 44, '', () => { togglePause(); }, { color: 'white', radius: 10, disabled: shift.phase !== 'play' });
  ctx.save(); ctx.fillStyle = INK;
  ctx.fillRect(867, 28, 3, 16); ctx.fillRect(874, 28, 3, 16);
  ctx.restore();
  muteButton(902, 13);
  ctx.restore();

  // process rail
  const railY = 86;
  ctx.save();
  ctx.strokeStyle = 'rgba(43,58,85,.22)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(172, railY); ctx.lineTo(788, railY); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const x = 172 + i * 56;
    const s = STATIONS[i];
    const stn = STAGES[s.stage - 1];
    const done = shift.wafer && i < shift.wafer.step;
    const cur = shift.wafer && i === shift.wafer.step;
    const empty = shift.wafer && shift.wafer.step >= 12;
    ctx.beginPath(); ctx.arc(x, railY, cur ? 8 : 5.5, 0, TAU);
    ctx.fillStyle = cur ? '#ffe16b' : done || empty ? stn.edge : '#c9d6e2';
    ctx.fill();
    ctx.strokeStyle = cur ? '#b78200' : 'rgba(43,58,85,.3)'; ctx.lineWidth = cur ? 2 : 1; ctx.stroke();
    if (cur) {
      ctx.globalAlpha = 0.3 + Math.sin(sceneT * 6) * 0.12;
      ctx.beginPath(); ctx.arc(x, railY, 14, 0, TAU); ctx.fillStyle = stn.edge; ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

function drawPrepOverlay() {
  ctx.save();
  ctx.fillStyle = 'rgba(15,32,54,.48)'; ctx.fillRect(0, 0, W, H);
  const n = Math.ceil((shift.prepT - 0.55) / 0.6);
  const label = n >= 3 ? '3' : n === 2 ? '2' : n === 1 ? '1' : L('開工！', 'GO!');
  text(L('準備開工……', 'Get ready...'), 480, 195, 28, '#ffffff', 'center', '900', INK, 7);
  const sc = 1 + Math.sin(sceneT * 7) * 0.05;
  ctx.save(); ctx.translate(480, 285); ctx.scale(sc, sc);
  text(label, 0, 0, 82, '#ffe16b', 'center', '900', INK, 12);
  ctx.restore();
  text(L('WASD／方向鍵移動　·　靠近工作站按 E／Space 或點擊', 'WASD / Arrows to move  ·  near a station press E / Space or click'), 480, 372, 15, '#ffffff', 'center', '700', INK, 4);
  text(L('自動設備可以放著跑，趁空檔處理其他晶圓，記得回來取！', 'AUTO machines run alone. Work on other wafers, then come back!'), 480, 400, 14, '#ffeeba', 'center', '800', INK, 3);
  ctx.restore();
}
function drawDoneOverlay() {
  ctx.save();
  const a = clamp(shift.endT / 1.1, 0, 1);
  ctx.fillStyle = 'rgba(15,32,54,' + (0.22 + (1 - a) * 0.2) + ')'; ctx.fillRect(0, 0, W, H);
  const s = 1 + Math.sin(sceneT * 8) * 0.03;
  ctx.save(); ctx.translate(480, 260); ctx.scale(s, s);
  text(shift.success ? L('收工！', 'Shift complete!') : L('時間到！', 'Time\'s up!'), 0, 0, 58, shift.success ? '#a8ffc0' : '#ffb0a0', 'center', '900', INK, 10);
  ctx.restore();
  text(L('已出貨 ', 'Shipped ') + shift.served + ' / ' + shift.def.goal + L(' 片晶片', ' chips'), 480, 330, 18, '#ffffff', 'center', '800', INK, 4);
  ctx.restore();
}
function drawPauseOverlay() {
  ctx.save(); ctx.fillStyle = 'rgba(15,32,54,.62)'; ctx.fillRect(0, 0, W, H);
  card(318, 100, 324, 368, '#ffffff', INK, 20);
  text(L('暫停中', 'Paused'), 480, 144, 28, INK, 'center', '900');
  text(L('產線暫時停一下，時間也暫停', 'The line is on hold. The clock is stopped too.'), 480, 176, 13, '#5b7186', 'center', '600');
  button('resume', 368, 208, 224, 44, L('繼續生產 ▶', 'Resume ▶'), () => { Sfx.click(); shift.paused = false; }, { color: 'yellow', size: 18, radius: 13 });
  button('pmap', 368, 262, 224, 44, L('◀ 回到班表', '◀ Back to Shifts'), () => { Sfx.click(); shift = null; backToMap(); }, { color: 'white', size: 16, radius: 12 });
  button('preseen', 368, 312, 224, 44, L('重看知識卡', 'Replay station cards'), () => {
    Sfx.click(); resetSeen();
    say(L('已重設知識卡：下次做到那一步時會再顯示一次', 'Station cards reset: they will show again when you reach that step.'), '#d4ffc4');
  }, { color: 'white', size: 15, radius: 12 });
  muteButton(368, 368);
  text(L('音效開關', 'Sound'), 414, 388, 12, '#5b7186', 'left', '700');
  speedButton(484, 368, 108, 44);
  ctx.restore();
}

function drawActionPanel() {
  const a = shift.action;
  if (!a) return;
  const s = STATIONS[a.station];
  const st = STAGES[s.stage - 1];
  ctx.save();
  ctx.globalAlpha = 0.18; ctx.fillStyle = INK; fillRR(APANEL.x, APANEL.y + 8, APANEL.w, APANEL.h, 22); ctx.globalAlpha = 1;
  card(APANEL.x, APANEL.y, APANEL.w, APANEL.h, '#ffffff', INK, 22, false);
  fillRR(APANEL.x, APANEL.y, APANEL.w, 58, 20, st.edge);
  fillRR(APANEL.x, APANEL.y + 40, APANEL.w, 18, 0, st.edge);
  text('STEP ' + (a.station + 1), APANEL.x + 22, APANEL.y + 28, 13, '#ffffff', 'left', '900', st.deep, 3);
  text(s.name, APANEL.x + 104, APANEL.y + 28, 22, '#ffffff', 'left', '900', st.deep, 5);
  text(s.real, APANEL.x + APANEL.w - 22, APANEL.y + 28,12, '#ffffff', 'right', '700', st.deep, 2);
  // 一句白話小知識：讓沒有半導體背景的玩家知道這一步在做什麼
  text(ellipsisText('💡 ' + s.tip, APANEL.w - 44, 11), APANEL.x + 22, APANEL.y + 47,12, '#ffffff', 'left', '700', st.deep, 3);
  text(a.title || L('設備操作', 'Operate'), APANEL.x + 22, APANEL.y + 74, 13, st.deep, 'left', '900');
  text(L('動作中・訂單時間仍在跑', 'Order clock still running'), APANEL.x + APANEL.w - 22, APANEL.y + 74,12, '#b45a3a', 'right', '800');
  ctx.save();
  ctx.beginPath(); ctx.rect(AINNER.x, AINNER.y, AINNER.w, AINNER.h); ctx.clip();
  a.draw();
  ctx.restore();
  // timer
  const ratio = clamp(1 - a.t / a.limit, 0, 1);
  fillRR(AINNER.x, 414, AINNER.w, 10, 5, '#e2eaf2');
  fillRR(AINNER.x, 414, AINNER.w * ratio, 10, 5, ratio < 0.3 ? '#e85252' : st.edge);
  text(a.tip || '', APANEL.x + APANEL.w / 2, 438, 12, '#526a80', 'center', '700');
  // 操作中也要看得到客人耐心；不到 25% 時整條閃紅色。
  if (shift.order) {
    const pr = orderRatio();
    const lowc = pr < 0.25 ? '#e85252' : pr < 0.5 ? '#f0a23d' : '#3ec96b';
    const blink = pr < 0.25 ? 0.45 + Math.abs(Math.sin(sceneT * 9)) * 0.55 : 1;
    const bx = 300, by = 458, bwd = 360, bhd = 22;
    ctx.save(); ctx.globalAlpha = blink;
    fillRR(bx, by, bwd, bhd, 9, 'rgba(255,255,255,.95)', lowc, 1.5);
    fillRR(bx + 130, by + 7, 218, 8, 4, '#e3ebf3');
    fillRR(bx + 130, by + 7, 218 * pr, 8, 4, lowc);
    ctx.restore();
    text(L('客人耐心 ', 'Patience ') + Math.ceil(shift.order.patience) + 's', bx + 12, by + 11, 12, pr < 0.25 ? '#c84b4b' : '#41586f', 'left', '800');
  }
  ctx.restore();
}

/* ================================================================
   12 個工作站的小型操作
   每個操作最長約 3 秒，世界時間與訂單耐心照樣流動。
   ================================================================ */
const AL = AINNER.x, AT = AINNER.y, AW = AINNER.w, AH = AINNER.h;
const ACX = AL + AW / 2, ACY = AT + AH / 2;
function inArea(x, y) { return x >= AL && x <= AL + AW && y >= AT && y <= AT + AH; }
function opText(s, x, y, size, color, align, weight) { text(s, x, y, size, color || INK, align || 'center', weight || '700'); }

function makeAction(type) {
  // 只保留手動工作站的小遊戲；自動設備（第 2、5、6、8、9 站）不需要操作面板。
  switch (type) {
    case 'purify': return A_purify();
    case 'slice': return A_slice();
    case 'polish': return A_polish();
    case 'exposure': return A_exposure();
    case 'inspect': return A_inspect();
    case 'dicing': return A_dicing();
    case 'package': return A_package();
    default: return A_simple();
  }
}
function A_simple() {
  const o = { title: L('設備操作', 'Operate'), tip: L('按空白鍵完成', 'Press Space to finish'), limit: 2, done: false, t: 0 };
  o.update = () => {};
  o.draw = () => opText(L('準備好了嗎？', 'Ready?'), ACX, ACY, 18, INK, 'center', '900');
  o.down = () => { o.done = true; };
  o.move = () => {}; o.up = () => {}; o.key = (k, d) => { if (d && (k === ' ' || k === 'e' || k === 'E')) o.done = true; };
  o.score = () => 50;
  return o;
}

/* 1. 純化：點掉雜質 */
function A_purify() {
  const o = { title: L('點掉 6 顆髒東西', 'Click away 6 bits of dirt'), tip: L('點擊髒東西；點到乾淨的沙子會扣品質', 'Click the dirt. Clicking clean sand lowers quality'), limit: 2.8, done: false, t: 0 };
  const targets = [];
  for (let i = 0; i < 6; i++) {
    targets.push({ x: rand(AL + 55, AL + AW - 55), y: rand(AT + 38, AT + AH - 44), a: rand(0, TAU), sp: rand(8, 18), alive: true, r: 16, c: ['#6b4a2f', '#89919d', '#c74b4b'][i % 3] });
  }
  let hits = 0, misses = 0;
  o.down = (x, y) => {
    if (o.done) return;
    for (const q of targets) {
      if (q.alive && dist(x, y, q.x, q.y) < q.r + 9) {
        q.alive = false; hits++;
        FX.burst(q.x, q.y, [q.c, '#ffe9a8', '#ffffff'], 10, 120);
        FX.text(q.x, q.y - 18, L('乾淨！', 'Clean!'), '#fff6b0', 14);
        Sfx.good();
        if (hits >= 6) o.done = true;
        return;
      }
    }
    if (inArea(x, y)) {
      misses++;
      FX.text(x, y, L('那是好砂！', 'That\'s good sand!'), '#ffb0a0', 13);
      FX.shakeIt(2);
      Sfx.bad();
    }
  };
  o.move = () => {}; o.up = () => {};
  o.key = (k, d) => { if (d && k === ' ') { /* 空白鍵不自動清除，避免亂按 */ } };
  o.update = (dt) => {
    for (const q of targets) {
      if (!q.alive) continue;
      q.a += Math.sin(o.t * 2 + q.x) * dt * 1.8;
      q.x += Math.cos(q.a) * q.sp * dt; q.y += Math.sin(q.a) * q.sp * dt;
      q.x = clamp(q.x, AL + 25, AL + AW - 25); q.y = clamp(q.y, AT + 24, AT + AH - 24);
    }
  };
  o.draw = () => {
    ctx.save(); ctx.globalAlpha = 0.6;
    fillRR(AL + 20, AT + 24, AW - 40, AH - 52, 24, '#f2ca62', '#c79c3c', 2);
    ctx.restore();
    opText(L('髒東西會亂跑，快點掉牠們！', 'They move. Click fast!'), ACX, AT + 13, 12, '#7a5b15', 'center', '800');
    for (const q of targets) {
      if (!q.alive) continue;
      ctx.save(); ctx.translate(q.x, q.y);
      const g = ctx.createRadialGradient(-5, -6, 2, 0, 0, q.r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.2, q.c); g.addColorStop(1, '#354152');
      ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, q.r, 0, TAU); ctx.fill(); ctx.stroke();
      drawFace(0, 0, q.r * 0.72, 'angry');
      ctx.restore();
    }
    opText(L('清除 ', 'Cleared ') + hits + L('/6　·　失誤 ', '/6  ·  Misses ') + misses, ACX, AT + AH - 14,12, misses ? '#b5352b' : '#2f7a45', 'center', '800');
  };
  o.score = () => clamp(hits / 6 * 100 - misses * 6, 0, 100);
  return o;
}

/* 3. 切片：抓準時機 */
function A_slice() {
  const o = { title: L('在綠色區切下', 'Cut in the green zone'), tip: L('點擊或按空白鍵，在綠色目標帶切斷', 'Click or press Space inside the green target band'), limit: 2.6, done: false, t: 0 };
  let cutQ = 0, cut = false;
  // 每次開始都隨機換目標位置與指針速度，避免背時間點就能滿分。
  const bandC = rand(0.35, 0.75), bandW = 0.16;
  const sweep = rand(0.85, 1.15);
  o.limit = o.limit * sweep;
  o.params = { bandC, bandW, sweep };
  o.down = () => {
    if (o.done) return;
    const pos = clamp(o.t / o.limit, 0, 1);
    cut = true;
    cutQ = clamp(100 - Math.abs(pos - bandC) / 0.38 * 100, 0, 100);
    Sfx.slice(); FX.burst(ACX, AT + 104, ['#ffe16b', '#ffffff'], 10, 110, 'spark');
    o.done = true;
  };
  o.move = () => {}; o.up = () => {};
  o.key = (k, d) => { if (d && (k === ' ' || k === 'e' || k === 'E')) o.down(); };
  o.update = () => {};
  o.draw = () => {
    const pos = clamp(o.t / o.limit, 0, 1);
    const x0 = AL + 26, x1 = AL + AW - 24, yy = AT + 108;
    fillRR(x0, yy - 22, x1 - x0, 44, 14, 'rgba(150,170,190,.28)', '#8a9caf', 2);
    text(L('切', 'CUT'), x1 + 2, yy, 20, INK, 'center', '900');
    fillRR(lerp(x0, x1, bandC - bandW / 2), yy - 30, (x1 - x0) * bandW, 60, 8, 'rgba(70,207,116,.6)', '#2f9e57', 1.5);
    const px = lerp(x0, x1, pos);
    ctx.fillStyle = '#e85252'; ctx.fillRect(px - 3, yy - 36, 6, 72);
    text(L('目標', 'Target'), lerp(x0, x1, bandC), yy + 42,12, '#2f7a45', 'center', '800');
    if (cut) opText(cutQ >= 70 ? L('漂亮的一刀！', 'Clean cut!') : L('厚度不太對…', 'Thickness is off…'), ACX, AT + 160, 13, cutQ >= 70 ? '#2f7a45' : '#b5352b', 'center', '800');
    else opText(L('切得越剛好，品質越高', 'The closer to the target, the better'), ACX, AT + 160, 12, '#5d7187', 'center', '700');
  };
  o.score = () => cut ? cutQ : 0;
  return o;
}

/* 4. 研磨：拖曳磨亮 */
function A_polish() {
  const o = { title: L('拖著海綿把它擦亮', 'Drag the sponge to polish'), tip: L('按住並移動，把粗糙表面全部磨亮', 'Hold and move to polish every rough spot'), limit: 2.9, done: false, t: 0 };
  const cx = ACX, cy = AT + 102, R = 74, N = 8;
  const cells = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = cx - R + (i + 0.5) * (R * 2 / N), y = cy - R + (j + 0.5) * (R * 2 / N);
    if (dist(x, y, cx, cy) < R * 0.94) cells.push({ x, y, rough: 1 });
  }
  const pad = { x: cx, y: cy, down: false, lx: cx, ly: cy };
  const ratio = () => cells.reduce((a, c) => a + (c.rough <= 0.05 ? 1 : 0), 0) / Math.max(1, cells.length);
  o.down = (x, y) => { pad.down = true; pad.x = x; pad.y = y; };
  o.move = (x, y) => { pad.x = x; pad.y = y; };
  o.up = () => { pad.down = false; pad.lx = pad.x; pad.ly = pad.y; };
  o.key = () => {};
  o.update = (dt) => {
    const moved = Math.hypot(pad.x - pad.lx, pad.y - pad.ly);
    if (pad.down && moved > 0.7) {
      for (const c of cells) {
        if (c.rough <= 0) continue;
        const d = dist(pad.x, pad.y, c.x, c.y);
        if (d < 40) c.rough = Math.max(0, c.rough - dt * 3.0 * (1 - d / 48));
      }
      if (Math.random() < 0.4) FX.burst(pad.x + rand(-15, 15), pad.y + rand(-15, 15), ['#ffffff', '#bfeaff'], 2, 60, 'spark');
    }
    pad.lx = pad.x; pad.ly = pad.y;
    if (ratio() >= 0.999) o.done = true;
  };
  o.draw = () => {
    drawWafer(cx, cy, R, { dies: false, bg: 'transparent' });
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.95, 0, TAU); ctx.clip();
    for (const c of cells) {
      if (c.rough > 0.05) {
        ctx.globalAlpha = 0.2 + c.rough * 0.6;
        ctx.fillStyle = '#69747f';
        ctx.beginPath(); ctx.arc(c.x, c.y, 4.4, 0, TAU); ctx.fill();
      } else {
        ctx.globalAlpha = 0.35; ctx.fillStyle = '#bff0ff';
        ctx.fillRect(c.x - 3, c.y - 3, 6, 6);
      }
    }
    ctx.restore();
    if (pad.x > AL && pad.x < AL + AW && pad.y > AT && pad.y < AT + AH) {
      ctx.save(); ctx.translate(pad.x, pad.y);
      ctx.globalAlpha = pad.down ? 1 : 0.7;
      const g = ctx.createRadialGradient(-10, -10, 3, 0, 0, 32);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#9fe3ff'); g.addColorStop(1, '#3ba6df');
      ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill(); ctx.stroke();
      drawFace(0, 0, 16, pad.down ? 'work' : 'happy');
      ctx.restore();
    }
    opText(L('已擦亮 ', 'Shiny ') + Math.round(ratio() * 100) + L('%　·　要移動才有效果', '%  ·  keep moving to polish'), ACX, AT + AH - 8,12, INK, 'center', '800');
  };
  o.score = () => ratio() * 100;
  return o;
}

/* 7. 曝光：拖曳對準 */
function A_exposure() {
  const o = { title: L('拖曳電路模板對準', 'Drag the stencil into place'), tip: L('把模板上的白色十字對到晶圓上的深藍十字，越準越好', 'Line up the white crosses with the dark blue crosses'), limit: 3.0, done: false, t: 0 };
  const cx = AL + 118, cy = AT + 98;
  let ox = 0, oy = 0, drag = false, lx = 0, ly = 0, hold = 0;
  // 初始偏移至少 20，避免一開局就自動完成。
  do { ox = rand(-30, 30); oy = rand(-25, 25); } while (Math.hypot(ox, oy) < 20);
  const errOf = () => Math.hypot(ox, oy);
  o.down = (x, y) => { if (!inArea(x, y)) return; drag = true; lx = x; ly = y; };
  o.move = (x, y) => {
    if (!drag) return;
    ox = clamp(ox + (x - lx), -48, 48);
    oy = clamp(oy + (y - ly), -48, 48);
    lx = x; ly = y;
  };
  o.up = () => { drag = false; };
  o.key = (k, d) => {
    if (!d) return;
    const step = keys['Shift'] ? 1 : 5;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') ox = clamp(ox - step, -48, 48);
    if (k === 'ArrowRight' || k === 'd' || k === 'D') ox = clamp(ox + step, -48, 48);
    if (k === 'ArrowUp' || k === 'w' || k === 'W') oy = clamp(oy - step, -48, 48);
    if (k === 'ArrowDown' || k === 's' || k === 'S') oy = clamp(oy + step, -48, 48);
    if (k === ' ' || k === 'Enter') { /* 停住即可 */ }
  };
  o.update = (dt) => {
    if (!drag) {
      ox += Math.sin(o.t * 1.8) * 3.5 * dt;
      oy += Math.sin(o.t * 2.3) * 2.5 * dt;
    }
    const err = errOf();
    if (err < 7) { hold += dt; if (hold > 0.45) o.done = true; } else hold = 0;
  };
  o.draw = () => {
    drawWafer(cx, cy, 69, { grid: 6, dieAlpha: 0.2, bg: 'transparent' });
    ctx.save(); ctx.strokeStyle = '#29607f'; ctx.lineWidth = 2.5;
    const marks = [[-38, -38], [38, -38], [-38, 38], [38, 38]];
    for (const m of marks) {
      const x = cx + m[0], y = cy + m[1];
      ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8); ctx.stroke();
    }
    ctx.restore();
    const mx = cx + ox, my = cy + oy;
    ctx.save(); ctx.globalAlpha = 0.35;
    fillRR(mx - 70, my - 70, 140, 140, 12, '#8b5cf6', '#5b2bb5', 2);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    for (const m of marks) {
      const x = mx + m[0], y = my + m[1];
      ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8); ctx.stroke();
    }
    ctx.restore();
    const err = Math.round(errOf());
    const ex = AL + 244;
    fillRR(ex, AT + 34, 164, 118, 12, '#f3fbff', '#8fa8bd', 2);
    text(L('對得準不準', 'Alignment'), ex + 82, AT + 52,12, '#5d7187', 'center', '800');
    text(err < 7 ? L('對準了！', 'Aligned!') : err < 12 ? L('差一點點', 'Almost') : err < 26 ? L('有點偏', 'A bit off') : L('偏很多', 'Way off'), ex + 82, AT + 86, 20, err < 12 ? '#2f7a45' : err < 26 ? '#b57a12' : '#b5352b', 'center', '900');
    text(err < 7 ? L('保持住！', 'Hold it!') : L('拖曳紫框微調', 'Drag the purple frame'), ex + 82, AT + 118,12, '#5d7187', 'center', '700');
    text(L('深藍十字＝晶圓　紫框白十字＝電路模板', 'Dark blue = wafer   White on purple = stencil'), ACX, AT + AH - 7,12, '#41586f', 'center', '700');
  };
  // 以完成當下的誤差計分，而不是過程中曾達到的最小誤差。
  o.score = () => clamp(100 - errOf() * 3.5, 0, 100);
  return o;
}

/* 10. 檢測：找出缺陷 */
function A_inspect() {
  const o = { title: L('找出壞掉的晶片', 'Find the bad chip'), tip: L('點擊有黑點、刮痕、變色或少了金色線的晶片', 'Click the chip with a dot, scratch, odd color or missing gold line'), limit: 3.0, done: false, t: 0 };
  let round = 0, correct = 0, mistakes = 0;
  const types = ['particle', 'scratch', 'discolor', 'missing'];
  const grid = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) grid.push({ i, j, x: AL + 152 + i * 68, y: AT + 50 + j * 46, type: null });
  let badIdx = 0;
  function newRound() {
    grid.forEach((g) => g.type = null);
    badIdx = randi(0, 8);
    grid[badIdx].type = types[randi(0, 3)];
  }
  newRound();
  function drawDie(g) {
    const x = g.x, y = g.y, s = 42;
    const bg = g.type === 'discolor' ? '#b58ae0' : '#3f7398';
    fillRR(x - s / 2, y - s / 2, s, s, 5, bg, '#1e3d55', 1.5);
    ctx.save(); ctx.globalAlpha = 0.85;
    if (g.type !== 'missing') {
      ctx.strokeStyle = '#ffd86b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 9, y + 7); ctx.lineTo(x - 1, y + 7); ctx.lineTo(x + 5, y - 3); ctx.lineTo(x + 11, y - 3); ctx.stroke();
    }
    if (g.type === 'particle') { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + 7, y - 4, 3.5, 0, TAU); ctx.fill(); }
    else if (g.type === 'scratch') { ctx.strokeStyle = '#ffd0d0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - 11, y + 11); ctx.lineTo(x + 10, y - 10); ctx.stroke(); }
    ctx.restore();
  }
  o.down = (x, y) => {
    if (o.done) return;
    for (let i = 0; i < grid.length; i++) {
      const g = grid[i];
      if (Math.abs(x - g.x) <= 22 && Math.abs(y - g.y) <= 20) {
        if (i === badIdx) {
          correct++; round++;
          Sfx.good(); FX.burst(g.x, g.y, ['#8dffa8', '#ffffff'], 8, 100, 'star');
          if (round >= 2) o.done = true; else newRound();
        } else {
          mistakes++; Sfx.bad();
          FX.text(g.x, g.y, L('這是好的！', 'That one is fine!'), '#ffb0a0', 11);
        }
        return;
      }
    }
  };
  o.move = () => {}; o.up = () => {}; o.key = () => {};
  o.update = () => {};
  o.draw = () => {
    for (const g of grid) drawDie(g);
    text(L('回合 ', 'Round ') + Math.min(2, round + 1) + L('/2　·　找到 ', '/2  ·  Found ') + correct + L('　·　誤判 ', '  ·  Wrong ') + mistakes, ACX, AT + AH - 6,12, mistakes ? '#b5352b' : '#2f7a45', 'center', '800');
    text(L('黑點・刮痕・變色・缺金色線路', 'Dot · scratch · purple · no gold line'), ACX, AT + 20,12, '#5d7187', 'center', '700');
  };
  o.score = () => clamp(correct * 50 - mistakes * 15, 0, 100);
  return o;
}

/* 11. 切割：追著黃線 */
function A_dicing() {
  const o = { title: L('沿著黃線切割', 'Cut along the yellow line'), tip: L('上下移動滑鼠／手指，讓刀片保持在黃線上', 'Move mouse / finger up and down to keep the blade on the yellow line'), limit: 2.9, done: false, t: 0 };
  let bladeY = AT + 98, desiredY = AT + 98, goodT = 0, moved = false;
  const x0 = AL + 36, x1 = AL + AW - 36;
  const targetAt = (x) => AT + 98 + Math.sin(o.t * 2.1) * 54 + (x - ACX) * 0.12;
  o.down = (x, y) => { desiredY = clamp(y, AT + 30, AT + AH - 30); moved = true; };
  o.move = (x, y) => { desiredY = clamp(y, AT + 30, AT + AH - 30); moved = true; };
  o.up = () => {};
  o.key = (k, d) => {
    if (!d) return;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') desiredY -= 18;
    if (k === 'ArrowDown' || k === 's' || k === 'S') desiredY += 18;
  };
  o.update = (dt) => {
    bladeY = lerp(bladeY, desiredY, 1 - Math.pow(0.0005, dt));
    const ty = targetAt(ACX);
    if (Math.abs(bladeY - ty) <= 12) goodT += dt;
  };
  o.draw = () => {
    const ty = targetAt(ACX);
    ctx.save(); ctx.globalAlpha = 0.25; fillRR(x0, AT + 28, x1 - x0, AH - 48, 14, '#e6f3ff', '#8fb0ca', 2); ctx.restore();
    ctx.save(); ctx.setLineDash([8, 6]); ctx.strokeStyle = '#ffd53d'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x0, targetAt(x0)); ctx.lineTo(x1, targetAt(x1)); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, targetAt(x0)); ctx.lineTo(x1, targetAt(x1)); ctx.stroke(); ctx.restore();
    const bx = lerp(x0, x1, 0.5);
    ctx.save(); ctx.translate(bx, bladeY); ctx.rotate(sceneT * 16);
    ctx.fillStyle = '#c9d7e5'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, rr = i % 2 ? 27 : 20; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(bx, bladeY);
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fillStyle = '#8fd9ff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    drawFace(0, 0, 10, 'work'); ctx.restore();
    text(Math.abs(bladeY - ty) <= 12 ? L('在線上', 'On line') : L('偏了', 'Off'), bx + 34, bladeY - 22,12, Math.abs(bladeY - ty) <= 12 ? '#2f7a45' : '#b5352b', 'left', '900');
    text(L('保持在線上：', 'On the line: ') + Math.round(goodT / Math.max(0.01, o.t) * 100) + '%', ACX, AT + AH - 6,12, INK, 'center', '800');
  };
  o.score = () => clamp(goodT / Math.max(0.01, o.t) * 100, 0, 100);
  return o;
}

/* 12. 封裝測試：判斷合格 */
function A_package() {
  const o = { title: L('這顆晶片能出貨嗎？', 'Can this chip ship?'), tip: L('點「合格」或「不合格」，或按 →／←', 'Click PASS / FAIL, or press → / ←'), limit: 3.0, done: false, t: 0 };
  let v = rand(3.26, 3.35), le = rand(10, 32), te = rand(44, 70), bad = Math.random() < 0.45;
  let answered = false, correct = false, answeredAt = 0;
  if (bad) {
    const k = randi(0, 2);
    if (k === 0) v = Math.random() < 0.5 ? rand(3.10, 3.18) : rand(3.42, 3.48);
    else if (k === 1) le = rand(52, 64);
    else te = rand(87, 95);
  }
  const isBad = v < 3.2 || v > 3.4 || le > 50 || te > 85;
  const choose = (pass) => {
    if (answered) return;
    answered = true;
    answeredAt = o.t;
    correct = pass !== isBad;
    o.tip = L('紅色＝不合格，綠色＝合格', 'Red = out of spec, green = OK');
    // 作答後紅綠回饋至少停留 0.7 秒；若快到時限，把時限往後挪，避免被判成超時。
    if (answeredAt + 0.7 > o.limit) o.limit = answeredAt + 0.8;
    if (correct) { Sfx.good(); FX.burst(ACX, AT + 76, ['#8dffa8', '#ffffff'], 12, 130, 'star'); }
    else { Sfx.bad(); FX.text(ACX, AT + 60, L('看錯了！', 'Wrong call!'), '#ffb0a0', 16); }
  };
  o.down = () => {};
  o.move = () => {}; o.up = () => {};
  o.key = (k, d) => {
    if (!d) return;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') choose(true);
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') choose(false);
  };
  o.update = () => { if (answered && o.t - answeredAt >= 0.7) o.done = true; };
  o.draw = () => {
    const cx = AL + 88, cy = AT + 82;
    drawChipIcon(cx, cy, 38);
    const specs = [
      { name: L('電壓', 'Voltage'), val: v.toFixed(2) + ' V', ok: v >= 3.2 && v <= 3.4, spec: L('3.20〜3.40', '3.20–3.40') },
      { name: L('漏電', 'Power leak'), val: String(Math.round(le)), ok: le <= 50, spec: '≤50' },
      { name: L('溫度', 'Temp'), val: Math.round(te) + ' °C', ok: te <= 85, spec: '≤85' }
    ];
    specs.forEach((s, i) => {
      const y = AT + 26 + i * 40;
      // 作答前一律中性顏色，避免直接洩漏答案；作答後才以紅綠回饋。
      const bgc = !answered ? '#f4f8fc' : s.ok ? '#f1fff5' : '#fff1ef';
      const edge = !answered ? '#b9c8d6' : s.ok ? '#7fd096' : '#eaa59c';
      const valc = !answered ? INK : s.ok ? '#2f7a45' : '#b5352b';
      fillRR(AL + 158, y, 238, 33, 9, bgc, edge, 1.5);
      text(s.name + ' ' + s.spec, AL + 170, y + 16, 12, '#41586f', 'left', '800');
      text(s.val, AL + 382, y + 16, 16, valc, 'right', '900');
    });
    if (!answered) {
      button('apass', AL + 162, AT + 146, 108, 44, L('合格 ✓', 'PASS ✓'), () => choose(true), { color: 'green', size: 13, radius: 9 });
      button('afail', AL + 288, AT + 146, 108, 44, L('不合格 ✗', 'FAIL ✗'), () => choose(false), { color: 'red', size: 13, radius: 9 });
    } else {
      text(correct ? L('判斷正確！', 'Correct!') : L('判斷錯誤！', 'Wrong!'), ACX, AT + 172, 14, correct ? '#2f7a45' : '#b5352b', 'center', '900');
    }
  };
  o.score = () => (answered && correct ? 100 : 0);
  return o;
}
function drawChipIcon(x, y, s) {
  fillRR(x - s, y - s * 0.72, s * 2, s * 1.44, 6, '#3b4e6b', INK, 2);
  const g = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
  g.addColorStop(0, '#9fd8ff'); g.addColorStop(1, '#3a87bd');
  fillRR(x - s + 6, y - s * 0.72 + 6, s * 2 - 12, s * 1.44 - 12, 4, g, '#204b68', 1);
  ctx.fillStyle = '#ffd86b';
  ctx.fillRect(x - s * 0.18, y - s * 0.2, s * 0.36, 4);
  ctx.fillRect(x - 2, y - s * 0.2, 4, s * 0.44);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#c9b27a';
    ctx.fillRect(x - s - 5, y - s * 0.3 + i * s * 0.28, 5, 5);
    ctx.fillRect(x + s, y - s * 0.3 + i * s * 0.28, 5, 5);
  }
  drawFace(x, y + s * 0.18, s * 0.25, 'happy');
}

/* ================================================================
   班次結算 / 最終成績
   ================================================================ */
function updateResult(dt) {
  if (!result) return;
  result.t += dt;
  result.shown = result.score * Math.min(1, result.t / 1.15);
  if (result.stars > 0) {
    for (let i = 0; i < result.stars; i++) {
      const at = 0.62 + i * 0.22;
      if (result.t >= at && result.sfxStar < i) {
        result.sfxStar = i; Sfx.star(i);
        FX.stars(480 - 78 + i * 78, 278, '#ffd93d');
      }
    }
  }
  if (!result.confetti && result.stars === 3 && result.t > 1.1) {
    result.confetti = true;
    for (let i = 0; i < 4; i++) FX.burst(rand(260, 700), rand(110, 300), ['#ffd93d', '#7fe0a0', '#7fd4ff', '#ff9db0'], 18, 220, 'star');
  }
}
function drawResult() {
  if (!result) { backToMap(); return; }
  const st = STAGES[result.def.stage - 1];
  drawBackdrop({ top: '#f8feff', bottom: st.bg });
  FX.drawWorld();
  card(230, 34, 500, 432, '#ffffff', INK, 22);
  fillRR(230, 34, 500, 74, 22, st.edge, INK, 3);
  fillRR(230, 84, 500, 24, 0, st.edge);
  text(L('班次結束', 'Shift over'), 252, 70, 15, '#ffffff', 'left', '800', st.deep, 3);
  text(result.def.name, 480, 69, 23, '#ffffff', 'center', '900', st.deep, 5);
  muteButton(902, 10);

  text(result.complete ? L('訂單全部完成！', 'All orders shipped!') : L('訂單沒有出完……', 'Orders not finished...'), 480, 126, 14, result.complete ? '#2f7a45' : '#b5352b', 'center', '800');
  text(String(Math.round(result.shown)), 480, 180, 62, st.deep, 'center', '900');
  fillRR(312, 221, 336, 10, 5, '#e4ebf3');
  fillRR(312, 221, 336 * clamp(result.shown / 100, 0, 1), 10, 5, st.edge);

  const visStars = result.t > 0.55 ? Math.min(result.stars, Math.floor((result.t - 0.55) / 0.22) + 1) : 0;
  for (let i = 0; i < 3; i++) {
    const on = i < result.stars && i < visStars;
    const sc = on ? 1 + Math.sin(Math.min(1, (result.t - (0.55 + i * 0.22)) / 0.22) * Math.PI) * 0.18 : 1;
    drawStar(480 + (i - 1) * 82, 273, 30 * sc, on ? '#ffd83d' : '#e7edf3', on ? '#b78200' : '#b6c3d1');
  }
  text(result.t > 1.15 ? result.verdict : L('結算中……', 'Tallying...'), 480, 324, 18, result.t > 1.15 ? INK : '#8497aa', 'center', '900');
  if (!result.complete) {
    text(ellipsisText(L('訂單沒出完，這次不記分，也不會解鎖下一班。', 'Orders not finished: no score, and the next shift stays locked.'), 440, 13), 480, 344, 13, '#b5352b', 'center', '700');
  }

  const infoY = 354;
  fillRR(294, infoY, 372, 58, 12, st.soft, st.edge, 1.5);
  text(L('出貨 ', 'Shipped ') + result.served + '/' + result.goal, 318, infoY + 18, 14, '#41586f', 'left', '800');
  text(L('平均品質 ', 'Avg quality ') + Math.round(result.avgQ) + '%', 480, infoY + 18, 14, '#41586f', 'center', '800');
  text(L('失單 ', 'Lost orders ') + result.expired, 642, infoY + 18, 14, result.expired ? '#b5352b' : '#41586f', 'right', '800');
  text(L('剩餘時間 ', 'Time left ') + Math.ceil(result.timeLeft) + L(' 秒', 's'), 318, infoY + 41,12, '#6b7f92', 'left', '700');
  if (result.scrapped) text(L('報廢 ', 'Scrapped ') + result.scrapped, 400, infoY + 41,12, '#b5352b', 'center', '800');
  if (result.speed && result.speed !== 1) text(L('速度 ', 'Speed ') + speedLabel(result.speed), 480, infoY + 41,12, '#2f6fb0', 'center', '800');
  text(L('歷史最佳：', 'Best: ') + (store.scores[result.idx] == null ? L('—', '—') : fmtScore(store.scores[result.idx]) + L(' 分', ' pts')), 642, infoY + 41,12, '#6b7f92', 'right', '700');
  if (result.complete) text(L('完成度 ', 'Completion ') + (result.completion || 0) + L('・品質 ', ' / Quality ') + (result.quality || 0) + L('・速度 ', ' / Speed ') + (result.speedScore || 0), 480, infoY + 74, 12, '#41586f', 'center', '800');
  if (result.record && result.t > 1.2) {
    ctx.save(); ctx.translate(640, 180); ctx.rotate(-0.08);
    fillRR(-48, -14, 96, 28, 9, '#ffd84a', INK, 2);
    text('NEW RECORD', 0, 1, 12, INK, 'center', '900');
    ctx.restore();
  }

  button('retry', 138, 484, 178, 44, L('↻ 再來一次', '↻ Retry'), () => { Sfx.click(); startShift(result.idx); }, { color: 'white', size: 17, radius: 13 });
  button('map', 340, 484, 150, 44, L('班表', 'Shifts'), () => { Sfx.click(); backToMap(); }, { color: 'white', size: 17, radius: 13 });
  const nextLabel = !result.complete ? L('回班表', 'Back to Shifts') : result.idx >= 2 ? L('🏆 最終成績', '🏆 Final Results') : L('下一班 ▶', 'Next Shift ▶');
  button('next', 514, 480, 244, 48, nextLabel, () => { Sfx.click(); resultNext(); }, { color: result.complete ? 'yellow' : 'white', size: 19, radius: 14 });
}
function resultNext() {
  if (!result) { backToMap(); return; }
  if (!result.complete) { backToMap(); return; }
  if (result.idx >= 2) {
    if (allDone()) openFinal(); else backToMap();
  } else {
    startBriefing(result.idx + 1);
  }
}

function openFinal() {
  if (!allDone()) { backToMap(); return; }
  const avg = composite();
  let newBest = false;
  if (avg > store.best + 0.0001) { store.best = avg; newBest = true; saveStore(); }
  finalData = { avg, newBest, best: store.best, confirm: false };
  goScene('FINAL');
  Sfx.finalTune();
}
function drawFinalWafer(cx, cy, r, ratio) {
  drawWafer(cx, cy, r, { dies: false, bg: '#eafaf0', rot: 0 });
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r * 0.93, 0, TAU); ctx.clip();
  const n = 13, span = r * 1.72, step = span / n;
  let inside = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const px = cx - span / 2 + i * step, py = cy - span / 2 + j * step;
    if (Math.hypot(px + step / 2 - cx, py + step / 2 - cy) <= r * 0.94) inside++;
  }
  const good = Math.round(inside * clamp(ratio, 0, 1));
  let count = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const px = cx - span / 2 + i * step, py = cy - span / 2 + j * step;
    if (Math.hypot(px + step / 2 - cx, py + step / 2 - cy) > r * 0.94) continue;
    const isGood = count < good; count++;
    ctx.fillStyle = isGood ? '#54c96f' : '#e46a63';
    ctx.globalAlpha = 0.87;
    fillRR(px + 1, py + 1, step - 2, step - 2, 2, ctx.fillStyle);
    ctx.globalAlpha = 0.35; ctx.strokeStyle = '#2b3a55'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 1, py + 1, step - 2, step - 2);
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.lineWidth = 4; ctx.strokeStyle = '#65788f'; ctx.stroke();
  drawFace(cx, cy, r * 0.32, ratio >= 0.6 ? 'happy' : 'sad');
}
function drawFinal() {
  drawBackdrop({ top: '#f5fff7', bottom: '#bfe9c9' });
  text(L('🏆 最終成績', '🏆 Final Results'), 480, 40, 30, '#ffffff', 'center', '900', '#17692c', 8);
  button('home', 14, 12, 104, 44, L('← 班表', '← Shifts'), () => { Sfx.click(); backToMap(); }, { color: 'white', size: 16, radius: 11 });
  muteButton(902, 10);
  if (!finalData || !allDone()) {
    card(280, 170, 400, 180, '#fff', INK, 18);
    text(L('尚未完成三個班次', 'Not all three shifts are cleared'), 480, 230, 24, INK, 'center', '900');
    text(L('先回到班表，把早班、中班、夜班都完成吧！', 'Go back and clear the Morning, Day and Night shifts first!'), 480, 272, 16, '#546b82', 'center', '700');
    button('map', 390, 300, 180, 44, L('◀ 回班表', '◀ Shifts'), () => { Sfx.click(); backToMap(); }, { color: 'yellow', size: 17 });
    return;
  }
  const avg = finalData.avg;
  const grade = gradeOf(avg);
  const totalStars = store.scores.reduce((a, s) => a + starsOf(s), 0);
  card(38, 74, 408, 392, '#ffffff', INK, 20);
  card(460, 74, 462, 392, '#ffffff', INK, 20);
  text(L('整體合格率', 'Overall pass rate'), 72, 108, 15, '#5c738a', 'left', '800');
  text(avg.toFixed(1) + '%', 72, 156, 46, '#17692c', 'left', '900');
  const gradeColors = { S: '#ffcf3d', A: '#63d98a', B: '#5eb8f0', C: '#f0a95e', D: '#e46a63' };
  fillRR(364, 96, 56, 56, 15, gradeColors[grade], INK, 3);
  text(grade, 392, 124, 32, '#ffffff', 'center', '900', 'rgba(43,58,85,.55)', 3);
  drawFinalWafer(240, 296, 104, avg / 100);
  text('★ ' + totalStars + L(' / 9 顆星', ' / 9 stars'), 240, 424, 17, '#3f5d48', 'center', '900');
  text(L('綠色＝好晶片　紅色＝壞晶片', 'Green = good chip   Red = bad chip'), 240, 448,12, '#70857a', 'center', '600');

  text(L('三個班次成績', 'Shift scores'), 492, 106, 16, '#41586f', 'left', '900');
  SHIFTS.forEach((sh, i) => {
    const x = 508 + i * 130;
    const v = clamp(store.scores[i] || 0, 0, 100);
    const h = 198 * v / 100;
    const st = STAGES[sh.stage - 1];
    fillRR(x, 174, 96, 198, 8, 'rgba(43,58,85,.08)');
    fillRR(x, 372 - h, 96, Math.max(4, h), 8, st.edge);
    text(String(Math.round(v)), x + 48, 372 - h - 12, 12, st.deep, 'center', '900');
    text(sh.short, x + 48, 392,12, '#5f7488', 'center', '800');
    const sn = starsOf(v);
    for (let k = 0; k < 3; k++) drawStar(x + 30 + k * 18, 412, 6.5, k < sn ? '#ffd83d' : '#dbe5ee', k < sn ? '#a87900' : '#b6c3d1');
  });
  wrapText(verdictOf(avg), 492, 432, 400, 13, 17, '#2b3a55', '700');
  text(L('歷史最佳合格率：', 'Best pass rate: ') + finalData.best.toFixed(1) + '%' + (finalData.newBest ? L('　新紀錄！', '  New record!') : ''), 492, 454,12, '#4f6a53', 'left', '800');

  button('map', 236, 490, 170, 44, L('◀ 班表', '◀ Shifts'), () => { Sfx.click(); backToMap(); }, { color: 'white', size: 17, radius: 12 });
  const label = finalData.confirm ? L('⚠ 再按一次重新挑戰', '⚠ Click again to restart') : L('↻ 重新挑戰三班', '↻ Replay all shifts');
  button('restart', 434, 484, 300, 48, label, () => {
    if (!finalData.confirm) { finalData.confirm = true; Sfx.warn(); return; }
    Sfx.click();
    store.scores = new Array(3).fill(null);
    saveStore();
    result = null; finalData = null; shift = null;
    goScene('MAP');
  }, { color: finalData.confirm ? 'red' : 'green', size: 18, radius: 14 });
}

/* ================================================================
   輸入、主迴圈、除錯與測試
   ================================================================ */
function clickTarget(x, y) {
  const hit = (o, pad) => x >= o.x - o.w / 2 - pad && x <= o.x + o.w / 2 + pad && y >= o.y - o.h / 2 - pad && y <= o.y + o.h / 2 + pad;
  if (hit(SOURCE, 24)) return { kind: 'source', idx: 0 };
  if (hit(SHIPPING, 24)) return { kind: 'shipping', idx: 0 };
  for (let i = 0; i < SHELVES.length; i++) if (hit(SHELVES[i], 14)) return { kind: 'shelf', idx: i };
  for (const s of STATIONS) if (hit(s, 10)) return { kind: 'station', idx: s.idx };
  return null;
}
function kitchenDown(x, y) {
  if (!shift || shift.phase !== 'play' || shift.paused) return;
  const t = clickTarget(x, y);
  if (t) {
    shift.pending = { kind: t.kind, idx: t.idx };
    shift.target = approachPoint(t.kind, t.idx);
    const c = interactCenter(t.kind, t.idx);
    if (dist(shift.player.x, shift.player.y, c.x, c.y) <= c.r) {
      shift.pending = null; shift.target = null;
      interact(t.kind, t.idx);
    }
  } else {
    shift.pending = null;
    shift.target = { x: clamp(x, 42, 918), y: clamp(y, 100, 518) };
  }
}
function kitchenE() {
  if (!shift || shift.action || shift.phase !== 'play') return;
  const near = nearestInteract();
  if (near) interact(near.kind, near.idx);
  else { say(L('先靠近工作站或原料區，再按 E', 'Get close to a station or the Raw Sand, then press E'), '#ffd0a0'); Sfx.bad(); }
}
function hudOrderHit(x, y) {
  // 訂單卡在 HUD 中段（x 352–604、y 24–68），點一下就切換要做哪張單的路線。
  if (!shift || !shift.orders || !shift.orders.length) return -1;
  if (x < 352 || x > 604 || y < 22 || y > 70) return -1;
  const gap = 6, ow = 252;
  const cw = Math.floor((ow - Math.max(0, shift.orders.length - 1) * gap) / Math.max(1, shift.orders.length));
  for (let i = 0; i < shift.orders.length; i++) {
    const left = 352 + i * (cw + gap);
    if (x >= left && x <= left + cw) return i;
  }
  return -1;
}
function onDown(x, y) {
  if (hitButtons(x, y)) return;
  if (scene === 'TITLE' || scene === 'BRIEFING' || scene === 'RESULT' || scene === 'FINAL') return;
  if (scene === 'MAP') { mapHit(x, y); return; }
  if (scene === 'PLAY' && shift) {
    if (shift.card != null) return;
    if (shift.paused || shift.phase === 'prep' || shift.phase === 'done') return;
    const oi = hudOrderHit(x, y);
    if (oi >= 0) {
      shift.focus = oi;
      syncOrder();
      Sfx.click();
      const r = routeOf(shift.orders[oi].route);
      say(L('改做 ', 'Now making ') + r.chip + L('：新拿的晶圓會做這種', ': new wafers will be this type'), '#ffffff');
      return;
    }
    if (shift.touchBtn && Math.hypot(x - shift.touchBtn.x, y - shift.touchBtn.y) <= shift.touchBtn.r + 4) {
      shift.touchE = true;
      kitchenE();
      return;
    }
    if (shift.action) {
      if (shift.action.down) shift.action.down(x, y);
      return;
    }
    kitchenDown(x, y);
  }
}
function onMove(x, y) {
  if (scene !== 'PLAY' || !shift || shift.paused) return;
  if (shift.touchE) return;
  if (shift.card != null) return;
  if (shift.action) { if (shift.action.move) shift.action.move(x, y); return; }
  if (pointer.down && !shift.pending && shift.phase === 'play') {
    shift.target = { x: clamp(x, 42, 918), y: clamp(y, 100, 518) };
  }
}
function onUp(x, y) {
  if (shift) shift.touchE = false;
  if (scene === 'PLAY' && shift && !shift.paused && shift.action && shift.action.up) shift.action.up(x, y);
}
function escapeAction() {
  if (scene === 'TITLE') return;
  if (scene === 'MAP') { Sfx.click(); goScene('TITLE'); return; }
  if (scene === 'BRIEFING') { Sfx.click(); backToMap(); return; }
  if (scene === 'PLAY') { if (shift) togglePause(); return; }
  if (scene === 'RESULT' || scene === 'FINAL') { Sfx.click(); backToMap(); return; }
}
function keyDown(k, repeat) {
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  if (k === 'Escape') { escapeAction(); return; }
  if (scene === 'TITLE') { if (!repeat && (k === 'Enter' || k === ' ')) { Sfx.click(); goScene('MAP'); } return; }
  if (scene === 'MAP') { if (!repeat && k === 'Enter') { Sfx.click(); startBriefing(allDone() ? 0 : nextUnfinished()); } return; }
  if (scene === 'BRIEFING') { if (!repeat && k === 'Enter') { Sfx.click(); startShift(selectedShift); } return; }
  if (scene === 'RESULT') { if (!repeat && k === 'Enter') { Sfx.click(); resultNext(); } return; }
  if (scene === 'FINAL') { if (!repeat && k === 'Enter') { Sfx.click(); backToMap(); } return; }
  if (scene === 'PLAY' && shift) {
    if (shift.card != null) {
      if (!repeat && (k === 'e' || k === 'E' || k === ' ' || k === 'Enter')) dismissCard();
      return;
    }
    if (shift.paused) return;
    if (shift.phase !== 'play') return;
    if (shift.action) {
      if (!repeat && shift.action.key) shift.action.key(k, true);
      return;
    }
    if (!repeat && (k === 'e' || k === 'E' || k === ' ' || k === 'Enter')) { kitchenE(); return; }
  }
}
function keyUp(k) {
  keys[k] = false;
  if (scene === 'PLAY' && shift && !shift.paused && shift.action && shift.action.key) shift.action.key(k, false);
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  ensureAudio();
  if (e.pointerType === 'touch') touchMode = true;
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
  if (shift) shift.touchE = false;
  if (scene === 'PLAY' && shift && shift.action && shift.action.up) shift.action.up(pointer.x, pointer.y);
});

window.addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === ' ' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Enter') e.preventDefault();
  ensureAudio();
  keys[k] = true;
  keyDown(k, e.repeat);
}, { passive: false });
window.addEventListener('keyup', (e) => {
  keyUp(e.key);
});
window.addEventListener('blur', () => {
  keys = {};
  if (shift && shift.action && shift.action.key) shift.action.key(' ', false);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) lastFrame = performance.now();
});

/* ---------------- loop ---------------- */
function update(dt) {
  sceneT += dt;
  FX.update(dt);
  if (scene === 'PLAY') updateShift(dt * gameSpeed);
  else if (scene === 'RESULT') updateResult(dt);
}
function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  BTNS.length = 0;
  ctx.save();
  if (FX.shake > 0) ctx.translate(rand(-FX.shake, FX.shake) * 0.35, rand(-FX.shake, FX.shake) * 0.35);
  if (scene === 'TITLE') drawTitle();
  else if (scene === 'MAP') drawMap();
  else if (scene === 'BRIEFING') drawBriefing();
  else if (scene === 'PLAY') drawShift();
  else if (scene === 'RESULT') drawResult();
  else if (scene === 'FINAL') drawFinal();
  ctx.restore();
  FX.drawScreen();
}
function drawCrash(err) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = 'rgba(20,30,45,.92)'; ctx.fillRect(0, 0, W, H);
  text(L('遊戲發生錯誤', 'Something went wrong'), 480, 220, 28, '#ffb0a0', 'center', '900');
  text(String((err && err.message) || err).slice(0, 80), 480, 262, 13, '#ffffff', 'center', '600');
  text(L('按 F5 重新載入，或回報此訊息。', 'Press F5 to reload, or report this message.'), 480, 298, 14, '#b9cee0', 'center', '700');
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
/* 自動玩家：只透過 interact()／startStationAction() 操作，用 updateShift(0.05) 推進時間。
   skill 0〜1：越高表示操作越熟練（小遊戲花更少時間、品質更高、較少手忙腳亂）。 */
const simState = { task: null, actionT: 0, actionDur: 0, actionQ: 0, wait: 0 };
function simDecide() {
  const st = shift;
  if (!st || st.phase !== 'play' || st.action || simState.task) return;
  const held = st.wafer;
  if (held && held.step >= 12) {
    // 完成品只有路線相符的訂單收；沒有對應訂單就先放暫存台等單。
    if (matchingOrderIndex(held.route) >= 0) { simState.task = { kind: 'shipping', idx: 0 }; return; }
    const free = st.shelves.findIndex((w) => !w);
    if (free >= 0) { simState.task = { kind: 'shelf', idx: free }; return; }
    return;
  }
  // 手上有晶圓、但設備已經完成：先暫存手上的，才收得到。避免設備放到燒掉。
  if (held && readyMachine() >= 0) {
    const free = st.shelves.findIndex((w) => !w);
    if (free >= 0) { simState.task = { kind: 'shelf', idx: free }; return; }
  }
  if (!held) {
    const rm = readyMachine();
    if (rm >= 0) { simState.task = { kind: 'station', idx: rm }; return; }
    let best = -1, bestStep = -1;
    st.shelves.forEach((w, i) => { if (w && w.step < 12 && w.step > bestStep) { best = i; bestStep = w.step; } });
    if (best >= 0) { simState.task = { kind: 'shelf', idx: best }; return; }
  }
  if (held) {
    const idx = held.step;
    if (STATIONS[idx].auto) {
      if (!st.st[idx].wafer) simState.task = { kind: 'station', idx };
      return;
    }
    simState.task = { kind: 'station', idx };
    return;
  }
  if (activeWaferCount() < MAX_WAFERS) {
    // 取原料前先把焦點切到最急的訂單，新晶圓就會做那個路線。
    if (st.orders && st.orders.length) {
      let bi = 0;
      st.orders.forEach((o, i) => { if (o && st.orders[bi] && o.patience < st.orders[bi].patience) bi = i; });
      st.focus = bi;
      syncOrder();
    }
    simState.task = { kind: 'source', idx: 0 };
  }
}
function simulate(shiftIndex, skill) {
  const sk = clamp(Number(skill) || 0.5, 0.1, 1);
  const si = clamp(parseInt(shiftIndex, 10) || 0, 0, 2);
  startShift(si, true);
  const dt = 0.05;
  simState.task = null; simState.actionT = 0; simState.actionDur = 0; simState.actionQ = 0; simState.wait = 0;
  let guard = 0, snap = null;
  while (scene === 'PLAY' && guard < 8000) {
    if (shift && shift.phase === 'play') {
      if (shift.action) {
        simState.actionT += dt;
        if (simState.actionT >= simState.actionDur) {
          shift.action.score = () => simState.actionQ;
          shift.action.done = true;
          completeStationAction();
          simState.actionT = 0; simState.actionDur = 0;
        }
      } else if (simState.wait > 0) {
        simState.wait = Math.max(0, simState.wait - dt);
      } else if (simState.task) {
        const pt = approachPoint(simState.task.kind, simState.task.idx);
        const p = shift.player;
        const d = Math.hypot(pt.x - p.x, pt.y - p.y);
        if (d <= 8) {
          const t = simState.task; simState.task = null;
          interact(t.kind, t.idx);
          if (shift.action) {
            simState.actionDur = Math.max(0.3, sk * shift.action.limit);
            simState.actionQ = clamp(40 + 60 * sk, 0, 100);
            simState.actionT = 0;
          }
        } else {
          const mv = Math.min(d, 265 * dt);
          p.x += (pt.x - p.x) / d * mv; p.y += (pt.y - p.y) / d * mv;
        }
      } else {
        simDecide();
        // 技巧越低越容易手忙腳亂，白白多等一下。
        if (simState.task && Math.random() < (1 - sk) * 0.25) simState.wait = rand(1.5, 3.5);
      }
    }
    updateShift(dt);
    if (shift) {
      // 失敗場次用得到：最後一刻的產線狀態（除錯用，跑完會從結果裡拿掉）。
      snap = {
        t: Math.round(shift.time * 10) / 10,
        held: shift.wafer ? shift.wafer.step : null,
        heldRoute: shift.wafer ? shift.wafer.route : null,
        racks: shift.shelves.map((w) => (w ? w.step : null)),
        machines: shift.st.map((m, i) => (STATIONS[i].auto ? m.mode : null)),
        orders: shift.orders ? shift.orders.map((o) => o.route) : null,
        task: simState.task ? simState.task.kind + ':' + simState.task.idx : null,
        wait: Math.round(simState.wait * 10) / 10
      };
    }
    guard++;
  }
  const r = result
    ? { complete: !!result.complete, served: result.served, goal: result.goal, timeLeft: Math.round(result.timeLeft * 10) / 10, score: result.score, expired: result.expired, scrapped: result.scrapped || 0 }
    : { complete: false, served: 0, goal: SHIFTS[si].goal, timeLeft: 0, score: 0, expired: 0, scrapped: 0 };
  if (!r.complete) r.last = snap;
  shift = null; result = null;
  goScene('MAP');
  return r;
}
function simulateBatch(shiftIndex, skill, n) {
  const prevSave = saveEnabled;
  const snapScores = store.scores.slice(), snapBest = store.best;
  saveEnabled = false;
  const count = clamp(parseInt(n, 10) || 20, 1, 200);
  const runs = [];
  for (let i = 0; i < count; i++) runs.push(simulate(shiftIndex, skill));
  const okRuns = runs.filter((r) => r.complete);
  const avgLeft = okRuns.length ? okRuns.reduce((a, r) => a + r.timeLeft, 0) / okRuns.length : 0;
  const avgScore = runs.reduce((a, r) => a + r.score, 0) / runs.length;
  store.scores = snapScores; store.best = snapBest; saveEnabled = prevSave;
  goScene('MAP');
  return {
    shift: clamp(parseInt(shiftIndex, 10) || 0, 0, 2) + 1, skill: Number(skill),
    runs: count, completed: okRuns.length,
    rate: Math.round(okRuns.length / count * 1000) / 1000,
    avgTimeLeft: Math.round(avgLeft * 10) / 10, avgScore: Math.round(avgScore * 10) / 10,
    served: runs.map((r) => r.served),
    failed: runs.filter((r) => !r.complete).map((r) => r.last).slice(0, 4)
  };
}
window.__wf = {
  jump(n) {
    const i = clamp((parseInt(n, 10) || 1) - 1, 0, 2);
    startShift(i, true);
    return this.state();
  },
  tick(dt, times) {
    const d = clamp(Number(dt) || 0.016, 0.001, 0.05);
    const n = clamp(parseInt(times, 10) || 1, 1, 30000);
    for (let i = 0; i < n; i++) update(d);
    return this.state();
  },
  reset() {
    try { localStorage.removeItem(activeSaveKey()); } catch (e) {}
    store.scores = new Array(3).fill(null);
    store.best = 0;
    result = null; finalData = null; shift = null;
    goScene('TITLE');
    return this.state();
  },
  combo(txt, dur) { FX.combo(txt || L('NICE！', 'NICE!')); if (dur) FX.comboT = clamp(Number(dur) || 0, 0, 30); return this.state(); },
  redraw() { try { draw(); } catch (e) { return 'draw error ' + e.message; } return 'ok'; },
  fxState() { return { msg: FX.comboMsg, t: FX.comboT }; },
  orderPatience(v) { if (shift && shift.order) shift.order.patience = clamp(Number(v) || 0, 0, shift.order.max); return this.state(); },
  state() {
    return {
      scene, shift: shift ? shift.idx + 1 : null,
      phase: shift ? shift.phase : null,
      served: shift ? shift.served : null,
      goal: shift ? shift.def.goal : null,
      time: shift ? shift.time : null,
      patience: shift && shift.order ? shift.order.patience : null,
      waferStep: shift && shift.wafer ? shift.wafer.step : null,
      player: shift ? { x: Math.round(shift.player.x), y: Math.round(shift.player.y) } : null,
      msg: shift ? shift.msg : null,
      action: shift && shift.action ? shift.action.title : null,
      actionParams: shift && shift.action && shift.action.params ? shift.action.params : null,
      paused: shift ? !!shift.paused : false,
      resultScore: result ? result.score : null,
      scores: store.scores.slice(), best: store.best, combo, speed: gameSpeed,
      machines: shift ? shift.st.map((m, i) => STATIONS[i].auto ? m.mode + (m.wafer ? '' : '-empty') : null) : null,
      racks: shift ? shift.shelves.map((w) => (w ? w.step : null)) : null, scrapped: shift ? shift.scrapped : null, onLine: shift ? activeWaferCount() : null,
      orders: shift && shift.orders ? shift.orders.map((o) => ({ route: o.route, name: o.name, patience: Math.round(o.patience * 10) / 10 })) : null,
      focus: shift ? shift.focus : null,
      waferRoute: shift && shift.wafer ? shift.wafer.route : null
    };
  },
  shifts: () => 3,
  stations: () => STATIONS.length,
  simulate: (si, skill) => simulate(si, skill),
  simulateBatch: (si, skill, n) => simulateBatch(si, skill, n)
};

/* ---------------- self test ---------------- */
function testSetWaferReady(step) {
  const fo = focusedOrder();
  shift.wafer = { step, q: new Array(step).fill(80), route: fo ? fo.route : ROUTES[0].key };
  shift.player.x = STATIONS[step] ? STATIONS[step].x : 480;
  shift.player.y = STATIONS[step] ? STATIONS[step].approachY : 300;
}
function testFinishStation(q) {
  if (!shift || !shift.action) return false;
  shift.action.score = () => q;
  shift.action.done = true;
  completeStationAction();
  return true;
}
function autoCompleteShift(idx) {
  startShift(idx, true);
  const goal = SHIFTS[idx].goal;
  for (let n = 0; n < goal; n++) {
    const fo = focusedOrder();
    shift.wafer = { step: 0, q: [], route: fo ? fo.route : ROUTES[0].key };
    for (let i = 0; i < 12; i++) {
      shift.player.x = STATIONS[i].x;
      shift.player.y = STATIONS[i].approachY;
      if (STATIONS[i].auto) {
        interact('station', i);                       // 放入
        if (!shift.st[i].wafer) return false;
        shift.st[i].mode = 'done'; shift.st[i].t = 0;
        interact('station', i);                       // 取出
        if (!shift.wafer || shift.wafer.step !== i + 1) return false;
        continue;
      }
      startStationAction(i);
      if (!shift.action) return false;
      testFinishStation(88);
    }
    shift.player.x = SHIPPING.approachX;
    shift.player.y = SHIPPING.y;
    interact('shipping', 0);
    if (shift && shift.phase === 'done') {
      for (let k = 0; k < 50 && scene === 'PLAY'; k++) updateShift(0.05);
    }
  }
  return scene === 'RESULT';
}
function actionFuzz() {
  const errors = [];
  startShift(1, true);
  for (let i = 0; i < 12; i++) {
    if (!shift || shift.phase !== 'play') { errors.push('shift ended before action ' + i); break; }
    shift.wafer = { step: i, q: new Array(i).fill(80), route: (focusedOrder() || ROUTES[0]).route };
    shift.player.x = STATIONS[i].x;
    shift.player.y = STATIONS[i].approachY;
    shift.action = null;
    if (STATIONS[i].auto) continue;
    startStationAction(i);
    if (!shift.action) { errors.push('action ' + i + ' failed to start'); continue; }
    try { draw(); } catch (e) { errors.push('action ' + i + ' draw: ' + e.message); }
    let guard = 0;
    while (shift.action && guard < 90) {
      const a = shift.action;
      if (guard % 2 === 0 && a.down) a.down(rand(AL, AL + AW), rand(AT, AT + AH));
      if (guard % 5 === 0 && a.move) a.move(rand(AL, AL + AW), rand(AT, AT + AH));
      if (guard % 7 === 0 && a.up) a.up(rand(AL, AL + AW), rand(AT, AT + AH));
      if (guard % 11 === 0 && a.key) {
        const kk = pick([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', '1', '2', '3', 'Enter']);
        a.key(kk, true);
      }
      updateShift(0.05);
      guard++;
    }
    if (shift && shift.action) errors.push('action ' + i + ' stuck');
    if (shift && shift.wafer && shift.wafer.q.length > i) {
      const q = shift.wafer.q[shift.wafer.q.length - 1];
      if (!(q >= 0 && q <= 100)) errors.push('action ' + i + ' quality ' + q);
    } else if (shift && shift.phase === 'play') {
      errors.push('action ' + i + ' did not record quality');
    }
  }
  goScene('MAP');
  return errors;
}
function machineTest() {
  // 自動設備：放入 → 完成 → 及時取出得 100；另一台放到報廢；暫存台放下再拿起
  const errs = [];
  startShift(0, true);
  shift.wafer = { step: 1, q: [80], route: (focusedOrder() || ROUTES[0]).route };
  interact('station', 1);
  if (shift.wafer || shift.st[1].mode !== 'running') errs.push('load failed');
  for (let k = 0; k < Math.ceil((STATIONS[1].dur + 0.5) / 0.05); k++) updateMachines(0.05);
  if (shift.st[1].mode !== 'done') errs.push('not done after duration');
  interact('station', 1);
  if (!shift.wafer || shift.wafer.step !== 2 || Math.round(shift.wafer.q[1]) !== 100) errs.push('collect quality ' + (shift.wafer && shift.wafer.q[1]));
  interact('shelf', 0);
  if (shift.wafer || !shift.shelves[0]) errs.push('park failed');
  interact('shelf', 0);
  if (!shift.wafer || shift.shelves[0]) errs.push('pick up failed');
  shift.shelves[1] = shift.wafer; shift.wafer = { step: 4, q: [80, 80, 80, 80], route: (focusedOrder() || ROUTES[0]).route };
  interact('station', 4);
  for (let k = 0; k < Math.ceil((STATIONS[4].dur + AUTO_BURN + 0.5) / 0.05); k++) updateMachines(0.05);
  if (shift.st[4].wafer || shift.scrapped !== 1) errs.push('scrap failed');
  goScene('MAP'); shift = null;
  return errs;
}
function touchTest() {
  // 觸控：大按鈕要出現、至少 44 CSS px，按下去要能互動並保有長按狀態。
  const errs = [];
  const prev = touchMode;
  try {
    touchMode = true;
    startShift(0, true);
    shift.player.x = SOURCE.approachX; shift.player.y = SOURCE.y;
    draw();
    const b = shift.touchBtn;
    if (!b) errs.push('touch button missing');
    else {
      const scale = W / Math.max(1, canvas.getBoundingClientRect().width);
      if ((b.r * 2) / scale < 44) errs.push('touch button smaller than 44 css px');
      onDown(b.x, b.y);
      if (!shift.wafer) errs.push('touch button did not interact');
      if (!shift.touchE) errs.push('touch hold state not set');
    }
  } catch (e) { errs.push('exception: ' + e.message); }
  touchMode = prev;
  shift = null;
  goScene('MAP');
  return errs;
}
function cardTest() {
  // 知識卡：第一次靠近工站要打開、打開時時間停止、關掉後時間恢復。
  const errs = [];
  let raw = null;
  try { raw = localStorage.getItem(SEEN_KEY); } catch (e) {}
  const snap = new Set(seenStations);
  try {
    resetSeen();
    startShift(0, false);
    for (let k = 0; k < 60 && shift && shift.phase === 'prep'; k++) updateShift(0.05);
    // 出生點附近有工站，但空手時不應該彈卡。
    updateShift(0.05);
    if (shift.card != null) errs.push('card opened at spawn without a wafer');
    shift.wafer = { step: 0, q: [], route: (focusedOrder() || ROUTES[0]).route };
    shift.player.x = STATIONS[0].x; shift.player.y = STATIONS[0].approachY;
    updateShift(0.05);
    if (shift.card == null) errs.push('card did not open');
    if (!seenStations.has(0)) errs.push('card not recorded as seen');
    const t0 = shift.time;
    for (let k = 0; k < 30; k++) updateShift(0.05);
    if (Math.abs(shift.time - t0) > 0.0001) errs.push('time moved while card open');
    dismissCard();
    updateShift(0.05);
    if (shift.card != null) errs.push('card did not close');
    if (!(shift.time < t0)) errs.push('time did not resume');
  } catch (e) { errs.push('exception: ' + e.message); }
  seenStations = snap;
  try { if (raw === null) localStorage.removeItem(SEEN_KEY); else localStorage.setItem(SEEN_KEY, raw); } catch (e) {}
  shift = null;
  goScene('MAP');
  return errs;
}
function simTest() {
  // 自動玩家 API：跑一場早班，確認會回到班表並回傳統計欄位。
  const errs = [];
  const prevScores = store.scores.slice(), prevBest = store.best;
  const r = simulateBatch(0, 0.5, 1);
  if (!r || r.runs !== 1 || r.shift !== 1) errs.push('simulateBatch shape');
  else if (typeof r.rate !== 'number' || typeof r.avgTimeLeft !== 'number' || !Array.isArray(r.served)) errs.push('simulateBatch fields');
  if (scene !== 'MAP') errs.push('simulateBatch did not return to map');
  store.scores = prevScores; store.best = prevBest;
  goScene('MAP');
  return errs;
}
function fxLayoutTest() {
  // 操作面板開啟＋耐心偏低＋連擊大字：這些新畫法都要能正常畫出來。
  const errs = [];
  startShift(0, true);
  testSetWaferReady(2);
  startStationAction(2);
  if (!shift.action) { goScene('MAP'); shift = null; return ['action not started']; }
  shift.order.patience = shift.order.max * 0.1;
  FX.combo('TEST');
  try { draw(); } catch (e) { errs.push('draw with combo/low patience: ' + e.message); }
  if (!FX.comboMsg) errs.push('combo message missing');
  shift.action = null;
  FX.reset();
  goScene('MAP'); shift = null;
  return errs;
}
function sliceRandomTest() {
  // 切薄片：每次的綠色目標位置與指針速度都要不一樣，且計分仍看離目標多近。
  const errs = [], bands = [], limits = [];
  for (let i = 0; i < 6; i++) {
    startShift(0, true);
    testSetWaferReady(2);
    startStationAction(2);
    if (!shift.action || !shift.action.params) { errs.push('slice action not started'); break; }
    bands.push(shift.action.params.bandC);
    limits.push(shift.action.limit);
  }
  if (new Set(bands.map((b) => b.toFixed(3))).size < 3) errs.push('slice band not random: ' + bands.map((b) => b.toFixed(2)).join(','));
  if (Math.min(...bands) < 0.35 || Math.max(...bands) > 0.75) errs.push('slice band out of 0.35-0.75: ' + bands.map((b) => b.toFixed(2)).join(','));
  if (new Set(limits.map((l) => l.toFixed(3))).size < 2) errs.push('slice pointer speed not random');
  startShift(0, true);
  testSetWaferReady(2);
  startStationAction(2);
  if (!shift.action) errs.push('slice action not started (scoring)');
  else {
    const a = shift.action;
    a.t = a.params.bandC * a.limit;
    a.down();
    if (a.score() < 95) errs.push('slice perfect timing scored ' + a.score());
    startShift(0, true);
    testSetWaferReady(2);
    startStationAction(2);
    const b = shift.action;
    b.t = Math.min(0.99, b.params.bandC + 0.3) * b.limit;
    b.down();
    if (!(b.score() < 40)) errs.push('slice off-target timing scored ' + b.score());
  }
  goScene('MAP'); shift = null;
  return errs;
}
function packageFeedbackTest() {
  // 封裝品檢：作答後要停留約 0.7 秒看得到紅綠回饋，壓線作答也不能被判超時。
  const errs = [];
  startShift(0, true);
  testSetWaferReady(11);
  startStationAction(11);
  if (!shift.action) { goScene('MAP'); shift = null; return ['package action not started']; }
  shift.action.key('ArrowRight', true);
  if (shift.action.done) errs.push('package closed immediately after answer');
  updateShift(0.05);
  if (!shift.action) errs.push('package closed before feedback delay');
  if (shift.wafer && shift.wafer.step !== 11) errs.push('wafer advanced before feedback delay');
  try { draw(); } catch (e) { errs.push('package feedback draw: ' + e.message); }
  for (let k = 0; k < 20 && shift && shift.action; k++) updateShift(0.05);
  if (shift && shift.action) errs.push('package did not close after feedback delay');
  if (shift && (!shift.wafer || shift.wafer.step !== 12)) errs.push('package did not advance wafer');
  startShift(0, true);
  testSetWaferReady(11);
  startStationAction(11);
  if (!shift.action) errs.push('package action not started (late)');
  else {
    shift.action.t = shift.action.limit - 0.02;
    shift.action.key('ArrowLeft', true);
    updateShift(0.05);
    if (!shift.action) errs.push('late answer cut by timeout');
    for (let k = 0; k < 20 && shift && shift.action; k++) updateShift(0.05);
    if (shift && shift.action) errs.push('late answer stuck');
  }
  goScene('MAP'); shift = null;
  return errs;
}
function routeTest() {
  // 批次 3-1：多張訂單、四種路線、只有指定路線能交單、出貨分數要拆成三塊。
  const errs = [];
  for (let i = 0; i < 3; i++) {
    startShift(i, true);
    const want = ORDERS_PER_SHIFT[i];
    const os = shift.orders || [];
    if (os.length !== want) errs.push('S' + (i + 1) + ' order count ' + os.length + ' != ' + want);
    const keys = os.map((o) => o.route);
    if (new Set(keys).size !== keys.length) errs.push('S' + (i + 1) + ' duplicate routes ' + keys.join(','));
    if (keys.some((k) => !ROUTE_MAP[k])) errs.push('S' + (i + 1) + ' unknown route ' + keys.join(','));
    if (shift.order !== os[0]) errs.push('S' + (i + 1) + ' focus alias mismatch');
  }
  // 取原料時，晶圓路線跟著目前聚焦的訂單
  startShift(2, true);
  shift.focus = 1; syncOrder();
  const want = shift.orders[1].route;
  shift.player.x = SOURCE.approachX; shift.player.y = SOURCE.y;
  interact('source', 0);
  if (!shift.wafer) errs.push('source gave no wafer');
  else if (shift.wafer.route !== want) errs.push('source route ' + shift.wafer.route + ' != ' + want);
  // 路線相符 → 出貨 +1，該張訂單換成新單
  if (shift.wafer) {
    shift.wafer.step = 12;
    shift.wafer.q = new Array(12).fill(90);
    const before = shift.orders[1].id;
    interact('shipping', 0);
    if (shift.served !== 1) errs.push('matching route did not ship (served=' + shift.served + ')');
    if (shift.wafer) errs.push('wafer not consumed when shipping');
    if (!shift.orders[1] || shift.orders[1].id === before) errs.push('filled order was not replaced');
  }
  // 路線不符 → 不能出貨
  shift.wafer = { step: 12, q: new Array(12).fill(90), route: 'NONE' };
  interact('shipping', 0);
  if (shift.served !== 1) errs.push('mismatched route still shipped');
  if (!shift.wafer) errs.push('mismatched wafer was consumed');
  // 出貨分數拆成完成度／品質／速度
  const d = shift.deliveries[0];
  if (!d) errs.push('no delivery record');
  else {
    if (!(d.completion > 0 && d.completion <= 100)) errs.push('completion ' + d.completion);
    if (!(d.quality > 0 && d.quality <= 100)) errs.push('quality ' + d.quality);
    if (!(d.speed >= 0 && d.speed <= 100)) errs.push('speed ' + d.speed);
    if (!(d.score >= 0 && d.score <= 100)) errs.push('delivery score ' + d.score);
    if (!ROUTE_MAP[d.route]) errs.push('delivery route ' + d.route);
  }
  // 訂單名稱跟著路線
  (shift.orders || []).forEach((o) => { if (o.name !== routeOf(o.route).chip) errs.push('order name ' + o.name + ' != route ' + o.route); });
  // 加倍站：D 車用的 10、12 站權重 2；A 標準沒有加倍站
  const qa = new Array(12).fill(50); qa[9] = 100; qa[11] = 100;
  const avgD = waferAvg({ route: 'D', q: qa }), avgA = waferAvg({ route: 'A', q: qa });
  if (Math.abs(avgA - 700 / 12) > 0.01) errs.push('route A avg ' + avgA);
  if (Math.abs(avgD - 900 / 14) > 0.01) errs.push('route D weighted avg ' + avgD);
  ROUTES.forEach((r) => { if (r.key !== 'A' && r.focus.length !== 2) errs.push('route ' + r.key + ' focus ' + r.focus.length); });
  // 出貨後聚焦的訂單被換掉時，shift.order 也要同步
  syncOrder();
  if (shift.order !== focusedOrder()) errs.push('order alias out of sync');
  goScene('MAP'); shift = null;
  return errs;
}
function tapTest() {
  // 44×44 CSS px 觸控目標：小按鈕的可點範圍要放寬，但不能把整排按鈕糊在一起。
  const errs = [];
  const padSmall = tapPadFor(60, 20, 0.6944);   // 812×375 時的縮放（1 邏輯 px ≈ 0.694 CSS px）
  if (!(padSmall.x > 0 && padSmall.x <= TAP_MAX_PAD)) errs.push('small pad x ' + padSmall.x);
  if (!(padSmall.y > 0 && padSmall.y <= TAP_MAX_PAD)) errs.push('small pad y ' + padSmall.y);
  const padBig = tapPadFor(200, 80, 0.6944);
  if (padBig.x !== 0 || padBig.y !== 0) errs.push('big button should not pad ' + padBig.x + ',' + padBig.y);
  // 實際按鈕尺寸在 812×375 與桌面縮放下，可點範圍都要 ≥44×44 CSS px。
  const effCss = (w, h, s) => { const p = tapPadFor(w, h, s); return { w: (w + p.x * 2) * s, h: (h + p.y * 2) * s }; };
  [[104, 44], [46, 44], [40, 44], [62, 44], [108, 44], [178, 44], [244, 48]].forEach((pair) => {
    [0.6944, 1.3333].forEach((s) => {
      const e = effCss(pair[0], pair[1], s);
      if (e.w < 43.9 || e.h < 43.9) errs.push('tap ' + pair[0] + 'x' + pair[1] + '@' + s + ' -> ' + e.w.toFixed(1) + 'x' + e.h.toFixed(1) + ' CSS');
    });
  });
  const prev = BTNS.slice();
  BTNS.length = 0;
  let hits = 0;
  button('tapProbe', 400, 300, 60, 20, '', () => { hits++; }, { color: 'white' });
  const pad = tapPadFor(60, 20);
  const nearY = 300 - Math.min(6, pad.y);
  if (!hitButtons(430, nearY) || hits !== 1) errs.push('expanded target missed (padY ' + pad.y.toFixed(1) + ')');
  hits = 0;
  if (!hitButtons(430, 310) || hits !== 1) errs.push('exact hit broken');
  hits = 0;
  hitButtons(430, 300 - pad.y - 12);
  if (hits !== 0) errs.push('expanded target too forgiving');
  BTNS.length = 0;
  prev.forEach((b) => BTNS.push(b));
  return errs;
}
function navTest() {
  store.scores = new Array(3).fill(null);
  result = null; shift = null;
  goScene('TITLE'); draw();
  onDown(480, 386);
  const a = scene === 'MAP';
  draw();
  onDown(480, 494);
  const b = scene === 'BRIEFING';
  draw();
  onDown(607, 505);
  const c = scene === 'PLAY' && !!shift && shift.phase === 'prep';
  draw();
  return a && b && c;
}
function storageTest() {
  const keys = [SAVE_KEY, LEGACY_SAVE_KEY];
  const raw = keys.map((k) => localStorage.getItem(k));
  try {
    saveEnabled = true;
    // v2 基本存讀
    localStorage.removeItem(SAVE_KEY);
    store.scores = [11, 66, 99]; store.best = 58;
    saveStore();
    const parsed = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    store.scores = new Array(3).fill(null); store.best = 0;
    loadStore();
    const ok = Array.isArray(parsed.scores) && parsed.scores.length === 3 && parsed.scores[0] === 11 && store.scores[2] === 99 && Math.abs(store.best - 58) < 0.001;
    // 只有 v1（3 班格式）→ 搬到 v2，v1 保留
    localStorage.removeItem(SAVE_KEY);
    localStorage.setItem(LEGACY_SAVE_KEY, JSON.stringify({ scores: [10, 20, 30], best: 40 }));
    store.scores = new Array(3).fill(null); store.best = 0;
    loadStore();
    const migrated = store.scores[0] === 10 && store.scores[2] === 30 && Math.abs(store.best - 40) < 0.001 && !!localStorage.getItem(SAVE_KEY) && !!localStorage.getItem(LEGACY_SAVE_KEY);
    // v1 是舊版 12 關格式 → 忽略，也不要建立 v2
    localStorage.removeItem(SAVE_KEY);
    localStorage.setItem(LEGACY_SAVE_KEY, JSON.stringify({ scores: new Array(12).fill(50), best: 70 }));
    store.scores = new Array(3).fill(null); store.best = 0;
    loadStore();
    const ignored = store.scores.every((s) => s === null) && store.best === 0 && localStorage.getItem(SAVE_KEY) === null;
    return ok && migrated && ignored;
  } catch (e) { return 'skip'; }
  finally {
    keys.forEach((k, i) => { if (raw[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, raw[i]); });
  }
}
function easyTest() {
  // 輕鬆模式：時間／耐心變多、自動設備不燒壞、沒有 ×2、成績用另一個 key
  const errs = [];
  easyMode = true;
  if (activeSaveKey() !== EASY_SAVE_KEY) errs.push('easy save key ' + activeSaveKey());
  const d0 = shiftDef(2);
  if (!(d0.time > SHIFTS[2].time && d0.patience > SHIFTS[2].patience)) errs.push('easy def ' + d0.time + '/' + d0.patience);
  if (SHIFTS[2].time !== 210.5) errs.push('easy mode mutated SHIFTS');
  if (isRouteFocus('D', 9)) errs.push('easy still has x2');
  if (autoQ(60) < EASY.autoQMin) errs.push('easy autoQ ' + autoQ(60));
  startShift(2, true);
  if (shift.orders.length !== EASY.orders[2]) errs.push('easy orders ' + shift.orders.length);
  if (shift.timeMax !== d0.time) errs.push('easy shift time ' + shift.timeMax);
  if (shift.eventT !== 0) errs.push('easy manager event on');
  shift.st[4].wafer = { step: 4, q: [80, 80, 80, 80], route: 'A' };
  shift.st[4].mode = 'done'; shift.st[4].t = 0;
  for (let k = 0; k < Math.ceil((AUTO_BURN + 5) / 0.05); k++) updateMachines(0.05);
  if (!shift.st[4].wafer || shift.st[4].mode === 'hot') errs.push('easy machine burned / hot: ' + shift.st[4].mode);
  easyMode = false;
  if (activeSaveKey() !== SAVE_KEY) errs.push('normal save key ' + activeSaveKey());
  if (!isRouteFocus('D', 9)) errs.push('normal lost x2');
  goScene('MAP'); shift = null;
  return errs;
}
function runSelfTest() {
  const snapEasy = easyMode; easyMode = false;
  const snapSpeed = gameSpeed; gameSpeed = 1;
  const snapScores = store.scores.slice(), snapBest = store.best, prevSave = saveEnabled;
  saveEnabled = false;
  store.scores = new Array(3).fill(null); store.best = 0;
  const out = { shifts: [], levels: [], errors: [], draws: [], checks: {} };
  // idle shift: 完全不操作也要結束
  for (let i = 0; i < 3; i++) {
    result = null; shift = null;
    startShift(i, true);
    try { draw(); } catch (e) { out.draws.push('SHIFT' + i + ': ' + e.message); }
    let guard = 0;
    while (scene === 'PLAY' && guard < 5000) { update(0.05); guard++; }
    const ok = scene === 'RESULT' && result && result.score >= 0 && result.score <= 100;
    out.levels.push({ level: 'S' + (i + 1), mode: 'idle', scene, score: result ? result.score : null, steps: guard, ok });
    if (!ok) out.errors.push('S' + (i + 1) + ' idle -> ' + scene + ' score=' + (result ? result.score : null));
    if (result && result.stars !== 0) out.errors.push('S' + (i + 1) + ' failed run should have 0 stars');
    goScene('MAP');
  }
  out.checks.failLock = store.scores.every((s) => s === null);
  if (!out.checks.failLock) out.errors.push('failed shifts should not unlock next shift');
  // action fuzz
  const af = actionFuzz();
  out.checks.actions = af.length === 0;
  if (af.length) out.errors.push(...af);
  // full auto shift + final
  store.scores = new Array(3).fill(null);
  for (let i = 0; i < 3; i++) {
    result = null; shift = null;
    const ok = autoCompleteShift(i);
    out.levels.push({ level: 'S' + (i + 1), mode: 'auto', scene, score: result ? result.score : null, ok });
    if (!ok) out.errors.push('S' + (i + 1) + ' auto failed scene=' + scene);
    if (scene === 'RESULT') resultNext();
  }
  out.checks.chain = scene === 'FINAL' && allDone();
  try { draw(); } catch (e) { out.draws.push('FINAL: ' + e.message); }
  // auto machines / racks
  const mt = machineTest();
  out.checks.machines = mt.length === 0;
  if (mt.length) out.errors.push(...mt.map((e) => 'machine: ' + e));
  // touch controls
  const tt = touchTest();
  out.checks.touch = tt.length === 0;
  if (tt.length) out.errors.push(...tt.map((e) => 'touch: ' + e));
  // 44×44 CSS px tap targets
  const tp = tapTest();
  out.checks.tap = tp.length === 0;
  if (tp.length) out.errors.push(...tp.map((e) => 'tap: ' + e));
  // first-visit knowledge cards
  const ct = cardTest();
  out.checks.cards = ct.length === 0;
  if (ct.length) out.errors.push(...ct.map((e) => 'card: ' + e));
  // auto player (balance tool)
  const sm = simTest();
  out.checks.sim = sm.length === 0;
  if (sm.length) out.errors.push(...sm.map((e) => 'sim: ' + e));
  const fx = fxLayoutTest();
  out.checks.fxLayout = fx.length === 0;
  if (fx.length) out.errors.push(...fx.map((e) => 'fx: ' + e));
  // slicing randomness
  const sr = sliceRandomTest();
  out.checks.slice = sr.length === 0;
  if (sr.length) out.errors.push(...sr.map((e) => 'slice: ' + e));
  // package inspection feedback window
  const pf = packageFeedbackTest();
  out.checks.package = pf.length === 0;
  if (pf.length) out.errors.push(...pf.map((e) => 'package: ' + e));
  // multi-order routes
  const rt = routeTest();
  out.checks.routes = rt.length === 0;
  if (rt.length) out.errors.push(...rt.map((e) => 'route: ' + e));
  const et = easyTest();
  out.checks.easy = et.length === 0;
  if (et.length) out.errors.push(...et.map((e) => 'easy: ' + e));
  // navigation
  out.checks.nav = navTest();
  // storage
  out.checks.storage = storageTest();
  // static scene draws
  ['TITLE', 'MAP'].forEach((s) => { goScene(s); try { draw(); } catch (e) { out.draws.push(s + ': ' + e.message); } });
  startBriefing(0); try { draw(); } catch (e) { out.draws.push('BRIEF: ' + e.message); }
  result = { idx: 0, def: SHIFTS[0], score: 90, stars: 3, prevBest: 80, record: true, served: 2, goal: 2, avgQ: 88, expired: 0, completion: 96, quality: 88, speedScore: 74, timeLeft: 40, complete: true, verdict: L('完美出貨！廠長都驚呆了！', 'Perfect delivery! The fab manager is speechless!'), shown: 90, t: 2, sfxStar: 2, confetti: false };
  goScene('RESULT'); try { draw(); } catch (e) { out.draws.push('RESULT: ' + e.message); }
  result.complete = false; result.stars = 0;
  try { draw(); } catch (e) { out.draws.push('RESULT-INCOMPLETE: ' + e.message); }
  result.complete = true; result.stars = 3;
  store.scores = [82, 84, 86]; store.best = 70;
  shift = { def: SHIFTS[0], phase: 'play', paused: false, time: 120, timeMax: 150, served: 1, expired: 0, deliveries: [], order: { name: 'AI 晶片', patience: 40, max: 80, route: 'A' }, orders: [{ name: 'AI 晶片', patience: 40, max: 80, route: 'A' }, { name: '車用晶片', patience: 40, max: 80, route: 'D' }], focus: 0, player: { x: 480, y: 300, dir: { x: 0, y: 1 }, walk: 0, moving: false, working: false, mood: 'happy' }, wafer: { step: 5, q: [80, 82, 84, 86, 88], route: 'A' }, action: null, pending: null, target: null, msg: '', msgT: 0, idx: 0, st: STATIONS.map((x, i) => ({ wafer: i === 4 ? { step: 4, q: [], route: 'A' } : null, mode: i === 4 ? 'running' : 'idle', t: 2, beep: 0 })), shelves: [{ step: 3, q: [], route: 'A' }, null, null], scrapped: 0 };
  goScene('PLAY'); try { draw(); } catch (e) { out.draws.push('KITCHEN: ' + e.message); }
  shift.paused = true; try { draw(); } catch (e) { out.draws.push('PAUSE: ' + e.message); } shift.paused = false;
  shift.phase = 'done'; shift.success = true; shift.endT = 1; try { draw(); } catch (e) { out.draws.push('DONE: ' + e.message); } shift.phase = 'play';
  shift = null;
  store.scores = new Array(3).fill(null); store.best = 0;
  // checks
  out.checks.stars = starsOf(85) === 3 && starsOf(84) === 2 && starsOf(60) === 2 && starsOf(59) === 1 && starsOf(30) === 1 && starsOf(29) === 0;
  out.checks.clamp = [clamp(-5, 0, 100), clamp(150, 0, 100)].join(',') === '0,100';
  out.checks.shiftCount = SHIFTS.length === 3 && STATIONS.length === 12 && new Set(STATIONS.map((s) => s.name)).size === 12;
  out.checks.draws = out.draws.length === 0;
  out.checks.levels = out.levels.every((r) => r.ok);
  out.checks.storageOk = out.checks.storage === true || out.checks.storage === 'skip';
  out.pass = out.errors.length === 0 && out.checks.machines && out.checks.actions && out.checks.chain && out.checks.nav && out.checks.draws && out.checks.levels && out.checks.storageOk && out.checks.stars && out.checks.shiftCount && out.checks.failLock && out.checks.touch && out.checks.cards && out.checks.sim && out.checks.fxLayout && out.checks.slice && out.checks.package && out.checks.routes && out.checks.tap;
  store.scores = snapScores; store.best = snapBest; saveEnabled = prevSave; gameSpeed = snapSpeed; easyMode = snapEasy;
  result = null; finalData = null; shift = null;
  goScene('TITLE');
  return out;
}

/* ---------------- demo / init ---------------- */
function applyDemo() {
  const qs = new URLSearchParams(location.search);
  const d = qs.get('demo');
  if (!d) return false;
  const lv = clamp((parseInt(qs.get('shift') || '1', 10) || 1) - 1, 0, 2);
  const tt = clamp(parseFloat(qs.get('t') || '0') || 0, 0, 60);
  if (d === 'title') { goScene('TITLE'); return true; }
  if (d === 'map') {
    for (let i = 0; i < lv; i++) store.scores[i] = 74 + i * 7;
    goScene('MAP'); return true;
  }
  if (d === 'briefing') { store.scores[lv] = 78; startBriefing(lv); return true; }
  if (d === 'play') {
    startShift(lv, true);
    if (qs.get('give') === '1') {
      const stp = clamp((parseInt(qs.get('step') || '4', 10) || 4) - 1, 0, 11);
      shift.wafer = { step: stp, q: new Array(stp).fill(85), route: (focusedOrder() || ROUTES[0]).route };
      shift.player.x = STATIONS[stp].x;
      shift.player.y = STATIONS[stp].approachY;
    }
    const n = Math.round(tt / 0.05);
    for (let k = 0; k < n; k++) update(0.05);
    return true;
  }
  if (d === 'action') {
    const step = clamp((parseInt(qs.get('step') || '1', 10) || 1) - 1, 0, 11);
    startShift(lv, true);
    shift.wafer = { step, q: new Array(step).fill(82), route: (focusedOrder() || ROUTES[0]).route };
    shift.player.x = STATIONS[step].x;
    shift.player.y = STATIONS[step].approachY;
    if (STATIONS[step].auto) {
      // 自動設備沒有操作面板：直接把晶圓放進去，停在「完成・取出」方便截圖。
      const m = shift.st[step];
      m.wafer = shift.wafer; shift.wafer = null;
      m.mode = 'done'; m.t = 0;
      // 站遠一點，讓「完成・取出」狀態看得到，不被玩家角色擋住。
      shift.player.x = STATIONS[step].x + 64;
      shift.player.y = STATIONS[step].approachY + 26;
    } else {
      startStationAction(step);
    }
    const n = Math.round(tt / 0.05);
    for (let k = 0; k < n; k++) update(0.05);
    return true;
  }
  if (d === 'card') {
    const step = clamp((parseInt(qs.get('step') || '1', 10) || 1) - 1, 0, 11);
    startShift(lv, true);
    shift.player.x = STATIONS[step].x;
    shift.player.y = STATIONS[step].approachY;
    shift.card = step;
    return true;
  }
  if (d === 'balance') {
    // ?demo=balance&skill=0.5&n=20：三班平衡表（自動玩家），結果印在 #wf-balance。
    const sk = clamp(parseFloat(qs.get('skill') || '0.5') || 0.5, 0.1, 1);
    const n = clamp(parseInt(qs.get('n') || '20', 10) || 20, 1, 200);
    const rows = [0, 1, 2].map((i) => simulateBatch(i, sk, n));
    const pre = document.createElement('pre');
    pre.id = 'wf-balance';
    pre.style.display = 'none';
    pre.textContent = 'WFBALANCE ' + JSON.stringify(rows);
    document.body.appendChild(pre);
    document.title = 'WFBALANCE';
    goScene('MAP');
    return true;
  }
  if (d === 'result') {
    store.scores[lv] = 81;
    result = { idx: lv, def: SHIFTS[lv], score: 90, stars: 3, prevBest: 81, record: true, served: SHIFTS[lv].goal, goal: SHIFTS[lv].goal, avgQ: 87, completion: 95, quality: 87, speedScore: 72, expired: 0, timeLeft: 45, complete: true, verdict: L('完美出貨！廠長都驚呆了！', 'Perfect delivery! The fab manager is speechless!'), shown: 90, t: 2, sfxStar: 2, confetti: false };
    goScene('RESULT'); return true;
  }
  if (d === 'final') {
    store.scores = [78, 85, 92];
    openFinal(); return true;
  }
  return false;
}

loadStore();
loadSeen();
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

