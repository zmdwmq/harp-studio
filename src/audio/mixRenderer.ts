import { DspPreset, DspPresetId } from '../core/dspPresets';
import {
  HarpPocketMode,
  applyHarpPocketToBacking,
  buildHarpSidechainGuide,
} from '../core/mixPocket';
import { NoiseGateProcessor } from '../core/noiseGate';
import { createDspChain } from './DspChain';
import { createPitchShifterNode, ensurePitchShifterWorklet } from './pitchShifterWorklet';

export interface OfflineMixTrackInput {
  buffer: AudioBuffer;
  presetId: DspPresetId;
  fxBypass?: boolean;
  volume: number;
  pan?: number;
  offsetMs: number;
  fadeInMs: number;
  fadeOutMs: number;
}

export interface OfflineMixParams {
  onlyTracks: boolean;
  backingBuffer: AudioBuffer | null;
  backingPreProcessed?: boolean;
  backingVolume: number;
  tempoRate: number;
  pitchSemitones: number;
  audibleTracks: OfflineMixTrackInput[];
  resolvePreset: (id: DspPresetId) => DspPreset;
  noiseGate?: { enabled: boolean; thresholdDb: number };
  harpPocketMode?: HarpPocketMode;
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
    backingPreProcessed = false,
    backingVolume,
    tempoRate,
    pitchSemitones,
    audibleTracks,
    resolvePreset,
    harpPocketMode = 'off',
  } = params;

  if (onlyTracks && audibleTracks.length === 0) return null;
  if (!onlyTracks && audibleTracks.length === 0 && !backingBuffer) return null;

  const sampleRate = audibleTracks[0]?.buffer.sampleRate ?? backingBuffer?.sampleRate ?? 48000;
  let effectiveBacking = backingBuffer;
  let effectivePreProcessed = backingPreProcessed;

  // 若开启「口琴中频让位」且同时有伴奏与可听口琴轨，先确保伴奏已完成变调变速对齐，再执行侧链中频让位
  if (!onlyTracks && effectiveBacking && audibleTracks.length > 0 && harpPocketMode !== 'off') {
    const needsRealTimeStretch =
      !effectivePreProcessed &&
      (Math.abs(tempoRate - 1) > 0.002 || Math.abs(pitchSemitones) > 0.01);
    if (needsRealTimeStretch) {
      const stretchDur = Math.max(0.5, effectiveBacking.duration / Math.max(0.25, tempoRate));
      const stretchFrames = Math.ceil(stretchDur * effectiveBacking.sampleRate);
      const stretchOffline = new OfflineAudioContext(
        Math.min(2, effectiveBacking.numberOfChannels),
        stretchFrames,
        effectiveBacking.sampleRate
      );
      await ensurePitchShifterWorklet(stretchOffline);
      const sSrc = stretchOffline.createBufferSource();
      sSrc.buffer = effectiveBacking;
      sSrc.playbackRate.value = tempoRate;
      const pNode = createPitchShifterNode(stretchOffline, tempoRate, pitchSemitones);
      if (pNode) {
        sSrc.detune.value = 0;
        sSrc.connect(pNode);
        pNode.connect(stretchOffline.destination);
      } else {
        sSrc.detune.value = pitchSemitones * 100;
        sSrc.connect(stretchOffline.destination);
      }
      sSrc.start(0);
      effectiveBacking = await stretchOffline.startRendering();
      effectivePreProcessed = true;
    }

    const bSr = effectiveBacking.sampleRate;
    const bChCount = Math.min(2, effectiveBacking.numberOfChannels);
    const bChannels: Float32Array[] = [];
    for (let c = 0; c < bChCount; c++) {
      bChannels.push(effectiveBacking.getChannelData(c));
    }
    const harpGuide = buildHarpSidechainGuide(
      audibleTracks.map((t) => ({
        samples: t.buffer.getChannelData(0),
        sampleRate: t.buffer.sampleRate,
        offsetMs: t.offsetMs ?? 0,
        volume: t.volume,
      })),
      effectiveBacking.length,
      bSr
    );
    const pocketed = applyHarpPocketToBacking(bChannels, harpGuide, bSr, harpPocketMode);
    const pocketCtx = new OfflineAudioContext(bChCount, effectiveBacking.length, bSr);
    const pocketBuf = pocketCtx.createBuffer(bChCount, effectiveBacking.length, bSr);
    for (let c = 0; c < bChCount; c++) {
      pocketBuf.copyToChannel(new Float32Array(pocketed[c]), c);
    }
    effectiveBacking = pocketBuf;
  }

  const backingDur =
    !onlyTracks && effectiveBacking
      ? effectivePreProcessed
        ? effectiveBacking.duration
        : effectiveBacking.duration / tempoRate
      : 0;
  const maxTrackDur = audibleTracks.reduce(
    (m, t) => Math.max(m, Math.max(0, t.buffer.duration + (t.offsetMs ?? 0) / 1000)),
    0
  );
  const totalDur = Math.max(backingDur, maxTrackDur, 0.5);
  const totalFrames = Math.ceil(totalDur * sampleRate);

  const offline = new OfflineAudioContext(2, totalFrames, sampleRate);
  if (!effectivePreProcessed) {
    await ensurePitchShifterWorklet(offline);
  }

  if (!onlyTracks && effectiveBacking) {
    const bSrc = offline.createBufferSource();
    bSrc.buffer = effectiveBacking;
    const bGain = offline.createGain();
    bGain.gain.value = backingVolume;
    if (effectivePreProcessed) {
      bSrc.playbackRate.value = 1.0;
      bSrc.detune.value = 0;
      bSrc.connect(bGain);
    } else {
      bSrc.playbackRate.value = tempoRate;
      const pitchNode = createPitchShifterNode(offline, tempoRate, pitchSemitones);
      if (pitchNode) {
        bSrc.detune.value = 0;
        bSrc.connect(pitchNode);
        pitchNode.connect(bGain);
      } else {
        bSrc.detune.value = pitchSemitones * 100;
        bSrc.connect(bGain);
      }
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
    if (track.fxBypass) {
      rSrc.connect(rGain);
    } else {
      const dsp = createDspChain(offline, resolvePreset(track.presetId));
      rSrc.connect(dsp.input);
      dsp.output.connect(rGain);
    }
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
