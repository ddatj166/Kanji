-- ============================================================
-- 1. BẢNG LƯU TỪ VỰNG KANJI RIÊNG CỦA TỪNG USER (user_kanji)
-- ============================================================
create table if not exists public.user_kanji (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  book integer not null default 3,
  lesson integer not null default 1,
  number integer not null default 1,
  kanji text not null,
  han_viet text not null default '',
  meaning_vi text not null default '',
  meaning_en text default '',
  onyomi text[] not null default '{}',
  kunyomi text[] not null default '{}',
  strokes integer not null default 0,
  jlpt text default 'N3',
  mnemonic jsonb not null default '{"image_url": "", "story": ""}'::jsonb,
  examples jsonb not null default '[]'::jsonb,
  custom boolean not null default true,
  is_modified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Bật bảo mật theo từng dòng (Row Level Security)
alter table public.user_kanji enable row level security;

-- Chính sách: Mỗi user chỉ được xem, thêm, sửa, xóa từ của chính mình
drop policy if exists "Users can view their own kanji" on public.user_kanji;
create policy "Users can view their own kanji"
  on public.user_kanji for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own kanji" on public.user_kanji;
create policy "Users can insert their own kanji"
  on public.user_kanji for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own kanji" on public.user_kanji;
create policy "Users can update their own kanji"
  on public.user_kanji for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own kanji" on public.user_kanji;
create policy "Users can delete their own kanji"
  on public.user_kanji for delete
  using (auth.uid() = user_id);

-- ============================================================
-- 2. KHO LƯU TRỮ ẢNH MINH HỌA (Supabase Storage: kanji-images)
-- ============================================================
insert into storage.buckets (id, name, public)
values ('kanji-images', 'kanji-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view kanji images" on storage.objects;
create policy "Public can view kanji images"
  on storage.objects for select
  using (bucket_id = 'kanji-images');

drop policy if exists "Authenticated users can upload kanji images" on storage.objects;
create policy "Authenticated users can upload kanji images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'kanji-images');

drop policy if exists "Authenticated users can update own kanji images" on storage.objects;
create policy "Authenticated users can update own kanji images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'kanji-images');
