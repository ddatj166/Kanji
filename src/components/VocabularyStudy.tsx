'use client';

import { BookOpen, SearchX, Volume2 } from 'lucide-react';
import { minnaPronunciation, type VocabularyLesson, type VocabularyWord } from '@/lib/minnaVocabulary';
import { speakJapanese } from '@/lib/speech';

import { StudyColumnControl, useStudyColumns, type StudyColumns } from '@/components/StudyColumnControl';

function PronunciationButton({ word, reading }: Pick<VocabularyWord, 'word' | 'reading'>) {
  return (
    <button
      type="button"
      onClick={() => speakJapanese(minnaPronunciation(reading))}
      aria-label={`Nghe phát âm ${word}`}
      title="Nghe phát âm"
      className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#655941] hover:bg-[#f0dfce]"
    >
      <Volume2 size={17} aria-hidden="true" />
    </button>
  );
}

function WordColumns({ word, columns, compact }: {
  word: VocabularyWord;
  columns: StudyColumns;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'study-lesson-row-content' : 'study-card-columns'}>
      <span lang="ja" className={`font-serif leading-snug text-[#302d27] ${compact ? 'text-lg' : 'text-base'} ${columns.term ? '' : 'invisible'}`}>{word.word}</span>
      <span lang="ja" className={`text-sm font-semibold leading-snug text-[#893c30] ${compact ? 'sm:text-base' : ''} ${columns.reading ? '' : 'invisible'}`}>{word.reading}</span>
      <span className={`text-right text-sm leading-snug text-[#302d27] ${compact ? 'sm:text-base' : 'col-span-2'} ${columns.meaning ? '' : 'invisible'}`}>{word.meaning}</span>
    </div>
  );
}

export function VocabularyStudy({ lessons, viewMode, isSearching }: {
  lessons: VocabularyLesson[];
  viewMode: 'grid' | 'compact';
  isSearching: boolean;
}) {
  const { columns, selected, toggleColumn } = useStudyColumns(lessons.length > 0);
  const audioVisibility = columns.term || columns.reading ? '' : 'invisible';

  if (lessons.length === 0) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-16 text-center text-sm text-slate-600">
        <SearchX className="h-7 w-7 text-slate-400" aria-hidden="true" />
        <p>Không tìm thấy từ vựng phù hợp</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pt-5">
      <StudyColumnControl selected={selected} onToggle={toggleColumn} termLabel="Từ tiếng Nhật" />
      {lessons.map(lesson => (
        <section key={lesson.number} aria-labelledby={`minna-bai-${lesson.number}`}>
          <div className="study-nav">
            <h3 id={`minna-bai-${lesson.number}`} className="study-nav-heading">
              <BookOpen size={16} aria-hidden="true" />
              {isSearching ? `Bài ${lesson.number} · ${lesson.title}` : 'Từ vựng'}
              <small>{lesson.words.length}</small>
            </h3>
          </div>
          {viewMode === 'grid' ? (
            <ul className="study-grid">
              {lesson.words.map(word => (
                <li key={word.number} className="study-glyph">
                  <div className="study-vocabulary-card">
                    <WordColumns word={word} columns={columns} />
                  </div>
                  <div className={`absolute right-1 top-1 ${audioVisibility}`}>
                    <PronunciationButton {...word} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="study-list">
              {lesson.words.map(word => (
                <li key={word.number} className="study-row">
                  <div className="study-row-main">
                    <WordColumns word={word} columns={columns} compact />
                  </div>
                  <div className={`flex shrink-0 ${audioVisibility}`}>
                    <PronunciationButton {...word} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
