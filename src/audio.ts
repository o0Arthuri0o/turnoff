// Sound cues are synthesized locally when the installation opens.
export class MetroAudio {
  private context?: AudioContext;
  private output?: GainNode;
  private train?: GainNode;
  private friction?: GainNode;
  private wheelFilter?: BiquadFilterNode;
  private noise?: AudioBuffer;
  private readonly loops: AudioScheduledSourceNode[] = [];
  private rattleTimer?: number;
  private cleanupTimer?: number;
  private volume = 0.68;
  private hidden = false;
  private finished = false;

  async start(): Promise<void> {
    if (this.finished) return;
    if (!this.context) {
      const context = new AudioContext();
      this.context = context;
      this.output = context.createGain();
      this.output.gain.value = this.volume;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 8;
      limiter.ratio.value = 6;
      this.output.connect(limiter).connect(context.destination);

      this.train = context.createGain();
      this.train.gain.value = 0.001;
      this.train.connect(this.output);
      this.noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

      // Tunnel air and wheels live in different frequency bands.
      this.addNoiseLoop('lowpass', 265, 0.32);
      this.wheelFilter = this.addNoiseLoop('bandpass', 760, 0.13);
      this.addNoiseLoop('bandpass', 2180, 0.028);
      const motor = context.createOscillator();
      motor.frequency.value = 45;
      const motorLevel = context.createGain();
      motorLevel.gain.value = 0.053;
      motor.connect(motorLevel).connect(this.train);
      this.startLoop(motor);

      const sway = context.createOscillator();
      sway.frequency.value = 0.31;
      const depth = context.createGain();
      depth.gain.value = 115;
      sway.connect(depth).connect(this.wheelFilter.frequency);
      this.startLoop(sway);

      this.friction = context.createGain();
      this.friction.gain.value = 0;
      this.friction.connect(this.train);
      this.addNoiseLoop('bandpass', 1350, 0.84, this.friction);
      this.train.gain.setTargetAtTime(0.85, context.currentTime, 0.22);
      this.scheduleRattle();
    }
    if (!this.hidden && this.context.state === 'suspended') await this.context.resume();
  }

  // Angular speed in radians per second. Each movement produces a short scrape.
  move(speed: number): void {
    const context = this.context;
    if (!this.friction || !context || this.hidden || this.finished) return;
    const now = context.currentTime;
    const gain = this.friction.gain;
    gain.cancelScheduledValues(now);
    const level = Math.min(1, Math.abs(speed) / 3) * 0.23;
    gain.setTargetAtTime(level, now, 0.014);
    gain.setTargetAtTime(0, now + 0.055, 0.045);
  }

  shutdown(): void {
    if (this.finished) return;
    this.finished = true;
    window.clearTimeout(this.rattleTimer);
    const context = this.context;
    if (!context || !this.train || !this.output) return;
    const now = context.currentTime;
    this.train.gain.cancelScheduledValues(now);
    this.train.gain.setTargetAtTime(0, now, 0.012);
    this.noiseBurst(this.output, now, 0.044, 2650, 0.65);
    this.tone(this.output, now, 0.085, 780, 190, 0.26);
    this.tone(this.output, now + 0.012, 0.072, 164, 78, 0.27);
    this.tone(this.output, now + 0.095, 0.28, 3250, 560, 0.043);
    this.noiseBurst(this.output, now + 0.10, 0.17, 1850, 0.09);
    for (const source of this.loops) source.stop(now + .12);
  }

  keyClick(): void {
    const context = this.context;
    if (!context || context.state !== 'running' || this.hidden || !this.output) return;
    const now = context.currentTime;
    this.noiseBurst(this.output, now, .022, 2100 + Math.random() * 600, .17);
    this.tone(this.output, now, .032, 250 + Math.random() * 50, 92, .08);
  }

  endTyping(): void {
    this.cleanupTimer = window.setTimeout(() => this.dispose(), 90);
  }

  setVolume(value: number): void {
    if (!Number.isFinite(value)) return;
    this.volume = Math.max(0, Math.min(1, value));
    if (this.output && this.context) {
      this.output.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.025);
    }
  }

  pause(hidden: boolean): void {
    this.hidden = hidden;
    window.clearTimeout(this.rattleTimer);
    const context = this.context;
    if (!context || context.state === 'closed') return;
    if (hidden) {
      void context.suspend().catch(() => {});
    } else {
      void context.resume().catch(() => {});
      this.scheduleRattle();
    }
  }

  dispose(): void {
    this.finished = true;
    window.clearTimeout(this.rattleTimer);
    window.clearTimeout(this.cleanupTimer);
    for (const source of this.loops) {
      source.disconnect();
    }
    this.loops.length = 0;
    if (this.context && this.context.state !== 'closed') {
      void this.context.close().catch(() => {});
    }
    this.context = undefined;
    this.output = undefined;
    this.train = undefined;
    this.friction = undefined;
    this.wheelFilter = undefined;
    this.noise = undefined;
  }

  private startLoop(source: AudioScheduledSourceNode): void {
    this.loops.push(source);
    source.start();
  }

  private addNoiseLoop(type: BiquadFilterType, frequency: number, volume: number, destination = this.train!) {
    const context = this.context!;
    const source = context.createBufferSource();
    source.buffer = this.noise!;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    const level = context.createGain();
    level.gain.value = volume;
    source.connect(filter).connect(level).connect(destination);
    this.startLoop(source);
    return filter;
  }

  private scheduleRattle(): void {
    if (this.hidden || this.finished) return;
    this.rattleTimer = window.setTimeout(() => {
      const context = this.context;
      if (!context || !this.train || this.hidden || this.finished) return;
      if (context.state === 'running') {
        const now = context.currentTime;
        const level = 0.024 + Math.random() * 0.028;
        // Paired rails pass under successive sets of wheels.
        for (const offset of [0, 0.126]) {
          this.noiseBurst(this.train, now + offset, 0.065, 1240, level * 2);
          this.tone(this.train, now + offset, 0.084, 168, 110, level);
          this.tone(this.train, now + offset, 0.115, 916, 880, level * 0.22);
        }
      }
      this.scheduleRattle();
    }, 740 + Math.random() * 1100);
  }

  private tone(destination: AudioNode, time: number, duration: number, from: number, to: number, peak: number) {
    const source = this.context!.createOscillator();
    source.frequency.setValueAtTime(from, time);
    source.frequency.exponentialRampToValueAtTime(to, time + duration);
    this.playTransient(source, source, destination, time, duration, peak);
  }

  private noiseBurst(destination: AudioNode, time: number, duration: number, frequency: number, peak: number) {
    const context = this.context!;
    const source = context.createBufferSource();
    source.buffer = this.noise!;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 1.3;
    source.connect(filter);
    this.playTransient(source, filter, destination, time, duration, peak);
  }

  private playTransient(source: AudioScheduledSourceNode, signal: AudioNode, destination: AudioNode,
                        time: number, duration: number, peak: number) {
    const level = this.context!.createGain();
    level.gain.setValueAtTime(0.0001, time);
    level.gain.exponentialRampToValueAtTime(peak, time + 0.002);
    level.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    signal.connect(level).connect(destination);
    source.onended = () => {
      source.disconnect();
      signal.disconnect();
      level.disconnect();
    };
    source.start(time);
    source.stop(time + duration + 0.003);
  }
}
