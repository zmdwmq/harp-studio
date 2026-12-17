/**
 * M13 批 1：即兴伴奏引擎（Jam Band）
 * 纯 Web Audio 合成鼓 / 贝斯 / 和弦，look-ahead 精确调度，无需任何音频素材。
 * 合成函数均接收 BaseAudioContext + 目标节点，后续可直接复用到 OfflineAudioContext 渲染成音轨。
 */
import { normalizeAudioChannelsToLufs } from '../core/loudnessNormalizer';
import {
  OfflineMidiEvent,
  getEffectiveSoundEngineMode,
  renderOfflineSoundFontEvents,
  stopSoundFontAll,
  tryPlaySoundFontNote,
} from './soundFontService';
import {
  BassEvent,
  BassTone,
  CompEvent,
  JamBar,
  JamChord,
  JamGmPrograms,
  JamProgressionId,
  JamStyle,
  JamStyleId,
  buildProgression,
  chordAtStep,
  chordVoicingMidis,
  getJamStyle,
  parseHitPattern,
  resolveArpeggioMidi,
  resolveBassMidi,
  resolveStyleMixProfile,
  stepDurationSec,
  stepsPerBarOf,
  voiceLeadChordMidis,
} from '../core/jamStyles';

export interface JamPartVolumes {
  drums: number;
  bass: number;
  comp: number;
}

export interface JamConfig {
  styleId: JamStyleId;
  keyPc: number;
  bpm: number;
  progressionId: JamProgressionId;
  customText?: string;
  volumes: JamPartVolumes;
  master: number;
  /** 0 = 无限循环 */
  loops: number;
  /** 单曲级 GM 乐器/打击乐键位覆盖 */
  gmOverride?: Partial<JamGmPrograms>;
}

export interface JamPosition {
  barIndex: number;
  totalBars: number;
  beatInBar: number;
  beatsPerBar: number;
  loop: number;
  chord: JamChord | null;
  nextChord: JamChord | null;
}

export interface JamLoopRange {
  startBar: number;
  endBar: number;
}

export function clampJamLoopRange(
  range: JamLoopRange | null,
  totalBars: number,
): JamLoopRange | null {
  if (!range || totalBars <= 0) return null;
  const maxBar = totalBars - 1;
  const startBar = Math.max(0, Math.min(maxBar, Math.floor(range.startBar)));
  const endBar = Math.max(startBar, Math.min(maxBar, Math.floor(range.endBar)));
  return { startBar, endBar };
}

export function nextJamBarIndex(
  currentBar: number,
  totalBars: number,
  loopRange: JamLoopRange | null,
): { nextBar: number; wrapped: boolean } {
  const clamped = clampJamLoopRange(loopRange, totalBars);
  if (clamped) {
    const next = currentBar + 1;
    if (next > clamped.endBar || next < clamped.startBar) {
      return { nextBar: clamped.startBar, wrapped: true };
    }
    return { nextBar: next, wrapped: false };
  }
  const next = currentBar + 1;
  if (next >= totalBars) {
    return { nextBar: 0, wrapped: true };
  }
  return { nextBar: next, wrapped: false };
}

const midiToHz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function getNoise(ctx: BaseAudioContext): AudioBuffer {
  const cached = noiseCache.get(ctx);
  if (cached) return cached;
  const len = Math.floor(ctx.sampleRate * 1.0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseCache.set(ctx, buf);
  return buf;
}

export function synthKick(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(130, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.9 * vel, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  osc.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + 0.34);
}

export function synthSnare(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1800, t);
  bp.Q.setValueAtTime(0.8, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.5 * vel, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(t, Math.random() * 0.5);
  src.stop(t + 0.2);

  const body = ctx.createOscillator();
  const bg = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(190, t);
  bg.gain.setValueAtTime(0.0001, t);
  bg.gain.linearRampToValueAtTime(0.28 * vel, t + 0.003);
  bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  body.connect(bg);
  bg.connect(dest);
  body.start(t);
  body.stop(t + 0.1);
}

export function synthHat(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  vel: number,
  decay = 0.05
): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(7000, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.22 * vel, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  src.connect(hp);
  hp.connect(g);
  g.connect(dest);
  src.start(t, Math.random() * 0.5);
  src.stop(t + decay + 0.02);
}

export function synthRide(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  synthHat(ctx, dest, t, vel * 0.8, 0.32);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(3150, t);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(2500, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.025 * vel, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  osc.connect(hp);
  hp.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + 0.42);
}

export function synthRimshot(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.exponentialRampToValueAtTime(340, t + 0.025);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.32 * vel, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  osc.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + 0.06);
}

export function synthWoodblock(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(920, t);
  osc.frequency.exponentialRampToValueAtTime(740, t + 0.03);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.24 * vel, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
  osc.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + 0.08);
}

export function synthShaker(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(5400, t);
  bp.Q.setValueAtTime(1.8, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.14 * vel, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(t, Math.random() * 0.5);
  src.stop(t + 0.07);
}

export function synthBass(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  midi: number,
  dur: number,
  vel = 1,
  gmProgram = 33,
): void {
  const isPizz = gmProgram === 45;
  const isAcoustic = gmProgram === 32 || gmProgram === 42 || gmProgram === 43 || isPizz;
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = isAcoustic ? 'triangle' : 'sawtooth';
  sub.type = 'sine';
  const f = midiToHz(midi);
  osc.frequency.setValueAtTime(f, t);
  sub.frequency.setValueAtTime(f, t);
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(isAcoustic ? 560 : 920, t);
  lp.frequency.exponentialRampToValueAtTime(isAcoustic ? 180 : 260, t + Math.min(0.25, dur));
  lp.Q.setValueAtTime(isAcoustic ? 1.2 : 2, t);
  const effectiveDur = isPizz ? Math.min(dur, 0.28) : dur;
  const end = t + Math.max(0.08, effectiveDur * 0.92);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime((isAcoustic ? 0.44 : 0.4) * vel, t + (gmProgram === 42 ? 0.028 : 0.01));
  g.gain.setTargetAtTime(0.24 * vel, t + 0.03, isPizz ? 0.06 : 0.14);
  g.gain.setValueAtTime(0.24 * vel, Math.max(t + 0.04, end - 0.04));
  g.gain.linearRampToValueAtTime(0.0001, end);
  osc.connect(lp);
  sub.connect(lp);
  lp.connect(g);
  g.connect(dest);
  osc.start(t);
  sub.start(t);
  osc.stop(end + 0.02);
  sub.stop(end + 0.02);
}

export function synthComp(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  midis: number[],
  dur: number,
  tone: JamStyle['compTone'],
  vel = 1,
  gmProgram?: number,
): void {
  if (midis.length === 0) return;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  const g = ctx.createGain();
  const per = 1 / Math.max(2, midis.length);
  const end = t + Math.max(0.06, dur);
  const isHarpsichordOrGuzheng = gmProgram === 6 || gmProgram === 107;
  const isStrings = tone === 'strings' || gmProgram === 48 || gmProgram === 49;

  g.gain.setValueAtTime(0.0001, t);
  if (isStrings) {
    lp.frequency.setValueAtTime(1650, t);
    g.gain.linearRampToValueAtTime(0.24 * vel, t + 0.09);
    g.gain.setValueAtTime(0.24 * vel, Math.max(t + 0.11, end - 0.08));
    g.gain.linearRampToValueAtTime(0.0001, end + 0.08);
  } else if (tone === 'organ') {
    lp.frequency.setValueAtTime(1400, t);
    g.gain.linearRampToValueAtTime(0.32 * vel, t + 0.06);
    g.gain.setValueAtTime(0.32 * vel, Math.max(t + 0.07, end - 0.08));
    g.gain.linearRampToValueAtTime(0.0001, end);
  } else if (tone === 'piano' || tone === 'epiano') {
    const startCut = tone === 'piano' ? 3600 : 2200;
    const endCut = tone === 'piano' ? 950 : 750;
    lp.frequency.setValueAtTime(startCut, t);
    lp.frequency.exponentialRampToValueAtTime(endCut, t + Math.min(0.45, Math.max(0.16, dur)));
    g.gain.linearRampToValueAtTime(0.44 * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.14 * vel, t + Math.min(tone === 'piano' ? 0.55 : 0.4, dur));
    g.gain.linearRampToValueAtTime(0.0001, end + 0.08);
  } else if (tone === 'harp_pluck' || isHarpsichordOrGuzheng) {
    const startCut = isHarpsichordOrGuzheng ? 4400 : 2800;
    const endCut = isHarpsichordOrGuzheng ? 1100 : 620;
    const decaySec = gmProgram === 6 ? 0.3 : gmProgram === 107 ? 0.48 : 0.38;
    lp.frequency.setValueAtTime(startCut, t);
    lp.frequency.exponentialRampToValueAtTime(endCut, t + Math.min(0.28, decaySec));
    g.gain.linearRampToValueAtTime(0.45 * vel, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(decaySec + 0.14, Math.max(0.22, dur + 0.1)));
  } else {
    lp.frequency.setValueAtTime(2600, t);
    g.gain.linearRampToValueAtTime(0.42 * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.22, dur + 0.05));
  }
  lp.connect(g);
  g.connect(dest);
  const stopAt = end + 0.12;
  for (const m of midis) {
    const f = midiToHz(m);
    const layers: Array<{ type: OscillatorType; ratio: number; detune: number; gain: number }> =
      isStrings
        ? [
            { type: 'sawtooth', ratio: 1, detune: -7, gain: per * 0.45 },
            { type: 'sawtooth', ratio: 1, detune: 7, gain: per * 0.45 },
            { type: 'triangle', ratio: 1, detune: 0, gain: per * 0.55 },
          ]
        : isHarpsichordOrGuzheng
          ? [
              { type: 'sawtooth', ratio: 1, detune: 0, gain: per * 0.72 },
              { type: 'triangle', ratio: 2, detune: 2, gain: per * 0.36 },
            ]
          : tone === 'piano'
            ? [
                { type: 'triangle', ratio: 1, detune: 0, gain: per * 0.85 },
                { type: 'sawtooth', ratio: 1, detune: 1.5, gain: per * 0.22 },
                { type: 'sine', ratio: 2, detune: 0, gain: per * 0.28 },
              ]
            : tone === 'harp_pluck'
              ? [
                  { type: 'triangle', ratio: 1, detune: 0, gain: per * 0.82 },
                  { type: 'sawtooth', ratio: 1, detune: -2, gain: per * 0.28 },
                ]
              : tone === 'organ'
                ? [
                    { type: 'sine', ratio: 1, detune: 0, gain: per },
                    { type: 'triangle', ratio: 2, detune: 4, gain: per * 0.35 },
                  ]
                : [
                    { type: 'triangle', ratio: 1, detune: 0, gain: per },
                    { type: 'sine', ratio: 2, detune: 0, gain: per * 0.35 },
                  ];

    for (const layer of layers) {
      const osc = ctx.createOscillator();
      const vg = ctx.createGain();
      osc.type = layer.type;
      osc.frequency.setValueAtTime(f * layer.ratio, t);
      if (layer.detune !== 0) osc.detune.setValueAtTime(layer.detune, t);
      vg.gain.setValueAtTime(layer.gain, t);
      osc.connect(vg);
      vg.connect(lp);
      osc.start(t);
      osc.stop(stopAt);
    }
  }
}

/** 预解析后的风格触发表，避免调度循环内重复解析字符串 */
interface CompiledStyle {
  style: JamStyle;
  stepsPerBar: number;
  kick: Map<number, number>;
  snare: Map<number, number>;
  hat: Map<number, number>;
  ride: Map<number, number>;
}

interface JamPartGains {
  drums: GainNode;
  bass: GainNode;
  comp: GainNode;
}

function resolveJamPrograms(
  style: JamStyle,
  gmOverride?: Partial<JamGmPrograms>,
): {
  bassProgram: number;
  compProgram: number;
  padProgram: number;
  kickMidi: number;
  snareMidi: number;
  hatMidi: number;
  rideMidi: number;
} {
  const acousticBass =
    style.id.includes('jazz') || style.id.includes('bossa') || style.id.includes('folk');
  const defaultBass = acousticBass ? 32 : 33;
  const defaultComp =
    style.compTone === 'organ'
      ? 16
      : style.compTone === 'epiano'
        ? 4
        : style.compTone === 'piano'
          ? 0
          : 27;
  return {
    bassProgram: gmOverride?.bass ?? style.gm?.bass ?? defaultBass,
    compProgram: gmOverride?.comp ?? style.gm?.comp ?? defaultComp,
    padProgram: gmOverride?.pad ?? style.gm?.pad ?? 48,
    kickMidi: gmOverride?.kickMidi ?? style.gm?.kickMidi ?? 36,
    snareMidi: gmOverride?.snareMidi ?? style.gm?.snareMidi ?? 38,
    hatMidi: gmOverride?.hatMidi ?? style.gm?.hatMidi ?? 42,
    rideMidi: gmOverride?.rideMidi ?? style.gm?.rideMidi ?? 51,
  };
}

interface VoiceLeadState {
  compMidis: number[] | null;
  padMidis: number[] | null;
}

function humanizeOffsetSec(barIndex: number, step: number, maxMs: number): number {
  if (maxMs <= 0 || step === 0) return 0; // 第1拍对齐准点，后续拍点给极微呼吸感
  const seed = Math.sin((barIndex + 1) * 19.37 + step * 7.91);
  return Math.max(0, (seed * 0.5 + 0.5) * (maxMs / 1000));
}

function humanizeVelocityFactor(barIndex: number, step: number): number {
  if (step === 0) return 1;
  const seed = Math.sin((barIndex + 1) * 13.17 + step * 5.43);
  return 0.94 + (seed * 0.5 + 0.5) * 0.1;
}

export function resolvePhraseDrumFill(
  barIndex: number,
  step: number,
  stepsPerBar: number,
  hasDrums: boolean,
  baseKick: number | undefined,
  baseSnare: number | undefined,
  baseHat: number | undefined,
): { kick: number | undefined; snare: number | undefined; hat: number | undefined } {
  if (!hasDrums || stepsPerBar < 4) {
    return { kick: baseKick, snare: baseSnare, hat: baseHat };
  }
  const isPhraseEndBar = (barIndex + 1) % 4 === 0;
  if (!isPhraseEndBar) {
    return { kick: baseKick, snare: baseSnare, hat: baseHat };
  }
  const isSectionEndBar = (barIndex + 1) % 8 === 0;
  let kick = baseKick;
  let snare = baseSnare;
  let hat = baseHat;

  if (isSectionEndBar && stepsPerBar >= 6 && step === stepsPerBar - 3) {
    snare = Math.max(snare ?? 0, 0.28);
  }
  if (step === stepsPerBar - 2) {
    snare = Math.max(snare ?? 0, 0.36);
  }
  if (step === stepsPerBar - 1) {
    snare = Math.max(snare ?? 0, 0.58);
    if (isSectionEndBar) {
      kick = Math.max(kick ?? 0, 0.48);
      hat = Math.max(hat ?? 0, 0.55);
    }
  }
  return { kick, snare, hat };
}

function beatAccentFactor(step: number, stepsPerBeat: number, beatsPerBar: number): number {
  if (step === 0) return 1.06;
  if (beatsPerBar === 4 && step === 2 * stepsPerBeat) return 0.96;
  if (step % stepsPerBeat === 0) return 0.9;
  return 0.84;
}

function computeCompNotes(
  chord: JamChord,
  ev: CompEvent,
  voiceLead?: VoiceLeadState,
): Array<{ midi: number; delaySec: number }> {
  const mode = ev.mode ?? 'block';
  if (mode === 'arp_note') {
    const midi = resolveArpeggioMidi(chord, ev.arpIndex ?? 0, ev.octaveShift ?? 0);
    return [{ midi, delaySec: 0 }];
  }
  const midis = voiceLead
    ? voiceLeadChordMidis(chord, voiceLead.compMidis, ev.voicing)
    : chordVoicingMidis(chord, ev.voicing);
  if (voiceLead) voiceLead.compMidis = midis;
  if (mode === 'strum_down' || mode === 'strum_up') {
    const ordered = mode === 'strum_up' ? [...midis].reverse() : midis;
    const gapSec = Math.max(0.008, (ev.strumMs ?? 20) / 1000);
    return ordered.map((midi, idx) => ({ midi, delaySec: idx * gapSec }));
  }
  return midis.map((midi) => ({ midi, delaySec: 0 }));
}

export function computeCompStepDurSteps(
  ev: CompEvent,
  step: number,
  segEnd: number,
  arpeggioSustain = false,
): number {
  const remaining = Math.max(1, segEnd - step);
  if (arpeggioSustain && ev.mode === 'arp_note') {
    return Math.min(4, Math.max(ev.durSteps, remaining));
  }
  return Math.min(ev.durSteps, remaining);
}

export function selectActiveCompEvents(style: JamStyle, barIndex: number): CompEvent[] {
  if (style.compB && barIndex >= (style.sectionBStartBar ?? 8)) {
    return style.compB;
  }
  return style.comp;
}

export function resolveBassToneForStep(
  ev: BassEvent,
  bIdx: number,
  totalBassEvents: number,
  step: number,
  bar: JamBar,
  stepsPerBar: number,
  chord: JamChord,
  nextChord: JamChord | null,
  isPhraseEndBar: boolean,
): BassTone {
  if (step > 0) {
    const prevChord = chordAtStep(bar, step - 1, stepsPerBar);
    if (
      prevChord &&
      (prevChord.rootPc !== chord.rootPc || prevChord.quality !== chord.quality)
    ) {
      return 0; // 一小节内换到新和弦时，低音锁定根音，避免落到第二转位五音
    }
  }
  const isFinalBassInPhrase =
    isPhraseEndBar &&
    bIdx === totalBassEvents - 1 &&
    nextChord !== null &&
    nextChord.rootPc !== chord.rootPc;
  return isFinalBassInPhrase ? 'approach' : ev.tone;
}

export function shouldTriggerPadAtStep(
  bar: JamBar,
  step: number,
  stepsPerBar: number,
): boolean {
  if (step === 0) return true;
  const prevChord = chordAtStep(bar, step - 1, stepsPerBar);
  const currChord = chordAtStep(bar, step, stepsPerBar);
  return (
    prevChord !== null &&
    currChord !== null &&
    (prevChord.rootPc !== currChord.rootPc || prevChord.quality !== currChord.quality)
  );
}

function createSynthRoomImpulse(ctx: BaseAudioContext, durationSec = 0.85): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i += 1) {
      const env = Math.pow(1 - i / len, 2.8);
      const white = Math.random() * 2 - 1;
      lp = lp * 0.65 + white * 0.35;
      data[i] = lp * env * 0.38;
    }
  }
  return buf;
}

function scheduleJamStepAudio(
  ctx: BaseAudioContext,
  parts: JamPartGains,
  cs: CompiledStyle,
  bar: JamBar,
  nextBar: JamBar,
  barIndex: number,
  step: number,
  bpm: number,
  t: number,
  gmOverride?: Partial<JamGmPrograms>,
  voiceLead?: VoiceLeadState,
  explicitVolumes?: { master: number; drums: number; bass: number; comp: number },
): JamChord | null {
  const style = cs.style;
  const chord = chordAtStep(bar, step, cs.stepsPerBar);
  const stepSec = 60 / Math.max(20, bpm) / style.stepsPerBeat;
  const mix = resolveStyleMixProfile(style);
  const accent = beatAccentFactor(step, style.stepsPerBeat, style.beatsPerBar);
  const jitterSec = humanizeOffsetSec(barIndex, step, mix.humanizeMs);
  const activeCompEvents = selectActiveCompEvents(style, barIndex);
  const segSteps = cs.stepsPerBar / Math.max(1, bar.chords.length);
  const segEnd = (Math.floor(step / segSteps) + 1) * segSteps;

  const isPhraseEndBar = (barIndex + 1) % 4 === 0;
  const hasDrums = cs.kick.size > 0 || cs.snare.size > 0;
  const velHumanize = humanizeVelocityFactor(barIndex, step);

  const fillDrums = resolvePhraseDrumFill(
    barIndex,
    step,
    cs.stepsPerBar,
    hasDrums,
    cs.kick.get(step),
    cs.snare.get(step),
    cs.hat.get(step),
  );
  const k = fillDrums.kick;
  const s = fillDrums.snare;
  const h = fillDrums.hat;
  const r = cs.ride.get(step);

  // 实时 AudioContext 下优先走 GeneralUser GS 采样（Pro 且已就绪），否则走轻量合成兜底
  const liveCtx = typeof AudioContext !== 'undefined' && ctx instanceof AudioContext ? ctx : null;
  if (liveCtx && getEffectiveSoundEngineMode() === 'gs') {
    const { bassProgram, compProgram, padProgram, kickMidi, snareMidi, hatMidi, rideMidi } =
      resolveJamPrograms(style, gmOverride);
    const masterGain = explicitVolumes ? Math.min(1.5, Math.max(0, explicitVolumes.master)) : 1;
    const drumVol = Math.min(
      1,
      Math.max(0, (explicitVolumes ? explicitVolumes.drums : parts.drums.gain.value) * masterGain),
    );
    const bassVol = Math.min(
      1,
      Math.max(0, (explicitVolumes ? explicitVolumes.bass : parts.bass.gain.value) * masterGain),
    );
    const compVol = Math.min(
      1,
      Math.max(0, (explicitVolumes ? explicitVolumes.comp : parts.comp.gain.value) * masterGain),
    );

    let sfUsed = false;
    const tryDrum = (midi: number, vel: number) => {
      const ok = tryPlaySoundFontNote(liveCtx, {
        channel: 9,
        midi,
        velocity: Math.round(Math.min(127, Math.max(20, vel * 115))),
        startTimeSec: t,
        durationSec: 0.28,
        channelVolume: drumVol,
      });
      if (ok) sfUsed = true;
      return ok;
    };

    let sfReady = true;
    if (drumVol > 0.005) {
      if (k) sfReady = tryDrum(kickMidi, k) && sfReady;
      if (s) sfReady = tryDrum(snareMidi, s) && sfReady;
      if (h) sfReady = tryDrum(hatMidi, h) && sfReady;
      if (r) sfReady = tryDrum(rideMidi, r) && sfReady;
    }

    if (sfReady && chord) {
      for (let bIdx = 0; bIdx < style.bass.length; bIdx += 1) {
        const ev = style.bass[bIdx];
        if (ev.step !== step) continue;
        const lookStep = step + ev.durSteps;
        const nextChord =
          lookStep < cs.stepsPerBar
            ? chordAtStep(bar, lookStep, cs.stepsPerBar)
            : chordAtStep(nextBar, 0, cs.stepsPerBar);
        const tone = resolveBassToneForStep(
          ev,
          bIdx,
          style.bass.length,
          step,
          bar,
          cs.stepsPerBar,
          chord,
          nextChord,
          isPhraseEndBar,
        );
        const midi = resolveBassMidi(tone, chord, nextChord);
        if (
          tryPlaySoundFontNote(liveCtx, {
            channel: 2,
            program: bassProgram,
            midi,
            velocity: Math.round(Math.min(118, 96 * accent * velHumanize)),
            startTimeSec: t,
            durationSec: Math.max(0.08, ev.durSteps * stepSec * 0.92),
            channelVolume: bassVol,
            reverbSend: Math.round(mix.reverbComp * 0.35),
            pan: 64,
          })
        ) {
          sfUsed = true;
        } else {
          sfReady = false;
        }
      }
      if (sfReady) {
        for (const ev of activeCompEvents) {
          if (ev.step !== step) continue;
          const noteSpecs = computeCompNotes(chord, ev, voiceLead);
          const durSteps = computeCompStepDurSteps(ev, step, segEnd, style.arpeggioSustain);
          const vel = Math.round(
            Math.min(118, Math.max(32, (ev.velocity ?? 1) * 86 * accent * velHumanize)),
          );
          const durSec = Math.max(0.08, durSteps * stepSec * 0.94);
          for (const spec of noteSpecs) {
            if (
              tryPlaySoundFontNote(liveCtx, {
                channel: 1,
                program: compProgram,
                midi: spec.midi,
                velocity: vel,
                startTimeSec: t + spec.delaySec + jitterSec,
                durationSec: durSec,
                channelVolume: compVol,
                reverbSend: mix.reverbComp,
                pan: mix.panComp,
              })
            ) {
              sfUsed = true;
            } else {
              sfReady = false;
            }
          }
        }
      }
      if (sfReady && style.pad && compVol > 0.005) {
        for (const pEv of style.pad) {
          if (barIndex < (pEv.enterAtBar ?? 0)) continue;
          const shouldPad =
            pEv.step === step ||
            (bar.chords.length > 1 && shouldTriggerPadAtStep(bar, step, cs.stepsPerBar));
          if (!shouldPad) continue;
          const midis = voiceLead
            ? voiceLeadChordMidis(chord, voiceLead.padMidis, pEv.voicing)
            : chordVoicingMidis(chord, pEv.voicing);
          if (voiceLead) voiceLead.padMidis = midis;
          const durSteps =
            bar.chords.length > 1 ? Math.min(pEv.durSteps, segEnd - step) : Math.min(pEv.durSteps, cs.stepsPerBar - step);
          const vel = Math.round(Math.min(100, Math.max(24, (pEv.velocity ?? 0.45) * 90)));
          const durSec = Math.max(0.12, durSteps * stepSec * 0.96);
          for (const m of midis) {
            if (
              tryPlaySoundFontNote(liveCtx, {
                channel: 3,
                program: padProgram,
                midi: m,
                velocity: vel,
                startTimeSec: t,
                durationSec: durSec,
                channelVolume: compVol * 0.78,
                reverbSend: mix.reverbPad,
                pan: mix.panPad,
              })
            ) {
              sfUsed = true;
            } else {
              sfReady = false;
            }
          }
        }
      }
    }
    if (sfUsed && sfReady) {
      return chord;
    }
  }

  const { bassProgram, compProgram, padProgram, snareMidi, hatMidi } = resolveJamPrograms(
    style,
    gmOverride,
  );

  if (k) synthKick(ctx, parts.drums, t, k);
  if (s) {
    if (snareMidi === 37) synthRimshot(ctx, parts.drums, t, s);
    else synthSnare(ctx, parts.drums, t, s);
  }
  if (h) {
    if (hatMidi === 76) synthWoodblock(ctx, parts.drums, t, h);
    else if (hatMidi === 82) synthShaker(ctx, parts.drums, t, h);
    else synthHat(ctx, parts.drums, t, h);
  }
  if (r) synthRide(ctx, parts.drums, t, r);

  if (chord) {
    for (let bIdx = 0; bIdx < style.bass.length; bIdx += 1) {
      const ev = style.bass[bIdx];
      if (ev.step !== step) continue;
      const lookStep = step + ev.durSteps;
      const nextChord =
        lookStep < cs.stepsPerBar
          ? chordAtStep(bar, lookStep, cs.stepsPerBar)
          : chordAtStep(nextBar, 0, cs.stepsPerBar);
      const tone = resolveBassToneForStep(
        ev,
        bIdx,
        style.bass.length,
        step,
        bar,
        cs.stepsPerBar,
        chord,
        nextChord,
        isPhraseEndBar,
      );
      const midi = resolveBassMidi(tone, chord, nextChord);
      synthBass(ctx, parts.bass, t, midi, ev.durSteps * stepSec, accent, bassProgram);
    }
    for (const ev of activeCompEvents) {
      if (ev.step !== step) continue;
      const noteSpecs = computeCompNotes(chord, ev, voiceLead);
      const durSteps = computeCompStepDurSteps(ev, step, segEnd, style.arpeggioSustain);
      const durSec = durSteps * stepSec;
      for (const spec of noteSpecs) {
        synthComp(
          ctx,
          parts.comp,
          t + spec.delaySec + jitterSec,
          [spec.midi],
          durSec,
          style.compTone,
          (ev.velocity ?? 1) * accent,
          compProgram,
        );
      }
    }
    if (style.pad) {
      for (const pEv of style.pad) {
        if (barIndex < (pEv.enterAtBar ?? 0)) continue;
        const shouldPad =
          pEv.step === step ||
          (bar.chords.length > 1 && shouldTriggerPadAtStep(bar, step, cs.stepsPerBar));
        if (!shouldPad) continue;
        const midis = voiceLead
          ? voiceLeadChordMidis(chord, voiceLead.padMidis, pEv.voicing)
          : chordVoicingMidis(chord, pEv.voicing);
        if (voiceLead) voiceLead.padMidis = midis;
        const durSteps =
          bar.chords.length > 1 ? Math.min(pEv.durSteps, segEnd - step) : Math.min(pEv.durSteps, cs.stepsPerBar - step);
        synthComp(
          ctx,
          parts.comp,
          t,
          midis,
          durSteps * stepSec,
          'strings',
          pEv.velocity ?? 0.42,
          padProgram,
        );
      }
    }
    if (bar.chords.length > 1 && step > 0) {
      const segSteps = cs.stepsPerBar / bar.chords.length;
      if (step % segSteps === 0 && style.comp.every((ev) => ev.step === 0)) {
        const first = style.comp[0];
        if (first) {
          synthComp(
            ctx,
            parts.comp,
            t,
            chordVoicingMidis(chord, first.voicing),
            segSteps * stepSec,
            style.compTone,
            first.velocity ?? 1
          );
        }
      }
    }
  }
  return chord;
}

/**
 * 离线渲染即兴伴奏为标准双声道 AudioBuffer（可直接作为录音底轨或导出混音）。
 * 当 cfg.loops === 0（无限循环）时默认渲染 2 遍，最长不超过 300 秒。
 */
export const JAM_MAX_RENDER_DURATION_SEC = 300;

export function estimateJamRenderDurationSec(cfg: JamConfig): {
  totalSec: number;
  effectiveSec: number;
  truncated: boolean;
} {
  const bars = buildProgression(cfg.progressionId, cfg.keyPc, cfg.customText ?? '');
  if (bars.length === 0) {
    return { totalSec: 0, effectiveSec: 0, truncated: false };
  }
  const compiled = compileStyle(getJamStyle(cfg.styleId));
  const totalLoops = cfg.loops > 0 ? Math.min(16, cfg.loops) : 2;
  let totalSec = 0.02;
  for (let loopIdx = 0; loopIdx < totalLoops; loopIdx++) {
    for (let barIdx = 0; barIdx < bars.length; barIdx++) {
      for (let step = 0; step < compiled.stepsPerBar; step++) {
        totalSec += stepDurationSec(compiled.style, cfg.bpm, step);
      }
    }
  }
  const truncated = totalSec > JAM_MAX_RENDER_DURATION_SEC;
  const effectiveSec = truncated ? JAM_MAX_RENDER_DURATION_SEC : totalSec;
  return { totalSec, effectiveSec, truncated };
}

export async function renderJamToAudioBuffer(
  cfg: JamConfig,
  sampleRate = 44100
): Promise<AudioBuffer | null> {
  if (typeof OfflineAudioContext === 'undefined') return null;
  const bars = buildProgression(cfg.progressionId, cfg.keyPc, cfg.customText ?? '');
  if (bars.length === 0) return null;
  const compiled = compileStyle(getJamStyle(cfg.styleId));
  const totalLoops = cfg.loops > 0 ? Math.min(16, cfg.loops) : 2;
  const maxDurationSec = JAM_MAX_RENDER_DURATION_SEC;

  let cursor = 0.02;
  const events: Array<{ barIdx: number; nextBarIdx: number; step: number; time: number }> = [];
  outer: for (let loopIdx = 0; loopIdx < totalLoops; loopIdx++) {
    for (let barIdx = 0; barIdx < bars.length; barIdx++) {
      const nextBarIdx = (barIdx + 1) % bars.length;
      for (let step = 0; step < compiled.stepsPerBar; step++) {
        if (cursor >= maxDurationSec) break outer;
        events.push({ barIdx, nextBarIdx, step, time: cursor });
        cursor += stepDurationSec(compiled.style, cfg.bpm, step);
      }
    }
  }

  const lengthFrames = Math.max(1, Math.ceil((cursor + 0.6) * sampleRate));
  const clamp = (v: number) => Math.max(0, Math.min(1.5, v));

  if (getEffectiveSoundEngineMode() === 'gs') {
    const { bassProgram, compProgram, padProgram, kickMidi, snareMidi, hatMidi, rideMidi } =
      resolveJamPrograms(compiled.style, cfg.gmOverride);
    const masterGain = clamp(cfg.master);
    const drumVol = Math.round(Math.min(127, masterGain * clamp(cfg.volumes.drums) * 127));
    const bassVol = Math.round(Math.min(127, masterGain * clamp(cfg.volumes.bass) * 127));
    const compVol = Math.round(Math.min(127, masterGain * clamp(cfg.volumes.comp) * 127));
    const padVol = Math.round(Math.min(127, compVol * 0.78));

    const mix = resolveStyleMixProfile(compiled.style);
    const offlineVoiceLead: VoiceLeadState = { compMidis: null, padMidis: null };
    const midiEvents: OfflineMidiEvent[] = [
      { timeSec: 0, type: 'program', channel: 1, a: compProgram, b: 0 },
      { timeSec: 0, type: 'program', channel: 2, a: bassProgram, b: 0 },
      { timeSec: 0, type: 'program', channel: 3, a: padProgram, b: 0 },
      { timeSec: 0, type: 'cc', channel: 9, a: 7, b: drumVol },
      { timeSec: 0, type: 'cc', channel: 2, a: 7, b: bassVol },
      { timeSec: 0, type: 'cc', channel: 1, a: 7, b: compVol },
      { timeSec: 0, type: 'cc', channel: 3, a: 7, b: padVol },
      { timeSec: 0, type: 'cc', channel: 1, a: 91, b: mix.reverbComp },
      { timeSec: 0, type: 'cc', channel: 3, a: 91, b: mix.reverbPad },
      { timeSec: 0, type: 'cc', channel: 1, a: 10, b: mix.panComp },
      { timeSec: 0, type: 'cc', channel: 3, a: 10, b: mix.panPad },
    ];

    const pushNote = (ch: number, midi: number, vel: number, startSec: number, durSec: number) => {
      midiEvents.push({ timeSec: startSec, type: 'noteOn', channel: ch, a: midi, b: vel });
      midiEvents.push({
        timeSec: startSec + Math.max(0.05, durSec),
        type: 'noteOff',
        channel: ch,
        a: midi,
        b: 0,
      });
    };

    for (const ev of events) {
      const bar = bars[ev.barIdx];
      const nextBar = bars[ev.nextBarIdx];
      const step = ev.step;
      const t = ev.time;
      const stepSec = 60 / Math.max(20, cfg.bpm) / compiled.style.stepsPerBeat;
      const chord = chordAtStep(bar, step, compiled.stepsPerBar);

      const k = compiled.kick.get(step);
      if (k) pushNote(9, kickMidi, Math.round(Math.min(127, k * 115)), t, 0.25);
      const s = compiled.snare.get(step);
      if (s) pushNote(9, snareMidi, Math.round(Math.min(127, s * 115)), t, 0.25);
      const h = compiled.hat.get(step);
      if (h) pushNote(9, hatMidi, Math.round(Math.min(127, h * 110)), t, 0.18);
      const r = compiled.ride.get(step);
      if (r) pushNote(9, rideMidi, Math.round(Math.min(127, r * 110)), t, 0.32);

      if (chord) {
        const isPhraseEndBar = (ev.barIdx + 1) % 4 === 0;
        const segSteps = compiled.stepsPerBar / Math.max(1, bar.chords.length);
        const segEnd = (Math.floor(step / segSteps) + 1) * segSteps;
        const activeCompEvents = selectActiveCompEvents(compiled.style, ev.barIdx);
        for (let bIdx = 0; bIdx < compiled.style.bass.length; bIdx += 1) {
          const bEv = compiled.style.bass[bIdx];
          if (bEv.step !== step) continue;
          const lookStep = step + bEv.durSteps;
          const nextChord =
            lookStep < compiled.stepsPerBar
              ? chordAtStep(bar, lookStep, compiled.stepsPerBar)
              : chordAtStep(nextBar, 0, compiled.stepsPerBar);
          const tone = resolveBassToneForStep(
            bEv,
            bIdx,
            compiled.style.bass.length,
            step,
            bar,
            compiled.stepsPerBar,
            chord,
            nextChord,
            isPhraseEndBar,
          );
          const midi = resolveBassMidi(tone, chord, nextChord);
          pushNote(2, midi, 100, t, bEv.durSteps * stepSec * 0.92);
        }
        for (const cEv of activeCompEvents) {
          if (cEv.step !== step) continue;
          const noteSpecs = computeCompNotes(chord, cEv, offlineVoiceLead);
          const durSteps = computeCompStepDurSteps(
            cEv,
            step,
            segEnd,
            compiled.style.arpeggioSustain,
          );
          const accent = beatAccentFactor(step, compiled.style.stepsPerBeat, compiled.style.beatsPerBar);
          const jitter = humanizeOffsetSec(ev.barIdx, step, mix.humanizeMs);
          const vel = Math.round(Math.min(118, Math.max(32, (cEv.velocity ?? 1) * 86 * accent)));
          const durSec = durSteps * stepSec * 0.94;
          for (const spec of noteSpecs) {
            pushNote(1, spec.midi, vel, t + spec.delaySec + jitter, durSec);
          }
        }
        if (compiled.style.pad) {
          for (const pEv of compiled.style.pad) {
            if (ev.barIdx < (pEv.enterAtBar ?? 0)) continue;
            const shouldPad =
              pEv.step === step ||
              (bar.chords.length > 1 && shouldTriggerPadAtStep(bar, step, compiled.stepsPerBar));
            if (!shouldPad) continue;
            const midis = voiceLeadChordMidis(chord, offlineVoiceLead.padMidis, pEv.voicing);
            offlineVoiceLead.padMidis = midis;
            const durSteps =
              bar.chords.length > 1
                ? Math.min(pEv.durSteps, segEnd - step)
                : Math.min(pEv.durSteps, compiled.stepsPerBar - step);
            const vel = Math.round(Math.min(100, Math.max(24, (pEv.velocity ?? 0.45) * 90)));
            for (const m of midis) {
              pushNote(3, m, vel, t, durSteps * stepSec * 0.96);
            }
          }
        }
      }
    }

    const pcm = await renderOfflineSoundFontEvents(midiEvents, cursor + 0.6, sampleRate);
    if (pcm) {
      normalizeAudioChannelsToLufs(pcm, sampleRate, -14, -1.0);
      const offline = new OfflineAudioContext(2, pcm[0].length, sampleRate);
      const buf = offline.createBuffer(2, pcm[0].length, sampleRate);
      buf.getChannelData(0).set(pcm[0]);
      buf.getChannelData(1).set(pcm[1]);
      return buf;
    }
  }

  const offline = new OfflineAudioContext(2, lengthFrames, sampleRate);
  const master = offline.createGain();
  master.gain.setValueAtTime(clamp(cfg.master), 0);
  master.connect(offline.destination);
  const mkPart = (vol: number) => {
    const g = offline.createGain();
    g.gain.setValueAtTime(clamp(vol), 0);
    g.connect(master);
    return g;
  };
  const parts: JamPartGains = {
    drums: mkPart(cfg.volumes.drums),
    bass: mkPart(cfg.volumes.bass),
    comp: mkPart(cfg.volumes.comp),
  };

  const synthVoiceLead: VoiceLeadState = { compMidis: null, padMidis: null };
  for (const ev of events) {
    scheduleJamStepAudio(
      offline,
      parts,
      compiled,
      bars[ev.barIdx],
      bars[ev.nextBarIdx],
      ev.barIdx,
      ev.step,
      cfg.bpm,
      ev.time,
      cfg.gmOverride,
      synthVoiceLead,
    );
  }
  const rendered = await offline.startRendering();
  if (rendered.numberOfChannels >= 1 && rendered.length > 0) {
    const channels: Float32Array[] = [];
    for (let ch = 0; ch < rendered.numberOfChannels; ch += 1) {
      channels.push(rendered.getChannelData(ch));
    }
    normalizeAudioChannelsToLufs(channels, rendered.sampleRate, -14, -1.0);
  }
  return rendered;
}

function compileStyle(style: JamStyle): CompiledStyle {
  const toMap = (p?: string) => {
    const m = new Map<number, number>();
    if (p) for (const h of parseHitPattern(p)) m.set(h.step, h.velocity);
    return m;
  };
  return {
    style,
    stepsPerBar: stepsPerBarOf(style),
    kick: toMap(style.drums.kick),
    snare: toMap(style.drums.snare),
    hat: toMap(style.drums.hat),
    ride: toMap(style.drums.ride),
  };
}

export class JamBandEngine {
  private timerId: number | null = null;
  private uiTimeouts = new Set<number>();
  private running = false;
  private ending = false;
  private cfg: JamConfig | null = null;
  private compiled: CompiledStyle | null = null;
  private bars: JamBar[] = [];
  private master: GainNode | null = null;
  private parts: { drums: GainNode; bass: GainNode; comp: GainNode } | null = null;
  private compReverbSend: GainNode | null = null;
  private outCtx: AudioContext | null = null;
  private nextStepTime = 0;
  private stepInBar = 0;
  private barIndex = 0;
  private loop = 0;
  private loopRange: JamLoopRange | null = null;
  private voiceLead: VoiceLeadState = { compMidis: null, padMidis: null };
  private onPosition: ((pos: JamPosition | null) => void) | null = null;
  private positionListeners = new Set<(pos: JamPosition | null) => void>();
  private stateListeners = new Set<(running: boolean) => void>();

  constructor(private readonly getContext: () => AudioContext) {}

  subscribeRunning(cb: (running: boolean) => void): () => void {
    this.stateListeners.add(cb);
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  subscribePosition(cb: (pos: JamPosition | null) => void): () => void {
    this.positionListeners.add(cb);
    return () => {
      this.positionListeners.delete(cb);
    };
  }

  private notifyPosition(pos: JamPosition | null): void {
    this.onPosition?.(pos);
    for (const fn of this.positionListeners) {
      fn(pos);
    }
  }

  private notifyRunning(running: boolean): void {
    for (const fn of this.stateListeners) {
      fn(running);
    }
  }

  setOnPosition(cb: ((pos: JamPosition | null) => void) | null): void {
    this.onPosition = cb;
  }

  isRunning(): boolean {
    return this.running;
  }

  getBars(): JamBar[] {
    return this.bars;
  }

  getConfig(): JamConfig | null {
    return this.cfg ? { ...this.cfg, volumes: { ...this.cfg.volumes } } : null;
  }

  private ensureGraph(ctx: AudioContext): void {
    if (this.master && this.outCtx === ctx && this.parts) return;
    this.outCtx = ctx;
    const master = ctx.createGain();
    master.connect(ctx.destination);
    const mk = () => {
      const g = ctx.createGain();
      g.connect(master);
      return g;
    };
    this.master = master;
    const comp = mk();
    let reverbSend: GainNode | null = null;
    if (typeof ctx.createConvolver === 'function') {
      try {
        const send = ctx.createGain();
        send.gain.value = 0.28;
        const conv = ctx.createConvolver();
        conv.buffer = createSynthRoomImpulse(ctx);
        comp.connect(send);
        send.connect(conv);
        conv.connect(master);
        reverbSend = send;
      } catch {
        reverbSend = null;
      }
    }
    this.compReverbSend = reverbSend;
    this.parts = { drums: mk(), bass: mk(), comp };
  }

  private applyGains(ctx: AudioContext): void {
    if (!this.cfg || !this.master || !this.parts) return;
    const now = ctx.currentTime;
    const clamp = (v: number) => Math.max(0, Math.min(1.5, v));
    this.master.gain.setTargetAtTime(clamp(this.cfg.master), now, 0.03);
    this.parts.drums.gain.setTargetAtTime(clamp(this.cfg.volumes.drums), now, 0.03);
    this.parts.bass.gain.setTargetAtTime(clamp(this.cfg.volumes.bass), now, 0.03);
    this.parts.comp.gain.setTargetAtTime(clamp(this.cfg.volumes.comp), now, 0.03);
    if (this.compReverbSend && this.compiled) {
      const mix = resolveStyleMixProfile(this.compiled.style);
      this.compReverbSend.gain.setTargetAtTime(Math.min(0.55, mix.reverbComp / 160), now, 0.04);
    }
  }

  private rebuild(): void {
    if (!this.cfg) return;
    const style = getJamStyle(this.cfg.styleId);
    this.compiled = compileStyle(style);
    this.bars = buildProgression(this.cfg.progressionId, this.cfg.keyPc, this.cfg.customText ?? '');
    this.voiceLead = { compMidis: null, padMidis: null };
    if (this.loopRange) {
      this.loopRange = clampJamLoopRange(this.loopRange, this.bars.length);
    }
    if (this.barIndex >= this.bars.length) this.barIndex = 0;
    if (this.stepInBar >= this.compiled.stepsPerBar) this.stepInBar = 0;
  }

  /** 设置 A-B 循环小节区间（null 为取消区间循环） */
  setLoopRange(range: JamLoopRange | null): void {
    this.loopRange = this.bars.length > 0 ? clampJamLoopRange(range, this.bars.length) : range;
    if (this.loopRange && (this.barIndex < this.loopRange.startBar || this.barIndex > this.loopRange.endBar)) {
      this.seekBar(this.loopRange.startBar, 0);
    }
  }

  /** 将伴奏游标精确跳转到指定小节（用于与跟吹重吹/跳转/A-B循环锁步） */
  seekBar(barIndex: number, stepInBar = 0): void {
    if (this.bars.length === 0 || !this.compiled) {
      this.barIndex = Math.max(0, Math.floor(barIndex));
      this.stepInBar = Math.max(0, Math.floor(stepInBar));
      return;
    }
    const maxBar = this.bars.length - 1;
    this.barIndex = Math.max(0, Math.min(maxBar, Math.floor(barIndex)));
    this.stepInBar = Math.max(0, Math.min(this.compiled.stepsPerBar - 1, Math.floor(stepInBar)));
    this.voiceLead = { compMidis: null, padMidis: null };
    this.uiTimeouts.forEach((id) => window.clearTimeout(id));
    this.uiTimeouts.clear();
    if (this.running && this.outCtx) {
      stopSoundFontAll(this.outCtx);
      this.nextStepTime = this.outCtx.currentTime + 0.03;
    }
  }

  /** 返回 false 表示和弦进行为空（如自定义文本无效） */
  start(cfg: JamConfig): boolean {
    this.stop(false);
    this.cfg = { ...cfg, volumes: { ...cfg.volumes } };
    this.barIndex = this.loopRange ? this.loopRange.startBar : 0;
    this.stepInBar = 0;
    this.loop = 0;
    this.rebuild();
    if (this.loopRange) {
      this.barIndex = this.loopRange.startBar;
    }
    if (this.bars.length === 0) return false;
    const ctx = this.getContext();
    this.ensureGraph(ctx);
    this.applyGains(ctx);
    this.running = true;
    this.notifyRunning(true);
    this.nextStepTime = ctx.currentTime + 0.08;
    this.timerId = window.setInterval(() => this.tick(ctx), 25);
    this.tick(ctx);
    return true;
  }

  /** 运行中热更新：音量/BPM 即时生效；风格/调/进行在当前位置无缝切换 */
  update(partial: Partial<JamConfig>): void {
    if (!this.cfg) return;
    const structural =
      partial.styleId !== undefined ||
      partial.keyPc !== undefined ||
      partial.progressionId !== undefined ||
      partial.customText !== undefined ||
      partial.gmOverride !== undefined;
    this.cfg = {
      ...this.cfg,
      ...partial,
      volumes: { ...this.cfg.volumes, ...(partial.volumes ?? {}) },
    };
    if (structural) this.rebuild();
    if (this.running && this.outCtx) this.applyGains(this.outCtx);
  }

  stop(notify = true): void {
    const wasRunning = this.running;
    this.running = false;
    this.ending = false;
    if (wasRunning) {
      this.notifyRunning(false);
    }
    stopSoundFontAll(this.outCtx);
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.uiTimeouts.forEach((id) => window.clearTimeout(id));
    this.uiTimeouts.clear();
    if (this.master && this.outCtx) {
      // 断开旧总线即可立刻静音已排程音符，下次 start 重建
      const now = this.outCtx.currentTime;
      try {
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(this.master.gain.value, now);
        this.master.gain.linearRampToValueAtTime(0.0001, now + 0.05);
        const old = this.master;
        window.setTimeout(() => old.disconnect(), 80);
      } catch {
        // ignore
      }
      this.master = null;
      this.parts = null;
      this.compReverbSend = null;
    }
    if (notify && wasRunning) this.notifyPosition(null);
  }

  private tick(ctx: AudioContext): void {
    if (!this.running || this.ending || !this.cfg || !this.compiled || !this.parts) return;
    const ahead = 0.12;
    while (this.running && !this.ending && this.nextStepTime < ctx.currentTime + ahead) {
      this.scheduleStep(ctx, this.nextStepTime);
      this.nextStepTime += stepDurationSec(this.compiled.style, this.cfg.bpm, this.stepInBar);
      this.stepInBar++;
      if (this.stepInBar >= this.compiled.stepsPerBar) {
        this.stepInBar = 0;
        const { nextBar, wrapped } = nextJamBarIndex(
          this.barIndex,
          this.bars.length,
          this.loopRange,
        );
        this.barIndex = nextBar;
        if (wrapped) {
          this.loop++;
          if (this.cfg.loops > 0 && this.loop >= this.cfg.loops) {
            // 停止继续排程，保持 isRunning 直到最后一小节尾音结束
            this.ending = true;
            if (this.timerId !== null) {
              window.clearInterval(this.timerId);
              this.timerId = null;
            }
            const endDelay = Math.max(0, (this.nextStepTime - ctx.currentTime) * 1000);
            const id = window.setTimeout(() => {
              this.uiTimeouts.delete(id);
              this.stop(true);
            }, endDelay + 200);
            this.uiTimeouts.add(id);
            return;
          }
        }
      }
    }
  }

  private scheduleStep(ctx: AudioContext, t: number): void {
    const cs = this.compiled!;
    const style = cs.style;
    const parts = this.parts!;
    const step = this.stepInBar;
    const bar = this.bars[this.barIndex];
    const { nextBar: nextBarIdx } = nextJamBarIndex(
      this.barIndex,
      this.bars.length,
      this.loopRange,
    );
    const nextBar = this.bars[nextBarIdx];
    const chord = scheduleJamStepAudio(
      ctx,
      parts,
      cs,
      bar,
      nextBar,
      this.barIndex,
      step,
      this.cfg!.bpm,
      t,
      this.cfg!.gmOverride,
      this.voiceLead,
      {
        master: this.cfg!.master,
        drums: this.cfg!.volumes.drums,
        bass: this.cfg!.volumes.bass,
        comp: this.cfg!.volumes.comp,
      },
    );

    if (step % style.stepsPerBeat === 0) {
      const beatInBar = Math.floor(step / style.stepsPerBeat);
      const segSteps = cs.stepsPerBar / Math.max(1, bar.chords.length);
      const segIdx = Math.floor(step / segSteps);
      const upcoming =
        segIdx < bar.chords.length - 1 ? bar.chords[segIdx + 1] : (nextBar.chords[0] ?? null);
      const pos: JamPosition = {
        barIndex: this.barIndex,
        totalBars: this.bars.length,
        beatInBar,
        beatsPerBar: style.beatsPerBar,
        loop: this.loop,
        chord,
        nextChord: upcoming,
      };
      const delay = Math.max(0, (t - ctx.currentTime) * 1000);
      const id = window.setTimeout(() => {
        this.uiTimeouts.delete(id);
        this.notifyPosition(pos);
      }, delay);
      this.uiTimeouts.add(id);
    }
  }
}
