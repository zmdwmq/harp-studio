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
  JamBar,
  JamChord,
  JamProgressionId,
  JamStyle,
  JamStyleId,
  buildProgression,
  chordAtStep,
  chordVoicingMidis,
  getJamStyle,
  parseHitPattern,
  resolveBassMidi,
  stepDurationSec,
  stepsPerBarOf,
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

export function synthBass(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  midi: number,
  dur: number,
  vel = 1
): void {
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  sub.type = 'sine';
  const f = midiToHz(midi);
  osc.frequency.setValueAtTime(f, t);
  sub.frequency.setValueAtTime(f, t);
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, t);
  lp.frequency.exponentialRampToValueAtTime(260, t + Math.min(0.25, dur));
  lp.Q.setValueAtTime(2, t);
  const end = t + Math.max(0.08, dur * 0.92);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.42 * vel, t + 0.01);
  g.gain.setTargetAtTime(0.26 * vel, t + 0.03, 0.12);
  g.gain.setValueAtTime(0.26 * vel, Math.max(t + 0.04, end - 0.04));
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
  vel = 1
): void {
  if (midis.length === 0) return;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  const g = ctx.createGain();
  const per = 1 / Math.max(2, midis.length);
  const end = t + Math.max(0.06, dur);
  g.gain.setValueAtTime(0.0001, t);
  if (tone === 'organ') {
    lp.frequency.setValueAtTime(1400, t);
    g.gain.linearRampToValueAtTime(0.32 * vel, t + 0.06);
    g.gain.setValueAtTime(0.32 * vel, Math.max(t + 0.07, end - 0.08));
    g.gain.linearRampToValueAtTime(0.0001, end);
  } else if (tone === 'epiano') {
    lp.frequency.setValueAtTime(2200, t);
    g.gain.linearRampToValueAtTime(0.4 * vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.12 * vel, t + Math.min(0.4, dur));
    g.gain.linearRampToValueAtTime(0.0001, end + 0.05);
  } else {
    lp.frequency.setValueAtTime(2600, t);
    g.gain.linearRampToValueAtTime(0.42 * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.22, dur + 0.05));
  }
  lp.connect(g);
  g.connect(dest);
  const stopAt = end + 0.08;
  for (const m of midis) {
    const f = midiToHz(m);
    const types: OscillatorType[] = tone === 'organ' ? ['sine', 'triangle'] : ['triangle', 'sine'];
    types.forEach((type, i) => {
      const osc = ctx.createOscillator();
      const vg = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(i === 0 ? f : f * 2, t);
      if (tone === 'organ' && i === 1) osc.detune.setValueAtTime(4, t);
      vg.gain.setValueAtTime(i === 0 ? per : per * 0.35, t);
      osc.connect(vg);
      vg.connect(lp);
      osc.start(t);
      osc.stop(stopAt);
    });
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

function resolveJamPrograms(style: JamStyle): {
  bassProgram: number;
  compProgram: number;
} {
  const acousticBass =
    style.id.includes('jazz') || style.id.includes('bossa') || style.id.includes('folk');
  const bassProgram = acousticBass ? 32 : 33; // Acoustic Bass / Electric Finger Bass
  const compProgram =
    style.compTone === 'organ' ? 16 : style.compTone === 'epiano' ? 4 : 27;
  return { bassProgram, compProgram };
}

function scheduleJamStepAudio(
  ctx: BaseAudioContext,
  parts: JamPartGains,
  cs: CompiledStyle,
  bar: JamBar,
  nextBar: JamBar,
  step: number,
  bpm: number,
  t: number
): JamChord | null {
  const style = cs.style;
  const chord = chordAtStep(bar, step, cs.stepsPerBar);
  const stepSec = 60 / Math.max(20, bpm) / style.stepsPerBeat;

  const k = cs.kick.get(step);
  const s = cs.snare.get(step);
  const h = cs.hat.get(step);
  const r = cs.ride.get(step);

  // 实时 AudioContext 下优先走 GeneralUser GS 采样（Pro 且已就绪），否则走轻量合成兜底
  const liveCtx = typeof AudioContext !== 'undefined' && ctx instanceof AudioContext ? ctx : null;
  if (liveCtx && getEffectiveSoundEngineMode() === 'gs') {
    const { bassProgram, compProgram } = resolveJamPrograms(style);
    const drumVol = Math.min(1, Math.max(0, parts.drums.gain.value));
    const bassVol = Math.min(1, Math.max(0, parts.bass.gain.value));
    const compVol = Math.min(1, Math.max(0, parts.comp.gain.value));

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
      if (k) sfReady = tryDrum(36, k) && sfReady;
      if (s) sfReady = tryDrum(38, s) && sfReady;
      if (h) sfReady = tryDrum(42, h) && sfReady;
      if (r) sfReady = tryDrum(51, r) && sfReady;
    }

    if (sfReady && chord) {
      for (const ev of style.bass) {
        if (ev.step !== step) continue;
        const lookStep = step + ev.durSteps;
        const nextChord =
          lookStep < cs.stepsPerBar
            ? chordAtStep(bar, lookStep, cs.stepsPerBar)
            : chordAtStep(nextBar, 0, cs.stepsPerBar);
        const midi = resolveBassMidi(ev.tone, chord, nextChord);
        if (
          tryPlaySoundFontNote(liveCtx, {
            channel: 2,
            program: bassProgram,
            midi,
            velocity: 102,
            startTimeSec: t,
            durationSec: Math.max(0.08, ev.durSteps * stepSec * 0.92),
            channelVolume: bassVol,
          })
        ) {
          sfUsed = true;
        } else {
          sfReady = false;
        }
      }
      if (sfReady) {
        for (const ev of style.comp) {
          if (ev.step !== step) continue;
          const midis = chordVoicingMidis(chord, ev.voicing);
          const segSteps = cs.stepsPerBar / Math.max(1, bar.chords.length);
          const segEnd = (Math.floor(step / segSteps) + 1) * segSteps;
          const durSteps = Math.min(ev.durSteps, segEnd - step);
          const vel = Math.round(Math.min(115, Math.max(35, (ev.velocity ?? 1) * 86)));
          for (const m of midis) {
            if (
              tryPlaySoundFontNote(liveCtx, {
                channel: 1,
                program: compProgram,
                midi: m,
                velocity: vel,
                startTimeSec: t,
                durationSec: Math.max(0.08, durSteps * stepSec * 0.9),
                channelVolume: compVol,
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

  if (k) synthKick(ctx, parts.drums, t, k);
  if (s) synthSnare(ctx, parts.drums, t, s);
  if (h) synthHat(ctx, parts.drums, t, h);
  if (r) synthRide(ctx, parts.drums, t, r);

  if (chord) {
    for (const ev of style.bass) {
      if (ev.step !== step) continue;
      const lookStep = step + ev.durSteps;
      const nextChord =
        lookStep < cs.stepsPerBar
          ? chordAtStep(bar, lookStep, cs.stepsPerBar)
          : chordAtStep(nextBar, 0, cs.stepsPerBar);
      const midi = resolveBassMidi(ev.tone, chord, nextChord);
      synthBass(ctx, parts.bass, t, midi, ev.durSteps * stepSec);
    }
    for (const ev of style.comp) {
      if (ev.step !== step) continue;
      const midis = chordVoicingMidis(chord, ev.voicing);
      const segSteps = cs.stepsPerBar / Math.max(1, bar.chords.length);
      const segEnd = (Math.floor(step / segSteps) + 1) * segSteps;
      const durSteps = Math.min(ev.durSteps, segEnd - step);
      synthComp(ctx, parts.comp, t, midis, durSteps * stepSec, style.compTone, ev.velocity ?? 1);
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
    const { bassProgram, compProgram } = resolveJamPrograms(compiled.style);
    const masterGain = clamp(cfg.master);
    const drumVol = Math.round(Math.min(127, masterGain * clamp(cfg.volumes.drums) * 127));
    const bassVol = Math.round(Math.min(127, masterGain * clamp(cfg.volumes.bass) * 127));
    const compVol = Math.round(Math.min(127, masterGain * clamp(cfg.volumes.comp) * 127));

    const midiEvents: OfflineMidiEvent[] = [
      { timeSec: 0, type: 'program', channel: 1, a: compProgram, b: 0 },
      { timeSec: 0, type: 'program', channel: 2, a: bassProgram, b: 0 },
      { timeSec: 0, type: 'cc', channel: 9, a: 7, b: drumVol },
      { timeSec: 0, type: 'cc', channel: 2, a: 7, b: bassVol },
      { timeSec: 0, type: 'cc', channel: 1, a: 7, b: compVol },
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
      if (k) pushNote(9, 36, Math.round(Math.min(127, k * 115)), t, 0.25);
      const s = compiled.snare.get(step);
      if (s) pushNote(9, 38, Math.round(Math.min(127, s * 115)), t, 0.25);
      const h = compiled.hat.get(step);
      if (h) pushNote(9, 42, Math.round(Math.min(127, h * 110)), t, 0.18);
      const r = compiled.ride.get(step);
      if (r) pushNote(9, 51, Math.round(Math.min(127, r * 110)), t, 0.32);

      if (chord) {
        for (const bEv of compiled.style.bass) {
          if (bEv.step !== step) continue;
          const lookStep = step + bEv.durSteps;
          const nextChord =
            lookStep < compiled.stepsPerBar
              ? chordAtStep(bar, lookStep, compiled.stepsPerBar)
              : chordAtStep(nextBar, 0, compiled.stepsPerBar);
          const midi = resolveBassMidi(bEv.tone, chord, nextChord);
          pushNote(2, midi, 102, t, bEv.durSteps * stepSec * 0.92);
        }
        for (const cEv of compiled.style.comp) {
          if (cEv.step !== step) continue;
          const midis = chordVoicingMidis(chord, cEv.voicing);
          const segSteps = compiled.stepsPerBar / Math.max(1, bar.chords.length);
          const segEnd = (Math.floor(step / segSteps) + 1) * segSteps;
          const durSteps = Math.min(cEv.durSteps, segEnd - step);
          const vel = Math.round(Math.min(115, Math.max(35, (cEv.velocity ?? 1) * 86)));
          for (const m of midis) {
            pushNote(1, m, vel, t, durSteps * stepSec * 0.9);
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

  for (const ev of events) {
    scheduleJamStepAudio(
      offline,
      parts,
      compiled,
      bars[ev.barIdx],
      bars[ev.nextBarIdx],
      ev.step,
      cfg.bpm,
      ev.time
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
  private outCtx: AudioContext | null = null;
  private nextStepTime = 0;
  private stepInBar = 0;
  private barIndex = 0;
  private loop = 0;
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
    this.parts = { drums: mk(), bass: mk(), comp: mk() };
  }

  private applyGains(ctx: AudioContext): void {
    if (!this.cfg || !this.master || !this.parts) return;
    const now = ctx.currentTime;
    const clamp = (v: number) => Math.max(0, Math.min(1.5, v));
    this.master.gain.setTargetAtTime(clamp(this.cfg.master), now, 0.03);
    this.parts.drums.gain.setTargetAtTime(clamp(this.cfg.volumes.drums), now, 0.03);
    this.parts.bass.gain.setTargetAtTime(clamp(this.cfg.volumes.bass), now, 0.03);
    this.parts.comp.gain.setTargetAtTime(clamp(this.cfg.volumes.comp), now, 0.03);
  }

  private rebuild(): void {
    if (!this.cfg) return;
    const style = getJamStyle(this.cfg.styleId);
    this.compiled = compileStyle(style);
    this.bars = buildProgression(this.cfg.progressionId, this.cfg.keyPc, this.cfg.customText ?? '');
    if (this.barIndex >= this.bars.length) this.barIndex = 0;
    if (this.stepInBar >= this.compiled.stepsPerBar) this.stepInBar = 0;
  }

  /** 返回 false 表示和弦进行为空（如自定义文本无效） */
  start(cfg: JamConfig): boolean {
    this.stop(false);
    this.cfg = { ...cfg, volumes: { ...cfg.volumes } };
    this.barIndex = 0;
    this.stepInBar = 0;
    this.loop = 0;
    this.rebuild();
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
      partial.customText !== undefined;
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
        this.barIndex++;
        if (this.barIndex >= this.bars.length) {
          this.barIndex = 0;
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
    const nextBar = this.bars[(this.barIndex + 1) % this.bars.length];
    const chord = scheduleJamStepAudio(ctx, parts, cs, bar, nextBar, step, this.cfg!.bpm, t);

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
