import React from 'react';
import { Footprints, RotateCcw, Trash2 } from 'lucide-react';
import {
  DEFAULT_PEDAL_BINDINGS,
  PEDAL_ACTION_META,
  PedalActionId,
  PedalBindings,
  formatPedalTrigger,
} from '../core/pedalController';
import { Button, Card, Modal, Pill } from './ui';

interface PedalConfigModalProps {
  open: boolean;
  onClose: () => void;
  bindings: PedalBindings;
  learningAction: PedalActionId | null;
  onStartLearn: (action: PedalActionId | null) => void;
  onChangeBindings: (next: PedalBindings) => void;
  midiSupported: boolean;
  midiDevices: string[];
}

export const PedalConfigModal: React.FC<PedalConfigModalProps> = ({
  open,
  onClose,
  bindings,
  learningAction,
  onStartLearn,
  onChangeBindings,
  midiSupported,
  midiDevices,
}) => {
  const handleClose = () => {
    onStartLearn(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="md"
      icon={<Footprints className="h-5 w-5 text-sky-400" />}
      title="MIDI / 蓝牙脚踏开关设置"
    >
      <Card variant="inset" padding="sm" className="mb-4 text-hs-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-hs-sub">Web MIDI 状态</span>
          <span className={midiSupported ? 'text-emerald-400' : 'text-amber-400'}>
            {midiSupported
              ? midiDevices.length > 0
                ? `已连接 ${midiDevices.length} 个 MIDI 设备`
                : '已就绪（未检测到 MIDI 踏板，可用蓝牙/键盘踏板）'
              : '当前环境不支持 Web MIDI（仍可使用蓝牙翻谱踏板/快捷键）'}
          </span>
        </div>
        {midiDevices.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {midiDevices.map((d, i) => (
              <Pill key={i} variant="success" size="xs">
                {d}
              </Pill>
            ))}
          </div>
        )}
      </Card>

      <div className="flex flex-col gap-2.5">
        {PEDAL_ACTION_META.map((item) => {
          const isLearning = learningAction === item.id;
          const current = bindings[item.id];
          return (
            <Card
              key={item.id}
              variant="card"
              padding="none"
              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
            >
              <div className="flex flex-col">
                <span className="text-hs-sm font-semibold text-hs-text">{item.label}</span>
                <span className="text-hs-xs text-hs-muted">{item.desc}</span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={isLearning ? 'primary' : 'accent-soft'}
                  onClick={() => onStartLearn(isLearning ? null : item.id)}
                  className={`font-mono text-hs-xs ${
                    isLearning ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 animate-pulse' : ''
                  }`}
                >
                  {isLearning ? '请踩踏板或按键...' : formatPedalTrigger(current)}
                </Button>
                {current && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    title="清除绑定"
                    onClick={() => onChangeBindings({ ...bindings, [item.id]: null })}
                    className="hover:bg-hs-danger-soft hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-hs-xs text-hs-muted">
        <span>支持蓝牙翻谱踏板（PageUp/PageDown/空格等）与标准 MIDI CC/Note 踏板</span>
        <Button
          type="button"
          size="sm"
          variant="subtle"
          onClick={() => onChangeBindings({ ...DEFAULT_PEDAL_BINDINGS })}
          leftIcon={<RotateCcw className="h-3 w-3" />}
        >
          恢复默认
        </Button>
      </div>
    </Modal>
  );
};
