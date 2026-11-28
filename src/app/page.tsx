'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { LessonPicker, LessonExercises, StudyCover, StudyLessonControl, lessons, StudySection } from '@/components/WorksheetStudy';
import Fuse from 'fuse.js';
import { Navbar } from '@/components/Navbar';
import { FilterBar } from '@/components/FilterBar';
import { KanjiCard } from '@/components/KanjiCard';
import { KanjiModal } from '@/components/KanjiModal';
import { AddKanjiModal } from '@/components/AddKanjiModal';
import { FlashcardModal } from '@/components/FlashcardModal';
import { VocabularyStudy } from '@/components/VocabularyStudy';
import { StudyColumnControl, useStudyColumns } from '@/components/StudyColumnControl';
import { AuthModal } from '@/components/AuthModal';
import { KanjiEntry, BookFilter } from '@/types/kanji';
import { foldRomajiVowels, normalizeRomaji, readingToRomaji } from '@/lib/romaji';
import { filterMinnaLessons, minnaLessons, minnaLessonNumbers } from '@/lib/minnaVocabulary';
import { createClient } from '@/lib/supabase/client';
import { Layers, Loader2, SearchX, Undo2, X, AlertTriangle } from 'lucide-react';

const lessonNumbersByCard = new Map<string, number[]>();
for (const lesson of lessons) {
  for (const id of lesson.ids) {
    const numbers = lessonNumbersByCard.get(id) ?? [];
    numbers.push(lesson.number);
    lessonNumbersByCard.set(id, numbers);
  }
}

const collectionCopy = {
  all: { title: 'Thư viện Kanji', description: 'Tra chữ theo Kanji, Hán Việt, nghĩa hoặc rōmaji.', heading: 'Danh sách Kanji' },
  custom: { title: 'Kanji tự thêm', description: 'Các chữ Kanji bạn đã thêm vào bộ sưu tập.', heading: 'Bộ sưu tập của bạn' },
  bookmarked: { title: 'Kanji đã lưu', description: 'Mở lại những chữ đã đánh dấu để ôn tập.', heading: 'Danh sách đã lưu' },
} as const;

function randomCover(cards: KanjiEntry[], currentId?: string, roll = Math.random()) {
  const alternatives = cards.length > 1 ? cards.filter(card => card.id !== currentId) : cards;
  return alternatives[Math.floor(roll * alternatives.length)];
}

function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export default function HomePage() {
  const [allKanji, setAllKanji] = useState<KanjiEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());

  // Auth & DB state
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [dbReady, setDbReady] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authReasonMessage, setAuthReasonMessage] = useState('');

  // Undo / Delete history
  const [recentlyDeleted, setRecentlyDeleted] = useState<KanjiEntry[]>([]);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    item?: KanjiEntry;
  } | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: { text: string; item?: KanjiEntry }, durationMs = 3500) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, durationMs);
  };

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<BookFilter>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'compact'>('grid');
  const [displayCount, setDisplayCount] = useState(50);
  const isVocabulary = activeTab === 'vocabulary';
  const [vocabularyLessonNumber, setVocabularyLessonNumber] = useState(minnaLessonNumbers[0]);
  const vocabularyLesson = minnaLessons.find(lesson => lesson.number === vocabularyLessonNumber)!;
  const searchingVocabulary = isVocabulary && searchQuery.trim().length > 0;
  const vocabularyLessons = useMemo(
    () => {
      if (!isVocabulary) return [];
      return searchingVocabulary ? filterMinnaLessons('all', searchQuery) : [vocabularyLesson];
    },
    [isVocabulary, searchingVocabulary, vocabularyLesson, searchQuery],
  );
  const vocabularyCards = useMemo(() => vocabularyLessons.flatMap(lesson =>
    lesson.words.map(word => ({ ...word, lesson: lesson.number })),
  ), [vocabularyLessons]);

  const searchingLessons = activeTab === 'lessons' && searchQuery.trim().length > 0;
  const [worksheetNumber, setWorksheetNumber] = useState(1);
  const worksheet = lessons.find(l => l.number === worksheetNumber)!;
  const lessonCards = useMemo(() => {
    const byId = new Map(allKanji.map(k => [k.id, k]));
    return worksheet.ids.map(id => byId.get(id)).filter((k): k is KanjiEntry => !!k);
  }, [worksheet, allKanji]);

  const [studySection, setStudySection] = useState<StudySection>('kanji');
  const collection = activeTab === 'lessons' || activeTab === 'vocabulary' ? null : collectionCopy[activeTab];
  const tabCards = useMemo(() => {
    if (activeTab === 'vocabulary') return [];
    if (activeTab === 'lessons') return lessonCards;
    if (activeTab === 'custom') return allKanji.filter(k => k.book === 3);
    if (activeTab === 'bookmarked') return allKanji.filter(k => bookmarkedIds.has(k.id));
    return allKanji;
  }, [activeTab, allKanji, bookmarkedIds, lessonCards]);

  const coverChoices = useMemo(() => {
    if (isVocabulary) {
      const characters = new Set(vocabularyLesson.words.flatMap(word => Array.from(word.word)));
      return allKanji.filter(card => card.mnemonic.image_url && characters.has(card.kanji));
    }
    const illustrated = tabCards.filter(k => k.mnemonic.image_url);
    return illustrated.length ? illustrated : allKanji.filter(k => k.book !== 3 && k.mnemonic.image_url);
  }, [isVocabulary, vocabularyLesson, tabCards, allKanji]);
  const coverContext = isVocabulary ? `vocabulary-${vocabularyLessonNumber}`
    : activeTab === 'lessons' ? `lesson-${worksheetNumber}` : activeTab;
  const [cover, setCover] = useState<{ context: string; card: KanjiEntry }>();
  useEffect(() => {
    const roll = Math.random();
    setCover(previous => {
      if (!coverChoices.length) return undefined;
      const current = coverChoices.find(card => card.id === previous?.card.id);
      if (current && previous?.context === coverContext) {
        return current === previous.card ? previous : { context: coverContext, card: current };
      }
      return { context: coverContext, card: randomCover(coverChoices, current?.id, roll) };
    });
  }, [coverChoices, coverContext]);
  const coverCard = cover?.context === coverContext ? cover.card : undefined;

  const shuffleCover = () => {
    if (coverChoices.length < 2) return;
    const roll = Math.random();
    setCover(previous => ({
      context: coverContext,
      card: randomCover(coverChoices, previous?.card.id, roll),
    }));
  };
  const coverControls = { preview: coverCard, randomize: shuffleCover, canRandomize: coverChoices.length > 1 };

  // Modals
  const [activeKanji, setActiveKanji] = useState<KanjiEntry | null>(null);
  const [editingKanji, setEditingKanji] = useState<KanjiEntry | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isFlashcardOpen, setIsFlashcardOpen] = useState(false);

  // Fetch initial data & user's database bookmarks
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/kanji');
      if (res.ok) {
        const json = await res.json();
        setAllKanji(json.data || []);
        setUserEmail(json.user?.email || null);
        setDbReady(json.dbReady !== false);

        if (json.user) {
          if (!json.bookmarksInitialized) {
            // Migrate any existing browser bookmarks to this user's database account once
            let initialBookmarks: string[] = [];
            try {
              const savedLocal = localStorage.getItem('kanji_bookmarks');
              if (savedLocal) {
                const parsed = JSON.parse(savedLocal);
                if (Array.isArray(parsed)) {
                  initialBookmarks = parsed;
                }
                localStorage.removeItem('kanji_bookmarks');
              }
            } catch (e) {
              console.error(e);
            }
            setBookmarkedIds(new Set(initialBookmarks));
            fetch('/api/kanji', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'update_bookmarks',
                bookmarks: initialBookmarks,
              }),
            }).catch((err) => console.error('Initial bookmark sync error:', err));
          } else {
            setBookmarkedIds(new Set(json.bookmarks || []));
            try {
              localStorage.removeItem('kanji_bookmarks');
            } catch {
              // ignore
            }
          }
        } else {
          setBookmarkedIds(new Set());
        }
      }
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email || null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchData]);

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setUserEmail(null);
      await fetchData();
      showToast({ text: 'Đã đăng xuất tài khoản' });
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  const requireLogin = (reason: string): boolean => {
    if (!userEmail) {
      setAuthReasonMessage(reason);
      setIsAuthModalOpen(true);
      return false;
    }
    return true;
  };

  // Toggle bookmark (Saved per user in Supabase Database)
  const handleToggleBookmark = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!requireLogin('Vui lòng đăng nhập để lưu chữ Kanji vào mục Đã lưu của tài khoản.')) {
      return;
    }

    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      const nextArray = Array.from(next);
      fetch('/api/kanji', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_bookmarks',
          bookmarks: nextArray,
        }),
      }).catch((err) => {
        console.error('Failed to sync bookmarks to database:', err);
      });
      return next;
    });
  };

  // Update existing Kanji
  const handleUpdateKanji = (updated: KanjiEntry) => {
    setAllKanji((prev) => prev.map((k) => (k.id === updated.id ? updated : k)));
    setActiveKanji(updated);
    showToast({
      text: `Đã cập nhật chữ 「${updated.kanji}」`,
    });
  };

  // Reset modified book Kanji back to original
  const handleResetKanji = async (target: KanjiEntry) => {
    if (!requireLogin('Vui lòng đăng nhập để khôi phục dữ liệu chữ Kanji.')) return;
    try {
      const res = await fetch('/api/kanji', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_to_original', id: target.id }),
      });
      if (!res.ok) throw new Error('Reset failed');
      const data = await res.json();
      if (data.item) {
        setAllKanji((prev) => prev.map((k) => (k.id === target.id ? data.item : k)));
        setActiveKanji(data.item);
        showToast({
          text: `Đã khôi phục chữ 「${data.item.kanji}」 về bản gốc`,
        });
      }
    } catch (err) {
      console.error('Reset error:', err);
      showToast({
        text: `Lỗi khi khôi phục chữ 「${target.kanji}」`,
      });
    }
  };

  // Open edit modal
  const handleOpenEditModal = (kanji: KanjiEntry) => {
    setActiveKanji(null);
    if (!requireLogin('Vui lòng đăng nhập để chỉnh sửa chữ Kanji và lưu vào kho từ riêng của bạn.')) {
      return;
    }
    setEditingKanji(kanji);
    setIsAddModalOpen(true);
  };

  // Handle adding a new Kanji
  const handleKanjiAdded = (newKanji: KanjiEntry) => {
    setAllKanji((prev) => [newKanji, ...prev]);
    setActiveKanji(newKanji);
    showToast({
      text: `Đã thêm chữ 「${newKanji.kanji}」 vào từ điển của bạn`,
    });
  };

  // Delete Kanji (Custom Kanji)
  const handleDeleteKanji = async (target: KanjiEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!requireLogin('Vui lòng đăng nhập để xóa chữ Kanji.')) return;

    const prevList = allKanji;
    setAllKanji((prev) => prev.filter((k) => k.id !== target.id));
    if (activeKanji?.id === target.id) {
      setActiveKanji(null);
    }

    setRecentlyDeleted((prev) => [target, ...prev]);
    showToast(
      {
        text: `Đã xóa chữ 「${target.kanji}」`,
        item: target,
      },
      6000
    );

    try {
      const res = await fetch('/api/kanji', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id: target.id }),
      });
      if (!res.ok) throw new Error('Delete failed');
    } catch (err) {
      console.error('Delete error:', err);
      setAllKanji(prevList);
      setRecentlyDeleted((prev) => prev.filter((k) => k.id !== target.id));
      showToast({
        text: `Không thể xóa chữ 「${target.kanji}」. Vui lòng thử lại.`,
      });
    }
  };

  // Undo Delete
  const handleUndoDelete = async () => {
    if (recentlyDeleted.length === 0) return;

    const itemToRestore = recentlyDeleted[0];
    const remaining = recentlyDeleted.slice(1);
    setRecentlyDeleted(remaining);

    setAllKanji((prev) => [itemToRestore, ...prev]);
    showToast({
      text: `Đã khôi phục chữ 「${itemToRestore.kanji}」`,
    });

    try {
      const res = await fetch('/api/kanji', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore', kanji: itemToRestore }),
      });
      if (!res.ok) throw new Error('Restore failed');
    } catch (err) {
      console.error('Restore error:', err);
      showToast({
        text: `Lỗi khi khôi phục chữ 「${itemToRestore.kanji}」`,
      });
    }
  };

  const handleTabChange = (tab: BookFilter) => {
    setActiveTab(tab);
    setDisplayCount(50);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setDisplayCount(50);
  };

  const handleResetAll = () => {
    setActiveTab('all');
    handleResetFilters();
  };

  // Fuzzy Search Index
  const fuse = useMemo(() => {
    return new Fuse(allKanji, {
      keys: [
        { name: 'kanji', weight: 3 },
        { name: 'han_viet', weight: 2.5 },
        { name: 'meaning_vi', weight: 2 },
        { name: 'onyomi', weight: 1.5 },
        { name: 'kunyomi', weight: 1.5 },
        { name: 'examples.word', weight: 1.5 },
        { name: 'examples.reading', weight: 1.2 },
        { name: 'examples.meaning', weight: 1 },
      ],
      threshold: 0.35,
      ignoreLocation: true,
    });
  }, [allKanji]);

  const romajiReadings = useMemo(() => new Map(allKanji.map(card => {
    const readings = [...card.onyomi, ...card.kunyomi, ...card.examples.map(example => example.reading)];
    const spellings = readings.flatMap(reading => reading.split(/[/／、,，;；]/))
      .map(readingToRomaji).filter(Boolean);
    return [card.id, [...new Set(spellings)].map(exact => ({ exact, folded: foldRomajiVowels(exact) }))];
  })), [allKanji]);

  const lessonWords = useMemo(() => new Map(lessons.map(lesson => [
    lesson.number,
    lesson.words.map(word => ({ ...word, romaji: readingToRomaji(word.reading) })),
  ])), []);

  // Filtered List
  const filteredKanji = useMemo(() => {
    if (isVocabulary) return tabCards;
    const source = searchingLessons ? allKanji.filter(card => lessonNumbersByCard.has(card.id)) : tabCards;
    let result = source;

    const query = searchQuery.trim();
    if (query) {
      const qNormalized = removeVietnameseTones(query);
      const isNum = /^#?\d+$/.test(query);

      const directMatches = source.filter((k) => {
        if (isNum && k.number === Number(query.replace('#', ''))) return true;
        if (k.kanji === query) return true;
        if (k.han_viet && removeVietnameseTones(k.han_viet).includes(qNormalized)) return true;
        if (k.meaning_vi && removeVietnameseTones(k.meaning_vi).includes(qNormalized)) return true;
        if (k.kunyomi?.some((y) => removeVietnameseTones(y).includes(qNormalized))) return true;
        if (k.onyomi?.some((y) => removeVietnameseTones(y).includes(qNormalized))) return true;
        return false;
      });

      const latinQuery = normalizeRomaji(query);
      const romajiMatches: KanjiEntry[] = [];
      const prefixMatches: KanjiEntry[] = [];
      if (/^[a-z]+$/.test(latinQuery)) {
        const foldedQuery = foldRomajiVowels(latinQuery);
        for (const card of source) {
          const readings = romajiReadings.get(card.id) ?? [];
          const matchesLessonWord = searchingLessons && lessonNumbersByCard.get(card.id)?.some(number =>
            lessonWords.get(number)?.some(word => word.romaji && word.word.includes(card.kanji) &&
              foldRomajiVowels(word.romaji) === foldedQuery)
          );
          if (matchesLessonWord || readings.some(reading => reading.exact === latinQuery || reading.folded === foldedQuery)) {
            romajiMatches.push(card);
          } else if (latinQuery.length >= 3 && readings.some(reading => reading.exact.startsWith(latinQuery))) {
            prefixMatches.push(card);
          }
        }
      }

      if (directMatches.length || romajiMatches.length || prefixMatches.length) {
        const matches = new Set([...directMatches, ...romajiMatches, ...prefixMatches]);
        result = [...matches];
      } else {
        const fuseResults = fuse.search(query);
        const hits = new Set(fuseResults.map(r => r.item.id));
        const sourceIds = new Set(source.map(k => k.id));
        result = searchingLessons ? source.filter(k => hits.has(k.id)) : fuseResults.map(r => r.item).filter(k => sourceIds.has(k.id));
      }
    }

    return result;
  }, [isVocabulary, tabCards, allKanji, searchQuery, searchingLessons, fuse, romajiReadings, lessonWords]);

  const { columns: kanjiColumns, selected: selectedKanjiColumns, toggleColumn: toggleKanjiColumn } = useStudyColumns(
    activeTab === 'lessons' && !isLoading && filteredKanji.length > 0 && (searchingLessons || studySection === 'kanji'),
  );

  const displayedItems = useMemo(() => {
    return filteredKanji.slice(0, displayCount);
  }, [filteredKanji, displayCount]);

  // Active Kanji Index for Prev/Next navigation inside KanjiModal
  const activeKanjiIndex = useMemo(() => {
    if (!activeKanji) return -1;
    return filteredKanji.findIndex((k) => k.id === activeKanji.id);
  }, [activeKanji, filteredKanji]);

  const hasActiveFilters = searchQuery.trim() !== '';

  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f3] text-slate-800">
      {/* Unified Header with Centered Search */}
      <Navbar
        searchQuery={searchQuery}
        searchPlaceholder={isVocabulary ? 'Tìm từ, kana, rōmaji, nghĩa…' : undefined}
        onSearchChange={(q) => {
          setSearchQuery(q);
          setStudySection('kanji');
          setDisplayCount(50);
        }}
        onResetAll={handleResetAll}
        onOpenAddModal={() => {
          if (
            !requireLogin(
              'Vui lòng đăng nhập để thêm từ mới vào kho từ vựng cá nhân của bạn.'
            )
          ) {
            return;
          }
          setEditingKanji(null);
          setIsAddModalOpen(true);
        }}
        onOpenFlashcards={() => setIsFlashcardOpen(true)}
        filteredCount={isVocabulary ? vocabularyCards.length : filteredKanji.length}
        userEmail={userEmail}
        onOpenAuthModal={() => {
          setAuthReasonMessage('');
          setIsAuthModalOpen(true);
        }}
        onSignOut={handleSignOut}
      />

      {/* DB Not Ready Warning Banner */}
      {!dbReady && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center gap-2 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <b>Chưa tạo bảng dữ liệu trên Supabase:</b> Hãy mở mục <b>SQL Editor</b> trên
              Supabase, dán nội dung file <code>supabase/schema.sql</code> và nhấn <b>Run</b> để
              kích hoạt lưu từ vựng.
            </span>
          </div>
        </div>
      )}

      {/* Single-Row Segmented Toolbar */}
      <FilterBar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5">
        {activeTab === 'lessons' && !searchingLessons && !isLoading && <LessonPicker lesson={worksheet} section={studySection} changeSection={setStudySection}
          {...coverControls} openPreview={setActiveKanji} select={n=>{
          setStudySection('kanji');
          setWorksheetNumber(n);
          handleResetFilters();
        }} practice={()=>{handleResetFilters();setIsFlashcardOpen(true)}}/>}
        {collection && !isLoading && (
          <>
            <StudyCover {...coverControls} openPreview={setActiveKanji}>
              <h2>{collection.title}</h2>
              <p>{collection.description}</p>
              {activeTab === 'bookmarked' && filteredKanji.length > 0 && (
                <button type="button" className="study-practice" onClick={() => setIsFlashcardOpen(true)}>
                  Ôn chữ đã lưu
                </button>
              )}
            </StudyCover>
            <div className="study-nav">
              <h3 className="pb-3 pt-2 font-semibold">{collection.heading}</h3>
            </div>
          </>
        )}
        {(searchingVocabulary || (searchingLessons && !isLoading)) && (
          <div className="study-nav">
            <h2 className="pb-3 pt-2 font-semibold">Kết quả tìm kiếm trong tất cả các bài</h2>
          </div>
        )}
        {isVocabulary ? (
          <>
            {!searchingVocabulary && (
              <StudyCover {...coverControls} openPreview={setActiveKanji}>
                <div className="study-selectors">
                  <div>Minna no Nihongo</div>
                  <span aria-hidden="true">/</span>
                  <StudyLessonControl number={vocabularyLessonNumber} options={minnaLessonNumbers} select={setVocabularyLessonNumber} />
                </div>
                <h2>{vocabularyLesson.title}</h2>
                <p>{vocabularyLesson.words.length} mục từ</p>
                <button type="button" className="study-practice" onClick={() => setIsFlashcardOpen(true)}>
                  <Layers size={16} /> Ôn bài này
                </button>
              </StudyCover>
            )}
            <VocabularyStudy lessons={vocabularyLessons} viewMode={viewMode} isSearching={searchingVocabulary} />
          </>
        ) : isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-3">
            <Loader2 className="w-7 h-7 text-red-600 animate-spin" />
            <p className="text-xs text-slate-400 font-medium">Đang tải dữ liệu Kanji...</p>
          </div>
        ) : activeTab === 'lessons' && !searchingLessons && studySection !== 'kanji' ? (
          <LessonExercises key={worksheet.number} lesson={worksheet} section={studySection}/>
        ) : filteredKanji.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
              <SearchX className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-700">
              {(activeTab === 'custom' || activeTab === 'bookmarked') && !userEmail
                ? 'Bạn chưa đăng nhập'
                : 'Không tìm thấy chữ Kanji phù hợp'}
            </h3>
            <p className="text-xs text-slate-400 max-w-xs">
              {(activeTab === 'custom' || activeTab === 'bookmarked') && !userEmail
                ? 'Hãy đăng nhập để xem danh sách chữ Kanji đã lưu và tự thêm của riêng bạn.'
                : 'Thử đổi từ khóa tìm kiếm, đặt lại bộ lọc, hoặc bấm nút + Thêm từ để bổ sung chữ mới.'}
            </p>
            {(activeTab === 'custom' || activeTab === 'bookmarked') && !userEmail ? (
              <button
                type="button"
                onClick={() => {
                  setAuthReasonMessage('');
                  setIsAuthModalOpen(true);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors"
              >
                Đăng nhập ngay
              </button>
            ) : (
              hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3.5 py-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-colors"
                >
                  Xóa bộ lọc tìm kiếm
                </button>
              )
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {activeTab === 'lessons' && (
              <StudyColumnControl selected={selectedKanjiColumns} onToggle={toggleKanjiColumn} termLabel="Chữ Kanji" />
            )}
            {/* Show subtle filter count ONLY when actively searching or filtering */}
            {hasActiveFilters && (
              <div className="text-xs text-slate-500">
                Tìm thấy <b>{filteredKanji.length}</b> chữ Kanji phù hợp
              </div>
            )}

            {/* Grid or Compact List */}
            <div className={viewMode === 'grid' ? 'study-grid' : 'study-list'}>
              {displayedItems.map((kanji) => (
                <KanjiCard
                  key={kanji.id}
                  kanji={kanji}
                  isBookmarked={bookmarkedIds.has(kanji.id)}
                  onToggleBookmark={handleToggleBookmark}
                  onClick={() => setActiveKanji(kanji)}
                  lessonStyle
                  lessonNumbers={searchingLessons ? lessonNumbersByCard.get(kanji.id) : undefined}
                  columns={activeTab === 'lessons' ? kanjiColumns : undefined}
                  viewMode={viewMode}
                />
              ))}
            </div>

            {/* Load More Button */}
            {displayCount < filteredKanji.length && (
              <div className="flex justify-center pt-5 pb-10">
                <button
                  type="button"
                  onClick={() => setDisplayCount((prev) => prev + 50)}
                  className="px-5 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-100 border border-slate-200/90 rounded-xl shadow-sm transition-all"
                >
                  Xem thêm ({filteredKanji.length - displayCount} chữ)
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Toast Notification with Undo Button */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-2.5 bg-slate-900 text-white rounded-2xl shadow-xl border border-slate-700/80">
          <span className="text-xs font-medium">{toastMessage.text}</span>
          {toastMessage.item && (
            <button
              type="button"
              onClick={handleUndoDelete}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-lg transition-all"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Hoàn tác</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="p-0.5 text-slate-400 hover:text-white rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Kanji Detail Modal */}
      <KanjiModal
        kanji={activeKanji}
        onClose={() => setActiveKanji(null)}
        isBookmarked={activeKanji ? bookmarkedIds.has(activeKanji.id) : false}
        onToggleBookmark={(id) => handleToggleBookmark(id)}
        onUpdateKanji={handleUpdateKanji}
        onDeleteKanji={handleDeleteKanji}
        onResetKanji={handleResetKanji}
        onEditKanji={handleOpenEditModal}
        hasPrev={activeKanjiIndex > 0}
        hasNext={activeKanjiIndex >= 0 && activeKanjiIndex < filteredKanji.length - 1}
        onPrev={() => {
          if (activeKanjiIndex > 0) {
            setActiveKanji(filteredKanji[activeKanjiIndex - 1]);
          }
        }}
        onNext={() => {
          if (activeKanjiIndex >= 0 && activeKanjiIndex < filteredKanji.length - 1) {
            setActiveKanji(filteredKanji[activeKanjiIndex + 1]);
          }
        }}
      />

      {/* Add / Edit Custom Kanji Modal */}
      <AddKanjiModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingKanji(null);
        }}
        initialKanji={editingKanji}
        onKanjiAdded={handleKanjiAdded}
        onKanjiUpdated={handleUpdateKanji}
      />

      {/* Flashcard Practice Modal */}
      <FlashcardModal
        isOpen={isFlashcardOpen}
        onClose={() => setIsFlashcardOpen(false)}
        cardList={isVocabulary ? vocabularyCards : filteredKanji}
      />

      {/* Sign-in / Sign-up Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={() => {
          fetchData();
          showToast({ text: 'Đăng nhập thành công!' });
        }}
        reasonMessage={authReasonMessage}
      />
    </div>
  );
}
