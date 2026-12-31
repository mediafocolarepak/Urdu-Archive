-- 211: the same corrections as 210 in the Urdu guides (restyling, phase 6, 2026-12-31).
-- Almost only names of buttons, which stay in Latin letters. Drafts stay drafts. Run after 210.
-- Changes only these sentences, and does nothing where a sentence has been edited in the app. Safe to run again.

do $m$
declare c record;
begin
  for c in
    select * from (values
      ('find-read_ur', $g$کوآرڈینیٹرز اور ایڈمن کے لیے اس کا نام <b>Dashboard</b> ہے۔$g$, $g$کوآرڈینیٹرز اور ایڈمن کو یہ وہاں <b>Library</b> کے نام سے ملتا ہے۔$g$),
      ('find-read_ur', $g$<b>Read (large print)</b>: صرف متن$g$, $g$<b>Read</b>: صرف متن$g$),
      ('find-read_ur', $g$<b>Audio and video only</b> کا بٹن$g$, $g$<b>To listen or watch</b> کا بٹن$g$),
      ('find-read_ur', $g$سائن اِن ہونے پر <b>My Space</b> میں$g$, $g$سائن اِن ہونے پر <b>My Profile</b> میں$g$),
      ('find-read_ur', $g$والوں کا شکریہ My Space میں$g$, $g$والوں کا شکریہ My Profile میں$g$),
      ('read-aloud_ur', $g$<b>My Space</b> میں آپ انہیں$g$, $g$<b>My Profile</b> میں آپ انہیں$g$),
      ('talk-team_ur', $g$آپ اسے <b>My Space</b> میں دیکھتے ہیں۔$g$, $g$آپ اسے <b>My Profile</b> میں دیکھتے ہیں۔$g$),
      ('propose_ur', $g$کوآرڈینیٹرز اور ایڈمن کے لیے Dashboard میں$g$, $g$کوآرڈینیٹرز اور ایڈمن کے لیے Library میں$g$),
      ('propose_ur', $g$<b>My Space</b>$g$, $g$<b>My Profile</b>$g$),
      ('dept-reward_ur', $g$جنہوں نے My Space میں رضامندی دی$g$, $g$جنہوں نے My Profile میں رضامندی دی$g$),
      ('formation-paths_ur', $g$<b>My Profile → My Certificates</b> میں$g$, $g$<b>My Profile</b> میں$g$)
    ) as t(slug, was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 211'
     where h.slug = c.slug and strpos(h.html_content, c.was) > 0 and strpos(h.html_content, c.now_is) = 0;
  end loop;
end $m$;

-- Check: every row true. A false row means that sentence had been edited in the app: tell the developer.
select t.n, t.item, exists (select 1 from public.help_pages h where h.slug = t.slug and strpos(h.html_content, t.now_is) > 0) as ok
from (values
  (1, 'find-read_ur', 'The guide find-read_ur says what the screen shows (1)', $g$کوآرڈینیٹرز اور ایڈمن کو یہ وہاں <b>Library</b> کے نام سے ملتا ہے۔$g$),
  (2, 'find-read_ur', 'The guide find-read_ur says what the screen shows (2)', $g$<b>Read</b>: صرف متن$g$),
  (3, 'find-read_ur', 'The guide find-read_ur says what the screen shows (3)', $g$<b>To listen or watch</b> کا بٹن$g$),
  (4, 'find-read_ur', 'The guide find-read_ur says what the screen shows (4)', $g$سائن اِن ہونے پر <b>My Profile</b> میں$g$),
  (5, 'find-read_ur', 'The guide find-read_ur says what the screen shows (5)', $g$والوں کا شکریہ My Profile میں$g$),
  (6, 'read-aloud_ur', 'The guide read-aloud_ur says what the screen shows (6)', $g$<b>My Profile</b> میں آپ انہیں$g$),
  (7, 'talk-team_ur', 'The guide talk-team_ur says what the screen shows (7)', $g$آپ اسے <b>My Profile</b> میں دیکھتے ہیں۔$g$),
  (8, 'propose_ur', 'The guide propose_ur says what the screen shows (8)', $g$کوآرڈینیٹرز اور ایڈمن کے لیے Library میں$g$),
  (9, 'propose_ur', 'The guide propose_ur says what the screen shows (9)', $g$<b>My Profile</b>$g$),
  (10, 'dept-reward_ur', 'The guide dept-reward_ur says what the screen shows (10)', $g$جنہوں نے My Profile میں رضامندی دی$g$),
  (11, 'formation-paths_ur', 'The guide formation-paths_ur says what the screen shows (11)', $g$<b>My Profile</b> میں$g$)
) as t(n, slug, item, now_is)
order by t.n;
