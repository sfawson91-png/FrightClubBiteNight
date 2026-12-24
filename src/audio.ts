export class AudioBus {
  ctx: AudioContext | null = null;
  muted = false;
  unlocked = false;
  master: GainNode | null = null;

  constructor() {}

  unlock() {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.22;
    this.master.connect(this.ctx.destination);
    this.unlocked = true;
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.22;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  envGain(duration: number, peak = 1) {
    const g = this.ctx!.createGain();
    const now = this.ctx!.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    g.connect(this.master!);
    return g;
  }

  tone({ freq = 440, type = "sine" as OscillatorType, duration = 0.12, peak = 0.5, slide = 0, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx!.currentTime + delay;
    const osc = this.ctx!.createOscillator();
    const g = this.ctx!.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.master!);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise({ duration = 0.12, peak = 0.3, hp = 400, lp = 2400 }) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx!.currentTime;
    const buffer = this.ctx!.createBuffer(1, Math.floor(this.ctx!.sampleRate * duration), this.ctx!.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx!.createBufferSource();
    src.buffer = buffer;
    const high = this.ctx!.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = hp;
    const low = this.ctx!.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = lp;
    const g = this.envGain(duration, peak);
    src.connect(high);
    high.connect(low);
    low.connect(g);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  jump() {
    this.noise({ duration: 0.16, peak: 0.18, hp: 300, lp: 1800 });
    this.tone({ freq: 280, type: "triangle", duration: 0.16, peak: 0.18, slide: 220 });
  }

  bite() {
    this.noise({ duration: 0.09, peak: 0.35, hp: 800, lp: 4200 });
    this.tone({ freq: 180, type: "square", duration: 0.08, peak: 0.16, slide: -80 });
    this.tone({ freq: 90, type: "sine", duration: 0.12, peak: 0.22, delay: 0.02 });
  }

  swipe() {
    this.noise({ duration: 0.07, peak: 0.32, hp: 1400, lp: 5200 });
    this.tone({ freq: 420, type: "square", duration: 0.06, peak: 0.14, slide: -180 });
    this.tone({ freq: 260, type: "sawtooth", duration: 0.08, peak: 0.1, delay: 0.03, slide: -90 });
  }

  spit() {
    this.noise({ duration: 0.12, peak: 0.22, hp: 500, lp: 2800 });
    this.tone({ freq: 520, type: "sine", duration: 0.1, peak: 0.16, slide: 180 });
    this.tone({ freq: 240, type: "triangle", duration: 0.14, peak: 0.12, delay: 0.04, slide: -80 });
  }

  splash() {
    this.noise({ duration: 0.1, peak: 0.24, hp: 700, lp: 3600 });
    this.tone({ freq: 380, type: "sine", duration: 0.08, peak: 0.12, slide: -160 });
  }

  pickup() {
    this.tone({ freq: 660, type: "sine", duration: 0.09, peak: 0.22 });
    this.tone({ freq: 990, type: "sine", duration: 0.12, peak: 0.18, delay: 0.07 });
  }

  relic() {
    this.tone({ freq: 520, type: "triangle", duration: 0.1, peak: 0.2 });
    this.tone({ freq: 780, type: "triangle", duration: 0.12, peak: 0.18, delay: 0.08 });
    this.tone({ freq: 1040, type: "sine", duration: 0.16, peak: 0.16, delay: 0.16 });
  }

  hurt() {
    this.tone({ freq: 220, type: "sawtooth", duration: 0.22, peak: 0.2, slide: -140 });
    this.noise({ duration: 0.14, peak: 0.2, hp: 120, lp: 900 });
  }

  bump() {
    this.tone({ freq: 140, type: "square", duration: 0.08, peak: 0.16, slide: -40 });
  }

  land() {
    this.noise({ duration: 0.06, peak: 0.1, hp: 80, lp: 500 });
  }

  win() {
    const notes = [392, 494, 587, 784, 988];
    notes.forEach((freq, i) => {
      this.tone({ freq, type: "triangle", duration: 0.18, peak: 0.2, delay: i * 0.12 });
    });
  }

  lose() {
    this.tone({ freq: 196, type: "triangle", duration: 0.28, peak: 0.18, slide: -80 });
    this.tone({ freq: 147, type: "sine", duration: 0.4, peak: 0.16, delay: 0.18 });
  }

  start() {
    this.tone({ freq: 330, type: "triangle", duration: 0.12, peak: 0.16 });
    this.tone({ freq: 494, type: "triangle", duration: 0.16, peak: 0.16, delay: 0.1 });
  }
}
