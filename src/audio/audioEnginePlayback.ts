import type { DspPreset, DspPresetId } from '../core/dspPresets';
import {
  HarpPocketMode,
  applyHarpPocketToBacking,
  buildHarpSidechainGuide,
} from '../core/mixPocket';
import { clampPan } from './audioEngineUtils';
import { createDspChain } from './DspChain';
import { applyNoiseGateToBuffer, applyTrackFadeEnvelope } from './mixRenderer';
import { createPitchShifterNode } from './pitchShifterWorklet';
import type { InternalHarpTrack } from './trackEditorService';

export interface StartPlaybackSessionParams {
  ctx: AudioContext;
  startOffset: number;
  startAt: number;
  includeTracks: boolean;
  effectiveBacking: AudioBuffer | null;
  backingGain: GainNode | null;
  cachedHq: AudioBuffer | null;
  tempoRate: number;
  pitchSemitones: number;
  loopEnabled: boolean;
  loopA: number;
  loopB: number;
  harpPocketMode: HarpPocketMode;
  audibleTracks: readonly InternalHarpTrack[];
  noiseGateEnabled: boolean;
  noiseGateThresholdDb: number;
  resolvePreset: (id: DspPresetId) => DspPreset;
  onBackingUsingHqChange: (usingHq: boolean) => void;
  onBackingSourceCreated: (src: AudioBufferSourceNode, envGain: GainNode) => void;
  onBackingPitchNodeCreated: (node: AudioWorkletNode) => void;
  onTrackSourceCreated: (src: AudioBufferSourceNode) => void;
  onAllNonLoopSourcesEnded: () => void;
}

function applyHarpPocketToBuffer(
  ctx: AudioContext,
  srcBuf: AudioBuffer,
  tempoScale: number,
  includeTracks: boolean,
  harpPocketMode: HarpPocketMode,
  audibleForPocket: readonly InternalHarpTrack[],
): AudioBuffer {
  if (!includeTracks || harpPocketMode === 'off' || audibleForPocket.length === 0) {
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
    tempoScale,
  );
  const pocketed = applyHarpPocketToBacking(chs, guide, srcBuf.sampleRate, harpPocketMode);
  const out = ctx.createBuffer(chCount, srcBuf.length, srcBuf.sampleRate);
  for (let c = 0; c < chCount; c++) {
    out.copyToChannel(new Float32Array(pocketed[c]), c);
  }
  return out;
}

/**
 * 调度伴奏与可见分轨的实时回放节点，并返回非循环源总数。
 */
export function schedulePlaybackGraph(params: StartPlaybackSessionParams): number {
  const {
    ctx,
    startOffset,
    startAt,
    includeTracks,
    effectiveBacking,
    backingGain,
    cachedHq,
    tempoRate,
    pitchSemitones,
    loopEnabled,
    loopA,
    loopB,
    harpPocketMode,
    audibleTracks,
    noiseGateEnabled,
    noiseGateThresholdDb,
    resolvePreset,
    onBackingUsingHqChange,
    onBackingSourceCreated,
    onBackingPitchNodeCreated,
    onTrackSourceCreated,
    onAllNonLoopSourcesEnded,
  } = params;

  let remainingNonLoopSources = 0;
  const handleSourceEnded = () => {
    remainingNonLoopSources = Math.max(0, remainingNonLoopSources - 1);
    if (remainingNonLoopSources === 0 && !loopEnabled) {
      onAllNonLoopSourcesEnded();
    }
  };

  if (effectiveBacking && backingGain) {
    const src = ctx.createBufferSource();
    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0, ctx.currentTime);
    envGain.gain.setValueAtTime(0, startAt);
    envGain.gain.linearRampToValueAtTime(1.0, startAt + 0.015);
    envGain.connect(backingGain);
    onBackingSourceCreated(src, envGain);

    if (cachedHq) {
      onBackingUsingHqChange(true);
      const playBuf = applyHarpPocketToBuffer(
        ctx,
        cachedHq,
        1.0,
        includeTracks,
        harpPocketMode,
        audibleTracks,
      );
      src.buffer = playBuf;
      src.playbackRate.value = 1.0;
      src.detune.value = 0;
      src.connect(envGain);
      if (loopEnabled && loopB > loopA + 0.2) {
        const scale = Math.max(0.25, tempoRate);
        src.loop = true;
        src.loopStart = loopA / scale;
        src.loopEnd = loopB / scale;
      } else {
        remainingNonLoopSources++;
        src.onended = handleSourceEnded;
      }
      const scaledStart = startOffset / Math.max(0.25, tempoRate);
      src.start(startAt, Math.min(scaledStart, Math.max(0, playBuf.duration - 0.05)));
    } else {
      onBackingUsingHqChange(false);
      const playBuf = applyHarpPocketToBuffer(
        ctx,
        effectiveBacking,
        tempoRate,
        includeTracks,
        harpPocketMode,
        audibleTracks,
      );
      src.buffer = playBuf;
      src.playbackRate.value = tempoRate;
      const usePitchTempo = Math.abs(tempoRate - 1) > 0.002 || Math.abs(pitchSemitones) > 0.01;
      const pitchNode = usePitchTempo ? createPitchShifterNode(ctx, tempoRate, pitchSemitones) : null;
      if (pitchNode) {
        src.detune.value = 0;
        src.connect(pitchNode);
        pitchNode.connect(envGain);
        onBackingPitchNodeCreated(pitchNode);
      } else {
        src.detune.value = pitchSemitones * 100;
        src.connect(envGain);
      }
      if (loopEnabled && loopB > loopA + 0.2) {
        src.loop = true;
        src.loopStart = loopA;
        src.loopEnd = loopB;
      } else {
        remainingNonLoopSources++;
        src.onended = handleSourceEnded;
      }
      src.start(startAt, Math.min(startOffset, Math.max(0, playBuf.duration - 0.05)));
    }
  } else {
    onBackingUsingHqChange(false);
  }

  if (includeTracks) {
    for (const track of audibleTracks) {
      const trackOffsetSec = (track.offsetMs ?? 0) / 1000;
      const relStart = trackOffsetSec - startOffset;
      const whenOffset = relStart >= 0 ? relStart : 0;
      const bufOffset = relStart < 0 ? -relStart : 0;
      if (bufOffset >= track.buffer.duration) continue;

      const tSrc = ctx.createBufferSource();
      tSrc.buffer = applyNoiseGateToBuffer(
        ctx,
        track.buffer,
        noiseGateEnabled,
        noiseGateThresholdDb,
      );
      const tGain = ctx.createGain();
      const trackStartAt = startAt + whenOffset;
      const playDur = track.buffer.duration - bufOffset;
      applyTrackFadeEnvelope(
        tGain.gain,
        trackStartAt,
        track.volume,
        playDur,
        track.fadeInMs ?? 0,
        track.fadeOutMs ?? 0,
      );
      if (track.fxBypass) {
        tSrc.connect(tGain);
      } else {
        const dsp = createDspChain(ctx, resolvePreset(track.presetId));
        tSrc.connect(dsp.input);
        dsp.output.connect(tGain);
      }
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = clampPan(track.pan);
        tGain.connect(panner);
        panner.connect(ctx.destination);
      } else {
        tGain.connect(ctx.destination);
      }
      remainingNonLoopSources++;
      tSrc.onended = handleSourceEnded;
      tSrc.start(trackStartAt, bufOffset);
      onTrackSourceCreated(tSrc);
    }
  }

  return remainingNonLoopSources;
}
