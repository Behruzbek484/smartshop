import { CarId } from './config';

/** Realistik Web Audio ovoz tizimi: har bir mashinaning o'z dvigatel ovozi, eshik, yomg'ir, shamol, sirena */
export class SoundFX {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private enabled = true;

  public unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();

      // Engine synth
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 260;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();

      // Ambient noise buffer (rain / wind)
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = buf;
      noiseSrc.loop = true;
      this.noiseFilter = this.ctx.createBiquadFilter();
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.value = 1200;
      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0;
      noiseSrc.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.ctx.destination);
      noiseSrc.start();
    } catch {
      this.enabled = false;
    }
  }

  public updateEngine(inCar: boolean, speedKmh: number, carId: CarId = 'burgut') {
    if (!this.enabled || !this.ctx || !this.engineOsc || !this.engineGain || !this.engineFilter) return;
    const now = this.ctx.currentTime;
    if (!inCar) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    // Distinct pitch/timbre per Uzbek car!
    const baseFreq = carId === 'burgut' ? 44 : carId === 'buxanka' ? 68 : 52;
    const filterCut = carId === 'burgut' ? 220 : carId === 'buxanka' ? 420 : 280;
    const freq = baseFreq + Math.min(185, Math.abs(speedKmh) * (carId === 'buxanka' ? 1.55 : 1.15));
    const vol = 0.025 + Math.min(0.045, Math.abs(speedKmh) * 0.00032);
    this.engineOsc.type = carId === 'buxanka' ? 'square' : 'sawtooth';
    this.engineFilter.frequency.setTargetAtTime(filterCut, now, 0.08);
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.08);
  }

  public updateWeatherAmbient(isRain: boolean, isWindy: boolean) {
    if (!this.enabled || !this.ctx || !this.noiseGain || !this.noiseFilter) return;
    const now = this.ctx.currentTime;
    if (isRain) {
      this.noiseFilter.frequency.setTargetAtTime(1700, now, 0.2);
      this.noiseGain.gain.setTargetAtTime(0.045, now, 0.25);
    } else if (isWindy) {
      this.noiseFilter.frequency.setTargetAtTime(420, now, 0.2);
      this.noiseGain.gain.setTargetAtTime(0.032, now, 0.25);
    } else {
      this.noiseGain.gain.setTargetAtTime(0, now, 0.25);
    }
  }

  public doorClick() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public horn() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (const f of [390, 490]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    }
  }

  public crash(intensity = 0.6) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 0.28;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.06));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = Math.min(0.32, 0.1 + intensity * 0.22);
    src.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  public chime(success = true) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = success ? [523.25, 659.25, 783.99] : [330, 260];
    notes.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.09, now + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.22);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.25);
    });
  }

  public siren() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.linearRampToValueAtTime(980, now + 0.28);
    osc.frequency.linearRampToValueAtTime(680, now + 0.56);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public whistle() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2150, now);
    osc.frequency.linearRampToValueAtTime(2550, now + 0.15);
    osc.frequency.linearRampToValueAtTime(2200, now + 0.35);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }
}
