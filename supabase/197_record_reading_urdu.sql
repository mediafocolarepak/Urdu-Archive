-- 197: the Urdu side of 196. Run after 196.
--   1. The guide read-aloud_ur is written again for "Record reading" and My recordings, as in English. It keeps its
--      tokens part (130) and its draft mark as it is. A guide an Admin has changed in the app is left alone.
--   2. In the other Urdu guides, "Read aloud → ..." becomes "My work → Recordings → ...", and "Read aloud کھولیں"
--      becomes "Recordings کھولیں".
-- Written with the Focolare Urdu style guide, in the words the Urdu guides already use (ریکارڈنگ, رضامندی, آرکائیو,
-- کلامِ حیات), button and screen names in Latin letters, Latin digits. Safe to run again.

update public.help_pages h
   set title = 'متن پڑھ کر ریکارڈ کریں',
       summary = 'Record reading سے کسی متن کو اپنی آواز دیں',
       html_content = $g$<p class="lead">آپ کی آواز متن کو ان لوگوں تک پہنچا سکتی ہے جنہیں پڑھنے میں مشکل ہوتی ہے، یا جو پڑھ نہیں سکتے۔ ٹیم کا کوئی فرد پہلے اسے سنتا ہے؛ پھر آپ کی ریکارڈنگ آپ کے نام کے ساتھ آرکائیو میں آ جاتی ہے۔</p>
<h2>کیسے شروع کریں</h2>
<ol>
<li><b>کوئی متن کھولیں:</b> <b>Library</b> میں، یا <b>Home</b> پر کلامِ حیات۔</li>
<li><b>Read</b> کے ساتھ <b>🎤 Record reading</b> دبائیں۔ یہ بٹن صرف ان متن پر نظر آتا ہے جو ابھی ریکارڈ کیے جا سکتے ہیں۔</li>
<li>پہلی بار رضامندی پڑھیں اور <b>I agree, continue</b> دبائیں۔ آپ اسے اردو یا انگریزی میں پڑھ سکتے ہیں۔</li>
<li>اب یہ متن 7 دن کے لیے آپ کے پاس رہتا ہے، تاکہ کوئی اور اسے ریکارڈ نہ کرے۔</li>
</ol>
<h2>ریکارڈنگ</h2>
<ol>
<li><b>Try now</b> دبائیں اور 10 سیکنڈ کے لیے ایک سطر بولیں، پھر سنیں: کیا آواز صاف ہے؟ کیا کمرہ پُرسکون ہے؟</li>
<li><b>Record</b> دبائیں۔ پیراگراف کے درمیان <b>Pause</b> کر سکتے ہیں۔ اسکرین آن رکھیں۔</li>
<li><b>Finish</b> دبائیں، سنیں، پھر <b>Send to be heard</b> دبائیں۔</li>
</ol>
<p>آپ اپنے فون کے ریکارڈر سے بھی ریکارڈ کر کے فائل اپ لوڈ کر سکتے ہیں (MP3 یا M4A، زیادہ سے زیادہ 25 MB)۔</p>
<p>اگر کنکشن ٹوٹ جائے تو ریکارڈنگ فون پر ہی رہتی ہے: متن دوبارہ کھولیں اور بھیج دیں۔</p>
<h2>کون سے متن</h2>
<ul>
<li>وہ متن جن کا اپنے ماخذ سے موازنہ ہو چکا ہے۔ Stella کے متن پہلے ہی جانچے ہوئے شمار ہوتے ہیں۔</li>
<li>وہ متن جن کی ابھی کوئی ریکارڈنگ نہیں: ہر متن کی ایک ریکارڈنگ۔</li>
<li>آپ کی پہلی ریکارڈنگ چھوٹی ہوتی ہے، تقریباً ایک صفحہ (4,000 حروف تک)، تاکہ آپ عادی ہو جائیں۔ پہلی ریکارڈنگ شائع ہونے کے بعد آپ 20,000 حروف تک کے متن پڑھ سکتے ہیں۔</li>
</ul>
<h2>بھیجنے کے بعد</h2>
<p>ٹیم کا کوئی فرد سنتا ہے۔ پھر ریکارڈنگ شائع ہو جاتی ہے، یا ایک نوٹ کے ساتھ آپ سے نرمی سے دوبارہ ریکارڈ کرنے کو کہا جاتا ہے۔ اپنی سب ریکارڈنگز <b>My Profile → My recordings</b> میں دیکھیں: منتظر، دوبارہ ریکارڈ کرنے والی، شائع شدہ، اور وہ متن جو آپ کے پاس ہیں۔</p>
<h2>آپ کی رضامندی</h2>
<p><b>My Profile → My recordings</b> میں <b>Withdraw my consent</b> آپ کی سب ریکارڈنگز فوراً ہٹا دیتا ہے۔ منتظر ریکارڈنگز ختم ہو جاتی ہیں، رکھے ہوئے متن دوبارہ آزاد ہو جاتے ہیں، اور فائلیں مٹا دی جاتی ہیں۔</p>$g$
       || coalesce(E'\n' || substring(h.html_content from '<details data-v="tokens">.*?</details>'), ''),
       updated_at = now(), updated_by_email = 'migration 197'
 where h.slug = 'read-aloud_ur' and h.updated_by is null and strpos(h.html_content, 'Record reading') = 0;

do $m$
declare
  c record;
begin
  for c in select * from (values
      ('Read aloud → ', 'My work → Recordings → '),
      ('Read aloud کھولیں', 'Recordings کھولیں')
    ) as t(was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 197'
     where h.language = 'ur' and h.guide_key is distinct from 'read-aloud' and strpos(h.html_content, c.was) > 0;
  end loop;
end $m$;

-- Check: every row true. A false row means the guide had been changed in the app: tell the developer.
select 1 as n, 'The Urdu guide tells about Record reading and My recordings' as item,
       (select count(*) = 1 from public.help_pages where slug = 'read-aloud_ur'
          and strpos(html_content, 'Record reading') > 0 and strpos(html_content, 'My Profile → My recordings') > 0
          and strpos(html_content, 'Texts waiting for a voice') = 0) as ok
union all select 2, 'No Urdu guide sends people to the old Read aloud page',
       not exists (select 1 from public.help_pages where language = 'ur'
                     and (strpos(html_content, 'Read aloud → ') > 0 or strpos(html_content, 'Read aloud کھولیں') > 0))
order by n;
