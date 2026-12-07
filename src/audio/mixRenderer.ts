import { DspPreset, DspPresetId } from '../core/dspPresets';
import { NoiseGateProcessor } from '../core/noiseGate';
import { createDspChain } from './DspChain';
import { createPitchShifterNode, ensurePitchShifterWorklet } from './pitchShifterWorklet';

export interface OfflineMixTrackInput {
  buffer: AudioBuffer;
  presetId: DspPresetId;
  volume: number;
  pan?: number;
  offsetMs: number;
  fadeInMs: number;
  fadeOutMs: number;
}

export interface OfflineMixParams {
  onlyTracks: boolean;
  backingBuffer: AudioBuffer | null;
  backingVolume: number;
  tempoRate: number;
  pitchSemitones: number;
  audibleTracks: OfflineMixTrackInput[];
  resolvePreset: (id: DspPresetId) => DspPreset;
  noiseGate?: { enabled: boolean; thresholdDb: number };
}

/** 非破坏性噪声门处理：返回经过噪声门处理的 AudioBuffer 副本（不修改原干声） */
export function applyNoiseGateToBuffer(
  ctx: BaseAudioContext,
  source: AudioBuffer,
  enabled: boolean,
  thresholdDb: number
): AudioBuffer {
  if (!enabled) return source;
  const out = ctx.createBuffer(source.numberOfChannels, source.length, source.sampleRate);
  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    const gate = new NoiseGateProcessor();
    gate.configure(true, thresholdDb);
    gate.reset();
    const gated = gate.process(source.getChannelData(ch), source.sampleRate);
    out.copyToChannel(new Float32Array(gated), ch);
  }
  return out;
}

/** 为单轨 GainNode 应用首尾淡入淡出包络（消除起音/收尾咔哒声） */
export function applyTrackFadeEnvelope(
  gainParam: AudioParam,
  baseTime: number,
  volume: number,
  playDurationSec: number,
  fadeInMs: number,
  fadeOutMs: number
): void {
  const fadeInSec = Math.min(playDurationSec * 0.45, Math.max(0, fadeInMs / 1000));
  const fadeOutSec = Math.min(playDurationSec * 0.45, Math.max(0, fadeOutMs / 1000));
  if (fadeInSec > 0.002) {
    gainParam.setValueAtTime(0.0001, baseTime);
    gainParam.linearRampToValueAtTime(volume, baseTime + fadeInSec);
  } else {
    gainParam.setValueAtTime(volume, baseTime);
  }
  if (fadeOutSec > 0.002 && playDurationSec > fadeInSec + fadeOutSec) {
    const outStart = baseTime + playDurationSec - fadeOutSec;
    gainParam.setValueAtTime(volume, outStart);
    gainParam.linearRampToValueAtTime(0.0001, baseTime + playDurationSec);
  }
}

/** 离线渲染伴奏与口琴多轨混音为立体声 AudioBuffer */
export async function renderOfflineMix(params: OfflineMixParams): Promise<AudioBuffer | null> {
  const {
    onlyTracks,
    backingBuffer,
    backingVolume,
    tempoRate,
    pitchSemitones,
    audibleTracks,
    resolvePreset,
  } = params;

  if (onlyTracks && audibleTracks.length === 0) return null;
  if (!onlyTracks && audibleTracks.length === 0 && !backingBuffer) return null;

  const sampleRate = audibleTracks[0]?.buffer.sampleRate ?? backingBuffer?.sampleRate ?? 48000;
  const backingDur = !onlyTracks && backingBuffer ? backingBuffer.duration / tempoRate : 0;
  const maxTrackDur = audibleTracks.reduce(
    (m, t) => Math.max(m, Math.max(0, t.buffer.duration + (t.offsetMs ?? 0) / 1000)),
    0
  );
  const totalDur = Math.max(backingDur, maxTrackDur, 0.5);
  const totalFrames = Math.ceil(totalDur * sampleRate);

  const offline = new OfflineAudioContext(2, totalFrames, sampleRate);
  await ensurePitchShifterWorklet(offline);

  if (!onlyTracks && backingBuffer) {
    const bSrc = offline.createBufferSource();
    bSrc.buffer = backingBuffer;
    bSrc.playbackRate.value = tempoRate;
    const bGain = offline.createGain();
    bGain.gain.value = backingVolume;
    const pitchNode = createPitchShifterNode(offline, tempoRate, pitchSemitones);
    if (pitchNode) {
      bSrc.detune.value = 0;
      bSrc.connect(pitchNode);
      pitchNode.connect(bGain);
    } else {
      bSrc.detune.value = pitchSemitones * 100;
      bSrc.connect(bGain);
    }
    bGain.connect(offline.destination);
    bSrc.start(0);
  }

  for (const track of audibleTracks) {
    const trackOffsetSec = (track.offsetMs ?? 0) / 1000;
    const whenSec = trackOffsetSec >= 0 ? trackOffsetSec : 0;
    const bufOffset = trackOffsetSec < 0 ? -trackOffsetSec : 0;
    if (bufOffset >= track.buffer.duration) continue;

    const rSrc = offline.createBufferSource();
    rSrc.buffer = applyNoiseGateToBuffer(
      offline,
      track.buffer,
      params.noiseGate?.enabled ?? false,
      params.noiseGate?.thresholdDb ?? -45
    );
    const dsp = createDspChain(offline, resolvePreset(track.presetId));
    const rGain = offline.createGain();
    const playDur = track.buffer.duration - bufOffset;
    applyTrackFadeEnvelope(
      rGain.gain,
      whenSec,
      track.volume,
      playDur,
      track.fadeInMs ?? 0,
      track.fadeOutMs ?? 0
    );
    rSrc.connect(dsp.input);
    dsp.output.connect(rGain);
    if (typeof offline.createStereoPanner === 'function') {
      const panner = offline.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, track.pan ?? 0));
      rGain.connect(panner);
      panner.connect(offline.destination);
    } else {
      rGain.connect(offline.destination);
    }
    rSrc.start(whenSec, bufOffset);
  }

  return offline.startRendering();
}
