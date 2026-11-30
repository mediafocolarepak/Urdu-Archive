-- 194: the Word of Life on Home and on the landing page, chosen month by month (Owner's request, 2026-11-30:
-- "a function, at least for Coordinators and Admins, to change the Word of Life every month").
--   1. A new table, word_of_life_months: for a month (YYYY-MM), the Urdu document to show. One document per month.
--      Coordinators and Admins see the choices, choose, change and take a choice away. Nobody else reads it.
--      Who chose and when is written by the database itself.
--   2. public_word_of_life() (from 149), used by Home and by the landing page, now shows the document chosen for this
--      month when it can be shown: Urdu, not deleted, not reserved, published, with a typed text. Otherwise it does
--      as before: the Urdu Word of Life of the latest month that has a text.
--      "This month" is now counted in Pakistan time (Asia/Karachi): a new month starts at midnight in Pakistan.
--   3. A new guide, "The Word of Life on the home page" (word-of-life_en, word-of-life_it), for Coordinators and Admins.
--      The Urdu guide is in 195.
-- Run AFTER the code of the same pull request is live (the app works without it, and says "This is not ready yet."
-- if someone tries to choose before). Safe to run again.
-- To take it away: drop table public.word_of_life_months cascade; drop function public.word_of_life_months_stamp();
--   run 149 again for the old function; delete from public.help_pages where guide_key = 'word-of-life';

-- ============================================================================
-- 1. The choices
-- ============================================================================
create table if not exists public.word_of_life_months (
  month text primary key check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  document_id integer not null references public.documents(document_id) on delete cascade,
  chosen_by uuid references auth.users(id) on delete set null,
  chosen_at timestamptz not null default now()
);

create or replace function public.word_of_life_months_stamp()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.chosen_by := auth.uid();
  new.chosen_at := now();
  return new;
end $$;

drop trigger if exists word_of_life_months_stamp on public.word_of_life_months;
create trigger word_of_life_months_stamp before insert or update on public.word_of_life_months
  for each row execute function public.word_of_life_months_stamp();

alter table public.word_of_life_months enable row level security;
revoke all on public.word_of_life_months from anon, public;
grant select, insert, update, delete on public.word_of_life_months to authenticated;

drop policy if exists word_of_life_months_read on public.word_of_life_months;
create policy word_of_life_months_read on public.word_of_life_months
  for select to authenticated using (public.current_role_is('coordinator'));

-- Only an Urdu document that is still in the archive can be chosen.
drop policy if exists word_of_life_months_add on public.word_of_life_months;
create policy word_of_life_months_add on public.word_of_life_months
  for insert to authenticated with check (
    public.current_role_is('coordinator')
    and exists (select 1 from public.documents d
                 where d.document_id = word_of_life_months.document_id and d.language = 'URD' and d.deleted_at is null));

drop policy if exists word_of_life_months_change on public.word_of_life_months;
create policy word_of_life_months_change on public.word_of_life_months
  for update to authenticated using (public.current_role_is('coordinator')) with check (
    public.current_role_is('coordinator')
    and exists (select 1 from public.documents d
                 where d.document_id = word_of_life_months.document_id and d.language = 'URD' and d.deleted_at is null));

drop policy if exists word_of_life_months_remove on public.word_of_life_months;
create policy word_of_life_months_remove on public.word_of_life_months
  for delete to authenticated using (public.current_role_is('coordinator'));

-- ============================================================================
-- 2. What Home and the landing page show
-- ============================================================================
create or replace function public.public_word_of_life()
returns table (document_id integer, month text, ur_title text, en_title text, original_title text, title text,
               language text, body text)
language sql
stable
security definer
set search_path = public
as $$
  with now_m as (select to_char(now() at time zone 'Asia/Karachi', 'YYYY-MM') as m),
  shown as (
    -- First: the document chosen for this month.
    select d.document_id, d.work_id, d.ur_title, d.en_title, d.original_title, d.title, d.language, d.is_preferred,
           c.month as m, 0 as pick
    from public.word_of_life_months c
    join public.documents d on d.document_id = c.document_id
    cross join now_m
    where c.month = now_m.m
      and d.language = 'URD'
      and d.deleted_at is null
      and d.access_level <> 'reserved'
      and (d.workflow_status is null or d.workflow_status not in ('proposed', 'revision', 'pending_publish', 'removed'))
    union all
    -- Else, as in 149: the Urdu Word of Life of the latest month up to now that has a text.
    select d.document_id, d.work_id, d.ur_title, d.en_title, d.original_title, d.title, d.language, d.is_preferred,
           substr(d.ref_period, 1, 7), 1
    from public.documents d
    cross join now_m
    where d.category = 'Wol'
      and d.language = 'URD'
      and d.deleted_at is null
      and d.access_level <> 'reserved'
      and (d.workflow_status is null or d.workflow_status not in ('proposed', 'revision', 'pending_publish', 'removed'))
      and d.ref_period ~ '^\d{4}-\d{2}'
      and substr(d.ref_period, 1, 7) <= now_m.m
  )
  select w.document_id, w.m,
         w.ur_title,
         coalesce(nullif(btrim(w.en_title), ''),
                  (select s.en_title from public.documents s
                    where s.work_id = w.work_id and s.document_id <> w.document_id and s.deleted_at is null
                      and nullif(btrim(s.en_title), '') is not null and s.en_title !~ '[؀-ۿ]'
                    order by (s.language = 'ENG') desc, s.document_id limit 1)),
         w.original_title, w.title, w.language, t.body
  from shown w join public.document_texts t on t.document_id = w.document_id
  where length(coalesce(t.body, '')) > 0
  order by w.pick, w.m desc, w.is_preferred desc nulls last, w.document_id
  limit 1;
$$;

revoke all on function public.public_word_of_life() from public;
grant execute on function public.public_word_of_life() to anon, authenticated;

-- ============================================================================
-- 3. The guide
-- ============================================================================
insert into public.help_pages (slug, guide_key, language, role, title, summary, section, audience, html_content, sort_order, updated_at, updated_by_email)
values ('word-of-life_en', 'word-of-life', 'en', null, 'The Word of Life on the home page', 'Choose the Word of Life of each month', 'run', array['coordinator'], $help_guide$<p class="lead">Everyone sees a Word of Life at the top of Home. Visitors see it on the first page, before they sign in. Here you choose which one, month by month.</p>
<p>Open <b>My work → Word of Life on Home</b>.</p>
<h2>Shown now</h2>
<p>The Word of Life that people see today, and why: <b>Chosen</b> by a Coordinator or an Admin, or <b>Automatic</b>. Press <b>Read it</b> to see it as they see it.</p>
<h2>Month by month</h2>
<p>This month and the next ones. For each month:</p>
<ul>
<li><b>Choose</b>: find the Urdu text by its number or by words of its title, then press <b>Show this one</b>.</li>
<li><b>Change</b>: choose another one.</li>
<li><b>Back to automatic</b>: the app chooses again by itself.</li>
</ul>
<p>You can choose the coming months in advance. A new month starts at midnight, Pakistan time.</p>
<h2>Automatic</h2>
<p>When nobody has chosen, the app shows the Urdu Word of Life of the latest month that has a typed text.</p>
<h2>What can be shown</h2>
<p>An Urdu document with a typed text, published, not reserved and not deleted. If the chosen one can no longer be shown, the app goes back to automatic by itself.</p>$help_guide$, 249, now(), 'migration 194')
on conflict (slug) do nothing;

insert into public.help_pages (slug, guide_key, language, role, title, summary, section, audience, html_content, sort_order, updated_at, updated_by_email)
values ('word-of-life_it', 'word-of-life', 'it', null, 'La Parola di vita della pagina iniziale', 'Scegliere la Parola di vita di ogni mese', 'run', array['coordinator'], $help_guide$<p class="lead">Tutti vedono una Parola di vita in cima alla Home. Chi non è ancora entrato la vede nella prima pagina, prima di <b>Sign in</b>. Qui scegli quale, mese per mese.</p>
<p>Apri <b>My work → Word of Life on Home</b>.</p>
<h2>Shown now</h2>
<p>La Parola di vita che le persone vedono oggi, e perché: <b>Chosen</b>, scelta da un Coordinator o da un Admin, oppure <b>Automatic</b>. Premi <b>Read it</b> per vederla come la vedono loro.</p>
<h2>Month by month</h2>
<p>Questo mese e i prossimi. Per ogni mese:</p>
<ul>
<li><b>Choose</b>: cerca il testo urdu con il suo numero o con parole del titolo, poi premi <b>Show this one</b>.</li>
<li><b>Change</b>: scegline un altro.</li>
<li><b>Back to automatic</b>: l'app torna a scegliere da sola.</li>
</ul>
<p>Puoi scegliere in anticipo i mesi che vengono. Un mese nuovo comincia a mezzanotte, ora del Pakistan.</p>
<h2>Automatic</h2>
<p>Quando nessuno ha scelto, l'app mostra la Parola di vita in urdu dell'ultimo mese che ha il testo battuto.</p>
<h2>What can be shown</h2>
<p>Un documento urdu con il testo battuto, pubblicato, non riservato e non cancellato. Se quello scelto non si può più mostrare, l'app torna da sola alla scelta automatica.</p>$help_guide$, 249, now(), 'migration 194')
on conflict (slug) do nothing;

notify pgrst, 'reload schema';

-- Check: every row true.
select 1 as n, 'The table of the chosen months is there, with its rules switched on' as item,
       exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'word_of_life_months' and rowsecurity) as ok
union all select 2, 'Only Coordinators and Admins read and choose (4 rules)',
       (select count(*) = 4 from pg_policies where schemaname = 'public' and tablename = 'word_of_life_months'
          and policyname like 'word_of_life_months_%' and strpos(coalesce(qual, '') || coalesce(with_check, ''), 'current_role_is') > 0)
union all select 3, 'Visitors cannot read the choices',
       not has_table_privilege('anon', 'public.word_of_life_months', 'select')
union all select 4, 'Home and the landing page look at the chosen month first',
       (select strpos(prosrc, 'word_of_life_months') > 0 and strpos(prosrc, 'Asia/Karachi') > 0
          from pg_proc where proname = 'public_word_of_life' and pronamespace = 'public'::regnamespace)
union all select 5, 'Visitors still see a Word of Life',
       has_function_privilege('anon', 'public.public_word_of_life()', 'execute')
union all select 6, 'A Word of Life with its text is found today',
       (select count(*) = 1 and bool_and(length(body) > 0) from public.public_word_of_life())
union all select 7, 'The new guide, in English and Italian',
       (select count(*) = 2 from public.help_pages where guide_key = 'word-of-life' and language in ('en', 'it'))
order by n;
