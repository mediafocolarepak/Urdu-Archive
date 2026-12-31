-- 204: Find work to do, one more search: "Texts to look for" (Owner's request, 2026-12-31).
-- The documents without a typed text are to be looked for in the local and paper archives, and this takes time. The new list
-- says for each one what is there now (a PDF or nothing) and where to look: the issue and page of Hayat, or the name of the
-- InPage file. Admins and the people of Formation can ask for it whenever they need it, print it and download it for Excel.
--   1. find_texts_to_look_for(): the list. It only reads, with the rights of whoever asks.
--   2. find_work_allowed(): also everyone in Formation, not only the leads. They see the lists; tasks stay with Coordinators.
--   3. The guide "Find work to do" says so, in English and Italian (for the team's tools Urdu is not needed). A sentence that was
--      edited in the app is left as it is.
-- No table changes, no document changes. Run it when the code of the same pull request is live. Safe to run again.

create or replace function public.find_work_allowed()
returns boolean language sql stable security invoker set search_path = public as $$
  select public.current_role_is('coordinator')
      or exists (select 1 from public.department_members m
                 where m.user_id = auth.uid() and (m.is_lead or m.department_code = 'FORM'));
$$;

-- The note: "1|..." a PDF is there, "0|..." nothing is there; after the bar, where to look (empty: only title and date).
create or replace function public.find_texts_to_look_for(p_language text default null, p_category text default null)
returns table (document_id integer, work_id bigint, language text, category text, ref_date date, ref_period text,
               en_title text, ur_title text, it_title text, original_title text, title text, author text, source text,
               pages integer, char_count integer, languages text[], note text, task_id bigint, task_status text)
language sql stable security invoker set search_path = public as $$
  with d as (
    select x.document_id, x.has_pdf,
           btrim(coalesce(nullif(btrim(o.original_inp_file_name), ''), nullif(btrim(o.renamed_inp_file_name), ''), '')) as inp
    from public.find_work_docs() x join public.documents o on o.document_id = x.document_id
    where not x.has_text
      and (p_language is null or x.language = p_language)
      and (p_category is null or x.category = p_category)),
  n as (
    select d.document_id, case when d.has_pdf then '1|' else '0|' end || case
        when h.m is not null then 'Hayat ' || h.m[1] || case when h.m[2] <> '' then ', page ' || h.m[2] else '' end
        when d.inp <> '' then 'InPage file: ' || d.inp
        else '' end as note
    from d left join lateral (select regexp_match(d.inp, '^Hayat\W*(\d{4}-\d{2})\s*p?\.?\s*(\d*)', 'i') as m) h on true)
  select * from public.find_work_rows(array(select n.document_id from n order by n.document_id), array(select n.note from n order by n.document_id));
$$;
revoke all on function public.find_texts_to_look_for(text, text) from public, anon;
grant execute on function public.find_texts_to_look_for(text, text) to authenticated;

-- The guide.
do $m$
declare c record;
begin
  for c in
    select * from (values
      ('find-work_en', $g$<tr><td>Text not yet reread</td>$g$, $g$<tr><td>Texts to look for</td><td>Documents without a typed text, to look for in the local and paper archives. The list says what is there now and where to look: the issue and page of Hayat, or the name of the InPage file. The printed sheet has a column to mark what you find</td></tr><tr><td>Text not yet reread</td>$g$),
      ('find-work_it', $g$<tr><td>Text not yet reread</td>$g$, $g$<tr><td>Texts to look for</td><td>Documenti senza testo battuto, da cercare negli archivi locali e cartacei. L'elenco dice che cosa c'è ora e dove guardare: il numero e la pagina di Hayat, o il nome del file InPage. Il foglio stampato ha una colonna per segnare ciò che trovi</td></tr><tr><td>Text not yet reread</td>$g$),
      ('find-work_en', $g$Department leads: <b>My work → Find work to do</b>.$g$, $g$Department leads and the people of Formation: <b>My work → Find work to do</b>.$g$),
      ('find-work_it', $g$Responsabili di un dipartimento: <b>My work → Find work to do</b>.$g$, $g$Responsabili di un dipartimento e persone di Formation: <b>My work → Find work to do</b>.$g$),
      ('find-work_en', $g$Department leads see the lists and ask a Coordinator for the tasks.$g$, $g$Department leads and the people of Formation see the lists and ask a Coordinator for the tasks.$g$),
      ('find-work_it', $g$I responsabili vedono gli elenchi e chiedono i task a un Coordinator.$g$, $g$I responsabili e le persone di Formation vedono gli elenchi e chiedono i task a un Coordinator.$g$)
    ) as t(slug, was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 204'
     where h.slug = c.slug and strpos(h.html_content, c.was) > 0 and strpos(h.html_content, c.now_is) = 0;
  end loop;
end $m$;
update public.help_pages set audience = array_append(audience, 'dept:FORM')
 where guide_key = 'find-work' and audience is not null and not ('dept:FORM' = any (audience));

notify pgrst, 'reload schema';

-- Check: every row true. (Row 4 or 5 false: a sentence of the guide had been edited in the app: tell the developer.)
select 1 as n, 'The list of the texts to look for is there, and only reads' as item,
       exists (select 1 from pg_proc where oid = 'public.find_texts_to_look_for(text, text)'::regprocedure and not prosecdef and provolatile = 's') as ok
union all select 2, 'Only for people signed in',
       has_function_privilege('authenticated', 'public.find_texts_to_look_for(text, text)', 'execute')
       and not has_function_privilege('anon', 'public.find_texts_to_look_for(text, text)', 'execute')
union all select 3, 'The people of Formation can open Find work to do',
       (select prosrc ~ 'FORM' from pg_proc where oid = 'public.find_work_allowed()'::regprocedure)
union all select 4, 'The guide explains the new list, in English and Italian',
       (select count(*) = 2 from public.help_pages where guide_key = 'find-work' and language in ('en', 'it') and strpos(html_content, '<td>Texts to look for</td>') > 0)
union all select 5, 'The guide names the people of Formation, and they can read it',
       (select count(*) = 2 from public.help_pages where guide_key = 'find-work' and language in ('en', 'it')
          and (strpos(html_content, 'people of Formation') > 0 or strpos(html_content, 'persone di Formation') > 0) and 'dept:FORM' = any (audience))
order by n;
