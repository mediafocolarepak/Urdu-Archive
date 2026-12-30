-- 198: the guide of the Library says that every language is shown (Owner's decision, 2026-12-30).
--
-- The Library no longer starts on Urdu for Users and Operators: a text that is only in Italian seemed not to exist.
-- Two buttons, All languages and Only Urdu, are always in sight at the top. This file changes three sentences of the
-- guide "find-read", in English and in Italian (the Urdu ones are in 199):
--   1. how the language of the list is chosen;
--   2. the name of the button that opens the other choices, More search options;
--   3. what to look at when a document is not found.
--
-- Run AFTER the code of the same pull request is live. Safe to run again. A sentence an Admin has changed in the app is
-- left as it is.

do $m$
declare
  c record;
begin
  for c in select * from (values
      ('find-read_en',
        $g$<p><b>Language</b> starts on Urdu for Users and Operators. If you find nothing, check that filter first. <b>Clear all search</b> starts again.</p>$g$,
        $g$<p>The Library shows <b>All languages</b>; for Users and Operators the Urdu texts come first. Each document says its language. To see only the Urdu texts, press <b>Only Urdu</b>, under the search box. <b>Clear the search</b> starts again.</p>$g$),
      ('find-read_en', $g$with <b>Search</b>: Category$g$, $g$with <b>More search options</b>: Category$g$),
      ('find-read_en', $g$<li>A filter may still be on, often <b>Language</b>.</li>$g$,
        $g$<li><b>Only Urdu</b> may be on, and the text may be in Italian or English: press <b>All languages</b>.</li>
<li>Another choice may still be on: press <b>Clear the search</b>.</li>$g$),
      ('find-read_it',
        $g$<p><b>Language</b> parte su Urdu per User e Operatori. Se non trovi nulla, controlla prima questo filtro. <b>Clear all search</b> ricomincia da capo.</p>$g$,
        $g$<p>La Library mostra <b>All languages</b>, cioè tutte le lingue; per User e Operatori i testi in urdu vengono per primi. Ogni documento dice la sua lingua. Per vedere solo i testi in urdu premi <b>Only Urdu</b>, sotto la casella di ricerca. <b>Clear the search</b> ricomincia da capo.</p>$g$),
      ('find-read_it', $g$con <b>Search</b>: Category$g$, $g$con <b>More search options</b>: Category$g$),
      ('find-read_it', $g$<li>Può essere rimasto attivo un filtro, spesso <b>Language</b>.</li>$g$,
        $g$<li>Può essere attivo <b>Only Urdu</b>, e il testo può essere in italiano o in inglese: premi <b>All languages</b>.</li>
<li>Può essere rimasta attiva un'altra scelta: premi <b>Clear the search</b>.</li>$g$)
    ) as t(slug, was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 198'
     where h.slug = c.slug and strpos(h.html_content, c.was) > 0 and strpos(h.html_content, c.now_is) = 0;
  end loop;
end $m$;

-- Check: every row true. A false row means that sentence had been edited in the app: tell the developer.
select 1 as n, 'The guide tells about All languages and Only Urdu' as item,
       (select count(*) = 2 from public.help_pages where slug in ('find-read_en', 'find-read_it')
          and strpos(html_content, '<b>Only Urdu</b>, ') > 0 and strpos(html_content, '<b>Language</b>') = 0) as ok
union all select 2, 'The guide names More search options and Clear the search, as in the app',
       (select count(*) = 2 from public.help_pages where slug in ('find-read_en', 'find-read_it')
          and strpos(html_content, '<b>More search options</b>: Category') > 0 and strpos(html_content, 'Clear all search') = 0)
union all select 3, 'Who finds nothing is told to press All languages',
       (select count(*) = 2 from public.help_pages where slug in ('find-read_en', 'find-read_it')
          and strpos(html_content, '<b>All languages</b>.</li>') > 0)
order by n;
