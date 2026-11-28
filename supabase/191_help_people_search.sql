-- 191: the guides after the people search (PR #182, Owner's request 2026-11-28: "Sì, la guida"). Run after 189.
-- English and Italian. The Urdu guides stay as they are until the Owner asks for them.
--   1. "The Overview": Go to also finds a person by name (Admins and HR).
--   2. "Administer": Users has a search and a role menu, and opens on one person from Go to.
-- Changes only these sentences, and does nothing to a guide edited in the app in the same place. Safe to run again.

do $m$
declare c record;
begin
  for c in
    select * from (values
      ('overview_en',
        $g$write the name of a tool, <b>#1593</b> for a document, <b>task 51</b>, or words of a title. Then press Enter.</li>$g$,
        $g$write the name of a tool, <b>#1593</b> for a document, <b>task 51</b>, or words of a title. Admins and HR can also write at least 3 letters of a person's name. Then press Enter.</li>$g$),
      ('overview_it',
        $g$scrivi il nome di uno strumento, <b>#1593</b> per un documento, <b>task 51</b>, o parole di un titolo. Poi premi Invio.</li>$g$,
        $g$scrivi il nome di uno strumento, <b>#1593</b> per un documento, <b>task 51</b>, o parole di un titolo. Gli Admin e chi è in HR possono scrivere anche almeno 3 lettere del nome di una persona. Poi premi Invio.</li>$g$),
      ('administer_en',
        $g$<p><b>My work → Team → Users.</b> Change a role from the row.$g$,
        $g$<p><b>My work → Team → Users.</b> At the top, search a name, a phone or an email, or choose a role. A person found with <b>Go to…</b> opens alone: <b>Show everyone</b> brings back the list. Change a role from the row.$g$),
      ('administer_it',
        $g$<p><b>My work → Team → Users.</b> Cambia un ruolo dalla riga.$g$,
        $g$<p><b>My work → Team → Users.</b> In alto cerca un nome, un telefono o un'email, oppure scegli un ruolo. Una persona trovata con <b>Go to…</b> si apre da sola: <b>Show everyone</b> riporta tutta la lista. Cambia un ruolo dalla riga.$g$)
    ) as t(slug, was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 191'
     where h.slug = c.slug and strpos(h.html_content, c.was) > 0 and strpos(h.html_content, c.now_is) = 0;
  end loop;
end $m$;

-- Every row should say true. A false row means that sentence had been edited in the app: tell the developer.
select 1 as n, 'The Overview: Go to finds a person, in English' as item,
       (select count(*) = 1 from public.help_pages where slug = 'overview_en' and strpos(html_content, 'letters of a person''s name') > 0) as ok
union all select 2, 'The Overview: Go to finds a person, in Italian',
       (select count(*) = 1 from public.help_pages where slug = 'overview_it' and strpos(html_content, 'del nome di una persona') > 0)
union all select 3, 'Administer: the search in Users, in English',
       (select count(*) = 1 from public.help_pages where slug = 'administer_en' and strpos(html_content, 'search a name, a phone or an email') > 0)
union all select 4, 'Administer: the search in Users, in Italian',
       (select count(*) = 1 from public.help_pages where slug = 'administer_it' and strpos(html_content, 'cerca un nome, un telefono') > 0)
order by n;
