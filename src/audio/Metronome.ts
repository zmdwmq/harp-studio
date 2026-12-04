/**
 * 高精度 Web Audio 前瞻节拍器（独立模块，带 UI 定时器清理）
 * 支持：自定义每拍重音/静音、Gap Click 静音稳拍训练、自动阶梯提速、小节计数与架子鼓律动
 */

export type MetronomeSound = 'electronic' | 'woodblock' | 'drumkit' | 'cowbell';
export type MetronomeSubdivision = 'quarter' | 'eighth' | 'triplet' | 'sixteenth' | 'swing';
export type BeatAccentLevel = 'accent' | 'secondary' | 'normal' | 'mute';

export interface MetronomeTrainerConfig {
  enabled: boolean;
  targetBpm: number;
  stepBpm: number;
  everyBars: number;
}

export interface MetronomeBeatMeta {
  barCount: number;
  isGapMuted: boolean;
  bpm: number;
}

export function getDefaultBeatPattern(beatsPerBar: number): BeatAccentLevel[] {
  return Array.from({ length: beatsPerBar }, (_, idx) => {
    if (idx === 0) return 'accent';
    if (beatsPerBar === 6 && idx === 3) return 'secondary';
    if (beatsPerBar === 12 && (idx === 3 || idx === 6 || idx === 9)) return 'secondary';
    return 'normal';
  });
}

export class Metronome {
  private timerId: number | null = null;
  private uiTimeoutIds: Set<number> = new Set();
  private enabled = false;
  private bpm = 90;
  private beatsPerBar = 4;
  private subdivision: MetronomeSubdivision = 'quarter';
  private sound: MetronomeSound = 'woodblock';
  private volume = 0.5;
  private beatPattern: BeatAccentLevel[] = getDefaultBeatPattern(4);
  private gapPlayBars = 0;
  private gapMuteBars = 0;
  private trainer: MetronomeTrainerConfig = {
    enabled: false,
    targetBpm: 140,
    stepBpm: 5,
    everyBars: 4,
  };
  private nextNoteTime = 0;
  private currentBeat = 0;
  private subStep = 0;
  private barCount = 0;
  private noiseBuffer: AudioBuffer | null = null;
  private onBeatCallback: ((beat: number, meta?: MetronomeBeatMeta) => void) | null = null;

  setOnBeatCallback(cb: ((beat: number, meta?: MetronomeBeatMeta) => void) | null): void {
    this.onBeatCallback = cb;
  }

  configure(
    getContext: () => AudioContext,
    opts: {
      enabled?: boolean;
      bpm?: number;
      beatsPerBar?: number;
      subdivision?: MetronomeSubdivision;
      sound?: MetronomeSound;
      volume?: number;
      beatPattern?: BeatAccentLevel[];
      gapPlayBars?: number;
      gapMuteBars?: number;
      trainer?: Partial<MetronomeTrainerConfig>;
    }
  ): void {
    if (opts.bpm !== undefined) this.bpm = Math.max(40, Math.min(220, opts.bpm));
    if (opts.beatsPerBar !== undefined && opts.beatsPerBar !== this.beatsPerBar) {
      this.beatsPerBar = opts.beatsPerBar;
      this.currentBeat = 0;
      this.subStep = 0;
      if (!opts.beatPattern) {
        this.beatPattern = getDefaultBeatPattern(opts.beatsPerBar);
      }
    }
    if (opts.beatPattern !== undefined) {
      this.beatPattern = opts.beatPattern.slice(0, this.beatsPerBar);
      while (this.beatPattern.length < this.beatsPerBar) {
        this.beatPattern.push('normal');
      }
    }
    if (opts.gapPlayBars !== undefined) this.gapPlayBars = Math.max(0, opts.gapPlayBars);
    if (opts.gapMuteBars !== undefined) this.gapMuteBars = Math.max(0, opts.gapMuteBars);
    if (opts.trainer !== undefined) {
      this.trainer = {
        ...this.trainer,
        ...opts.trainer,
      };
    }
    if (opts.subdivision !== undefined) {
      this.subdivision = opts.subdivision;
      this.subStep = 0;
    }
    if (opts.sound !== undefined) this.sound = opts.sound;
    if (opts.volume !== undefined) this.volume = opts.volume;
    if (opts.enabled !== undefined && opts.enabled !== this.enabled) {
      this.enabled = opts.enabled;
      if (this.enabled) {
        this.start(getContext());
      } else {
        this.stop();
      }
    }
  }

  private getSubStepDurationsSec(secPerBeat: number): number[] {
    switch (this.subdivision) {
      case 'eighth':
        return [secPerBeat / 2, secPerBeat / 2];
      case 'triplet':
        return [secPerBeat / 3, secPerBeat / 3, secPerBeat / 3];
      case 'sixteenth':
        return [secPerBeat / 4, secPerBeat / 4, secPerBeat / 4, secPerBeat / 4];
      case 'swing':
        return [(secPerBeat * 2) / 3, secPerBeat / 3];
      default:
        return [secPerBeat];
    }
  }

  private getBeatStrength(
    beatIdx: number,
    subIdx: number
  ): 'accent' | 'secondary' | 'normal' | 'sub' | 'mute' {
    const level = this.beatPattern[beatIdx] ?? (beatIdx === 0 ? 'accent' : 'normal');
    if (level === 'mute') return 'mute';
    if (subIdx > 0) return 'sub';
    return level;
  }

  private isBarGapMuted(barIdx: number): boolean {
    if (this.gapMuteBars <= 0 || this.gapPlayBars <= 0) return false;
    const cycle = this.gapPlayBars + this.gapMuteBars;
    return barIdx % cycle >= this.gapPlayBars;
  }

  private start(ctx: AudioContext): void {
    this.stop();
    this.enabled = true;
    this.currentBeat = 0;
    this.subStep = 0;
    this.barCount = 0;
    this.nextNoteTime = ctx.currentTime + 0.04;

    this.timerId = window.setInterval(() => {
      if (!this.enabled) return;
      const scheduleAhead = 0.1;
      while (this.nextNoteTime < ctx.currentTime + scheduleAhead) {
        const beatIndex = this.currentBeat;
        const subIndex = this.subStep;
        const barIdx = this.barCount;
        const gapMuted = this.isBarGapMuted(barIdx);
        const strength = this.getBeatStrength(beatIndex, subIndex);

        if (!gapMuted && strength !== 'mute') {
          this.scheduleClick(ctx, this.nextNoteTime, strength);
        }

        const scheduledBpm = this.bpm;
        if (subIndex === 0) {
          const delayMs = Math.max(0, (this.nextNoteTime - ctx.currentTime) * 1000);
          const tid = window.setTimeout(() => {
            this.uiTimeoutIds.delete(tid);
            if (this.enabled) {
              this.onBeatCallback?.(beatIndex, {
                barCount: barIdx + 1,
                isGapMuted: gapMuted,
                bpm: scheduledBpm,
              });
            }
          }, delayMs);
          this.uiTimeoutIds.add(tid);
        }

        const secPerBeat = 60 / this.bpm;
        const stepDurations = this.getSubStepDurationsSec(secPerBeat);
        this.nextNoteTime += stepDurations[subIndex] ?? secPerBeat;

        this.subStep++;
        if (this.subStep >= stepDurations.length) {
          this.subStep = 0;
          this.currentBeat = (this.currentBeat + 1) % this.beatsPerBar;
          if (this.currentBeat === 0) {
            this.barCount += 1;
            if (
              this.trainer.enabled &&
              this.trainer.everyBars > 0 &&
              this.barCount % this.trainer.everyBars === 0 &&
              this.bpm < this.trainer.targetBpm
            ) {
              this.bpm = Math.min(this.trainer.targetBpm, this.bpm + Math.max(1, this.trainer.stepBpm));
            }
          }
        }
      }
    }, 25);
  }

  stop(): void {
    this.enabled = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const tid of this.uiTimeoutIds) {
      window.clearTimeout(tid);
    }
    this.uiTimeoutIds.clear();
    this.onBeatCallback?.(-1, { barCount: 0, isGapMuted: false, bpm: this.bpm });
  }

  /** 播放一小节预备拍（Count-in），完成后触发 onComplete，返回取消函数 */
  scheduleCountIn(
    getContext: () => AudioContext,
    opts: {
      bpm?: number;
      beatsPerBar?: number;
      sound?: MetronomeSound;
      volume?: number;
    },
    onBeat: (beatIndex: number, totalBeats: number) => void,
    onComplete: () => void
  ): () => void {
    const ctx = getContext();
    const bpm = Math.max(40, Math.min(220, opts.bpm ?? this.bpm));
    const beats = Math.max(1, opts.beatsPerBar ?? this.beatsPerBar);
    if (opts.sound !== undefined) this.sound = opts.sound;
    if (opts.volume !== undefined) this.volume = opts.volume;

    const secPerBeat = 60 / bpm;
    const t0 = ctx.currentTime + 0.04;
    const timeouts: number[] = [];
    let cancelled = false;

    for (let i = 0; i < beats; i++) {
      const beatTime = t0 + i * secPerBeat;
      const strength = i === 0 ? 'accent' : 'normal';
      this.scheduleClick(ctx, beatTime, strength);
      const delayMs = Math.max(0, (beatTime - ctx.currentTime) * 1000);
      timeouts.push(
        window.setTimeout(() => {
          if (!cancelled) onBeat(i, beats);
        }, delayMs)
      );
    }

    const totalDelayMs = Math.max(0, (t0 + beats * secPerBeat - ctx.currentTime) * 1000);
    timeouts.push(
      window.setTimeout(() => {
        if (!cancelled) onComplete();
      }, totalDelayMs)
    );

    return () => {
      cancelled = true;
      for (const tid of timeouts) window.clearTimeout(tid);
    };
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== ctx.sampleRate) {
      const len = Math.floor(ctx.sampleRate * 0.12);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer;
  }

  private scheduleClick(
    ctx: AudioContext,
    time: number,
    strength: 'accent' | 'secondary' | 'normal' | 'sub'
  ): void {
    const amp =
      this.volume *
      (strength === 'accent'
        ? 0.75
        : strength === 'secondary'
          ? 0.55
          : strength === 'normal'
            ? 0.42
            : 0.2);
    if (amp <= 0.001) return;

    if (this.sound === 'woodblock') {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const freq =
        strength === 'accent' ? 980 : strength === 'secondary' ? 840 : strength === 'normal' ? 720 : 580;
      osc.frequency.setValueAtTime(freq, time);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.75, time + 0.03);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 1.2, time);
      filter.Q.value = 3.5;
      gain.gain.setValueAtTime(amp * 1.1, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.055);
      return;
    }

    if (this.sound === 'drumkit') {
      if (strength === 'accent') {
        // 底鼓 Kick
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(155, time);
        osc.frequency.exponentialRampToValueAtTime(48, time + 0.07);
        gain.gain.setValueAtTime(amp * 1.2, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.085);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(time);
        osc.stop(time + 0.09);
      } else if (strength === 'secondary') {
        // 军鼓 Snare（鼓体 + 响弦白噪）
        const osc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(210, time);
        osc.frequency.exponentialRampToValueAtTime(110, time + 0.045);
        bodyGain.gain.setValueAtTime(amp * 0.65, time);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
        osc.connect(bodyGain);
        bodyGain.connect(ctx.destination);
        osc.start(time);
        osc.stop(time + 0.065);

        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2400, time);
        bp.Q.value = 0.8;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(amp * 0.8, time);
        nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
        noise.connect(bp);
        bp.connect(nGain);
        nGain.connect(ctx.destination);
        noise.start(time);
        noise.stop(time + 0.095);
      } else {
        // 闭合踩镲 Closed Hi-Hat
        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(6800, time);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(amp * 0.72, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.042);
        noise.connect(hp);
        hp.connect(gain);
        gain.connect(ctx.destination);
        noise.start(time);
        noise.stop(time + 0.048);
      }
      return;
    }

    if (this.sound === 'cowbell') {
      const f1 = strength === 'accent' ? 587 : strength === 'sub' ? 480 : 540;
      const f2 = f1 * 1.48;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f2, time);
      bp.Q.value = 2.5;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(amp * 0.65, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'square';
      o2.type = 'square';
      o1.frequency.setValueAtTime(f1, time);
      o2.frequency.setValueAtTime(f2, time);
      o1.connect(bp);
      o2.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      o1.start(time);
      o2.start(time);
      o1.stop(time + 0.075);
      o2.stop(time + 0.075);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const freq =
      strength === 'accent' ? 1200 : strength === 'secondary' ? 960 : strength === 'normal' ? 820 : 620;
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.045);
  }
}
