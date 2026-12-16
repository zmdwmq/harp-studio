import React from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Headphones,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import type { LoopbackLatencyResult } from '../audio/audioEngineLatencyProbe';
import {
  TAP_CALIBRATION_BEATS,
  type TapBeatOffset,
  type TapLatencyResult,
} from '../audio/tapLatencyCalibration';
import type { I18nDict } from '../core/i18n';
import { Button, Card, Modal } from './ui';

export type CalibrationTab = 'loopback' | 'tap';

export interface LatencyCalibrationModalProps {
  open: boolean;
  onClose: () => void;
  t: I18nDict;
  audioBackend: 'webaudio' | 'wasapi';
  latencyCompensationMs: number;
  onChangeLatencyCompensationMs: React.Dispatch<React.SetStateAction<number>>;
  measuredLatencyMs: number | null;
  isCalibrating: boolean;
  isRecording: boolean;
  onRunLoopbackCalibration: () => Promise<LoopbackLatencyResult>;
  onRunTapCalibration: (
    onBeat?: (beatIndex: number, totalBeats: number) => void,
    isCancelled?: () => boolean,
  ) => Promise<TapLatencyResult>;
}

export const LatencyCalibrationModal: React.FC<LatencyCalibrationModalProps> = ({
  open,
  onClose,
  t,
  audioBackend,
  latencyCompensationMs,
  onChangeLatencyCompensationMs,
  measuredLatencyMs,
  isCalibrating,
  isRecording,
  onRunLoopbackCalibration,
  onRunTapCalibration,
}) => {
  const [activeTab, setActiveTab] = React.useState<CalibrationTab>('loopback');
  const [loopbackFeedback, setLoopbackFeedback] = React.useState<{
    status: 'idle' | 'success' | 'error';
    latencyMs?: number;
  }>({ status: 'idle' });
  const [tapFeedback, setTapFeedback] = React.useState<{
    status: 'idle' | 'running' | 'success' | 'error';
    latencyMs?: number;
    beatOffsets?: TapBeatOffset[];
  }>({ status: 'idle' });
  const [activeBeat, setActiveBeat] = React.useState<number | null>(null);
  const cancelledRef = React.useRef(false);

  React.useEffect(() => {
    if (!open) {
      cancelledRef.current = true;
      setActiveBeat(null);
      return;
    }
    cancelledRef.current = false;
  }, [open]);

  const handleClose = () => {
    cancelledRef.current = true;
    onClose();
  };

  const handleStartLoopback = async () => {
    if (isCalibrating || isRecording) return;
    setLoopbackFeedback({ status: 'idle' });
    const res = await onRunLoopbackCalibration();
    if (res.ok && typeof res.latencyMs === 'number') {
      setLoopbackFeedback({ status: 'success', latencyMs: res.latencyMs });
    } else {
      setLoopbackFeedback({ status: 'error' });
    }
  };

  const handleStartTap = async () => {
    if (isCalibrating || isRecording) return;
    cancelledRef.current = false;
    setActiveBeat(null);
    setTapFeedback({ status: 'running' });
    const res = await onRunTapCalibration(
      (beatIdx) => setActiveBeat(beatIdx),
      () => cancelledRef.current,
    );
    setActiveBeat(null);
    if (res.reason === 'cancelled') {
      setTapFeedback({ status: 'idle' });
      return;
    }
    if (res.ok && typeof res.latencyMs === 'number') {
      setTapFeedback({
        status: 'success',
        latencyMs: res.latencyMs,
        beatOffsets: res.beatOffsets,
      });
    } else {
      setTapFeedback({
        status: 'error',
        beatOffsets: res.beatOffsets,
      });
    }
  };

  const backendLabel = audioBackend === 'wasapi' ? 'WASAPI' : 'WebAudio';

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      closeOnBackdrop={!isCalibrating}
      icon={<Activity className="h-5 w-5 text-sky-400" />}
      title={t.latencyModalTitle}
      subtitle={t.latencyModalSubtitle}
    >
      <div className="space-y-4">
        {/* 顶部状态摘要栏 */}
        <Card variant="inset" padding="sm" className="grid grid-cols-3 gap-2 text-hs-xs">
          <div className="flex flex-col gap-0.5">
            <span className="text-hs-muted">{t.latencyBackendLabel}</span>
            <span className="font-mono text-hs-sm font-semibold text-hs-text">
              {backendLabel}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-hs-muted">{t.latencyCurrentCompLabel}</span>
            <span className="font-mono text-hs-sm font-semibold text-hs-accent">
              {latencyCompensationMs} ms
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-hs-muted">{t.latencyLastMeasuredLabel}</span>
            <span className="font-mono text-hs-sm font-semibold text-hs-text">
              {typeof measuredLatencyMs === 'number' ? `${measuredLatencyMs} ms` : '—'}
            </span>
          </div>
        </Card>

        {/* 双路径 Tab 切换 */}
        <div className="grid grid-cols-2 gap-1.5 rounded-hs-card border border-hs-border bg-hs-surface-1 p-1">
          <button
            type="button"
            disabled={isCalibrating}
            onClick={() => setActiveTab('loopback')}
            className={`flex items-center justify-center gap-1.5 rounded-hs-control px-3 py-2 text-hs-sm font-semibold transition duration-hs-fast disabled:opacity-50 ${
              activeTab === 'loopback'
                ? 'bg-sky-500/20 text-hs-accent shadow-sm'
                : 'text-hs-muted hover:text-hs-text'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            <span>{t.latencyTabLoopback}</span>
          </button>
          <button
            type="button"
            disabled={isCalibrating}
            onClick={() => setActiveTab('tap')}
            className={`flex items-center justify-center gap-1.5 rounded-hs-control px-3 py-2 text-hs-sm font-semibold transition duration-hs-fast disabled:opacity-50 ${
              activeTab === 'tap'
                ? 'bg-sky-500/20 text-hs-accent shadow-sm'
                : 'text-hs-muted hover:text-hs-text'
            }`}
          >
            <Headphones className="h-4 w-4" />
            <span>{t.latencyTabTap}</span>
          </button>
        </div>

        {/* 路径 A：外放自动回环 */}
        {activeTab === 'loopback' && (
          <Card variant="panel" padding="md" className="space-y-3">
            <div className="text-hs-sm font-semibold text-hs-text">
              {t.latencyLoopbackStepsTitle}
            </div>
            <ol className="list-decimal space-y-1.5 pl-5 text-hs-sm text-hs-sub">
              <li>{t.latencyLoopbackStep1}</li>
              <li>{t.latencyLoopbackStep2}</li>
              <li>{t.latencyLoopbackStep3}</li>
            </ol>

            <div className="flex items-center gap-2 pt-1">
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => void handleStartLoopback()}
                disabled={isCalibrating || isRecording}
              >
                {isCalibrating ? t.calibratingBtn : t.latencyLoopbackStart}
              </Button>
            </div>

            {loopbackFeedback.status === 'success' && (
              <div className="flex items-center gap-2 rounded-hs-control border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-hs-sm text-hs-good-fg">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {t.latencySuccessApplied}:{' '}
                  <strong className="font-mono">{loopbackFeedback.latencyMs} ms</strong>
                </span>
              </div>
            )}

            {loopbackFeedback.status === 'error' && (
              <div className="space-y-2 rounded-hs-control border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-hs-sm text-amber-200">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{t.latencyLoopbackFailHint}</span>
                </div>
                <div>
                  <Button
                    type="button"
                    size="xs"
                    variant="accent-soft"
                    onClick={() => setActiveTab('tap')}
                  >
                    {t.latencySwitchToTap}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}

        {/* 路径 B：戴耳机对拍校准 */}
        {activeTab === 'tap' && (
          <Card variant="panel" padding="md" className="space-y-3">
            <div className="text-hs-sm font-semibold text-hs-text">
              {t.latencyTapStepsTitle}
            </div>
            <ol className="list-decimal space-y-1.5 pl-5 text-hs-sm text-hs-sub">
              <li>{t.latencyTapStep1}</li>
              <li>{t.latencyTapStep2}</li>
              <li>{t.latencyTapStep3}</li>
            </ol>

            {/* 8 拍进度 LED 与单拍偏移反馈 */}
            <div className="grid grid-cols-8 gap-1.5 pt-1">
              {Array.from({ length: TAP_CALIBRATION_BEATS }, (_, idx) => {
                const isLit = activeBeat === idx;
                const beatResult = tapFeedback.beatOffsets?.find((b) => b.beatIndex === idx);
                const hasOffset = beatResult && beatResult.offsetMs !== null;
                return (
                  <div
                    key={idx}
                    className={`flex flex-col items-center justify-center rounded-hs-control border px-1 py-1.5 font-mono text-hs-2xs transition ${
                      isLit
                        ? 'border-sky-400 bg-sky-500/30 text-sky-200'
                        : hasOffset
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-hs-good-fg'
                          : 'border-hs-border bg-hs-surface-2 text-hs-muted'
                    }`}
                  >
                    <span className="font-semibold">#{idx + 1}</span>
                    <span className="text-[10px]">
                      {hasOffset
                        ? `${beatResult.offsetMs! >= 0 ? '+' : ''}${beatResult.offsetMs}`
                        : '—'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => void handleStartTap()}
                disabled={isCalibrating || isRecording}
              >
                {tapFeedback.status === 'running' || isCalibrating
                  ? t.latencyTapRunning
                  : t.latencyTapStart}
              </Button>
            </div>

            {tapFeedback.status === 'success' && (
              <div className="flex items-center gap-2 rounded-hs-control border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-hs-sm text-hs-good-fg">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {t.latencySuccessApplied}:{' '}
                  <strong className="font-mono">{tapFeedback.latencyMs} ms</strong>
                </span>
              </div>
            )}

            {tapFeedback.status === 'error' && (
              <div className="flex items-start gap-2 rounded-hs-control border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-hs-sm text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>{t.latencyTapFailHint}</span>
              </div>
            )}
          </Card>
        )}

        {/* 底部通用区：手动微调与滑块 */}
        <Card variant="inset" padding="sm" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-hs-xs">
            <span className="font-medium text-hs-muted">{t.latencyManualAdjustLabel}</span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="subtle"
                onClick={() => onChangeLatencyCompensationMs((v) => Math.max(-500, v - 5))}
              >
                -5ms
              </Button>
              <span className="min-w-[56px] text-center font-mono text-hs-sm font-semibold text-hs-accent">
                {latencyCompensationMs}ms
              </span>
              <Button
                type="button"
                size="xs"
                variant="subtle"
                onClick={() => onChangeLatencyCompensationMs((v) => Math.min(500, v + 5))}
              >
                +5ms
              </Button>
              <Button
                type="button"
                size="xs"
                variant="subtle"
                onClick={() => onChangeLatencyCompensationMs(0)}
                title={t.latencyResetZero}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.latencyResetZero}</span>
              </Button>
            </div>
          </div>
          <input
            type="range"
            min={-500}
            max={500}
            step={1}
            value={latencyCompensationMs}
            onChange={(e) =>
              onChangeLatencyCompensationMs(
                Math.max(-500, Math.min(500, Math.round(Number(e.target.value) || 0))),
              )
            }
            className="w-full accent-sky-400"
            aria-label={t.latencyManualAdjustLabel}
          />
        </Card>
      </div>
    </Modal>
  );
};
