-- 209: the same changes as 208 in the Urdu guides (2026-12-31). Written with the Focolare translation guide; to be read by an
-- Urdu reader. Drafts stay drafts. Run after 211 and 208.
-- Changes only these sentences, and does nothing where a sentence has been edited in the app. Safe to run again.

do $m$
declare c record;
begin
  for c in
    select * from (values
      ('formation-paths_ur', $g$تربیتی راستہ ایک کورس ہے: ماڈیول اور ابواب جنہیں ترتیب سے پڑھنا ہوتا ہے، کوئز کے ساتھ اور آخر میں سرٹیفکیٹ۔$g$, $g$تربیتی راستہ متنوں کا ایک سفر ہے، ایک ماڈیول کے بعد دوسرا۔ آپ اسے دو طرح استعمال کر سکتے ہیں: خود پڑھیں، یا گروپ کے ساتھ کورس کریں۔$g$),
      ('formation-paths_ur', $g$کھولیں اور <b>Catalog</b> دیکھیں۔$g$, $g$کھولیں اور کوئی راستہ چنیں۔ ہر راستے پر لکھا ہوتا ہے کہ داخلہ ابھی کھلا ہے یا آپ پہلے سے داخل ہیں۔$g$),
      ('formation-paths_ur', $g$کوئی راستہ کھولیں۔ داخلے سے پہلے بھی آپ اس کا مواد پڑھ سکتے ہیں۔$g$, $g$<b>Read on your own</b> یعنی خود پڑھیں: <b>Start reading</b> دبائیں۔ داخلے کی ضرورت نہیں۔ <b>Bookmark</b> آپ کی جگہ یاد رکھتا ہے، اور اگلی بار بٹن پر <b>Continue reading</b> لکھا ہوتا ہے۔$g$),
      ('formation-paths_ur', $g$<li><b>Enroll</b> دبائیں۔$g$, $g$<li><b>Follow the course</b> یعنی کورس کریں: <b>Enroll</b> دبائیں۔$g$),
      ('formation-paths_ur', $g$ماڈیول کے آخر میں <b>Take quiz</b> دبائیں۔$g$, $g$ماڈیول کھولنے کے لیے اسے چھوئیں۔ اس کا نمبر اور رنگ بتاتے ہیں کہ آپ راستے میں کہاں ہیں۔ اگر اس کا کوئز ہو تو ماڈیول کے آخر میں <b>Take quiz</b> دبائیں۔$g$),
      ('formation-paths_ur', $g$<b>Withdraw</b> سے آپ کسی بھی وقت راستہ چھوڑ سکتے ہیں۔$g$, $g$صفحے کے آخر میں <b>Withdraw</b> سے آپ کسی بھی وقت کورس چھوڑ سکتے ہیں۔ راستہ آپ پھر بھی پڑھ سکتے ہیں۔$g$),
      ('build-path_ur', $g$تیر ترتیب بدلتے ہیں۔$g$, $g$ماڈیول یا باب کو چھوئیں تو وہ کھل جاتا ہے اور اس کے بٹن نظر آتے ہیں؛ تیر ترتیب بدلتے ہیں۔ <b>Edit</b> میں ماڈیول کی تفصیل کی پہلی سطر پڑھنے والوں کو عنوان کے نیچے نظر آتی ہے: اسے مختصر رکھیں۔ جو سطر <b>Draft note:</b> سے شروع ہو وہ صرف راستہ بنانے والوں کو نظر آتی ہے۔$g$),
      ('build-path_ur', $g$تصویر کے بغیر فہرست میں پہلے حرف کے ساتھ رنگین کارڈ نظر آتا ہے۔$g$, $g$تصویر کے بغیر فہرست میں پہلے حرف کے ساتھ رنگین خانہ نظر آتا ہے۔ ماڈیول پر تصویر نہیں بلکہ نمبر ہوتا ہے؛ چھوٹی تصویریں صرف جین فور کے راستے میں ہیں۔$g$),
      ('build-path_ur', $g$<b>Who?</b> دبا کر دیکھیں کہ کون داخل ہے۔$g$, $g$<b>Prepare this path</b> کے نیچے <b>Who is enrolled?</b> دبا کر دیکھیں کہ کون داخل ہے۔$g$)
    ) as t(slug, was, now_is)
  loop
    update public.help_pages h
       set html_content = replace(h.html_content, c.was, c.now_is), updated_at = now(), updated_by_email = 'migration 209'
     where h.slug = c.slug and strpos(h.html_content, c.was) > 0 and strpos(h.html_content, c.now_is) = 0;
  end loop;
end $m$;

-- Check: every row true. A false row means that sentence had been edited in the app: tell the developer.
select t.n, t.item, exists (select 1 from public.help_pages h where h.slug = t.slug and strpos(h.html_content, t.now_is) > 0) as ok
from (values
  (1, 'formation-paths_ur', 'The guide formation-paths_ur says what the screen shows (1)', $g$تربیتی راستہ متنوں کا ایک سفر ہے، ایک ماڈیول کے بعد دوسرا۔ آپ اسے دو طرح استعمال کر سکتے ہیں: خود پڑھیں، یا گروپ کے ساتھ کورس کریں۔$g$),
  (2, 'formation-paths_ur', 'The guide formation-paths_ur says what the screen shows (2)', $g$کھولیں اور کوئی راستہ چنیں۔ ہر راستے پر لکھا ہوتا ہے کہ داخلہ ابھی کھلا ہے یا آپ پہلے سے داخل ہیں۔$g$),
  (3, 'formation-paths_ur', 'The guide formation-paths_ur says what the screen shows (3)', $g$<b>Read on your own</b> یعنی خود پڑھیں: <b>Start reading</b> دبائیں۔ داخلے کی ضرورت نہیں۔ <b>Bookmark</b> آپ کی جگہ یاد رکھتا ہے، اور اگلی بار بٹن پر <b>Continue reading</b> لکھا ہوتا ہے۔$g$),
  (4, 'formation-paths_ur', 'The guide formation-paths_ur says what the screen shows (4)', $g$<li><b>Follow the course</b> یعنی کورس کریں: <b>Enroll</b> دبائیں۔$g$),
  (5, 'formation-paths_ur', 'The guide formation-paths_ur says what the screen shows (5)', $g$ماڈیول کھولنے کے لیے اسے چھوئیں۔ اس کا نمبر اور رنگ بتاتے ہیں کہ آپ راستے میں کہاں ہیں۔ اگر اس کا کوئز ہو تو ماڈیول کے آخر میں <b>Take quiz</b> دبائیں۔$g$),
  (6, 'formation-paths_ur', 'The guide formation-paths_ur says what the screen shows (6)', $g$صفحے کے آخر میں <b>Withdraw</b> سے آپ کسی بھی وقت کورس چھوڑ سکتے ہیں۔ راستہ آپ پھر بھی پڑھ سکتے ہیں۔$g$),
  (7, 'build-path_ur', 'The guide build-path_ur says what the screen shows (7)', $g$ماڈیول یا باب کو چھوئیں تو وہ کھل جاتا ہے اور اس کے بٹن نظر آتے ہیں؛ تیر ترتیب بدلتے ہیں۔ <b>Edit</b> میں ماڈیول کی تفصیل کی پہلی سطر پڑھنے والوں کو عنوان کے نیچے نظر آتی ہے: اسے مختصر رکھیں۔ جو سطر <b>Draft note:</b> سے شروع ہو وہ صرف راستہ بنانے والوں کو نظر آتی ہے۔$g$),
  (8, 'build-path_ur', 'The guide build-path_ur says what the screen shows (8)', $g$تصویر کے بغیر فہرست میں پہلے حرف کے ساتھ رنگین خانہ نظر آتا ہے۔ ماڈیول پر تصویر نہیں بلکہ نمبر ہوتا ہے؛ چھوٹی تصویریں صرف جین فور کے راستے میں ہیں۔$g$),
  (9, 'build-path_ur', 'The guide build-path_ur says what the screen shows (9)', $g$<b>Prepare this path</b> کے نیچے <b>Who is enrolled?</b> دبا کر دیکھیں کہ کون داخل ہے۔$g$)
) as t(n, slug, item, now_is)
order by t.n;
