-- 208: the two guides of the Formation Paths, in English and Italian, after their new look (Owner's decision, 2026-12-31):
-- two ways to use a path (Read on your own, Follow the course), modules on one line, "Prepare this path" for the formatori.
-- Run AFTER 210, and after the code of the same pull request is live. The Urdu ones are in 209.
-- Changes only these sentences, and does nothing where a sentence has been edited in the app. Safe to run again.

do $m$
declare c record;
begin
  for c in
    select * from (values
      ('formation-paths_en', $g$A formation path is a course: modules and chapters to follow in order, with quizzes and a certificate at the end.$g$, $g$A formation path is a way through the texts, one module after the other. You can use it in two ways: read it on your own, or follow the course with a group.$g$),
      ('formation-paths_it', $g$Un percorso formativo è un corso: moduli e capitoli da seguire in ordine, con quiz e un certificato alla fine.$g$, $g$Un percorso formativo è un cammino tra i testi, un modulo dopo l'altro. Puoi usarlo in due modi: leggerlo da solo, o seguire il corso con un gruppo.$g$),
      ('formation-paths_en', $g$and look through the <b>Catalog</b>.$g$, $g$and choose a path. Each one says whether you can still enroll, or whether you are already enrolled.$g$),
      ('formation-paths_it', $g$e guarda il <b>Catalog</b>.$g$, $g$e scegli un percorso. Ognuno dice se puoi ancora iscriverti, o se sei già iscritto.$g$),
      ('formation-paths_en', $g$Open a path. You can read its content even before enrolling.$g$, $g$<b>Read on your own</b>: press <b>Start reading</b>. No enrollment is needed. <b>Bookmark</b> keeps your place, and next time the button is <b>Continue reading</b>.$g$),
      ('formation-paths_it', $g$Apri un percorso. Puoi leggerne il contenuto anche prima di iscriverti.$g$, $g$<b>Read on your own</b>, cioè leggere da solo: premi <b>Start reading</b>. Non serve iscriversi. <b>Bookmark</b> tiene il segno, e la volta dopo il pulsante è <b>Continue reading</b>.$g$),
      ('formation-paths_en', $g$Press <b>Enroll</b>. This opens the <b>Discussion</b> with the other participants, the quizzes and the certificate.$g$, $g$<b>Follow the course</b>: press <b>Enroll</b>. This opens the <b>Discussion</b> with the other participants, the quizzes and the certificate.$g$),
      ('formation-paths_it', $g$Premi <b>Enroll</b>. Si aprono la <b>Discussion</b> con gli altri partecipanti, i quiz e il certificato.$g$, $g$<b>Follow the course</b>, cioè seguire il corso: premi <b>Enroll</b>. Si aprono la <b>Discussion</b> con gli altri partecipanti, i quiz e il certificato.$g$),
      ('formation-paths_en', $g$Press <b>Take quiz</b> at the end of a module.$g$, $g$Touch a module to open it. Its number and its colour say where you are in the path. If it has a quiz, press <b>Take quiz</b> at the end of the module.$g$),
      ('formation-paths_it', $g$Premi <b>Take quiz</b> alla fine di un modulo.$g$, $g$Tocca un modulo per aprirlo. Il numero e il colore dicono a che punto del percorso sei. Se ha un quiz, premi <b>Take quiz</b> alla fine del modulo.$g$),
      ('formation-paths_en', $g$<b>Withdraw</b> takes you out of a path at any time.$g$, $g$<b>Withdraw</b>, at the end of the page, takes you out of the course at any time. You can still read the path.$g$),
      ('formation-paths_it', $g$<b>Withdraw</b> ti toglie da un percorso in qualsiasi momento.$g$, $g$<b>Withdraw</b>, in fondo alla pagina, ti toglie dal corso in qualsiasi momento. Puoi continuare a leggere il percorso.$g$),
      ('build-path_en', $g$<b>+ Add module</b>, then <b>+ Chapter</b>, then posts. The arrows change the order.$g$, $g$<b>+ Add module</b>, then <b>+ Chapter</b>, then posts. Touch a module or a chapter to open it and find its buttons; the arrows change the order. In <b>Edit</b>, the first line of a module's description is the one readers see under its title: keep it short. A line that begins with <b>Draft note:</b> is seen only by those who prepare the path.$g$),
      ('build-path_it', $g$<b>+ Add module</b>, poi <b>+ Chapter</b>, poi i post. Le frecce cambiano l'ordine.$g$, $g$<b>+ Add module</b>, poi <b>+ Chapter</b>, poi i post. Tocca un modulo o un capitolo per aprirlo e trovare i suoi pulsanti; le frecce cambiano l'ordine. In <b>Edit</b>, la prima riga della descrizione di un modulo è quella che i lettori vedono sotto il titolo: tienila breve. Una riga che comincia con <b>Draft note:</b> la vede solo chi prepara il percorso.$g$),
      ('build-path_en', $g$Without one, the catalog shows a coloured card with the initial.$g$, $g$Without one, the list shows a coloured square with the initial. Modules show a number, not a picture; only the path of the Gen 4 shows small pictures.$g$),
      ('build-path_it', $g$Senza, il catalogo mostra una scheda colorata con l'iniziale.$g$, $g$Senza, l'elenco mostra un quadrato colorato con l'iniziale. I moduli mostrano un numero, non una figura; solo il percorso dei Gen 4 mostra figure piccole.$g$),
      ('build-path_en', $g$Press <b>Who?</b> to see who is enrolled.$g$, $g$Press <b>Who is enrolled?</b>, under <b>Prepare this path</b>, to see the names.$g$),
      ('build-path_it', $g$Premi <b>Who?</b> per vedere chi è iscritto.$g$, $g$Premi <b>Who is enrolled?</b>, sotto <b>Prepare this path</b>, per vedere i nomi.$g$)
    ) as t(slug, was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 208'
     where h.slug = c.slug and strpos(h.html_content, c.was) > 0 and strpos(h.html_content, c.now_is) = 0;
  end loop;
end $m$;

-- Check: every row true. A false row means that sentence had been edited in the app: tell the developer.
select t.n, t.item, exists (select 1 from public.help_pages h where h.slug = t.slug and strpos(h.html_content, t.now_is) > 0) as ok
from (values
  (1, 'formation-paths_en', 'The guide formation-paths_en says what the screen shows (1)', $g$A formation path is a way through the texts, one module after the other. You can use it in two ways: read it on your own, or follow the course with a group.$g$),
  (2, 'formation-paths_it', 'The guide formation-paths_it says what the screen shows (2)', $g$Un percorso formativo è un cammino tra i testi, un modulo dopo l'altro. Puoi usarlo in due modi: leggerlo da solo, o seguire il corso con un gruppo.$g$),
  (3, 'formation-paths_en', 'The guide formation-paths_en says what the screen shows (3)', $g$and choose a path. Each one says whether you can still enroll, or whether you are already enrolled.$g$),
  (4, 'formation-paths_it', 'The guide formation-paths_it says what the screen shows (4)', $g$e scegli un percorso. Ognuno dice se puoi ancora iscriverti, o se sei già iscritto.$g$),
  (5, 'formation-paths_en', 'The guide formation-paths_en says what the screen shows (5)', $g$<b>Read on your own</b>: press <b>Start reading</b>. No enrollment is needed. <b>Bookmark</b> keeps your place, and next time the button is <b>Continue reading</b>.$g$),
  (6, 'formation-paths_it', 'The guide formation-paths_it says what the screen shows (6)', $g$<b>Read on your own</b>, cioè leggere da solo: premi <b>Start reading</b>. Non serve iscriversi. <b>Bookmark</b> tiene il segno, e la volta dopo il pulsante è <b>Continue reading</b>.$g$),
  (7, 'formation-paths_en', 'The guide formation-paths_en says what the screen shows (7)', $g$<b>Follow the course</b>: press <b>Enroll</b>. This opens the <b>Discussion</b> with the other participants, the quizzes and the certificate.$g$),
  (8, 'formation-paths_it', 'The guide formation-paths_it says what the screen shows (8)', $g$<b>Follow the course</b>, cioè seguire il corso: premi <b>Enroll</b>. Si aprono la <b>Discussion</b> con gli altri partecipanti, i quiz e il certificato.$g$),
  (9, 'formation-paths_en', 'The guide formation-paths_en says what the screen shows (9)', $g$Touch a module to open it. Its number and its colour say where you are in the path. If it has a quiz, press <b>Take quiz</b> at the end of the module.$g$),
  (10, 'formation-paths_it', 'The guide formation-paths_it says what the screen shows (10)', $g$Tocca un modulo per aprirlo. Il numero e il colore dicono a che punto del percorso sei. Se ha un quiz, premi <b>Take quiz</b> alla fine del modulo.$g$),
  (11, 'formation-paths_en', 'The guide formation-paths_en says what the screen shows (11)', $g$<b>Withdraw</b>, at the end of the page, takes you out of the course at any time. You can still read the path.$g$),
  (12, 'formation-paths_it', 'The guide formation-paths_it says what the screen shows (12)', $g$<b>Withdraw</b>, in fondo alla pagina, ti toglie dal corso in qualsiasi momento. Puoi continuare a leggere il percorso.$g$),
  (13, 'build-path_en', 'The guide build-path_en says what the screen shows (13)', $g$<b>+ Add module</b>, then <b>+ Chapter</b>, then posts. Touch a module or a chapter to open it and find its buttons; the arrows change the order. In <b>Edit</b>, the first line of a module's description is the one readers see under its title: keep it short. A line that begins with <b>Draft note:</b> is seen only by those who prepare the path.$g$),
  (14, 'build-path_it', 'The guide build-path_it says what the screen shows (14)', $g$<b>+ Add module</b>, poi <b>+ Chapter</b>, poi i post. Tocca un modulo o un capitolo per aprirlo e trovare i suoi pulsanti; le frecce cambiano l'ordine. In <b>Edit</b>, la prima riga della descrizione di un modulo è quella che i lettori vedono sotto il titolo: tienila breve. Una riga che comincia con <b>Draft note:</b> la vede solo chi prepara il percorso.$g$),
  (15, 'build-path_en', 'The guide build-path_en says what the screen shows (15)', $g$Without one, the list shows a coloured square with the initial. Modules show a number, not a picture; only the path of the Gen 4 shows small pictures.$g$),
  (16, 'build-path_it', 'The guide build-path_it says what the screen shows (16)', $g$Senza, l'elenco mostra un quadrato colorato con l'iniziale. I moduli mostrano un numero, non una figura; solo il percorso dei Gen 4 mostra figure piccole.$g$),
  (17, 'build-path_en', 'The guide build-path_en says what the screen shows (17)', $g$Press <b>Who is enrolled?</b>, under <b>Prepare this path</b>, to see the names.$g$),
  (18, 'build-path_it', 'The guide build-path_it says what the screen shows (18)', $g$Premi <b>Who is enrolled?</b>, sotto <b>Prepare this path</b>, per vedere i nomi.$g$)
) as t(n, slug, item, now_is)
order by t.n;
