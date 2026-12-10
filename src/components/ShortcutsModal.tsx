import React from 'react';
import { Keyboard, X } from 'lucide-react';
import type { I18nDict } from '../core/i18n';
import type { UiMode } from './HeaderBar';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  t: I18nDict;
  uiMode?: UiMode;
}

interface ShortcutItem {
  keys: string[];
  label: string;
  scope: string;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose, t, uiMode }) => {
  if (!open) return null;
  const isElder = uiMode === 'elder';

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="hs-fade-in max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#283042] bg-[#141821] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-sky-400" />
            <h2 className={`font-bold text-slate-100 ${isElder ? 'text-base' : 'text-sm'}`}>{s.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.08] hover:text-slate-100 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          {shortcuts.map((item) => (
            <div
              key={item.label}
              className={`flex items-center justify-between gap-3 rounded-xl border border-[#283042] bg-[#0c0e14] px-3 ${
                isElder ? 'py-2.5 text-sm' : 'py-2 text-xs'
              }`}
            >
              <div className="min-w-0">
                <div className="text-slate-200">{item.label}</div>
                <div className={isElder ? 'text-xs text-slate-400' : 'text-[10px] text-slate-400'}>{item.scope}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className={`rounded-md border border-[#283042] bg-[#1b202c] font-mono font-semibold text-sky-300 ${
                      isElder ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]'
                    }`}
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className={`mt-3 text-slate-400 ${isElder ? 'text-xs leading-relaxed' : 'text-[11px]'}`}>
          {s.tip}
        </p>
      </div>
    </div>
  );
};
