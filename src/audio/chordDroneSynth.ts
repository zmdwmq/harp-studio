/**
 * 纯 Web Audio 柔和和弦伴奏 / Walking Bass + 爵士 Comping 合成器
 * 用于半音阶 12 调音阶、ii-V-I 与 Blues 练习时提供柔和的和声与律动语境，不干扰麦克风音高检测。
 */
export class ChordDroneSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeOscs: OscillatorNode[] = [];
  private currentKey = '';
  private jazzTimer: number | null = null;
  private jazzMidis: number[] = [];
  private jazzBeat = 0;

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

  /**
   * 播放一次 Walking Bass 拨弦 + 可选 Comping 钢琴短奏（在 2/4 拍或反拍轻点）
   */
  private triggerJazzPulse(volume: number, swing: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || this.jazzMidis.length === 0) return;
    const now = ctx.currentTime;

    const root = this.jazzMidis[0];
    const third = this.jazzMidis[1] ?? root + 4;
    const fifth = this.jazzMidis[2] ?? root + 7;
    const seventh = this.jazzMidis[3] ?? root + 10;

    // 4 拍 Walking Bass 轮廓：1 -> 3 -> 5 -> 导音(7或半音逼近)
    const bassLine = [root - 12, third - 12, fifth - 12, seventh - 12];
    const bassMidi = bassLine[this.jazzBeat % bassLine.length];
    const bassFreq = 440 * Math.pow(2, (bassMidi - 69) / 12);

    const bassOsc = ctx.createOscillator();
    const bassFilter = ctx.createBiquadFilter();
    const bassGain = ctx.createGain();
    bassOsc.type = 'triangle';
    bassOsc.frequency.setValueAtTime(bassFreq, now);
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(340, now);

    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime(volume * 1.5, now + 0.018);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    bassOsc.connect(bassFilter);
    bassFilter.connect(bassGain);
    bassGain.connect(ctx.destination);
    bassOsc.start(now);
    bassOsc.stop(now + 0.38);

    // 2、4 拍加入柔和 EP Comping 和弦点缀
    const beatInBar = this.jazzBeat % 4;
    if (beatInBar === 1 || beatInBar === 3) {
      const compDelay = swing ? 0.045 : 0;
      const compStart = now + compDelay;
      const compFilter = ctx.createBiquadFilter();
      compFilter.type = 'lowpass';
      compFilter.frequency.setValueAtTime(920, compStart);

      const compGain = ctx.createGain();
      compGain.gain.setValueAtTime(0.0001, compStart);
      compGain.gain.linearRampToValueAtTime(volume * 0.72, compStart + 0.015);
      compGain.gain.exponentialRampToValueAtTime(0.0001, compStart + 0.24);
      compFilter.connect(compGain);
      compGain.connect(ctx.destination);

      this.jazzMidis.slice(1).forEach((m) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440 * Math.pow(2, (m + 12 - 69) / 12), compStart);
        osc.connect(compFilter);
        osc.start(compStart);
        osc.stop(compStart + 0.26);
      });
    }

    this.jazzBeat++;
  }

  startJazzBacking(midis: number[], bpm: number, swing: boolean, volume = 0.055): void {
    this.stop();
    this.jazzMidis = midis;
    this.jazzBeat = 0;
    const intervalMs = Math.max(250, Math.round(60000 / Math.max(40, Math.min(220, bpm))));
    this.triggerJazzPulse(volume, swing);
    this.jazzTimer = window.setInterval(() => {
      this.triggerJazzPulse(volume, swing);
    }, intervalMs);
  }

  updateJazzChord(midis: number[]): void {
    this.jazzMidis = midis;
  }

  stop(): void {
    if (this.jazzTimer !== null) {
      window.clearInterval(this.jazzTimer);
      this.jazzTimer = null;
    }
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
