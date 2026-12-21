// VoiceMic — интерфейс и звуковой движок
'use strict';
{
const $ = (id) => document.getElementById(id);
const vm = window.vm || null;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- параметры голоса ----------
const DEF = { pitch: 0, formant: 0, vibDepth: 0, vibRate: 5, low: 0, mid: 0, midFreq: 1500, high: 0, hpf: 20, lpf: 20000,
  drive: 0, ring: 0, ringFreq: 50, bits: 16, down: 1, trem: 0, tremRate: 6, chorus: 0, echo: 0, echoTime: 0.25, echoFb: 0.35, reverb: 0, reverbSize: 1.5 };

const VOICES = [
  { id: 'normal', name: 'Обычный', icon: 'mic', cat: 'basic', desc: 'Голос без изменений, только чистка шума', p: {} },
  { id: 'egirl', name: 'E-girl', icon: 'favorite', cat: 'high', tag: 'хит', desc: 'Милый высокий голос с воздушным звучанием',
    p: { pitch: 5, formant: 3, low: -3, mid: 2, midFreq: 3000, high: 5, chorus: 0.12, reverb: 0.1, reverbSize: 1 } },
  { id: 'eboy', name: 'E-boy', icon: 'skateboarding', cat: 'low', tag: 'хит', desc: 'Низкий бархатный голос, немного хрипотцы',
    p: { pitch: -2, formant: -1, low: 4, mid: -1, midFreq: 500, high: 2, lpf: 12000, drive: 0.06, chorus: 0.08, reverb: 0.12, reverbSize: 1.2 } },
  { id: 'anime', name: 'Аниме-тян', icon: 'auto_awesome', cat: 'high', desc: 'Звонкий голос как в аниме',
    p: { pitch: 7, formant: 5, low: -4, high: 5, mid: 3, midFreq: 2500, reverb: 0.1, reverbSize: 1 } },
  { id: 'chip', name: 'Бурундук', icon: 'pest_control_rodent', cat: 'high', desc: 'Смешной пищащий голосок',
    p: { pitch: 12, formant: 12, low: -3 } },
  { id: 'kid', name: 'Ребёнок', icon: 'child_care', cat: 'high', desc: 'Детский голос',
    p: { pitch: 6, formant: 6, low: -3, high: 2 } },
  { id: 'deep', name: 'Диктор', icon: 'record_voice_over', cat: 'low', desc: 'Глубокий радийный бас',
    p: { pitch: -3, formant: -1, low: 6, mid: -2, midFreq: 400, high: 3, drive: 0.04, reverb: 0.06, reverbSize: 0.8 } },
  { id: 'giant', name: 'Гигант', icon: 'landscape', cat: 'low', desc: 'Огромный и медленный',
    p: { pitch: -7, formant: -6, low: 6, high: -2, reverb: 0.3, reverbSize: 2.5 } },
  { id: 'villain', name: 'Злодей', icon: 'sentiment_very_dissatisfied', cat: 'low', desc: 'Тёмный голос злодея из фильма',
    p: { pitch: -4, formant: -3, drive: 0.15, low: 4, reverb: 0.3, reverbSize: 3, echo: 0.12, echoTime: 0.3, echoFb: 0.25 } },
  { id: 'demon', name: 'Демон', icon: 'local_fire_department', cat: 'fx', desc: 'Рык из преисподней',
    p: { pitch: -10, formant: -7, drive: 0.35, low: 4, reverb: 0.35, reverbSize: 2, vibDepth: 0.15, vibRate: 3 } },
  { id: 'monster', name: 'Монстр', icon: 'pets', cat: 'fx', desc: 'Хриплый рычащий монстр',
    p: { pitch: -6, formant: -9, ring: 0.35, ringFreq: 35, drive: 0.25, low: 3 } },
  { id: 'robot', name: 'Робот', icon: 'smart_toy', cat: 'fx', desc: 'Металлический голос машины',
    p: { ring: 0.8, ringFreq: 70, bits: 8, echo: 0.2, echoTime: 0.03, echoFb: 0.5, mid: 3, midFreq: 1200 } },
  { id: 'alien', name: 'Пришелец', icon: 'rocket_launch', cat: 'fx', desc: 'Инопланетный булькающий голос',
    p: { pitch: 4, formant: 6, ring: 0.45, ringFreq: 260, vibDepth: 0.6, vibRate: 7, echo: 0.2, echoTime: 0.12, echoFb: 0.3 } },
  { id: 'radio', name: 'Рация', icon: 'settings_input_antenna', cat: 'fx', desc: 'Военная рация с хрипом',
    p: { hpf: 500, lpf: 2800, drive: 0.45, bits: 10, down: 2, mid: 5, midFreq: 1500 } },
  { id: 'phone', name: 'Телефон', icon: 'call', cat: 'fx', desc: 'Как будто звонишь по телефону',
    p: { hpf: 350, lpf: 3400, mid: 4, midFreq: 1800, drive: 0.1 } },
  { id: 'megaphone', name: 'Мегафон', icon: 'campaign', cat: 'fx', desc: 'Громкоговоритель на площади',
    p: { hpf: 600, lpf: 4000, drive: 0.6, mid: 6, midFreq: 2000, echo: 0.1, echoTime: 0.18, echoFb: 0.2 } },
  { id: 'cave', name: 'Пещера', icon: 'terrain', cat: 'space', desc: 'Огромное гулкое пространство',
    p: { reverb: 0.6, reverbSize: 4, echo: 0.3, echoTime: 0.45, echoFb: 0.4, low: 2 } },
  { id: 'ghost', name: 'Призрак', icon: 'blur_on', cat: 'space', desc: 'Дрожащий потусторонний шёпот',
    p: { pitch: 2, formant: 2, vibDepth: 0.3, vibRate: 2.5, trem: 0.3, tremRate: 3, reverb: 0.7, reverbSize: 5, hpf: 250, chorus: 0.4 } },
  { id: 'water', name: 'Под водой', icon: 'water', cat: 'space', desc: 'Глухой булькающий звук',
    p: { lpf: 700, vibDepth: 0.5, vibRate: 4, chorus: 0.6, trem: 0.2, tremRate: 8, low: 3 } },
  { id: 'choir', name: 'Хор', icon: 'groups', cat: 'space', desc: 'Много голосов одновременно',
    p: { chorus: 1, reverb: 0.35, reverbSize: 2.5, mid: 2, midFreq: 2500 } },
  { id: 'chiptune', name: '8-бит', icon: 'sports_esports', cat: 'fx', desc: 'Ретро-приставка',
    p: { pitch: 3, formant: 3, bits: 4, down: 8, lpf: 8000 } }
];

const CATS = [
  { id: 'all', name: 'Все' }, { id: 'high', name: 'Высокие' }, { id: 'low', name: 'Низкие' },
  { id: 'fx', name: 'Эффекты' }, { id: 'space', name: 'Атмосфера' }, { id: 'mine', name: 'Мои' }
];

// Описание слайдеров: ключ, название, мин, макс, шаг, формат
const fmtSemi = (v) => (v > 0 ? '+' : '') + (+v).toFixed(1).replace('.0', '') + ' пт';
const fmtDb = (v) => (v > 0 ? '+' : '') + (+v).toFixed(0) + ' дБ';
const fmtHz = (v) => v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + ' кГц' : Math.round(v) + ' Гц';
const fmtPct = (v) => Math.round(v * 100) + ' %';
const fmtS = (v) => (+v).toFixed(2) + ' с';
const SL = {
  'sl-voice': [
    ['pitch', 'Высота тона', -12, 12, 0.5, fmtSemi],
    ['formant', 'Тембр (форманты)', -12, 12, 0.5, fmtSemi],
    ['vibDepth', 'Вибрато', 0, 1.5, 0.05, (v) => (+v).toFixed(2)],
    ['vibRate', 'Скорость вибрато', 0.5, 12, 0.5, (v) => (+v).toFixed(1) + ' Гц']
  ],
  'sl-eq': [
    ['low', 'Низкие (бас)', -12, 12, 1, fmtDb],
    ['mid', 'Средние', -12, 12, 1, fmtDb],
    ['midFreq', 'Частота средних', 200, 5000, 50, fmtHz],
    ['high', 'Высокие (яркость)', -12, 12, 1, fmtDb],
    ['hpf', 'Срез низов', 20, 1000, 10, fmtHz],
    ['lpf', 'Срез верхов', 500, 20000, 100, fmtHz]
  ],
  'sl-fx': [
    ['drive', 'Перегруз', 0, 1, 0.01, fmtPct],
    ['ring', 'Робот (модуляция)', 0, 1, 0.01, fmtPct],
    ['ringFreq', 'Частота робота', 10, 600, 5, fmtHz],
    ['bits', 'Разрядность', 2, 16, 1, (v) => v >= 16 ? 'выкл' : v + ' бит'],
    ['down', 'Понижение частоты', 1, 16, 1, (v) => v <= 1 ? 'выкл' : '÷' + v],
    ['trem', 'Тремоло', 0, 1, 0.01, fmtPct],
    ['tremRate', 'Скорость тремоло', 0.5, 20, 0.5, (v) => (+v).toFixed(1) + ' Гц']
  ],
  'sl-space': [
    ['chorus', 'Хорус', 0, 1, 0.01, fmtPct],
    ['echo', 'Эхо', 0, 1, 0.01, fmtPct],
    ['echoTime', 'Задержка эха', 0.02, 1, 0.01, fmtS],
    ['echoFb', 'Повторы эха', 0, 0.85, 0.01, fmtPct],
    ['reverb', 'Реверберация', 0, 1, 0.01, fmtPct],
    ['reverbSize', 'Размер комнаты', 0.3, 6, 0.1, fmtS]
  ]
};

// ---------- настройки ----------
const S = Object.assign({
  voice: 'normal', fx: { ...DEF }, mine: [],
  nsOn: true, nsStr: 0.6, gateOn: true, gateThr: -55, hpOn: true, rtcNs: false, ec: false, agc: false,
  inDev: '', outDev: '', outAuto: true, monDev: 'default', monOn: false, monVol: 0.8, inGain: 1, outVol: 1,
  theme: 'dark', seed: 265, cat: 'all'
}, load());
S.fx = { ...DEF, ...S.fx };
function load() { try { return JSON.parse(localStorage.getItem('vm.settings')) || {}; } catch { return {}; } }
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem('vm.settings', JSON.stringify(S)); } catch {} }, 250); }

// ---------- тема Material You ----------
const SEEDS = [265, 330, 10, 30, 140, 175, 210, 235];
function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0');
  return '#' + f(0) + f(8) + f(4);
}
function scheme(h, dark) {
  const t = h + 60;
  return dark ? {
    primary: hsl(h, 75, 82), 'on-primary': hsl(h, 60, 20), 'primary-container': hsl(h, 42, 31), 'on-primary-container': hsl(h, 85, 92),
    secondary: hsl(h, 22, 78), 'on-secondary': hsl(h, 20, 22), 'secondary-container': hsl(h, 18, 29), 'on-secondary-container': hsl(h, 45, 90),
    tertiary: hsl(t, 50, 78), 'on-tertiary': hsl(t, 40, 20), 'tertiary-container': hsl(t, 30, 30), 'on-tertiary-container': hsl(t, 65, 90),
    error: '#ffb4ab', 'on-error': '#690005', 'error-container': '#93000a', 'on-error-container': '#ffdad6',
    surface: hsl(h, 12, 7), 'surface-container-lowest': hsl(h, 12, 5), 'surface-container-low': hsl(h, 10, 10),
    'surface-container': hsl(h, 10, 12), 'surface-container-high': hsl(h, 9, 15.5), 'surface-container-highest': hsl(h, 8, 19.5),
    'on-surface': hsl(h, 14, 90), 'on-surface-variant': hsl(h, 10, 78), outline: hsl(h, 7, 57), 'outline-variant': hsl(h, 8, 29),
    'inverse-surface': hsl(h, 14, 90), 'inverse-on-surface': hsl(h, 10, 19), 'inverse-primary': hsl(h, 50, 40)
  } : {
    primary: hsl(h, 48, 42), 'on-primary': '#ffffff', 'primary-container': hsl(h, 95, 92), 'on-primary-container': hsl(h, 60, 16),
    secondary: hsl(h, 14, 40), 'on-secondary': '#ffffff', 'secondary-container': hsl(h, 45, 90), 'on-secondary-container': hsl(h, 25, 16),
    tertiary: hsl(t, 35, 40), 'on-tertiary': '#ffffff', 'tertiary-container': hsl(t, 75, 90), 'on-tertiary-container': hsl(t, 50, 15),
    error: '#ba1a1a', 'on-error': '#ffffff', 'error-container': '#ffdad6', 'on-error-container': '#410002',
    surface: hsl(h, 45, 98.5), 'surface-container-lowest': '#ffffff', 'surface-container-low': hsl(h, 35, 96.5),
    'surface-container': hsl(h, 28, 94.5), 'surface-container-high': hsl(h, 22, 92.5), 'surface-container-highest': hsl(h, 18, 90),
    'on-surface': hsl(h, 12, 11), 'on-surface-variant': hsl(h, 9, 30), outline: hsl(h, 6, 48), 'outline-variant': hsl(h, 12, 80),
    'inverse-surface': hsl(h, 10, 19), 'inverse-on-surface': hsl(h, 30, 95), 'inverse-primary': hsl(h, 75, 82)
  };
}
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const dark = S.theme === 'dark' || (S.theme === 'system' && mq.matches);
  const sc = scheme(S.seed, dark);
  for (const [k, v] of Object.entries(sc)) document.documentElement.style.setProperty('--' + k, v);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  vm && vm.setTitleBar(sc.surface, sc['on-surface']);
  document.querySelectorAll('#themeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.v === S.theme));
  $('swatches').innerHTML = SEEDS.map((h) => `<button class="swatch${h === S.seed ? ' on' : ''}" data-h="${h}" style="background:${hsl(h, 50, dark ? 60 : 45)}" title="Цвет"><span class="ms">check</span></button>`).join('');
}
mq.addEventListener('change', applyTheme);
$('themeSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { S.theme = b.dataset.v; applyTheme(); save(); } });
$('swatches').addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (b) { S.seed = +b.dataset.h; applyTheme(); save(); } });

// ---------- навигация ----------
document.querySelectorAll('.nav').forEach((n) => n.addEventListener('click', () => {
  document.querySelectorAll('.nav').forEach((x) => x.classList.toggle('on', x === n));
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('on', p.id === 'p-' + n.dataset.page));
  $('main').scrollTop = 0;
}));

// ---------- снэкбар ----------
let snackT = 0;
function snack(text, action, fn) {
  $('snackT').textContent = text;
  const b = $('snackB'); b.textContent = action || ''; b.style.display = action ? '' : 'none';
  b.onclick = () => { $('snack').classList.remove('on'); fn && fn(); };
  $('snack').classList.add('on');
  clearTimeout(snackT); snackT = setTimeout(() => $('snack').classList.remove('on'), 4000);
}

// ---------- слайдеры ----------
function setRangeFill(inp) {
  const p = ((inp.value - inp.min) / (inp.max - inp.min)) * 100;
  inp.style.setProperty('--p', `calc(${p}% + ${(0.5 - p / 100) * 4}px)`);
}
function buildSliders() {
  for (const [box, list] of Object.entries(SL)) {
    $(box).innerHTML = list.map(([k, name, mn, mx, st]) =>
      `<div class="sl"><label for="fx-${k}">${name}</label><output id="fx-${k}-v"></output><input type="range" id="fx-${k}" data-k="${k}" min="${mn}" max="${mx}" step="${st}"></div>`).join('');
  }
  document.querySelectorAll('#fxCard input[type=range]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const k = inp.dataset.k;
      S.fx[k] = +inp.value;
      showFxValue(k);
      engine.applyFx(S.fx);
      markCustom();
      save();
    });
  });
}
const FMT = {}; for (const list of Object.values(SL)) for (const [k, , , , , f] of list) FMT[k] = f;
function showFxValue(k) {
  const inp = $('fx-' + k); if (!inp) return;
  $('fx-' + k + '-v').textContent = FMT[k](S.fx[k]);
  setRangeFill(inp);
}
function syncSliders() {
  for (const k of Object.keys(FMT)) { const inp = $('fx-' + k); if (inp) { inp.value = S.fx[k]; showFxValue(k); } }
}
function bindRange(id, get, set, fmt) {
  const inp = $(id), out = $(id + 'V');
  const show = () => { out.textContent = fmt(+inp.value); setRangeFill(inp); };
  inp.value = get(); show();
  inp.addEventListener('input', () => { set(+inp.value); show(); save(); });
}

// ---------- голоса ----------
function allVoices() { return VOICES.concat(S.mine.map((m) => ({ ...m, cat: 'mine', icon: 'person', mine: true }))); }
function currentVoice() { return allVoices().find((v) => v.id === S.voice) || null; }
function renderCats() {
  $('cats').innerHTML = CATS.map((c) => `<button class="chip${S.cat === c.id ? ' on' : ''}" data-c="${c.id}"><span class="ms">check</span>${c.name}</button>`).join('');
}
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function renderVoices() {
  const list = allVoices().filter((v) => S.cat === 'all' || v.cat === S.cat);
  if (!list.length) {
    $('voices').innerHTML = `<div class="empty" style="grid-column:1/-1"><span class="ms">bookmark</span>Здесь появятся ваши голоса.<br>Настройте параметры ниже и нажмите «Сохранить как мой голос».</div>`;
    return;
  }
  $('voices').innerHTML = list.map((v) => `<button class="voice${v.id === S.voice ? ' on' : ''}" data-id="${esc(v.id)}">
    <span class="av"><span class="ms">${v.icon}</span></span><b>${esc(v.name)}</b><span class="d">${esc(v.desc || 'Мой голос')}</span>
    ${v.tag ? `<span class="tag">${v.tag}</span>` : ''}${v.mine ? '<span class="ib del" data-del="' + esc(v.id) + '" title="Удалить"><span class="ms">delete</span></span>' : ''}</button>`).join('');
}
function updateNow() {
  const v = currentVoice();
  $('nowName').textContent = v ? v.name : 'Свой голос';
  $('nowDesc').textContent = v ? (v.desc || 'Мой голос') : 'Настроен вручную';
  $('nowIcon').textContent = v ? v.icon : 'tune';
}
function selectVoice(id) {
  const v = allVoices().find((x) => x.id === id); if (!v) return;
  S.voice = id;
  S.fx = { ...DEF, ...(v.p || {}) };
  engine.applyFx(S.fx);
  syncSliders(); renderVoices(); updateNow(); save();
}
function markCustom() {
  if (S.voice !== 'custom') { S.voice = 'custom'; renderVoices(); updateNow(); }
}
$('cats').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) { S.cat = c.dataset.c; renderCats(); renderVoices(); save(); } });
$('voices').addEventListener('click', (e) => {
  const d = e.target.closest('[data-del]');
  if (d) {
    e.stopPropagation();
    const id = d.dataset.del, item = S.mine.find((m) => m.id === id);
    S.mine = S.mine.filter((m) => m.id !== id);
    if (S.voice === id) S.voice = 'custom';
    renderVoices(); updateNow(); save();
    snack('Голос «' + (item ? item.name : '') + '» удалён', 'Вернуть', () => { if (item) { S.mine.push(item); renderVoices(); save(); } });
    return;
  }
  const b = e.target.closest('.voice'); if (b) selectVoice(b.dataset.id);
});
function nextVoice() {
  const list = allVoices(); const i = list.findIndex((v) => v.id === S.voice);
  selectVoice(list[(i + 1) % list.length].id);
  snack('Голос: ' + currentVoice().name);
}
$('nextVoice').addEventListener('click', nextVoice);
$('resetFx').addEventListener('click', () => {
  const v = currentVoice();
  S.fx = { ...DEF, ...((v && v.p) || {}) }; engine.applyFx(S.fx); syncSliders(); save();
  snack(v ? 'Параметры голоса «' + v.name + '» восстановлены' : 'Параметры сброшены');
});
$('saveFx').addEventListener('click', () => { $('saveBox').style.display = ''; $('presetName').focus(); });
$('cancelPreset').addEventListener('click', () => { $('saveBox').style.display = 'none'; });
function savePreset() {
  const name = $('presetName').value.trim() || 'Мой голос ' + (S.mine.length + 1);
  const id = 'mine-' + Date.now();
  S.mine.push({ id, name, desc: 'Мой голос', p: { ...S.fx } });
  S.voice = id; $('presetName').value = ''; $('saveBox').style.display = 'none';
  renderVoices(); updateNow(); save();
  snack('Голос «' + name + '» сохранён в «Мои»');
}
$('savePreset').addEventListener('click', savePreset);
$('presetName').addEventListener('keydown', (e) => { if (e.key === 'Enter') savePreset(); });

// ---------- звуковой движок ----------
const engine = {
  ctx: null, n: {}, stream: null, src: null, on: false, muted: false, irKey: '',
  async init() {
    if (this.ctx) return;
    const ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 });
    await ctx.audioWorklet.addModule('worklets.js');
    const n = this.n;
    const mono = { channelCount: 1, channelCountMode: 'explicit', channelInterpretation: 'speakers' };
    const wopt = { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], ...mono };
    n.inGain = new GainNode(ctx, { gain: S.inGain, ...mono });
    n.hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: S.hpOn ? 85 : 10, Q: 0.707 });
    n.dn = new AudioWorkletNode(ctx, 'vm-denoise', wopt);
    n.sh = new AudioWorkletNode(ctx, 'vm-shifter', wopt);
    n.fm = new AudioWorkletNode(ctx, 'vm-formant', wopt);
    n.low = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 180 });
    n.mid = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1500, Q: 0.9 });
    n.high = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 4500 });
    n.hpf = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 20, Q: 0.707 });
    n.lpf = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 20000, Q: 0.707 });
    n.fx = new AudioWorkletNode(ctx, 'vm-fx', wopt);
    n.dry = new GainNode(ctx, { gain: 1 });
    n.mix = new GainNode(ctx, { gain: 1 });
    // хорус
    n.chIn = new GainNode(ctx, { gain: 0 });
    n.chOut = new GainNode(ctx, { gain: 0.7 });
    for (const [base, rate] of [[0.018, 0.7], [0.027, 1.13], [0.035, 0.53]]) {
      const d = new DelayNode(ctx, { maxDelayTime: 0.1, delayTime: base });
      const o = new OscillatorNode(ctx, { frequency: rate });
      const g = new GainNode(ctx, { gain: 0.0035 });
      o.connect(g).connect(d.delayTime); o.start();
      n.chIn.connect(d).connect(n.chOut);
    }
    // эхо
    n.ecIn = new GainNode(ctx, { gain: 0 });
    n.ecD = new DelayNode(ctx, { maxDelayTime: 2, delayTime: 0.25 });
    n.ecFb = new GainNode(ctx, { gain: 0.35 });
    n.ecLp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 5000 });
    n.ecIn.connect(n.ecD); n.ecD.connect(n.ecLp).connect(n.ecFb).connect(n.ecD);
    // реверберация
    n.rvIn = new GainNode(ctx, { gain: 0 });
    n.rv = new ConvolverNode(ctx);
    n.rvIn.connect(n.rv);
    // выход
    n.master = new GainNode(ctx, { gain: S.outVol });
    n.lim = new DynamicsCompressorNode(ctx, { threshold: -4, knee: 0, ratio: 20, attack: 0.002, release: 0.12 });
    n.ana = new AnalyserNode(ctx, { fftSize: 2048, smoothingTimeConstant: 0.75 });
    n.dest = new MediaStreamAudioDestinationNode(ctx);
    n.sink = new GainNode(ctx, { gain: 0 });

    n.inGain.connect(n.hp).connect(n.dn).connect(n.sh).connect(n.fm)
      .connect(n.low).connect(n.mid).connect(n.high).connect(n.hpf).connect(n.lpf).connect(n.fx);
    n.fx.connect(n.dry).connect(n.mix);
    n.fx.connect(n.chIn); n.chOut.connect(n.mix);
    n.fx.connect(n.ecIn); n.ecD.connect(n.mix);
    n.fx.connect(n.rvIn); n.rv.connect(n.mix);
    n.mix.connect(n.master).connect(n.lim);
    n.lim.connect(n.ana); n.lim.connect(n.dest); n.lim.connect(n.sink).connect(ctx.destination);

    n.dn.port.onmessage = (e) => onDenoiseMsg(e.data);
    this.ctx = ctx;
    this.out = new Audio(); this.out.srcObject = n.dest.stream;
    this.mon = new Audio(); this.mon.srcObject = n.dest.stream;
    this.applyNs(); this.applyFx(S.fx);
  },
  p(node, name) { return node.parameters.get(name); },
  set(param, v) { if (this.ctx) param.setTargetAtTime(v, this.ctx.currentTime, 0.03); },
  applyNs() {
    if (!this.ctx) return;
    const d = this.n.dn;
    this.set(this.p(d, 'nsOn'), S.nsOn ? 1 : 0);
    this.set(this.p(d, 'strength'), S.nsStr);
    this.set(this.p(d, 'gateOn'), S.gateOn ? 1 : 0);
    this.p(d, 'gateThr').setValueAtTime(S.gateThr, this.ctx.currentTime);
    this.set(this.n.hp.frequency, S.hpOn ? 85 : 10);
  },
  applyFx(f) {
    if (!this.ctx) return;
    const n = this.n, P = this.p.bind(this), set = this.set.bind(this);
    P(n.sh, 'pitch').setValueAtTime(f.pitch, this.ctx.currentTime);
    P(n.fm, 'pitch').setValueAtTime(f.pitch, this.ctx.currentTime);
    P(n.fm, 'formant').setValueAtTime(f.formant, this.ctx.currentTime);
    set(P(n.sh, 'vibDepth'), f.vibDepth); set(P(n.sh, 'vibRate'), f.vibRate);
    set(n.low.gain, f.low); set(n.mid.gain, f.mid); set(n.mid.frequency, f.midFreq); set(n.high.gain, f.high);
    set(n.hpf.frequency, f.hpf); set(n.lpf.frequency, f.lpf);
    set(P(n.fx, 'drive'), f.drive); set(P(n.fx, 'ring'), f.ring); set(P(n.fx, 'ringFreq'), f.ringFreq);
    P(n.fx, 'bits').setValueAtTime(f.bits, this.ctx.currentTime); P(n.fx, 'down').setValueAtTime(f.down, this.ctx.currentTime);
    set(P(n.fx, 'trem'), f.trem); set(P(n.fx, 'tremRate'), f.tremRate);
    set(n.chIn.gain, f.chorus); set(n.ecIn.gain, f.echo * 0.8); set(n.ecD.delayTime, f.echoTime); set(n.ecFb.gain, f.echoFb);
    set(n.rvIn.gain, f.reverb * 1.2);
    set(n.dry.gain, 1 - 0.35 * Math.max(f.reverb, f.chorus * 0.6));
    const key = (Math.round(f.reverbSize * 10) / 10).toFixed(1);
    if (key !== this.irKey) { this.irKey = key; clearTimeout(this.irT); this.irT = setTimeout(() => this.makeIR(+key), 120); }
  },
  makeIR(sec) {
    const ctx = this.ctx, len = Math.max(1, Math.floor(ctx.sampleRate * sec));
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45;
        d[i] = lp * Math.pow(1 - t, 2.2) * (i < 200 ? i / 200 : 1);
      }
    }
    this.n.rv.buffer = buf;
  },
  async start() {
    await this.init();
    await this.ctx.resume();
    const audio = {
      echoCancellation: S.ec, noiseSuppression: S.rtcNs, autoGainControl: S.agc,
      channelCount: 1, sampleRate: 48000
    };
    if (S.inDev) audio.deviceId = { exact: S.inDev };
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio }); }
    catch (e) {
      if (S.inDev && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) {
        S.inDev = ''; delete audio.deviceId; stream = await navigator.mediaDevices.getUserMedia({ audio });
      } else throw e;
    }
    this.stream = stream;
    this.src = this.ctx.createMediaStreamSource(stream);
    this.src.connect(this.n.inGain);
    this.on = true;
    await refreshDevices();
    await this.routeOut();
  },
  stop() {
    if (this.src) { try { this.src.disconnect(); } catch {} this.src = null; }
    if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
    this.on = false;
    if (this.out) this.out.pause();
    if (this.mon) this.mon.pause();
  },
  async restart() { if (this.on) { this.stop(); await this.start(); } },
  async routeOut() {
    if (!this.ctx) return;
    const tryPlay = async (el, sink, active, vol) => {
      if (!active) { el.pause(); return; }
      try { if (el.setSinkId && el.sinkId !== sink) await el.setSinkId(sink); } catch (e) { console.warn('sink', e); }
      el.volume = vol;
      try { await el.play(); } catch (e) { console.warn('play', e); }
    };
    await tryPlay(this.out, S.outDev || 'default', this.on && !!S.outDev, 1);
    await tryPlay(this.mon, S.monDev || 'default', this.on && S.monOn, S.monVol);
  },
  setMute(m) { this.muted = m; if (this.ctx) this.set(this.n.master.gain, m ? 0 : S.outVol); }
};

// ---------- уровни и визуализация ----------
const lv = { inDb: -100, outDb: -100, envDb: -100, gate: false };
let calibBusy = false;
function onDenoiseMsg(m) {
  if (m.type === 'level') { lv.inDb = m.inDb; lv.envDb = m.envDb; lv.gate = m.gate; }
  else if (m.type === 'calibrated') {
    calibBusy = false;
    $('calib').disabled = false;
    $('calibProg').classList.remove('on');
    const thr = clamp(Math.round(m.noiseDb + 12), -85, -20);
    S.gateThr = thr; $('gateThr').value = thr; $('gateThr').dispatchEvent(new Event('input'));
    $('calibInfo').textContent = `Фон: ${Math.round(m.noiseDb)} дБ. Порог гейта поставлен на ${thr} дБ`;
    snack('Шум измерен — фильтр настроен под вашу комнату');
  }
}
const dbToPct = (db) => clamp((db + 80) / 80 * 100, 0, 100);
const vizC = $('viz'), vctx = vizC.getContext('2d');
let freq = null, td = null;
function frame() {
  requestAnimationFrame(frame);
  const css = getComputedStyle(document.documentElement);
  const on = engine.on && engine.ctx;
  // уровни
  if (on) {
    const a = engine.n.ana;
    if (!td) { td = new Float32Array(a.fftSize); freq = new Uint8Array(a.frequencyBinCount); }
    a.getFloatTimeDomainData(td);
    let s = 0; for (let i = 0; i < td.length; i++) s += td[i] * td[i];
    const od = 10 * Math.log10(s / td.length + 1e-12);
    lv.outDb = od > lv.outDb ? od : lv.outDb * 0.85 + od * 0.15;
  }
  const inD = on ? lv.inDb : -100, outD = on ? lv.outDb : -100;
  $('inMeter').firstElementChild.style.width = dbToPct(inD) + '%';
  $('inMeter').firstElementChild.classList.toggle('hot', inD > -6);
  $('outMeter').firstElementChild.style.width = dbToPct(outD) + '%';
  $('outMeter').firstElementChild.classList.toggle('hot', outD > -3);
  $('inDbT').textContent = on ? Math.round(inD) + ' дБ' : '—';
  $('outDbT').textContent = on ? (engine.muted ? 'без звука' : Math.round(outD) + ' дБ') : '—';
  const gm = $('gateMeter');
  gm.firstElementChild.style.width = (on ? dbToPct(lv.envDb + 0) : 0) + '%';
  gm.lastElementChild.style.left = `calc(${dbToPct(S.gateThr)}% - 1px)`;
  $('gateState').textContent = !on ? 'микрофон выключен' : !S.gateOn ? 'гейт выключен' : lv.gate ? 'открыт — вас слышно' : 'закрыт — тишина';
  // спектр
  const dpr = devicePixelRatio || 1, w = vizC.clientWidth, h = vizC.clientHeight;
  if (vizC.width !== Math.round(w * dpr)) { vizC.width = Math.round(w * dpr); vizC.height = Math.round(h * dpr); }
  vctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  vctx.clearRect(0, 0, w, h);
  const bars = 40, gap = 3, bw = (w - gap * (bars - 1)) / bars;
  const prim = css.getPropertyValue('--primary').trim(), ter = css.getPropertyValue('--tertiary').trim();
  const grad = vctx.createLinearGradient(0, h, 0, 0); grad.addColorStop(0, prim); grad.addColorStop(1, ter);
  vctx.fillStyle = grad;
  if (on) engine.n.ana.getByteFrequencyData(freq);
  const t = performance.now() / 1000;
  for (let i = 0; i < bars; i++) {
    let v;
    if (on) {
      const f0 = 80 * Math.pow(8000 / 80, i / bars), f1 = 80 * Math.pow(8000 / 80, (i + 1) / bars);
      const b0 = Math.floor(f0 / 24000 * freq.length), b1 = Math.max(b0 + 1, Math.floor(f1 / 24000 * freq.length));
      let m = 0; for (let b = b0; b < b1; b++) m = Math.max(m, freq[b]);
      v = m / 255;
    } else v = 0.04 + 0.03 * Math.sin(t * 2 + i * 0.4);
    const bh = Math.max(4, v * (h - 8));
    const x = i * (bw + gap), y = (h - bh) / 2;
    vctx.beginPath();
    vctx.roundRect ? vctx.roundRect(x, y, bw, bh, Math.min(bw / 2, 4)) : vctx.rect(x, y, bw, bh);
    vctx.fill();
  }
}

// ---------- кнопка микрофона ----------
function updateMicUi() {
  const b = $('micBtn'), on = engine.on, mute = engine.muted;
  b.classList.toggle('live', on && !mute); b.classList.toggle('muted', on && mute);
  b.querySelector('.bubble .ms').textContent = !on ? 'mic_off' : mute ? 'volume_off' : 'mic';
  $('micTxt').textContent = !on ? 'Включить микрофон' : mute ? 'Звук выключен' : 'Микрофон работает';
  $('micSub').textContent = !on ? 'Нажмите, чтобы начать' : mute ? 'Ctrl+Alt+M — включить' : 'Нажмите, чтобы остановить';
  const st = $('status');
  st.classList.toggle('live', on);
  st.lastChild.textContent = on ? (S.outDev ? 'В эфире → ' + shortName(outLabel()) : 'Работает · без выхода') : 'Микрофон выключен';
  $('qMute').classList.toggle('on', mute);
  $('qMon').classList.toggle('on', S.monOn);
  $('qNs').classList.toggle('on', S.nsOn);
  $('lat').textContent = on && engine.ctx ? '≈ ' + Math.round((engine.ctx.baseLatency + (engine.ctx.outputLatency || 0)) * 1000 + 24) + ' мс' : '';
}
const shortName = (s) => s.length > 22 ? s.slice(0, 21) + '…' : s;
function outLabel() { const o = [...$('outDev').options].find((x) => x.value === S.outDev); return o ? o.textContent : 'выход'; }
$('micBtn').addEventListener('click', async () => {
  if (engine.on) { engine.stop(); updateMicUi(); return; }
  try { await engine.start(); }
  catch (e) {
    console.error(e);
    snack(e.name === 'NotAllowedError' ? 'Нет доступа к микрофону. Разрешите его в Параметры Windows → Конфиденциальность → Микрофон'
      : e.name === 'NotFoundError' ? 'Микрофон не найден. Подключите его и попробуйте снова' : 'Не удалось включить микрофон: ' + e.message);
  }
  updateMicUi();
});
function toggleMute() { if (!engine.on) return; engine.setMute(!engine.muted); updateMicUi(); snack(engine.muted ? 'Звук выключен' : 'Звук включён'); }
$('qMute').addEventListener('click', toggleMute);
function toggleMon() { S.monOn = !S.monOn; $('monOn').checked = S.monOn; engine.routeOut(); updateMicUi(); save(); if (S.monOn) snack('Слушать себя: включено. Наденьте наушники'); }
$('qMon').addEventListener('click', toggleMon);
$('qNs').addEventListener('click', () => { S.nsOn = !S.nsOn; $('nsOn').checked = S.nsOn; engine.applyNs(); updateMicUi(); save(); });

// ---------- шумоподавление: элементы ----------
function bindSwitch(id, key, after) {
  const el = $(id); el.checked = !!S[key];
  el.addEventListener('change', () => { S[key] = el.checked; save(); after && after(); updateMicUi(); });
}
bindSwitch('nsOn', 'nsOn', () => engine.applyNs());
bindSwitch('gateOn', 'gateOn', () => engine.applyNs());
bindSwitch('hpOn', 'hpOn', () => engine.applyNs());
bindSwitch('rtcNs', 'rtcNs', () => engine.restart());
bindSwitch('ec', 'ec', () => engine.restart());
bindSwitch('agc', 'agc', () => engine.restart());
bindSwitch('monOn', 'monOn', () => engine.routeOut());
bindRange('nsStr', () => Math.round(S.nsStr * 100), (v) => { S.nsStr = v / 100; engine.applyNs(); }, (v) => v + ' %');
bindRange('gateThr', () => S.gateThr, (v) => { S.gateThr = v; engine.applyNs(); }, (v) => v + ' дБ');
bindRange('inGain', () => Math.round(S.inGain * 100), (v) => { S.inGain = v / 100; engine.ctx && engine.set(engine.n.inGain.gain, S.inGain); }, (v) => v + ' %');
bindRange('outVol', () => Math.round(S.outVol * 100), (v) => { S.outVol = v / 100; if (engine.ctx && !engine.muted) engine.set(engine.n.master.gain, S.outVol); }, (v) => v + ' %');
bindRange('monVol', () => Math.round(S.monVol * 100), (v) => { S.monVol = v / 100; if (engine.mon) engine.mon.volume = S.monVol; }, (v) => v + ' %');
$('calib').addEventListener('click', () => {
  if (!engine.on) { snack('Сначала включите микрофон', 'Включить', () => $('micBtn').click()); return; }
  if (calibBusy) return;
  calibBusy = true; $('calib').disabled = true;
  $('calibInfo').textContent = 'Тишина… измеряю фоновый шум';
  const pr = $('calibProg'); pr.classList.add('on');
  const bar = pr.firstElementChild; bar.style.transition = 'none'; bar.style.width = '0';
  requestAnimationFrame(() => { bar.style.transition = 'width 2s linear'; bar.style.width = '100%'; });
  engine.n.dn.port.postMessage({ type: 'calibrate', seconds: 2 });
});

// ---------- устройства ----------
async function refreshDevices() {
  let devs = [];
  try { devs = await navigator.mediaDevices.enumerateDevices(); } catch {}
  const ins = devs.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'communications');
  const outs = devs.filter((d) => d.kind === 'audiooutput' && d.deviceId !== 'communications');
  const lab = (d, i, w) => d.label || `${w} ${i + 1}`;
  $('inDev').innerHTML = '<option value="">Микрофон по умолчанию</option>' +
    ins.filter((d) => d.deviceId !== 'default').map((d, i) => `<option value="${esc(d.deviceId)}">${esc(lab(d, i, 'Микрофон'))}</option>`).join('');
  $('inDev').value = S.inDev;
  const outOpts = outs.filter((d) => d.deviceId !== 'default').map((d, i) => `<option value="${esc(d.deviceId)}">${esc(lab(d, i, 'Устройство'))}</option>`).join('');
  $('outDev').innerHTML = '<option value="">— Не выводить —</option><option value="default">Динамики по умолчанию</option>' + outOpts;
  $('monDev').innerHTML = '<option value="default">Устройство по умолчанию</option>' + outOpts;
  const cable = outs.find((d) => /cable input|vb-audio|voicemeeter input|virtual/i.test(d.label));
  if (S.outAuto && !S.outDev && cable) { S.outDev = cable.deviceId; save(); snack('Найден виртуальный кабель: ' + cable.label); }
  if (S.outDev && ![...$('outDev').options].some((o) => o.value === S.outDev)) S.outDev = '';
  $('outDev').value = S.outDev;
  $('monDev').value = [...$('monDev').options].some((o) => o.value === S.monDev) ? S.monDev : 'default';
  $('cableHint').style.display = cable || devs.length === 0 ? 'none' : '';
  updateMicUi();
}
$('inDev').addEventListener('change', async () => { S.inDev = $('inDev').value; save(); await engine.restart(); });
$('outDev').addEventListener('change', async () => { S.outDev = $('outDev').value; S.outAuto = false; save(); await engine.routeOut(); updateMicUi(); });
$('monDev').addEventListener('change', async () => { S.monDev = $('monDev').value; save(); await engine.routeOut(); });
navigator.mediaDevices && navigator.mediaDevices.addEventListener('devicechange', refreshDevices);

// ---------- записи ----------
const recs = [];
let rec = null, recStart = 0, recTimerI = 0, testMode = false, player = new Audio(), playingId = null;
function fmtTime(s) { s = Math.max(0, Math.round(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
async function startRec(test) {
  if (!engine.on) { try { await engine.start(); updateMicUi(); } catch { snack('Не удалось включить микрофон'); return; } }
  if (rec) return;
  const chunks = [];
  const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
  rec = new MediaRecorder(engine.n.dest.stream, { mimeType: mime, audioBitsPerSecond: 192000 });
  testMode = !!test;
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    const dur = (performance.now() - recStart) / 1000;
    const blob = new Blob(chunks, { type: mime });
    const v = currentVoice();
    const item = { id: 'r' + Date.now(), name: (testMode ? 'Проверка' : 'Запись') + ' — ' + (v ? v.name : 'свой голос'), date: new Date(), dur, blob, url: URL.createObjectURL(blob) };
    recs.unshift(item);
    rec = null; clearInterval(recTimerI);
    renderRecs(); recUi();
    if (testMode) { playRec(item.id); snack('Слушаем, как вас слышат другие'); }
  };
  rec.start(250); recStart = performance.now();
  recTimerI = setInterval(() => {
    const s = (performance.now() - recStart) / 1000;
    $('recTimer').textContent = fmtTime(s);
    if (testMode && s >= 5) rec && rec.state === 'recording' && rec.stop();
  }, 200);
  recUi();
  if (test) snack('Говорите! Запись 5 секунд…');
}
function recUi() {
  const r = !!rec;
  $('recBtn').innerHTML = r && !testMode ? '<span class="ms">stop</span>Остановить' : '<span class="ms">fiber_manual_record</span>Записать';
  $('recBtn').className = 'btn ' + (r && !testMode ? 'danger' : 'filled');
  $('testBtn').disabled = r; $('recBtn').disabled = r && testMode;
  $('railRec').classList.toggle('rec', r);
  $('recHint').textContent = r ? (testMode ? 'Проверка: говорите…' : 'Идёт запись…') : 'Записывается обработанный голос';
  if (!r) $('recTimer').textContent = '00:00';
}
$('recBtn').addEventListener('click', () => { if (rec) rec.stop(); else startRec(false); });
$('testBtn').addEventListener('click', () => startRec(true));
$('railRec').addEventListener('click', () => { if (!rec) startRec(true); });
async function playRec(id) {
  const r = recs.find((x) => x.id === id); if (!r) return;
  if (playingId === id) { player.pause(); playingId = null; renderRecs(); return; }
  player.pause(); player.src = r.url;
  try { if (player.setSinkId) await player.setSinkId(S.monDev || 'default'); } catch {}
  playingId = id; renderRecs();
  player.onended = () => { playingId = null; renderRecs(); };
  try { await player.play(); } catch { playingId = null; renderRecs(); }
}
function renderRecs() {
  if (!recs.length) { $('recs').innerHTML = '<div class="empty"><span class="ms">graphic_eq</span>Пока нет записей. Нажмите «Записать» или «Проверка 5 сек».</div>'; return; }
  $('recs').innerHTML = recs.map((r) => `<div class="rec"><button class="ib ${playingId === r.id ? 'sel' : 'tonal'}" data-play="${r.id}" title="Слушать"><span class="ms">${playingId === r.id ? 'pause' : 'play_arrow'}</span></button>
    <div class="t"><b>${esc(r.name)}</b><span>${fmtTime(r.dur)} · ${r.date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</span></div>
    <button class="btn text" data-save="${r.id}"><span class="ms">download</span>Сохранить WAV</button>
    <button class="ib" data-rm="${r.id}" title="Удалить"><span class="ms">delete</span></button></div>`).join('');
}
$('recs').addEventListener('click', async (e) => {
  const p = e.target.closest('[data-play]'), s = e.target.closest('[data-save]'), d = e.target.closest('[data-rm]');
  if (p) playRec(p.dataset.play);
  if (d) { const i = recs.findIndex((r) => r.id === d.dataset.rm); if (i >= 0) { if (playingId === recs[i].id) player.pause(); URL.revokeObjectURL(recs[i].url); recs.splice(i, 1); renderRecs(); } }
  if (s) {
    const r = recs.find((x) => x.id === s.dataset.save); if (!r) return;
    try {
      const ac = engine.ctx || new AudioContext();
      const buf = await ac.decodeAudioData(await r.blob.arrayBuffer());
      const wav = toWav(buf);
      const name = 'VoiceMic ' + r.date.toLocaleString('ru-RU').replace(/[/:.,]/g, '-').replace(/\s+/g, ' ') + '.wav';
      if (vm) {
        const res = await vm.saveFile(name, wav);
        if (res.ok) snack('Сохранено', 'Показать', () => vm.showInFolder(res.path));
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })); a.download = name; a.click();
      }
    } catch (err) { snack('Не удалось сохранить: ' + err.message); }
  }
});
function toWav(buf) {
  const ch = Math.min(2, buf.numberOfChannels), len = buf.length, sr = buf.sampleRate;
  const data = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); data.setUint32(4, 36 + len * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true); data.setUint32(24, sr, true);
  data.setUint32(28, sr * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true); w(36, 'data'); data.setUint32(40, len * ch * 2, true);
  const chans = []; for (let c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const v = clamp(chans[c][i], -1, 1); data.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return data.buffer;
}

// ---------- горячие клавиши ----------
vm && vm.onShortcut((a) => {
  if (a === 'mute') toggleMute();
  else if (a === 'next-voice') nextVoice();
  else if (a === 'monitor') toggleMon();
});

// ---------- запуск ----------
applyTheme();
buildSliders(); syncSliders();
renderCats(); renderVoices(); updateNow(); renderRecs(); updateMicUi();
refreshDevices();
vm && vm.info().then((i) => { $('ver').textContent = 'версия ' + i.version; });
requestAnimationFrame(frame);
window.__vm = { engine, S, selectVoice };
}
