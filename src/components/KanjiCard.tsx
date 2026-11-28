'use client';

import React from 'react';
import { ChevronRight, Star, Volume2 } from 'lucide-react';
import type { StudyColumns } from '@/components/StudyColumnControl';
import { KanjiEntry } from '@/types/kanji';
import { speakJapanese } from '@/lib/speech';

interface KanjiCardProps {
  kanji: KanjiEntry;
  isBookmarked: boolean;
  lessonStyle?: boolean;
  lessonNumbers?: number[];
  columns?: StudyColumns;
  onToggleBookmark: (id: string, e: React.MouseEvent) => void;
  onClick: () => void;
  viewMode: 'grid' | 'compact';
}

export const KanjiCard: React.FC<KanjiCardProps> = ({
  kanji,
  isBookmarked,
  onToggleBookmark,
  onClick,
  viewMode,
  lessonStyle,
  lessonNumbers,
  columns,
}) => {
  const handleAudio = (e: React.MouseEvent) => {
    e.stopPropagation();
    speakJapanese(kanji.kanji);
  };

  const sourceLabel =
    kanji.book === 1
      ? `Q1 · B${kanji.lesson}`
      : kanji.book === 2
      ? `Q2 · B${kanji.lesson}`
      : kanji.book === 4 ? `Phiếu · B${kanji.lesson}` : `Tự thêm · B${kanji.lesson}`;

  const meaning = kanji.meaning_vi?.trim() || 'Chưa có nghĩa tiếng Việt';
  const readings = [
      ...(kanji.onyomi || []),
      ...(kanji.kunyomi || []),
    ]
      .slice(0, 3)
      .join(' · ');

  const lessonLabel = lessonNumbers?.map(number => `Bài ${number}`).join(' · ');
  const termVisibility = columns?.term === false ? 'invisible' : '';
  const readingVisibility = columns?.reading === false ? 'invisible' : '';
  const meaningVisibility = columns?.meaning === false ? 'invisible' : '';
  const audioVisibility = columns && !columns.term && !columns.reading ? 'invisible' : '';
  const cardLabel = columns && !columns.term && !columns.reading && !columns.meaning ? 'Xem chi tiết Kanji' : undefined;
  const bookmarkName = columns?.term !== false ? kanji.kanji : columns.meaning ? kanji.han_viet || meaning : 'thẻ này';
  const bookmarkLabel = (isBookmarked ? 'Bỏ lưu ' : 'Lưu ') + bookmarkName;

  if (viewMode === 'compact') {
    const glyph = <span className={`study-row-kanji ${termVisibility}`} lang="ja">{kanji.kanji}</span>;
    const definition = (
      <span className={`study-row-definition ${columns ? 'text-right' : ''} ${meaningVisibility}`}>
        <strong>{kanji.han_viet}</strong>
        <span>{meaning}</span>
        {!columns && readings && <small lang="ja">{readings}</small>}
        {lessonLabel && <small>{lessonLabel}</small>}
      </span>
    );
    return (
      <article className="study-row">
        <button type="button" onClick={onClick} className="study-row-main" aria-label={cardLabel}>
          {columns ? (
            <span className="study-lesson-row-content study-lesson-row-content--kanji">
              {glyph}
              <span lang="ja" className={`text-xs leading-snug text-[#655941] sm:text-sm ${readingVisibility}`}>{readings}</span>
              {definition}
            </span>
          ) : <>{glyph}{definition}</>}
          <span className="study-row-level">{kanji.jlpt}</span>
          <ChevronRight size={16} className="study-row-chevron" aria-hidden="true"/>
        </button>
        <div className="study-row-actions">
          <button type="button" onClick={handleAudio} aria-label={`Nghe phát âm ${kanji.kanji}`} title="Nghe phát âm" className={audioVisibility}>
            <Volume2 size={17}/>
          </button>
          <button type="button" onClick={e => onToggleBookmark(kanji.id, e)} aria-pressed={isBookmarked}
            aria-label={bookmarkLabel} title={isBookmarked ? 'Bỏ lưu' : 'Lưu chữ này'}>
            <Star size={17} fill={isBookmarked ? 'currentColor' : 'none'}/>
          </button>
        </div>
      </article>
    );
  }

  if (lessonStyle) {
    const glyph = <span lang="ja" className={`study-glyph-character ${termVisibility}`}>{kanji.kanji}</span>;
    const definition = <>
      <strong>{kanji.han_viet}</strong>
      <small>{meaning}</small>
      {lessonLabel && <em className="study-glyph-lesson">{lessonLabel}</em>}
    </>;
    return <article className="study-glyph">
      <button type="button" className={columns ? 'study-glyph-main study-kanji-card' : 'study-glyph-main'} onClick={onClick} aria-label={cardLabel}>
        {columns ? (
          <span className="study-card-columns">
            {glyph}
            <span lang="ja" className={`text-sm leading-snug text-[#655941] ${readingVisibility}`}>{readings}</span>
            <span className={`col-span-2 grid gap-0.5 text-right ${meaningVisibility}`}>{definition}</span>
          </span>
        ) : <>{glyph}{definition}</>}
      </button>
      <button type="button" className="study-star" aria-label={bookmarkLabel}
        aria-pressed={isBookmarked} onClick={e=>onToggleBookmark(kanji.id,e)}>
        <Star size={15} fill={isBookmarked ? 'currentColor' : 'none'}/>
      </button>
    </article>;
  }

  // Minimalist Grid Mode: Only Kanji prominently, no image
  return (
    <div
      onClick={onClick}
      className="group relative flex flex-col justify-between bg-white border border-slate-200/80 hover:border-red-300 hover:shadow-md hover:shadow-slate-900/5 rounded-2xl p-3 cursor-pointer transition-all duration-200"
    >
      {/* Subtle Top Meta */}
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span className="font-medium text-slate-400">
          {sourceLabel}
        </span>

        <button
          type="button"
          onClick={(e) => onToggleBookmark(kanji.id, e)}
          className={`p-1 -mr-1 -mt-1 rounded-lg transition-all ${
            isBookmarked
              ? 'text-amber-500 opacity-100'
              : 'text-slate-300 opacity-60 sm:opacity-0 group-hover:opacity-100 hover:text-amber-500 hover:bg-amber-50/60'
          }`}
          title={isBookmarked ? 'Bỏ lưu' : 'Lưu từ này'}
        >
          <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-400' : ''}`} />
        </button>
      </div>

      {/* Prominent Minimalist Kanji Center */}
      <div className="py-4 my-auto flex items-center justify-center">
        <span className="text-5xl sm:text-6xl font-bold font-serif text-slate-900 group-hover:text-red-700 group-hover:scale-105 transition-all duration-200 select-none leading-none">
          {kanji.kanji}
        </span>
      </div>

      {/* Minimal Footer: Han Viet & Meaning */}
      <div className="text-center pt-1 border-t border-slate-100">
        <h3 className="text-xs font-bold text-red-700 tracking-wider uppercase truncate">
          {kanji.han_viet || '---'}
        </h3>
        <p className="text-[11px] text-slate-500 truncate mt-0.5">
          {meaning}
        </p>
      </div>
    </div>
  );
};
