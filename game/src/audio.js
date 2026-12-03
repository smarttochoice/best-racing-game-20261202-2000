// Synthesized sound, no audio assets: an engine hum that follows speed, a
// filtered-noise skid, countdown beeps and a finish fanfare. Silent until the
// first user gesture (browsers require it); screenshot mode never starts it.
export function makeAudio() {
  const audio = { ctx: null, muted: false, engine: null, engineGain: null, skid: null, skidGain: null };
  let started = false;

  function ensure() {
    if (started || audio.muted) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      started = true;
      // Engine: two detuned saws through a lowpass, pitch follows speed.
      audio.engine = audio.ctx.createOscillator();
      audio.engine.type = 'sawtooth';
      audio.engine.frequency.value = 55;
      const engine2 = audio.ctx.createOscillator();
      engine2.type = 'sawtooth';
      engine2.frequency.value = 58;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engine.connect(filter);
      engine2.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(audio.ctx.destination);
      audio.engine.start();
      engine2.start();
      audio.engine2 = engine2;
      audio.filter = filter;
      // Skid: looped noise through a bandpass.
      const len = audio.ctx.sampleRate;
      const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      audio.skid = audio.ctx.createBufferSource();
      audio.skid.buffer = buffer;
      audio.skid.loop = true;
      const band = audio.ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      band.Q.value = 1.2;
      audio.skidGain = audio.ctx.createGain();
      audio.skidGain.gain.value = 0;
      audio.skid.connect(band);
      band.connect(audio.skidGain);
      audio.skidGain.connect(audio.ctx.destination);
      audio.skid.start();
    } catch {
      audio.ctx = null;
    }
  }

  function beep(freq, when, dur, vol) {
    if (!audio.ctx) return;
    const osc = audio.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0, audio.ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(vol, audio.ctx.currentTime + when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + when + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(audio.ctx.currentTime + when);
    osc.stop(audio.ctx.currentTime + when + dur + 0.05);
  }

  return {
    /** Call from any user gesture; safe to call every frame. */
    unlock() { ensure(); if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume(); },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.muted && audio.engineGain) audio.engineGain.gain.value = 0;
      return audio.muted;
    },
    /** Per-frame: speed in km/h, 0..1 skid amount. */
    update(speedKmh, skidding, racing) {
      if (!audio.ctx || audio.muted) return;
      const target = racing ? 0.05 + (speedKmh / 300) * 0.06 : 0;
      audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
      const freq = 52 + (speedKmh / 300) * 165;
      audio.engine.frequency.setTargetAtTime(freq, audio.ctx.currentTime, 0.08);
      audio.engine2.frequency.setTargetAtTime(freq * 1.007, audio.ctx.currentTime, 0.08);
      audio.filter.frequency.setTargetAtTime(500 + speedKmh * 4, audio.ctx.currentTime, 0.1);
      audio.skidGain.gain.setTargetAtTime(skidding ? 0.12 : 0, audio.ctx.currentTime, 0.05);
    },
    count(final) {
      ensure();
      beep(final ? 880 : 440, 0, final ? 0.5 : 0.18, 0.25);
    },
    boost() {
      ensure();
      if (!audio.ctx) return;
      const osc = audio.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, audio.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audio.ctx.currentTime + 0.35);
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(0.16, audio.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start();
      osc.stop(audio.ctx.currentTime + 0.45);
    },
    finish() {
      ensure();
      [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.13, 0.35, 0.22));
    },
  };
}
