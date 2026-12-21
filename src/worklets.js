// VoiceMic — обработчики звука (AudioWorklet)
// vm-denoise : спектральное шумоподавление + шумовой гейт
// vm-shifter : сдвиг высоты тона (гранулярный, низкая задержка) + вибрато
// vm-formant : сдвиг формант (тембр) через огибающую спектра
// vm-fx      : перегруз, кольцевая модуляция (робот), биткраш, тремоло

class FFT {
  constructor(n) {
    this.n = n;
    const bits = Math.log2(n);
    this.rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
      this.rev[i] = r;
    }
    this.cos = new Float32Array(n / 2);
    this.sin = new Float32Array(n / 2);
    for (let i = 0; i < n / 2; i++) {
      this.cos[i] = Math.cos((2 * Math.PI * i) / n);
      this.sin[i] = Math.sin((2 * Math.PI * i) / n);
    }
  }
  transform(re, im, inverse) {
    const n = this.n, rev = this.rev;
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = 0, k = 0; j < half; j++, k += step) {
          const c = this.cos[k], s = inverse ? this.sin[k] : -this.sin[k];
          const a = i + j, b = a + half;
          const tr = re[b] * c - im[b] * s;
          const ti = re[b] * s + im[b] * c;
          re[b] = re[a] - tr; im[b] = im[a] - ti;
          re[a] += tr; im[a] += ti;
        }
      }
    }
    if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
}

// Базовый STFT-процессор: окно sqrt-Hann, перекрытие 75 %, подкласс задаёт усиление для каждой частоты
class STFTProcessor extends AudioWorkletProcessor {
  initSTFT(N, hop) {
    this.N = N; this.hop = hop; this.half = N / 2;
    this.fft = new FFT(N);
    this.win = new Float32Array(N);
    for (let i = 0; i < N; i++) this.win[i] = Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    this.scale = (2 * hop) / N;
    this.frame = new Float32Array(N);
    this.re = new Float32Array(N);
    this.im = new Float32Array(N);
    this.mag2 = new Float32Array(this.half + 1);
    this.gain = new Float32Array(this.half + 1).fill(1);
    this.acc = new Float32Array(N);
    this.hopBuf = new Float32Array(hop);
    this.hopPos = 0;
    this.ring = new Float32Array(8192);
    this.rW = 0; this.rR = 0; this.rCount = 0;
  }
  pushSample(x) {
    this.hopBuf[this.hopPos++] = x;
    if (this.hopPos < this.hop) return;
    this.hopPos = 0;
    const { N, hop, frame, re, im, win } = this;
    frame.copyWithin(0, hop);
    frame.set(this.hopBuf, N - hop);
    for (let i = 0; i < N; i++) { re[i] = frame[i] * win[i]; im[i] = 0; }
    this.fft.transform(re, im, false);
    for (let k = 0; k <= this.half; k++) this.mag2[k] = re[k] * re[k] + im[k] * im[k];
    this.computeGains(this.mag2, this.gain);
    const g = this.gain;
    for (let k = 0; k <= this.half; k++) {
      re[k] *= g[k]; im[k] *= g[k];
      if (k > 0 && k < this.half) { re[N - k] *= g[k]; im[N - k] *= g[k]; }
    }
    this.fft.transform(re, im, true);
    const acc = this.acc, sc = this.scale;
    for (let i = 0; i < N; i++) acc[i] += re[i] * win[i] * sc;
    for (let i = 0; i < hop; i++) {
      this.ring[this.rW] = acc[i];
      this.rW = (this.rW + 1) & 8191;
    }
    this.rCount = Math.min(8192, this.rCount + hop);
    acc.copyWithin(0, hop);
    acc.fill(0, N - hop);
  }
  pullSample() {
    if (this.rCount <= 0) return 0;
    const y = this.ring[this.rR];
    this.rR = (this.rR + 1) & 8191;
    this.rCount--;
    return y;
  }
  computeGains(mag2, gain) { gain.fill(1); }
}

const dB = (x) => 10 * Math.log10(x + 1e-12);

class DenoiseProcessor extends STFTProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'nsOn', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'strength', defaultValue: 0.6, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'gateOn', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'gateThr', defaultValue: -55, minValue: -90, maxValue: 0, automationRate: 'k-rate' }
    ];
  }
  constructor() {
    super();
    this.initSTFT(512, 128);
    const n = this.half + 1;
    this.smoothP = new Float32Array(n);
    this.noise = new Float32Array(n).fill(Infinity);
    this.gs = new Float32Array(n).fill(1);
    this.gRaw = new Float32Array(n);
    this.on = 1; this.strength = 0.6;
    this.rise = 1.0015;
    this.calib = null; // {left, sum: Float32Array, frames, td}
    // гейт
    this.env = 0; this.gGate = 1; this.hold = 0;
    this.aEnv = Math.exp(-1 / (0.01 * sampleRate));
    this.aOpen = Math.exp(-1 / (0.002 * sampleRate));
    this.aClose = Math.exp(-1 / (0.09 * sampleRate));
    this.holdLen = Math.round(0.18 * sampleRate);
    // отчёт уровня
    this.repIn = 0; this.repOut = 0; this.repN = 0; this.repEvery = Math.round(sampleRate * 0.05);
    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'calibrate') {
        this.calib = { left: Math.round((m.seconds || 2) * sampleRate / this.hop), sum: new Float32Array(n), frames: 0, td: 0, tdN: 0 };
      } else if (m.type === 'reset') {
        this.noise.fill(Infinity);
      }
    };
  }
  computeGains(P, gain) {
    const n = this.half + 1;
    const sp = this.smoothP, noise = this.noise, gs = this.gs, gr = this.gRaw;
    for (let k = 0; k < n; k++) {
      sp[k] = 0.8 * sp[k] + 0.2 * P[k];
      if (sp[k] < noise[k]) noise[k] = sp[k];
      else noise[k] *= this.rise;
    }
    if (this.calib) {
      const c = this.calib;
      for (let k = 0; k < n; k++) c.sum[k] += P[k];
      c.frames++;
      if (--c.left <= 0) {
        for (let k = 0; k < n; k++) noise[k] = c.sum[k] / c.frames;
        const tdDb = dB(c.td / Math.max(1, c.tdN));
        this.calib = null;
        this.rise = 1.0008;
        this.port.postMessage({ type: 'calibrated', noiseDb: tdDb });
      }
    }
    if (!this.on) { gain.fill(1); return; }
    const s = this.strength;
    const over = 1 + 3 * s;
    const floorG = Math.pow(10, -(8 + 28 * s) / 20);
    const binHz = sampleRate / this.N;
    for (let k = 0; k < n; k++) {
      let g = 1 - (over * noise[k]) / (P[k] + 1e-12);
      g = g > 0 ? Math.sqrt(g) : 0;
      if (g < floorG) g = floorG;
      if (k * binHz < 60) g = floorG;
      gs[k] = g > gs[k] ? g : 0.72 * gs[k] + 0.28 * g;
      gr[k] = gs[k];
    }
    gain[0] = gr[0];
    gain[n - 1] = gr[n - 1];
    for (let k = 1; k < n - 1; k++) gain[k] = 0.25 * gr[k - 1] + 0.5 * gr[k] + 0.25 * gr[k + 1];
  }
  process(inputs, outputs, params) {
    const inp = inputs[0] && inputs[0][0];
    const out = outputs[0][0];
    this.on = params.nsOn[0] > 0.5;
    this.strength = params.strength[0];
    const gateOn = params.gateOn[0] > 0.5;
    const thr = params.gateThr[0];
    const len = out.length;
    for (let i = 0; i < len; i++) {
      const x = inp ? inp[i] : 0;
      this.repIn += x * x;
      if (this.calib) { this.calib.td += x * x; this.calib.tdN++; }
      this.pushSample(x);
      let y = this.pullSample();
      // шумовой гейт (после спектральной очистки)
      this.env = this.aEnv * this.env + (1 - this.aEnv) * y * y;
      let target = 1;
      if (gateOn) {
        if (dB(this.env) > thr) { this.hold = this.holdLen; }
        else if (this.hold > 0) { this.hold--; }
        else target = 0.001;
      }
      const a = target > this.gGate ? this.aOpen : this.aClose;
      this.gGate = a * this.gGate + (1 - a) * target;
      y *= this.gGate;
      out[i] = y;
      this.repOut += y * y;
    }
    this.repN += len;
    if (this.repN >= this.repEvery) {
      this.port.postMessage({
        type: 'level',
        inDb: dB(this.repIn / this.repN),
        envDb: dB(this.env),
        outDb: dB(this.repOut / this.repN),
        gate: this.gGate > 0.5
      });
      this.repIn = this.repOut = this.repN = 0;
    }
    return true;
  }
}
registerProcessor('vm-denoise', DenoiseProcessor);

class ShifterProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'pitch', defaultValue: 0, minValue: -24, maxValue: 24, automationRate: 'k-rate' },
      { name: 'vibDepth', defaultValue: 0, minValue: 0, maxValue: 3, automationRate: 'k-rate' },
      { name: 'vibRate', defaultValue: 5, minValue: 0.1, maxValue: 20, automationRate: 'k-rate' }
    ];
  }
  constructor() {
    super();
    this.size = 16384; this.mask = this.size - 1;
    this.buf = new Float32Array(this.size);
    this.w = 0; this.p = 0; this.vib = 0;
    this.W = Math.round(0.045 * sampleRate);
    this.wet = 0;
  }
  read(d) {
    let pos = this.w - d;
    const i0 = Math.floor(pos);
    const f = pos - i0;
    const a = this.buf[i0 & this.mask], b = this.buf[(i0 + 1) & this.mask];
    return a + (b - a) * f;
  }
  process(inputs, outputs, params) {
    const inp = inputs[0] && inputs[0][0];
    const out = outputs[0][0];
    const pitch = params.pitch[0], vd = params.vibDepth[0], vr = params.vibRate[0];
    const active = Math.abs(pitch) > 0.01 || vd > 0.001;
    const W = this.W, inc = vr / sampleRate;
    const wetTarget = active ? 1 : 0;
    for (let i = 0; i < out.length; i++) {
      const x = inp ? inp[i] : 0;
      this.buf[this.w & this.mask] = x;
      this.wet += (wetTarget - this.wet) * 0.002;
      let y = x;
      if (this.wet > 0.0005) {
        this.vib += inc; if (this.vib >= 1) this.vib -= 1;
        const semis = pitch + vd * Math.sin(2 * Math.PI * this.vib);
        const ratio = Math.pow(2, semis / 12);
        this.p += (1 - ratio) / W;
        this.p -= Math.floor(this.p);
        const p2 = (this.p + 0.5) % 1;
        const s = Math.sin(Math.PI * this.p);
        const g1 = s * s, g2 = 1 - g1;
        const shifted = this.read(this.p * W + 2) * g1 + this.read(p2 * W + 2) * g2;
        y = x * (1 - this.wet) + shifted * this.wet;
      }
      out[i] = y;
      this.w++;
      if (this.w >= 1e9) this.w -= 1e9 - (1e9 % this.size);
    }
    return true;
  }
}
registerProcessor('vm-shifter', ShifterProcessor);

class FormantProcessor extends STFTProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'pitch', defaultValue: 0, minValue: -24, maxValue: 24, automationRate: 'k-rate' },
      { name: 'formant', defaultValue: 0, minValue: -24, maxValue: 24, automationRate: 'k-rate' }
    ];
  }
  constructor() {
    super();
    this.initSTFT(512, 128);
    const n = this.half + 1;
    this.mag = new Float32Array(n);
    this.env = new Float32Array(n);
    this.gs = new Float32Array(n).fill(1);
    this.q = 1;
  }
  computeGains(P, gain) {
    const n = this.half + 1;
    const q = this.q;
    if (Math.abs(Math.log(q)) < 0.002) {
      for (let k = 0; k < n; k++) { this.gs[k] = 0.5 * this.gs[k] + 0.5; gain[k] = this.gs[k]; }
      return;
    }
    const mag = this.mag, env = this.env, R = 3;
    for (let k = 0; k < n; k++) mag[k] = Math.sqrt(P[k]);
    for (let k = 0; k < n; k++) {
      let s = 0, c = 0;
      for (let j = k - R; j <= k + R; j++) if (j >= 0 && j < n) { s += mag[j]; c++; }
      env[k] = s / c + 1e-9;
    }
    for (let k = 0; k < n; k++) {
      const src = k * q;
      let e;
      if (src >= n - 1) e = env[n - 1] * 0.5;
      else { const i0 = Math.floor(src), f = src - i0; e = env[i0] + (env[i0 + 1] - env[i0]) * f; }
      let g = e / env[k];
      if (g > 6) g = 6; else if (g < 0.08) g = 0.08;
      this.gs[k] = 0.5 * this.gs[k] + 0.5 * g;
      gain[k] = this.gs[k];
    }
  }
  process(inputs, outputs, params) {
    const inp = inputs[0] && inputs[0][0];
    const out = outputs[0][0];
    const r = Math.pow(2, params.pitch[0] / 12);
    const f = Math.pow(2, params.formant[0] / 12);
    this.q = r / f;
    for (let i = 0; i < out.length; i++) {
      this.pushSample(inp ? inp[i] : 0);
      out[i] = this.pullSample();
    }
    return true;
  }
}
registerProcessor('vm-formant', FormantProcessor);

class FxProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const k = 'k-rate';
    return [
      { name: 'drive', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: k },
      { name: 'ring', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: k },
      { name: 'ringFreq', defaultValue: 50, minValue: 1, maxValue: 2000, automationRate: k },
      { name: 'bits', defaultValue: 16, minValue: 1, maxValue: 16, automationRate: k },
      { name: 'down', defaultValue: 1, minValue: 1, maxValue: 40, automationRate: k },
      { name: 'trem', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: k },
      { name: 'tremRate', defaultValue: 6, minValue: 0.1, maxValue: 30, automationRate: k }
    ];
  }
  constructor() {
    super();
    this.rp = 0; this.tp = 0; this.hold = 0; this.hc = 0;
  }
  process(inputs, outputs, params) {
    const inp = inputs[0] && inputs[0][0];
    const out = outputs[0][0];
    const drive = params.drive[0], ring = params.ring[0], rf = params.ringFreq[0];
    const bits = params.bits[0], down = Math.round(params.down[0]);
    const trem = params.trem[0], tr = params.tremRate[0];
    const kd = 1 + drive * 30;
    const qn = Math.pow(2, bits - 1);
    const rinc = rf / sampleRate, tinc = tr / sampleRate;
    for (let i = 0; i < out.length; i++) {
      let y = inp ? inp[i] : 0;
      if (drive > 0.001) y = (1 - drive) * y + drive * 0.4 * Math.tanh(kd * y);
      if (ring > 0.001) {
        this.rp += rinc; if (this.rp >= 1) this.rp -= 1;
        y = y * (1 - ring) + y * Math.sin(2 * Math.PI * this.rp) * ring * 1.4;
      }
      if (down > 1) {
        if (this.hc <= 0) { this.hold = y; this.hc = down; }
        this.hc--; y = this.hold;
      }
      if (bits < 15.9) y = Math.round(y * qn) / qn;
      if (trem > 0.001) {
        this.tp += tinc; if (this.tp >= 1) this.tp -= 1;
        y *= 1 - trem * (0.5 + 0.5 * Math.sin(2 * Math.PI * this.tp));
      }
      out[i] = y;
    }
    return true;
  }
}
registerProcessor('vm-fx', FxProcessor);
