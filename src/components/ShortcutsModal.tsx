import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShortcutItem {
  keys: string[];
  label: string;
  scope: string;
}

const SHORTCUTS: ShortcutItem[] = [
  { keys: ['Space'], label: '播放 / 暂停伴奏（或在练琴面板触发）', scope: '全局' },
  { keys: ['M'], label: '开启 / 关闭节拍器', scope: '全局' },
  { keys: ['Shift', 'M'], label: '静音 / 恢复节拍器音量（保持视觉拍点运行）', scope: '节拍器' },
  { keys: ['['], label: '节拍器速度 -5 BPM', scope: '节拍器' },
  { keys: [']'], label: '节拍器速度 +5 BPM', scope: '节拍器' },
  { keys: ['F'], label: '切换「专注舞台模式」（隐藏右侧栏 + 压缩伴奏条）', scope: '全局' },
  { keys: ['R'], label: '开始 / 停止录音', scope: '录音' },
  { keys: ['?'], label: '打开 / 关闭本快捷键速查面板', scope: '全局' },
  { keys: ['Esc'], label: '关闭当前弹窗或浮层', scope: '弹窗' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="hs-fade-in w-full max-w-lg rounded-2xl border border-[#283042] bg-[#141821] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-bold text-slate-100">键盘快捷键速查</h2>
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
          {SHORTCUTS.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#283042] bg-[#0c0e14] px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <div className="text-slate-200">{item.label}</div>
                <div className="text-[10px] text-slate-400">{item.scope}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="rounded-md border border-[#283042] bg-[#1b202c] px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-300"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="mt-3 text-[11px] text-slate-400">
          提示：在输入框、下拉框或自定义简谱编辑器中打字时，单字母快捷键会自动暂停，避免误触。更多脚踏控制可在「全局设置 → MIDI / 蓝牙脚踏开关映射」中配置。
        </p>
      </div>
    </div>
  );
};
