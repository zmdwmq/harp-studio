import { applyMidSideVocalCut } from '../core/vocalCut';
import { estimateBpmFromPcm } from '../core/metronomePresets';
import { isTauriRuntime } from '../adapters/platformAdapter';
import { dspProcessBackingPitchTempoRust } from '../adapters/tauriDspBridge';

export type BackingPitchEngineStatus = 'idle' | 'rendering' | 'ready' | 'realtime' | 'error';

const HQ_PITCH_ENGINE_STORAGE_KEY = 'harpstudio_hq_pitch_engine_v1';

export function needsBackingPitchTempo(tempoRate: number, pitchSemitones: number): boolean {
  return Math.abs(tempoRate - 1) > 0.002 || Math.abs(pitchSemitones) > 0.01;
}

function loadInitialHqEnabled(): boolean {
  try {
    const raw = localStorage.getItem(HQ_PITCH_ENGINE_STORAGE_KEY);
    if (raw === '0') return false;
    if (raw === '1') return true;
  } catch {
    // ignore
  }
  return isTauriRuntime();
}

/**
 * 伴奏预处理与缓存管线（统一管理原始伴奏缓冲、消原唱缓存与 Rust 高音质移调变速缓存）
 */
export class BackingProcessor {
  private backingBuffer: AudioBuffer | null = null;
  private vocalCutStrength = 0;
  private vocalCutCache: {
    source: AudioBuffer;
    strength: number;
    buffer: AudioBuffer;
  } | null = null;

  private hqEnabled = loadInitialHqEnabled();
  private hqStatus: BackingPitchEngineStatus = 'idle';
  private hqCache: {
    source: AudioBuffer;
    vocalCut: number;
    tempoRate: number;
    pitchSemitones: number;
    buffer: AudioBuffer;
  } | null = null;
  private jobCounter = 0;
  private onStatusChange: ((status: BackingPitchEngineStatus) => void) | null = null;

  private setStatus(next: BackingPitchEngineStatus): void {
    if (this.hqStatus === next) return;
    this.hqStatus = next;
    this.onStatusChange?.(next);
  }

  setOnStatusChange(cb: ((status: BackingPitchEngineStatus) => void) | null): void {
    this.onStatusChange = cb;
  }

  getStatus(): BackingPitchEngineStatus {
    return this.hqStatus;
  }

  isHqEnabled(): boolean {
    return this.hqEnabled;
  }

  setHqEnabled(enabled: boolean): void {
    this.hqEnabled = enabled;
    try {
      localStorage.setItem(HQ_PITCH_ENGINE_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore
    }
    if (!enabled) {
      this.jobCounter++;
      this.setStatus('realtime');
    } else {
      this.setStatus(this.hqCache ? 'ready' : 'idle');
    }
  }

  setBackingBuffer(buf: AudioBuffer | null): void {
    this.backingBuffer = buf;
    this.vocalCutCache = null;
    this.hqCache = null;
    this.jobCounter++;
    this.setStatus('idle');
  }

  getRawBuffer(): AudioBuffer | null {
    return this.backingBuffer;
  }

  isStereo(): boolean {
    return (this.backingBuffer?.numberOfChannels ?? 0) >= 2;
  }

  getVocalCut(): number {
    return this.vocalCutStrength;
  }

  /** 更新消原唱强度，返回是否发生变化 */
  setVocalCut(strength: number): boolean {
    const clamped = Math.max(0, Math.min(1, Number(strength.toFixed(2))));
    if (Math.abs(clamped - this.vocalCutStrength) < 0.001) return false;
    this.vocalCutStrength = clamped;
    this.hqCache = null;
    this.jobCounter++;
    if (this.hqStatus === 'ready' || this.hqStatus === 'rendering') {
      this.setStatus('idle');
    }
    return true;
  }

  clearCache(): void {
    this.vocalCutCache = null;
    this.hqCache = null;
    this.jobCounter++;
    this.setStatus('idle');
  }

  getCacheMemoryBytes(): {
    rawBytes: number;
    vocalCutBytes: number;
    hqBytes: number;
    totalBytes: number;
  } {
    const bufferBytes = (buf: AudioBuffer | null | undefined) =>
      buf ? buf.length * Math.max(1, buf.numberOfChannels) * 4 : 0;
    const rawBytes = bufferBytes(this.backingBuffer);
    const vocalCutBytes = bufferBytes(this.vocalCutCache?.buffer);
    const hqBytes = bufferBytes(this.hqCache?.buffer);
    return {
      rawBytes,
      vocalCutBytes,
      hqBytes,
      totalBytes: rawBytes + vocalCutBytes + hqBytes,
    };
  }

  getEffectiveBuffer(createCtx: () => BaseAudioContext): AudioBuffer | null {
    if (!this.backingBuffer) return null;
    if (this.vocalCutStrength <= 0.001 || this.backingBuffer.numberOfChannels < 2) {
      return this.backingBuffer;
    }
    if (
      this.vocalCutCache &&
      this.vocalCutCache.source === this.backingBuffer &&
      Math.abs(this.vocalCutCache.strength - this.vocalCutStrength) < 0.001
    ) {
      return this.vocalCutCache.buffer;
    }
    const ctx = createCtx();
    const { left, right } = applyMidSideVocalCut(
      this.backingBuffer.getChannelData(0),
      this.backingBuffer.getChannelData(1),
      this.backingBuffer.sampleRate,
      { strength: this.vocalCutStrength }
    );
    const out = ctx.createBuffer(2, this.backingBuffer.length, this.backingBuffer.sampleRate);
    out.copyToChannel(new Float32Array(left), 0);
    out.copyToChannel(new Float32Array(right), 1);
    this.vocalCutCache = {
      source: this.backingBuffer,
      strength: this.vocalCutStrength,
      buffer: out,
    };
    return out;
  }

  getCachedHqBuffer(tempoRate: number, pitchSemitones: number): AudioBuffer | null {
    if (!this.hqEnabled || !this.backingBuffer || !this.hqCache) return null;
    if (
      this.hqCache.source === this.backingBuffer &&
      Math.abs(this.hqCache.vocalCut - this.vocalCutStrength) < 0.001 &&
      Math.abs(this.hqCache.tempoRate - tempoRate) < 0.001 &&
      Math.abs(this.hqCache.pitchSemitones - pitchSemitones) < 0.01
    ) {
      return this.hqCache.buffer;
    }
    return null;
  }

  async renderHqBuffer(
    createCtx: () => BaseAudioContext,
    tempoRate: number,
    pitchSemitones: number
  ): Promise<AudioBuffer | null> {
    if (!this.backingBuffer) {
      this.setStatus('idle');
      return null;
    }
    if (!needsBackingPitchTempo(tempoRate, pitchSemitones)) {
      this.setStatus('idle');
      return null;
    }
    if (!this.hqEnabled || !isTauriRuntime()) {
      this.setStatus('realtime');
      return null;
    }

    const cached = this.getCachedHqBuffer(tempoRate, pitchSemitones);
    if (cached) {
      this.setStatus('ready');
      return cached;
    }

    const baseBuffer = this.getEffectiveBuffer(createCtx);
    if (!baseBuffer) return null;

    const myJob = ++this.jobCounter;
    const sourceSnapshot = this.backingBuffer;
    const vocalCutSnapshot = this.vocalCutStrength;
    this.setStatus('rendering');

    const chCount = Math.min(2, baseBuffer.numberOfChannels);
    const channels: Float32Array[] = [];
    for (let c = 0; c < chCount; c++) {
      channels.push(baseBuffer.getChannelData(c));
    }

    try {
      const processed = await dspProcessBackingPitchTempoRust(
        channels,
        baseBuffer.sampleRate,
        tempoRate,
        pitchSemitones,
        myJob
      );
      if (myJob !== this.jobCounter || this.backingBuffer !== sourceSnapshot) {
        return null;
      }
      if (!processed || processed.length === 0 || processed[0].length === 0) {
        this.setStatus('realtime');
        return null;
      }
      const ctx = createCtx();
      const outBuf = ctx.createBuffer(processed.length, processed[0].length, baseBuffer.sampleRate);
      for (let c = 0; c < processed.length; c++) {
        outBuf.copyToChannel(new Float32Array(processed[c]), c);
      }
      this.hqCache = {
        source: sourceSnapshot,
        vocalCut: vocalCutSnapshot,
        tempoRate,
        pitchSemitones,
        buffer: outBuf,
      };
      this.setStatus('ready');
      return outBuf;
    } catch {
      if (myJob === this.jobCounter) {
        this.setStatus('error');
      }
      return null;
    }
  }

  estimateBpm(): number | null {
    if (!this.backingBuffer) return null;
    const ch = this.backingBuffer.getChannelData(0);
    return estimateBpmFromPcm(ch, this.backingBuffer.sampleRate);
  }
}
