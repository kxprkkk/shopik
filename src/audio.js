export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.combo = 0;
    this.lastPopAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
  }

  _tone(freq, duration, type = 'triangle', volume = 0.09, delay = 0, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPop() {
    const now = performance.now();
    if (now - this.lastPopAt < 750) {
      this.combo = Math.min(this.combo + 1, 7);
    } else {
      this.combo = 0;
    }
    this.lastPopAt = now;
    const scale = [392, 440, 494, 523, 587, 659, 698, 784];
    const base = scale[this.combo];
    this._tone(base, 0.09, 'triangle', 0.09, 0, base * 1.24);
  }

  playDrop() {
    this._tone(330, 0.075, 'sine', 0.08, 0, 260);
  }

  playRegister() {
    // Crisp cozy vintage cash-register bell
    this._tone(880, 0.08, 'triangle', 0.09, 0);
    this._tone(1318.5, 0.24, 'sine', 0.1, 0.065);
    this._tone(1760, 0.18, 'sine', 0.05, 0.09);
  }

  playCoinTick() {
    this._tone(740, 0.05, 'triangle', 0.055, 0, 920);
  }

  playUnlock() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, 0.18, 'triangle', 0.095, idx * 0.075);
    });
  }

  playUpgrade() {
    this._tone(587.3, 0.1, 'triangle', 0.085, 0);
    this._tone(880, 0.16, 'triangle', 0.09, 0.075);
  }

  playSleep() {
    // Gentle descending bedtime lullaby triad
    this._tone(523.25, 0.35, 'sine', 0.08, 0);
    this._tone(392.0, 0.4, 'sine', 0.07, 0.22);
    this._tone(329.63, 0.55, 'sine', 0.065, 0.44);
  }

  playMorning() {
    // Bright peaceful morning arpeggio
    this._tone(440, 0.2, 'sine', 0.07, 0);
    this._tone(554.37, 0.22, 'sine', 0.075, 0.11);
    this._tone(659.25, 0.32, 'sine', 0.08, 0.22);
  }
}
