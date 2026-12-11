import type { JamConfig } from '../audio/jamBandEngine';
import type { SerializedJamConfig } from './projectSerializer';
import { isJamProgressionId, isJamStyleId } from './jamStyles';

export function resolveJamConfigForMixExport(
  engineCfg: JamConfig | null,
  storedCfg?: SerializedJamConfig,
): JamConfig | null {
  if (engineCfg) {
    return {
      ...engineCfg,
      volumes: { ...engineCfg.volumes },
    };
  }
  if (!storedCfg) return null;
  const styleId = isJamStyleId(storedCfg.styleId) ? storedCfg.styleId : 'blues_shuffle';
  const progressionId = isJamProgressionId(storedCfg.progressionId)
    ? storedCfg.progressionId
    : 'blues12';

  return {
    styleId,
    keyPc: typeof storedCfg.keyPc === 'number' ? storedCfg.keyPc : 0,
    bpm: typeof storedCfg.bpm === 'number' ? Math.max(40, Math.min(220, storedCfg.bpm)) : 100,
    progressionId,
    customText: storedCfg.customText,
    volumes: {
      drums: storedCfg.volumes?.drums ?? 0.85,
      bass: storedCfg.volumes?.bass ?? 0.85,
      comp: storedCfg.volumes?.comp ?? 0.75,
    },
    master: typeof storedCfg.master === 'number' ? storedCfg.master : 0.8,
    loops: typeof storedCfg.loops === 'number' && storedCfg.loops > 0 ? storedCfg.loops : 2,
  };
}

export function buildJamMixExportTrackName(cfg: JamConfig): string {
  return `即兴伴奏_${cfg.styleId}_${cfg.bpm}BPM.wav`;
}
