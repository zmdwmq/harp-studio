import React from 'react';
import type { WorkspaceView } from '../components/HeaderBar';
import type { StudioDockTab } from '../components/StudioExtensionCard';
import { safeGetItem, safeSetItem } from '../core/safeStorage';

const WORKSPACE_VIEW_STORAGE_KEY = 'harpstudio_workspace_view_v1';
const DOCK_TAB_STORAGE_KEY = 'harpstudio_dock_tab_v1';

function loadWorkspaceView(): WorkspaceView {
  const saved = safeGetItem(WORKSPACE_VIEW_STORAGE_KEY);
  if (saved === 'all' || saved === 'practice' || saved === 'record') {
    return saved;
  }
  return 'all';
}

function loadStudioDockTab(): StudioDockTab {
  const saved = safeGetItem(DOCK_TAB_STORAGE_KEY);
  if (
    saved === 'follow' ||
    saved === 'chromatic' ||
    saved === 'jam' ||
    saved === 'ear' ||
    saved === 'transcriber' ||
    saved === 'tracks' ||
    saved === 'all' ||
    saved === 'none'
  ) {
    return saved;
  }
  return 'follow';
}

interface UseStudioWorkspacePrefsArgs {
  splitContainerRef: React.RefObject<HTMLDivElement | null>;
  setSplitRatio: React.Dispatch<React.SetStateAction<number>>;
  setFocusStage: React.Dispatch<React.SetStateAction<boolean>>;
  setRightRailCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  setStatusMsg: React.Dispatch<React.SetStateAction<string>>;
  isRecording: boolean;
  tracksCount: number;
}

export function useStudioWorkspacePrefs({
  splitContainerRef,
  setSplitRatio,
  setFocusStage,
  setRightRailCollapsed,
  setStatusMsg,
  isRecording,
  tracksCount,
}: UseStudioWorkspacePrefsArgs) {
  const [workspaceView, setWorkspaceView] = React.useState<WorkspaceView>(() => loadWorkspaceView());
  const [studioDockTab, setStudioDockTab] = React.useState<StudioDockTab>(() => loadStudioDockTab());

  React.useEffect(() => {
    if (!isRecording && tracksCount === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isRecording, tracksCount]);

  const selectStudioDockTab = React.useCallback((tab: StudioDockTab) => {
    setStudioDockTab(tab);
    safeSetItem(DOCK_TAB_STORAGE_KEY, tab);
  }, []);

  const handleChangeWorkspaceView = React.useCallback(
    (next: WorkspaceView) => {
      setWorkspaceView(next);
      safeSetItem(WORKSPACE_VIEW_STORAGE_KEY, next);
      if (next === 'practice') {
        if (studioDockTab === 'none') selectStudioDockTab('follow');
        setStatusMsg('已切换至「练琴模式」：隐藏右栏录制控制台，专注跟吹与练习');
      } else if (next === 'record') {
        setFocusStage(false);
        setRightRailCollapsed(false);
        setStatusMsg('已切换至「录音翻奏模式」：聚焦伴奏、音色预设、多轨叠录与导出');
      } else {
        setStatusMsg('已恢复「全能工作台」视图');
      }
    },
    [selectStudioDockTab, setFocusStage, setRightRailCollapsed, setStatusMsg, studioDockTab],
  );

  const handleStartSplitDrag = React.useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      const container = splitContainerRef.current;
      if (!container) return;
      const onMove = (ev: MouseEvent) => {
        const rect = container.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratio = (ev.clientX - rect.left) / rect.width;
        setSplitRatio(Math.max(0.48, Math.min(0.76, Number(ratio.toFixed(3)))));
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        document.body.style.cursor = '';
      };
      document.body.style.cursor = 'col-resize';
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [setSplitRatio, splitContainerRef],
  );

  return {
    workspaceView,
    setWorkspaceView,
    studioDockTab,
    selectStudioDockTab,
    handleChangeWorkspaceView,
    handleStartSplitDrag,
  };
}
