// audio.js — Ember Coast GP sound: fully synthesised WebAudio, no audio files.
// Engine hum follows speed, tyres hiss while drifting, waves wash underneath.

export class EmberAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.skidGain = null;
    this.muted = false;
    this.started = false;
  }

  // Must be called from a user gesture at least once.
  ensure() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);

      // Engine: detuned saws through a lowpass that opens with speed.
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 420;
      this.engineFilter.Q.value = 2.5;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 62;
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'square';
      this.engineOsc2.frequency.value = 31;
      const osc2Gain = this.ctx.createGain();
      osc2Gain.gain.value = 0.4;
      this.engineOsc.connect(this.engineFilter);
      this.engineOsc2.connect(osc2Gain);
      osc2Gain.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      this.engineOsc2.start();

      // Skid: looped noise through a bandpass.
      const noiseLen = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
      const skidSrc = this.ctx.createBufferSource();
      skidSrc.buffer = buf;
      skidSrc.loop = true;
      const skidFilter = this.ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 950;
      skidFilter.Q.value = 0.8;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(this.skidGain);
      this.skidGain.connect(this.master);
      skidSrc.start();

      // Waves: slow-breathing lowpassed noise, the coast at dusk.
      const waveSrc = this.ctx.createBufferSource();
      waveSrc.buffer = buf;
      waveSrc.loop = true;
      waveSrc.playbackRate.value = 0.4;
      const waveFilter = this.ctx.createBiquadFilter();
      waveFilter.type = 'lowpass';
      waveFilter.frequency.value = 320;
      const waveGain = this.ctx.createGain();
      waveGain.gain.value = 0.05;
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.09;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.03;
      lfo.connect(lfoGain);
      lfoGain.connect(waveGain.gain);
      waveSrc.connect(waveFilter);
      waveFilter.connect(waveGain);
      waveGain.connect(this.master);
      waveSrc.start();
      lfo.start();

      this.started = true;
    } catch (e) {
      this.ctx = null;
    }
  }

  // Called every frame while racing. speedNorm 0..1, drifting bool.
  update(speedNorm, drifting, racing) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 58 + speedNorm * 235 + (drifting ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(f, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(f / 2, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(380 + speedNorm * 1500, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.055 + speedNorm * 0.075 : 0.02, t, 0.1);
    this.skidGain.gain.setTargetAtTime(drifting ? 0.12 : 0, t, 0.05);
  }

  beep(freq, dur, when = 0) {
    if (!this.started || !this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  countdownBeep(final) {
    this.beep(final ? 880 : 440, final ? 0.5 : 0.18);
  }

  // Two-note chime when the player completes a lap.
  chime() {
    this.beep(660, 0.16);
    this.beep(990, 0.22, 0.12);
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.34, i * 0.13));
  }

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  }
}
