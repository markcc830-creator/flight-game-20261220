// Engine and chime sounds, synthesised with WebAudio: a puttering
// radial engine (filtered sawtooth plus noise) whose pitch follows the
// throttle, a warm bell when a lantern lights, and a soft thud for
// arrivals of the other kind. Starts on the first key press.

export class Sound {
  constructor() {
    this.ctx = null;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    this.engine = ctx.createOscillator();
    this.engine.type = 'sawtooth';
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 420;
    this.engine.connect(lowpass).connect(this.engineGain).connect(this.master);
    this.engine.start();

    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.wind = ctx.createBufferSource();
    this.wind.buffer = noiseBuf;
    this.wind.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.wind.connect(band).connect(this.windGain).connect(this.master);
    this.wind.start();
  }

  update(throttle, speed, running) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 38 + throttle * 62;
    this.engine.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineGain.gain.setTargetAtTime(running ? 0.05 + throttle * 0.11 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(running ? Math.min(0.14, speed / 900) : 0, t, 0.2);
  }

  bell(centred) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const base = centred > 0.7 ? 1318 : 1046;
    for (const [mult, gain] of [[1, 0.22], [2.76, 0.07], [5.4, 0.03]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = base * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      osc.connect(g).connect(this.master);
      osc.start(t); osc.stop(t + 1.7);
    }
  }

  thud(hard) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hard ? 70 : 110, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(hard ? 0.5 : 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + 0.5);
  }

  fanfare() {
    if (!this.ctx) return;
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      const ctx = this.ctx, t = ctx.currentTime + i * 0.16;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(g).connect(this.master);
      osc.start(t); osc.stop(t + 1);
    });
  }
}
