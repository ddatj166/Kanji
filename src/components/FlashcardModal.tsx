'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, RotateCw, Shuffle, Sparkles, Volume2, X } from 'lucide-react';
import type { KanjiEntry } from '@/types/kanji';
import { minnaPronunciation, type VocabularyCard } from '@/lib/minnaVocabulary';
import { speakJapanese } from '@/lib/speech';

type StudyCard = KanjiEntry | VocabularyCard;

interface FlashcardModalProps {
  isOpen: boolean;
  onClose: () => void;
  cardList: StudyCard[];
}

function newReview() {
  return { index: 0, flipped: false, answers: new Map<StudyCard, boolean>() };
}

const iconButton = 'inline-grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#655941] transition-colors hover:bg-[#eee3d2] hover:text-[#913829]';

export const FlashcardModal: React.FC<FlashcardModalProps> = ({ isOpen, onClose, cardList }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [cards, setCards] = useState<StudyCard[]>([]);
  const [review, setReview] = useState(newReview);

  useEffect(() => {
    if (isOpen && cardList.length > 0) {
      setCards(cardList);
      setReview(newReview());
    }
  }, [isOpen, cardList]);

  const hasCards = cards.length > 0;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !hasCards || !dialog) return;
    if (!dialog.open) dialog.showModal();

    const handleLightDismissFallback = (event: MouseEvent) => {
      if ('closedBy' in HTMLDialogElement.prototype || event.target !== dialog) return;
      const { top, bottom, left, right } = dialog.getBoundingClientRect();
      if (event.clientY < top || event.clientY > bottom || event.clientX < left || event.clientX > right) {
        dialog.close();
      }
    };

    dialog.addEventListener('click', handleLightDismissFallback);
    return () => dialog.removeEventListener('click', handleLightDismissFallback);
  }, [isOpen, hasCards]);

  const current = cards[review.index];
  const kanji = current && 'kanji' in current ? current : undefined;
  const vocabulary = current && 'word' in current ? current : undefined;
  const prompt = vocabulary?.word ?? kanji?.kanji;
  const reading = vocabulary ? minnaPronunciation(vocabulary.reading) : kanji?.kanji;
  const image = kanji?.mnemonic.image_url;
  const story = kanji?.mnemonic.story;

  const flip = () => setReview(previous => ({ ...previous, flipped: !previous.flipped }));
  const move = (direction: -1 | 1) => {
    setReview(previous => {
      const index = Math.min(cards.length, Math.max(0, previous.index + direction));
      return index === previous.index ? previous : { ...previous, index, flipped: false };
    });
  };
  const rate = (remembered: boolean) => {
    setReview(previous => {
      const card = cards[previous.index];
      if (!card) return previous;
      const answers = new Map(previous.answers);
      answers.set(card, remembered);
      return { answers, index: previous.index + 1, flipped: false };
    });
  };
  const shuffle = () => {
    setCards([...cards].sort(() => Math.random() - 0.5));
    setReview(previous => ({ ...previous, index: 0, flipped: false }));
  };
  useEffect(() => {
    if (!isOpen || !hasCards) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!dialogRef.current?.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return;

      if (event.code === 'Space') {
        if (!current || (event.target instanceof HTMLElement && event.target.closest('button'))) return;
        event.preventDefault();
        if (!event.repeat) flip();
        return;
      }

      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      if (event.repeat) return;

      switch (event.key) {
        case 'ArrowUp': rate(true); break;
        case 'ArrowDown': rate(false); break;
        case 'ArrowLeft': move(-1); break;
        case 'ArrowRight': move(1); break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!isOpen || !hasCards) return null;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as any)}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-lg overflow-y-auto rounded-[1.5rem] border border-[#e3d8c6] bg-[#fffdf8] p-0 text-[#302d27] shadow-2xl backdrop:bg-[#302820]/55 backdrop:backdrop-blur-sm"
    >
      <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f3e6d4] text-[#913829]">
            <Sparkles size={18} aria-hidden="true" />
          </span>
          <div>
            <h3 id={titleId} className="text-sm font-bold">Flashcard</h3>
            <p className="text-xs tabular-nums text-[#655941]">
              {Math.min(review.index + 1, cards.length)} / {cards.length}
            </p>
          </div>
        </div>
        <div className="flex gap-1">
          <button type="button" onClick={shuffle} className={iconButton} aria-label="Xáo trộn thẻ" title="Xáo trộn thẻ">
            <Shuffle size={17} aria-hidden="true" />
          </button>
          <button type="button" onClick={onClose} className={iconButton} aria-label="Đóng flashcard" title="Đóng (Esc)">
            <X size={19} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="h-1 bg-[#eee5d6]" aria-hidden="true">
        <div className="h-full bg-[#973d2e] transition-[width] motion-reduce:transition-none" style={{ width: `${(review.index / cards.length) * 100}%` }} />
      </div>

      {current ? (
        <div className="space-y-3 p-3 sm:p-5">
          <div className="relative isolate grid min-h-[clamp(13.5rem,42dvh,21rem)] rounded-2xl border border-[#e3d8c6] bg-[#f8f0e1] transition-colors hover:border-[#bb8878]">
            <button
              type="button"
              autoFocus
              onClick={flip}
              aria-label={review.flipped ? 'Lật về mặt trước' : 'Lật thẻ xem đáp án'}
              aria-keyshortcuts="Space"
              className="absolute inset-0 w-full cursor-pointer rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#913829]"
            />
            {review.flipped ? (
              <div className="pointer-events-none relative flex min-w-0 flex-col items-center justify-between gap-3 p-4 text-center sm:p-5">
                <div className="flex w-full items-start justify-between gap-2">
                  <span lang="ja" className="min-w-0 whitespace-pre-line break-words text-left font-serif text-2xl font-bold">{prompt}</span>
                  <button
                    type="button"
                    onClick={() => { if (reading) speakJapanese(reading); }}
                    className={`pointer-events-auto ${iconButton}`}
                    aria-label="Nghe phát âm"
                    title="Nghe phát âm"
                  >
                    <Volume2 size={18} aria-hidden="true" />
                  </button>
                </div>
                {image && <img src={image} alt="" className="h-[clamp(4rem,16dvh,8rem)] w-auto max-w-full rounded-lg bg-white object-contain" />}
                <div className="min-w-0 max-w-full">
                  <h4 lang={vocabulary ? 'ja' : undefined} className="whitespace-pre-line break-words text-xl font-bold text-[#913829]">
                    {vocabulary?.reading ?? kanji?.han_viet}
                  </h4>
                  <p className="mt-1 whitespace-pre-line break-words text-sm">{vocabulary?.meaning ?? kanji?.meaning_vi}</p>
                </div>
                {story && <p className="line-clamp-3 w-full rounded-lg bg-[#fffaf0] px-3 py-2 text-xs leading-relaxed text-[#655941]">{story}</p>}
              </div>
            ) : (
              <div className="pointer-events-none relative grid min-w-0 grid-rows-[auto_1fr_auto] gap-2 rounded-2xl bg-[linear-gradient(90deg,#ddcfba55_1px,transparent_1px),linear-gradient(#ddcfba55_1px,transparent_1px)] bg-[size:24px_24px] p-4 sm:p-5">
                <div className="flex flex-wrap justify-between gap-1 text-xs text-[#655941]">
                  <span>
                    {kanji ? (kanji.book === 1 ? 'Q1' : kanji.book === 2 ? 'Q2' : kanji.book === 4 ? 'Phiếu' : 'Tự thêm') : 'Minna no Nihongo'} · Bài {current.lesson}
                  </span>
                  {kanji && <span>{kanji.strokes} nét {kanji.jlpt && `· ${kanji.jlpt}`}</span>}
                </div>
                <div lang="ja" className={`self-center text-center font-serif font-bold ${vocabulary
                  ? 'whitespace-pre-line break-words text-3xl sm:text-4xl'
                  : 'text-[clamp(4rem,14dvh,8rem)] leading-none'}`}>
                  {prompt}
                </div>
                <span className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#e3d8c6] bg-[#fffdf8] px-2.5 py-1 text-xs font-medium text-[#655941]">
                  <RotateCw size={13} aria-hidden="true" /> Lật thẻ
                  <kbd className="hidden rounded border border-[#e3d8c6] px-1 sm:inline">Space</kbd>
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={() => rate(false)} aria-keyshortcuts="ArrowDown"
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#e1cbb4] bg-[#f6ebdc] px-2 py-2 text-sm font-semibold text-[#684924] transition-colors hover:bg-[#efe0cc]">
              <ArrowDown size={16} aria-hidden="true" /> Chưa thuộc
            </button>
            <button type="button" onClick={() => rate(true)} aria-keyshortcuts="ArrowUp"
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#2e604c] px-2 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#244d3c]">
              <ArrowUp size={16} aria-hidden="true" /> Thuộc rồi
            </button>
          </div>

          <div className="flex justify-between gap-2 border-t border-[#ece3d5] pt-2 text-sm font-medium text-[#655941]">
            <button type="button" onClick={() => move(-1)} disabled={review.index === 0} aria-keyshortcuts="ArrowLeft"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 hover:bg-[#f3eadd] disabled:opacity-40 disabled:hover:bg-transparent">
              <ArrowLeft size={16} aria-hidden="true" /> Quay lại
            </button>
            <button type="button" onClick={() => move(1)} aria-keyshortcuts="ArrowRight"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 hover:bg-[#f3eadd]">
              Tiếp theo <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center space-y-3 px-4 py-10 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-[#e7f0e9] text-[#2e604c]">
            <Check size={27} aria-hidden="true" />
          </span>
          <h4 className="text-lg font-bold">Hoàn thành phiên ôn tập!</h4>
          <p className="text-sm text-[#655941]">
            Đã nhớ <b>{Array.from(review.answers.values()).filter(Boolean).length}</b> / {cards.length} {'word' in cards[0] ? 'mục từ' : 'chữ Kanji'}.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2 text-sm font-semibold">
            <button type="button" onClick={() => move(-1)} aria-keyshortcuts="ArrowLeft" className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-[#655941] hover:bg-[#f3eadd]">
              <ArrowLeft size={16} aria-hidden="true" /> Quay lại
            </button>
            <button type="button" onClick={() => setReview(newReview())} className="rounded-lg bg-[#973d2e] px-3 py-2 text-white hover:bg-[#843427]">
              Ôn tập lại
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
};
