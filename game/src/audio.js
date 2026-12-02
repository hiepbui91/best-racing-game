// Sunset Grand Prix — sound. One job: every sound is synthesized with
// WebAudio, no audio files: engine hum, skid, beeps, chimes and a fanfare.
export function makeAudio() {
  const audio = {
    ctx: null, muted: false, engine: null, engineGain: null, skidGain: null,
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      // Engine: sawtooth + sub sine through a low-pass filter.
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 60;
      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.value = 30;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      osc.connect(filter); sub.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      osc.start(); sub.start();
      this.engine = { osc, sub, filter };
      // Skid: looped noise through a band-pass.
      const len = this.ctx.sampleRate * 0.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf; noise.loop = true;
      const band = this.ctx.createBiquadFilter();
      band.type = 'bandpass'; band.frequency.value = 900;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      noise.connect(band); band.connect(this.skidGain);
      this.skidGain.connect(this.ctx.destination);
      noise.start();
    },
    setEngine(speedNorm, racing) {
      if (!this.ctx || !this.engine) return;
      const f = 55 + speedNorm * 165;
      this.engine.osc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.05);
      this.engine.sub.frequency.setTargetAtTime(f / 2, this.ctx.currentTime, 0.05);
      const g = this.muted ? 0 : (racing ? 0.045 + speedNorm * 0.05 : 0);
      this.engineGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.1);
    },
    setSkid(on) {
      if (!this.ctx || !this.skidGain) return;
      const g = this.muted || !on ? 0 : 0.06;
      this.skidGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.05);
    },
    beep(freq, dur, type = 'sine', vol = 0.12) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      o.type = type; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur);
    },
    countBeep(final) { this.beep(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.1); },
    lapChime() { this.beep(660, 0.12); setTimeout(() => this.beep(990, 0.2), 110); },
    finishFanfare() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, 0.35, 'triangle', 0.14), i * 140));
    },
    toggleMute() { this.muted = !this.muted; return this.muted; },
  };
  return audio;
}
