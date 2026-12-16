/**
 * 高精度 Web Audio 前瞻节拍器（独立模块，带 UI 定时器清理）
 * 支持：自定义每拍重音/静音、Gap Click 静音稳拍训练、自动阶梯提速、小节计数与架子鼓律动
 */

import { tryPlaySoundFontNote } from './soundFontService';

export type MetronomeSound = 'electronic' | 'woodblock' | 'drumkit' | 'cowbell' | 'shaker' | 'voice';
export type MetronomeSubdivision = 'quarter' | 'eighth' | 'triplet' | 'sixteenth' | 'swing';
export type BeatAccentLevel = 'accent' | 'secondary' | 'normal' | 'mute';
export type MetronomeGroovePattern =
  | 'none'
  | 'train_beat'
  | 'bo_diddley'
  | 'clave_3_2'
  | 'bossa_nova'
  | 'custom';

/**
 * 将木鱼/鼓组/牛铃/沙锤节拍器映射为 GM/GS Channel 9 敲击音符；electronic 与 voice 返回 null 保持原合成器。
 */
export function resolveMetronomeGsMidi(
  sound: MetronomeSound,
  strength: BeatAccentLevel | 'sub',
): number | null {
  if (sound === 'woodblock') {
    return strength === 'accent' || strength === 'secondary' ? 76 : 77;
  }
  if (sound === 'drumkit') {
    if (strength === 'accent') return 36;
    if (strength === 'secondary') return 37;
    return 42;
  }
  if (sound === 'cowbell') {
    return 56;
  }
  if (sound === 'shaker') {
    return strength === 'accent' ? 69 : 70;
  }
  return null;
}
export type MetronomePolyrhythm = 'off' | '3:2' | '4:3';

export interface MetronomeTrainerConfig {
  enabled: boolean;
  targetBpm: number;
  stepBpm: number;
  everyBars: number;
  mode?: 'up' | 'pyramid';
}

export interface MetronomeBeatMeta {
  barCount: number;
  isGapMuted: boolean;
  isRandomMuted?: boolean;
  bpm: number;
  subStep?: number;
  subStepsPerBeat?: number;
  trainerReached?: boolean;
  beatPerfMs?: number;
}

export const GROOVE_MASKS: Record<
  Exclude<MetronomeGroovePattern, 'none' | 'custom'>,
  number[]
> = {
  train_beat: [1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 2, 0, 1, 0],
  bo_diddley: [2, 0, 0, 1, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0, 1, 0],
  clave_3_2: [2, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 2, 0, 0, 0],
  bossa_nova: [2, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
};

export const DEFAULT_CUSTOM_GROOVE_MASK: number[] = [
  2, 0, 1, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0,
];

export function getDefaultBeatPattern(beatsPerBar: number): BeatAccentLevel[] {
  return Array.from({ length: beatsPerBar }, (_, idx) => {
    if (idx === 0) return 'accent';
    if (beatsPerBar === 6 && idx === 3) return 'secondary';
    if (beatsPerBar === 9 && (idx === 3 || idx === 6)) return 'secondary';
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
  private pan = 0;
  private forceMute = false;
  private pannerNode: StereoPannerNode | null = null;
  private pannerCtx: AudioContext | null = null;
  private beatPattern: BeatAccentLevel[] = getDefaultBeatPattern(4);
  private gapPlayBars = 0;
  private gapMuteBars = 0;
  private randomDropRate = 0;
  private swingRatio = 0.667;
  private subVolumeRatio = 0.55;
  private groovePattern: MetronomeGroovePattern = 'none';
  private customGrooveMask: number[] = [...DEFAULT_CUSTOM_GROOVE_MASK];
  private polyrhythm: MetronomePolyrhythm = 'off';
  private trainer: MetronomeTrainerConfig = {
    enabled: false,
    targetBpm: 140,
    stepBpm: 5,
    everyBars: 4,
    mode: 'up',
  };
  private trainerStartBpm = 90;
  private trainerDirection: 1 | -1 = 1;
  private trainerReachedNotified = false;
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
      pan?: number;
      forceMute?: boolean;
      beatPattern?: BeatAccentLevel[];
      gapPlayBars?: number;
      gapMuteBars?: number;
      randomDropRate?: number;
      swingRatio?: number;
      subVolumeRatio?: number;
      groovePattern?: MetronomeGroovePattern;
      customGrooveMask?: number[];
      polyrhythm?: MetronomePolyrhythm;
      trainer?: Partial<MetronomeTrainerConfig>;
    }
  ): void {
    if (opts.bpm !== undefined) {
      this.bpm = Math.max(40, Math.min(220, opts.bpm));
      if (!this.trainer.enabled) {
        this.trainerStartBpm = this.bpm;
      }
    }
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
    if (opts.randomDropRate !== undefined) {
      this.randomDropRate = Math.max(0, Math.min(0.6, opts.randomDropRate));
    }
    if (opts.swingRatio !== undefined) {
      this.swingRatio = Math.max(0.5, Math.min(0.75, opts.swingRatio));
    }
    if (opts.subVolumeRatio !== undefined) {
      this.subVolumeRatio = Math.max(0, Math.min(1, opts.subVolumeRatio));
    }
    if (opts.groovePattern !== undefined && opts.groovePattern !== this.groovePattern) {
      this.groovePattern = opts.groovePattern;
      this.subStep = 0;
    }
    if (opts.customGrooveMask !== undefined && opts.customGrooveMask.length === 16) {
      this.customGrooveMask = [...opts.customGrooveMask];
    }
    if (opts.polyrhythm !== undefined) {
      this.polyrhythm = opts.polyrhythm;
    }
    if (opts.trainer !== undefined) {
      const wasEnabled = this.trainer.enabled;
      this.trainer = {
        ...this.trainer,
        ...opts.trainer,
      };
      if (this.trainer.enabled && !wasEnabled) {
        this.trainerStartBpm = this.bpm;
        this.trainerDirection = 1;
        this.trainerReachedNotified = false;
      }
    }
    if (opts.subdivision !== undefined) {
      this.subdivision = opts.subdivision;
      this.subStep = 0;
    }
    if (opts.sound !== undefined) this.sound = opts.sound;
    if (opts.volume !== undefined) this.volume = opts.volume;
    if (opts.pan !== undefined) {
      this.pan = Math.max(-1, Math.min(1, opts.pan));
      if (this.pannerNode && this.pannerCtx) {
        this.pannerNode.pan.setValueAtTime(this.pan, this.pannerCtx.currentTime);
      }
    }
    if (opts.forceMute !== undefined) {
      this.forceMute = opts.forceMute;
    }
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
    if (this.groovePattern !== 'none') {
      return [secPerBeat / 4, secPerBeat / 4, secPerBeat / 4, secPerBeat / 4];
    }
    switch (this.subdivision) {
      case 'eighth':
        return [secPerBeat / 2, secPerBeat / 2];
      case 'triplet':
        return [secPerBeat / 3, secPerBeat / 3, secPerBeat / 3];
      case 'sixteenth':
        return [secPerBeat / 4, secPerBeat / 4, secPerBeat / 4, secPerBeat / 4];
      case 'swing': {
        const ratio = Math.max(0.5, Math.min(0.75, this.swingRatio));
        return [secPerBeat * ratio, secPerBeat * (1 - ratio)];
      }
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

  private currentBeatRandomMuted = false;

  resyncBeatOne(getContext: () => AudioContext, offsetMs = 0): void {
    if (!this.enabled) return;
    const ctx = getContext();
    if (!ctx || ctx.state === 'closed') return;
    for (const tid of this.uiTimeoutIds) {
      window.clearTimeout(tid);
    }
    this.uiTimeoutIds.clear();
    this.currentBeat = 0;
    this.subStep = 0;
    this.currentBeatRandomMuted = false;
    this.nextNoteTime = ctx.currentTime + Math.max(0.01, 0.02 + offsetMs / 1000);
  }

  nudgeMs(getContext: () => AudioContext, deltaMs: number): void {
    if (!this.enabled) return;
    const ctx = getContext();
    if (!ctx || ctx.state === 'closed') return;
    this.nextNoteTime = Math.max(ctx.currentTime + 0.01, this.nextNoteTime + deltaMs / 1000);
  }

  playGoalChime(getContext: () => AudioContext): void {
    const ctx = getContext();
    if (!ctx || ctx.state === 'closed') return;
    this.playTargetChime(ctx, ctx.currentTime + 0.02);
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    if (typeof ctx.createStereoPanner !== 'function') {
      return ctx.destination;
    }
    if (!this.pannerNode || this.pannerCtx !== ctx) {
      this.pannerCtx = ctx;
      this.pannerNode = ctx.createStereoPanner();
      this.pannerNode.pan.setValueAtTime(this.pan, ctx.currentTime);
      this.pannerNode.connect(ctx.destination);
    }
    return this.pannerNode;
  }

  private schedulePolyClick(ctx: AudioContext, time: number): void {
    const amp = Math.max(0.06, this.volume * 0.48);
    const out = this.getOutputNode(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1560, time);
    osc.frequency.exponentialRampToValueAtTime(1180, time + 0.028);
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
    osc.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + 0.045);
  }

  private playTargetChime(ctx: AudioContext, time: number): void {
    const freqs = [880, 1318.5];
    freqs.forEach((freq, idx) => {
      const t = time + idx * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(Math.max(0.08, this.volume * 0.35), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  private start(ctx: AudioContext): void {
    this.stop();
    this.enabled = true;
    this.currentBeat = 0;
    this.subStep = 0;
    this.barCount = 0;
    this.currentBeatRandomMuted = false;
    this.trainerStartBpm = this.bpm;
    this.trainerDirection = 1;
    this.trainerReachedNotified = false;
    this.nextNoteTime = ctx.currentTime + 0.04;

    this.timerId = window.setInterval(() => {
      if (!this.enabled) return;
      const scheduleAhead = 0.1;
      while (this.nextNoteTime < ctx.currentTime + scheduleAhead) {
        const beatIndex = this.currentBeat;
        const subIndex = this.subStep;
        const barIdx = this.barCount;
        const gapMuted = this.isBarGapMuted(barIdx);
        if (subIndex === 0) {
          this.currentBeatRandomMuted =
            this.randomDropRate > 0 && !(barIdx === 0 && beatIndex === 0)
              ? Math.random() < this.randomDropRate
              : false;
        }
        const randomMuted = this.currentBeatRandomMuted;
        const strength = this.getBeatStrength(beatIndex, subIndex);

        if (!gapMuted && !randomMuted && !this.forceMute) {
          if (this.groovePattern !== 'none') {
            const mask =
              this.groovePattern === 'custom'
                ? this.customGrooveMask
                : GROOVE_MASKS[this.groovePattern];
            const step16 = (beatIndex * 4 + subIndex) % mask.length;
            const hit = mask[step16];
            if (hit > 0) {
              this.scheduleClick(ctx, this.nextNoteTime, hit === 2 ? 'accent' : 'normal', beatIndex);
            }
          } else if (strength !== 'mute') {
            this.scheduleClick(ctx, this.nextNoteTime, strength, beatIndex);
          }

          if (this.polyrhythm !== 'off' && beatIndex === 0 && subIndex === 0) {
            const polyCount = this.polyrhythm === '3:2' ? 3 : 4;
            const barDurSec = (this.beatsPerBar * 60) / this.bpm;
            for (let p = 0; p < polyCount; p++) {
              this.schedulePolyClick(ctx, this.nextNoteTime + (barDurSec * p) / polyCount);
            }
          }
        }

        const scheduledBpm = this.bpm;
        const secPerBeat = 60 / this.bpm;
        const stepDurations = this.getSubStepDurationsSec(secPerBeat);
        const subStepsPerBeat = stepDurations.length;

        let trainerReachedNow = false;
        if (
          subIndex === 0 &&
          beatIndex === 0 &&
          this.trainer.enabled &&
          this.trainer.mode !== 'pyramid' &&
          this.bpm >= this.trainer.targetBpm &&
          !this.trainerReachedNotified
        ) {
          this.trainerReachedNotified = true;
          trainerReachedNow = true;
          this.playTargetChime(ctx, this.nextNoteTime + 0.03);
        }

        if (subIndex === 0 || subStepsPerBeat > 1) {
          const delayMs = Math.max(0, (this.nextNoteTime - ctx.currentTime) * 1000);
          const expectedPerfMs = performance.now() + delayMs;
          const tid = window.setTimeout(() => {
            this.uiTimeoutIds.delete(tid);
            if (this.enabled) {
              this.onBeatCallback?.(beatIndex, {
                barCount: barIdx + 1,
                isGapMuted: gapMuted || this.forceMute,
                isRandomMuted: randomMuted,
                bpm: scheduledBpm,
                subStep: subIndex,
                subStepsPerBeat,
                trainerReached: trainerReachedNow,
                beatPerfMs: expectedPerfMs,
              });
            }
          }, delayMs);
          this.uiTimeoutIds.add(tid);
        }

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
              this.barCount % this.trainer.everyBars === 0
            ) {
              const step = Math.max(1, this.trainer.stepBpm);
              if (this.trainer.mode === 'pyramid') {
                if (this.trainerDirection === 1) {
                  if (this.bpm + step >= this.trainer.targetBpm) {
                    this.bpm = this.trainer.targetBpm;
                    this.trainerDirection = -1;
                    this.playTargetChime(ctx, this.nextNoteTime);
                  } else {
                    this.bpm = this.bpm + step;
                  }
                } else {
                  if (this.bpm - step <= this.trainerStartBpm) {
                    this.bpm = this.trainerStartBpm;
                    this.trainerDirection = 1;
                  } else {
                    this.bpm = this.bpm - step;
                  }
                }
              } else if (this.bpm < this.trainer.targetBpm) {
                this.bpm = Math.min(this.trainer.targetBpm, this.bpm + step);
              }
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
    if (!ctx || ctx.state === 'closed') {
      return () => {};
    }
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
      this.scheduleClick(ctx, beatTime, strength, i);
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
    strength: 'accent' | 'secondary' | 'normal' | 'sub',
    beatIndex = 0
  ): void {
    if (!ctx || ctx.state === 'closed') return;
    const subScale = strength === 'sub' ? Math.max(0.05, this.subVolumeRatio) : 1;
    const amp =
      this.volume *
      subScale *
      (strength === 'accent'
        ? 0.75
        : strength === 'secondary'
          ? 0.55
          : strength === 'normal'
            ? 0.42
            : 0.36);
    if (amp <= 0.001) return;

    const gsMidi = resolveMetronomeGsMidi(this.sound, strength);
    if (gsMidi !== null && typeof AudioContext !== 'undefined' && ctx instanceof AudioContext) {
      const baseVel =
        strength === 'accent' ? 127 : strength === 'secondary' ? 108 : strength === 'normal' ? 96 : 74;
      const volScale = Math.pow(Math.min(1.5, Math.max(0.1, this.volume * 1.4)), 0.7);
      const subVelScale = strength === 'sub' ? Math.max(0.45, this.subVolumeRatio) : 1;
      const vel = Math.round(Math.min(127, Math.max(24, baseVel * volScale * subVelScale)));
      if (
        tryPlaySoundFontNote(ctx, {
          channel: 9,
          midi: gsMidi,
          velocity: vel,
          startTimeSec: time,
          durationSec: 0.14,
          channelVolume: 1.0,
        })
      ) {
        return;
      }
    }

    if (this.sound === 'shaker') {
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(
        strength === 'accent' ? 5400 : strength === 'secondary' ? 4600 : strength === 'normal' ? 4100 : 3400,
        time
      );
      bp.Q.value = strength === 'accent' ? 2.2 : 1.6;
      const gain = ctx.createGain();
      const peak = amp * (strength === 'accent' ? 1.1 : 0.82);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, time + (strength === 'sub' ? 0.038 : 0.055));
      const out = this.getOutputNode(ctx);
      noise.connect(bp);
      bp.connect(gain);
      gain.connect(out);
      noise.start(time);
      noise.stop(time + 0.062);
      return;
    }

    if (this.sound === 'voice') {
      if (strength === 'sub') {
        // 细分拍用轻柔的 "and / tick" 辅音气声，避免口令糊在一起
        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(3200, time);
        bp.Q.value = 2.0;
        const g = ctx.createGain();
        g.gain.setValueAtTime(amp * 0.45, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
        const out = this.getOutputNode(ctx);
        noise.connect(bp);
        bp.connect(g);
        g.connect(out);
        noise.start(time);
        noise.stop(time + 0.035);
        return;
      }
      // 合成人声数拍共鸣（支持 1..12 拍音高与共振峰区分）
      const formants: Array<[number, number, number]> = [
        [620, 1250, 215], // 1
        [420, 1850, 192], // 2
        [480, 2150, 200], // 3
        [540, 1080, 184], // 4
        [580, 1450, 206], // 5
        [460, 1750, 196], // 6
      ];
      const [f1, f2, basePitch] = formants[beatIndex % formants.length];
      const cycleBoost = beatIndex >= 6 ? 1.06 : 1;
      const pitch = (strength === 'accent' ? basePitch * 1.12 : basePitch) * cycleBoost;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(pitch, time);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.88, time + 0.085);

      const bp1 = ctx.createBiquadFilter();
      bp1.type = 'bandpass';
      bp1.frequency.setValueAtTime(f1, time);
      bp1.Q.value = 5;

      const bp2 = ctx.createBiquadFilter();
      bp2.type = 'bandpass';
      bp2.frequency.setValueAtTime(f2, time);
      bp2.Q.value = 6;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(amp * 0.95, time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.095);

      const out = this.getOutputNode(ctx);
      osc.connect(bp1);
      osc.connect(bp2);
      bp1.connect(g);
      bp2.connect(g);
      g.connect(out);
      osc.start(time);
      osc.stop(time + 0.1);
      return;
    }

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
      const out = this.getOutputNode(ctx);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(time);
      osc.stop(time + 0.055);
      return;
    }

    if (this.sound === 'drumkit') {
      const out = this.getOutputNode(ctx);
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
        gain.connect(out);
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
        bodyGain.connect(out);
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
        nGain.connect(out);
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
        gain.connect(out);
        noise.start(time);
        noise.stop(time + 0.048);
      }
      return;
    }

    if (this.sound === 'cowbell') {
      const out = this.getOutputNode(ctx);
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
      gain.connect(out);
      o1.start(time);
      o2.start(time);
      o1.stop(time + 0.075);
      o2.stop(time + 0.075);
      return;
    }

    const out = this.getOutputNode(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const freq =
      strength === 'accent' ? 1200 : strength === 'secondary' ? 960 : strength === 'normal' ? 820 : 620;
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
    osc.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + 0.045);
  }
}
