-- 202: the same sentences as 201 in the Urdu guides (restyling, phase 5, 2026-12-31).
-- Drafts stay drafts. Run AFTER the code of the same pull request is live.
-- Changes only these sentences, and does nothing where a sentence has been edited in the app. Safe to run again.

do $m$
declare c record;
begin
  for c in
    select * from (values
      ('overview_ur', $g$ہر خانہ وہ جگہ کھولتا ہے جہاں یہ کام ہوتا ہے۔$g$, $g$ہر سطر وہ جگہ کھولتی ہے جہاں یہ کام ہوتا ہے۔$g$),
      ('overview_ur', $g$جب سب سے پرانا 7 دن سے زیادہ انتظار کرے تو خانہ سرخ ہو جاتا ہے۔$g$, $g$جو 7 دن سے زیادہ منتظر ہو وہ سب سے اوپر آتا ہے، سرخ نشان کے ساتھ۔$g$),
      ('role-admin_ur', $g$ہر خانہ وہ جگہ کھولتا ہے جہاں یہ کام ہوتا ہے۔$g$, $g$ہر سطر وہ جگہ کھولتی ہے جہاں یہ کام ہوتا ہے۔$g$),
      ('role-coordinator_ur', $g$ہر خانہ وہ جگہ کھولتا ہے جہاں یہ کام ہوتا ہے۔$g$, $g$ہر سطر وہ جگہ کھولتی ہے جہاں یہ کام ہوتا ہے۔$g$)
    ) as t(slug, was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 202'
     where h.slug = c.slug and strpos(h.html_content, c.was) > 0 and strpos(h.html_content, c.now_is) = 0;
  end loop;
end $m$;

-- Check: every row true. A false row means that sentence had been edited in the app: tell the developer.
select t.n, t.item, exists (select 1 from public.help_pages h where h.slug = t.slug and strpos(h.html_content, t.now_is) > 0) as ok
from (values
  (1, 'overview_ur', 'The guide overview_ur says what the screen shows (1)', $g$ہر سطر وہ جگہ کھولتی ہے جہاں یہ کام ہوتا ہے۔$g$),
  (2, 'overview_ur', 'The guide overview_ur says what the screen shows (2)', $g$جو 7 دن سے زیادہ منتظر ہو وہ سب سے اوپر آتا ہے، سرخ نشان کے ساتھ۔$g$),
  (3, 'role-admin_ur', 'The guide role-admin_ur says what the screen shows (3)', $g$ہر سطر وہ جگہ کھولتی ہے جہاں یہ کام ہوتا ہے۔$g$),
  (4, 'role-coordinator_ur', 'The guide role-coordinator_ur says what the screen shows (4)', $g$ہر سطر وہ جگہ کھولتی ہے جہاں یہ کام ہوتا ہے۔$g$)
) as t(n, slug, item, now_is)
order by t.n;
