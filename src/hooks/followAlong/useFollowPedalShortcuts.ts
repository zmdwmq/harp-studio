import React from 'react';
import { FREE_FOLLOW_SONG_LIMIT } from '../../core/license';
import type { PluginTabSong } from '../../core/pluginSystem';

export interface UseFollowPedalShortcutsParams {
  pedalShortcutsEnabled: boolean;
  collapsed: boolean;
  theaterMode: boolean;
  setTheaterMode: (v: boolean) => void;
  isPracticing: boolean;
  isCountingIn: boolean;
  allSongs: PluginTabSong[];
  selectedTabId: string;
  isPro: boolean;
  setShowCustomEditor: (v: boolean) => void;
  setSelectedTabId: (id: string) => void;
  onTogglePractice: () => void | Promise<void>;
  onStopPractice: (showResult: boolean) => void;
}

export function useFollowPedalShortcuts({
  pedalShortcutsEnabled,
  collapsed,
  theaterMode,
  setTheaterMode,
  isPracticing,
  isCountingIn,
  allSongs,
  selectedTabId,
  isPro,
  setShowCustomEditor,
  setSelectedTabId,
  onTogglePractice,
  onStopPractice,
}: UseFollowPedalShortcutsParams): void {
  const togglePracticeRef = React.useRef<() => void>(() => {});
  const stopPracticeRef = React.useRef<(buildScore: boolean) => void>(() => {});
  togglePracticeRef.current = () => {
    void onTogglePractice();
  };
  stopPracticeRef.current = (buildScore: boolean) => {
    onStopPractice(buildScore);
  };

  React.useEffect(() => {
    if (!pedalShortcutsEnabled || collapsed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (document.querySelector('.fixed.inset-0.z-50:not([data-follow-theater])')) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePracticeRef.current();
        return;
      }

      if (e.code === 'KeyR' || e.code === 'PageDown') {
        e.preventDefault();
        if (isPracticing || isCountingIn) {
          stopPracticeRef.current(false);
          setTimeout(() => togglePracticeRef.current(), 60);
        } else {
          togglePracticeRef.current();
        }
        return;
      }

      if (e.code === 'PageUp') {
        e.preventDefault();
        if (isPracticing || isCountingIn) {
          stopPracticeRef.current(true);
        } else if (allSongs.length > 1) {
          const pool = isPro ? allSongs : allSongs.slice(0, FREE_FOLLOW_SONG_LIMIT);
          const idx = Math.max(0, pool.findIndex((s) => s.id === selectedTabId));
          const prevIdx = (idx - 1 + pool.length) % pool.length;
          setShowCustomEditor(false);
          setSelectedTabId(pool[prevIdx].id);
        }
        return;
      }

      if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && !isPracticing && !isCountingIn) {
        if (allSongs.length > 1) {
          e.preventDefault();
          const pool = isPro ? allSongs : allSongs.slice(0, FREE_FOLLOW_SONG_LIMIT);
          const idx = Math.max(0, pool.findIndex((s) => s.id === selectedTabId));
          const delta = e.code === 'ArrowRight' ? 1 : -1;
          const nextIdx = (idx + delta + pool.length) % pool.length;
          setShowCustomEditor(false);
          setSelectedTabId(pool[nextIdx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    pedalShortcutsEnabled,
    collapsed,
    isPracticing,
    isCountingIn,
    allSongs,
    selectedTabId,
    isPro,
    setShowCustomEditor,
    setSelectedTabId,
  ]);

  React.useEffect(() => {
    if (!theaterMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTheaterMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [theaterMode, setTheaterMode]);
}
