-- 212_community_animators_again.sql
-- Makes again the draft path "Formation Course for Local Community Animators" (Owner's decision, 2026-12-31). Migration 142 had made it in
-- November; since then it was deleted in the app, with its modules, chapters and posts.
--
-- 1. The same path as 142: 8 modules in four parts, 19 chapters, one Urdu document for each post. After November the copies of the
--    same text were merged (150, 205, 206, 207_merge_copies): here every text has the number that was kept, so nothing is missing.
--    One text that was there twice under two numbers is now there once: 86 posts, not 87.
-- 2. The line under the title of each module (207) and the pictures of 145 are already inside.
-- 3. It is a draft: nothing is published, nobody is enrolled. Its owner is the owner of the path for the Gen 2. No email to write.
-- What had been changed by hand in the app in the deleted path is not here: it cannot be recovered.
--
-- It can run now. Safe to run again: if the path exists, nothing is done.
-- To remove it:
--   delete from public.formation_paths where title = 'Formation Course for Local Community Animators' and status = 'draft';

do $$
declare
  v_owner uuid;
  v_path bigint;
  v_module bigint;
  v_chapter bigint;
begin
  select owner_id into v_owner from public.formation_paths where title = 'Formation Course for the Gen 2' order by id limit 1;
  if v_owner is null then
    raise exception 'The path for the Gen 2, whose owner this path takes, was not found: nothing done. Tell the developer.';
  end if;

  if exists (select 1 from public.formation_paths where title = 'Formation Course for Local Community Animators') then
    raise notice 'The path already exists: nothing done.';
    return;
  end if;

  insert into public.formation_paths (title, description, status, owner_id)
    values ('Formation Course for Local Community Animators',
            'A path for those who animate a local community: Trent, the first community, and the experiences of the first times; the twelve points and the art of loving; what a local community is and Jesus in the midst, its soul; the animator who serves and how to lead a group meeting.',
            'draft', v_owner)
    returning id into v_path;

  insert into public.formation_modules (path_id, title, description, part_title, sequence_number)
    values (v_path, 'Chiara and the birth of the focolare', 'Trent, where the focolare was born, is the first community, the archetype of every local community. Chiara tells its story to young people in Spain (1989) and at Bologna city hall (1997).', 'The first community: Trent', 0) returning id into v_module;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Readings', 0) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[536, 546, 565, 302]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_modules (path_id, title, description, part_title, sequence_number)
    values (v_path, 'Experiences of the first times', 'Some of these experiences were told to the Gen 3 and Gen 4: short and simple, but in the first companions'' own words.', null, 1) returning id into v_module;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Readings', 0) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[1474, 1089, 1428, 1100, 1099]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_modules (path_id, title, description, part_title, sequence_number)
    values (v_path, 'The Twelve Points', null, 'The Spirituality', 2) returning id into v_module;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'God Love', 0) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[541, 843, 838, 874, 834]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'The Will of God', 1) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[510, 837, 809, 870, 830]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'The Word of God', 2) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[624, 627, 531, 864]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'The Neighbour', 3) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[772, 769, 581, 553, 593]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Mutual Love', 4) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[785, 784, 841, 828, 849]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'The Eucharist', 5) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[832, 552, 633, 861, 912]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Unity', 6) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[538, 573, 844, 829, 527]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Jesus Forsaken', 7) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[24, 592, 816, 792, 808]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Mary', 8) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[533, 780, 781, 890, 893]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'The Church', 9) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[649, 767, 768, 845]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'The Holy Spirit', 10) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[381, 591, 805, 45, 1182]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Jesus in the Midst', 11) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[294, 847, 833, 901]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_modules (path_id, title, description, part_title, sequence_number)
    values (v_path, 'The Art of Loving', null, null, 3) returning id into v_module;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Readings', 0) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[535, 761, 550, 1125]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_modules (path_id, title, description, part_title, sequence_number)
    values (v_path, 'What is a local community', 'Draft note: the archive holds only a few Urdu texts on the local community. The General Statutes define it; Emmaus calls it a diamond with many facets. An introduction by the formatore is needed.', 'The local community', 4) returning id into v_module;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Readings', 0) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[1487, 1000, 801, 1355, 454, 1256]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_modules (path_id, title, description, part_title, sequence_number)
    values (v_path, 'Jesus in the midst, the soul of the community', null, null, 5) returning id into v_module;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Readings', 0) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[701, 999, 892]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_modules (path_id, title, description, part_title, sequence_number)
    values (v_path, 'The animator who serves', 'Draft note: the archive holds only a few Urdu texts on animating a community. An introduction by the formatore is needed.', 'Leading a community group', 6) returning id into v_module;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Readings', 0) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[52, 526, 638, 1201]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;
  insert into public.formation_modules (path_id, title, description, part_title, sequence_number)
    values (v_path, 'Leading a group meeting', 'Draft note: how to lead a group meeting (Gospel experiences rather than ideas, the Word of Life, Jesus in the midst at the start, groups of 10 to 15) is outlined in the Group leader''s supplement of "Called to be Community" (Living City, 2014). It is copyrighted: the formatore writes this text in their own words, or permission to translate it is asked first.', null, 7) returning id into v_module;
  insert into public.formation_chapters (module_id, title, sequence_number)
    values (v_module, 'Readings', 0) returning id into v_chapter;
  insert into public.formation_posts (chapter_id, document_id, title, sequence_number, posted_by)
    select v_chapter, d.document_id, coalesce(nullif(btrim(d.en_title), ''), nullif(btrim(d.title), ''), 'Document ' || d.document_id), x.ord - 1, v_owner
    from unnest(array[509, 814, 877]) with ordinality as x(id, ord)
    join public.documents d on d.document_id = x.id
    where public.document_is_postable(d.document_id)
    order by x.ord;

  -- The pictures of 145: the cover, and the small ones that only the formatori see.
  update public.formation_paths set thumbnail_path = 'app:img/paths/communities/cover.svg' where id = v_path;
  update public.formation_modules set image_path = 'app:img/paths/communities/m' || lpad((sequence_number + 1)::text, 2, '0') || '.svg' where path_id = v_path;

  -- The lines of 207, written down in its table too, so that running 207 again changes nothing.
  insert into public._module_lines_207 (module_id, old_description) select id, description from public.formation_modules where path_id = v_path
    on conflict (module_id) do nothing;
  update public.formation_modules m set description = l.line || coalesce(E'\n' || nullif(btrim(m.description), ''), '')
    from (values
      ('Chiara and the birth of the focolare', 'How the first community began, in Trent'),
      ('Experiences of the first times', 'The first companions tell their own story'),
      ('The Twelve Points', 'The heart of the spirituality, one point at a time'),
      ('The Art of Loving', 'How to love everyone, and to be the first to love'),
      ('What is a local community', 'Who belongs to it, and what holds it together'),
      ('Jesus in the midst, the soul of the community', 'Why his presence comes before everything else'),
      ('The animator who serves', 'To lead is to serve and to love'),
      ('Leading a group meeting', 'The Word of Life and sharing our experiences')
    ) as l(title, line)
   where m.path_id = v_path and m.title = l.title;
end $$;

notify pgrst, 'reload schema';

-- Check: every row true. If row 4 is false, its sentence says which documents were not found: send it to the developer.
with p as (select * from public.formation_paths where title = 'Formation Course for Local Community Animators'),
     m as (select fm.* from public.formation_modules fm join p on p.id = fm.path_id),
     c as (select fc.* from public.formation_chapters fc join m on m.id = fc.module_id),
     t as (select fp.* from public.formation_posts fp join c on c.id = fp.chapter_id),
     missing as (select string_agg(x::text, ', ') as ids from unnest(array[536, 546, 565, 302, 1474, 1089, 1428, 1100, 1099, 541, 843, 838, 874, 834, 510, 837, 809, 870, 830, 624, 627, 531, 864, 772, 769, 581, 553, 593, 785, 784, 841, 828, 849, 832, 552, 633, 861, 912, 538, 573, 844, 829, 527, 24, 592, 816, 792, 808, 533, 780, 781, 890, 893, 649, 767, 768, 845, 381, 591, 805, 45, 1182, 294, 847, 833, 901, 535, 761, 550, 1125, 1487, 1000, 801, 1355, 454, 1256, 701, 999, 892, 52, 526, 638, 1201, 509, 814, 877]) x where x not in (select document_id from t where document_id is not null))
select 1 as n, 'The path for the Local Community Animators is there, once' as item, (select count(*) = 1 from p) as ok
union all select 2, 'It has an owner who is an Admin', (select count(*) = 1 from p join public.user_roles r on r.user_id = p.owner_id and r.role = 'admin')
union all select 3, 'It has 8 modules and 19 chapters', (select count(*) = 8 from m) and (select count(*) = 19 from c)
union all select 4, 'It has its 86 texts' || coalesce(': missing ' || (select ids from missing), ''), (select ids is null from missing) and (select count(*) = 86 from t)
union all select 5, 'Every chapter has at least one text', not exists (select 1 from c where not exists (select 1 from t where t.chapter_id = c.id))
union all select 6, 'Every module has its line and its picture', (select count(*) = 8 from m join public._module_lines_207 o on o.module_id = m.id where m.image_path is not null and m.description is not null)
union all select 7, 'It has its cover', (select count(*) = 1 from p where thumbnail_path is not null)
order by n;
