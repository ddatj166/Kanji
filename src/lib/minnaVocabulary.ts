import lessons from '../../data/minna_vocabulary.json';
import { foldRomajiVowels, normalizeRomaji, readingToRomaji } from './romaji';

export interface VocabularyWord {
  number: number;
  word: string;
  reading: string;
  meaning: string;
}

export interface VocabularyCard extends VocabularyWord {
  lesson: number;
}

export interface VocabularyLesson {
  number: number;
  title: string;
  words: VocabularyWord[];
}

export const minnaLessons: VocabularyLesson[] = lessons;
export const minnaLessonNumbers = minnaLessons.map(lesson => lesson.number);

function normalizeSearch(text: string) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/\p{Script=Latin}\p{M}*/gu, letters => letters.normalize('NFD').replace(/\p{M}/gu, ''))
    .replace(/[ァ-ヶ]/g, char => String.fromCharCode(char.charCodeAt(0) - 0x60));
}

function withoutContext(reading: string) {
  return reading.replace(/\[[^\[\]\n]*[～~－―][^\[\]\n]*\]/g, '');
}

export function minnaPronunciation(reading: string) {
  return withoutContext(reading).replace(/[\[\]～~－―]/g, '')
    .split('\n').map(part => part.trim()).filter(Boolean).join('、');
}

const vocabularyIndex = minnaLessons.map(lesson => ({
  ...lesson,
  words: lesson.words.map(word => {
    const parts = word.reading.split(/[\n/／、（(]/);
    const romanizations = [...new Set([...parts, ...parts.map(withoutContext)]
      .map(part => readingToRomaji(part.replace(/[^\p{Script=Hiragana}\p{Script=Katakana}ー]/gu, '')))
      .filter(Boolean))]
      .map(romaji => ({ romaji, foldedRomaji: foldRomajiVowels(romaji) }));
    return {
      word,
      searchable: normalizeSearch([word.word, word.reading, word.meaning].join(' ')),
      romanizations,
    };
  }),
}));

export function filterMinnaLessons(selectedLesson: number | 'all', searchQuery: string): VocabularyLesson[] {
  const tokens = normalizeSearch(searchQuery).trim().split(/\s+/).filter(Boolean);
  const romaji = normalizeRomaji(searchQuery);
  const foldedRomaji = foldRomajiVowels(romaji);
  const searchByRomaji = /^[a-z]+$/.test(romaji);

  return vocabularyIndex
    .filter(lesson => selectedLesson === 'all' || lesson.number === selectedLesson)
    .map(({ number, title, words }) => ({
      number,
      title,
      words: words.filter(entry =>
        tokens.every(token => entry.searchable.includes(token)) ||
        (searchByRomaji && entry.romanizations.some(reading =>
          reading.romaji.startsWith(romaji) || reading.foldedRomaji === foldedRomaji
        ))
      ).map(entry => entry.word),
    }))
    .filter(lesson => lesson.words.length > 0);
}
