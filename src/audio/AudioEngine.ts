import { BUILTIN_DSP_PRESETS, BUILTIN_PRESET_LIST, DspPreset, DspPresetId } from '../core/dspPresets';
import {
  ChromaticTunerResult,
  ChromaticTuning,
  DiatonicTuning,
  HarmonicaHole,
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
} from '../core/harmonicaMap';
import {
  EMPTY_METER_PITCH_FRAME,
  computeTimeDomainMeter,
  smoothAndMatchPitchFrame,
} from './meterPitchProcessor';
import { detectPitchYin } from '../core/pitchYin';
import { DetectedKeyResult, detectBackingKey } from '../core/keyDetector';
import { BackingBeatGrid, analyzeBackingBeatGrid } from '../core/beatGridAnalyzer';
import { SmartMasterResult } from '../core/audioAnalysis';
import { estimateNoiseProfile } from '../core/spectralNoiseReduction';
import {
  LoudnessPresetId,
  LoudnessSelfCheckReport,
} from '../core/loudnessNormalizer';
import { NoiseGateProcessor } from '../core/noiseGate';
import {
  HarpPocketMode,
  applyHarpPocketToBacking,
  buildHarpSidechainGuide,
} from '../core/mixPocket';
import {
  getActiveCustomIr,
  hydrateCustomIrFromStorage,
  loadCustomIrFromArrayBuffer,
  setActiveCustomIr,
} from '../core/reverbIrLibrary';
import { punchInSpliceAudio } from '../core/audioEditing';
import { prewarmSoundFont } from './soundFontService';
import {
  BackingSectionMarker,
  HarpProjectFile,
  RecordedPitchPoint,
  SerializedJamConfig,
  SongLinkedScore,
  SongProjectMeta,
} from '../core/projectSerializer';
import {
  computeWaveformPeaks,
  deserializeEngineProject,
  serializeEngineProject,
  serializeEngineProjectAsync,
} from './audioEngineProjectIO';
import { audioBufferToWavBase64 } from '../core/projectSerializer';
import {
  BackingPitchEngineStatus,
  BackingProcessor,
  needsBackingPitchTempo,
} from './backingProcessor';
import {
  InternalHarpTrack,
  TrackMetaSnapshot,
  TrackUndoHistory,
  compTrackSegments,
  debreathTrackBuffer,
  declickTrackBuffer,
  denoiseTrackBuffer,
  depopTrackBuffer,
  silenceTrackBuffer,
  smartMasterTrackBuffer,
  splitTrackIntoTakeBuffers,
  trimTrackBuffer,
} from './trackEditorService';
import {
  ExportLoudnessSummary,
  analyzeMixLoudnessReport,
  encodeAudioBufferToFlac,
  encodeAudioBufferToMp3Async,
  encodeAudioBufferToWav,
  renderAndNormalizeMix,
} from './exportPipeline';
import { DspChainHandle, createDspChain } from './DspChain';
import { isTauriRuntime } from '../adapters/platformAdapter';
import {
  NativeMeterFrame,
  WasapiDeviceEntry,
  dspEstimateNoiseProfileRust,
  wasapiListInputDevices,
  wasapiListOutputDevices,
  wasapiPlayTestTone,
  wasapiPollMeterFrame,
  wasapiSetBufferFrames,
  wasapiSetInputChannelMode,
  wasapiSetMonitorEnabled,
  wasapiSetMonitorFx,
  wasapiSetMonitorOutputDevice,
  wasapiSetMonitorVolume,
  wasapiSetPreRecordEnabled,
  wasapiStartCapture,
  wasapiStartRecording,
  wasapiStopCapture,
  wasapiStopRecording,
} from '../adapters/tauriDspBridge';
import {
  BeatAccentLevel,
  Metronome,
  MetronomeBeatMeta,
  MetronomeGroovePattern,
  MetronomePolyrhythm,
  MetronomeSound,
  MetronomeSubdivision,
  MetronomeTrainerConfig,
  getDefaultBeatPattern,
} from './Metronome';
import {
  JamBandEngine,
  JamConfig,
  JamLoopRange,
  JamPosition,
  renderJamToAudioBuffer,
} from './jamBandEngine';
import { applyNoiseGateToBuffer, applyTrackFadeEnvelope } from './mixRenderer';
import { LoopbackLatencyResult, measureLoopbackLatencyProbe } from './audioEngineLatencyProbe';
import { TapLatencyResult, runTapLatencyProbe } from './tapLatencyCalibration';
import {
  InputChannelMode,
  createRecorderWorkletNode,
  ensureRecorderWorklet,
  flushRecorderWorklet,
  setRecorderChannelMode,
} from './recorderWorklet';
import {
  buildLoopTakeInternalTrack,
  runGainCheckSession,
  startLoopTakeSession,
  startPunchInSession,
} from './recordingOrchestrator';
import {
  createPitchShifterNode,
  ensurePitchShifterWorklet,
  updatePitchShifterParams,
} from './pitchShifterWorklet';

export { getDefaultBeatPattern };
export type {
  BackingPitchEngineStatus,
  BeatAccentLevel,
  MetronomeBeatMeta,
  MetronomeGroovePattern,
  MetronomePolyrhythm,
  MetronomeSound,
  MetronomeSubdivision,
  MetronomeTrainerConfig,
};
export type AudioEngineState = 'idle' | 'ready' | 'recording' | 'error';

export interface AudioMemoryStats {
  backingRawBytes: number;
  backingCacheBytes: number;
  tracksBytes: number;
  undoRetainedBytes: number;
  totalBytes: number;
}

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
  beatGrid?: BackingBeatGrid | null;
}

export type HarpTrackMeta = TrackMetaSnapshot;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private monitorGain: GainNode | null = null;
  private recorderNode: AudioNode | null = null;
  private dspHandle: DspChainHandle | null = null;

  private readonly metronome = new Metronome();
  private readonly jamBand = new JamBandEngine(() => this.ensureContext());
  private readonly noiseGate = new NoiseGateProcessor();

  // 伴奏与多轨状态
  private backingTrackName = '';
  private readonly backingProcessor = new BackingProcessor();
  private backingBeatGrid: BackingBeatGrid | null = null;
  private backingUsingHqBuffer = false;
  private hqRenderTimer: number | null = null;
  private harpPocketMode: HarpPocketMode = 'off';
  private backingSource: AudioBufferSourceNode | null = null;
  private backingPitchNode: AudioWorkletNode | null = null;
  private backingEnvGain: GainNode | null = null;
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
  private readonly trackHistory = new TrackUndoHistory<InternalHarpTrack>(
    12,
    128 * 1024 * 1024,
    (tr) => tr.buffer.length * Math.max(1, tr.buffer.numberOfChannels) * 4,
    (tr) => tr.buffer
  );

  // 可调参数
  private presetRegistry: Map<string, DspPreset> = new Map(
    BUILTIN_PRESET_LIST.map((p) => [p.id, p])
  );
  private activePreset: DspPreset = { ...BUILTIN_DSP_PRESETS.bright_folk };
  private monitorEnabled = false;
  private monitorVolume = 1.0;
  private monitorEqEnabled = true;
  private monitorReverbMix = 0.14;
  private measuredRoundTripMs: number | null = null;
  private backingVolume = 0.75;
  private tempoRate = 1.0;
  private pitchSemitones = 0;
  private loopEnabled = false;
  private loopA = 0;
  private loopB = 0;

  private preRecordEnabled = false;
  private preRecordChunks: Float32Array[] = [];
  private preRecordTotalSamples = 0;
  private recordingStartPerfMs = 0;
  private lastPitchLogPerfMs = 0;
  private recordedPitchFrames: RecordedPitchPoint[] = [];
  private liveRecordingPeaks: number[] = [];
  private wasapiBufferFrames = 0;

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
  private exportLoudnessPresetId: LoudnessPresetId = 'bilibili';
  private lastExportLoudnessResult: ExportLoudnessSummary | null = null;
  private audioBackend: 'webaudio' | 'wasapi' = 'webaudio';
  private inputChannelMode: InputChannelMode = 'ch1';
  private wasapiPollTimer: number | null = null;
  private latestWasapiFrame: NativeMeterFrame | null = null;
  private meterTimeDomainBuf: Float32Array<ArrayBuffer> | null = null;
  private wasapiPollInFlight = false;
  private wasapiFrameSeq = 0;
  private lastConsumedWasapiSeq = -1;
  private lastWasapiMeterFrame: MeterAndPitchFrame | null = null;
  private onMicEndedCallback: (() => void) | null = null;

  setOnMicEndedCallback(cb: (() => void) | null): void {
    this.onMicEndedCallback = cb;
  }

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
        prewarmSoundFont(this.ctx);
        void hydrateCustomIrFromStorage(this.ctx).then((ir) => {
          if (ir && this.dspHandle && this.activePreset.reverbType === 'custom_ir') {
            this.dspHandle.applyParams(this.ctx!, this.activePreset);
          }
        });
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

  async listInputDevices(allowPrompt = true): Promise<AudioInputDevice[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    let devices = await navigator.mediaDevices.enumerateDevices();
    const hasLabels = devices.some((d) => d.kind === 'audioinput' && Boolean(d.label));
    if (!hasLabels && allowPrompt && navigator.mediaDevices.getUserMedia) {
      try {
        const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        tempStream.getTracks().forEach((t) => t.stop());
        devices = await navigator.mediaDevices.enumerateDevices();
      } catch {
        // 忽略权限拒绝，仍返回已枚举条目
      }
    }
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

  async setOutputDevice(
    deviceId: string,
    deviceLabel?: string,
  ): Promise<{ ok: boolean; wasapiFallback: boolean }> {
    let wasapiOk = false;
    let wasapiFallback = false;
    if (isTauriRuntime()) {
      let queryName = deviceLabel?.trim() || '';
      if (!queryName && deviceId && navigator.mediaDevices?.enumerateDevices) {
        try {
          const all = await navigator.mediaDevices.enumerateDevices();
          queryName = all.find((d) => d.kind === 'audiooutput' && d.deviceId === deviceId)?.label ?? '';
        } catch {
          // ignore
        }
      }
      try {
        const matched = await wasapiSetMonitorOutputDevice(queryName || undefined);
        wasapiOk = true;
        if (queryName && !matched) {
          wasapiFallback = true;
        }
      } catch {
        // ignore and try WebAudio setSinkId below
      }
    }
    const ctx = this.ensureContext() as AudioContext & {
      setSinkId?: (sinkId: string) => Promise<void>;
    };
    if (typeof ctx.setSinkId !== 'function') {
      return { ok: wasapiOk, wasapiFallback };
    }
    try {
      await ctx.setSinkId(deviceId || '');
      return { ok: true, wasapiFallback };
    } catch {
      return { ok: wasapiOk, wasapiFallback };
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
    if (isTauriRuntime()) {
      if (backend === 'webaudio') {
        void wasapiSetMonitorEnabled(false);
      } else {
        void wasapiSetMonitorVolume(this.monitorVolume);
        void wasapiSetMonitorEnabled(this.monitorEnabled);
      }
    }
  }

  getAudioBackend(): 'webaudio' | 'wasapi' {
    return this.audioBackend;
  }

  setInputChannelMode(mode: InputChannelMode): void {
    this.inputChannelMode = mode;
    if (
      this.recorderNode &&
      typeof AudioWorkletNode !== 'undefined' &&
      this.recorderNode instanceof AudioWorkletNode
    ) {
      setRecorderChannelMode(this.recorderNode, mode);
    }
    if (isTauriRuntime()) {
      void wasapiSetInputChannelMode(mode);
    }
  }

  getInputChannelMode(): InputChannelMode {
    return this.inputChannelMode;
  }

  async startMic(deviceId?: string, deviceLabel?: string): Promise<void> {
    this.stopMic();
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (this.audioBackend === 'wasapi' && isTauriRuntime()) {
      let queryName = deviceLabel?.trim() || '';
      if (!queryName && deviceId && navigator.mediaDevices?.enumerateDevices) {
        try {
          const all = await navigator.mediaDevices.enumerateDevices();
          queryName = all.find((d) => d.kind === 'audioinput' && d.deviceId === deviceId)?.label ?? '';
        } catch {
          // ignore
        }
      }
      await wasapiSetInputChannelMode(this.inputChannelMode);
      await wasapiSetBufferFrames(this.wasapiBufferFrames);
      await wasapiSetPreRecordEnabled(this.preRecordEnabled);
      await wasapiSetMonitorVolume(this.monitorVolume);
      await wasapiSetMonitorFx(this.monitorEqEnabled, this.monitorReverbMix);
      await wasapiSetMonitorEnabled(this.monitorEnabled);
      await wasapiStartCapture(queryName || undefined);
      this.wasapiPollTimer = window.setInterval(() => {
        if (this.wasapiPollInFlight) return;
        this.wasapiPollInFlight = true;
        void wasapiPollMeterFrame()
          .then((frame) => {
            this.latestWasapiFrame = frame;
            this.wasapiFrameSeq++;
          })
          .catch(() => {
            // ignore poll error
          })
          .finally(() => {
            this.wasapiPollInFlight = false;
          });
      }, 25);
      return;
    }
    if (isTauriRuntime()) {
      void wasapiSetMonitorEnabled(false);
    }
    const workletReady = await ensureRecorderWorklet(ctx);

    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (deviceId && (name === 'OverconstrainedError' || name === 'NotFoundError')) {
        // Selected device disappeared before capture started; fall back to system default.
        this.micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } else {
        throw err;
      }
    }

    for (const track of this.micStream.getAudioTracks()) {
      track.onended = () => {
        this.onMicEndedCallback?.();
      };
    }

    this.micSource = ctx.createMediaStreamSource(this.micStream);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;

    this.monitorGain = ctx.createGain();
    this.monitorGain.gain.value = this.monitorEnabled ? this.monitorVolume : 0;

    this.dspHandle = createDspChain(ctx, this.activePreset);

    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;

    const pushPreRecordChunk = (samples: Float32Array) => {
      if (!this.preRecordEnabled) return;
      this.preRecordChunks.push(samples);
      this.preRecordTotalSamples += samples.length;
      const maxSamples = Math.floor(ctx.sampleRate * 2.1);
      while (this.preRecordTotalSamples > maxSamples && this.preRecordChunks.length > 0) {
        const dropped = this.preRecordChunks.shift();
        if (dropped) this.preRecordTotalSamples -= dropped.length;
      }
    };

    const workletRec = workletReady
      ? createRecorderWorkletNode(
          ctx,
          (samples) => {
            if (this.isCalibrating) {
              this.calibratingChunks.push(samples);
            } else if (this.isRecording) {
              // 仅采集纯干声 PCM，降噪门在播放/导出阶段非破坏性应用
              this.recordedChunks.push(samples);
            } else {
              pushPreRecordChunk(samples);
            }
          },
          this.inputChannelMode
        )
      : null;

    if (workletRec) {
      this.recorderNode = workletRec;
    } else {
      const legacyNode = ctx.createScriptProcessor(2048, 2, 1);
      legacyNode.onaudioprocess = (e) => {
        const ch0 = e.inputBuffer.getChannelData(0);
        const ch1 = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : ch0;
        const out = new Float32Array(ch0.length);
        if (this.inputChannelMode === 'ch2') {
          out.set(ch1);
        } else if (this.inputChannelMode === 'mix' && e.inputBuffer.numberOfChannels > 1) {
          for (let i = 0; i < ch0.length; i++) out[i] = 0.5 * (ch0[i] + ch1[i]);
        } else {
          out.set(ch0);
        }
        if (this.isCalibrating) {
          this.calibratingChunks.push(out);
        } else if (this.isRecording) {
          this.recordedChunks.push(out);
        } else {
          pushPreRecordChunk(out);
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
    this.wasapiPollInFlight = false;
    this.wasapiFrameSeq = 0;
    this.lastConsumedWasapiSeq = -1;
    this.lastWasapiMeterFrame = null;
    this.latestWasapiFrame = null;
    if (isTauriRuntime()) {
      void wasapiStopCapture();
    }
    this.recorderNode?.disconnect();
    this.micSource?.disconnect();
    this.analyser?.disconnect();
    this.monitorGain?.disconnect();
    this.micStream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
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
      this.monitorGain.gain.value = enabled ? this.monitorVolume : 0;
    }
    if (this.audioBackend === 'wasapi' && isTauriRuntime()) {
      void wasapiSetMonitorVolume(this.monitorVolume);
      void wasapiSetMonitorEnabled(enabled);
    }
  }

  setMonitorVolume(vol: number): void {
    this.monitorVolume = Math.max(0, Math.min(1.5, vol));
    if (this.monitorGain && this.monitorEnabled) {
      this.monitorGain.gain.value = this.monitorVolume;
    }
    if (this.audioBackend === 'wasapi' && isTauriRuntime()) {
      void wasapiSetMonitorVolume(this.monitorVolume);
    }
  }

  getMonitorVolume(): number {
    return this.monitorVolume;
  }

  setMonitorFx(eqEnabled: boolean, reverbMix: number): void {
    this.monitorEqEnabled = eqEnabled;
    this.monitorReverbMix = Math.max(0, Math.min(0.45, reverbMix));
    if (this.audioBackend === 'wasapi' && isTauriRuntime()) {
      void wasapiSetMonitorFx(this.monitorEqEnabled, this.monitorReverbMix);
    }
  }

  getMeasuredRoundTripMs(): number | null {
    return this.measuredRoundTripMs;
  }

  setPreRecordEnabled(enabled: boolean): void {
    this.preRecordEnabled = enabled;
    if (!enabled) {
      this.preRecordChunks = [];
      this.preRecordTotalSamples = 0;
    }
    if (isTauriRuntime()) {
      void wasapiSetPreRecordEnabled(enabled);
    }
  }

  getPreRecordEnabled(): boolean {
    return this.preRecordEnabled;
  }

  async setWasapiBufferFrames(frames: number, activeDeviceId?: string): Promise<void> {
    this.wasapiBufferFrames = frames;
    if (isTauriRuntime()) {
      await wasapiSetBufferFrames(frames);
      if (this.audioBackend === 'wasapi' && this.wasapiPollTimer !== null) {
        await this.startMic(activeDeviceId);
      }
    }
  }

  getLiveRecordingPeaks(): number[] {
    return this.liveRecordingPeaks;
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

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  setOnBeatCallback(cb: ((beat: number, meta?: MetronomeBeatMeta) => void) | null): void {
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
  }): void {
    this.metronome.configure(() => this.ensureContext(), opts);
  }

  resyncMetronomeBeatOne(offsetMs = 0): void {
    this.metronome.resyncBeatOne(() => this.ensureContext(), offsetMs);
  }

  nudgeMetronomeMs(deltaMs: number): void {
    this.metronome.nudgeMs(() => this.ensureContext(), deltaMs);
  }

  playMetronomeGoalChime(): void {
    this.metronome.playGoalChime(() => this.ensureContext());
  }

  /** M13：即兴伴奏（鼓 / 贝斯 / 和弦合成） */
  startJam(cfg: JamConfig): boolean {
    return this.jamBand.start(cfg);
  }

  updateJam(partial: Partial<JamConfig>): void {
    this.jamBand.update(partial);
  }

  stopJam(): void {
    this.jamBand.stop(true);
  }

  setJamLoopRange(range: JamLoopRange | null): void {
    this.jamBand.setLoopRange(range);
  }

  seekJamBar(barIndex: number, stepInBar = 0): void {
    this.jamBand.seekBar(barIndex, stepInBar);
  }

  isJamRunning(): boolean {
    return this.jamBand.isRunning();
  }

  getLastJamConfig(): JamConfig | null {
    return this.jamBand.getConfig();
  }

  setOnJamPosition(cb: ((pos: JamPosition | null) => void) | null): void {
    this.jamBand.setOnPosition(cb);
  }

  subscribeJamState(cb: (running: boolean) => void): () => void {
    return this.jamBand.subscribeRunning(cb);
  }

  subscribeJamPosition(cb: (pos: JamPosition | null) => void): () => void {
    return this.jamBand.subscribePosition(cb);
  }

  getSharedAudioContext(): AudioContext {
    return this.ensureContext();
  }

  estimateBackingBpm(): number | null {
    if (this.backingBeatGrid) {
      return Math.round(this.backingBeatGrid.bpm);
    }
    return this.backingProcessor.estimateBpm();
  }

  getBackingBeatGrid(): BackingBeatGrid | null {
    return this.backingBeatGrid;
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
  async measureLoopbackLatencyMs(): Promise<LoopbackLatencyResult> {
    const res = await measureLoopbackLatencyProbe({
      useWasapi: this.audioBackend === 'wasapi' && isTauriRuntime(),
      hasWebAudioMic: Boolean(this.micStream && this.ctx),
      ensureContext: () => this.ensureContext(),
      setCalibrating: (active) => {
        if (active) this.calibratingChunks = [];
        this.isCalibrating = active;
      },
      consumeWebAudioChunks: () => {
        const chunks = this.calibratingChunks;
        this.calibratingChunks = [];
        return chunks;
      },
    });
    if (res.ok && typeof res.latencyMs === 'number') {
      this.measuredRoundTripMs = res.latencyMs;
      this.setLatencyCompensationMs(res.latencyMs);
    }
    return res;
  }

  /**
   * 戴耳机节拍对拍校准：
   * 播放 8 拍固定节拍器，采集每次吹奏/轻拍起音并计算与理论拍点的时间差中位数（ms）。
   */
  async measureTapLatencyMs(
    onBeat?: (beatIndex: number, totalBeats: number) => void,
    isCancelled?: () => boolean,
  ): Promise<TapLatencyResult> {
    const res = await runTapLatencyProbe({
      useWasapi: this.audioBackend === 'wasapi' && isTauriRuntime(),
      hasWebAudioMic: Boolean(this.micStream && this.ctx),
      ensureContext: () => this.ensureContext(),
      setCalibrating: (active) => {
        if (active) this.calibratingChunks = [];
        this.isCalibrating = active;
      },
      consumeWebAudioChunks: () => {
        const chunks = this.calibratingChunks;
        this.calibratingChunks = [];
        return chunks;
      },
      onBeat,
      isCancelled,
    });
    if (res.ok && typeof res.latencyMs === 'number') {
      this.measuredRoundTripMs = res.latencyMs;
      this.setLatencyCompensationMs(res.latencyMs);
    }
    return res;
  }

  setBackingVolume(vol: number): void {
    this.backingVolume = vol;
    if (this.backingGain) {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        this.backingGain.gain.cancelScheduledValues(now);
        this.backingGain.gain.setTargetAtTime(vol, now, 0.012);
      } else {
        this.backingGain.gain.value = vol;
      }
    }
  }

  isBackingStereo(): boolean {
    return this.backingProcessor.isStereo();
  }

  getBackingVocalCut(): number {
    return this.backingProcessor.getVocalCut();
  }

  setBackingVocalCut(strength: number): void {
    if (!this.backingProcessor.setVocalCut(strength)) return;
    if (this.isPlaying && !this.isRecording) {
      const resumeSec = this.getCurrentPlayTimeSec();
      const hasActiveTracks = this.activeTrackSources.length > 0;
      this.startPlayback(resumeSec, hasActiveTracks);
    }
    this.scheduleHqBackingRender();
  }

  getBackingHqEngineEnabled(): boolean {
    return this.backingProcessor.isHqEnabled();
  }

  setBackingHqEngineEnabled(enabled: boolean): void {
    this.backingProcessor.setHqEnabled(enabled);
    if (this.hqRenderTimer !== null) {
      window.clearTimeout(this.hqRenderTimer);
      this.hqRenderTimer = null;
    }
    if (this.isPlaying && !this.isRecording) {
      const resumeSec = this.getCurrentPlayTimeSec();
      const hasActiveTracks = this.activeTrackSources.length > 0;
      this.startPlayback(resumeSec, hasActiveTracks);
    }
    if (enabled) {
      this.scheduleHqBackingRender(50);
    }
  }

  getBackingEngineStatus(): BackingPitchEngineStatus {
    return this.backingProcessor.getStatus();
  }

  getHarpPocketMode(): HarpPocketMode {
    return this.harpPocketMode;
  }

  setHarpPocketMode(mode: HarpPocketMode): void {
    if (this.harpPocketMode === mode) return;
    this.harpPocketMode = mode;
    if (this.isPlaying && !this.isRecording && this.activeTrackSources.length > 0) {
      const resumeSec = this.getCurrentPlayTimeSec();
      this.startPlayback(resumeSec, true);
    }
  }

  getCustomReverbIrInfo(): { name: string; durationSec: number } | null {
    const ir = getActiveCustomIr();
    return ir ? { name: ir.name, durationSec: ir.durationSec } : null;
  }

  async importCustomReverbIr(
    name: string,
    arrayBuffer: ArrayBuffer
  ): Promise<{ name: string; durationSec: number }> {
    const ctx = this.ensureContext();
    const ir = await loadCustomIrFromArrayBuffer(ctx, name, arrayBuffer);
    if (this.dspHandle && this.activePreset.reverbType === 'custom_ir') {
      this.dspHandle.applyParams(ctx, this.activePreset);
    }
    return { name: ir.name, durationSec: ir.durationSec };
  }

  clearCustomReverbIr(): void {
    setActiveCustomIr(null);
    if (this.ctx && this.dspHandle && this.activePreset.reverbType === 'custom_ir') {
      this.dspHandle.applyParams(this.ctx, this.activePreset);
    }
  }

  setOnBackingEngineStatusChange(cb: ((status: BackingPitchEngineStatus) => void) | null): void {
    this.backingProcessor.setOnStatusChange(cb);
  }

  private scheduleHqBackingRender(delayMs = 350): void {
    if (this.hqRenderTimer !== null) {
      window.clearTimeout(this.hqRenderTimer);
      this.hqRenderTimer = null;
    }
    if (!this.backingProcessor.getRawBuffer()) return;
    if (!needsBackingPitchTempo(this.tempoRate, this.pitchSemitones)) {
      return;
    }
    if (!this.backingProcessor.isHqEnabled() || !isTauriRuntime()) {
      return;
    }
    const targetTempo = this.tempoRate;
    const targetPitch = this.pitchSemitones;
    this.hqRenderTimer = window.setTimeout(() => {
      this.hqRenderTimer = null;
      void this.backingProcessor
        .renderHqBuffer(() => this.ensureContext(), targetTempo, targetPitch)
        .then((hqBuf) => {
          if (
            hqBuf &&
            this.isPlaying &&
            !this.isRecording &&
            Math.abs(this.tempoRate - targetTempo) < 0.001 &&
            Math.abs(this.pitchSemitones - targetPitch) < 0.01
          ) {
            const resumeSec = this.getCurrentPlayTimeSec();
            const hasActiveTracks = this.activeTrackSources.length > 0;
            this.startPlayback(resumeSec, hasActiveTracks);
          }
        });
    }, delayMs);
  }

  private getEffectiveBackingBuffer(): AudioBuffer | null {
    return this.backingProcessor.getEffectiveBuffer(() => this.ensureContext());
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
      if (this.backingUsingHqBuffer && !this.isRecording) {
        const resumeSec = this.getCurrentPlayTimeSec();
        const hasActiveTracks = this.activeTrackSources.length > 0;
        this.startPlayback(resumeSec, hasActiveTracks);
      } else if (!this.backingUsingHqBuffer) {
        if (!this.backingPitchNode && needsBackingPitchTempo(tempo, semitones) && !this.isRecording) {
          const resumeSec = this.getCurrentPlayTimeSec();
          const hasActiveTracks = this.activeTrackSources.length > 0;
          this.startPlayback(resumeSec, hasActiveTracks);
        } else {
          this.backingSource.playbackRate.value = tempo;
          if (this.backingPitchNode) {
            this.backingSource.detune.value = 0;
            updatePitchShifterParams(this.backingPitchNode, tempo, semitones);
          } else {
            this.backingSource.detune.value = semitones * 100;
          }
        }
      }
    }
    this.scheduleHqBackingRender();
  }

  setLoop(enabled: boolean, aSec: number, bSec: number): void {
    this.loopEnabled = enabled;
    this.loopA = aSec;
    this.loopB = bSec;
    if (this.backingSource) {
      this.backingSource.loop = enabled && bSec > aSec + 0.2;
      const scale = this.backingUsingHqBuffer ? Math.max(0.25, this.tempoRate) : 1;
      this.backingSource.loopStart = aSec / scale;
      this.backingSource.loopEnd = bSec / scale;
    }
  }

  loadBackingAudioBuffer(name: string, decoded: AudioBuffer): BackingTrackInfo {
    this.stopPlayback();
    if (this.hqRenderTimer !== null) {
      window.clearTimeout(this.hqRenderTimer);
      this.hqRenderTimer = null;
    }
    this.backingProcessor.clearCache();
    this.backingUsingHqBuffer = false;
    this.ensureContext();
    this.backingTrackName = name;
    this.backingProcessor.setBackingBuffer(decoded);
    const beatGrid = analyzeBackingBeatGrid(
      decoded.getChannelData(0),
      decoded.sampleRate,
      decoded.duration
    );
    this.backingBeatGrid = beatGrid;
    this.playOffsetSec = 0;
    this.loopA = 0;
    this.loopB = decoded.duration;
    this.scheduleHqBackingRender(50);
    return {
      name,
      durationSec: decoded.duration,
      sampleRate: decoded.sampleRate,
      peaks: computeWaveformPeaks(decoded, 220),
      detectedKey: detectBackingKey(decoded.getChannelData(0), decoded.sampleRate, this.a4Hz),
      beatGrid,
    };
  }

  async renderJamToBackingTrack(cfg: JamConfig, name?: string): Promise<BackingTrackInfo | null> {
    const rendered = await renderJamToAudioBuffer(cfg);
    if (!rendered) return null;
    const trackName = name || `即兴伴奏_${cfg.styleId}_${cfg.bpm}BPM.wav`;
    return this.loadBackingAudioBuffer(trackName, rendered);
  }

  async loadBackingTrack(name: string, arrayBuffer: ArrayBuffer): Promise<BackingTrackInfo> {
    const ctx = this.ensureContext();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    return this.loadBackingAudioBuffer(name, decoded);
  }

  private getAudibleTracks(): InternalHarpTrack[] {
    const anySolo = this.tracks.some((t) => t.solo);
    return this.tracks.filter((t) => (anySolo ? t.solo : !t.muted));
  }

  startPlayback(fromSec?: number, includeTracks = false): void {
    const ctx = this.ensureContext();
    this.stopPlayback(false);

    const startOffset = fromSec ?? this.playOffsetSec;
    const startAt = ctx.currentTime + 0.008;
    this.playOffsetSec = startOffset;
    this.playStartCtxTime = startAt;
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

    const effectiveBacking = this.getEffectiveBackingBuffer();
    const usePitchTempo = needsBackingPitchTempo(this.tempoRate, this.pitchSemitones);
    const cachedHq = usePitchTempo
      ? this.backingProcessor.getCachedHqBuffer(this.tempoRate, this.pitchSemitones)
      : null;
    const audibleForPocket = includeTracks ? this.getAudibleTracks() : [];

    const applyLiveHarpPocket = (srcBuf: AudioBuffer, tempoScale: number): AudioBuffer => {
      if (!includeTracks || this.harpPocketMode === 'off' || audibleForPocket.length === 0) {
        return srcBuf;
      }
      const chCount = Math.min(2, srcBuf.numberOfChannels);
      const chs: Float32Array[] = [];
      for (let c = 0; c < chCount; c++) {
        chs.push(srcBuf.getChannelData(c));
      }
      const guide = buildHarpSidechainGuide(
        audibleForPocket.map((t) => ({
          samples: t.buffer.getChannelData(0),
          sampleRate: t.buffer.sampleRate,
          offsetMs: t.offsetMs ?? 0,
          volume: t.volume,
        })),
        srcBuf.length,
        srcBuf.sampleRate,
        tempoScale
      );
      const pocketed = applyHarpPocketToBacking(chs, guide, srcBuf.sampleRate, this.harpPocketMode);
      const out = ctx.createBuffer(chCount, srcBuf.length, srcBuf.sampleRate);
      for (let c = 0; c < chCount; c++) {
        out.copyToChannel(new Float32Array(pocketed[c]), c);
      }
      return out;
    };

    if (effectiveBacking && this.backingGain) {
      const src = ctx.createBufferSource();
      const envGain = ctx.createGain();
      envGain.gain.setValueAtTime(0, ctx.currentTime);
      envGain.gain.setValueAtTime(0, startAt);
      envGain.gain.linearRampToValueAtTime(1.0, startAt + 0.015);
      envGain.connect(this.backingGain);
      this.backingEnvGain = envGain;

      if (cachedHq) {
        this.backingUsingHqBuffer = true;
        const playBuf = applyLiveHarpPocket(cachedHq, 1.0);
        src.buffer = playBuf;
        src.playbackRate.value = 1.0;
        src.detune.value = 0;
        src.connect(envGain);
        if (this.loopEnabled && this.loopB > this.loopA + 0.2) {
          const scale = Math.max(0.25, this.tempoRate);
          src.loop = true;
          src.loopStart = this.loopA / scale;
          src.loopEnd = this.loopB / scale;
        } else {
          remainingNonLoopSources++;
          src.onended = handleSourceEnded;
        }
        const scaledStart = startOffset / Math.max(0.25, this.tempoRate);
        src.start(startAt, Math.min(scaledStart, Math.max(0, playBuf.duration - 0.05)));
      } else {
        this.backingUsingHqBuffer = false;
        const playBuf = applyLiveHarpPocket(effectiveBacking, this.tempoRate);
        src.buffer = playBuf;
        src.playbackRate.value = this.tempoRate;
        const pitchNode = usePitchTempo
          ? createPitchShifterNode(ctx, this.tempoRate, this.pitchSemitones)
          : null;
        if (pitchNode) {
          src.detune.value = 0;
          src.connect(pitchNode);
          pitchNode.connect(envGain);
          this.backingPitchNode = pitchNode;
        } else {
          src.detune.value = this.pitchSemitones * 100;
          src.connect(envGain);
        }
        if (this.loopEnabled && this.loopB > this.loopA + 0.2) {
          src.loop = true;
          src.loopStart = this.loopA;
          src.loopEnd = this.loopB;
        } else {
          remainingNonLoopSources++;
          src.onended = handleSourceEnded;
        }
        src.start(startAt, Math.min(startOffset, Math.max(0, playBuf.duration - 0.05)));
      }
      this.backingSource = src;
    } else {
      this.backingUsingHqBuffer = false;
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
        tSrc.buffer = applyNoiseGateToBuffer(
          ctx,
          track.buffer,
          this.noiseGate.isEnabled(),
          this.noiseGate.getThresholdDb()
        );
        const dsp = createDspChain(ctx, this.getPresetById(track.presetId));
        const tGain = ctx.createGain();
        const trackStartAt = startAt + whenOffset;
        const playDur = track.buffer.duration - bufOffset;
        applyTrackFadeEnvelope(
          tGain.gain,
          trackStartAt,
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
        tSrc.start(trackStartAt, bufOffset);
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
      const elapsed = Math.max(0, (this.ctx.currentTime - this.playStartCtxTime) * this.tempoRate);
      this.playOffsetSec = resetOffset ? 0 : this.playOffsetSec + elapsed;
    }
    this.isPlaying = false;
    const oldSrc = this.backingSource;
    const oldEnv = this.backingEnvGain;
    const oldPitch = this.backingPitchNode;
    this.backingSource = null;
    this.backingEnvGain = null;
    this.backingPitchNode = null;
    this.backingUsingHqBuffer = false;

    if (oldSrc) {
      oldSrc.onended = null;
      if (oldEnv && this.ctx) {
        const now = this.ctx.currentTime;
        oldEnv.gain.cancelScheduledValues(now);
        oldEnv.gain.setValueAtTime(oldEnv.gain.value, now);
        oldEnv.gain.linearRampToValueAtTime(0.0001, now + 0.012);
        try {
          oldSrc.stop(now + 0.014);
        } catch {
          // ignore
        }
        window.setTimeout(() => {
          try {
            oldSrc.disconnect();
          } catch {
            // ignore
          }
          try {
            oldPitch?.disconnect();
          } catch {
            // ignore
          }
          try {
            oldEnv.disconnect();
          } catch {
            // ignore
          }
        }, 40);
      } else {
        try {
          oldSrc.stop();
        } catch {
          // ignore
        }
        try {
          oldSrc.disconnect();
        } catch {
          // ignore
        }
        oldPitch?.disconnect();
        oldEnv?.disconnect();
      }
    } else {
      oldPitch?.disconnect();
      oldEnv?.disconnect();
    }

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
    const elapsed = Math.max(0, (this.ctx.currentTime - this.playStartCtxTime) * this.tempoRate);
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
    if (this.preRecordEnabled && this.preRecordChunks.length > 0) {
      this.recordedChunks.push(...this.preRecordChunks);
      this.preRecordChunks = [];
      this.preRecordTotalSamples = 0;
    }
    this.recordedPitchFrames = [];
    this.liveRecordingPeaks = [];
    this.recordingStartPerfMs = performance.now();
    this.lastPitchLogPerfMs = 0;
    this.noiseGate.reset();
    this.recordingWithPlayAlong = withPlayAlong;
    this.isRecording = true;
    if (this.audioBackend === 'wasapi' && isTauriRuntime()) {
      void wasapiStartRecording();
    }
    if (withPlayAlong && (this.backingProcessor.getRawBuffer() || this.tracks.length > 0)) {
      this.startPlayback(0, true);
    }
  }

  async stopRecordingAuto(): Promise<HarpTrackMeta | null> {
    if (this.audioBackend === 'wasapi' && isTauriRuntime()) {
      this.isRecording = false;
      this.stopPlayback(true);
      const list = await this.stopNativeWasapiRecordingAndAddTrack(
        undefined,
        this.recordingWithPlayAlong
      );
      return list && list.length > 0 ? list[list.length - 1] : null;
    }
    if (
      this.recorderNode &&
      typeof AudioWorkletNode !== 'undefined' &&
      this.recorderNode instanceof AudioWorkletNode
    ) {
      flushRecorderWorklet(this.recorderNode);
      await new Promise((r) => window.setTimeout(r, 25));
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
      pitchTrack: this.recordedPitchFrames.length > 0 ? [...this.recordedPitchFrames] : undefined,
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
      pitchTrack: t.pitchTrack,
    };
  }

  getA4Hz(): number {
    return this.a4Hz;
  }

  private mixAudioBufferToMono(buffer: AudioBuffer): Float32Array {
    if (buffer.numberOfChannels <= 1) {
      return buffer.getChannelData(0).slice();
    }
    const len = buffer.length;
    const chCount = buffer.numberOfChannels;
    const mono = new Float32Array(len);
    for (let c = 0; c < chCount; c++) {
      const ch = buffer.getChannelData(c);
      for (let i = 0; i < len; i++) {
        mono[i] += ch[i];
      }
    }
    const inv = 1 / chCount;
    for (let i = 0; i < len; i++) {
      mono[i] *= inv;
    }
    return mono;
  }

  getTrackPcm(id: string): { samples: Float32Array; sampleRate: number; durationSec: number } | null {
    const target = this.tracks.find((t) => t.id === id);
    if (!target) return null;
    return {
      samples: this.mixAudioBufferToMono(target.buffer),
      sampleRate: target.buffer.sampleRate,
      durationSec: target.buffer.duration,
    };
  }

  async decodeAudioFileToMono(
    arrayBuffer: ArrayBuffer
  ): Promise<{ samples: Float32Array; sampleRate: number; durationSec: number }> {
    const ctx = this.ensureContext();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    return {
      samples: this.mixAudioBufferToMono(decoded),
      sampleRate: decoded.sampleRate,
      durationSec: decoded.duration,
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

  private pushTrackUndoSnapshot(): void {
    this.trackHistory.push(this.tracks);
  }

  canUndo(): boolean {
    return this.trackHistory.canUndo();
  }

  canRedo(): boolean {
    return this.trackHistory.canRedo();
  }

  undoTrackEdit(): HarpTrackMeta[] | null {
    const prev = this.trackHistory.undo(this.tracks);
    if (!prev) return null;
    this.tracks = prev;
    return this.getTracks();
  }

  redoTrackEdit(): HarpTrackMeta[] | null {
    const next = this.trackHistory.redo(this.tracks);
    if (!next) return null;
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
    this.exportLoudnessPresetId = enabled ? 'bilibili' : 'original';
  }

  getExportLoudnessNormalize(): boolean {
    return this.exportLoudnessPresetId !== 'original';
  }

  setExportLoudnessPreset(presetId: LoudnessPresetId): void {
    this.exportLoudnessPresetId = presetId;
  }

  getExportLoudnessPreset(): LoudnessPresetId {
    return this.exportLoudnessPresetId;
  }

  getLastExportLoudnessResult(): ExportLoudnessSummary | null {
    return this.lastExportLoudnessResult;
  }

  private async resolveOfflineBackingParams(): Promise<{
    backingBuffer: AudioBuffer | null;
    backingPreProcessed: boolean;
  }> {
    const rawEffective = this.getEffectiveBackingBuffer();
    if (!rawEffective) {
      return { backingBuffer: null, backingPreProcessed: false };
    }
    if (
      needsBackingPitchTempo(this.tempoRate, this.pitchSemitones) &&
      this.backingProcessor.isHqEnabled() &&
      isTauriRuntime()
    ) {
      const hq = await this.backingProcessor.renderHqBuffer(
        () => this.ensureContext(),
        this.tempoRate,
        this.pitchSemitones
      );
      if (hq) {
        return { backingBuffer: hq, backingPreProcessed: true };
      }
    }
    return { backingBuffer: rawEffective, backingPreProcessed: false };
  }

  async analyzeMixLoudness(): Promise<LoudnessSelfCheckReport | null> {
    const { backingBuffer, backingPreProcessed } = await this.resolveOfflineBackingParams();
    return analyzeMixLoudnessReport(
      {
        onlyTracks: false,
        backingBuffer,
        backingPreProcessed,
        backingVolume: this.backingVolume,
        tempoRate: this.tempoRate,
        pitchSemitones: this.pitchSemitones,
        audibleTracks: this.getAudibleTracks(),
        resolvePreset: (id) => this.getPresetById(id),
        noiseGate: {
          enabled: this.noiseGate.isEnabled(),
          thresholdDb: this.noiseGate.getThresholdDb(),
        },
        harpPocketMode: this.harpPocketMode,
      },
      this.exportLoudnessPresetId
    );
  }

  /** 采样 1.2 秒纯环境底噪用于后续频谱降噪（同时兼容 WebAudio 与 WASAPI） */
  async captureNoiseProfile(durationMs = 1200): Promise<{ ok: boolean }> {
    const useWasapi = this.audioBackend === 'wasapi' && isTauriRuntime();
    if ((!useWasapi && !this.micStream) || this.isRecording || this.isCalibrating) {
      return { ok: false };
    }
    let merged: Float32Array;
    if (useWasapi) {
      this.isCalibrating = true;
      try {
        await wasapiStartRecording();
        await new Promise((r) => window.setTimeout(r, durationMs));
        const payload = await wasapiStopRecording();
        if (payload.samples.length < 1024) return { ok: false };
        merged = new Float32Array(payload.samples);
      } catch {
        return { ok: false };
      } finally {
        this.isCalibrating = false;
      }
    } else {
      this.calibratingChunks = [];
      this.isCalibrating = true;
      await new Promise((r) => window.setTimeout(r, durationMs));
      this.isCalibrating = false;

      const totalLen = this.calibratingChunks.reduce((acc, c) => acc + c.length, 0);
      if (totalLen < 1024) return { ok: false };

      merged = new Float32Array(totalLen);
      let offset = 0;
      for (const c of this.calibratingChunks) {
        merged.set(c, offset);
        offset += c.length;
      }
      this.calibratingChunks = [];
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
    const res = await denoiseTrackBuffer(this.ensureContext(), target.buffer, this.noiseProfile);
    target.buffer = res.buffer;
    target.peaks = res.peaks;
    return { tracks: this.getTracks(), usedCapturedProfile: res.usedCapturedProfile };
  }

  /** 对单轨指定时间区间执行静音（去除换气/喷麦杂音） */
  silenceTrackRegion(trackId: string, startSec: number, endSec: number): HarpTrackMeta[] | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const res = silenceTrackBuffer(this.ensureContext(), target.buffer, startSec, endSec);
    target.buffer = res.buffer;
    target.peaks = res.peaks;
    return this.getTracks();
  }

  /** 将单轨裁剪为指定时间区间（保持时间轴对齐） */
  trimTrackRegion(trackId: string, startSec: number, endSec: number): HarpTrackMeta[] | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const res = trimTrackBuffer(this.ensureContext(), target.buffer, startSec, endSec);
    if (!res) return this.getTracks();
    target.buffer = res.buffer;
    target.durationSec = res.buffer.duration;
    target.offsetMs += res.offsetDeltaMs;
    target.peaks = res.peaks;
    return this.getTracks();
  }

  /** 对单轨执行瞬态消咔哒（消除半音阶推杆声与口水音尖峰） */
  declickTrack(trackId: string): { tracks: HarpTrackMeta[]; clicksRemoved: number } | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const res = declickTrackBuffer(this.ensureContext(), target.buffer);
    target.buffer = res.buffer;
    target.peaks = res.peaks;
    return { tracks: this.getTracks(), clicksRemoved: res.clicksRemoved };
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
    const res = debreathTrackBuffer(this.ensureContext(), target.buffer);
    target.buffer = res.buffer;
    target.peaks = res.peaks;
    return { tracks: this.getTracks(), breathRegions: res.breathRegions };
  }

  /** 对单轨执行低频气流防喷麦处理 */
  depopTrack(trackId: string): { tracks: HarpTrackMeta[]; popsSuppressed: number } | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const res = depopTrackBuffer(this.ensureContext(), target.buffer);
    target.buffer = res.buffer;
    target.peaks = res.peaks;
    return { tracks: this.getTracks(), popsSuppressed: res.popsSuppressed };
  }

  /** 多轨试唱精选拼合（Comping）：按选定片段顺序交叉淡入淡出合成为一条新主轨 */
  compTracks(
    selections: { trackId: string; startSec: number; endSec: number }[],
    options?: { muteSourceTrackIds?: string[] }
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
    const seq = this.trackSeq++;
    const compedTrack = compTrackSegments(
      this.ensureContext(),
      resolved,
      `track-comp-${Date.now()}-${seq}`,
      seq
    );
    if (!compedTrack) return null;
    if (options?.muteSourceTrackIds?.length) {
      const muteSet = new Set(options.muteSourceTrackIds);
      for (const tr of this.tracks) {
        if (muteSet.has(tr.id)) {
          tr.muted = true;
        }
      }
    }
    this.tracks.push(compedTrack);
    return this.getTracks();
  }

  /** 智能母带分析与一键润色：生成专属防刺耳/压缩/混响预设并应用到指定音轨 */
  smartMasterTrack(trackId: string): SmartMasterResult | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const { result, customPreset } = smartMasterTrackBuffer(target);
    this.presetRegistry.set(customPreset.id, customPreset);
    target.presetId = customPreset.id;
    target.volume = result.recommendedVolume;
    return result;
  }

  /** 按静音停顿自动将长干声切分为多个独立 Take 音轨 */
  splitTrackIntoTakes(trackId: string): { tracks: HarpTrackMeta[]; splitCount: number } | null {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target) return null;
    this.pushTrackUndoSnapshot();
    const { createdTracks, splitCount } = splitTrackIntoTakeBuffers(
      this.ensureContext(),
      target,
      () => this.trackSeq++
    );
    if (createdTracks.length === 0) {
      return { tracks: this.getTracks(), splitCount };
    }
    this.pushTrackUndoSnapshot();
    target.muted = true;
    this.tracks.push(...createdTracks);
    return { tracks: this.getTracks(), splitCount };
  }

  /** Punch-In 局部补录：预滚播放 -> 到达 A 点自动切入录音 -> 到达 B 点自动停止、精确裁剪并对齐（可选无缝覆盖进指定音轨） */
  startPunchInRecording(
    preRollSec: number,
    punchASec: number,
    punchBSec: number,
    onPhaseChange: (phase: 'preroll' | 'recording' | 'done') => void,
    onAutoStop: (track: HarpTrackMeta | null) => void,
    targetTrackId?: string
  ): { cancel: () => void } {
    const punchTarget = targetTrackId ? this.tracks.find((t) => t.id === targetTrackId) ?? null : null;
    const wasTargetMuted = punchTarget ? punchTarget.muted : false;
    const restoreTargetMute = () => {
      if (punchTarget) {
        punchTarget.muted = wasTargetMuted;
      }
    };
    return startPunchInSession(
      {
        ensureContext: () => this.ensureContext(),
        getTempoRate: () => this.tempoRate,
        getAudioBackend: () => this.audioBackend,
        getLoopState: () => ({ enabled: this.loopEnabled, a: this.loopA, b: this.loopB }),
        setLoop: (en, a, b) => this.setLoop(en, a, b),
        resetRecorderBuffers: (withPlayAlong) => {
          this.recordedChunks = [];
          this.noiseGate.reset();
          this.recordingWithPlayAlong = withPlayAlong;
        },
        setIsRecording: (rec) => {
          this.isRecording = rec;
        },
        startPlayback: (fromSec, includeTracks) => this.startPlayback(fromSec, includeTracks),
        stopPlayback: (resetOffset) => this.stopPlayback(resetOffset),
        stopNativeWasapiRecordingAndAddTrack: (name, suppressComp) =>
          this.stopNativeWasapiRecordingAndAddTrack(name, suppressComp),
        flushRecorderWorkletIfNeeded: async () => {
          if (
            this.recorderNode &&
            typeof AudioWorkletNode !== 'undefined' &&
            this.recorderNode instanceof AudioWorkletNode
          ) {
            flushRecorderWorklet(this.recorderNode);
            await new Promise((r) => window.setTimeout(r, 25));
          }
        },
        stopRecording: () => this.stopRecording(),
        finalizePunchTrack: (trackId, targetPunchSec, safeA, safeB) => {
          restoreTargetMute();
          const created = this.tracks.find((t) => t.id === trackId);
          if (!created) return null;
          const ctx = this.ensureContext();
          const maxSamples = Math.max(1, Math.round(targetPunchSec * created.buffer.sampleRate));
          if (created.buffer.length > maxSamples) {
            const trimmed = ctx.createBuffer(1, maxSamples, created.buffer.sampleRate);
            trimmed.copyToChannel(created.buffer.getChannelData(0).subarray(0, maxSamples), 0);
            created.buffer = trimmed;
            created.durationSec = trimmed.duration;
            created.peaks = computeWaveformPeaks(trimmed, 80);
          }

          if (punchTarget && this.tracks.includes(punchTarget)) {
            this.pushTrackUndoSnapshot();
            const baseCh = punchTarget.buffer.getChannelData(0);
            const punchCh = created.buffer.getChannelData(0);
            const punchStartSec = Math.max(0, safeA - this.latencyCompensationMs / 1000);
            const baseOffsetSec = punchTarget.offsetMs / 1000;
            const spliced = punchInSpliceAudio(
              baseCh,
              punchCh,
              punchTarget.buffer.sampleRate,
              baseOffsetSec,
              punchStartSec,
              15
            );
            const nextBuf = ctx.createBuffer(1, spliced.samples.length, punchTarget.buffer.sampleRate);
            nextBuf.copyToChannel(new Float32Array(spliced.samples), 0);
            punchTarget.buffer = nextBuf;
            punchTarget.offsetMs = Math.round(spliced.offsetSec * 1000);
            punchTarget.durationSec = nextBuf.duration;
            punchTarget.peaks = computeWaveformPeaks(nextBuf, 80);
            // 移除临时生成的独立补录轨
            this.tracks = this.tracks.filter((t) => t.id !== created.id);
            return this.toMeta(punchTarget);
          }

          created.name = `补录 ${safeA.toFixed(1)}s-${safeB.toFixed(1)}s`;
          created.offsetMs = Math.round(safeA * 1000) - this.latencyCompensationMs;
          created.fadeInMs = 25;
          created.fadeOutMs = 35;
          return this.toMeta(created);
        },
      },
      preRollSec,
      punchASec,
      punchBSec,
      (phase) => {
        if (punchTarget) {
          if (phase === 'recording') {
            punchTarget.muted = true;
          } else if (phase === 'done') {
            restoreTargetMute();
          }
        }
        onPhaseChange(phase);
      },
      onAutoStop
    );
  }

  pollMeterAndPitch(): MeterAndPitchFrame {
    if (this.audioBackend === 'wasapi' && isTauriRuntime() && this.latestWasapiFrame) {
      if (this.wasapiFrameSeq === this.lastConsumedWasapiSeq && this.lastWasapiMeterFrame) {
        return this.lastWasapiMeterFrame;
      }
      this.lastConsumedWasapiSeq = this.wasapiFrameSeq;
      const f = this.latestWasapiFrame;
      const matched = this.buildPitchMatchFrame(
        f.rms,
        f.peak,
        f.clipping,
        f.pitchHz,
        f.confidence
      );
      this.lastWasapiMeterFrame = matched;
      return matched;
    }
    if (!this.analyser || !this.ctx) {
      return EMPTY_METER_PITCH_FRAME;
    }
    if (!this.meterTimeDomainBuf || this.meterTimeDomainBuf.length !== this.analyser.fftSize) {
      this.meterTimeDomainBuf = new Float32Array(this.analyser.fftSize);
    }
    const buf = this.meterTimeDomainBuf;
    this.analyser.getFloatTimeDomainData(buf);

    const { rms, peak, clipping } = computeTimeDomainMeter(buf);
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
    if (this.isRecording) {
      this.liveRecordingPeaks.push(peak);
      if (this.liveRecordingPeaks.length > 2400) {
        this.liveRecordingPeaks.shift();
      }
    }

    const { frame, nextSmoothedPitchHz } = smoothAndMatchPitchFrame({
      rms,
      peak,
      clipping,
      rawFreq,
      confidence,
      prevSmoothedPitchHz: this.smoothedPitchHz,
      harmonicaType: this.harmonicaType,
      harmonicaKey: this.harmonicaKey,
      a4Hz: this.a4Hz,
      diatonicTuning: this.diatonicTuning,
      chromaticTuning: this.chromaticTuning,
      customTuningHolesC: this.customTuningHolesC,
    });
    this.smoothedPitchHz = nextSmoothedPitchHz;

    if (this.isRecording && frame.match) {
      const now = performance.now();
      if (now - this.lastPitchLogPerfMs >= 65) {
        this.lastPitchLogPerfMs = now;
        this.recordedPitchFrames.push({
          tSec: Number(((now - this.recordingStartPerfMs) / 1000).toFixed(2)),
          holeLabel: frame.match.holeLabel,
          cents: Math.round(frame.match.centsOffset),
          isBend: frame.match.action.includes('bend') || frame.match.action.includes('over'),
          targetMidi: frame.match.targetMidi,
          action: frame.match.action,
        });
      }
    }

    return frame;
  }

  /** 3 秒试音定标向导：检测最大吹奏动态是否过载或过小 */
  async runGainCheck(durationMs = 3000): Promise<{
    ok: boolean;
    peakDbfs: number;
    rmsDbfs: number;
    status: 'too_hot' | 'optimal' | 'too_quiet' | 'no_signal';
  }> {
    return runGainCheckSession(
      {
        getAudioBackend: () => this.audioBackend,
        hasMicStream: () => Boolean(this.micStream),
        isBusy: () => this.isRecording || this.isCalibrating,
        setIsCalibrating: (v) => {
          this.isCalibrating = v;
        },
        resetCalibratingChunks: () => {
          this.calibratingChunks = [];
        },
        takeCalibratingChunks: () => {
          const chunks = this.calibratingChunks;
          this.calibratingChunks = [];
          return chunks;
        },
      },
      durationMs
    );
  }

  /** AB 循环多遍叠录（Loop Take Lanes）：每遍循环结束自动切分并静音旧 Take，方便后续 Comping */
  startLoopTakeRecording(
    onTakeAdded: (tracks: HarpTrackMeta[], takeNumber: number) => void
  ): { stop: () => Promise<HarpTrackMeta | null> } {
    return startLoopTakeSession(
      {
        ensureContext: () => this.ensureContext(),
        getLoopState: () => ({ a: this.loopA, b: this.loopB }),
        getTempoRate: () => this.tempoRate,
        getAudioBackend: () => this.audioBackend,
        setLoop: (en, a, b) => this.setLoop(en, a, b),
        beginLoopTakeCapture: () => {
          this.recordedChunks = [];
          this.recordedPitchFrames = [];
          this.liveRecordingPeaks = [];
          this.recordingStartPerfMs = performance.now();
          this.lastPitchLogPerfMs = 0;
          this.recordingWithPlayAlong = true;
        },
        setIsRecording: (rec) => {
          this.isRecording = rec;
        },
        startPlayback: (fromSec, includeTracks) => this.startPlayback(fromSec, includeTracks),
        stopPlayback: (resetOffset) => this.stopPlayback(resetOffset),
        flushRecorderWorkletIfNeeded: async () => {
          if (
            this.recorderNode &&
            typeof AudioWorkletNode !== 'undefined' &&
            this.recorderNode instanceof AudioWorkletNode
          ) {
            flushRecorderWorklet(this.recorderNode);
            await new Promise((r) => window.setTimeout(r, 25));
          }
        },
        consumeWebRecordedAndPitch: (clearLivePeaks) => {
          const chunks = this.recordedChunks;
          this.recordedChunks = [];
          const pitchSnap = this.resetTakeTiming(clearLivePeaks);
          return { chunks, pitchSnap };
        },
        resetTakeTiming: (clearLivePeaks) => {
          const pitchSnap = [...this.recordedPitchFrames];
          this.recordedPitchFrames = [];
          this.recordingStartPerfMs = performance.now();
          this.lastPitchLogPerfMs = 0;
          if (clearLivePeaks) {
            this.liveRecordingPeaks = [];
          }
          return pitchSnap;
        },
        commitLoopTakeTrack: (buf, pitchSnap, takeNumber, a, b, muteNewTrack, previousCreatedIds) => {
          for (const prevId of previousCreatedIds) {
            const prev = this.tracks.find((t) => t.id === prevId);
            if (prev) prev.muted = true;
          }
          const newTrack = buildLoopTakeInternalTrack({
            seq: this.trackSeq++,
            takeNumber,
            a,
            b,
            presetId: this.activePreset.id,
            muted: muteNewTrack,
            latencyCompensationMs: this.latencyCompensationMs,
            buffer: buf,
            pitchTrack: pitchSnap,
          });
          this.tracks.push(newTrack);
          return {
            id: newTrack.id,
            meta: this.toMeta(newTrack),
            tracks: this.getTracks(),
          };
        },
      },
      onTakeAdded
    );
  }

  private resetTakeTiming(clearLivePeaks: boolean): RecordedPitchPoint[] {
    const pitchSnap = [...this.recordedPitchFrames];
    this.recordedPitchFrames = [];
    this.recordingStartPerfMs = performance.now();
    this.lastPitchLogPerfMs = 0;
    if (clearLivePeaks) {
      this.liveRecordingPeaks = [];
    }
    return pitchSnap;
  }

  private async renderMixToAudioBuffer(
    onlyTracks = false,
    onProgress?: (progress: number, stage: string) => void
  ): Promise<AudioBuffer | null> {
    if (!onlyTracks) {
      onProgress?.(0.12, '正在准备伴奏音频...');
    }
    const { backingBuffer, backingPreProcessed } = onlyTracks
      ? { backingBuffer: null, backingPreProcessed: false }
      : await this.resolveOfflineBackingParams();
    const { buffer, loudnessResult } = await renderAndNormalizeMix(
      {
        onlyTracks,
        backingBuffer,
        backingPreProcessed,
        backingVolume: this.backingVolume,
        tempoRate: this.tempoRate,
        pitchSemitones: this.pitchSemitones,
        audibleTracks: this.getAudibleTracks(),
        resolvePreset: (id) => this.getPresetById(id),
        noiseGate: {
          enabled: this.noiseGate.isEnabled(),
          thresholdDb: this.noiseGate.getThresholdDb(),
        },
        harpPocketMode: onlyTracks ? 'off' : this.harpPocketMode,
      },
      this.exportLoudnessPresetId,
      (stage) => {
        if (stage === 'render') {
          onProgress?.(0.24, '正在离线混音多轨音频...');
        } else if (stage === 'loudness') {
          onProgress?.(0.48, '正在进行响度测量与标准化...');
        }
      }
    );
    if (loudnessResult) {
      this.lastExportLoudnessResult = loudnessResult;
    }
    return buffer;
  }

  async exportMixWav(
    onProgress?: (progress: number, stage: string) => void
  ): Promise<Uint8Array | null> {
    const rendered = await this.renderMixToAudioBuffer(false, onProgress);
    if (!rendered) return null;
    onProgress?.(0.68, '正在编码 WAV 无损音频...');
    await new Promise<void>((r) => setTimeout(r, 0));
    const bytes = encodeAudioBufferToWav(rendered);
    onProgress?.(0.92, '音频编码完成，准备写入文件...');
    return bytes;
  }

  async exportMixMp3(
    kbps = 320,
    onProgress?: (progress: number, stage: string) => void
  ): Promise<Uint8Array | null> {
    const rendered = await this.renderMixToAudioBuffer(false, onProgress);
    if (!rendered) return null;
    onProgress?.(0.56, '正在分块编码 MP3 (320kbps)...');
    const bytes = await encodeAudioBufferToMp3Async(rendered, kbps, (ratio) => {
      onProgress?.(
        0.56 + ratio * 0.36,
        `正在编码 MP3 (${Math.round(ratio * 100)}%)...`
      );
    });
    onProgress?.(0.92, 'MP3 编码完成，准备写入文件...');
    return bytes;
  }

  async exportMixFlac(
    onProgress?: (progress: number, stage: string) => void
  ): Promise<Uint8Array | null> {
    if (!isTauriRuntime()) return null;
    const rendered = await this.renderMixToAudioBuffer(false, onProgress);
    if (!rendered) return null;
    onProgress?.(0.66, '正在使用原生引擎编码 FLAC 无损音频...');
    await new Promise<void>((r) => setTimeout(r, 0));
    const bytes = await encodeAudioBufferToFlac(rendered);
    onProgress?.(0.92, 'FLAC 编码完成，准备写入文件...');
    return bytes;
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

  exportProjectData(
    customPresets: DspPreset[],
    extras?: {
      songMeta?: SongProjectMeta;
      linkedScore?: SongLinkedScore;
      sectionMarkers?: BackingSectionMarker[];
      jamConfig?: SerializedJamConfig;
    }
  ): HarpProjectFile {
    return serializeEngineProject({
      harmonicaType: this.harmonicaType,
      harmonicaKey: this.harmonicaKey,
      a4Hz: this.a4Hz,
      backingBuffer: this.backingProcessor.getRawBuffer(),
      backingTrackName: this.backingTrackName,
      backingVolume: this.backingVolume,
      tempoRate: this.tempoRate,
      pitchSemitones: this.pitchSemitones,
      loopEnabled: this.loopEnabled,
      loopA: this.loopA,
      loopB: this.loopB,
      vocalCutStrength: this.backingProcessor.getVocalCut(),
      harpPocketMode: this.harpPocketMode,
      hqPitchEnabled: this.backingProcessor.isHqEnabled(),
      beatGrid: this.backingBeatGrid,
      sectionMarkers: extras?.sectionMarkers,
      songMeta: extras?.songMeta,
      linkedScore: extras?.linkedScore,
      jamConfig: extras?.jamConfig,
      tracks: this.tracks,
      customPresets,
    });
  }

  async exportProjectDataAsync(
    customPresets: DspPreset[],
    extras?: {
      songMeta?: SongProjectMeta;
      linkedScore?: SongLinkedScore;
      sectionMarkers?: BackingSectionMarker[];
      jamConfig?: SerializedJamConfig;
    },
    onProgress?: (progress: number, stage: string) => void
  ): Promise<HarpProjectFile> {
    return serializeEngineProjectAsync(
      {
        harmonicaType: this.harmonicaType,
        harmonicaKey: this.harmonicaKey,
        a4Hz: this.a4Hz,
        backingBuffer: this.backingProcessor.getRawBuffer(),
        backingTrackName: this.backingTrackName,
        backingVolume: this.backingVolume,
        tempoRate: this.tempoRate,
        pitchSemitones: this.pitchSemitones,
        loopEnabled: this.loopEnabled,
        loopA: this.loopA,
        loopB: this.loopB,
        vocalCutStrength: this.backingProcessor.getVocalCut(),
        harpPocketMode: this.harpPocketMode,
        hqPitchEnabled: this.backingProcessor.isHqEnabled(),
        beatGrid: this.backingBeatGrid,
        sectionMarkers: extras?.sectionMarkers,
        songMeta: extras?.songMeta,
        linkedScore: extras?.linkedScore,
        jamConfig: extras?.jamConfig,
        tracks: this.tracks,
        customPresets,
      },
      onProgress
    );
  }

  exportHarpPackMedia(): {
    backingTrack: { name: string; wavBase64: string } | null;
    referenceTrack: { name: string; wavBase64: string } | null;
  } {
    const rawBacking = this.backingProcessor.getRawBuffer();
    const audible = this.getAudibleTracks();
    const firstTrack = audible[0] ?? this.tracks[0] ?? null;
    return {
      backingTrack: rawBacking
        ? {
            name: this.backingTrackName || 'backing.wav',
            wavBase64: audioBufferToWavBase64(rawBacking),
          }
        : null,
      referenceTrack: firstTrack
        ? {
            name: `${firstTrack.name}.wav`,
            wavBase64: audioBufferToWavBase64(firstTrack.buffer),
          }
        : null,
    };
  }

  getMemoryStats(): AudioMemoryStats {
    const bp = this.backingProcessor.getCacheMemoryBytes();
    const tracksBytes = this.tracks.reduce(
      (sum, tr) => sum + tr.buffer.length * Math.max(1, tr.buffer.numberOfChannels) * 4,
      0
    );
    const undoRetainedBytes = this.trackHistory.getUniqueRetainedBytes(this.tracks);
    const backingCacheBytes = bp.vocalCutBytes + bp.hqBytes;
    return {
      backingRawBytes: bp.rawBytes,
      backingCacheBytes,
      tracksBytes,
      undoRetainedBytes,
      totalBytes: bp.totalBytes + tracksBytes + undoRetainedBytes,
    };
  }

  releaseUnusedCaches(): number {
    const before = this.getMemoryStats();
    this.backingProcessor.clearCache();
    this.backingUsingHqBuffer = false;
    this.trackHistory.clear();
    if (!this.isRecording) {
      this.recordedChunks = [];
      this.recordedPitchFrames = [];
    }
    const after = this.getMemoryStats();
    return Math.max(0, before.totalBytes - after.totalBytes);
  }

  async loadProjectData(project: HarpProjectFile): Promise<{
    backingInfo: BackingTrackInfo | null;
    tracks: HarpTrackMeta[];
  }> {
    this.stopPlayback(true);
    if (this.hqRenderTimer !== null) {
      window.clearTimeout(this.hqRenderTimer);
      this.hqRenderTimer = null;
    }
    this.releaseUnusedCaches();
    this.backingProcessor.setBackingBuffer(null);
    const ctx = this.ensureContext();

    this.harmonicaType = project.harmonicaType;
    this.harmonicaKey = project.harmonicaKey;

    const restored = await deserializeEngineProject(ctx, project);
    this.a4Hz = restored.a4Hz;
    this.backingTrackName = restored.backingTrackName;
    this.backingProcessor.setBackingBuffer(restored.backingBuffer);
    this.backingBeatGrid =
      project.beatGrid ??
      (restored.backingBuffer
        ? analyzeBackingBeatGrid(
            restored.backingBuffer.getChannelData(0),
            restored.backingBuffer.sampleRate,
            restored.backingBuffer.duration
          )
        : null);

    const bp = project.backingParams;
    this.backingProcessor.setVocalCut(
      typeof bp.vocalCutStrength === 'number' ? bp.vocalCutStrength : 0
    );
    this.harpPocketMode = bp.harpPocketMode ?? 'off';
    if (typeof bp.hqPitchEnabled === 'boolean') {
      this.backingProcessor.setHqEnabled(bp.hqPitchEnabled);
    }
    this.setBackingVolume(bp.volume);
    this.setTempoAndPitch(bp.tempoRate, bp.pitchSemitones);
    this.setLoop(bp.loopEnabled, bp.loopA, bp.loopB);

    this.tracks = restored.tracks;
    this.trackSeq = restored.tracks.length + 1;

    return {
      backingInfo: restored.backingPeakInfo
        ? { ...restored.backingPeakInfo, beatGrid: this.backingBeatGrid }
        : null,
      tracks: this.getTracks(),
    };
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

  async stopNativeWasapiRecordingAndAddTrack(
    name?: string,
    withPlayAlong = false
  ): Promise<HarpTrackMeta[] | null> {
    if (!isTauriRuntime()) return null;
    const payload = await wasapiStopRecording();
    if (!payload.samples.length || payload.sampleRate <= 0) return null;
    const ctx = this.ensureContext();
    const buf = ctx.createBuffer(1, payload.samples.length, payload.sampleRate);
    buf.copyToChannel(new Float32Array(payload.samples), 0);
    const seq = this.trackSeq++;
    const autoOffsetMs =
      withPlayAlong && this.latencyCompensationMs !== 0 ? -this.latencyCompensationMs : 0;
    this.tracks.push({
      id: `track_${Date.now()}_${seq}`,
      name: name ?? `WASAPI 干声轨 #${seq}`,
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
      pitchTrack: this.recordedPitchFrames.length > 0 ? [...this.recordedPitchFrames] : undefined,
    });
    return this.getTracks();
  }

  async pollNativeWasapiFrame(): Promise<NativeMeterFrame | null> {
    if (!isTauriRuntime()) return null;
    return wasapiPollMeterFrame();
  }
}
