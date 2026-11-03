import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { KanjiEntry } from '@/types/kanji';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/client';

const DATA_DIR = path.join(process.cwd(), 'data');
const BOOK1_FILE = path.join(DATA_DIR, 'book1.json');
const BOOK2_FILE = path.join(DATA_DIR, 'book2.json');

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error(`Error reading ${filePath}:`, err);
  }
  return fallback;
}

function rowToKanjiEntry(row: any): KanjiEntry {
  const isBookEntry = row.id.startsWith('b1-') || row.id.startsWith('b2-');
  return {
    id: row.id,
    book: isBookEntry ? (row.id.startsWith('b1-') ? 1 : 2) : 3,
    lesson: row.lesson ?? 1,
    number: row.number ?? 1,
    kanji: row.kanji ?? '',
    han_viet: row.han_viet ?? '',
    meaning_vi: row.meaning_vi ?? '',
    meaning_en: row.meaning_en ?? '',
    onyomi: Array.isArray(row.onyomi) ? row.onyomi : [],
    kunyomi: Array.isArray(row.kunyomi) ? row.kunyomi : [],
    strokes: Number(row.strokes) || 0,
    jlpt: row.jlpt ?? 'N3',
    mnemonic: row.mnemonic ?? { image_url: '', story: '' },
    examples: Array.isArray(row.examples) ? row.examples : [],
    custom: !isBookEntry,
    isModified: isBookEntry ? true : undefined,
  };
}

function kanjiEntryToRow(entry: KanjiEntry, userId: string) {
  const isBookEntry = entry.id.startsWith('b1-') || entry.id.startsWith('b2-');
  return {
    id: entry.id,
    user_id: userId,
    book: isBookEntry ? (entry.id.startsWith('b1-') ? 1 : 2) : 3,
    lesson: Number(entry.lesson) || 1,
    number: Number(entry.number) || 1,
    kanji: entry.kanji || '',
    han_viet: entry.han_viet || '',
    meaning_vi: entry.meaning_vi || '',
    meaning_en: entry.meaning_en || '',
    onyomi: Array.isArray(entry.onyomi) ? entry.onyomi : [],
    kunyomi: Array.isArray(entry.kunyomi) ? entry.kunyomi : [],
    strokes: Number(entry.strokes) || 0,
    jlpt: entry.jlpt || 'N3',
    mnemonic: entry.mnemonic || { image_url: '', story: '' },
    examples: Array.isArray(entry.examples) ? entry.examples : [],
    custom: !isBookEntry,
    is_modified: isBookEntry,
    updated_at: new Date().toISOString(),
  };
}

export async function GET() {
  const b1: KanjiEntry[] = readJsonFile(BOOK1_FILE, []);
  const b2: KanjiEntry[] = readJsonFile(BOOK2_FILE, []);

  let custom: KanjiEntry[] = [];
  let dbReady = true;
  let userEmail: string | null = null;
  let userId: string | null = null;
  let userBookmarks: string[] = [];
  let bookmarksInitialized = false;

  const { isConfigured } = getSupabaseConfig();
  if (isConfigured) {
    try {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        userId = user.id;
        userEmail = user.email || null;
        bookmarksInitialized = Array.isArray(user.user_metadata?.bookmarks);
        userBookmarks = bookmarksInitialized ? user.user_metadata.bookmarks : [];

        const { data: rows, error } = await supabase
          .from('user_kanji')
          .select('*')
          .eq('user_id', user.id)
          .order('number', { ascending: true });

        if (error) {
          console.error('Supabase user_kanji query error:', error);
          if (
            error.code === '42P01' ||
            error.code === 'PGRST205' ||
            error.message?.includes('user_kanji')
          ) {
            dbReady = false;
          }
        } else if (rows) {
          custom = rows.map(rowToKanjiEntry);
        }
      }
    } catch (err) {
      console.error('Error connecting to Supabase in GET /api/kanji:', err);
    }
  }

  const customMap = new Map<string, KanjiEntry>();
  const customOnly: KanjiEntry[] = [];

  for (const item of custom) {
    if (item.id.startsWith('b1-') || item.id.startsWith('b2-')) {
      customMap.set(item.id, item);
    } else {
      customOnly.push({
        ...item,
        book: 3,
        custom: true,
      });
    }
  }

  const mergedB1 = b1.map((item) => {
    const override = customMap.get(item.id);
    return override
      ? { ...override, book: 1, custom: false, isModified: true }
      : item;
  });

  const mergedB2 = b2.map((item) => {
    const override = customMap.get(item.id);
    return override
      ? { ...override, book: 2, custom: false, isModified: true }
      : item;
  });

  return NextResponse.json({
    total: mergedB1.length + mergedB2.length + customOnly.length,
    counts: {
      book1: mergedB1.length,
      book2: mergedB2.length,
      custom: customOnly.length,
    },
    user: userId ? { id: userId, email: userEmail } : null,
    bookmarks: userBookmarks,
    bookmarksInitialized,
    dbReady,
    data: [...mergedB1, ...mergedB2, ...customOnly],
  });
}

export async function POST(request: Request) {
  try {
    const { isConfigured } = getSupabaseConfig();
    if (!isConfigured) {
      return NextResponse.json(
        { error: 'Chưa cấu hình kết nối Supabase.' },
        { status: 500 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          error: 'Vui lòng đăng nhập để thêm hoặc chỉnh sửa từ vựng riêng của bạn.',
          requireAuth: true,
        },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { action, kanji, id } = body;

    if (action === 'add') {
      const { data: existingCustom, error: countErr } = await supabase
        .from('user_kanji')
        .select('number')
        .eq('user_id', user.id)
        .eq('book', 3);

      if (countErr) {
        if (
          countErr.code === '42P01' ||
          countErr.code === 'PGRST205' ||
          countErr.message?.includes('user_kanji')
        ) {
          return NextResponse.json(
            {
              error:
                'Bảng dữ liệu user_kanji chưa được tạo trên Supabase. Vui lòng chạy lệnh SQL khởi tạo bảng.',
              dbNotReady: true,
            },
            { status: 500 }
          );
        }
        throw new Error(countErr.message);
      }

      const maxNumber = (existingCustom || []).reduce(
        (max: number, c: any) => Math.max(max, c.number || 0),
        0
      );

      const newEntry: KanjiEntry = {
        ...kanji,
        id: `custom-${Date.now()}`,
        book: 3,
        lesson: kanji.lesson || 1,
        number: maxNumber + 1,
        custom: true,
      };

      const row = kanjiEntryToRow(newEntry, user.id);
      const { error: insertErr } = await supabase
        .from('user_kanji')
        .upsert(row, { onConflict: 'user_id,id' });

      if (insertErr) throw new Error(insertErr.message);

      return NextResponse.json({ success: true, item: newEntry });
    } else if (action === 'update' || action === 'update_or_add_example') {
      const isBookEntry = kanji.id.startsWith('b1-') || kanji.id.startsWith('b2-');

      const updatedEntry: KanjiEntry = {
        ...kanji,
        book: isBookEntry ? (kanji.id.startsWith('b1-') ? 1 : 2) : 3,
        custom: !isBookEntry,
        isModified: isBookEntry ? true : undefined,
      };

      const row = kanjiEntryToRow(updatedEntry, user.id);
      const { error: upsertErr } = await supabase
        .from('user_kanji')
        .upsert(row, { onConflict: 'user_id,id' });

      if (upsertErr) throw new Error(upsertErr.message);

      return NextResponse.json({ success: true, item: updatedEntry });
    } else if (action === 'reset_to_original') {
      const targetId = id || kanji?.id;
      const { error: delErr } = await supabase
        .from('user_kanji')
        .delete()
        .eq('user_id', user.id)
        .eq('id', targetId);

      if (delErr) throw new Error(delErr.message);

      const b1: KanjiEntry[] = readJsonFile(BOOK1_FILE, []);
      const b2: KanjiEntry[] = readJsonFile(BOOK2_FILE, []);
      const originalItem = [...b1, ...b2].find((item) => item.id === targetId) || null;

      return NextResponse.json({ success: true, item: originalItem });
    } else if (action === 'delete') {
      const targetId = id || kanji?.id;
      const { error: delErr } = await supabase
        .from('user_kanji')
        .delete()
        .eq('user_id', user.id)
        .eq('id', targetId);

      if (delErr) throw new Error(delErr.message);

      return NextResponse.json({ success: true });
    } else if (action === 'restore') {
      if (kanji && kanji.id) {
        const row = kanjiEntryToRow(kanji, user.id);
        const { error: restoreErr } = await supabase
          .from('user_kanji')
          .upsert(row, { onConflict: 'user_id,id' });

        if (restoreErr) throw new Error(restoreErr.message);
        return NextResponse.json({ success: true, item: kanji });
      }
    } else if (action === 'update_bookmarks') {
      const bookmarks = Array.isArray(body.bookmarks) ? body.bookmarks : [];
      const { error: updateErr } = await supabase.auth.updateUser({
        data: { bookmarks },
      });

      if (updateErr) throw new Error(updateErr.message);
      return NextResponse.json({ success: true, bookmarks });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  return POST(request);
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(request.url);
    const id = url.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }

    const { error } = await supabase
      .from('user_kanji')
      .delete()
      .eq('user_id', user.id)
      .eq('id', id);

    if (error) throw new Error(error.message);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
