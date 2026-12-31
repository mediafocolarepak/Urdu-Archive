-- 201: the guides say "line" where the Overview no longer has boxes (restyling, phase 5, 2026-12-31).
-- English and Italian: "The Overview", "Being an Admin", "Being a Coordinator". The Urdu ones are in 202.
-- Messages are cards and no longer a table: "the column shows" becomes "there you read" (also in "Coordinate the team").
-- Run AFTER the code of the same pull request is live.
-- Changes only these sentences, and does nothing where a sentence has been edited in the app. Safe to run again.

do $m$
declare c record;
begin
  for c in
    select * from (values
      ('overview_en', $g$Every box opens the place where it is done.$g$, $g$Every line opens the place where it is done.$g$),
      ('overview_en', $g$The oldest first. A box turns red when the oldest has waited more than 7 days.$g$, $g$The oldest first. What has waited more than 7 days is at the top, with a red sign.$g$),
      ('overview_it', $g$Ogni riquadro apre il posto dove si fa.$g$, $g$Ogni riga apre il posto dove si fa.$g$),
      ('overview_it', $g$Un riquadro diventa rosso quando il più vecchio aspetta da più di 7 giorni.$g$, $g$Ciò che aspetta da più di 7 giorni sta in cima, con un segno rosso.$g$),
      ('role-admin_en', $g$Each box opens the place where it is done.$g$, $g$Each line opens the place where it is done.$g$),
      ('role-admin_it', $g$Ogni riquadro apre il posto dove si fa.$g$, $g$Ogni riga apre il posto dove si fa.$g$),
      ('role-coordinator_en', $g$Each box opens the place where it is done.$g$, $g$Each line opens the place where it is done.$g$),
      ('role-coordinator_it', $g$Ogni riquadro apre il posto dove si fa.$g$, $g$Ogni riga apre il posto dove si fa.$g$),
      ('coordinate-team_en', $g$(the column shows <b>Your own</b>), and afterwards it shows$g$, $g$(there you read <b>Your own</b>), and afterwards it shows$g$),
      ('coordinate-team_it', $g$(la colonna mostra <b>Your own</b>)$g$, $g$(lì si legge <b>Your own</b>)$g$),
      ('role-coordinator_en', $g$(the column shows <b>Your own</b>), and afterwards it shows$g$, $g$(there you read <b>Your own</b>), and afterwards it shows$g$),
      ('role-coordinator_it', $g$(la colonna mostra <b>Your own</b>)$g$, $g$(lì si legge <b>Your own</b>)$g$)
    ) as t(slug, was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 201'
     where h.slug = c.slug and strpos(h.html_content, c.was) > 0 and strpos(h.html_content, c.now_is) = 0;
  end loop;
end $m$;

-- Check: every row true. A false row means that sentence had been edited in the app: tell the developer.
select t.n, t.item, exists (select 1 from public.help_pages h where h.slug = t.slug and strpos(h.html_content, t.now_is) > 0) as ok
from (values
  (1, 'overview_en', 'The guide overview_en says what the screen shows (1)', $g$Every line opens the place where it is done.$g$),
  (2, 'overview_en', 'The guide overview_en says what the screen shows (2)', $g$The oldest first. What has waited more than 7 days is at the top, with a red sign.$g$),
  (3, 'overview_it', 'The guide overview_it says what the screen shows (3)', $g$Ogni riga apre il posto dove si fa.$g$),
  (4, 'overview_it', 'The guide overview_it says what the screen shows (4)', $g$Ciò che aspetta da più di 7 giorni sta in cima, con un segno rosso.$g$),
  (5, 'role-admin_en', 'The guide role-admin_en says what the screen shows (5)', $g$Each line opens the place where it is done.$g$),
  (6, 'role-admin_it', 'The guide role-admin_it says what the screen shows (6)', $g$Ogni riga apre il posto dove si fa.$g$),
  (7, 'role-coordinator_en', 'The guide role-coordinator_en says what the screen shows (7)', $g$Each line opens the place where it is done.$g$),
  (8, 'role-coordinator_it', 'The guide role-coordinator_it says what the screen shows (8)', $g$Ogni riga apre il posto dove si fa.$g$),
  (9, 'coordinate-team_en', 'The guide coordinate-team_en says what the screen shows (9)', $g$(there you read <b>Your own</b>), and afterwards it shows$g$),
  (10, 'coordinate-team_it', 'The guide coordinate-team_it says what the screen shows (10)', $g$(lì si legge <b>Your own</b>)$g$),
  (11, 'role-coordinator_en', 'The guide role-coordinator_en says what the screen shows (11)', $g$(there you read <b>Your own</b>), and afterwards it shows$g$),
  (12, 'role-coordinator_it', 'The guide role-coordinator_it says what the screen shows (12)', $g$(lì si legge <b>Your own</b>)$g$)
) as t(n, slug, item, now_is)
order by t.n;
