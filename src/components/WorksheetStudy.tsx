'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { KanjiEntry } from '@/types/kanji';
import { BookOpen, Layers, Volume2, ArrowUpRight, PencilLine, Grid2X2, Shuffle, ChevronLeft, ChevronRight } from 'lucide-react';
import lessons from '../../data/worksheet_lessons.json';
import { speakJapanese } from '@/lib/speech';

export { lessons };
type Lesson = (typeof lessons)[number];
const sources = Array.from(new Set(lessons.map((lesson) => lesson.source)));
const sourceNames = ['Vở luyện viết', 'Phiếu luyện Kanji', 'Minna no Nihongo II'];
const worksheetLessonNumbers = lessons.map(lesson => lesson.number);

export type StudySection = 'kanji' | 'reading' | 'writing';
const titles: Record<number,string> = {
  1: 'Thiên nhiên và ngày trong tuần', 2: 'Con số và tiền tệ', 3: 'Trường học và nghề nghiệp', 4: 'Thời gian trong ngày',
  5: 'Đi lại và lịch trình', 6: 'Màu sắc và đặc điểm', 7: 'Gia đình và ăn uống', 8: 'Vị trí và con người',
  9: 'Đọc, viết và trò chuyện', 10: 'Cửa hàng và ngôn ngữ', 11: 'Học tập và du lịch', 12: 'Hoạt động hằng ngày',
  13: 'Đặc điểm và so sánh', 14: 'Gia đình và công việc', 15: 'Phương hướng và cơ thể', 16: 'Suy nghĩ và hành động',
  17: 'Phố xá và sinh hoạt', 18: 'Bốn mùa và vận động', 19: 'Ngôi nhà và người thân', 20: 'Không gian và ý tưởng',
  24: 'Thi cử và nghiên cứu', 25: 'Địa điểm và đặc điểm', 26: 'Thành phố và công sở', 27: 'Âm thanh và chuyển động',
  28: 'Cảnh vật và cảm nhận', 29: 'Đồ vật và thao tác', 30: 'Đồ dùng và sắp xếp', 31: 'Dự định và quyết định',
  32: 'Bầu trời và sinh hoạt', 33: 'Quy định và hành động', 34: 'Hương vị và thói quen',
};

type CoverControls = {
  preview?: KanjiEntry;
  openPreview: (card: KanjiEntry) => void;
  randomize: () => void;
  canRandomize: boolean;
};

export function StudyCover({children, preview, openPreview, randomize, canRandomize}: CoverControls & {
  children: ReactNode;
}) {
  return (
    <section className="study-cover">
      <div className="study-cover-copy">{children}</div>
      {preview && (
        <div className="study-artwork">
          <button type="button" className="study-shuffle" onClick={randomize} disabled={!canRandomize}
            aria-label="Đổi tranh ngẫu nhiên" title={canRandomize ? 'Đổi tranh ngẫu nhiên' : 'Chỉ có một tranh'}>
            <Shuffle size={15}/>
          </button>
          <button type="button" className="study-plate" onClick={() => openPreview(preview)}
          aria-label={'Xem tranh và thẻ ' + preview.kanji}>
            <img src={preview.mnemonic.image_url} alt=""/>
            <span lang="ja">{preview.kanji} <ArrowUpRight size={15}/></span>
          </button>
        </div>
      )}
    </section>
  );
}

export function StudyLessonControl({number, options, order = options, select}: {
  number: number;
  options: number[];
  order?: number[];
  select: (number: number) => void;
}) {
  const index = order.indexOf(number);
  const previous = order[index - 1];
  const next = order[index + 1];

  useEffect(() => {
    function handleArrow(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.isComposing || document.querySelector('dialog[open]')) return;
      if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest('input, textarea, select'))) return;
      const target = event.key === 'ArrowLeft' ? previous : event.key === 'ArrowRight' ? next : undefined;
      if (target !== undefined) {
        event.preventDefault();
        select(target);
      }
    }
    window.addEventListener('keydown', handleArrow);
    return () => window.removeEventListener('keydown', handleArrow);
  }, [previous, next, select]);

  return <div className="study-lesson-control">
    <button type="button" className="study-step" onClick={() => previous !== undefined && select(previous)}
      disabled={previous === undefined} aria-label="Bài trước" title={previous === undefined ? 'Bài đầu tiên' : `Bài ${previous}`}>
      <ChevronLeft size={17}/>
    </button>
    <select aria-label="Bài học" value={number} onChange={event => select(Number(event.target.value))}>
      {options.map(option => <option key={option} value={option}>Bài {option}</option>)}
    </select>
    <button type="button" className="study-step" onClick={() => next !== undefined && select(next)}
      disabled={next === undefined} aria-label="Bài sau" title={next === undefined ? 'Bài cuối cùng' : `Bài ${next}`}>
      <ChevronRight size={17}/>
    </button>
  </div>;
}

export function LessonPicker({lesson, select, practice, section, changeSection, ...coverControls}: CoverControls & {
  lesson: Lesson; select: (n: number) => void; practice: () => void;
  section: StudySection; changeSection: (s: StudySection) => void;
}) {
  const bookLessons = lessons.filter(l => l.source === lesson.source).map(l => l.number);
  const sections = [
    {id:'kanji', label:'Chữ Kanji', count:lesson.ids.length, Icon:Grid2X2},
    {id:'reading', label:'Luyện đọc', count:lesson.words.length, Icon:BookOpen},
    ...(lesson.quiz.length ? [{id:'writing', label:'Luyện viết', count:lesson.quiz.length, Icon:PencilLine}] : []),
  ] as const;
  return <>
    <StudyCover {...coverControls}>
        <div className="study-selectors">
          <select aria-label="Tài liệu" value={lesson.source} onChange={e=>select(lessons.find(l=>l.source===e.target.value)!.number)}>
            {sources.map((source,i)=><option key={source} value={source}>{sourceNames[i]}</option>)}</select>
          <span aria-hidden="true">/</span>
          <StudyLessonControl number={lesson.number} options={bookLessons} order={worksheetLessonNumbers} select={select}/>
        </div>
        <h2>{titles[lesson.number]}</h2>
        <p>{lesson.ids.length} chữ Kanji <span>·</span> {lesson.words.length} mục luyện đọc <span>·</span> Trang {lesson.pages.join(', ')}</p>
        <button className="study-practice" onClick={practice}><Layers size={16}/> Ôn bài này</button>
    </StudyCover>
    <nav aria-label="Nội dung bài học" className="study-nav">
      {sections.map(({id,label,count,Icon})=><button key={id} aria-pressed={id===section} onClick={()=>changeSection(id as StudySection)}>
        <Icon size={16}/>{label}<small>{count}</small></button>)}
    </nav>
  </>;
}

export function LessonExercises({lesson,section}: {lesson: Lesson;section: StudySection}) {
  const [answers, setAnswers] = useState(false);
  const [index,setIndex] = useState(0);
  const [attempt,setAttempt] = useState('');
  const [checked,setChecked] = useState(false);
  const question=lesson.quiz[index];
  const normalize=(s:string)=>s.normalize('NFKC').replace(/[\s。？！]/g,'');
  return <section className="study-exercises">
    {section === 'reading' && <>
    <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-bold">Từ luyện đọc</h3>
      <button className="rounded-lg border bg-white px-3 py-2 text-sm" aria-pressed={answers} onClick={()=>setAnswers(!answers)}>{answers?'Ẩn':'Hiện'} cách đọc và nghĩa</button></div>
    <div className="study-words">{lesson.words.map((w,i)=><div key={i} className="study-word">
      <div><span lang="ja" className="text-lg font-medium">{w.word}</span>{answers && <p className="mt-1 text-sm text-slate-600">{w.reading} · {w.meaning}</p>}</div>
      <button aria-label={'Nghe '+w.word} onClick={()=>speakJapanese(w.reading)} className="p-2 text-slate-500"><Volume2 size={16}/></button>
    </div>)}</div></>}
    {section === 'writing' && question && <form className="study-quiz space-y-4" onSubmit={e=>{e.preventDefault();setChecked(true)}}>
      <h3 className="font-bold">Viết Kanji từ kana · {index+1}/{lesson.quiz.length}</h3><label className="block" lang="ja">{question.prompt}
      <input className="mt-2 block w-full rounded-lg border p-2" aria-label="Cách viết bằng Kanji" value={attempt} onChange={e=>{setAttempt(e.target.value);setChecked(false)}}/></label>
      <button disabled={!attempt.trim()} className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-50">Đối chiếu</button>
      {checked && <p role="status">{normalize(attempt)===normalize(question.answer)?'Đúng!':'Cách viết gợi ý'} · {question.answer}</p>}
      {checked && <button type="button" className="text-sm font-semibold text-red-700" onClick={()=>{setIndex((index+1)%lesson.quiz.length);setAttempt('');setChecked(false)}}>{index+1===lesson.quiz.length?'Làm lại':'Câu tiếp theo'}</button>}
    </form>}
  </section>;
}
