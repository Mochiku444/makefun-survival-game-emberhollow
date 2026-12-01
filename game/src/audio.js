// EMBERHOLLOW — synthesized sound, no audio files.
// Every effect is built from oscillators and filtered noise at play
// time, panned toward the side of the world it came from.
'use strict';
window.EH = window.EH || {};

EH.Audio = {
  ctx: null,
  master: null,
  muted: false,

  // The context is created/resumed on the first user gesture, which is
  // the only moment browsers allow sound to start.
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },

  // pan: -1 (far left of the keeper) .. 1 (far right).
  _chain(pan) {
    const panner = this.ctx.createStereoPanner
      ? this.ctx.createStereoPanner() : null;
    const gain = this.ctx.createGain();
    if (panner) {
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan || 0));
      gain.connect(panner); panner.connect(this.master);
    } else {
      gain.connect(this.master);
    }
    return gain;
  },

  _tone(freqFrom, freqTo, seconds, type, volume, pan, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this._chain(pan);
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    osc.start(t0); osc.stop(t0 + seconds + 0.02);
  },

  _noise(seconds, volume, pan, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = filterFreq;
    const gain = this._chain(pan);
    gain.gain.value = volume;
    src.connect(filter); filter.connect(gain);
    src.start(t0);
  },

  chop(pan)  { this._noise(0.09, 0.5, pan, 900); this._tone(160, 70, 0.08, 'triangle', 0.25, pan); },
  crack(pan) { this._noise(0.16, 0.6, pan, 1400); },
  pick(pan)  { this._tone(620, 940, 0.09, 'sine', 0.3, pan); this._tone(930, 1240, 0.1, 'sine', 0.22, pan, 0.05); },
  swing(pan) { this._noise(0.13, 0.28, pan, 2600); },
  hit(pan)   { this._tone(220, 55, 0.16, 'square', 0.3, pan); this._noise(0.1, 0.4, pan, 700); },
  banish(pan){ this._tone(880, 1760, 0.28, 'sine', 0.3, pan); this._tone(1320, 2200, 0.3, 'sine', 0.18, pan, 0.06); },
  build()    { this._tone(196, 196, 0.09, 'triangle', 0.35, 0); this._tone(262, 262, 0.09, 'triangle', 0.35, 0, 0.1); this._tone(392, 392, 0.14, 'triangle', 0.35, 0, 0.2); },
  eat()      { this._tone(420, 300, 0.08, 'sine', 0.3, 0); this._tone(520, 380, 0.09, 'sine', 0.3, 0, 0.09); },
  hurt()     { this._tone(300, 110, 0.2, 'sawtooth', 0.28, 0); },
  dawn()     { [523, 659, 784].forEach((f, i) => this._tone(f, f, 0.22, 'sine', 0.22, 0, i * 0.11)); },
  dusk()     { [392, 330, 262].forEach((f, i) => this._tone(f, f, 0.22, 'sine', 0.2, 0, i * 0.11)); },
  click()    { this._tone(700, 700, 0.04, 'sine', 0.18, 0); },
};
