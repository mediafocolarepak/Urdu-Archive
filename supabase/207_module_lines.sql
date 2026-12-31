-- 207_module_lines.sql
-- One short line under the title of every module of the six formation paths (Owner's decision, 2026-12-31).
--
-- 1. The new list of a path shows each module on one line: its number, its title and one line on what it is about. This file writes
--    those 66 lines, in English, as the FIRST line of the module's description (table formation_modules).
-- 2. Nothing is lost: a description that was already there stays, under the new line. It is read when the module is open. The lines
--    that begin with "Draft note:" are now seen only by those who prepare the path.
-- 3. The formatori correct a line in the app: open the module, Edit, first line of the description.
--
-- Run it AFTER the code of the same pull request is live. Before that, the old page would show the line above the old description:
-- harmless. Safe to run again: a module already done is not touched, not even if its line was corrected in the app since.
-- To undo:  update public.formation_modules m set description = o.old_description from public._module_lines_207 o where o.module_id = m.id;

create table if not exists public._module_lines_207 (module_id bigint primary key, old_description text, done_at timestamptz not null default now());
alter table public._module_lines_207 enable row level security;  -- no policy: only the SQL Editor reads it

create temp table if not exists _lines_207 (path_title text, module_title text, line text);
truncate _lines_207;
insert into _lines_207 (path_title, module_title, line) values
  ('Formation Course for Pre-Volunteers of God', 'Chiara Lubich', 'Her life, told by her and by those who knew her'),
  ('Formation Course for Pre-Volunteers of God', 'The Ideal and the story of the Movement', 'From wartime Trent to the whole world'),
  ('Formation Course for Pre-Volunteers of God', 'The Twelve Points', 'The heart of the spirituality, one point at a time'),
  ('Formation Course for Pre-Volunteers of God', 'The tools of collective spirituality', 'How we help one another to live unity'),
  ('Formation Course for Pre-Volunteers of God', 'The Seven Colours', 'One love, seven ways to live it'),
  ('Formation Course for Pre-Volunteers of God', 'How the Volunteers were born', 'The beginnings, and Chiara’s messages'),
  ('Formation Course for Pre-Volunteers of God', 'Who is a Volunteer: vocation and life', 'What a Volunteer chooses, with experiences of life'),
  ('Formation Course for Pre-Volunteers of God', 'The Nucleus', 'The small group in which Volunteers grow together'),
  ('Formation Course for Pre-Volunteers of God', 'Chiara''s message to the Volunteers', 'Her words and her answers to them'),
  ('Formation Course for Pre-Volunteers of God', 'Constitution and Statutes', 'The Rule that guides our life'),
  ('Formation Course for the Gen 2', 'Chiara Lubich', 'Her life and her vocation, told in her own words'),
  ('Formation Course for the Gen 2', 'The Ideal and the story of the Movement', 'From wartime Trent to the whole world'),
  ('Formation Course for the Gen 2', 'The Twelve Points', 'The heart of the spirituality, one point at a time'),
  ('Formation Course for the Gen 2', 'The Art of Loving and the tools', 'How to live it every day, alone and together'),
  ('Formation Course for the Gen 2', 'The Seven Colours', 'One love, seven ways to live it'),
  ('Formation Course for the Gen 2', 'How the Gen were born', 'The first Gen, and what Chiara told them'),
  ('Formation Course for the Gen 2', 'Who is a Gen: vocation and life', 'What a Gen chooses, and why'),
  ('Formation Course for the Gen 2', 'The Gen unit', 'The small group in which the Gen grow together'),
  ('Formation Course for the Gen 2', 'Chiara to the Gen and the Genfests', 'What she said to the young people of the world'),
  ('Formation Course for the Gen 2', 'Towards a united world', 'What the Gen do so that all may be one'),
  ('Formation Course for the Gen 2', 'The General Statutes', 'The Rule that guides our life'),
  ('Formation Course for New Families', 'Chiara Lubich', 'Her life, told by her and by those who knew her'),
  ('Formation Course for New Families', 'The Ideal and the story of the Movement', 'From wartime Trent to the whole world'),
  ('Formation Course for New Families', 'The Twelve Points', 'The heart of the spirituality, one point at a time'),
  ('Formation Course for New Families', 'The Art of Loving and the tools', 'How to live it every day, alone and together'),
  ('Formation Course for New Families', 'The Seven Colours', 'One love, seven ways to live it'),
  ('Formation Course for New Families', 'How New Families were born', 'The first families, and how it all began'),
  ('Formation Course for New Families', 'The family in God''s plan', 'What God had in mind for every family'),
  ('Formation Course for New Families', 'Living the Ideal in marriage', 'The love of husband and wife, day by day'),
  ('Formation Course for New Families', 'Suffering in the family and Jesus Forsaken', 'Where to find strength when it is hard'),
  ('Formation Course for New Families', 'Chiara to the families and the Family Fest', 'Her messages and her answers to families'),
  ('Formation Course for New Families', 'Experiences of families', 'Families tell how they live the Gospel'),
  ('Formation Course for New Families', 'The General Statutes', 'The Rule that guides our life'),
  ('Formation Course for Local Community Animators', 'Chiara and the birth of the focolare', 'How the first community began, in Trent'),
  ('Formation Course for Local Community Animators', 'Experiences of the first times', 'The first companions tell their own story'),
  ('Formation Course for Local Community Animators', 'The Twelve Points', 'The heart of the spirituality, one point at a time'),
  ('Formation Course for Local Community Animators', 'The Art of Loving', 'How to love everyone, and to be the first to love'),
  ('Formation Course for Local Community Animators', 'What is a local community', 'Who belongs to it, and what holds it together'),
  ('Formation Course for Local Community Animators', 'Jesus in the midst, the soul of the community', 'Why his presence comes before everything else'),
  ('Formation Course for Local Community Animators', 'The animator who serves', 'To lead is to serve and to love'),
  ('Formation Course for Local Community Animators', 'Leading a group meeting', 'The Word of Life and sharing our experiences'),
  ('Formation Course for the Gen 3 and Teens', 'Chiara as a child', 'Chiara tells of when she was small'),
  ('Formation Course for the Gen 3 and Teens', 'The adventure begins in Trent', 'The first friends of Chiara, during the war'),
  ('Formation Course for the Gen 3 and Teens', 'Living the Word', 'The Gospel lived by the Gen 3'),
  ('Formation Course for the Gen 3 and Teens', 'Jesus Forsaken, our secret', 'What to do when something hurts'),
  ('Formation Course for the Gen 3 and Teens', 'Mary, our mother', 'Who she is, and why we love her'),
  ('Formation Course for the Gen 3 and Teens', 'The art of loving', 'Love everyone, and be the first to love'),
  ('Formation Course for the Gen 3 and Teens', 'The Marian School', 'God who is Love, the Trinity, creation'),
  ('Formation Course for the Gen 3 and Teens', 'The little flame', 'A book by Chiara on the life of God in us'),
  ('Formation Course for the Gen 3 and Teens', 'Vices and virtues', 'A book by Chiara on what holds us back and what helps'),
  ('Formation Course for the Gen 3 and Teens', 'Who are the Gen 3', 'How Chiara would like the Gen 3 to be'),
  ('Formation Course for the Gen 3 and Teens', 'Chiara answers the Gen 3', 'Their questions, her answers'),
  ('Formation Course for the Gen 3 and Teens', 'Teens for Unity: towards a united world', 'Run4Unity and what we can do together'),
  ('Formation Course for the Gen 4 and Children', 'God creates the world', 'How everything began'),
  ('Formation Course for the Gen 4 and Children', 'Noah and Abraham', 'Two friends of God'),
  ('Formation Course for the Gen 4 and Children', 'Moses and God''s people', 'God sets his people free'),
  ('Formation Course for the Gen 4 and Children', 'Jesus is born', 'Christmas, with wishes and songs'),
  ('Formation Course for the Gen 4 and Children', 'Jesus teaches us to love', 'Small stories of the Word of Life'),
  ('Formation Course for the Gen 4 and Children', 'Jesus among us and Jesus Forsaken', 'Jesus is with us, also when we are sad'),
  ('Formation Course for the Gen 4 and Children', 'Mary, our mother', 'The mother of Jesus, and our mother'),
  ('Formation Course for the Gen 4 and Children', 'Chiara as a child', 'Stories of Chiara when she was small'),
  ('Formation Course for the Gen 4 and Children', 'Chiara''s friends tell their story', 'Ginetta and Dori speak to the children'),
  ('Formation Course for the Gen 4 and Children', 'Chiara talks with the Gen 4', 'Children ask, Chiara answers'),
  ('Formation Course for the Gen 4 and Children', 'The art of loving', 'Songs and games to learn to love'),
  ('Formation Course for the Gen 4 and Children', 'Games and feasts', 'Let us play together'),
  ('Formation Course for the Gen 4 and Children', 'Stories of children', 'What other children did out of love');

with todo as (
  insert into public._module_lines_207 (module_id, old_description)
  select m.id, m.description
    from _lines_207 l
    join public.formation_paths p on p.title = l.path_title
    join public.formation_modules m on m.path_id = p.id and m.title = l.module_title
  on conflict (module_id) do nothing
  returning module_id
)
update public.formation_modules m
   set description = l.line || coalesce(E'\n' || nullif(btrim(m.description), ''), '')
  from _lines_207 l join public.formation_paths p on p.title = l.path_title
 where m.path_id = p.id and m.title = l.module_title and m.id in (select module_id from todo);

-- Check: every row true. A false row means that a path or a module has another title in the app: tell the developer which row it is.
select row_number() over (order by l.path_title) as n,
       l.path_title || ': its ' || count(*) || ' modules have their line' as item,
       count(*) = count(o.module_id) as ok
  from _lines_207 l
  left join public.formation_paths p on p.title = l.path_title
  left join public.formation_modules m on m.path_id = p.id and m.title = l.module_title
  left join public._module_lines_207 o on o.module_id = m.id
 group by l.path_title
 order by n;
