import React from 'react';
import { Award, ChevronDown, ChevronUp, Disc3, Drum, History, Play, Sparkles, Square } from 'lucide-react';
import type { AudioEngine } from '../audio/AudioEngine';
import type { JamConfig, JamPartVolumes, JamPosition } from '../audio/jamBandEngine';
import type { JamSectionMode } from '../core/jamHumanizer';
import { isPlainObject, safeGetItem, safeGetJson, safeSetItem } from '../core/safeStorage';
import {
  getEffectiveSoundEngineMode,
  getSoundFontLoadState,
  prewarmSoundFont,
  setSoundEngineMode,
  subscribeSoundFontState,
} from '../audio/soundFontService';
import { requestProUpgrade, useLicense } from '../core/license';
import {
  HarmonicaKey,
  HarmonicaType,
  PitchMatchResult,
  getKeyPitchClass,
} from '../core/harmonicaMap';
import {
  DiatonicPosition,
  ImprovNoteSample,
  ImprovOverlayContext,
  ImprovScaleMode,
  ImprovSessionReport,
  classifyMidiForImprov,
  getImprovPitchSets,
  loadImprovHistory,
  recommendHarpKeyForPosition,
  saveImprovSessionReport,
  scoreImprovSession,
} from '../core/improvCoach';
import {
  JAM_PROGRESSIONS,
  JAM_STYLES,
  JAM_STYLE_GROUP_LABELS,
  JamProgressionId,
  JamStyleGroup,
  JamStyleId,
  PITCH_CLASS_NAMES,
  barsToChordText,
  buildProgression,
  chordSymbol,
  getJamStyle,
  isJamProgressionId,
  isJamStyleId,
  parseChordText,
  recommendJamKeyPc,
} from '../core/jamStyles';
import { Button, Card, Pill, Slider } from './ui';
import { safeStorageSetItem } from '../core/storageMigration';

export interface JamBandPanelProps {
  embedded?: boolean;
  engine: AudioEngine;
  harpType: HarmonicaType;
  harpKey: HarmonicaKey;
  metroBpm: number;
  onChangeMetroBpm?: (bpm: number) => void;
  metroEnabled?: boolean;
  onSetMetroEnabled?: (enabled: boolean) => void;
  match?: PitchMatchResult | null;
  onImprovOverlayChange?: (ctx: ImprovOverlayContext | null) => void;
  onRenderToBackingTrack?: (cfg: JamConfig) => Promise<void>;
  onStatusMessage: (msg: string) => void;
}

const STORAGE_KEY = 'harpstudio_jam_band_v1';
const COLLAPSED_STORAGE_KEY = 'harpstudio_jam_collapsed_v1';

interface PersistedJamPrefs {
  styleId: JamStyleId;
  keyPc: number;
  bpm: number;
  progressionId: JamProgressionId;
  customText: string;
  volumes: JamPartVolumes;
  master: number;
  loops: number;
  syncMetroBpm: boolean;
  muteMetroOnJam: boolean;
}

const clampBpm = (v: number): number => Math.max(40, Math.min(220, Math.round(v)));
const clampGain = (v: number): number => Math.max(0, Math.min(1.2, Math.round(v * 100) / 100));

function loadPrefs(harpKey: HarmonicaKey, isChromatic: boolean): PersistedJamPrefs {
  const defaultStyle = getJamStyle('blues_shuffle');
  const defaultKeyPc = recommendJamKeyPc(getKeyPitchClass(harpKey), isChromatic, defaultStyle.group);
  const fallback: PersistedJamPrefs = {
    styleId: defaultStyle.id,
    keyPc: defaultKeyPc,
    bpm: 96,
    progressionId: 'blues12',
    customText: 'C7 | F7 | C7 | G7',
    volumes: { drums: 0.85, bass: 0.85, comp: 0.75 },
    master: 0.8,
    loops: 0,
    syncMetroBpm: true,
    muteMetroOnJam: true,
  };

  const parsed = safeGetJson<Partial<PersistedJamPrefs> | null>(
    STORAGE_KEY,
    null,
    isPlainObject,
  );
  if (!parsed) return fallback;
  try {
    const styleId = isJamStyleId(parsed.styleId) ? parsed.styleId : fallback.styleId;
    const keyPc =
      typeof parsed.keyPc === 'number' && parsed.keyPc >= 0 && parsed.keyPc <= 11
        ? Math.floor(parsed.keyPc)
        : fallback.keyPc;
    const bpm = typeof parsed.bpm === 'number' && Number.isFinite(parsed.bpm) ? clampBpm(parsed.bpm) : fallback.bpm;
    const progressionId = isJamProgressionId(parsed.progressionId)
      ? parsed.progressionId
      : fallback.progressionId;
    const customText = typeof parsed.customText === 'string' ? parsed.customText : fallback.customText;
    const volumes: JamPartVolumes = {
      drums:
        typeof parsed.volumes?.drums === 'number'
          ? clampGain(parsed.volumes.drums)
          : fallback.volumes.drums,
      bass:
        typeof parsed.volumes?.bass === 'number'
          ? clampGain(parsed.volumes.bass)
          : fallback.volumes.bass,
      comp:
        typeof parsed.volumes?.comp === 'number'
          ? clampGain(parsed.volumes.comp)
          : fallback.volumes.comp,
    };
    const master = typeof parsed.master === 'number' ? clampGain(parsed.master) : fallback.master;
    const loops =
      parsed.loops === 0 || parsed.loops === 2 || parsed.loops === 4 || parsed.loops === 8
        ? parsed.loops
        : fallback.loops;
    const syncMetroBpm = typeof parsed.syncMetroBpm === 'boolean' ? parsed.syncMetroBpm : true;
    const muteMetroOnJam = typeof parsed.muteMetroOnJam === 'boolean' ? parsed.muteMetroOnJam : true;
    return {
      styleId,
      keyPc,
      bpm,
      progressionId,
      customText,
      volumes,
      master,
      loops,
      syncMetroBpm,
      muteMetroOnJam,
    };
  } catch {
    return fallback;
  }
}

export const JamBandPanel: React.FC<JamBandPanelProps> = ({
  embedded = false,
  engine,
  harpType,
  harpKey,
  metroBpm,
  onChangeMetroBpm,
  metroEnabled = false,
  onSetMetroEnabled,
  match = null,
  onImprovOverlayChange,
  onRenderToBackingTrack,
  onStatusMessage,
}) => {
  const isChromatic = harpType.startsWith('chromatic');
  const license = useLicense();
  const [, setSfTick] = React.useState(0);
  React.useEffect(() => {
    prewarmSoundFont();
    return subscribeSoundFontState(() => setSfTick((v) => v + 1));
  }, [license.isPro]);
  const effectiveSoundMode = getEffectiveSoundEngineMode();
  const sfLoadState = getSoundFontLoadState();
  const initialRef = React.useRef<PersistedJamPrefs | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadPrefs(harpKey, isChromatic);
  }
  const initial = initialRef.current;

  const [styleId, setStyleId] = React.useState<JamStyleId>(initial.styleId);
  const [keyPc, setKeyPc] = React.useState<number>(initial.keyPc);
  const [bpm, setBpm] = React.useState<number>(initial.bpm);
  const [progressionId, setProgressionId] = React.useState<JamProgressionId>(initial.progressionId);
  const [customText, setCustomText] = React.useState<string>(initial.customText);
  const [volumes, setVolumes] = React.useState<JamPartVolumes>(initial.volumes);
  const [master, setMaster] = React.useState<number>(initial.master);
  const [loops, setLoops] = React.useState<number>(initial.loops);
  const [sectionMode, setSectionMode] = React.useState<JamSectionMode>('auto');
  const [syncMetroBpm, setSyncMetroBpm] = React.useState<boolean>(initial.syncMetroBpm);
  const [muteMetroOnJam, setMuteMetroOnJam] = React.useState<boolean>(initial.muteMetroOnJam);
  const [collapsedState, setCollapsedState] = React.useState<boolean>(
    () => safeGetItem(COLLAPSED_STORAGE_KEY) === '1',
  );
  const collapsed = embedded ? false : collapsedState;
  const toggleCollapsed = () => {
    setCollapsedState((prev) => {
      const next = !prev;
      safeSetItem(COLLAPSED_STORAGE_KEY, next ? '1' : '0');
      return next;
    });
  };

  const [running, setRunning] = React.useState<boolean>(() => engine.isJamRunning());
  const [position, setPosition] = React.useState<JamPosition | null>(null);
  const [coachEnabled, setCoachEnabled] = React.useState<boolean>(true);
  const [diatonicPosition, setDiatonicPosition] = React.useState<DiatonicPosition>(2);
  const [scaleMode, setScaleMode] = React.useState<ImprovScaleMode>(() =>
    harpType.startsWith('chromatic') ? 'auto_jazz' : 'blues',
  );
  const [lastReport, setLastReport] = React.useState<ImprovSessionReport | null>(null);
  const [history, setHistory] = React.useState<ImprovSessionReport[]>(() => loadImprovHistory());
  const [showHistory, setShowHistory] = React.useState<boolean>(false);
  const [renderingTrack, setRenderingTrack] = React.useState<boolean>(false);

  const samplesRef = React.useRef<ImprovNoteSample[]>([]);
  const lastBeatAtRef = React.useRef<number>(0);
  const lastSampledMidiRef = React.useRef<number | null>(null);
  const lastSampleAtRef = React.useRef<number>(0);

  React.useEffect(() => {
    setRunning(Boolean(engine.isJamRunning?.()));
    return engine.subscribeJamState?.((isRunning) => {
      setRunning(isRunning);
      if (!isRunning) {
        setPosition(null);
      }
    });
  }, [engine]);

  React.useEffect(() => {
    setScaleMode((prev) => {
      if (isChromatic && prev === 'blues') return 'auto_jazz';
      if (!isChromatic && prev === 'auto_jazz') return 'blues';
      return prev;
    });
  }, [isChromatic]);

  const style = React.useMemo(() => getJamStyle(styleId), [styleId]);

  const currentConfig = React.useMemo<JamConfig>(
    () => ({
      styleId,
      keyPc,
      bpm,
      progressionId,
      customText,
      volumes,
      master,
      loops,
      sectionMode,
    }),
    [styleId, keyPc, bpm, progressionId, customText, volumes, master, loops, sectionMode]
  );

  // Persist preferences
  React.useEffect(() => {
    const payload: PersistedJamPrefs = {
      styleId,
      keyPc,
      bpm,
      progressionId,
      customText,
      volumes,
      master,
      loops,
      syncMetroBpm,
      muteMetroOnJam,
    };
    safeStorageSetItem(STORAGE_KEY, JSON.stringify(payload));
  }, [styleId, keyPc, bpm, progressionId, customText, volumes, master, loops, syncMetroBpm, muteMetroOnJam]);

  const finalizeImprovSessionRef = React.useRef<() => void>(() => {});
  finalizeImprovSessionRef.current = () => {
    const collected = samplesRef.current;
    samplesRef.current = [];
    lastSampledMidiRef.current = null;
    if (!coachEnabled || collected.length < 3) return;
    const report = scoreImprovSession(collected, {
      styleId,
      keyPc,
      bpm,
      harpType,
    });
    const nextHist = saveImprovSessionReport(report);
    setLastReport(report);
    setHistory(nextHist);
    onStatusMessage(
      `即兴结算 ${report.grade} 级 (${report.score} 分) · 和弦内音命中率 ${report.chordToneRate}%`,
    );
  };

  // Register position listener and cleanup on unmount
  React.useEffect(() => {
    engine.setOnJamPosition((pos) => {
      if (pos) {
        lastBeatAtRef.current = performance.now();
      } else {
        setRunning(false);
        finalizeImprovSessionRef.current();
      }
      setPosition(pos);
    });
    return () => {
      engine.setOnJamPosition(null);
      engine.stopJam();
      onImprovOverlayChange?.(null);
    };
  }, [engine, onImprovOverlayChange]);

  const currentOverlay = React.useMemo<ImprovOverlayContext | null>(() => {
    if (!running || !coachEnabled || !position?.chord) return null;
    return getImprovPitchSets(
      position.chord,
      keyPc,
      isChromatic,
      diatonicPosition,
      scaleMode,
    );
  }, [running, coachEnabled, position?.chord, keyPc, isChromatic, diatonicPosition, scaleMode]);

  React.useEffect(() => {
    onImprovOverlayChange?.(currentOverlay);
  }, [currentOverlay, onImprovOverlayChange]);

  // Sample incoming played pitches during active jam for post-session scoring
  React.useEffect(() => {
    if (!running || !coachEnabled || !currentOverlay || !match) return;
    const now = performance.now();
    const midi = match.targetMidi;
    if (lastSampledMidiRef.current === midi && now - lastSampleAtRef.current < 220) {
      return;
    }
    const beatMs = 60000 / Math.max(40, bpm);
    const dt = lastBeatAtRef.current > 0 ? now - lastBeatAtRef.current : 0;
    const phaseBeat = dt % beatMs;
    const distToBeat = Math.min(phaseBeat, beatMs - phaseBeat);
    const halfBeat = beatMs * 0.5;
    const distToHalf = Math.abs(phaseBeat - halfBeat);
    const onBeat = Math.min(distToBeat, distToHalf) <= beatMs * 0.28;

    const tier = classifyMidiForImprov(midi, currentOverlay);
    samplesRef.current.push({ midi, tier, onBeat });
    lastSampledMidiRef.current = midi;
    lastSampleAtRef.current = now;
  }, [running, coachEnabled, currentOverlay, match, bpm]);

  // Live hot-update while running
  React.useEffect(() => {
    if (running) {
      engine.updateJam(currentConfig);
    }
  }, [engine, running, currentConfig]);

  // Sync external metroBpm -> Jam bpm when syncMetroBpm is on
  const lastExternalMetroBpmRef = React.useRef(metroBpm);
  React.useEffect(() => {
    if (!syncMetroBpm) {
      lastExternalMetroBpmRef.current = metroBpm;
      return;
    }
    if (metroBpm !== lastExternalMetroBpmRef.current) {
      lastExternalMetroBpmRef.current = metroBpm;
      const next = clampBpm(metroBpm);
      setBpm((prev) => (prev !== next ? next : prev));
    }
  }, [metroBpm, syncMetroBpm]);

  const handleBpmChange = (nextVal: number) => {
    const next = clampBpm(nextVal);
    setBpm(next);
    if (syncMetroBpm && onChangeMetroBpm) {
      lastExternalMetroBpmRef.current = next;
      onChangeMetroBpm(next);
    }
  };

  const handleStyleChange = (nextId: JamStyleId) => {
    const nextStyle = getJamStyle(nextId);
    setStyleId(nextId);
    if (progressionId !== 'custom') {
      setProgressionId(nextStyle.defaultProgression);
    }
    handleBpmChange(nextStyle.defaultBpm);
  };

  const handleRecommendKey = () => {
    const recPc = recommendJamKeyPc(getKeyPitchClass(harpKey), isChromatic, style.group);
    setKeyPc(recPc);
    const posLabel = !isChromatic && style.group === 'blues' ? '二把位' : '一把位同调';
    onStatusMessage(`已按 ${harpKey} 调口琴推荐为 ${PITCH_CLASS_NAMES[recPc]} 调伴奏（${posLabel}）`);
  };

  const customParseResult = React.useMemo(() => parseChordText(customText), [customText]);
  const bars = React.useMemo(
    () => buildProgression(progressionId, keyPc, customText),
    [progressionId, keyPc, customText]
  );

  const handleTogglePlay = () => {
    if (running) {
      engine.stopJam();
      setRunning(false);
      setPosition(null);
      finalizeImprovSessionRef.current();
      return;
    }
    samplesRef.current = [];
    lastSampledMidiRef.current = null;
    lastBeatAtRef.current = performance.now();
    if (muteMetroOnJam && metroEnabled) {
      onSetMetroEnabled?.(false);
    }
    const ok = engine.startJam(currentConfig);
    if (!ok) {
      onStatusMessage('和弦进行无效，请检查自定义和弦格式');
      return;
    }
    setRunning(true);
  };

  const handleFillCurrentProgression = () => {
    const sourceId = progressionId === 'custom' ? style.defaultProgression : progressionId;
    const text = barsToChordText(buildProgression(sourceId, keyPc));
    setCustomText(text);
  };

  const activeChord = position?.chord ?? bars[0]?.chords[0] ?? null;
  const nextChord = position?.nextChord ?? bars[0]?.chords[1] ?? bars[1]?.chords[0] ?? null;
  const displayBarNumber = position ? position.barIndex + 1 : 1;
  const totalBars = position?.totalBars ?? bars.length;

  const styleGroups: JamStyleGroup[] = ['blues', 'jazz_pop', 'classic_folk'];

  const selectClass =
    'rounded-hs-control border border-hs-border bg-hs-bg px-2 py-1 text-hs-xs text-hs-text focus:border-sky-400 focus:outline-none';

  return (
    <Card
      variant={embedded ? 'inset' : 'panel'}
      padding="sm"
      className="space-y-3"
      aria-label="即兴伴奏面板"
    >
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            className="inline-flex items-center gap-1.5 text-hs-xs font-semibold uppercase tracking-wider text-hs-muted transition hover:text-hs-accent"
          >
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            <Drum className="h-4 w-4 text-emerald-400" />
            <span>即兴伴奏与即兴教练（插件）</span>
            <span className="ml-1 rounded-full border border-hs-border bg-hs-bg px-2 py-0.5 font-mono text-[10px] text-hs-sub">
              {getJamStyle(styleId).label} · {bpm} BPM
            </span>
            {running && (
              <span className="rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-hs-good-fg">
                伴奏运行中
              </span>
            )}
          </button>
        </div>
      )}

      {!collapsed && (
        <>
          {/* Top control bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={running ? 'danger' : 'primary'}
          onClick={handleTogglePlay}
          leftIcon={running ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        >
          {running ? '停止伴奏' : '开始伴奏'}
        </Button>

        {onRenderToBackingTrack && (
          <Button
            type="button"
            size="sm"
            variant="accent-soft"
            disabled={renderingTrack || (progressionId === 'custom' && bars.length === 0)}
            onClick={() => {
              if (renderingTrack) return;
              setRenderingTrack(true);
              void onRenderToBackingTrack(currentConfig).finally(() => setRenderingTrack(false));
            }}
            leftIcon={<Disc3 className="h-3.5 w-3.5" />}
            title="将当前即兴伴奏离线合成为 WAV 伴奏轨，可直接同步录音并保存工程"
          >
            {renderingTrack ? '正在渲染底轨…' : '渲染为录音底轨'}
          </Button>
        )}

        <button
          type="button"
          onClick={() => {
            if (!license.isPro) {
              requestProUpgrade('soundfont_gs', 'GS 真实采样');
              return;
            }
            setSoundEngineMode(effectiveSoundMode === 'gs' ? 'synth' : 'gs');
          }}
          title="点击切换 GS 真实采样 / 轻量合成音（Pro 独享）"
          className={`inline-flex items-center gap-1 rounded-hs-pill border px-2 py-1 text-hs-2xs font-medium transition ${
            effectiveSoundMode === 'gs'
              ? 'border-hs-good/35 bg-hs-good-soft text-hs-good-fg'
              : 'border-hs-border bg-hs-surface-2 text-hs-muted hover:text-hs-text'
          }`}
        >
          <span>
            {effectiveSoundMode === 'gs'
              ? sfLoadState === 'loading'
                ? 'GS 加载中…'
                : 'GS 真实音色 ✓'
              : '轻量合成音'}
          </span>
        </button>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="shrink-0 whitespace-nowrap text-hs-xs text-hs-muted">风格</span>
          <select
            aria-label="伴奏风格"
            className={`${selectClass} min-w-0 max-w-full`}
            value={styleId}
            onChange={(e) => {
              if (isJamStyleId(e.target.value)) handleStyleChange(e.target.value);
            }}
          >
            {styleGroups.map((grp) => (
              <optgroup key={grp} label={JAM_STYLE_GROUP_LABELS[grp]}>
                {JAM_STYLES.filter((s) => s.group === grp).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="shrink-0 whitespace-nowrap text-hs-xs text-hs-muted">调性</span>
          <select
            aria-label="伴奏调性"
            className={`${selectClass} min-w-0 max-w-full`}
            value={keyPc}
            onChange={(e) => setKeyPc(Number(e.target.value))}
          >
            {PITCH_CLASS_NAMES.map((name, idx) => (
              <option key={name} value={idx}>
                {name} 调
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="xs"
            variant="subtle"
            onClick={handleRecommendKey}
            leftIcon={<Sparkles className="h-3 w-3" />}
            title="根据当前口琴调性与曲风推荐把位"
          >
            按口琴调推荐
          </Button>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="shrink-0 whitespace-nowrap text-hs-xs text-hs-muted">进行</span>
          <select
            aria-label="和弦进行"
            className={`${selectClass} min-w-0 max-w-full`}
            value={progressionId}
            onChange={(e) => {
              if (isJamProgressionId(e.target.value)) setProgressionId(e.target.value);
            }}
          >
            {JAM_PROGRESSIONS.map((prog) => (
              <option key={prog.id} value={prog.id}>
                {prog.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="shrink-0 whitespace-nowrap text-hs-xs text-hs-muted">循环</span>
          <select
            aria-label="循环次数"
            className={`${selectClass} min-w-0 max-w-full`}
            value={loops}
            onChange={(e) => setLoops(Number(e.target.value))}
          >
            <option value={0}>无限循环</option>
            <option value={2}>2 遍</option>
            <option value={4}>4 遍</option>
            <option value={8}>8 遍</option>
          </select>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="shrink-0 whitespace-nowrap text-hs-xs text-hs-muted">段落</span>
          <select
            aria-label="伴奏段落模式"
            className={`${selectClass} min-w-0 max-w-full`}
            value={sectionMode}
            onChange={(e) => setSectionMode(e.target.value as JamSectionMode)}
          >
            <option value="auto">自动 A/B</option>
            <option value="verse_a">A 主歌</option>
            <option value="chorus_b">B 副歌</option>
            <option value="bridge_lift">C 过门</option>
          </select>
        </div>
      </div>

      {/* Style description & BPM row */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-hs-control border border-hs-border bg-hs-bg px-3 py-2">
        <div className="flex min-w-0 items-center gap-2 text-hs-xs text-hs-muted">
          <Drum className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span className="truncate">{style.description}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Slider
            label="速度"
            ariaLabel="伴奏速度"
            min={40}
            max={220}
            step={1}
            value={bpm}
            valueText={`${bpm} BPM`}
            labelWidthClass="w-8"
            valueWidthClass="w-16"
            onChange={handleBpmChange}
            className="w-48"
          />

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-hs-xs text-hs-sub">
            <input
              type="checkbox"
              checked={syncMetroBpm}
              onChange={(e) => setSyncMetroBpm(e.target.checked)}
              className="accent-sky-500"
            />
            <span>同步节拍器 BPM</span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-hs-xs text-hs-sub">
            <input
              type="checkbox"
              checked={muteMetroOnJam}
              onChange={(e) => setMuteMetroOnJam(e.target.checked)}
              className="accent-sky-500"
            />
            <span>开伴奏静音节拍器</span>
          </label>
        </div>
      </div>

      {/* Custom chord editor */}
      {progressionId === 'custom' && (
        <div className="space-y-1.5 rounded-hs-control border border-hs-border bg-hs-bg p-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              aria-label="自定义和弦进行"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="输入和弦，小节用 | 分隔，支持 % 重复上一小节，例：C7 | F7 | C7 | G7"
              className="min-w-0 flex-1 rounded-hs-control border border-hs-border bg-hs-card px-2.5 py-1 font-mono text-hs-xs text-hs-text focus:border-sky-400 focus:outline-none"
            />
            <Button
              type="button"
              size="xs"
              variant="secondary"
              onClick={handleFillCurrentProgression}
            >
              填入当前进行
            </Button>
          </div>
          {customParseResult.error ? (
            <p className="text-hs-xs text-rose-400">{customParseResult.error}</p>
          ) : (
            <p className="text-hs-xs text-emerald-400">
              已解析 {customParseResult.bars.length} 小节（支持 maj7 / m7 / 7 / dim / m7b5 与 % 重复）
            </p>
          )}
        </div>
      )}

      {/* Live Stage Card */}
      <Card variant="card" padding="sm" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <span className="text-hs-xs font-medium text-hs-muted">当前和弦</span>
            <span className="font-mono text-hs-2xl font-bold tracking-tight text-sky-400">
              {activeChord ? chordSymbol(activeChord) : '--'}
            </span>
            {nextChord && (
              <span className="text-hs-xs text-hs-muted">
                下一和弦：<strong className="font-mono text-hs-text">{chordSymbol(nextChord)}</strong>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Pill variant={running ? 'accent' : 'neutral'} size="xs" mono>
              第 {displayBarNumber} / {Math.max(1, totalBars)} 小节
            </Pill>
            {running && (
              <Pill variant="success" size="xs" mono>
                第 {(position?.loop ?? 0) + 1} 遍{loops > 0 ? ` / ${loops}` : ''}
              </Pill>
            )}
            <div className="flex items-center gap-1" aria-label="小节拍点">
              {Array.from({ length: style.beatsPerBar }).map((_, bIdx) => {
                const isBeatNow = running && position?.beatInBar === bIdx;
                return (
                  <span
                    key={bIdx}
                    className={`h-2.5 w-2.5 rounded-full transition duration-hs-fast ${
                      isBeatNow
                        ? bIdx === 0
                          ? 'scale-125 bg-amber-400'
                          : 'scale-110 bg-sky-400'
                        : 'bg-hs-border'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {bars.length > 0 && (
          <div className="grid grid-cols-4 gap-1.5">
            {bars.map((bar, idx) => {
              const isCurrentBar = running && position?.barIndex === idx;
              return (
                <div
                  key={idx}
                  className={`flex items-center justify-between rounded-hs-control border px-2 py-1.5 text-hs-xs transition duration-hs-fast ${
                    isCurrentBar
                      ? 'border-sky-400 bg-hs-accent-soft text-hs-text shadow-sm'
                      : 'border-hs-border bg-hs-bg text-hs-sub'
                  }`}
                >
                  <span className="font-mono text-hs-2xs text-hs-muted">{idx + 1}</span>
                  <span className="truncate font-mono font-semibold">
                    {bar.chords.map(chordSymbol).join(' ')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Mixer row */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Slider
          label="总音量"
          ariaLabel="伴奏总音量"
          min={0}
          max={1.2}
          step={0.05}
          value={master}
          valueText={`${Math.round(master * 100)}%`}
          labelWidthClass="w-12"
          valueWidthClass="w-10"
          onChange={(v) => setMaster(clampGain(v))}
        />
        <Slider
          label="鼓组"
          ariaLabel="鼓组音量"
          min={0}
          max={1.2}
          step={0.05}
          value={volumes.drums}
          valueText={`${Math.round(volumes.drums * 100)}%`}
          labelWidthClass="w-12"
          valueWidthClass="w-10"
          onChange={(v) => setVolumes((prev) => ({ ...prev, drums: clampGain(v) }))}
        />
        <Slider
          label="贝斯"
          ariaLabel="贝斯音量"
          min={0}
          max={1.2}
          step={0.05}
          value={volumes.bass}
          valueText={`${Math.round(volumes.bass * 100)}%`}
          labelWidthClass="w-12"
          valueWidthClass="w-10"
          onChange={(v) => setVolumes((prev) => ({ ...prev, bass: clampGain(v) }))}
        />
        <Slider
          label="和弦"
          ariaLabel="和弦音量"
          min={0}
          max={1.2}
          step={0.05}
          value={volumes.comp}
          valueText={`${Math.round(volumes.comp * 100)}%`}
          labelWidthClass="w-12"
          valueWidthClass="w-10"
          onChange={(v) => setVolumes((prev) => ({ ...prev, comp: clampGain(v) }))}
        />
      </div>

      {/* 即兴教练控制条 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-hs-control border border-hs-border bg-hs-bg px-3 py-2 text-hs-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-hs-good-fg">
            <input
              type="checkbox"
              checked={coachEnabled}
              onChange={(e) => setCoachEnabled(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>孔位实时指引</span>
          </label>

          {!isChromatic ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-hs-control border border-hs-border bg-hs-card p-0.5">
                {(
                  [
                    { pos: 1, label: '一把位' },
                    { pos: 2, label: '二把位 Cross' },
                    { pos: 3, label: '三把位' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.pos}
                    type="button"
                    onClick={() => {
                      setDiatonicPosition(item.pos);
                      setScaleMode('blues');
                    }}
                    className={`rounded px-2 py-0.5 text-hs-2xs font-medium transition ${
                      diatonicPosition === item.pos
                        ? 'bg-emerald-500/20 text-hs-good-fg'
                        : 'text-hs-muted hover:text-hs-text'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <span className="text-hs-2xs text-hs-muted">
                推荐用{' '}
                <strong className="font-mono text-hs-accent">
                  {PITCH_CLASS_NAMES[recommendHarpKeyForPosition(keyPc, diatonicPosition)]} 调
                </strong>{' '}
                十孔琴
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="text-hs-2xs text-hs-muted">即兴音阶</span>
              <select
                aria-label="即兴音阶模式"
                className={selectClass}
                value={scaleMode}
                onChange={(e) => setScaleMode(e.target.value as ImprovScaleMode)}
              >
                <option value="auto_jazz">自动爵士级数 (Dorian/Mixolydian/Ionian)</option>
                <option value="dorian">Dorian 小调</option>
                <option value="mixolydian">Mixolydian 属七</option>
                <option value="ionian">Ionian 大调</option>
                <option value="blues">布鲁斯六声音阶</option>
              </select>
            </div>
          )}
        </div>

        {history.length > 0 && (
          <Button
            type="button"
            size="xs"
            variant="subtle"
            onClick={() => setShowHistory((v) => !v)}
            leftIcon={<History className="h-3 w-3" />}
          >
            即兴记录 ({history.length})
          </Button>
        )}
      </div>

      {/* 即兴评分卡 */}
      {lastReport && (
        <Card variant="inset" padding="sm" className="space-y-2 border-emerald-500/35">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-400" />
              <span className="text-hs-xs font-bold text-hs-text">本轮即兴评估</span>
              <Pill
                variant={
                  lastReport.grade === 'S'
                    ? 'success'
                    : lastReport.grade === 'A'
                      ? 'accent'
                      : lastReport.grade === 'B'
                        ? 'warning'
                        : 'danger'
                }
                size="xs"
                mono
              >
                {lastReport.grade} 级 · {lastReport.score} 分
              </Pill>
            </div>
            <span className="font-mono text-hs-2xs text-hs-muted">
              采集 {lastReport.totalNotes} 音 · 音域跨度 {lastReport.rangeSpanSemitones} 半音
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono text-hs-xs">
            <div className="rounded-hs-control border border-hs-border bg-hs-card px-2 py-1.5">
              <div className="text-hs-2xs text-hs-muted">和弦内音命中率</div>
              <div className="text-hs-md font-bold text-emerald-400">
                {lastReport.chordToneRate}%
              </div>
            </div>
            <div className="rounded-hs-control border border-hs-border bg-hs-card px-2 py-1.5">
              <div className="text-hs-2xs text-hs-muted">音阶贴合率</div>
              <div className="text-hs-md font-bold text-sky-400">
                {lastReport.scaleToneRate}%
              </div>
            </div>
            <div className="rounded-hs-control border border-hs-border bg-hs-card px-2 py-1.5">
              <div className="text-hs-2xs text-hs-muted">节奏贴合度</div>
              <div className="text-hs-md font-bold text-hs-warn-fg">
                {lastReport.rhythmFitRate}%
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-hs-2xs text-hs-muted">
            <span>
              音区分布：低 {lastReport.lowPct}% · 中 {lastReport.midPct}% · 高 {lastReport.highPct}%
            </span>
            <span className="text-hs-sub">{lastReport.summary}</span>
          </div>
        </Card>
      )}

      {showHistory && history.length > 0 && (
        <div className="space-y-1 rounded-hs-control border border-hs-border bg-hs-bg p-2 text-hs-2xs">
          {history.slice(0, 5).map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-hs-border pb-1 last:border-b-0 last:pb-0"
            >
              <span className="font-mono text-hs-text">
                {item.grade}级 ({item.score}分) · {PITCH_CLASS_NAMES[item.keyPc]}调 · {item.bpm} BPM
              </span>
              <span className="text-hs-muted">
                内音 {item.chordToneRate}% · 节奏 {item.rhythmFitRate}%
              </span>
            </div>
          ))}
        </div>
      )}
        </>
      )}
    </Card>
  );
};
