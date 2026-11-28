'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';

const allColumns = { term: true, reading: true, meaning: true };
type StudyColumn = keyof typeof allColumns;
export type StudyColumns = Record<StudyColumn, boolean>;

export function useStudyColumns(enabled: boolean) {
  const [display, setDisplay] = useState({ selected: allColumns, revealed: false });
  const allSelected = Object.values(display.selected).every(Boolean);

  useEffect(() => {
    if (!enabled || allSelected) return;

    let ctrlOnly = false;
    const cancel = () => { ctrlOnly = false; };
    const blocked = (event: KeyboardEvent) => event.altKey || event.metaKey || event.shiftKey ||
      event.isComposing || document.querySelector('dialog[open]');

    const onKeyDown = (event: KeyboardEvent) => {
      // A shortcut or a second Ctrl key cancels the standalone press.
      if (event.key !== 'Control' || blocked(event)) {
        cancel();
      } else if (!event.repeat) {
        ctrlOnly = !ctrlOnly;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== 'Control') return;
      const shouldToggle = ctrlOnly && !event.ctrlKey && !blocked(event);
      cancel();
      if (shouldToggle) setDisplay(previous => ({ ...previous, revealed: !previous.revealed }));
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('pointerdown', cancel, true);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('pointerdown', cancel, true);
      window.removeEventListener('blur', cancel);
    };
  }, [enabled, allSelected]);

  return {
    columns: display.revealed ? allColumns : display.selected,
    selected: display.selected,
    toggleColumn: (column: StudyColumn) => setDisplay(previous => ({
      selected: { ...previous.selected, [column]: !previous.selected[column] },
      revealed: false,
    })),
  };
}

export function StudyColumnControl({ selected, onToggle, termLabel }: {
  selected: StudyColumns;
  onToggle: (column: StudyColumn) => void;
  termLabel: string;
}) {
  const labels = { term: termLabel, reading: 'Cách đọc', meaning: 'Nghĩa tiếng Việt' };

  return (
    <div role="group" aria-label="Cột hiển thị" className="flex flex-wrap gap-2">
      {(Object.keys(labels) as StudyColumn[]).map(column => (
        <button
          key={column}
          type="button"
          aria-pressed={selected[column]}
          onClick={() => onToggle(column)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#e4dac9] bg-[#fffdf9] px-2.5 text-xs font-medium text-[#655941] hover:border-[#a76555] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#913829] aria-pressed:border-[#cba298] aria-pressed:bg-[#f3e5de] aria-pressed:text-[#84382c]"
        >
          <Check size={14} aria-hidden="true" className={selected[column] ? '' : 'invisible'} />
          {labels[column]}
        </button>
      ))}
    </div>
  );
}
