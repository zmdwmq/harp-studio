import React from 'react';
import { TabNoteEvent } from '../../core/tabParser';

export const JianpuGlyph: React.FC<{ note: TabNoteEvent; mode: 'fixed' | 'movable' }> = ({
  note,
  mode,
}) => {
  const parts = mode === 'fixed' ? note.fixedDo : note;
  const acc = parts.accidental === 'b' ? '♭' : parts.accidental;
  const absDots = Math.min(2, Math.abs(parts.octaveDiff));
  const underLines = note.durationBeats <= 0.25 ? 2 : note.durationBeats <= 0.5 ? 1 : 0;
  const isDotted =
    Math.abs(note.durationBeats - 0.75) < 0.01 ||
    Math.abs(note.durationBeats - 1.5) < 0.01 ||
    Math.abs(note.durationBeats - 3) < 0.01;
  const extDashes = note.durationBeats >= 2 ? Math.min(3, Math.floor(note.durationBeats) - 1) : 0;

  const renderDots = (count: number) => (
    <span className="flex flex-col items-center justify-center gap-[1.5px]">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="block h-[2.5px] w-[2.5px] rounded-full bg-current" />
      ))}
    </span>
  );

  return (
    <span className="inline-flex items-center font-sans text-sm font-bold leading-none">
      {acc && <span className="mr-[0.5px] text-[0.72em] font-semibold leading-none">{acc}</span>}
      <span className="inline-flex flex-col items-center leading-none">
        <span className="flex h-[7px] items-end justify-center pb-[1px]">
          {parts.octaveDiff > 0 ? renderDots(absDots) : null}
        </span>
        <span className="leading-none">{parts.degree}</span>
        {underLines > 0 && (
          <span className="mt-[1.5px] flex w-full flex-col gap-[1.5px]">
            <span className="block h-[1px] w-full bg-current" />
            {underLines === 2 && <span className="block h-[1px] w-full bg-current" />}
          </span>
        )}
        <span className="flex h-[7px] items-start justify-center pt-[1px]">
          {parts.octaveDiff < 0 ? renderDots(absDots) : null}
        </span>
      </span>
      {isDotted && <span className="ml-[2px] text-[0.9em] leading-none">·</span>}
      {extDashes > 0 && (
        <span className="ml-1 text-[0.78em] font-medium tracking-tight opacity-80">
          {'-'.repeat(extDashes)}
        </span>
      )}
    </span>
  );
};
