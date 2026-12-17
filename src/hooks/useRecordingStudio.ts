import React from 'react';
import { AudioEngine, BackingTrackInfo, HarpTrackMeta } from '../audio/AudioEngine';
import type { LoopbackLatencyResult } from '../audio/audioEngineLatencyProbe';
import type { TapLatencyResult } from '../audio/tapLatencyCalibration';
import {
  buildAudioDeviceFingerprint,
  lookupDeviceLatencyProfile,
  saveDeviceLatencyProfile,
} from '../core/deviceLatencyProfile';
import { MetronomeSound } from '../audio/Metronome';
import { I18nDict } from '../core/i18n';
import { safeGetItem, safeSetItem } from '../core/safeStorage';

function readBackendLatencyMs(backend: 'webaudio' | 'wasapi'): number {
  const backendKey = `harpstudio_latency_${backend}_ms_v1`;
  const raw = safeGetItem(backendKey);
  const fallback = backend === 'webaudio' ? safeGetItem('harpstudio_latency_ms_v1') : null;
  const saved = Number(raw ?? fallback);
  return Number.isFinite(saved) ? Math.max(-500, Math.min(500, Math.round(saved))) : 0;
}

function writeBackendLatencyMs(backend: 'webaudio' | 'wasapi', ms: number): void {
  safeSetItem(`harpstudio_latency_${backend}_ms_v1`, String(ms));
  safeSetItem('harpstudio_latency_ms_v1', String(ms));
}

interface UseRecordingStudioArgs {
  engine: AudioEngine;
  t: I18nDict;
  audioBackend?: 'webaudio' | 'wasapi';
  inputDeviceLabel?: string;
  outputDeviceLabel?: string;
  sampleRate?: number;
  micActive: boolean;
  onEnsureMicActive: () => Promise<void>;
  isRecording: boolean;
  setIsRecording: React.Dispatch<React.SetStateAction<boolean>>;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  track: BackingTrackInfo | null;
  tracks: HarpTrackMeta[];
  setTracks: React.Dispatch<React.SetStateAction<HarpTrackMeta[]>>;
  loopA: number;
  loopB: number;
  metroBpm: number;
  metroBeats: number;
  metroSound: MetronomeSound;
  metroVol: number;
  onRecordingComplete?: (durationSec: number, name: string) => void;
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>;
}

export function useRecordingStudio(args: UseRecordingStudioArgs) {
  const {
    engine,
    t,
    audioBackend = 'webaudio',
    inputDeviceLabel = '',
    outputDeviceLabel = '',
    sampleRate = 48000,
    micActive,
    onEnsureMicActive,
    isRecording,
    setIsRecording,
    setIsPlaying,
    track,
    tracks,
    setTracks,
    loopA,
    loopB,
    metroBpm,
    metroBeats,
    metroSound,
    metroVol,
    onRecordingComplete,
    setStatusMsg,
  } = args;

  const [recordWithBacking, setRecordWithBacking] = React.useState(true);
  const [countInEnabled, setCountInEnabled] = React.useState<boolean>(
    () => safeGetItem('harpstudio_countin_v1') === '1',
  );
  const [countInBeat, setCountInBeat] = React.useState<number | null>(null);
  const cancelCountInRef = React.useRef<(() => void) | null>(null);
  const [punchInPhase, setPunchInPhase] = React.useState<'idle' | 'preroll' | 'recording'>('idle');
  const [punchTargetTrackId, setPunchTargetTrackId] = React.useState<string>('new');
  const cancelPunchInRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    if (punchTargetTrackId !== 'new' && !tracks.some((tr) => tr.id === punchTargetTrackId)) {
      setPunchTargetTrackId('new');
    }
  }, [tracks, punchTargetTrackId]);
  const [isSamplingNoise, setIsSamplingNoise] = React.useState(false);
  const [hasNoiseProfile, setHasNoiseProfile] = React.useState(false);
  const [preRecordEnabled, setPreRecordEnabled] = React.useState<boolean>(
    () => safeGetItem('harpstudio_prerecord_v1') === '1',
  );
  const [monitorVolume, setMonitorVolume] = React.useState<number>(1.0);
  const [isGainChecking, setIsGainChecking] = React.useState(false);
  const [gainCheckHint, setGainCheckHint] = React.useState<string | null>(null);
  const [isLoopTakeRecording, setIsLoopTakeRecording] = React.useState(false);
  const stopLoopTakeRef = React.useRef<(() => Promise<HarpTrackMeta | null>) | null>(null);
  const [liveRecordingPeaks, setLiveRecordingPeaks] = React.useState<number[]>([]);
  const lastLiveWaveUpdateRef = React.useRef<number>(0);

  const deviceFpInput = React.useMemo(
    () => ({
      backend: audioBackend,
      inputLabel: inputDeviceLabel,
      outputLabel: outputDeviceLabel,
      sampleRate,
    }),
    [audioBackend, inputDeviceLabel, outputDeviceLabel, sampleRate]
  );
  const deviceFp = React.useMemo(
    () => buildAudioDeviceFingerprint(deviceFpInput),
    [deviceFpInput]
  );
  const activeBackendRef = React.useRef<'webaudio' | 'wasapi'>(audioBackend);
  const activeDeviceFpRef = React.useRef<string>(deviceFp);
  const [latencyCompensationMs, setLatencyCompensationMs] = React.useState<number>(() => {
    const matched = lookupDeviceLatencyProfile(deviceFpInput);
    return matched ? matched.latencyMs : readBackendLatencyMs(audioBackend);
  });
  const [measuredLatencyMs, setMeasuredLatencyMs] = React.useState<number | null>(() =>
    engine.getMeasuredRoundTripMs(),
  );
  const [isCalibrating, setIsCalibrating] = React.useState(false);
  const [noiseGateEnabled, setNoiseGateEnabled] = React.useState<boolean>(
    () => safeGetItem('harpstudio_noisegate_enabled_v1') === '1',
  );
  const [noiseGateThresholdDb, setNoiseGateThresholdDb] = React.useState<number>(() => {
    const saved = Number(safeGetItem('harpstudio_noisegate_db_v1'));
    return Number.isFinite(saved) ? Math.max(-60, Math.min(-25, Math.round(saved))) : -45;
  });

  React.useEffect(() => {
    const backendChanged = activeBackendRef.current !== audioBackend;
    const fpChanged = activeDeviceFpRef.current !== deviceFp;
    if (!backendChanged && !fpChanged) return;
    activeBackendRef.current = audioBackend;
    activeDeviceFpRef.current = deviceFp;
    const matched = lookupDeviceLatencyProfile(deviceFpInput);
    if (matched) {
      setLatencyCompensationMs(matched.latencyMs);
      engine.setLatencyCompensationMs(matched.latencyMs);
      setStatusMsg(`已自动匹配当前设备历史校准延迟：${matched.latencyMs} ms`);
    } else if (backendChanged) {
      const next = readBackendLatencyMs(audioBackend);
      setLatencyCompensationMs(next);
      engine.setLatencyCompensationMs(next);
    }
  }, [audioBackend, deviceFp, deviceFpInput, engine, setStatusMsg]);

  React.useEffect(() => {
    engine.setLatencyCompensationMs(latencyCompensationMs);
    writeBackendLatencyMs(activeBackendRef.current, latencyCompensationMs);
  }, [engine, latencyCompensationMs]);

  React.useEffect(() => {
    engine.setPreRecordEnabled(preRecordEnabled);
    safeSetItem('harpstudio_prerecord_v1', preRecordEnabled ? '1' : '0');
  }, [engine, preRecordEnabled]);

  React.useEffect(() => {
    engine.setNoiseGateConfig(noiseGateEnabled, noiseGateThresholdDb);
    safeSetItem('harpstudio_noisegate_enabled_v1', noiseGateEnabled ? '1' : '0');
    safeSetItem('harpstudio_noisegate_db_v1', String(noiseGateThresholdDb));
  }, [engine, noiseGateEnabled, noiseGateThresholdDb]);

  React.useEffect(() => {
    safeSetItem('harpstudio_countin_v1', countInEnabled ? '1' : '0');
  }, [countInEnabled]);

  React.useEffect(() => {
    return () => {
      cancelCountInRef.current?.();
      cancelPunchInRef.current?.();
    };
  }, []);

  const syncLiveRecordingPeaks = React.useCallback(() => {
    const now = performance.now();
    if (now - lastLiveWaveUpdateRef.current >= 55) {
      lastLiveWaveUpdateRef.current = now;
      setLiveRecordingPeaks([...engine.getLiveRecordingPeaks()]);
    }
  }, [engine]);

  const handleToggleRecord = async () => {
    if (punchInPhase !== 'idle') {
      setStatusMsg('正在进行 A-B 局部补录，请先完成或取消当前补录');
      return;
    }
    if (countInBeat !== null) {
      cancelCountInRef.current?.();
      cancelCountInRef.current = null;
      setCountInBeat(null);
      setStatusMsg('已取消预备拍');
      return;
    }

    if (!micActive) {
      await onEnsureMicActive();
    }
    if (isRecording) {
      const created = await engine.stopRecordingAuto();
      setIsRecording(false);
      setIsPlaying(false);
      setTracks(engine.getTracks());
      if (created) {
        onRecordingComplete?.(created.durationSec, created.name);
      }
      setStatusMsg(
        created
          ? `${t.status.recAdded}${created.name} (${created.durationSec.toFixed(1)}s)`
          : t.status.recEmpty
      );
    } else {
      const beginActualRecording = () => {
        engine.startRecording(recordWithBacking);
        setIsRecording(true);
        if (recordWithBacking && (track || tracks.length > 0)) setIsPlaying(true);
        setStatusMsg(tracks.length > 0 ? t.status.recOverdubbing : t.status.recFirst);
      };

      if (countInEnabled) {
        setCountInBeat(1);
        setStatusMsg(`${t.countInBeatPrefix} 1/${metroBeats}...`);
        cancelCountInRef.current = engine.startCountIn(
          {
            bpm: metroBpm,
            beatsPerBar: metroBeats,
            sound: metroSound,
            volume: metroVol,
          },
          (beatIdx, total) => {
            const num = beatIdx + 1;
            setCountInBeat(num);
            setStatusMsg(`${t.countInBeatPrefix} ${num}/${total}...`);
          },
          () => {
            cancelCountInRef.current = null;
            setCountInBeat(null);
            beginActualRecording();
          }
        );
      } else {
        beginActualRecording();
      }
    }
  };

  const handleTogglePunchIn = async () => {
    if (punchInPhase !== 'idle') {
      cancelPunchInRef.current?.();
      cancelPunchInRef.current = null;
      setPunchInPhase('idle');
      setIsRecording(false);
      setIsPlaying(false);
      setStatusMsg('已取消局部补录');
      return;
    }
    if (loopB <= loopA + 0.3) {
      setStatusMsg('请先在波形区设置 A 点与 B 点（B > A + 0.3s），再使用 A-B 局部补录');
      return;
    }
    if (!micActive) {
      await onEnsureMicActive();
    }
    const targetTrackId = punchTargetTrackId !== 'new' ? punchTargetTrackId : undefined;
    cancelPunchInRef.current = engine.startPunchInRecording(
      2.0,
      loopA,
      loopB,
      (phase) => {
        if (phase === 'preroll') {
          setPunchInPhase('preroll');
          setIsPlaying(true);
          setIsRecording(false);
          setStatusMsg(`局部补录预滚中（2s 后在 ${loopA.toFixed(1)}s 自动切入录音）...`);
        } else if (phase === 'recording') {
          setPunchInPhase('recording');
          setIsRecording(true);
          setStatusMsg(`局部补录中（${loopA.toFixed(1)}s → ${loopB.toFixed(1)}s）...`);
        } else {
          setPunchInPhase('idle');
          setIsRecording(false);
          setIsPlaying(false);
          cancelPunchInRef.current = null;
        }
      },
      (created) => {
        setTracks(engine.getTracks());
        if (created) {
          setStatusMsg(
            targetTrackId
              ? `已完成无缝补录并替换至「${created.name}」（支持撤销）`
              : `已完成局部补录：${created.name}（已对齐至 ${loopA.toFixed(1)}s）`
          );
        } else {
          setStatusMsg('局部补录未采集到有效音频');
        }
      },
      targetTrackId
    ).cancel;
  };

  const handleRunGainCheck = async () => {
    if (isGainChecking || isRecording || punchInPhase !== 'idle') return;
    if (!micActive) {
      await onEnsureMicActive();
    }
    setIsGainChecking(true);
    setGainCheckHint('请用最大力度吹奏 3 秒...');
    setStatusMsg('正在试音定标：请吹奏最强高音或压音持续 3 秒...');
    const res = await engine.runGainCheck(3000);
    setIsGainChecking(false);
    if (!res.ok) {
      setGainCheckHint('未检测到有效声音');
      setStatusMsg('试音定标未检测到麦克风信号，请检查输入设备');
      return;
    }
    const label =
      res.status === 'too_hot'
        ? `峰值 ${res.peakDbfs} dBFS · 过载风险，请调低增益`
        : res.status === 'too_quiet'
          ? `峰值 ${res.peakDbfs} dBFS · 电平偏低，请调大增益`
          : `峰值 ${res.peakDbfs} dBFS · 电平健康 ✓`;
    setGainCheckHint(label);
    setStatusMsg(`试音定标完成：${label}`);
  };

  const handleToggleLoopTake = async () => {
    if (isLoopTakeRecording) {
      const stopper = stopLoopTakeRef.current;
      stopLoopTakeRef.current = null;
      setIsLoopTakeRecording(false);
      setIsRecording(false);
      setIsPlaying(false);
      if (stopper) {
        await stopper();
      }
      setTracks(engine.getTracks());
      setStatusMsg('已结束 AB 循环多遍叠录，可在多轨区试听或使用 Comping 合成');
      return;
    }
    if (!track || loopB <= loopA + 0.5) {
      setStatusMsg('请先导入伴奏并设置 AB 区间（B > A + 0.5s）');
      return;
    }
    if (!micActive) {
      await onEnsureMicActive();
    }
    setIsLoopTakeRecording(true);
    setIsRecording(true);
    setIsPlaying(true);
    setLiveRecordingPeaks([]);
    setStatusMsg(`AB 循环多遍叠录中（${loopA.toFixed(1)}s - ${loopB.toFixed(1)}s）...`);
    const handle = engine.startLoopTakeRecording((updatedTracks, takeNum) => {
      setTracks(updatedTracks);
      setStatusMsg(`已完成 Take ${takeNum}，自动进入下一遍循环录制...`);
    });
    stopLoopTakeRef.current = handle.stop;
  };

  const handleCaptureNoiseProfile = async () => {
    if (isSamplingNoise || isRecording || punchInPhase !== 'idle') return;
    if (!micActive) {
      await onEnsureMicActive();
    }
    setIsSamplingNoise(true);
    setStatusMsg('请保持安静 1.2 秒，正在采样环境底噪频谱...');
    const res = await engine.captureNoiseProfile(1200);
    setIsSamplingNoise(false);
    if (res.ok) {
      setHasNoiseProfile(true);
      setStatusMsg('✓ 环境底噪轮廓采样完成！可在多轨机架对任意音轨点击「降噪」');
    } else {
      setStatusMsg('底噪采样失败，请确认麦克风已正常开启');
    }
  };

  const handleCalibrateLatency = async (): Promise<LoopbackLatencyResult> => {
    if (isCalibrating || isRecording) {
      return { ok: false, reason: 'no_signal' };
    }
    if (!micActive) {
      await onEnsureMicActive();
    }
    setIsCalibrating(true);
    setStatusMsg('正在发出校准脉冲，请保持环境安静并打开扬声器...');
    try {
      const res = await engine.measureLoopbackLatencyMs();
      if (res.ok && res.latencyMs !== undefined) {
        setLatencyCompensationMs(res.latencyMs);
        setMeasuredLatencyMs(res.latencyMs);
        saveDeviceLatencyProfile(deviceFpInput, res.latencyMs, 'loopback');
        setStatusMsg(`校准完成：测得往返延迟 ${res.latencyMs} ms，已记住当前设备指纹`);
      } else {
        setStatusMsg('未检测到扬声器回环脉冲（若戴耳机请使用戴耳机对拍校准或 -5/+5 微调）');
      }
      return res;
    } finally {
      setIsCalibrating(false);
    }
  };

  const handleTapCalibrateLatency = async (
    onBeat?: (beatIndex: number, totalBeats: number) => void,
    isCancelled?: () => boolean,
  ): Promise<TapLatencyResult> => {
    if (isCalibrating || isRecording) {
      return { ok: false, reason: 'too_few_beats' };
    }
    if (!micActive) {
      await onEnsureMicActive();
    }
    setIsCalibrating(true);
    setStatusMsg('正在播放 8 拍节拍器，请戴耳机跟着节拍吹音或轻拍...');
    try {
      const res = await engine.measureTapLatencyMs(onBeat, isCancelled);
      if (res.ok && res.latencyMs !== undefined) {
        setLatencyCompensationMs(res.latencyMs);
        setMeasuredLatencyMs(res.latencyMs);
        saveDeviceLatencyProfile(deviceFpInput, res.latencyMs, 'tap');
        setStatusMsg(`对拍校准完成：建议延迟补偿 ${res.latencyMs} ms，已记住当前设备指纹`);
      } else if (res.reason !== 'cancelled') {
        setStatusMsg('有效起音拍数不足，请提高麦克风增益或再试一次');
      }
      return res;
    } finally {
      setIsCalibrating(false);
    }
  };

  return {
    recordWithBacking,
    setRecordWithBacking,
    countInEnabled,
    setCountInEnabled,
    countInBeat,
    punchInPhase,
    punchTargetTrackId,
    setPunchTargetTrackId,
    isSamplingNoise,
    hasNoiseProfile,
    preRecordEnabled,
    setPreRecordEnabled,
    monitorVolume,
    setMonitorVolume,
    isGainChecking,
    gainCheckHint,
    isLoopTakeRecording,
    liveRecordingPeaks,
    syncLiveRecordingPeaks,
    latencyCompensationMs,
    setLatencyCompensationMs,
    measuredLatencyMs,
    isCalibrating,
    noiseGateEnabled,
    setNoiseGateEnabled,
    noiseGateThresholdDb,
    setNoiseGateThresholdDb,
    handleToggleRecord,
    handleTogglePunchIn,
    handleRunGainCheck,
    handleToggleLoopTake,
    handleCaptureNoiseProfile,
    handleCalibrateLatency,
    handleTapCalibrateLatency,
  };
}
