-- 210: the Help guides reread one by one at the end of the restyling (phase 6, 2026-12-31), in English and Italian.
-- They named buttons that have another name now, or another place: "Read", "To listen or watch", the Library of
-- Coordinators and Admins, the tokens and the certificates (in My Profile since 2026-11-23), Find work in the bar of My work.
-- Run AFTER 204, and after the code of the same pull request is live. The Urdu ones are in 211.
-- Changes only these sentences, and does nothing where a sentence has been edited in the app. Safe to run again.

do $m$
declare c record;
begin
  for c in
    select * from (values
      ('find-read_en', $g$as <b>Library, to work on</b>; for Coordinators and Admins it is called <b>Dashboard</b>.$g$, $g$as <b>Library, to work on</b>; Coordinators and Admins find it there as <b>Library</b>.$g$),
      ('find-read_it', $g$come <b>Library, to work on</b>; per Coordinatori e Admin si chiama <b>Dashboard</b>.$g$, $g$come <b>Library, to work on</b>; Coordinatori e Admin la trovano lì come <b>Library</b>.$g$),
      ('find-read_en', $g$<b>Read (large print)</b>: the text alone, in large letters.$g$, $g$<b>Read</b>: the text alone, in large letters.$g$),
      ('find-read_it', $g$<b>Read (large print)</b>: solo il testo, a caratteri grandi.$g$, $g$<b>Read</b>: solo il testo, a caratteri grandi.$g$),
      ('find-read_en', $g$The <b>Audio and video only</b> button shows just readings and videos.$g$, $g$The <b>To listen or watch</b> button shows just readings and videos; <b>Everything</b> brings back the rest.$g$),
      ('find-read_it', $g$Il pulsante <b>Audio and video only</b> mostra solo letture e video.$g$, $g$Il pulsante <b>To listen or watch</b> mostra solo letture e video; <b>Everything</b> riporta tutto il resto.$g$),
      ('find-read_en', $g$When you are signed in, <b>My Space</b> also shows your$g$, $g$When you are signed in, <b>My Profile</b> also shows your$g$),
      ('find-read_it', $g$Quando hai fatto l'accesso, <b>My Space</b> mostra anche$g$, $g$Quando hai fatto l'accesso, <b>My Profile</b> mostra anche$g$),
      ('find-read_en', $g$Those under 18 are thanked privately, in My Space.$g$, $g$Those under 18 are thanked privately, in My Profile.$g$),
      ('find-read_it', $g$viene ringraziato in privato, in My Space.$g$, $g$viene ringraziato in privato, in My Profile.$g$),
      ('read-aloud_en', $g$In <b>My Space</b> you see them, and how many times$g$, $g$In <b>My Profile</b> you see them, and how many times$g$),
      ('read-aloud_it', $g$In <b>My Space</b> li vedi, con quante volte$g$, $g$In <b>My Profile</b> li vedi, con quante volte$g$),
      ('talk-team_en', $g$You see it in <b>My Space</b>.$g$, $g$You see it in <b>My Profile</b>.$g$),
      ('talk-team_it', $g$Lo vedi in <b>My Space</b>.$g$, $g$Lo vedi in <b>My Profile</b>.$g$),
      ('propose_en', $g$You find them in <b>My Space</b>, with how many times$g$, $g$You find them in <b>My Profile</b>, with how many times$g$),
      ('propose_it', $g$Li trovi in <b>My Space</b>, con quante volte$g$, $g$Li trovi in <b>My Profile</b>, con quante volte$g$),
      ('propose_en', $g$(Dashboard for Coordinators and Admins)$g$, $g$(<b>Library</b> for Coordinators and Admins)$g$),
      ('propose_it', $g$(Dashboard per Coordinatori e Admin)$g$, $g$(<b>Library</b> per Coordinatori e Admin)$g$),
      ('dept-reward_en', $g$only adults who agreed in My Space,$g$, $g$only adults who agreed in My Profile,$g$),
      ('dept-reward_it', $g$che hanno dato il consenso in My Space,$g$, $g$che hanno dato il consenso in My Profile,$g$),
      ('formation-paths_en', $g$<b>My Profile → My Certificates</b>$g$, $g$<b>My Profile</b>, with your tokens and certificates$g$),
      ('formation-paths_it', $g$<b>My Profile → My Certificates</b>$g$, $g$<b>My Profile</b>, insieme ai token e agli attestati$g$),
      ('find-work_en', $g$<b>Find work</b> in the top bar,$g$, $g$<b>Find work</b> in the bar of <b>My work</b>,$g$),
      ('find-work_it', $g$<b>Find work</b> nella barra in alto,$g$, $g$<b>Find work</b> nella barra di <b>My work</b>,$g$)
    ) as t(slug, was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 210'
     where h.slug = c.slug and strpos(h.html_content, c.was) > 0 and strpos(h.html_content, c.now_is) = 0;
  end loop;
end $m$;

-- Check: every row true. A false row means that sentence had been edited in the app: tell the developer.
select t.n, t.item, exists (select 1 from public.help_pages h where h.slug = t.slug and strpos(h.html_content, t.now_is) > 0) as ok
from (values
  (1, 'find-read_en', 'The guide find-read_en says what the screen shows (1)', $g$as <b>Library, to work on</b>; Coordinators and Admins find it there as <b>Library</b>.$g$),
  (2, 'find-read_it', 'The guide find-read_it says what the screen shows (2)', $g$come <b>Library, to work on</b>; Coordinatori e Admin la trovano lì come <b>Library</b>.$g$),
  (3, 'find-read_en', 'The guide find-read_en says what the screen shows (3)', $g$<b>Read</b>: the text alone, in large letters.$g$),
  (4, 'find-read_it', 'The guide find-read_it says what the screen shows (4)', $g$<b>Read</b>: solo il testo, a caratteri grandi.$g$),
  (5, 'find-read_en', 'The guide find-read_en says what the screen shows (5)', $g$The <b>To listen or watch</b> button shows just readings and videos; <b>Everything</b> brings back the rest.$g$),
  (6, 'find-read_it', 'The guide find-read_it says what the screen shows (6)', $g$Il pulsante <b>To listen or watch</b> mostra solo letture e video; <b>Everything</b> riporta tutto il resto.$g$),
  (7, 'find-read_en', 'The guide find-read_en says what the screen shows (7)', $g$When you are signed in, <b>My Profile</b> also shows your$g$),
  (8, 'find-read_it', 'The guide find-read_it says what the screen shows (8)', $g$Quando hai fatto l'accesso, <b>My Profile</b> mostra anche$g$),
  (9, 'find-read_en', 'The guide find-read_en says what the screen shows (9)', $g$Those under 18 are thanked privately, in My Profile.$g$),
  (10, 'find-read_it', 'The guide find-read_it says what the screen shows (10)', $g$viene ringraziato in privato, in My Profile.$g$),
  (11, 'read-aloud_en', 'The guide read-aloud_en says what the screen shows (11)', $g$In <b>My Profile</b> you see them, and how many times$g$),
  (12, 'read-aloud_it', 'The guide read-aloud_it says what the screen shows (12)', $g$In <b>My Profile</b> li vedi, con quante volte$g$),
  (13, 'talk-team_en', 'The guide talk-team_en says what the screen shows (13)', $g$You see it in <b>My Profile</b>.$g$),
  (14, 'talk-team_it', 'The guide talk-team_it says what the screen shows (14)', $g$Lo vedi in <b>My Profile</b>.$g$),
  (15, 'propose_en', 'The guide propose_en says what the screen shows (15)', $g$You find them in <b>My Profile</b>, with how many times$g$),
  (16, 'propose_it', 'The guide propose_it says what the screen shows (16)', $g$Li trovi in <b>My Profile</b>, con quante volte$g$),
  (17, 'propose_en', 'The guide propose_en says what the screen shows (17)', $g$(<b>Library</b> for Coordinators and Admins)$g$),
  (18, 'propose_it', 'The guide propose_it says what the screen shows (18)', $g$(<b>Library</b> per Coordinatori e Admin)$g$),
  (19, 'dept-reward_en', 'The guide dept-reward_en says what the screen shows (19)', $g$only adults who agreed in My Profile,$g$),
  (20, 'dept-reward_it', 'The guide dept-reward_it says what the screen shows (20)', $g$che hanno dato il consenso in My Profile,$g$),
  (21, 'formation-paths_en', 'The guide formation-paths_en says what the screen shows (21)', $g$<b>My Profile</b>, with your tokens and certificates$g$),
  (22, 'formation-paths_it', 'The guide formation-paths_it says what the screen shows (22)', $g$<b>My Profile</b>, insieme ai token e agli attestati$g$),
  (23, 'find-work_en', 'The guide find-work_en says what the screen shows (23)', $g$<b>Find work</b> in the bar of <b>My work</b>,$g$),
  (24, 'find-work_it', 'The guide find-work_it says what the screen shows (24)', $g$<b>Find work</b> nella barra di <b>My work</b>,$g$)
) as t(n, slug, item, now_is)
order by t.n;
