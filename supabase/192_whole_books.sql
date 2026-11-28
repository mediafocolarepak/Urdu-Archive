-- 192: whole books (Owner's decision, 2026-11-28: "Sì, procedi"). Books has two rows: the Collections of today (automatic,
-- js/books.js BOOKS) and the Books, chosen by an Admin. A book is a list of documents in order: one document for a book
-- kept whole in the archive (La fiammella), several for a book kept in parts (the themes of the book on the Word).
-- The reader cuts the text into pages by itself; the chapters are marked by a person, on the line where one begins.
--   1. books: title, Urdu title, author, a line about it, the colour of the cover. Read by everyone signed in; written by Admins.
--   2. book_items: the documents of a book, in order. Same rules. What a reader may open is still decided by documents.
--   3. book_chapters: a line of a document where a chapter begins, and its title. Admins and Coordinators mark them.
--      The line is kept by its words and by which time those words come (the same line, "Experiences", can come often),
--      so that a correction of the text elsewhere does not move it.
--   4. book_bookmarks (162) also keeps a page of a whole book: "p<document>-<line>".
-- Run AFTER the code of the same pull request is live (it works with and without this file). Safe to run again.

create table if not exists public.books (
  id         bigint generated always as identity primary key,
  title      text not null check (length(btrim(title)) between 1 and 120),
  title_ur   text check (title_ur is null or length(title_ur) <= 200),
  author     text check (author is null or length(author) <= 120),
  about      text check (about is null or length(about) <= 600),
  cover      text not null default 'blue' check (cover in ('blue', 'green', 'red', 'amber')),
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);

create table if not exists public.book_items (
  book_id     bigint  not null references public.books(id) on delete cascade,
  document_id integer not null references public.documents(document_id) on delete cascade,
  position    integer not null default 0,
  primary key (book_id, document_id)
);

create table if not exists public.book_chapters (
  id          bigint generated always as identity primary key,
  book_id     bigint  not null references public.books(id) on delete cascade,
  document_id integer not null references public.documents(document_id) on delete cascade,
  line_text   text    not null check (length(line_text) between 1 and 500),
  occurrence  integer not null default 1 check (occurrence between 1 and 1000),
  title       text    not null check (length(btrim(title)) between 1 and 200),
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid(),
  unique (book_id, document_id, line_text, occurrence)
);

alter table public.books enable row level security;
alter table public.book_items enable row level security;
alter table public.book_chapters enable row level security;

drop policy if exists "books_read" on public.books;
create policy "books_read" on public.books for select to authenticated using (true);
drop policy if exists "books_admin" on public.books;
create policy "books_admin" on public.books for all to authenticated
  using (public.current_role_is('admin')) with check (public.current_role_is('admin'));

drop policy if exists "book_items_read" on public.book_items;
create policy "book_items_read" on public.book_items for select to authenticated using (true);
drop policy if exists "book_items_admin" on public.book_items;
create policy "book_items_admin" on public.book_items for all to authenticated
  using (public.current_role_is('admin')) with check (public.current_role_is('admin'));

drop policy if exists "book_chapters_read" on public.book_chapters;
create policy "book_chapters_read" on public.book_chapters for select to authenticated using (true);
drop policy if exists "book_chapters_team" on public.book_chapters;
create policy "book_chapters_team" on public.book_chapters for all to authenticated
  using (public.current_role_is('coordinator')) with check (public.current_role_is('coordinator'));

grant select, insert, update, delete on public.books, public.book_items, public.book_chapters to authenticated;
revoke all on public.books, public.book_items, public.book_chapters from anon;

-- The bookmark of a whole book: the page that begins at line <line> of document <document>.
alter table public.book_bookmarks drop constraint if exists book_bookmarks_item_key_check;
alter table public.book_bookmarks add constraint book_bookmarks_item_key_check
  check (item_key ~ '^([wd][0-9]+|p[0-9]+-[0-9]+)$');

notify pgrst, 'reload schema';

-- Check: every row true.
select 1 as n, 'The three tables of the books are there' as item,
       (select count(*) = 3 from information_schema.tables where table_schema = 'public' and table_name in ('books', 'book_items', 'book_chapters')) as ok
union all select 2, 'They are closed to whoever is not signed in, and have their rules',
       (select bool_and(c.relrowsecurity) from pg_class c where c.oid in ('public.books'::regclass, 'public.book_items'::regclass, 'public.book_chapters'::regclass))
       and (select count(*) = 6 from pg_policies where schemaname = 'public' and tablename in ('books', 'book_items', 'book_chapters'))
       and not has_table_privilege('anon', 'public.books', 'select')
union all select 3, 'Only Admins make books; Admins and Coordinators mark chapters',
       exists (select 1 from pg_policies where tablename = 'books' and policyname = 'books_admin' and qual like '%admin%')
       and exists (select 1 from pg_policies where tablename = 'book_chapters' and policyname = 'book_chapters_team' and qual like '%coordinator%')
union all select 4, 'A bookmark can keep a page of a whole book',
       exists (select 1 from pg_constraint where conname = 'book_bookmarks_item_key_check' and pg_get_constraintdef(oid) like '%p[0-9]+-[0-9]+%')
order by n;
