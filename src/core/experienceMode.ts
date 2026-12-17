import { safeGetItem, safeSetItem } from './safeStorage';

export type UiExperienceMode = 'guided' | 'studio';

export const EXPERIENCE_MODE_STORAGE_KEY = 'harpstudio_experience_mode_v1';
const ONBOARDED_STORAGE_KEY = 'harpstudio_onboarded_v1';

/**
 * 读取当前界面体验模式：
 * - 优先使用已显式保存的偏好；
 * - 未保存时，已完成过首启引导的老用户默认进入完整工作台（升级零打扰），
 *   全新用户默认进入引导模式。
 */
export function loadExperienceMode(): UiExperienceMode {
  const saved = safeGetItem(EXPERIENCE_MODE_STORAGE_KEY);
  if (saved === 'guided' || saved === 'studio') {
    return saved;
  }
  return safeGetItem(ONBOARDED_STORAGE_KEY) === '1' ? 'studio' : 'guided';
}

export function saveExperienceMode(mode: UiExperienceMode): void {
  safeSetItem(EXPERIENCE_MODE_STORAGE_KEY, mode);
}

export interface ExperienceModeVisibility {
  isGuided: boolean;
  showRightRail: boolean;
  showRecordingAdvancedControls: boolean;
  showEmptyWaveformPanel: boolean;
  showWorkspaceViewCapsule: boolean;
  showHeaderPluginsButton: boolean;
  showAdvancedAudioPrefs: boolean;
  showStudioOnlyDockTabs: boolean;
  showMetronomeAdvancedControls: boolean;
}

/**
 * 集中计算引导/工作台两种界面模式的 UI 显隐矩阵。
 * 该矩阵与商业 Pro 授权完全正交：已购 Pro 用户在引导模式下依然享有完整音频与内容权益。
 */
export function getExperienceModeVisibility(mode: UiExperienceMode): ExperienceModeVisibility {
  const isGuided = mode === 'guided';
  return {
    isGuided,
    showRightRail: true,
    showRecordingAdvancedControls: !isGuided,
    showEmptyWaveformPanel: !isGuided,
    showWorkspaceViewCapsule: !isGuided,
    showHeaderPluginsButton: !isGuided,
    showAdvancedAudioPrefs: !isGuided,
    showStudioOnlyDockTabs: !isGuided,
    showMetronomeAdvancedControls: !isGuided,
  };
}
