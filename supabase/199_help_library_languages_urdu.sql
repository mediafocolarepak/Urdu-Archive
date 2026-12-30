-- 199: the same as 198, in Urdu (Owner's decision, 2026-12-30). The Urdu guide stays a draft until an Urdu reader checks it.
--
-- Changes three sentences of "find-read" in Urdu: all the languages are shown at first, Only Urdu shows the Urdu texts
-- alone, and what to press when a document is not found. Written with the Focolare Urdu style guide, in the words the
-- guide already uses (متن, فلٹر, یوزر, آپریٹر), button names in Latin letters.
--
-- Run after 198. Safe to run again. A sentence an Admin has changed in the app is left as it is.

do $m$
declare
  c record;
begin
  for c in select * from (values
      ('find-read_ur',
        $g$<p>یوزر اور آپریٹر کے لیے <b>Language</b> شروع سے Urdu پر ہوتی ہے۔ اگر کچھ نہ ملے تو پہلے یہ فلٹر دیکھیں۔ <b>Clear all search</b> سب کچھ نئے سرے سے شروع کرتا ہے۔</p>$g$,
        $g$<p>شروع میں <b>All languages</b> یعنی سب زبانوں کے متن نظر آتے ہیں؛ یوزر اور آپریٹر کے لیے اردو متن سب سے پہلے آتے ہیں۔ ہر دستاویز پر اس کی زبان لکھی ہوتی ہے۔ صرف اردو متن دیکھنے کے لیے تلاش کے خانے کے نیچے <b>Only Urdu</b> دبائیں۔ <b>Clear the search</b> سب کچھ نئے سرے سے شروع کرتا ہے۔</p>$g$),
      ('find-read_ur', $g$<b>Search</b> سے: Category$g$, $g$<b>More search options</b> سے: Category$g$),
      ('find-read_ur', $g$<li>ہو سکتا ہے کوئی فلٹر ابھی لگا ہو، اکثر <b>Language</b>۔</li>$g$,
        $g$<li>ہو سکتا ہے <b>Only Urdu</b> لگا ہو اور متن اطالوی یا انگریزی میں ہو: <b>All languages</b> دبائیں۔</li>
<li>ہو سکتا ہے کوئی اور فلٹر ابھی لگا ہو: <b>Clear the search</b> دبائیں۔</li>$g$)
    ) as t(slug, was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 199'
     where h.slug = c.slug and strpos(h.html_content, c.was) > 0 and strpos(h.html_content, c.now_is) = 0;
  end loop;
end $m$;

-- Check: every row true. A false row means that sentence had been edited in the app: tell the developer.
select 1 as n, 'The Urdu guide tells about All languages and Only Urdu' as item,
       (select count(*) = 1 from public.help_pages where slug = 'find-read_ur'
          and strpos(html_content, 'کے نیچے <b>Only Urdu</b>') > 0 and strpos(html_content, '<b>Language</b>') = 0) as ok
union all select 2, 'The Urdu guide names More search options and Clear the search, as in the app',
       (select count(*) = 1 from public.help_pages where slug = 'find-read_ur'
          and strpos(html_content, '<b>More search options</b> سے: Category') > 0 and strpos(html_content, 'Clear all search') = 0)
union all select 3, 'Who finds nothing is told, in Urdu, to press All languages',
       (select count(*) = 1 from public.help_pages where slug = 'find-read_ur' and strpos(html_content, '<b>All languages</b> دبائیں') > 0)
order by n;
