// 소리: 모두 코드로 만듭니다. 배경음은 태엽 박자(1.2초)와 같은 빠르기입니다.
export class Sound {
  constructor() { this.on = true; }
  start() { if (this.c) { this.c.resume(); return; } const C = this.c = new (window.AudioContext || window.webkitAudioContext)(); this.m = C.createGain(); this.m.gain.value = .7; const k = C.createDynamicsCompressor(); this.m.connect(k).connect(C.destination); this.mu = C.createGain(); this.mu.gain.value = .32; this.mu.connect(this.m); const n = this.nb = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.roll = C.createBufferSource(); this.roll.buffer = n; this.roll.loop = true; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; this.rg = C.createGain(); this.rg.gain.value = 0; this.roll.connect(f).connect(this.rg).connect(this.m); this.roll.start(); }
  mute(v) { this.on = !v; if (this.m) this.m.gain.setTargetAtTime(v ? 0 : .7, this.c.currentTime, .05); }
  speed(v) { if (this.c) this.rg.gain.setTargetAtTime(Math.min(1, v / 10) * .3, this.c.currentTime, .15); }
  tone(f, t, len, type = 'triangle', g = .25, to = f, out = this.m) { const C = this.c, o = C.createOscillator(), a = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .006); a.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(a).connect(out); o.start(t); o.stop(t + len + .02); }
  hiss(t, len, f0, f1, g, q = .8, type = 'bandpass') { const C = this.c, s = C.createBufferSource(), f = C.createBiquadFilter(), a = C.createGain(); s.buffer = this.nb; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(a).connect(this.m); s.start(t, Math.random()); s.stop(t + len); }
  play(k) {
    if (!this.c || !this.on || this.c.state !== 'running') return; const t = this.c.currentTime, r = 1 + (Math.random() - .5) * .12;
    if (k === 'hit') { this.tone(120 * r, t, .22, 'sine', .5, 45); this.hiss(t, .16, 900 * r, 300, .3); } if (k === 'splash') { this.hiss(t, .55, 2600 * r, 700, .5, .5); this.hiss(t + .05, .7, 5200, 1800, .16, .7); }
    if (k === 'boing') this.tone(170 * r, t, .35, 'sine', .4, 420 * r); if (k === 'drop') { this.tone(300 * r, t, .1, 'square', .1, 180); this.tone(210 * r, t + .13, .12, 'square', .1, 120); }
    if (k === 'pop') this.tone(520 * r, t, .09, 'sine', .16, 900); if (k === 'good') { this.tone(784, t, .16, 'triangle', .2); this.tone(1175, t + .08, .22, 'triangle', .2); }
    if (k === 'jump') { this.hiss(t, .5, 500, 2600, .28, 1.2); this.tone(260 * r, t, .4, 'sine', .22, 720); } if (k === 'land') { this.tone(95 * r, t, .28, 'sine', .6, 40); this.hiss(t, .4, 1500, 300, .35); }
    if (k === 'count') this.tone(440, t, .18, 'triangle', .35); if (k === 'go') { this.tone(880, t, .5, 'triangle', .35); this.tone(1318, t, .5, 'triangle', .2); }
    if (k === 'finish') [523, 659, 784, 1046].forEach((f, i) => this.tone(f, t + i * .1, .4, 'triangle', .26)); if (k === 'win') { [523, 523, 523, 698, 784, 1046].forEach((f, i) => this.tone(f, t + [0, .14, .28, .42, .7, .98][i], i === 5 ? 1.2 : .3, 'triangle', .28)); this.hiss(t + .9, 1.8, 1800, 1400, .16, .5); } if (k === 'coin') this.tone(988 * r, t, .12, 'square', .07, 1318);
  }
  /** t: 경기 시각. 16분음표 단위로 앞서 예약한다 */
  music(t, hot, beat) {
    if (!this.c || this.c.state !== 'running') return; const s8 = beat / 8, n = Math.floor((t + .12) / s8); if (n === this.n8 || n < 0) return; this.n8 = n; const at = this.c.currentTime + Math.max(0, n * s8 - t), i = n % 64, bar = Math.floor(i / 16), ch = [[0, 4, 7, 9], [9, 12, 16, 19], [5, 9, 12, 14], [7, 11, 14, 17]][bar], F = (k) => 261.6 * 2 ** (k / 12), k = i % 16;
    if (k % 8 === 0) { this.tone(1500, at, .04, 'square', .05, 1400, this.mu); this.tone(F(ch[0] - 24), at, .5, 'triangle', .7, F(ch[0] - 24), this.mu); } if (k % 8 === 6) this.tone(F(ch[0] - 24), at, .2, 'triangle', .4, F(ch[0] - 24), this.mu);
    const mel = [0, null, 2, null, 1, null, 3, 2, null, 1, null, 2, 0, null, 1, null][k]; if (mel != null) this.tone(F(ch[mel] + (bar % 2 && k > 8 ? 12 : 0)), at, .32, 'sine', .42, F(ch[mel] + (bar % 2 && k > 8 ? 12 : 0)), this.mu); if (hot) { if (k % 2 === 0) this.tone(F(ch[(k / 2) % 4] + 12), at, .12, 'square', .1, F(ch[(k / 2) % 4] + 12), this.mu); if (k % 4 === 0) this.tone(110, at, .12, 'sine', .8, 45, this.mu); }
  }
}
