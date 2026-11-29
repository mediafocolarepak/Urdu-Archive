-- 193: every book has three titles, more colours and patterns for the covers, and shelves (Owner's requests, 2026-11-29).
-- Run after 192. Safe to run again.
--   1. books.title_it: the Italian title, often the title of the original book translated into the other languages.
--   2. book_settings: what an Admin changes on a Collection (Link-ups, Meditations, Stories of the early days, Word of
--      Life): the titles in English, Urdu and Italian, the author line, the line about it, the cover, the shelf.
--      A Collection still fills itself from the archive; an empty field keeps the words written in the app.
--   3. book_left_out: a document an Admin takes out of a Collection (a whole volume filed as one month, a book that is
--      now a Whole book). The document stays in the archive and in the Library.
--   4. Covers: the seven colours of the life of unity first (red, orange, yellow, green, sky blue, indigo, violet), then
--      white, deep blue, amber, brown and black; and a pattern on the cloth (plain, linen, stripes, dots, checks,
--      diamonds, waves).
--   5. book_shelves: the rows of Books. The first two are Collections and Whole books; an Admin adds more (for the
--      children, Society, the Church...) and puts each book on its shelf. A book with no shelf stays on the first
--      two, as before.
--   6. The Urdu and Italian titles of the four Collections, of the eight Whole books made on 2026-11-28 and of the two
--      shelves, written with the Focolare Urdu style guide (رابطہ for a Link-up, دھیان و گیان, کلامِ حیات, Urdu digits in
--      years). A title already written in the app is left alone.

-- 1. The Italian title.
alter table public.books add column if not exists title_it text;
alter table public.books drop constraint if exists books_title_it_check;
alter table public.books add constraint books_title_it_check check (title_it is null or length(title_it) <= 200);

-- 2 and 3. The Collections as an Admin changed them, and the documents left out of them.
create table if not exists public.book_settings (
  code       text primary key check (code ~ '^[a-z0-9_-]{1,40}$'),
  title      text check (title is null or length(btrim(title)) between 1 and 120),
  title_ur   text check (title_ur is null or length(title_ur) <= 200),
  title_it   text check (title_it is null or length(title_it) <= 200),
  author     text check (author is null or length(author) <= 120),
  about      text check (about is null or length(about) <= 600),
  cover      text,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

create table if not exists public.book_left_out (
  code        text    not null check (code ~ '^[a-z0-9_-]{1,40}$'),
  document_id integer not null references public.documents(document_id) on delete cascade,
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid(),
  primary key (code, document_id)
);

-- 4. Colours and patterns of the covers.
alter table public.books drop constraint if exists books_cover_check;
alter table public.books add constraint books_cover_check
  check (cover in ('red', 'orange', 'yellow', 'green', 'sky', 'indigo', 'violet', 'white', 'blue', 'amber', 'brown', 'black'));
alter table public.books add column if not exists pattern text not null default 'plain';
alter table public.books drop constraint if exists books_pattern_check;
alter table public.books add constraint books_pattern_check
  check (pattern in ('plain', 'linen', 'stripes', 'dots', 'checks', 'diamonds', 'waves'));
alter table public.book_settings add column if not exists pattern text;
alter table public.book_settings drop constraint if exists book_settings_cover_check;
alter table public.book_settings add constraint book_settings_cover_check
  check (cover is null or cover in ('red', 'orange', 'yellow', 'green', 'sky', 'indigo', 'violet', 'white', 'blue', 'amber', 'brown', 'black'));
alter table public.book_settings drop constraint if exists book_settings_pattern_check;
alter table public.book_settings add constraint book_settings_pattern_check
  check (pattern is null or pattern in ('plain', 'linen', 'stripes', 'dots', 'checks', 'diamonds', 'waves'));

-- 5. The shelves. code: only the first two have one, so that the app knows where a book with no shelf goes.
create table if not exists public.book_shelves (
  id         bigint generated always as identity primary key,
  code       text unique check (code is null or code ~ '^[a-z0-9_-]{1,40}$'),
  title      text not null check (length(btrim(title)) between 1 and 80),
  title_ur   text check (title_ur is null or length(title_ur) <= 120),
  title_it   text check (title_it is null or length(title_it) <= 120),
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
insert into public.book_shelves (code, title, title_ur, title_it, sort_order) values
  ('collections', 'Collections', 'مجموعے',       'Raccolte',     10),
  ('whole-books', 'Whole books', 'مکمل کتابیں',  'Libri interi', 20)
on conflict (code) do nothing;
alter table public.books add column if not exists shelf_id bigint references public.book_shelves(id) on delete set null;
alter table public.book_settings add column if not exists shelf_id bigint references public.book_shelves(id) on delete set null;

-- Who reads and who writes: everyone signed in reads, Admins write; nobody signed out.
alter table public.book_settings enable row level security;
alter table public.book_left_out enable row level security;
alter table public.book_shelves enable row level security;
drop policy if exists "book_settings_read" on public.book_settings;
create policy "book_settings_read" on public.book_settings for select to authenticated using (true);
drop policy if exists "book_settings_admin" on public.book_settings;
create policy "book_settings_admin" on public.book_settings for all to authenticated
  using (public.current_role_is('admin')) with check (public.current_role_is('admin'));
drop policy if exists "book_left_out_read" on public.book_left_out;
create policy "book_left_out_read" on public.book_left_out for select to authenticated using (true);
drop policy if exists "book_left_out_admin" on public.book_left_out;
create policy "book_left_out_admin" on public.book_left_out for all to authenticated
  using (public.current_role_is('admin')) with check (public.current_role_is('admin'));
drop policy if exists "book_shelves_read" on public.book_shelves;
create policy "book_shelves_read" on public.book_shelves for select to authenticated using (true);
drop policy if exists "book_shelves_admin" on public.book_shelves;
create policy "book_shelves_admin" on public.book_shelves for all to authenticated
  using (public.current_role_is('admin')) with check (public.current_role_is('admin'));
grant select, insert, update, delete on public.book_settings, public.book_left_out, public.book_shelves to authenticated;
revoke all on public.book_settings, public.book_left_out, public.book_shelves from anon;

-- 6. The titles of the four Collections.
insert into public.book_settings (code, title_ur, title_it) values
  ('linkups',      'رابطے',                     'Collegamenti'),
  ('meditations',  'دھیان و گیان',              'Meditazioni'),
  ('early-stories', 'ابتدائی دور کی کہانیاں',   'Storie dei primi tempi'),
  ('word-of-life', 'کلامِ حیات',                'Parola di vita')
on conflict (code) do nothing;
update public.book_settings s set title_ur = coalesce(s.title_ur, v.ur), title_it = coalesce(s.title_it, v.it)
  from (values ('linkups', 'رابطے', 'Collegamenti'), ('meditations', 'دھیان و گیان', 'Meditazioni'),
               ('early-stories', 'ابتدائی دور کی کہانیاں', 'Storie dei primi tempi'), ('word-of-life', 'کلامِ حیات', 'Parola di vita')) as v(code, ur, it)
 where s.code = v.code and (s.title_ur is null or s.title_it is null);

-- The titles of the eight Whole books of 2026-11-28 (found by their English title).
update public.books b set title_ur = coalesce(b.title_ur, v.ur), title_it = coalesce(b.title_it, v.it), updated_at = now()
  from (values
    ('The Little Flame',             'ننھا شعلہ',                          'La fiammella'),
    ('Vices and Virtues',            'بُرائیاں اور نیکیاں',                'Vizi e virtù'),
    ('Spiritual Writings',           'روحانی تحریریں',                     'Scritti spirituali'),
    ('Meditations, Book B',          'دھیان و گیان، کتاب ب',               'Meditazioni, libro B'),
    ('The Family Renewed by Love',   'محبت سے تجدید شدہ خاندان',           'La famiglia rinnovata dall''amore'),
    ('Rosarium Virginis Mariae',     'مقدسہ کنواری مریم کی روزری',         'Rosarium Virginis Mariae'),
    ('The Book on the Word of Life', 'کلامِ حیات پر کتاب',                 'Il libro sulla Parola di vita'),
    ('Words of Life 2001–2003',      'کلامِ حیات ۲۰۰۱–۲۰۰۳',               'Parole di vita 2001–2003')
  ) as v(title, ur, it)
 where b.title = v.title and (b.title_ur is null or b.title_it is null);

notify pgrst, 'reload schema';

-- Check: every row true.
select 1 as n, 'Every book can have an Italian title' as item,
       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'books' and column_name = 'title_it') as ok
union all select 2, 'The Collections and the shelves can be changed by Admins, and read by everyone signed in',
       (select count(*) = 6 from pg_policies where schemaname = 'public' and tablename in ('book_settings', 'book_left_out', 'book_shelves'))
       and (select bool_and(relrowsecurity) from pg_class where oid in ('public.book_settings'::regclass, 'public.book_left_out'::regclass, 'public.book_shelves'::regclass))
       and not has_table_privilege('anon', 'public.book_settings', 'select')
       and not has_table_privilege('anon', 'public.book_shelves', 'select')
union all select 3, 'The four Collections have their Urdu and Italian titles',
       (select count(*) = 4 from public.book_settings where code in ('linkups', 'meditations', 'early-stories', 'word-of-life') and title_ur is not null and title_it is not null)
union all select 4, 'The eight Whole books have their Urdu and Italian titles',
       (select count(*) = 8 from public.books where title_ur is not null and title_it is not null
          and title in ('The Little Flame', 'Vices and Virtues', 'Spiritual Writings', 'Meditations, Book B', 'The Family Renewed by Love',
                        'Rosarium Virginis Mariae', 'The Book on the Word of Life', 'Words of Life 2001–2003'))
union all select 5, 'A cover can have twelve colours and seven patterns',
       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'books' and column_name = 'pattern')
       and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'book_settings' and column_name = 'pattern')
       and (select pg_get_constraintdef(oid) like '%indigo%' from pg_constraint where conname = 'books_cover_check')
union all select 6, 'There are shelves, and the first two are Collections and Whole books',
       (select count(*) = 2 from public.book_shelves where code in ('collections', 'whole-books'))
       and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'books' and column_name = 'shelf_id')
       and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'book_settings' and column_name = 'shelf_id')
order by n;
