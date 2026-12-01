-- 196: "Record reading" where a text is read, instead of the Read aloud page (Owner's decision, 2026-12-01: "Read aloud
-- is not used because nobody understands how to use it"), and the consent in Urdu (Owner's request, the same day).
--   1. The consent to record (reading_consent_texts, version v1) gets its Urdu text, written with the Focolare Urdu
--      style guide; the app shows it in Urdu or English, with the usual اردو / EN buttons. In the English text one place
--      changes: consent is withdrawn "in My Profile, under My recordings" (it was "here in Read aloud"). Nothing else
--      changes, so whoever has already agreed does not have to agree again. The old texts are kept in _consent_196.
--   2. The guide "Read a text aloud" (read-aloud_en, read-aloud_it) is written again for the new way: press
--      Record reading beside Read; my recordings are in My Profile. Its tokens part (migration 130) is kept.
--      A guide an Admin has changed in the app is left alone, and its check row says false.
--   3. In the other guides, the old place "Read aloud → To listen" and "Read aloud → Readers" becomes
--      "My work → Recordings → ...", where it is since 2026-11-27, and "Open Read aloud" becomes "Open Recordings".
--   The Urdu guide is in 197. No table changes: the rules for recording stay as they are (114, 154).
-- Run AFTER the code of the same pull request is live. Safe to run again.
-- To undo 1: update public.reading_consent_texts c set body_en = b.body_en, body_ur = b.body_ur
--   from public._consent_196 b where b.version = c.version;

-- ============================================================================
-- 1. The consent
-- ============================================================================
create table if not exists public._consent_196 as
  select version, body_en, body_ur, now() as saved_at from public.reading_consent_texts where version = 'v1';
alter table public._consent_196 enable row level security;
revoke all on public._consent_196 from anon, authenticated;

update public.reading_consent_texts
   set body_en = replace(body_en, 'You can change your mind at any time, here in Read aloud.', 'You can change your mind at any time, in My Profile, under My recordings.')
 where version = 'v1' and strpos(body_en, 'here in Read aloud') > 0;

update public.reading_consent_texts
   set body_ur = $ur$ریکارڈ کرنے سے پہلے

آپ کی آواز آپ کی اپنی ہے، اس لیے پہلے یہ پڑھ لیں۔

- کیوں: آپ کی ریکارڈنگ متن کو ان لوگوں تک پہنچاتی ہے جنہیں پڑھنے میں مشکل ہوتی ہے، یا جو پڑھ نہیں سکتے۔
- کون سنتا ہے: ٹیم کا کوئی فرد پہلے اسے سنتا ہے۔ اگر یہ منظور ہو جائے تو آرکائیو میں ان رجسٹرڈ لوگوں کے لیے موجود ہوتی ہے جو یہ متن دیکھ سکتے ہیں۔
- ریکارڈنگ کے ساتھ آپ کا نام دکھایا جاتا ہے۔
- یہ جب تک آپ چاہیں آرکائیو میں رہتی ہے۔ اسے کبھی مصنوعی آواز بنانے کے لیے استعمال نہیں کیا جائے گا، اور کبھی آرکائیو سے باہر کسی کو نہیں دیا جائے گا۔
- آپ کسی بھی وقت اپنا فیصلہ بدل سکتے ہیں: My Profile میں، My recordings کے نیچے۔ آپ کی ریکارڈنگز فوراً ہٹا دی جاتی ہیں اور ان کی فائلیں مٹا دی جاتی ہیں۔ جو کاپی کسی نے پہلے ہی اپنے آلے پر محفوظ کر لی ہو، وہ واپس نہیں لی جا سکتی۔
- صرف ریکارڈنگ سے کوئی کریڈٹ نہیں ملتا۔ اگر آپ معاوضہ چاہتے ہیں تو پہلے ٹیم سے طے کر لیں۔$ur$
 where version = 'v1' and nullif(btrim(body_ur), '') is null;

-- ============================================================================
-- 2. The guide, in English and Italian
-- ============================================================================
-- Written again only where nobody has changed it in the app (updated_by is set by the app since 173). The tokens part
-- of 130 (<details data-v="tokens">) is carried over as it is.
update public.help_pages h
   set title = 'Record a reading',
       summary = 'Give your voice to a text with Record reading',
       html_content = $g$<p class="lead">Your voice can bring a text to those who find reading difficult, or cannot read. Someone on the team listens first; then your reading is in the archive, with your name.</p>
<h2>How to start</h2>
<ol>
<li><b>Open a text</b> in the <b>Library</b>, or the Word of Life on <b>Home</b>.</li>
<li>Press <b>🎤 Record reading</b>, beside <b>Read</b>. The button appears only on texts that can be recorded now.</li>
<li>The first time, read the consent and press <b>I agree, continue</b>. You can read it in Urdu or in English.</li>
<li>The text is now held for you for 7 days, so that nobody else records it.</li>
</ol>
<h2>Recording</h2>
<ol>
<li>Press <b>Try now</b> and say a line, for 10 seconds, then listen: is the voice clear? Is the room quiet?</li>
<li>Press <b>Record</b>. You can <b>Pause</b> between paragraphs. Keep the screen on.</li>
<li>Press <b>Finish</b>, listen, then <b>Send to be heard</b>.</li>
</ol>
<p>You can also record with your phone's own recorder and upload the file (MP3 or M4A, up to 25 MB).</p>
<p>If the connection drops, the recording stays on the phone: open the text again and send it.</p>
<h2>Which texts</h2>
<ul>
<li>Texts that have been checked against their source. Stella's texts already count as checked.</li>
<li>Texts with no reading yet: one reading for each text.</li>
<li>Your first reading is a short one, about one page (up to 4,000 characters), so that you can get used to it. Once your first reading is published, you can read texts of up to 20,000 characters.</li>
</ul>
<h2>After you send it</h2>
<p>Someone on the team listens. Then it is published, or you are kindly asked to record it again, with a note. You find all your readings in <b>My Profile → My recordings</b>: waiting, to record again, published, and the texts you are holding.</p>
<h2>Your consent</h2>
<p><b>Withdraw my consent</b>, in <b>My Profile → My recordings</b>, removes all your readings at once. Readings still waiting are discarded, held texts become free again, and the files are erased.</p>$g$
       || coalesce(E'\n' || substring(h.html_content from '<details data-v="tokens">.*?</details>'), ''),
       updated_at = now(), updated_by_email = 'migration 196'
 where h.slug = 'read-aloud_en' and h.updated_by is null and strpos(h.html_content, 'Record reading') = 0;

update public.help_pages h
   set title = 'Registrare una lettura',
       summary = 'Dai la tua voce a un testo con Record reading',
       html_content = $g$<p class="lead">La tua voce può portare un testo a chi fa fatica a leggere, o non sa leggere. Prima qualcuno del team ascolta; poi la tua lettura è nell'archivio, con il tuo nome.</p>
<h2>Come cominciare</h2>
<ol>
<li><b>Apri un testo</b> nella <b>Library</b>, oppure la Parola di vita nella <b>Home</b>.</li>
<li>Premi <b>🎤 Record reading</b>, accanto a <b>Read</b>. Il pulsante compare solo sui testi che si possono registrare adesso.</li>
<li>La prima volta leggi il consenso e premi <b>I agree, continue</b>. Puoi leggerlo in urdu o in inglese.</li>
<li>Il testo ora è tenuto per te per 7 giorni, così nessun altro lo registra.</li>
</ol>
<h2>Registrare</h2>
<ol>
<li>Premi <b>Try now</b> e di' una riga, per 10 secondi, poi ascolta: la voce è chiara? La stanza è silenziosa?</li>
<li>Premi <b>Record</b>. Puoi fare <b>Pause</b> tra un paragrafo e l'altro. Tieni lo schermo acceso.</li>
<li>Premi <b>Finish</b>, ascolta, poi <b>Send to be heard</b>.</li>
</ol>
<p>Puoi anche registrare con il registratore del telefono e caricare il file (MP3 o M4A, fino a 25 MB).</p>
<p>Se la connessione cade, la registrazione resta sul telefono: riapri il testo e inviala.</p>
<h2>Quali testi</h2>
<ul>
<li>I testi controllati sulla loro fonte. I testi di Stella contano già come controllati.</li>
<li>I testi che non hanno ancora una lettura: una lettura per ogni testo.</li>
<li>La prima lettura è breve, circa una pagina (fino a 4.000 caratteri), per prendere confidenza. Quando la prima lettura è pubblicata, puoi leggere testi fino a 20.000 caratteri.</li>
</ul>
<h2>Dopo l'invio</h2>
<p>Qualcuno del team ascolta. Poi la lettura è pubblicata, oppure ti si chiede con gentilezza di registrarla di nuovo, con una nota. Trovi tutte le tue letture in <b>My Profile → My recordings</b>: in attesa, da registrare di nuovo, pubblicate, e i testi che stai tenendo.</p>
<h2>Il tuo consenso</h2>
<p><b>Withdraw my consent</b>, in <b>My Profile → My recordings</b>, toglie subito tutte le tue letture. Quelle in attesa vengono scartate, i testi tenuti tornano liberi e i file vengono cancellati.</p>$g$
       || coalesce(E'\n' || substring(h.html_content from '<details data-v="tokens">.*?</details>'), ''),
       updated_at = now(), updated_by_email = 'migration 196'
 where h.slug = 'read-aloud_it' and h.updated_by is null and strpos(h.html_content, 'Record reading') = 0;

-- ============================================================================
-- 3. The old place in the other guides
-- ============================================================================
do $m$
declare
  c record;
begin
  for c in select * from (values
      ('Read aloud → ', 'My work → Recordings → '),
      ('>Open Read aloud<', '>Open Recordings<'),
      ('>Apri Read aloud<', '>Apri Recordings<')
    ) as t(was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 196'
     where h.language in ('en', 'it') and h.guide_key is distinct from 'read-aloud' and strpos(h.html_content, c.was) > 0;
  end loop;
end $m$;

-- Check: every row true. A false row about a guide means it had been changed in the app: tell the developer.
select 1 as n, 'The consent has its Urdu text' as item,
       (select nullif(btrim(body_ur), '') is not null from public.reading_consent_texts where version = 'v1') as ok
union all select 2, 'The consent says where to change your mind: My Profile, My recordings',
       (select strpos(body_en, 'in My Profile, under My recordings') > 0 and strpos(body_en, 'here in Read aloud') = 0 from public.reading_consent_texts where version = 'v1')
union all select 3, 'The old consent texts are kept',
       (select count(*) = 1 from public._consent_196)
union all select 4, 'The guide in English and Italian tells about Record reading and My recordings',
       (select count(*) = 2 from public.help_pages where slug in ('read-aloud_en', 'read-aloud_it')
          and strpos(html_content, 'Record reading') > 0 and strpos(html_content, 'My Profile → My recordings') > 0
          and strpos(html_content, 'Texts waiting for a voice') = 0)
union all select 5, 'No English or Italian guide sends people to the old Read aloud page',
       not exists (select 1 from public.help_pages where language in ('en', 'it')
                     and (strpos(html_content, 'Read aloud → ') > 0 or strpos(html_content, '>Open Read aloud<') > 0 or strpos(html_content, '>Apri Read aloud<') > 0))
order by n;
