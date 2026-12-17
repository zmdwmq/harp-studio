import type { BasicSoundBank, SpessaSynthProcessor } from 'spessasynth_core';
import type { WorkletSynthesizer } from 'spessasynth_lib';
import { recordDiagnosticEvent } from '../core/diagnostics';
import { getLicenseSnapshot } from '../core/license';
import { safeGetItem, safeSetItem } from '../core/safeStorage';

export type SoundEngineMode = 'gs' | 'synth';

export interface GuideInstrumentPreset {
  program: number;
  labelZh: string;
  labelEn: string;
  labelJa: string;
}

export const GUIDE_INSTRUMENT_PRESETS: readonly GuideInstrumentPreset[] = [
  { program: 0, labelZh: '原声钢琴', labelEn: 'Acoustic Piano', labelJa: 'ピアノ' },
  { program: 4, labelZh: '电钢琴', labelEn: 'Electric Piano', labelJa: 'エレピ' },
  { program: 22, labelZh: '口琴', labelEn: 'Harmonica', labelJa: 'ハーモニカ' },
  { program: 24, labelZh: '尼龙吉他', labelEn: 'Nylon Guitar', labelJa: 'ガットギター' },
];

export const DEFAULT_GUIDE_PROGRAM = 0; // 默认钢琴
export const SOUND_ENGINE_STORAGE_KEY = 'harpstudio_midi_engine_v1';
export const GUIDE_PROGRAM_STORAGE_KEY = 'harpstudio_guide_program_v1';
export const SOUNDFONT_URL = '/soundfonts/GeneralUser_GS.sf2';
export const WORKLET_URL = '/worklets/spessasynth_processor.min.js';
export const SF2_RETRY_COOLDOWN_MS = 15_000;

export type SoundFontLoadState = 'idle' | 'loading' | 'ready' | 'error';

export interface OfflineMidiEvent {
  timeSec: number;
  type: 'program' | 'noteOn' | 'noteOff' | 'cc';
  channel: number;
  a: number;
  b: number;
}

interface ContextSynthEntry {
  synth: WorkletSynthesizer;
  gain: GainNode;
  ready: boolean;
  lastPrograms: Map<number, number>;
  lastVolume: Map<number, number>;
  lastReverb: Map<number, number>;
  lastPan: Map<number, number>;
}

let cachedSf2Buffer: ArrayBuffer | null = null;
let cachedParsedSoundBank: BasicSoundBank | null = null;
let sf2LoadPromise: Promise<ArrayBuffer | null> | null = null;
let loadState: SoundFontLoadState = 'idle';
let lastSf2FailureAt = 0;
let lastLoadDurationMs: number | null = null;

const contextEntries = new WeakMap<AudioContext, ContextSynthEntry>();
const contextInitPromises = new WeakMap<AudioContext, Promise<ContextSynthEntry | null>>();
const stateListeners = new Set<() => void>();

let currentEngineMode: SoundEngineMode = (() => {
  const saved = safeGetItem(SOUND_ENGINE_STORAGE_KEY);
  return saved === 'synth' ? 'synth' : 'gs';
})();

let currentGuideProgram: number = (() => {
  const saved = Number(safeGetItem(GUIDE_PROGRAM_STORAGE_KEY));
  if (Number.isFinite(saved) && saved >= 0 && saved <= 127) {
    return Math.round(saved);
  }
  return DEFAULT_GUIDE_PROGRAM;
})();

function notifyListeners(): void {
  for (const fn of stateListeners) {
    fn();
  }
}

export function subscribeSoundFontState(listener: () => void): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function getSoundEngineMode(): SoundEngineMode {
  return currentEngineMode;
}

export function getEffectiveSoundEngineMode(): SoundEngineMode {
  return getLicenseSnapshot().isPro && currentEngineMode === 'gs' ? 'gs' : 'synth';
}

export function resetSoundFontRetryCooldown(): void {
  lastSf2FailureAt = 0;
  if (loadState === 'error') {
    loadState = 'idle';
    notifyListeners();
  }
}

export function setSoundEngineMode(mode: SoundEngineMode): void {
  currentEngineMode = mode;
  if (mode === 'gs') {
    resetSoundFontRetryCooldown();
  }
  safeSetItem(SOUND_ENGINE_STORAGE_KEY, mode);
  notifyListeners();
}

export function getGuideInstrumentProgram(): number {
  return currentGuideProgram;
}

export function setGuideInstrumentProgram(program: number): void {
  const clamped = Math.max(0, Math.min(127, Math.round(program)));
  currentGuideProgram = clamped;
  safeSetItem(GUIDE_PROGRAM_STORAGE_KEY, String(clamped));
  notifyListeners();
}

export function getSoundFontLoadState(): SoundFontLoadState {
  return loadState;
}

export interface SoundFontDiagnostics {
  state: SoundFontLoadState;
  bufferBytes: number;
  hasParsedBank: boolean;
  lastLoadDurationMs: number | null;
}

/** 查询当前 SoundFont 内存占用与首音加载耗时诊断 */
export function getSoundFontDiagnostics(): SoundFontDiagnostics {
  return {
    state: loadState,
    bufferBytes: cachedSf2Buffer?.byteLength ?? 0,
    hasParsedBank: cachedParsedSoundBank !== null,
    lastLoadDurationMs,
  };
}

/** 主动释放 SoundFont 缓存（用于低内存回收或测试清理） */
export function releaseSoundFontCache(options?: { keepBuffer?: boolean }): void {
  cachedParsedSoundBank = null;
  if (!options?.keepBuffer) {
    cachedSf2Buffer = null;
    if (loadState === 'ready') {
      loadState = 'idle';
    }
  }
  notifyListeners();
}

export async function loadGeneralUserSf2Buffer(): Promise<ArrayBuffer | null> {
  if (cachedSf2Buffer) return cachedSf2Buffer;
  if (sf2LoadPromise) return sf2LoadPromise;
  if (typeof fetch !== 'function') return null;
  if (lastSf2FailureAt > 0 && Date.now() - lastSf2FailureAt < SF2_RETRY_COOLDOWN_MS) {
    return null;
  }

  loadState = 'loading';
  notifyListeners();

  sf2LoadPromise = (async () => {
    const startAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    try {
      const resp = await fetch(SOUNDFONT_URL);
      if (!resp.ok) {
        lastSf2FailureAt = Date.now();
        loadState = 'error';
        notifyListeners();
        return null;
      }
      const buf = await resp.arrayBuffer();
      if (!buf || buf.byteLength < 1024) {
        lastSf2FailureAt = Date.now();
        loadState = 'error';
        notifyListeners();
        return null;
      }
      cachedSf2Buffer = buf;
      lastSf2FailureAt = 0;
      const endAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
      lastLoadDurationMs = Math.max(0, Math.round(endAt - startAt));
      loadState = 'ready';
      notifyListeners();
      return buf;
    } catch (err) {
      lastSf2FailureAt = Date.now();
      loadState = 'error';
      recordDiagnosticEvent('WARN', 'soundfont', err instanceof Error ? err.message : String(err));
      notifyListeners();
      return null;
    } finally {
      sf2LoadPromise = null;
    }
  })();

  return sf2LoadPromise;
}

export function prewarmSoundFont(ctx?: AudioContext): void {
  if (getEffectiveSoundEngineMode() !== 'gs') return;
  if (ctx) {
    void ensureSoundFontForContext(ctx);
  } else {
    void loadGeneralUserSf2Buffer();
  }
}

export async function ensureSoundFontForContext(
  ctx: AudioContext,
): Promise<ContextSynthEntry | null> {
  if (getEffectiveSoundEngineMode() !== 'gs') return null;
  if (!ctx || ctx.state === 'closed') return null;
  const existing = contextEntries.get(ctx);
  if (existing?.ready) return existing;

  const inflight = contextInitPromises.get(ctx);
  if (inflight) return inflight;

  if (typeof ctx.audioWorklet?.addModule !== 'function') {
    return null;
  }

  const initPromise = (async (): Promise<ContextSynthEntry | null> => {
    try {
      const sf2Buf = await loadGeneralUserSf2Buffer();
      if (!sf2Buf) return null;

      const { WorkletSynthesizer: WorkletSynthCtor } = await import('spessasynth_lib');
      await ctx.audioWorklet.addModule(WORKLET_URL);
      const synth = new WorkletSynthCtor(ctx);
      const gain = ctx.createGain();
      gain.gain.value = 1.0;
      synth.connect(gain);
      gain.connect(ctx.destination);
      try {
        await synth.soundBankManager.addSoundBank(sf2Buf.slice(0), 'main');
        await synth.isReady;
      } catch (initErr) {
        try {
          synth.disconnect(gain);
          gain.disconnect();
        } catch {
          // ignore
        }
        throw initErr;
      }

      const entry: ContextSynthEntry = {
        synth,
        gain,
        ready: true,
        lastPrograms: new Map(),
        lastVolume: new Map(),
        lastReverb: new Map(),
        lastPan: new Map(),
      };
      contextEntries.set(ctx, entry);
      notifyListeners();
      return entry;
    } catch {
      loadState = 'error';
      notifyListeners();
      return null;
    } finally {
      contextInitPromises.delete(ctx);
    }
  })();

  contextInitPromises.set(ctx, initPromise);
  return initPromise;
}

/**
 * 若对应 AudioContext 的 GS 音色库已就绪且用户为 Pro + GS 模式，则触发异步/同步播放并返回 true；
 * 否则在后台预热加载，并立即返回 false 以便调用方无缝走轻量合成音兜底。
 */
export function tryPlaySoundFontNote(
  ctx: AudioContext,
  opts: {
    channel: number;
    program?: number;
    midi: number;
    velocity?: number;
    startTimeSec: number;
    durationSec: number;
    channelVolume?: number;
    reverbSend?: number;
    pan?: number;
  },
): boolean {
  if (getEffectiveSoundEngineMode() !== 'gs') return false;
  if (!ctx || ctx.state === 'closed') return false;

  const entry = contextEntries.get(ctx);
  if (!entry || !entry.ready) {
    void ensureSoundFontForContext(ctx);
    return false;
  }

  try {
    const ch = Math.max(0, Math.min(15, opts.channel));
    const midi = Math.max(0, Math.min(127, Math.round(opts.midi)));
    const vel = Math.max(1, Math.min(127, Math.round(opts.velocity ?? 100)));
    const startTime = Math.max(ctx.currentTime, opts.startTimeSec);
    const stopTime = startTime + Math.max(0.04, opts.durationSec);
    const noteOnTime = startTime <= ctx.currentTime + 0.015 ? 0 : startTime;

    if (ch !== 9 && typeof opts.program === 'number') {
      const prog = Math.max(0, Math.min(127, Math.round(opts.program)));
      if (entry.lastPrograms.get(ch) !== prog) {
        entry.synth.programChange(ch, prog, { time: noteOnTime });
        entry.lastPrograms.set(ch, prog);
      }
    }

    if (typeof opts.channelVolume === 'number') {
      const volByte = Math.max(0, Math.min(127, Math.round(opts.channelVolume * 127)));
      if (entry.lastVolume.get(ch) !== volByte) {
        entry.synth.controllerChange(ch, 7, volByte, { time: noteOnTime });
        entry.lastVolume.set(ch, volByte);
      }
    }
    if (typeof opts.reverbSend === 'number') {
      const revByte = Math.max(0, Math.min(127, Math.round(opts.reverbSend)));
      if (entry.lastReverb.get(ch) !== revByte) {
        entry.synth.controllerChange(ch, 91, revByte, { time: noteOnTime });
        entry.lastReverb.set(ch, revByte);
      }
    }
    if (typeof opts.pan === 'number') {
      const panByte = Math.max(0, Math.min(127, Math.round(opts.pan)));
      if (entry.lastPan.get(ch) !== panByte) {
        entry.synth.controllerChange(ch, 10, panByte, { time: noteOnTime });
        entry.lastPan.set(ch, panByte);
      }
    }

    entry.synth.noteOn(ch, midi, vel, { time: noteOnTime });
    entry.synth.noteOff(ch, midi, { time: stopTime });
    return true;
  } catch (err) {
    recordDiagnosticEvent('WARN', 'soundfont-play', err instanceof Error ? err.message : String(err));
    return false;
  }
}

export function stopSoundFontAll(ctx?: AudioContext | null): void {
  if (!ctx) return;
  const entry = contextEntries.get(ctx);
  if (!entry?.ready) return;
  try {
    entry.synth.stopAll(false);
  } catch {
    // ignore
  }
}

/**
 * 纯 CPU 离线渲染 MIDI 事件为立体声 PCM，用于 Jam + 录音混缩导出（避开 OfflineAudioContext Worklet 限制）。
 */
export async function renderOfflineSoundFontEvents(
  events: OfflineMidiEvent[],
  totalDurationSec: number,
  sampleRate = 44100,
): Promise<[Float32Array, Float32Array] | null> {
  if (getEffectiveSoundEngineMode() !== 'gs') return null;
  if (!Array.isArray(events) || !Number.isFinite(totalDurationSec) || totalDurationSec <= 0) {
    return null;
  }
  const safeDurationSec = Math.max(0.05, Math.min(600, totalDurationSec));
  const safeSampleRate = Math.max(8000, Math.min(96000, Math.round(Number.isFinite(sampleRate) ? sampleRate : 44100)));
  const sf2Buf = await loadGeneralUserSf2Buffer();
  if (!sf2Buf) return null;

  try {
    const { SoundBankLoader, SpessaSynthProcessor: ProcessorCtor } = await import(
      'spessasynth_core'
    );
    if (!cachedParsedSoundBank) {
      cachedParsedSoundBank = SoundBankLoader.fromArrayBuffer(sf2Buf.slice(0));
    }
    const processor = new ProcessorCtor(safeSampleRate);
    processor.soundBankManager.addSoundBank(cachedParsedSoundBank, 'main');
    await processor.ready;

    const totalFrames = Math.max(1, Math.ceil(safeDurationSec * safeSampleRate));
    const left = new Float32Array(totalFrames);
    const right = new Float32Array(totalFrames);

    const sorted = events
      .filter((ev) => ev && Number.isFinite(ev.timeSec))
      .sort((a, b) => a.timeSec - b.timeSec);
    let eventIdx = 0;
    const blockSize = 128;

    for (let frame = 0; frame < totalFrames; frame += blockSize) {
      const currentSec = frame / safeSampleRate;
      while (eventIdx < sorted.length && sorted[eventIdx].timeSec <= currentSec) {
        const ev = sorted[eventIdx++];
        if (ev.type === 'program') {
          processor.programChange(ev.channel, ev.a);
        } else if (ev.type === 'cc') {
          processor.controllerChange(
            ev.channel,
            ev.a as Parameters<SpessaSynthProcessor['controllerChange']>[1],
            ev.b,
          );
        } else if (ev.type === 'noteOn') {
          processor.noteOn(ev.channel, ev.a, ev.b);
        } else if (ev.type === 'noteOff') {
          processor.noteOff(ev.channel, ev.a);
        }
      }

      const count = Math.min(blockSize, totalFrames - frame);
      processor.process(left, right, frame, count);
    }

    return [left, right];
  } catch {
    return null;
  }
}
