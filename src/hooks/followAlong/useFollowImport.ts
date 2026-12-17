import React from 'react';
import {
  HARMONICA_KEYS,
  type ChromaticTuning,
  type DiatonicTuning,
  type HarmonicaHole,
  type HarmonicaKey,
  type HarmonicaType,
} from '../../core/harmonicaMap';
import { midiBytesToJianpu } from '../../core/midiParser';
import type { PluginTabSong } from '../../core/pluginSystem';
import { abcToJianpu, musicXmlToJianpu } from '../../core/scoreImporter';
import { safeStorageSetItem } from '../../core/storageMigration';
import { safeGetJson } from '../../core/safeStorage';
import { parseJianpuTab, parseJianpuTextMeta } from '../../core/tabParser';

const IMPORTED_JIANPU_STORAGE_KEY = 'harpstudio_imported_jianpu_v1';

export interface UseFollowImportParams {
  harmonicaType: HarmonicaType;
  harpKey: HarmonicaKey;
  diatonicTuning: DiatonicTuning;
  chromaticTuning: ChromaticTuning;
  customHolesC?: HarmonicaHole[];
  setShowCustomEditor: (v: boolean) => void;
  setSelectedTabId: (id: string) => void;
  setBpm: (bpm: number) => void;
  onStatusMessage: (msg: string) => void;
}

export function useFollowImport({
  harmonicaType,
  harpKey,
  diatonicTuning,
  chromaticTuning,
  customHolesC,
  setShowCustomEditor,
  setSelectedTabId,
  setBpm,
  onStatusMessage,
}: UseFollowImportParams) {
  const [importedSongs, setImportedSongs] = React.useState<PluginTabSong[]>(() =>
    safeGetJson<PluginTabSong[]>(IMPORTED_JIANPU_STORAGE_KEY, [], Array.isArray),
  );

  const handleImportJianpuFile = React.useCallback(
    async (
      e: React.ChangeEvent<HTMLInputElement>,
      fallback: { bpm: number; songKey: HarmonicaKey },
    ) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const lowerName = file.name.toLowerCase();
        let importedTitle = file.name.replace(/\.[^.]+$/, '') || '导入简谱';
        let importedBpm = fallback.bpm;
        let importedKey: HarmonicaKey = fallback.songKey;
        let importedNotation = '';
        let autoTransposedOctaves = 0;

        if (lowerName.endsWith('.mid') || lowerName.endsWith('.midi')) {
          const buf = await file.arrayBuffer();
          const midRes = midiBytesToJianpu(new Uint8Array(buf), fallback.songKey, harmonicaType);
          importedTitle = midRes.title || importedTitle;
          importedBpm = midRes.bpm;
          importedKey = midRes.key;
          importedNotation = midRes.notation;
          autoTransposedOctaves = midRes.autoTransposedOctaves;
        } else if (lowerName.endsWith('.abc')) {
          const text = await file.text();
          const abcRes = abcToJianpu(text);
          importedTitle = abcRes.title || importedTitle;
          importedBpm = abcRes.bpm;
          importedKey = abcRes.songKey;
          importedNotation = abcRes.notation;
        } else if (lowerName.endsWith('.xml') || lowerName.endsWith('.musicxml')) {
          const text = await file.text();
          const xmlRes = musicXmlToJianpu(text, harmonicaType);
          importedTitle = xmlRes.title || importedTitle;
          importedBpm = xmlRes.bpm;
          importedKey = xmlRes.songKey;
          importedNotation = xmlRes.notation;
          autoTransposedOctaves = xmlRes.autoTransposedOctaves ?? 0;
        } else {
          const text = await file.text();
          importedNotation = text;
          if (lowerName.endsWith('.json')) {
            const obj = JSON.parse(text) as Partial<PluginTabSong>;
            if (!obj.notation || typeof obj.notation !== 'string') {
              throw new Error('JSON 中缺少 notation 简谱字段');
            }
            importedTitle = obj.title || importedTitle;
            importedBpm = typeof obj.bpm === 'number' ? obj.bpm : fallback.bpm;
            if (obj.key && HARMONICA_KEYS.some((k) => k.key === obj.key)) {
              importedKey = obj.key;
            }
            importedNotation = obj.notation;
          } else {
            const meta = parseJianpuTextMeta(text);
            if (meta.key) importedKey = meta.key;
            if (meta.bpm) importedBpm = meta.bpm;
            importedNotation = meta.notation;
          }
        }

        const testParsed = parseJianpuTab(
          importedNotation,
          harmonicaType,
          harpKey,
          diatonicTuning,
          chromaticTuning,
          customHolesC,
          0,
          importedKey,
        );
        if (testParsed.length === 0) {
          throw new Error('未识别到有效简谱音符（如 1 2 3 4 5）');
        }

        const newSong: PluginTabSong = {
          id: `imported-${Date.now()}`,
          title: `[导入] ${importedTitle}`,
          bpm: importedBpm,
          harmonicaType,
          key: importedKey,
          notation: importedNotation,
        };
        const nextList = [...importedSongs, newSong];
        setImportedSongs(nextList);
        safeStorageSetItem(IMPORTED_JIANPU_STORAGE_KEY, JSON.stringify(nextList));
        setShowCustomEditor(false);
        setSelectedTabId(newSong.id);
        setBpm(importedBpm);
        const transposeMsg =
          autoTransposedOctaves !== 0
            ? `（已自动移调 ${autoTransposedOctaves > 0 ? `+${autoTransposedOctaves}` : autoTransposedOctaves} 八度以适配口琴舒适音域）`
            : '';
        onStatusMessage(`已导入简谱：${newSong.title}（共 ${testParsed.length} 个音符）${transposeMsg}`);
      } catch (err) {
        onStatusMessage(`导入简谱失败：${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [
      chromaticTuning,
      customHolesC,
      diatonicTuning,
      harmonicaType,
      harpKey,
      importedSongs,
      onStatusMessage,
      setBpm,
      setSelectedTabId,
      setShowCustomEditor,
    ],
  );

  return {
    importedSongs,
    setImportedSongs,
    handleImportJianpuFile,
  };
}
