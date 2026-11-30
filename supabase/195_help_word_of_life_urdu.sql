-- 195: the Urdu side of 194, the guide "The Word of Life on the home page" (word-of-life_ur). Run after 194.
-- Written with the Focolare Urdu style guide, in the words the Urdu guides already use (کلامِ حیات, ٹائپ شدہ متن,
-- مخصوص for reserved, button and screen names in Latin letters, Latin digits). It is a draft until an Urdu reader has
-- checked it: only Admins see it, as the other Urdu drafts. Does nothing if the guide is already there. Safe to run again.

insert into public.help_pages (slug, guide_key, language, role, title, summary, section, audience, html_content, sort_order, draft, updated_at, updated_by_email)
values ('word-of-life_ur', 'word-of-life', 'ur', null, 'Home پر کلامِ حیات', 'ہر مہینے کا کلامِ حیات چننا', 'run', array['coordinator'], $help_guide$<p class="lead">ہر کوئی <b>Home</b> کے اوپر ایک کلامِ حیات دیکھتا ہے۔ جو لوگ ابھی اندر نہیں آئے، وہ اسے <b>Sign in</b> سے پہلے پہلے صفحے پر دیکھتے ہیں۔ یہاں آپ مہینہ بہ مہینہ چنتے ہیں کہ کون سا دکھایا جائے۔</p>
<p><b>My work → Word of Life on Home</b> کھولیں۔</p>
<h2>Shown now</h2>
<p>وہ کلامِ حیات جو لوگ آج دیکھ رہے ہیں، اور کیوں: <b>Chosen</b> یعنی کسی Coordinator یا Admin نے چنا ہے، یا <b>Automatic</b> یعنی ایپ نے خود چنا ہے۔ اسے اسی طرح دیکھنے کے لیے جیسے لوگ دیکھتے ہیں، <b>Read it</b> دبائیں۔</p>
<h2>Month by month</h2>
<p>یہ مہینہ اور اگلے مہینے۔ ہر مہینے کے لیے:</p>
<ul>
<li><b>Choose</b>: اردو متن کو اس کے نمبر سے یا اس کے عنوان کے کچھ الفاظ سے تلاش کریں، پھر <b>Show this one</b> دبائیں۔</li>
<li><b>Change</b>: کوئی اور چنیں۔</li>
<li><b>Back to automatic</b>: ایپ پھر خود چنتی ہے۔</li>
</ul>
<p>آپ آنے والے مہینے پہلے سے چن سکتے ہیں۔ نیا مہینہ پاکستان کے وقت کے مطابق آدھی رات کو شروع ہوتا ہے۔</p>
<h2>Automatic</h2>
<p>جب کسی نے نہیں چنا، تو ایپ اس آخری مہینے کا اردو کلامِ حیات دکھاتی ہے جس کا ٹائپ شدہ متن موجود ہو۔</p>
<h2>کیا دکھایا جا سکتا ہے</h2>
<p>ٹائپ شدہ متن والی اردو دستاویز، جو شائع شدہ ہو، مخصوص نہ ہو اور حذف نہ کی گئی ہو۔ اگر چنی ہوئی دستاویز اب دکھائی نہیں جا سکتی، تو ایپ خود بخود اپنے انتخاب پر واپس آ جاتی ہے۔</p>$help_guide$, 249, true, now(), 'migration 195')
on conflict (slug) do nothing;

-- Check: every row true.
select 1 as n, 'The guide in Urdu, as a draft' as item,
       (select count(*) = 1 from public.help_pages where slug = 'word-of-life_ur' and draft) as ok
union all select 2, 'All three languages of the guide are there',
       (select count(distinct language) = 3 from public.help_pages where guide_key = 'word-of-life')
order by n;
