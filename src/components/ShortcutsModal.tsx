import React from 'react';
import { Keyboard } from 'lucide-react';
import type { I18nDict } from '../core/i18n';
import { Card, Modal } from './ui';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  t: I18nDict;
}

interface ShortcutItem {
  keys: string[];
  label: string;
  scope: string;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose, t }) => {
  const s = t.shortcutsModal;
  const shortcuts: ShortcutItem[] = [
    { keys: ['Space'], label: s.playPause, scope: s.scopeGlobal },
    { keys: ['M'], label: s.toggleMetro, scope: s.scopeGlobal },
    { keys: ['Shift', 'M'], label: s.muteMetro, scope: s.scopeMetronome },
    { keys: ['['], label: s.bpmDown, scope: s.scopeMetronome },
    { keys: [']'], label: s.bpmUp, scope: s.scopeMetronome },
    { keys: ['F'], label: s.focusStage, scope: s.scopeGlobal },
    { keys: ['G'], label: s.toggleBeatSnap, scope: s.scopeGlobal },
    { keys: ['R'], label: s.toggleRecord, scope: s.scopeRecording },
    { keys: ['Ctrl', 'Shift', 'P'], label: s.openProjectHub, scope: s.scopeProject },
    { keys: ['Ctrl', 'Z / Y'], label: s.undoRedo, scope: s.scopeProject },
    { keys: ['?'], label: s.toggleHelp, scope: s.scopeGlobal },
    { keys: ['Esc'], label: s.closeModal, scope: s.scopeModal },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      icon={<Keyboard className="h-4 w-4 text-sky-400" />}
      title={s.title}
    >
      <div className="space-y-2">
        {shortcuts.map((item) => (
          <Card
            key={item.label}
            variant="inset"
            padding="none"
            className="flex items-center justify-between gap-3 px-3 py-2 text-hs-sm"
          >
            <div className="min-w-0">
              <div className="text-hs-text">{item.label}</div>
              <div className="text-hs-2xs text-hs-muted">{item.scope}</div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {item.keys.map((k) => (
                <kbd
                  key={k}
                  className="rounded-hs-control border border-hs-border bg-hs-card px-2 py-0.5 font-mono text-hs-xs font-semibold text-hs-accent"
                >
                  {k}
                </kbd>
              ))}
            </div>
          </Card>
        ))}
      </div>

      <p className="mt-3 text-hs-xs leading-relaxed text-hs-muted">{s.tip}</p>
    </Modal>
  );
};
