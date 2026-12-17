import { isTauriRuntime } from '../adapters/platformAdapter';
import {
  NativeMeterFrame,
  dspEstimateNoiseProfileRust,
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
  wasapiStopRecording,
} from '../adapters/tauriDspBridge';
import type { DspPreset } from '../core/dspPresets';
import { estimateNoiseProfile } from '../core/spectralNoiseReduction';
import { demuxStereoToMono, mergeFloat32Chunks } from './audioEngineUtils';
import { DspChainHandle, createDspChain } from './DspChain';
import {
  InputChannelMode,
  createRecorderWorkletNode,
  ensureRecorderWorklet,
} from './recorderWorklet';

export interface StartWasapiMicOptions {
  deviceId?: string;
  deviceLabel?: string;
  inputChannelMode: InputChannelMode;
  wasapiBufferFrames: number;
  preRecordEnabled: boolean;
  monitorVolume: number;
  monitorEqEnabled: boolean;
  monitorReverbMix: number;
  monitorEnabled: boolean;
  onFrame: (frame: NativeMeterFrame) => void;
}

async function resolveMediaDeviceLabel(
  kind: MediaDeviceKind,
  deviceId?: string,
  deviceLabel?: string,
): Promise<string> {
  let queryName = deviceLabel?.trim() || '';
  if (!queryName && deviceId && navigator.mediaDevices?.enumerateDevices) {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      queryName = all.find((d) => d.kind === kind && d.deviceId === deviceId)?.label ?? '';
    } catch {
      // ignore
    }
  }
  return queryName;
}

export async function listAudioInputDevices(
  allowPrompt = true,
): Promise<{ deviceId: string; label: string }[]> {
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

export async function listAudioOutputDevices(): Promise<{ deviceId: string; label: string }[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter((d) => d.kind === 'audiooutput')
    .map((d, i) => ({
      deviceId: d.deviceId,
      label: d.label || `Speaker ${i + 1}`,
    }));
}

export async function applyAudioOutputDevice(
  ensureContext: () => AudioContext,
  deviceId: string,
  deviceLabel?: string,
): Promise<{ ok: boolean; wasapiFallback: boolean }> {
  let wasapiOk = false;
  let wasapiFallback = false;
  if (isTauriRuntime()) {
    const queryName = await resolveMediaDeviceLabel('audiooutput', deviceId, deviceLabel);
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
  const ctx = ensureContext() as AudioContext & {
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

export async function playOutputTestTone(ensureContext: () => AudioContext): Promise<void> {
  if (isTauriRuntime()) {
    try {
      await wasapiPlayTestTone();
      return;
    } catch {
      // 回退到 WebAudio 测试音
    }
  }
  const ctx = ensureContext();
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

export async function startNativeWasapiMicCapture(opts: StartWasapiMicOptions): Promise<number> {
  const queryName = await resolveMediaDeviceLabel('audioinput', opts.deviceId, opts.deviceLabel);
  await wasapiSetInputChannelMode(opts.inputChannelMode);
  await wasapiSetBufferFrames(opts.wasapiBufferFrames);
  await wasapiSetPreRecordEnabled(opts.preRecordEnabled);
  await wasapiSetMonitorVolume(opts.monitorVolume);
  await wasapiSetMonitorFx(opts.monitorEqEnabled, opts.monitorReverbMix);
  await wasapiSetMonitorEnabled(opts.monitorEnabled);
  await wasapiStartCapture(queryName || undefined);

  let inFlight = false;
  return window.setInterval(() => {
    if (inFlight) return;
    inFlight = true;
    void wasapiPollMeterFrame()
      .then((frame) => {
        opts.onFrame(frame);
      })
      .catch(() => {
        // ignore poll error
      })
      .finally(() => {
        inFlight = false;
      });
  }, 25);
}

export interface StartWebAudioMicOptions {
  ctx: AudioContext;
  deviceId?: string;
  monitorEnabled: boolean;
  monitorVolume: number;
  activePreset: DspPreset;
  getInputChannelMode: () => InputChannelMode;
  onSamples: (samples: Float32Array) => void;
  onMicEnded: () => void;
}

export interface WebAudioMicGraph {
  micStream: MediaStream;
  micSource: MediaStreamAudioSourceNode;
  analyser: AnalyserNode;
  monitorGain: GainNode;
  dspHandle: DspChainHandle;
  recorderNode: AudioNode;
}

export async function setupWebAudioMicGraph(
  opts: StartWebAudioMicOptions,
): Promise<WebAudioMicGraph> {
  const { ctx, deviceId } = opts;
  if (isTauriRuntime()) {
    void wasapiSetMonitorEnabled(false);
  }
  const workletReady = await ensureRecorderWorklet(ctx);

  let micStream: MediaStream;
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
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
      micStream = await navigator.mediaDevices.getUserMedia({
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

  for (const track of micStream.getAudioTracks()) {
    track.onended = () => {
      opts.onMicEnded();
    };
  }

  const micSource = ctx.createMediaStreamSource(micStream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;

  const monitorGain = ctx.createGain();
  monitorGain.gain.value = opts.monitorEnabled ? opts.monitorVolume : 0;

  const dspHandle = createDspChain(ctx, opts.activePreset);
  const silentGain = ctx.createGain();
  silentGain.gain.value = 0;

  const workletRec = workletReady
    ? createRecorderWorkletNode(ctx, opts.onSamples, opts.getInputChannelMode())
    : null;

  let recorderNode: AudioNode;
  if (workletRec) {
    recorderNode = workletRec;
  } else {
    const legacyNode = ctx.createScriptProcessor(2048, 2, 1);
    legacyNode.onaudioprocess = (e) => {
      const ch0 = e.inputBuffer.getChannelData(0);
      const ch1 = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : ch0;
      const out = demuxStereoToMono(
        ch0,
        ch1,
        e.inputBuffer.numberOfChannels,
        opts.getInputChannelMode(),
      );
      opts.onSamples(out);
    };
    recorderNode = legacyNode;
  }

  micSource.connect(analyser);
  micSource.connect(recorderNode);
  recorderNode.connect(silentGain);
  silentGain.connect(ctx.destination);

  micSource.connect(dspHandle.input);
  dspHandle.output.connect(monitorGain);
  monitorGain.connect(ctx.destination);

  return { micStream, micSource, analyser, monitorGain, dspHandle, recorderNode };
}

export async function captureNoiseProfileSamples(opts: {
  useWasapi: boolean;
  durationMs: number;
  setIsCalibrating: (v: boolean) => void;
  resetCalibratingChunks: () => void;
  takeCalibratingChunks: () => Float32Array[];
}): Promise<Float32Array | null> {
  const { useWasapi, durationMs, setIsCalibrating, resetCalibratingChunks, takeCalibratingChunks } =
    opts;
  let merged: Float32Array;
  if (useWasapi) {
    setIsCalibrating(true);
    try {
      await wasapiStartRecording();
      await new Promise((r) => window.setTimeout(r, durationMs));
      const payload = await wasapiStopRecording();
      if (payload.samples.length < 1024) return null;
      merged = new Float32Array(payload.samples);
    } catch {
      return null;
    } finally {
      setIsCalibrating(false);
    }
  } else {
    resetCalibratingChunks();
    setIsCalibrating(true);
    await new Promise((r) => window.setTimeout(r, durationMs));
    setIsCalibrating(false);

    const mergedRaw = mergeFloat32Chunks(takeCalibratingChunks());
    if (mergedRaw.length < 1024) return null;
    merged = mergedRaw;
  }

  if (isTauriRuntime()) {
    try {
      return await dspEstimateNoiseProfileRust(merged);
    } catch {
      // 回退到 TS 实现
    }
  }
  return estimateNoiseProfile(merged);
}

