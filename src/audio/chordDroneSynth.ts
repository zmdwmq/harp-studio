/**
 * 纯 Web Audio 柔和和弦伴奏 / 低音持续音（Drone Pad）合成器
 * 用于半音阶 12 调音阶与 ii-V-I 练习时提供柔和的和声语境，不干扰麦克风音高检测。
 */
export class ChordDroneSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeOscs: OscillatorNode[] = [];
  private currentKey = '';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  playChord(midis: number[], volume = 0.055): void {
    const signature = midis.join(',');
    if (signature === this.currentKey && this.activeOscs.length > 0) return;

    this.stop();
    const ctx = this.ensureContext();
    if (!ctx || midis.length === 0) return;

    this.currentKey = signature;
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(volume, now + 0.18);

    filter.connect(master);
    master.connect(ctx.destination);
    this.masterGain = master;

    const perVoiceGain = 1 / Math.max(1, midis.length);
    this.activeOscs = midis.map((midi, idx) => {
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const vg = ctx.createGain();
      vg.gain.setValueAtTime(idx === 0 ? perVoiceGain * 1.2 : perVoiceGain * 0.85, now);

      osc.connect(vg);
      vg.connect(filter);
      osc.start(now);
      return osc;
    });
  }

  stop(): void {
    this.currentKey = '';
    const ctx = this.ctx;
    const master = this.masterGain;
    const oscs = this.activeOscs;
    this.activeOscs = [];
    this.masterGain = null;

    if (!ctx || oscs.length === 0) return;
    try {
      const now = ctx.currentTime;
      if (master) {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0.0001, now + 0.12);
      }
      for (const osc of oscs) {
        osc.stop(now + 0.14);
      }
    } catch {
      // ignore already stopped
    }
  }
}
