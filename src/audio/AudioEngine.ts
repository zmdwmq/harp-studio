import { BUILTIN_DSP_PRESETS, BUILTIN_PRESET_LIST, DspPreset, DspPresetId } from '../core/dspPresets';
import {
  ChromaticTunerResult,
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  detectChromaticNote,
  matchFrequencyToHarmonica,
} from '../core/harmonicaMap';
import { detectPitchYin } from '../core/pitchYin';
import { DetectedKeyResult, detectBackingKey } from '../core/keyDetector';
import { SmartMasterResult, analyzeTrackForMastering, detectAudioTakes } from '../core/audioAnalysis';
import {
  applySpectralNoiseReduction,
  estimateNoiseProfile,
  estimateNoiseProfileAuto,
} from '../core/spectralNoiseReduction';
import { normalizeAudioChannelsToLufs } from '../core/loudnessNormalizer';
import {
  attenuateBreathSegments,
  compAudioSegments,
  removeClicksDeClicker,
  silenceAudioRegion,
  suppressAirPops,
  trimAudioRegion,
} from '../core/audioEditing';
import { NoiseGateProcessor } from '../core/noiseGate';
import { encodeWav } from '../core/wavEncoder';
import { encodeMp3 } from '../core/mp3Encoder';
import {
  HarpProjectFile,
  audioBufferToWavBase64,
  base64ToArrayBuffer,
} from '../core/projectSerializer';
import { DspChainHandle, createDspChain } from './DspChain';
import { isTauriRuntime } from '../adapters/platformAdapter';
import {
  NativeMeterFrame,
  WasapiDeviceEntry,
  dspDenoiseChannelRust,
  dspEncodeFlacRust,
  dspEstimateNoiseProfileAutoRust,
  dspEstimateNoiseProfileRust,
  dspNormalizeLufsRust,
  wasapiListInputDevices,
  wasapiListOutputDevices,
  wasapiPlayTestTone,
  wasapiPollMeterFrame,
  wasapiStartCapture,
  wasapiStartRecording,
  wasapiStopCapture,
  wasapiStopRecording,
} from '../adapters/tauriDspBridge';
import { Metronome, MetronomeSound, MetronomeSubdivision } from './Metronome';
import { applyTrackFadeEnvelope, renderOfflineMix } from './mixRenderer';
import { createRecorderWorkletNode, ensureRecorderWorklet } from './recorderWorklet';
import {
  createPitchShifterNode,
  ensurePitchShifterWorklet,
  updatePitchShifterParams,
} from './pitchShifterWorklet';

export type { MetronomeSound, MetronomeSubdivision };
export type AudioEngineState = 'idle' | 'ready' | 'recording' | 'error';

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export interface AudioOutputDevice {
  deviceId: string;
  label: string;
}

export interface MeterAndPitchFrame {
  rms: number;
  peak: number;
  clipping: boolean;
  pitchHz: number | null;
  confidence: number;
  match: PitchMatchResult | null;
  tuner: ChromaticTunerResult | null;
}

export interface BackingTrackInfo {
  name: string;
  durationSec: number;
  sampleRate: number;
  peaks: number[];
  detectedKey?: DetectedKeyResult | null;
}

export interface HarpTrackMeta {
  id: string;
  name: string;
  presetId: DspPresetId;
  volume: number;
  pan?: number;
  muted: boolean;
  solo: boolean;
  offsetMs: number;
  fadeInMs: number;
  fadeOutMs: number;
  durationSec: number;
  peaks: number[];
}

interface InternalHarpTrack extends HarpTrackMeta {
  buffer: AudioBuffer;
}

/** 计算波形缩略图峰值数组 */
function computeWaveformPeaks(buffer: AudioBuffer, bars = 220): number[] {
  const ch0 = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(ch0.length / bars));
  const peaks: number[] = [];
  for (let i = 0; i < bars; i++) {
    let max = 0;
    const start = i * step;
    const end = Math.min(ch0.length, start + step);
    for (let j = start; j < end; j++) {
      const v = Math.abs(ch0[j]);
      if (v > max) max = v;
    }
    peaks.push(max);
  }
  return peaks;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private monitorGain: GainNode | null = null;
  private recorderNode: AudioNode | null = null;
  private dspHandle: DspChainHandle | null = null;

  private readonly metronome = new Metronome();
  private readonly noiseGate = new NoiseGateProcessor();

  // 伴奏与多轨状态
  private backingTrackName = '';
  private backingBuffer: AudioBuffer | null = null;
  private backingSource: AudioBufferSourceNode | null = null;
  private backingPitchNode: AudioWorkletNode | null = null;
  private backingGain: GainNode | null = null;
  private activeTrackSources: AudioBufferSourceNode[] = [];
  private onPlaybackEndedCallback: (() => void) | null = null;

  private isPlaying = false;
  private playStartCtxTime = 0;
  private playOffsetSec = 0;

  private isRecording = false;
  private isCalibrating = false;
  private recordingWithPlayAlong = false;
  private latencyCompensationMs = 0;
  private recordedChunks: Float32Array[] = [];
  private calibratingChunks: Float32Array[] = [];
  private tracks: InternalHarpTrack[] = [];
  private trackSeq = 1;
  private undoStack: InternalHarpTrack[][] = [];
  private redoStack: InternalHarpTrack[][] = [];

  // 可调参数
  private presetRegistry: Map<string, DspPreset> = new Map(
    BUILTIN_PRESET_LIST.map((p) => [p.id, p])
  );
  private activePreset: DspPreset = { ...BUILTIN_DSP_PRESETS.bright_folk };
  private monitorEnabled = false;
  private backingVolume = 0.75;
  private tempoRate = 1.0;
  private pitchSemitones = 0;
  private loopEnabled = false;
  private loopA = 0;
  private loopB = 0;

  // 口琴识别配置
  private harmonicaType: HarmonicaType = 'diatonic10';
  private harmonicaKey: HarmonicaKey = 'C';
  private diatonicTuning: DiatonicTuning = 'richter';
  private chromaticTuning: ChromaticTuning = 'solo';
  private customTuningHolesC: HarmonicaHole[] | undefined = undefined;
  private a4Hz = 440;
  private smoothedPitchHz: number | null = null;
  private lastError: string | null = null;
  private noiseProfile: Float32Array | null = null;
  private exportLoudnessNormalize = true;
  private audioBackend: 'webaudio' | 'wasapi' = 'webaudio';
  private wasapiPollTimer: number | null = null;
  private latestWasapiFrame: NativeMeterFrame | null = null;

  getState(): AudioEngineState {
    if (this.lastError) return 'error';
    if (this.isRecording) return 'recording';
    if (this.ctx) return 'ready';
    return 'idle';
  }

  getLastError(): string | null {
    return this.lastError;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        this.backingGain = this.ctx.createGain();
        this.backingGain.gain.value = this.backingVolume;
        this.backingGain.connect(this.ctx.destination);
        void ensurePitchShifterWorklet(this.ctx);
        void ensureRecorderWorklet(this.ctx);
        this.lastError = null;
      } catch (err) {
        this.lastError = err instanceof Error ? err.message : String(err);
        throw err;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  async listInputDevices(): Promise<AudioInputDevice[]> {
    try {
      const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      tempStream.getTracks().forEach((t) => t.stop());
    } catch {
      // 忽略权限拒绝，仍尝试枚举
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'audioinput')
      .map((d, i) => ({
        deviceId: d.deviceId,
        label: d.label || `Mic ${i + 1}`,
      }));
  }

  async listOutputDevices(): Promise<AudioOutputDevice[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'audiooutput')
      .map((d, i) => ({
        deviceId: d.deviceId,
        label: d.label || `Speaker ${i + 1}`,
      }));
  }

  async setOutputDevice(deviceId: string): Promise<boolean> {
    const ctx = this.ensureContext() as AudioContext & {
      setSinkId?: (sinkId: string) => Promise<void>;
    };
    if (typeof ctx.setSinkId !== 'function') return false;
    try {
      await ctx.setSinkId(deviceId || '');
      return true;
    } catch {
      return false;
    }
  }

  /** 播放一段柔和的测试提示音，用于验证输出设备并唤醒 Windows 音量合成器会话 */
  async playTestTone(): Promise<void> {
    if (isTauriRuntime()) {
      try {
        await wasapiPlayTestTone();
        return;
      } catch {
        // 回退到 WebAudio 测试音
      }
    }
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(659.25, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  setAudioBackend(backend: 'webaudio' | 'wasapi'): void {
    this.audioBackend = backend;
  }

  getAudioBackend(): 'webaudio' | 'wasapi' {
    return this.audioBackend;
  }

  async startMic(deviceId?: string): Promise<void> {
    this.stopMic();
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (this.audioBackend === 'wasapi' && isTauriRuntime()) {
      await wasapiStartCapture(deviceId);
      this.wasapiPollTimer = window.setInterval(() => {
        void wasapiPollMeterFrame()
          .then((frame) => {
            this.latestWasapiFrame = frame;
          })
          .catch(() => {
            // ignore poll error
          });
      }, 25);
      return;
    }
    const workletReady = await ensureRecorderWorklet(ctx);

    this.micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    this.micSource = ctx.createMediaStreamSource(this.micStream);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;

    this.monitorGain = ctx.createGain();
    this.monitorGain.gain.value = this.monitorEnabled ? 1.0 : 0;

    this.dspHandle = createDspChain(ctx, this.activePreset);

    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;

    const workletRec = workletReady
      ? createRecorderWorkletNode(ctx, (samples) => {
          if (this.isCalibrating) {
            this.calibratingChunks.push(samples);
          } else if (this.isRecording) {
            this.recordedChunks.push(this.noiseGate.process(samples, ctx.sampleRate));
          }
        })
      : null;

    if (workletRec) {
      this.recorderNode = workletRec;
    } else {
      const legacyNode = ctx.createScriptProcessor(2048, 1, 1);
      legacyNode.onaudioprocess = (e) => {
        if (this.isCalibrating) {
          this.calibratingChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        } else if (this.isRecording) {
          const raw = new Float32Array(e.inputBuffer.getChannelData(0));
          this.recordedChunks.push(this.noiseGate.process(raw, ctx.sampleRate));
        }
      };
      this.recorderNode = legacyNode;
    }

    this.micSource.connect(this.analyser);
    this.micSource.connect(this.recorderNode);
    this.recorderNode.connect(silentGain);
    silentGain.connect(ctx.destination);

    this.micSource.connect(this.dspHandle.input);
    this.dspHandle.output.connect(this.monitorGain);
    this.monitorGain.connect(ctx.destination);
  }

  stopMic(): void {
    if (this.wasapiPollTimer !== null) {
      window.clearInterval(this.wasapiPollTimer);
      this.wasapiPollTimer = null;
    }
    this.latestWasapiFrame = null;
    if (isTauriRuntime()) {
      void wasapiStopCapture();
    }
    this.recorderNode?.disconnect();
    this.micSource?.disconnect();
    this.analyser?.disconnect();
    this.monitorGain?.disconnect();
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.recorderNode = null;
    this.micSource = null;
    this.analyser = null;
    this.monitorGain = null;
    this.micStream = null;
    this.dspHandle = null;
  }

  registerCustomPresets(customs: DspPreset[]): void {
    this.presetRegistry = new Map(BUILTIN_PRESET_LIST.map((p) => [p.id, p]));
    for (const c of customs) {
      this.presetRegistry.set(c.id, c);
    }
  }

  getPresetById(id: DspPresetId): DspPreset {
    return this.presetRegistry.get(id) ?? BUILTIN_DSP_PRESETS.bright_folk;
  }

  setPreset(id: DspPresetId): void {
    this.applyCustomDspParams(this.getPresetById(id));
  }

  applyCustomDspParams(p: DspPreset): void {
    this.activePreset = { ...p };
    if (this.dspHandle && this.ctx) {
      this.dspHandle.applyParams(this.ctx, p);
    }
  }

  setMonitorEnabled(enabled: boolean): void {
    this.monitorEnabled = enabled;
    if (this.monitorGain) {
      this.monitorGain.gain.value = enabled ? 1.0 : 0;
    }
  }

  setHarmonicaConfig(
    type: HarmonicaType,
    key: HarmonicaKey,
    tuning: DiatonicTuning = 'richter',
    chromaticTuning: ChromaticTuning = 'solo',
    customHolesC?: HarmonicaHole[]
  ): void {
    this.harmonicaType = type;
    this.harmonicaKey = key;
    this.diatonicTuning = tuning;
    this.chromaticTuning = chromaticTuning;
    this.customTuningHolesC = customHolesC;
    this.smoothedPitchHz = null;
  }

  setA4Reference(hz: number): void {
    this.a4Hz = hz;
  }

  setOnBeatCallback(cb: ((beat: number) => void) | null): void {
    this.metronome.setOnBeatCallback(cb);
  }

  setOnPlaybackEndedCallback(cb: (() => void) | null): void {
    this.onPlaybackEndedCallback = cb;
  }

  setMetronomeConfig(opts: {
    enabled?: boolean;
    bpm?: number;
    beatsPerBar?: number;
    subdivision?: MetronomeSubdivision;
    sound?: MetronomeSound;
    volume?: number;
  }): void {
    this.metronome.configure(() => this.ensureContext(), opts);
  }

  setLatencyCompensationMs(ms: number): void {
    this.latencyCompensationMs = Math.max(-500, Math.min(500, Math.round(ms)));
  }

  setNoiseGateConfig(enabled: boolean, thresholdDb: number): void {
    this.noiseGate.configure(enabled, thresholdDb);
  }

  getLatencyCompensationMs(): number {
    return this.latencyCompensationMs;
  }

  startCountIn(
    opts: {
      bpm?: number;
      beatsPerBar?: number;
      sound?: MetronomeSound;
      volume?: number;
    },
    onBeat: (beatIndex: number, totalBeats: number) => void,
    onComplete: () => void
  ): () => void {
    return this.metronome.scheduleCountIn(() => this.ensureContext(), opts, onBeat, onComplete);
  }

  /**
   * 录音往返延迟一键校准：
   * 通过扬声器发出 3 次短促脉冲，同时麦克风采集回环信号，计算往返延迟中位数（ms）。
   */
  async measureLoopbackLatencyMs(): Promise<{
    ok: boolean;
    latencyMs?: number;
    reason?: 'no_mic' | 'no_signal';
  }> {
    if (!this.micStream || !this.ctx) {
      return { ok: false, reason: 'no_mic' };
    }
    const ctx = this.ctx;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    this.calibratingChunks = [];
    this.isCalibrating = true;
    const t0 = ctx.currentTime + 0.18;
    const clickOffsetsSec = [0, 0.42, 0.84];

    try {
      for (const dt of clickOffsetsSec) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1600, t0 + dt);
        gain.gain.setValueAtTime(0.001, t0 + dt);
        gain.gain.linearRampToValueAtTime(0.65, t0 + dt + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.018);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0 + dt);
        osc.stop(t0 + dt + 0.02);
      }

      await new Promise((resolve) => window.setTimeout(resolve, 1450));
    } finally {
      this.isCalibrating = false;
    }

    const totalLen = this.calibratingChunks.reduce((acc, c) => acc + c.length, 0);
    if (totalLen === 0) return { ok: false, reason: 'no_signal' };

    const merged = new Float32Array(totalLen);
    let pos = 0;
    for (const chunk of this.calibratingChunks) {
      merged.set(chunk, pos);
      pos += chunk.length;
    }
    this.calibratingChunks = [];

    const sr = ctx.sampleRate;
    const noiseSamples = Math.min(merged.length, Math.floor(sr * 0.12));
    let noisePeak = 0;
    for (let i = 0; i < noiseSamples; i++) {
      const v = Math.abs(merged[i]);
      if (v > noisePeak) noisePeak = v;
    }
    const threshold = Math.max(noisePeak * 3.5, 0.03);

    const measuredList: number[] = [];
    const searchLen = Math.floor(sr * 0.32);
    for (const dt of clickOffsetsSec) {
      const emitIdx = Math.floor((0.18 + dt) * sr);
      const endIdx = Math.min(merged.length, emitIdx + searchLen);
      for (let i = emitIdx; i < endIdx; i++) {
        if (Math.abs(merged[i]) >= threshold) {
          const delayMs = ((i - emitIdx) / sr) * 1000;
          if (delayMs >= 4 && delayMs <= 300) {
            measuredList.push(delayMs);
          }
          break;
        }
      }
    }

    if (measuredList.length === 0) {
      return { ok: false, reason: 'no_signal' };
    }
    measuredList.sort((a, b) => a - b);
    const median = Math.round(measuredList[Math.floor(measuredList.length / 2)]);
    this.setLatencyCompensationMs(median);
    return { ok: true, latencyMs: median };
  }

  setBackingVolume(vol: number): void {
    this.backingVolume = vol;
    if (this.backingGain) this.backingGain.gain.value = vol;
  }

  setTempoAndPitch(tempo: number, semitones: number): void {
    if (this.isPlaying && this.ctx) {
      const elapsed = (this.ctx.currentTime - this.playStartCtxTime) * this.tempoRate;
      this.playOffsetSec += elapsed;
      this.playStartCtxTime = this.ctx.currentTime;
    }
    this.tempoRate = tempo;
    this.pitchSemitones = semitones;
    if (this.backingSource) {
      this.backingSource.playbackRate.value = tempo;
      if (this.backingPitchNode) {
        this.backingSource.detune.value = 0;
        updatePitchShifterParams(this.backingPitchNode, tempo, semitones);
      } else {
        this.backingSource.detune.value = semitones * 100;
      }
    }
  }

  setLoop(enabled: boolean, aSec: number, bSec: number): void {
    this.loopEnabled = enabled;
    this.loopA = aSec;
    this.loopB = bSec;
    if (this.backingSource) {
      this.backingSource.loop = enabled && bSec > aSec + 0.2;
      this.backingSource.loopStart = aSec;
      this.backingSource.loopEnd = bSec;
    }
  }

  async loadBackingTrack(name: string, arrayBuffer: ArrayBuffer): Promise<BackingTrackInfo> {
    this.stopPlayback();
    const ctx = this.ensureContext();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    this.backingTrackName = name;
    this.backingBuffer = decoded;
    this.playOffsetSec = 0;
    this.loopA = 0;
    this.loopB = decoded.duration;
    return {
      name,
      durationSec: decoded.duration,
      sampleRate: decoded.sampleRate,
      peaks: computeWaveformPeaks(decoded, 220),
      detectedKey: detectBackingKey(decoded.getChannelData(0), decoded.sampleRate, this.a4Hz),
    };
  }

  private getAudibleTracks(): InternalHarpTrack[] {
    const anySolo = this.tracks.some((t) => t.solo);
    return this.tracks.filter((t) => (anySolo ? t.solo : !t.muted));
  }

  startPlayback(fromSec?: number, includeTracks = false): void {
    const ctx = this.ensureContext();
    this.stopPlayback(false);

    const startOffset = fromSec ?? this.playOffsetSec;
    this.playOffsetSec = startOffset;
    this.playStartCtxTime = ctx.currentTime;
    this.isPlaying = true;

    let remainingNonLoopSources = 0;
    const handleSourceEnded = () => {
      remainingNonLoopSources = Math.max(0, remainingNonLoopSources - 1);
      if (this.isPlaying && remainingNonLoopSources === 0 && !this.loopEnabled) {
        this.isPlaying = false;
        this.playOffsetSec = 0;
        this.onPlaybackEndedCallback?.();
      }
    };

    if (this.backingBuffer && this.backingGain) {
      const src = ctx.createBufferSource();
      src.buffer = this.backingBuffer;
      src.playbackRate.value = this.tempoRate;
      const pitchNode = createPitchShifterNode(ctx, this.tempoRate, this.pitchSemitones);
      if (pitchNode) {
        src.detune.value = 0;
        src.connect(pitchNode);
        pitchNode.connect(this.backingGain);
        this.backingPitchNode = pitchNode;
      } else {
        src.detune.value = this.pitchSemitones * 100;
        src.connect(this.backingGain);
      }
      if (this.loopEnabled && this.loopB > this.loopA + 0.2) {
        src.loop = true;
        src.loopStart = this.loopA;
        src.loopEnd = this.loopB;
      } else {
        remainingNonLoopSources++;
        src.onended = handleSourceEnded;
      }
      src.start(0, Math.min(startOffset, Math.max(0, this.backingBuffer.duration - 0.05)));
      this.backingSource = src;
    }

    if (includeTracks) {
      const audible = this.getAudibleTracks();
      for (const track of audible) {
        const trackOffsetSec = (track.offsetMs ?? 0) / 1000;
        const relStart = trackOffsetSec - startOffset;
        const whenOffset = relStart >= 0 ? relStart : 0;
        const bufOffset = relStart < 0 ? -relStart : 0;
        if (bufOffset >= track.buffer.duration) continue;

        const tSrc = ctx.createBufferSource();
        tSrc.buffer = track.buffer;
        const dsp = createDspChain(ctx, this.getPresetById(track.presetId));
        const tGain = ctx.createGain();
        const startAt = ctx.currentTime + whenOffset;
        const playDur = track.buffer.duration - bufOffset;
        applyTrackFadeEnvelope(
          tGain.gain,
          startAt,
          track.volume,
          playDur,
          track.fadeInMs ?? 0,
          track.fadeOutMs ?? 0
        );
        tSrc.connect(dsp.input);
        dsp.output.connect(tGain);
        if (typeof ctx.createStereoPanner === 'function') {
          const panner = ctx.createStereoPanner();
          panner.pan.value = Math.max(-1, Math.min(1, track.pan ?? 0));
          tGain.connect(panner);
          panner.connect(ctx.destination);
        } else {
          tGain.connect(ctx.destination);
        }
        remainingNonLoopSources++;
        tSrc.onended = handleSourceEnded;
        tSrc.start(startAt, bufOffset);
        this.activeTrackSources.push(tSrc);
      }
    }

    if (remainingNonLoopSources === 0 && !this.loopEnabled) {
      this.isPlaying = false;
      this.onPlaybackEndedCallback?.();
    }
  }

  stopPlayback(resetOffset = true): void {
    if (this.isPlaying && this.ctx) {
      const elapsed = (this.ctx.currentTime - this.playStartCtxTime) * this.tempoRate;
      this.playOffsetSec = resetOffset ? 0 : this.playOffsetSec + elapsed;
    }
    this.isPlaying = false;
    if (this.backingSource) {
      this.backingSource.onended = null;
      try {
        this.backingSource.stop();
      } catch {
        // ignore
      }
      this.backingSource.disconnect();
      this.backingSource = null;
    }
    this.backingPitchNode?.disconnect();
    this.backingPitchNode = null;

    for (const s of this.activeTrackSources) {
      s.onended = null;
      try {
        s.stop();
      } catch {
        // ignore
      }
      s.disconnect();
    }
    this.activeTrackSources = [];
  }

  getCurrentPlayTimeSec(): number {
    if (!this.isPlaying || !this.ctx) return this.playOffsetSec;
    const elapsed = (this.ctx.currentTime - this.playStartCtxTime) * this.tempoRate;
    let pos = this.playOffsetSec + elapsed;
    if (this.loopEnabled && this.loopB > this.loopA + 0.2 && pos >= this.loopB) {
      const span = this.loopB - this.loopA;
      pos = this.loopA + ((pos - this.loopA) % span);
    }
    return pos;
  }

  startRecording(withPlayAlong: boolean): void {
    this.ensureContext();
    this.recordedChunks = [];
    this.noiseGate.reset();
    this.recordingWithPlayAlong = withPlayAlong;
    this.isRecording = true;
    if (this.audioBackend === 'wasapi' && isTauriRuntime()) {
      void wasapiStartRecording();
    }
    if (withPlayAlong && (this.backingBuffer || this.tracks.length > 0)) {
      this.startPlayback(0, true);
    }
  }

  async stopRecordingAuto(): Promise<HarpTrackMeta | null> {
    if (this.audioBackend === 'wasapi' && isTauriRuntime()) {
      this.isRecording = false;
      this.stopPlayback(true);
      const list = await this.stopNativeWasapiRecordingAndAddTrack();
      return list && list.length > 0 ? list[list.length - 1] : null;
    }
    return this.stopRecording();
  }

  stopRecording(): HarpTrackMeta | null {
    this.isRecording = false;
    this.stopPlayback(true);
    const ctx = this.ensureContext();

    const totalLen = this.recordedChunks.reduce((acc, c) => acc + c.length, 0);
    if (totalLen === 0) return null;

    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const chunk of this.recordedChunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const buf = ctx.createBuffer(1, totalLen, ctx.sampleRate);
    buf.copyToChannel(merged, 0);

    const trackNum = this.trackSeq++;
    const autoOffsetMs =
      this.recordingWithPlayAlong && this.latencyCompensationMs !== 0
        ? -this.latencyCompensationMs
        : 0;
    const newTrack: InternalHarpTrack = {
      id: `track-${Date.now()}-${trackNum}`,
      name: `Track ${trackNum}`,
      presetId: this.activePreset.id,
      volume: 1.0,
      muted: false,
      solo: false,
      offsetMs: autoOffsetMs,
      fadeInMs: 15,
      fadeOutMs: 30,
      durationSec: buf.duration,
      peaks: computeWaveformPeaks(buf, 80),
      buffer: buf,
    };
    this.tracks.push(newTrack);
    return this.toMeta(newTrack);
  }

  private toMeta(t: InternalHarpTrack): HarpTrackMeta {
    return {
      id: t.id,
      name: t.name,
      presetId: t.presetId,
      volume: t.volume,
      pan: t.pan ?? 0,
      muted: t.muted,
      solo: t.solo,
      offsetMs: t.offsetMs,
      fadeInMs: t.fadeInMs,
      fadeOutMs: t.fadeOutMs,
      durationSec: t.durationSec,
      peaks: t.peaks,
    };
  }

  getTracks(): HarpTrackMeta[] {
    return this.tracks.map((t) => this.toMeta(t));
  }

  async importTrackFromFile(name: string, arrayBuffer: ArrayBuffer): Promise<HarpTrackMeta> {
    const ctx = this.ensureContext();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const trackNum = this.trackSeq++;
    const cleanName = name.replace(/\.[^.]+$/, '') || `Track ${trackNum}`;
    const newTrack: InternalHarpTrack = {
      id: `track-${Date.now()}-${trackNum}`,
      name: cleanName,
      presetId: 'dry',
      volume: 1.0,
      muted: false,
      solo: false,
      offsetMs: 0,
      fadeInMs: 0,
      fadeOutMs: 0,
      durationSec: decoded.duration,
      peaks: computeWaveformPeaks(decoded, 80),
      buffer: decoded,
    };
    this.tracks.push(newTrack);
    return this.toMeta(newTrack);
  }

  updateTrack(
    id: string,
    patch: Partial<
      Pick<
        HarpTrackMeta,
        'name' | 'presetId' | 'volume' | 'pan' | 'muted' | 'solo' | 'offsetMs' | 'fadeInMs' | 'fadeOutMs'
      >
    >
  ): HarpTrackMeta[] {
    const target = this.tracks.find((t) => t.id === id);
    if (target) Object.assign(target, patch);
    return this.getTracks();
  }

  private cloneTrackSnapshot(): InternalHarpTrack[] {
    return this.tracks.map((t) => ({ ...t, peaks: [...t.peaks] }));
  }

  private pushTrackUndoSnapshot(): void {
    this.undoStack.push(this.cloneTrackSnapshot());
    if (this.undoStack.length > 15) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undoTrackEdit(): HarpTrackMeta[] | null {
    const prev = this.undoStack.pop();
    if (!prev) return null;
    this.redoStack.push(this.cloneTrackSnapshot());
    this.tracks = prev;
    return this.getTracks();
  }

  redoTrackEdit(): HarpTrackMeta[] | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push(this.cloneTrackSnapshot());
    this.tracks = next;
    return this.getTracks();
  }

  deleteTrack(id: string): HarpTrackMeta[] {
    this.pushTrackUndoSnapshot();
    this.tracks = this.tracks.filter((t) => t.id !== id);
    return this.getTracks();
  }

  hasNoiseProfile(): boolean {
    return this.noiseProfile !== null;
  }

  setExportLoudnessNormalize(enabled: boolean): void {
    this.exportLoudnessNormalize = enabled;
  }

  getExportLoudnessNormalize(): boolean {
    return this.exportLoudnessNormalize;
  }

  /** 采样 1.2 秒纯环境底噪用于后续频谱降噪 */
  async captureNoiseProfile(durationMs = 1200): Promise<{ ok: boolean }> {
    if (!this.micStream || this.isRecording || this.isCalibrating) {
      return { ok: false };
    }
    this.calibratingChunks = [];
    this.isCalibrating = true;
    await new Promise((r) => window.setTimeout(r, durationMs));
    this.isCalibrating = false;

    const totalLen = this.calibratingChunks.reduce((acc, c) => acc + c.length, 0);
    if (totalLen < 1024) return { ok: false };

    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const c of this.calibratingChunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    if (isTauriRuntime()) {
      try {
        this.noiseProfile = await dspEstimateNoiseProfileRust(merged);
        return { ok: true };
      } catch {
        // 回退到 TS 实现
      }
    }
    this.noiseProfile = estimateNoiseProfile(merged);
    return { ok: true };
  }

  /** 对单轨执行采样级频谱降噪（优先使用已采样的环境底噪，否则自动提取低能帧估算） */
  async denoiseTrack(
    trackId: string
  ): Promise<{ tracks: HarpTrackMeta[]; usedCapturedProfile: boolean } | null> {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const ctx = this.ensureContext();
    const sr = target.buffer.sampleRate;
    const usedCapturedProfile = this.noiseProfile !== null;
    const useRust = isTauriRuntime();
    const profile =
      this.noiseProfile ??
      (useRust
        ? await dspEstimateNoiseProfileAutoRust(target.buffer.getChannelData(0)).catch(() =>
            estimateNoiseProfileAuto(target.buffer.getChannelData(0))
          )
        : estimateNoiseProfileAuto(target.buffer.getChannelData(0)));

    const outBuf = ctx.createBuffer(target.buffer.numberOfChannels, target.buffer.length, sr);
    for (let c = 0; c < target.buffer.numberOfChannels; c++) {
      const chData = target.buffer.getChannelData(c);
      const denoised = useRust
        ? await dspDenoiseChannelRust(chData, profile).catch(() =>
            applySpectralNoiseReduction(chData, profile)
          )
        : applySpectralNoiseReduction(chData, profile);
      outBuf.copyToChannel(new Float32Array(denoised), c);
    }
    target.buffer = outBuf;
    target.peaks = computeWaveformPeaks(outBuf, 80);
    return { tracks: this.getTracks(), usedCapturedProfile };
  }

  /** 对单轨指定时间区间执行静音（去除换气/喷麦杂音） */
  silenceTrackRegion(trackId: string, startSec: number, endSec: number): HarpTrackMeta[] | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const ctx = this.ensureContext();
    const sr = target.buffer.sampleRate;
    const outBuf = ctx.createBuffer(target.buffer.numberOfChannels, target.buffer.length, sr);
    for (let c = 0; c < target.buffer.numberOfChannels; c++) {
      const processed = silenceAudioRegion(target.buffer.getChannelData(c), sr, startSec, endSec);
      outBuf.copyToChannel(new Float32Array(processed), c);
    }
    target.buffer = outBuf;
    target.peaks = computeWaveformPeaks(outBuf, 80);
    return this.getTracks();
  }

  /** 将单轨裁剪为指定时间区间（保持时间轴对齐） */
  trimTrackRegion(trackId: string, startSec: number, endSec: number): HarpTrackMeta[] | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const ctx = this.ensureContext();
    const sr = target.buffer.sampleRate;
    const firstTrimmed = trimAudioRegion(target.buffer.getChannelData(0), sr, startSec, endSec);
    if (firstTrimmed.length < 64) return this.getTracks();
    const outBuf = ctx.createBuffer(target.buffer.numberOfChannels, firstTrimmed.length, sr);
    outBuf.copyToChannel(new Float32Array(firstTrimmed), 0);
    for (let c = 1; c < target.buffer.numberOfChannels; c++) {
      const chTrimmed = trimAudioRegion(target.buffer.getChannelData(c), sr, startSec, endSec);
      outBuf.copyToChannel(new Float32Array(chTrimmed), c);
    }
    target.buffer = outBuf;
    target.durationSec = outBuf.duration;
    target.offsetMs += Math.round(Math.max(0, startSec) * 1000);
    target.peaks = computeWaveformPeaks(outBuf, 80);
    return this.getTracks();
  }

  /** 对单轨执行瞬态消咔哒（消除半音阶推杆声与口水音尖峰） */
  declickTrack(trackId: string): { tracks: HarpTrackMeta[]; clicksRemoved: number } | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const ctx = this.ensureContext();
    const sr = target.buffer.sampleRate;
    const outBuf = ctx.createBuffer(target.buffer.numberOfChannels, target.buffer.length, sr);
    let totalClicks = 0;
    for (let c = 0; c < target.buffer.numberOfChannels; c++) {
      const res = removeClicksDeClicker(target.buffer.getChannelData(c), sr);
      totalClicks += res.clicksRemoved;
      outBuf.copyToChannel(new Float32Array(res.output), c);
    }
    target.buffer = outBuf;
    target.peaks = computeWaveformPeaks(outBuf, 80);
    return { tracks: this.getTracks(), clicksRemoved: totalClicks };
  }

  /** 试听单轨指定时间区间（应用当前轨音色与音量） */
  previewTrackRegion(trackId: string, startSec: number, endSec: number): void {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return;
    const ctx = this.ensureContext();
    const s = Math.max(0, Math.min(target.durationSec, startSec));
    const e = Math.max(s + 0.05, Math.min(target.durationSec, endSec));
    if (e <= s) return;
    this.stopPlayback(false);
    const src = ctx.createBufferSource();
    src.buffer = target.buffer;
    const gain = ctx.createGain();
    gain.gain.value = target.volume;
    const preset = this.getPresetById(target.presetId);
    const dsp = createDspChain(ctx, preset);
    src.connect(dsp.input);
    dsp.output.connect(gain);
    gain.connect(ctx.destination);
    src.start(0, s, e - s);
    this.activeTrackSources.push(src);
  }

  /** 对单轨执行智能压呼吸声（保留自然感，不生硬截断） */
  debreathTrack(trackId: string): { tracks: HarpTrackMeta[]; breathRegions: number } | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const ctx = this.ensureContext();
    const sr = target.buffer.sampleRate;
    const outBuf = ctx.createBuffer(target.buffer.numberOfChannels, target.buffer.length, sr);
    let totalRegions = 0;
    for (let c = 0; c < target.buffer.numberOfChannels; c++) {
      const res = attenuateBreathSegments(target.buffer.getChannelData(c), sr, 12);
      totalRegions += res.breathRegions;
      outBuf.copyToChannel(new Float32Array(res.output), c);
    }
    target.buffer = outBuf;
    target.peaks = computeWaveformPeaks(outBuf, 80);
    return { tracks: this.getTracks(), breathRegions: totalRegions };
  }

  /** 对单轨执行低频气流防喷麦处理 */
  depopTrack(trackId: string): { tracks: HarpTrackMeta[]; popsSuppressed: number } | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const ctx = this.ensureContext();
    const sr = target.buffer.sampleRate;
    const outBuf = ctx.createBuffer(target.buffer.numberOfChannels, target.buffer.length, sr);
    let totalPops = 0;
    for (let c = 0; c < target.buffer.numberOfChannels; c++) {
      const res = suppressAirPops(target.buffer.getChannelData(c), sr, 10);
      totalPops += res.popsSuppressed;
      outBuf.copyToChannel(new Float32Array(res.output), c);
    }
    target.buffer = outBuf;
    target.peaks = computeWaveformPeaks(outBuf, 80);
    return { tracks: this.getTracks(), popsSuppressed: totalPops };
  }

  /** 多轨试唱精选拼合（Comping）：按选定片段顺序交叉淡入淡出合成为一条新主轨 */
  compTracks(
    selections: { trackId: string; startSec: number; endSec: number }[]
  ): HarpTrackMeta[] | null {
    if (selections.length === 0) return null;
    const resolved = selections
      .map((sel) => ({
        track: this.tracks.find((t) => t.id === sel.trackId),
        startSec: sel.startSec,
        endSec: sel.endSec,
      }))
      .filter((x): x is { track: InternalHarpTrack; startSec: number; endSec: number } =>
        Boolean(x.track && x.endSec > x.startSec + 0.02)
      );
    if (resolved.length === 0) return null;

    this.pushTrackUndoSnapshot();
    const ctx = this.ensureContext();
    const sr = resolved[0].track.buffer.sampleRate;
    const comped = compAudioSegments(
      resolved.map((r) => ({
        samples: r.track.buffer.getChannelData(0),
        startSec: r.startSec,
        endSec: r.endSec,
      })),
      sr,
      15
    );
    if (comped.length === 0) return null;

    const outBuf = ctx.createBuffer(1, comped.length, sr);
    outBuf.copyToChannel(new Float32Array(comped), 0);
    const seq = this.trackSeq++;
    this.tracks.push({
      id: `track-comp-${Date.now()}-${seq}`,
      name: `Comp 精选主轨 #${seq}`,
      presetId: resolved[0].track.presetId,
      volume: 1.0,
      muted: false,
      solo: false,
      offsetMs: Math.round(Math.max(0, resolved[0].startSec) * 1000),
      fadeInMs: 15,
      fadeOutMs: 30,
      durationSec: outBuf.duration,
      peaks: computeWaveformPeaks(outBuf, 80),
      buffer: outBuf,
    });
    return this.getTracks();
  }

  /** 智能母带分析与一键润色：生成专属防刺耳/压缩/混响预设并应用到指定音轨 */
  smartMasterTrack(trackId: string): SmartMasterResult | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const ch0 = target.buffer.getChannelData(0);
    const result = analyzeTrackForMastering(ch0, target.buffer.sampleRate);
    // 为每轨生成独立 id 避免相互覆盖
    const customPreset: DspPreset = {
      ...result.preset,
      id: `smart_master_${target.id}`,
      name: `母带·${target.name.slice(0, 8)}`,
    };
    this.presetRegistry.set(customPreset.id, customPreset);
    target.presetId = customPreset.id;
    target.volume = result.recommendedVolume;
    return { ...result, preset: customPreset };
  }

  /** 按静音停顿自动将长干声切分为多个独立 Take 音轨 */
  splitTrackIntoTakes(trackId: string): { tracks: HarpTrackMeta[]; splitCount: number } | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const ctx = this.ensureContext();
    const sr = target.buffer.sampleRate;
    const ch0 = target.buffer.getChannelData(0);
    const segments = detectAudioTakes(ch0, sr);
    if (segments.length <= 1) {
      return { tracks: this.getTracks(), splitCount: segments.length };
    }

    this.pushTrackUndoSnapshot();
    target.muted = true;
    segments.forEach((seg, idx) => {
      const len = Math.max(1, seg.endSample - seg.startSample);
      const segBuf = ctx.createBuffer(target.buffer.numberOfChannels, len, sr);
      for (let c = 0; c < target.buffer.numberOfChannels; c++) {
        const srcData = target.buffer.getChannelData(c);
        segBuf.copyToChannel(srcData.slice(seg.startSample, seg.endSample), c);
      }
      const trackNum = this.trackSeq++;
      this.tracks.push({
        id: `track-${Date.now()}-${trackNum}-${idx}`,
        name: `${target.name} · Take ${idx + 1}`,
        presetId: target.presetId,
        volume: target.volume,
        muted: idx !== 0, // 默认只开启 Take 1，其余静音方便试听对比
        solo: false,
        offsetMs: target.offsetMs + Math.round(seg.startSec * 1000),
        fadeInMs: 15,
        fadeOutMs: 30,
        durationSec: segBuf.duration,
        peaks: computeWaveformPeaks(segBuf, 80),
        buffer: segBuf,
      });
    });

    return { tracks: this.getTracks(), splitCount: segments.length };
  }

  /** Punch-In 局部补录：预滚播放 -> 到达 A 点自动切入录音 -> 到达 B 点自动停止并对齐 */
  startPunchInRecording(
    preRollSec: number,
    punchASec: number,
    punchBSec: number,
    onPhaseChange: (phase: 'preroll' | 'recording' | 'done') => void,
    onAutoStop: (track: HarpTrackMeta | null) => void
  ): { cancel: () => void } {
    const ctx = this.ensureContext();
    const safeA = Math.max(0, punchASec);
    const safeB = Math.max(safeA + 0.3, punchBSec);
    const startSec = Math.max(0, safeA - Math.max(0, preRollSec));
    const rate = Math.max(0.25, this.tempoRate);
    const preRollMs = ((safeA - startSec) / rate) * 1000;
    const punchDurMs = ((safeB - safeA) / rate) * 1000;

    const prevLoop = this.loopEnabled;
    if (prevLoop) {
      this.setLoop(false, this.loopA, this.loopB);
    }

    let canceled = false;
    let preTimer: number | null = null;
    let stopTimer: number | null = null;

    this.recordedChunks = [];
    this.noiseGate.reset();
    this.isRecording = false;
    this.recordingWithPlayAlong = true;

    onPhaseChange('preroll');
    this.startPlayback(startSec, true);

    const beginPunchRecord = () => {
      if (canceled) return;
      this.recordedChunks = [];
      this.noiseGate.reset();
      this.isRecording = true;
      onPhaseChange('recording');

      stopTimer = window.setTimeout(() => {
        if (canceled) return;
        const meta = this.stopRecording();
        if (meta) {
          const created = this.tracks.find((t) => t.id === meta.id);
          if (created) {
            created.name = `补录 ${safeA.toFixed(1)}s-${safeB.toFixed(1)}s`;
            created.offsetMs = Math.round(safeA * 1000) - this.latencyCompensationMs;
            created.fadeInMs = 25;
            created.fadeOutMs = 35;
          }
        }
        if (prevLoop) {
          this.setLoop(true, this.loopA, this.loopB);
        }
        onPhaseChange('done');
        onAutoStop(meta ? this.getTracks().find((t) => t.id === meta.id) ?? meta : null);
      }, punchDurMs);
    };

    if (preRollMs <= 15) {
      beginPunchRecord();
    } else {
      preTimer = window.setTimeout(beginPunchRecord, preRollMs);
    }

    void ctx;
    return {
      cancel: () => {
        canceled = true;
        if (preTimer !== null) window.clearTimeout(preTimer);
        if (stopTimer !== null) window.clearTimeout(stopTimer);
        this.isRecording = false;
        this.stopPlayback(true);
        if (prevLoop) {
          this.setLoop(true, this.loopA, this.loopB);
        }
      },
    };
  }

  pollMeterAndPitch(): MeterAndPitchFrame {
    if (this.audioBackend === 'wasapi' && isTauriRuntime() && this.latestWasapiFrame) {
      const f = this.latestWasapiFrame;
      return this.buildPitchMatchFrame(
        f.rms,
        f.peak,
        f.clipping,
        f.pitchHz,
        f.confidence
      );
    }
    if (!this.analyser || !this.ctx) {
      return {
        rms: 0,
        peak: 0,
        clipping: false,
        pitchHz: null,
        confidence: 0,
        match: null,
        tuner: null,
      };
    }
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);

    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = Math.abs(buf[i]);
      sumSq += v * v;
      if (v > peak) peak = v;
    }
    const rms = Math.sqrt(sumSq / buf.length);
    const clipping = peak >= 0.98;

    const yin = detectPitchYin(buf, this.ctx.sampleRate);
    return this.buildPitchMatchFrame(
      rms,
      peak,
      clipping,
      yin && yin.confidence >= 0.78 ? yin.frequency : null,
      yin ? yin.confidence : 0
    );
  }

  private buildPitchMatchFrame(
    rms: number,
    peak: number,
    clipping: boolean,
    rawFreq: number | null,
    confidence: number
  ): MeterAndPitchFrame {
    if (rawFreq === null || confidence < 0.78) {
      this.smoothedPitchHz = null;
      return {
        rms,
        peak,
        clipping,
        pitchHz: null,
        confidence: 0,
        match: null,
        tuner: null,
      };
    }

    const alpha = this.harmonicaType === 'tremolo24' ? 0.35 : 0.65;
    this.smoothedPitchHz =
      this.smoothedPitchHz === null
        ? rawFreq
        : this.smoothedPitchHz * (1 - alpha) + rawFreq * alpha;

    const match = matchFrequencyToHarmonica(
      this.smoothedPitchHz,
      this.harmonicaType,
      this.harmonicaKey,
      this.a4Hz,
      this.diatonicTuning,
      this.chromaticTuning,
      this.customTuningHolesC
    );
    const tuner = detectChromaticNote(this.smoothedPitchHz, this.a4Hz);

    return {
      rms,
      peak,
      clipping,
      pitchHz: this.smoothedPitchHz,
      confidence,
      match,
      tuner,
    };
  }

  private async renderMixToAudioBuffer(onlyTracks = false): Promise<AudioBuffer | null> {
    const rendered = await renderOfflineMix({
      onlyTracks,
      backingBuffer: this.backingBuffer,
      backingVolume: this.backingVolume,
      tempoRate: this.tempoRate,
      pitchSemitones: this.pitchSemitones,
      audibleTracks: this.getAudibleTracks(),
      resolvePreset: (id) => this.getPresetById(id),
    });
    if (rendered && !onlyTracks && this.exportLoudnessNormalize) {
      const ch0 = rendered.getChannelData(0);
      const ch1 = rendered.getChannelData(1);
      if (isTauriRuntime()) {
        try {
          const { channels } = await dspNormalizeLufsRust(
            [ch0, ch1],
            rendered.sampleRate,
            -14,
            -1.0
          );
          ch0.set(channels[0]);
          ch1.set(channels[1]);
          return rendered;
        } catch {
          // 回退到 TS 实现
        }
      }
      normalizeAudioChannelsToLufs([ch0, ch1], rendered.sampleRate, -14, -1.0);
    }
    return rendered;
  }

  async exportMixWav(): Promise<Uint8Array | null> {
    const rendered = await this.renderMixToAudioBuffer();
    if (!rendered) return null;
    return encodeWav(
      [rendered.getChannelData(0), rendered.getChannelData(1)],
      rendered.sampleRate
    );
  }

  async exportMixMp3(kbps = 320): Promise<Uint8Array | null> {
    const rendered = await this.renderMixToAudioBuffer();
    if (!rendered) return null;
    return encodeMp3(
      [rendered.getChannelData(0), rendered.getChannelData(1)],
      rendered.sampleRate,
      kbps
    );
  }

  async exportMixFlac(): Promise<Uint8Array | null> {
    if (!isTauriRuntime()) return null;
    const rendered = await this.renderMixToAudioBuffer();
    if (!rendered) return null;
    return dspEncodeFlacRust(
      [rendered.getChannelData(0), rendered.getChannelData(1)],
      rendered.sampleRate
    );
  }

  async renderMixAndHarpBuffers(): Promise<{
    mixBuffer: AudioBuffer;
    harpBuffer: AudioBuffer | null;
  } | null> {
    const mixBuffer = await this.renderMixToAudioBuffer(false);
    if (!mixBuffer) return null;
    const harpBuffer = await this.renderMixToAudioBuffer(true);
    return { mixBuffer, harpBuffer };
  }

  getAudioContextForExport(): AudioContext {
    return this.ensureContext();
  }

  getHarmonicaConfig(): {
    harmonicaType: HarmonicaType;
    harmonicaKey: HarmonicaKey;
    diatonicTuning: DiatonicTuning;
    chromaticTuning: ChromaticTuning;
    customHolesC?: HarmonicaHole[];
    a4Hz: number;
  } {
    return {
      harmonicaType: this.harmonicaType,
      harmonicaKey: this.harmonicaKey,
      diatonicTuning: this.diatonicTuning,
      chromaticTuning: this.chromaticTuning,
      customHolesC: this.customTuningHolesC,
      a4Hz: this.a4Hz,
    };
  }

  exportProjectData(customPresets: DspPreset[]): HarpProjectFile {
    return {
      version: 1,
      savedAt: new Date().toISOString(),
      harmonicaType: this.harmonicaType,
      harmonicaKey: this.harmonicaKey,
      a4Hz: this.a4Hz,
      backingTrack: this.backingBuffer
        ? {
            name: this.backingTrackName || 'backing.wav',
            wavBase64: audioBufferToWavBase64(this.backingBuffer),
          }
        : null,
      backingParams: {
        volume: this.backingVolume,
        tempoRate: this.tempoRate,
        pitchSemitones: this.pitchSemitones,
        loopEnabled: this.loopEnabled,
        loopA: this.loopA,
        loopB: this.loopB,
      },
      tracks: this.tracks.map((t) => ({
        id: t.id,
        name: t.name,
        presetId: t.presetId,
        volume: t.volume,
        muted: t.muted,
        solo: t.solo,
        offsetMs: t.offsetMs,
        fadeInMs: t.fadeInMs,
        fadeOutMs: t.fadeOutMs,
        durationSec: t.durationSec,
        wavBase64: audioBufferToWavBase64(t.buffer),
      })),
      customPresets,
    };
  }

  async loadProjectData(project: HarpProjectFile): Promise<{
    backingInfo: BackingTrackInfo | null;
    tracks: HarpTrackMeta[];
  }> {
    this.stopPlayback(true);
    const ctx = this.ensureContext();

    this.harmonicaType = project.harmonicaType;
    this.harmonicaKey = project.harmonicaKey;
    this.a4Hz = project.a4Hz || 440;

    let backingInfo: BackingTrackInfo | null = null;
    if (project.backingTrack) {
      const ab = base64ToArrayBuffer(project.backingTrack.wavBase64);
      const decoded = await ctx.decodeAudioData(ab);
      this.backingTrackName = project.backingTrack.name;
      this.backingBuffer = decoded;
      backingInfo = {
        name: project.backingTrack.name,
        durationSec: decoded.duration,
        sampleRate: decoded.sampleRate,
        peaks: computeWaveformPeaks(decoded, 220),
        detectedKey: detectBackingKey(decoded.getChannelData(0), decoded.sampleRate, this.a4Hz),
      };
    } else {
      this.backingTrackName = '';
      this.backingBuffer = null;
    }

    const bp = project.backingParams;
    this.setBackingVolume(bp.volume);
    this.setTempoAndPitch(bp.tempoRate, bp.pitchSemitones);
    this.setLoop(bp.loopEnabled, bp.loopA, bp.loopB);

    const restoredTracks: InternalHarpTrack[] = [];
    for (const st of project.tracks) {
      const ab = base64ToArrayBuffer(st.wavBase64);
      const decoded = await ctx.decodeAudioData(ab);
      restoredTracks.push({
        id: st.id,
        name: st.name,
        presetId: st.presetId,
        volume: st.volume,
        muted: st.muted,
        solo: st.solo,
        offsetMs: st.offsetMs ?? 0,
        fadeInMs: st.fadeInMs ?? 0,
        fadeOutMs: st.fadeOutMs ?? 0,
        durationSec: decoded.duration,
        peaks: computeWaveformPeaks(decoded, 80),
        buffer: decoded,
      });
    }
    this.tracks = restoredTracks;
    this.trackSeq = restoredTracks.length + 1;

    return { backingInfo, tracks: this.getTracks() };
  }

  async listNativeWasapiDevices(): Promise<{
    inputs: WasapiDeviceEntry[];
    outputs: WasapiDeviceEntry[];
  }> {
    if (!isTauriRuntime()) return { inputs: [], outputs: [] };
    const [inputs, outputs] = await Promise.all([
      wasapiListInputDevices(),
      wasapiListOutputDevices(),
    ]);
    return { inputs, outputs };
  }

  async startNativeWasapiCapture(deviceName?: string): Promise<number | null> {
    if (!isTauriRuntime()) return null;
    return wasapiStartCapture(deviceName);
  }

  async stopNativeWasapiCapture(): Promise<void> {
    if (!isTauriRuntime()) return;
    await wasapiStopCapture();
  }

  async startNativeWasapiRecording(): Promise<void> {
    if (!isTauriRuntime()) return;
    await wasapiStartRecording();
  }

  async stopNativeWasapiRecordingAndAddTrack(name?: string): Promise<HarpTrackMeta[] | null> {
    if (!isTauriRuntime()) return null;
    const payload = await wasapiStopRecording();
    if (!payload.samples.length || payload.sampleRate <= 0) return null;
    const ctx = this.ensureContext();
    const buf = ctx.createBuffer(1, payload.samples.length, payload.sampleRate);
    buf.copyToChannel(new Float32Array(payload.samples), 0);
    const seq = this.trackSeq++;
    this.tracks.push({
      id: `track_${Date.now()}_${seq}`,
      name: name ?? `WASAPI 干声轨 #${seq}`,
      presetId: this.activePreset.id,
      volume: 1.0,
      muted: false,
      solo: false,
      offsetMs: 0,
      fadeInMs: 0,
      fadeOutMs: 0,
      durationSec: buf.duration,
      peaks: computeWaveformPeaks(buf, 80),
      buffer: buf,
    });
    return this.getTracks();
  }

  async pollNativeWasapiFrame(): Promise<NativeMeterFrame | null> {
    if (!isTauriRuntime()) return null;
    return wasapiPollMeterFrame();
  }
}
