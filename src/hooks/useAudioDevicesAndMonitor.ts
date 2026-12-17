import React from 'react';
import type { AudioEngine, AudioInputDevice, AudioOutputDevice } from '../audio/AudioEngine';
import type { InputChannelMode } from '../audio/recorderWorklet';
import { isTauriRuntime } from '../adapters/platformAdapter';
import { WasapiStatsSnapshot, wasapiGetStats } from '../adapters/tauriDspBridge';
import type { I18nDict } from '../core/i18n';
import { safeGetItem, safeSetItem } from '../core/safeStorage';

export function isLikelyBluetoothDevice(label?: string): boolean {
  return /bluetooth|hands-free|hfp|ag audio|airpods|buds|wh-1000|freebuds|蓝牙/i.test(label ?? '');
}

interface UseAudioDevicesAndMonitorParams {
  engine: AudioEngine;
  t: I18nDict;
  isRecording: boolean;
  cancelVideoExportRef: React.MutableRefObject<(() => void) | null>;
  onEmergencySaveRecording?: () => Promise<void>;
  setStatusMsg: (msg: string) => void;
}

export function useAudioDevicesAndMonitor({
  engine,
  t,
  isRecording,
  cancelVideoExportRef,
  onEmergencySaveRecording,
  setStatusMsg,
}: UseAudioDevicesAndMonitorParams) {
  const emergencySaveRef = React.useRef(onEmergencySaveRecording);
  emergencySaveRef.current = onEmergencySaveRecording;
  const [devices, setDevices] = React.useState<AudioInputDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = React.useState<string>('');
  const [outputDevices, setOutputDevices] = React.useState<AudioOutputDevice[]>([]);
  const [selectedOutputDeviceId, setSelectedOutputDeviceId] = React.useState<string>('');
  const [micActive, setMicActive] = React.useState(false);
  const [monitorEnabled, setMonitorEnabled] = React.useState(false);
  const [monitorFxMode, setMonitorFxMode] = React.useState<'dry' | 'warm' | 'hall'>('hall');
  const [audioBackend, setAudioBackend] = React.useState<'webaudio' | 'wasapi'>('webaudio');
  const [inputChannelMode, setInputChannelMode] = React.useState<InputChannelMode>(() => {
    const saved = safeGetItem('harpstudio_input_ch_v1');
    if (saved === 'ch1' || saved === 'ch2' || saved === 'mix') return saved;
    return 'ch1';
  });
  const [wasapiBufferFrames, setWasapiBufferFrames] = React.useState<number>(() => {
    const saved = Number(safeGetItem('harpstudio_wasapi_buf_v1'));
    if ([0, 64, 128, 256, 512].includes(saved)) return saved;
    return 0;
  });
  const [wasapiStats, setWasapiStats] = React.useState<WasapiStatsSnapshot | null>(null);

  const isRecordingRef = React.useRef(false);
  isRecordingRef.current = isRecording;

  const micActiveRef = React.useRef(false);
  micActiveRef.current = micActive;

  const selectedDeviceIdRef = React.useRef(selectedDeviceId);
  selectedDeviceIdRef.current = selectedDeviceId;

  const selectedOutputDeviceIdRef = React.useRef(selectedOutputDeviceId);
  selectedOutputDeviceIdRef.current = selectedOutputDeviceId;

  React.useEffect(() => {
    engine.setInputChannelMode(inputChannelMode);
    safeSetItem('harpstudio_input_ch_v1', inputChannelMode);
  }, [engine, inputChannelMode]);

  React.useEffect(() => {
    const refreshDeviceLists = (notifyChange = false) => {
      if (notifyChange && isRecordingRef.current) {
        return;
      }
      void engine.listInputDevices(!notifyChange).then((list) => {
        setDevices(list);
        const curIn = selectedDeviceIdRef.current;
        const inputMissing = !curIn || !list.some((d) => d.deviceId === curIn);
        if (list.length > 0 && inputMissing) {
          const fallbackIn = list[0];
          setSelectedDeviceId(fallbackIn.deviceId);
          if (notifyChange && micActiveRef.current) {
            void engine
              .startMic(fallbackIn.deviceId, fallbackIn.label)
              .then(() => {
                setStatusMsg(
                  `🔌 原输入设备已断开，已自动切换至默认设备：${fallbackIn.label || '默认麦克风'}`
                );
              })
              .catch(() => {
                engine.stopMic();
                setMicActive(false);
                setStatusMsg('⚠️ 输入设备已断开且无法切换默认设备，请重新连接麦克风');
              });
          }
        } else if (notifyChange && list.length === 0 && micActiveRef.current) {
          engine.stopMic();
          setMicActive(false);
          setStatusMsg('⚠️ 未检测到可用麦克风，已停止采集');
        }
        void engine.listOutputDevices().then((outs) => {
          setOutputDevices(outs);
          const curOut = selectedOutputDeviceIdRef.current;
          if (outs.length > 0 && (!curOut || !outs.some((d) => d.deviceId === curOut))) {
            setSelectedOutputDeviceId(outs[0].deviceId);
          }
          if (notifyChange && !(inputMissing && micActiveRef.current)) {
            setStatusMsg('🔌 检测到音频设备变动，已自动刷新输入/输出列表');
          }
        });
      });
    };
    refreshDeviceLists(false);
    const onDeviceChange = () => refreshDeviceLists(true);
    engine.setOnMicEndedCallback(() => {
      if (!micActiveRef.current) return;
      const runRecovery = async () => {
        if (isRecordingRef.current && emergencySaveRef.current) {
          try {
            await emergencySaveRef.current();
          } catch {
            // ignore emergency save errors
          }
        }
        const list = await engine.listInputDevices(false);
        setDevices(list);
        if (list.length > 0) {
          const fallback = list[0];
          setSelectedDeviceId(fallback.deviceId);
          try {
            await engine.startMic(fallback.deviceId, fallback.label);
            setStatusMsg(
              `🔌 麦克风连接中断${isRecordingRef.current ? '（已紧急保存已录片段）' : ''}，已自动回落到：${fallback.label || '默认麦克风'}`
            );
          } catch {
            engine.stopMic();
            setMicActive(false);
            setStatusMsg('⚠️ 麦克风已断开，请检查设备后重新开启');
          }
        } else {
          engine.stopMic();
          setMicActive(false);
          setStatusMsg('⚠️ 麦克风已断开，当前无可用输入设备');
        }
      };
      void runRecovery();
    });
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange);
      engine.setOnMicEndedCallback(null);
      cancelVideoExportRef.current?.();
      engine.setMetronomeConfig({ enabled: false });
      engine.setOnBeatCallback(null);
      engine.setOnPlaybackEndedCallback(null);
      engine.stopMic();
    };
  }, [engine, cancelVideoExportRef, setStatusMsg]);

  React.useEffect(() => {
    if (!micActive) return;
    const ctx = engine.getSharedAudioContext();
    if (!ctx || typeof ctx.addEventListener !== 'function') return;
    const onStateChange = () => {
      const state = ctx.state as string;
      if ((state === 'suspended' || state === 'interrupted') && micActiveRef.current) {
        void ctx.resume().catch(() => {
          setStatusMsg('⚠️ 音频上下文被系统挂起，请点击麦克风按钮重新激活');
        });
      }
    };
    ctx.addEventListener('statechange', onStateChange);
    return () => {
      ctx.removeEventListener('statechange', onStateChange);
    };
  }, [engine, micActive, setStatusMsg]);

  React.useEffect(() => {
    if (!isTauriRuntime() || audioBackend !== 'wasapi' || !micActive) {
      setWasapiStats(null);
      return;
    }
    let active = true;
    const poll = () => {
      void wasapiGetStats().then((stats) => {
        if (active && stats) setWasapiStats(stats);
      });
    };
    poll();
    const timer = window.setInterval(poll, 2500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [audioBackend, micActive]);

  const handleToggleMic = React.useCallback(async () => {
    if (micActive) {
      engine.stopMic();
      setMicActive(false);
      setStatusMsg(t.status.micClosed);
    } else {
      try {
        const inLabel = devices.find((d) => d.deviceId === selectedDeviceId)?.label;
        await engine.startMic(selectedDeviceId || undefined, inLabel);
        setMicActive(true);
        setStatusMsg(t.status.micConnected);
      } catch (err) {
        setStatusMsg(`${t.status.micError}${String(err)}`);
      }
    }
  }, [micActive, engine, devices, selectedDeviceId, t, setStatusMsg]);

  const handleSelectDevice = React.useCallback(
    async (nextId: string) => {
      setSelectedDeviceId(nextId);
      if (micActive) {
        try {
          const devName = devices.find((d) => d.deviceId === nextId)?.label ?? t.defaultMic;
          await engine.startMic(nextId || undefined, devName);
          setStatusMsg(`${t.status.micSwitched}${devName}`);
        } catch (err) {
          setStatusMsg(`${t.status.micSwitchError}${String(err)}`);
        }
      }
    },
    [micActive, devices, engine, t, setStatusMsg]
  );

  const handleSelectOutputDevice = React.useCallback(
    (id: string) => {
      setSelectedOutputDeviceId(id);
      const outLabel = outputDevices.find((d) => d.deviceId === id)?.label;
      void engine.setOutputDevice(id, outLabel).then(({ ok, wasapiFallback }) => {
        if (wasapiFallback && audioBackend === 'wasapi' && isTauriRuntime()) {
          setStatusMsg('⚠️ 未在 WASAPI 中匹配到所选输出设备，原生耳返已回退到系统默认输出');
        } else if (ok && monitorEnabled && isLikelyBluetoothDevice(outLabel)) {
          setStatusMsg('⚠️ 当前输出为蓝牙设备，耳返可能延迟 120–250ms；建议改用有线耳机');
        } else {
          setStatusMsg(ok ? '已切换音频输出设备' : '当前环境不支持切换输出设备，请在系统设置中更改');
        }
      });
    },
    [outputDevices, engine, audioBackend, monitorEnabled, setStatusMsg]
  );

  const handleTestAudioOutput = React.useCallback(() => {
    void engine.playTestTone().then(() => {
      setStatusMsg('已发送测试提示音（若仍无声请检查系统音量合成器是否静音/锁在 1）');
    });
  }, [engine, setStatusMsg]);

  const handleToggleMonitor = React.useCallback(() => {
    const next = !monitorEnabled;
    setMonitorEnabled(next);
    engine.setMonitorEnabled(next);
    if (next) {
      const outLabel = outputDevices.find((d) => d.deviceId === selectedOutputDeviceId)?.label;
      const inLabel = devices.find((d) => d.deviceId === selectedDeviceId)?.label;
      if (isLikelyBluetoothDevice(outLabel) || isLikelyBluetoothDevice(inLabel)) {
        setStatusMsg('⚠️ 检测到蓝牙音频设备，无线传输会带来 120–250ms 延迟；建议插有线耳机');
      } else if (audioBackend === 'wasapi' && isTauriRuntime()) {
        setStatusMsg('✓ 已开启 WASAPI 原生低延迟耳返直通');
      }
    }
  }, [monitorEnabled, engine, outputDevices, selectedOutputDeviceId, devices, selectedDeviceId, audioBackend, setStatusMsg]);

  const handleChangeMonitorFxMode = React.useCallback(
    (mode: 'dry' | 'warm' | 'hall') => {
      setMonitorFxMode(mode);
      if (mode === 'dry') engine.setMonitorFx(false, 0);
      else if (mode === 'warm') engine.setMonitorFx(true, 0);
      else engine.setMonitorFx(true, 0.14);
    },
    [engine]
  );

  const handleChangeAudioBackend = React.useCallback(
    (backend: 'webaudio' | 'wasapi') => {
      setAudioBackend(backend);
      engine.setAudioBackend(backend);
      if (micActive) {
        void engine.startMic(selectedDeviceId || undefined);
      }
      setStatusMsg(
        backend === 'wasapi'
          ? '✓ 已切换为原生 WASAPI (cpal) 低延迟采集引擎'
          : '已切换回 WebAudio 实时效果链引擎'
      );
    },
    [engine, micActive, selectedDeviceId, setStatusMsg]
  );

  const handleChangeWasapiBufferFrames = React.useCallback(
    (frames: number) => {
      setWasapiBufferFrames(frames);
      safeSetItem('harpstudio_wasapi_buf_v1', String(frames));
      void engine.setWasapiBufferFrames(frames, selectedDeviceId || undefined);
    },
    [engine, selectedDeviceId]
  );

  return {
    devices,
    selectedDeviceId,
    outputDevices,
    selectedOutputDeviceId,
    micActive,
    monitorEnabled,
    monitorFxMode,
    audioBackend,
    inputChannelMode,
    setInputChannelMode,
    wasapiBufferFrames,
    wasapiStats,
    handleToggleMic,
    handleSelectDevice,
    handleSelectOutputDevice,
    handleTestAudioOutput,
    handleToggleMonitor,
    handleChangeMonitorFxMode,
    handleChangeAudioBackend,
    handleChangeWasapiBufferFrames,
  };
}
