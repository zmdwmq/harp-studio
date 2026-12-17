import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyAudioOutputDevice,
  listAudioInputDevices,
  listAudioOutputDevices,
} from '../audioEngineMic';

const tauriMocks = vi.hoisted(() => ({
  isTauri: false,
  wasapiSetMonitorOutputDevice: vi.fn(async () => true),
}));

vi.mock('../../adapters/platformAdapter', () => ({
  isTauriRuntime: () => tauriMocks.isTauri,
}));

vi.mock('../../adapters/tauriDspBridge', () => ({
  dspEstimateNoiseProfileRust: vi.fn(),
  wasapiPlayTestTone: vi.fn(),
  wasapiPollMeterFrame: vi.fn(),
  wasapiSetBufferFrames: vi.fn(),
  wasapiSetInputChannelMode: vi.fn(),
  wasapiSetMonitorEnabled: vi.fn(),
  wasapiSetMonitorFx: vi.fn(),
  wasapiSetMonitorOutputDevice: tauriMocks.wasapiSetMonitorOutputDevice,
  wasapiSetMonitorVolume: vi.fn(),
  wasapiSetPreRecordEnabled: vi.fn(),
  wasapiStartCapture: vi.fn(),
  wasapiStartRecording: vi.fn(),
  wasapiStopRecording: vi.fn(),
}));

describe('audioEngineMic', () => {
  const originalMediaDevices = navigator.mediaDevices;

  afterEach(() => {
    tauriMocks.isTauri = false;
    tauriMocks.wasapiSetMonitorOutputDevice.mockReset();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
  });

  it('listAudioInputDevices prompts once when labels are empty and falls back gracefully on denial', async () => {
    const enumerateDevices = vi.fn(async () => [
      { kind: 'audioinput', deviceId: 'mic-1', label: '' },
      { kind: 'audiooutput', deviceId: 'spk-1', label: 'Speakers' },
    ]);
    const getUserMedia = vi.fn(async () => {
      throw new Error('Permission denied');
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { enumerateDevices, getUserMedia },
    });

    const inputs = await listAudioInputDevices(true);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(inputs).toEqual([{ deviceId: 'mic-1', label: 'Mic 1' }]);

    const outputs = await listAudioOutputDevices();
    expect(outputs).toEqual([{ deviceId: 'spk-1', label: 'Speakers' }]);
  });

  it('applyAudioOutputDevice uses WebAudio setSinkId and reports Tauri WASAPI fallback', async () => {
    const setSinkId = vi.fn(async () => {});
    const ensureContext = () => ({ setSinkId } as unknown as AudioContext);

    // Web runtime
    tauriMocks.isTauri = false;
    const webRes = await applyAudioOutputDevice(ensureContext, 'spk-1', 'USB Audio');
    expect(webRes).toEqual({ ok: true, wasapiFallback: false });
    expect(setSinkId).toHaveBeenCalledWith('spk-1');

    // Tauri runtime where WASAPI reports fallback (matched === false)
    tauriMocks.isTauri = true;
    tauriMocks.wasapiSetMonitorOutputDevice.mockResolvedValueOnce(false);
    const tauriRes = await applyAudioOutputDevice(ensureContext, 'spk-2', 'Missing Device');
    expect(tauriMocks.wasapiSetMonitorOutputDevice).toHaveBeenCalledWith('Missing Device');
    expect(tauriRes).toEqual({ ok: true, wasapiFallback: true });
  });
});
