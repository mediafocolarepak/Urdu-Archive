// Formation paths (Fase A: gerarchia contenuti, migrazione 73 - Fase B: iscrizione, migrazione
// 74). Chatroom/quiz/attestato ancora non costruiti (Fasi C/D). Un post qui e' solo titolo+testo
// libero (niente collegamento a un documento, a differenza di board_posts) per contenere lo
// scope della prima passata - vedi discussione in chat del 10/09/2026.
//
// Iscrizione (Fase B): "Enroll" e' visibile solo su un percorso pubblicato, e solo prima della
// scadenza (se impostata) - il vero controllo e' server-side in enroll_in_formation_path()
// (74_formation_enrollments.sql), questo e' solo per non mostrare un bottone che fallirebbe.
// Il ritiro non ha invece nessuna scadenza. Il conteggio e' pubblico; l'elenco nominativo
// (formation_enrollees) e' visibile solo al proprietario o a Coordinator/Admin, stesso schema
// del "Who?" delle bacheche (72_board_post_reads.sql).

import { ico } from './icons.js?v=p20261231094036';
import { URDU_SCRIPT, titleTrioHtml, sb, State, esc, withStatus, canReviewApplications, quiet, isDeptLead, isAdmin, optionsHtml, labelOf, today, nameMapForIds, confirmPopup, helpLinkHtml } from './core.js?v=p20261231094036';
// The reader (a path read like a book) shows the same document card as the Library, as dashboard.js and matchreview.js do.
import { renderDocDetail } from './docdetail.js?v=p20261231094036';
import { loadReadingPrefs, wireSizeBtns, pagesBar, progressHtml, showProgress, showBookmarkBtn } from './readingprefs.js?v=p20261231094036';

// Thumbnails (migration 93, owner's request to make the catalog "look like Coursera") - a public
// bucket, same shape as board post images (BOARD_MEDIA_BUCKET in core.js), but not shared outside
// this file so it isn't exported from core.js.
const FORMATION_MEDIA_BUCKET = 'formation-media';
// A picture is either a file of the app itself ("app:img/paths/...", the illustrations drawn for the paths, migration
// 145) or a file uploaded to the bucket. Used for a path's cover and, since 145, a module's or a post's picture.
const thumbnailUrl = path => !path ? null : path.startsWith('app:') ? '../' + path.slice(4) : sb.storage.from(FORMATION_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
async function uploadFormationImage(file) {
  const objectPath = `${Date.now()}-${file.name}`.replace(/[^a-zA-Z0-9._-]/g, '_');
  const { error } = await sb.storage.from(FORMATION_MEDIA_BUCKET).upload(objectPath, file, { upsert: true });
  if (error) { alert('Could not upload the picture: ' + error.message); return null; }
  return objectPath;
}
// The picture field of the module and post popups: the current picture, a file to replace it, and a box to remove it.
function pictureFieldHtml(prefix, current, hint) {
  return `<div class="field"><label>Picture <span class="hint">(${hint})</span></label>
    ${current ? `<img src="${esc(thumbnailUrl(current))}" alt="" class="fp-picture-preview">
      <label class="hint" style="display:block;margin:4px 0;"><input type="checkbox" id="${prefix}-pic-remove"> Remove this picture</label>` : ''}
    <input id="${prefix}-pic" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></div>`;
}
// What the picture field asks to save: undefined = leave as it is, null = remove, a path = the new picture.
async function pictureFieldValue(prefix) {
  const file = document.getElementById(`${prefix}-pic`).files[0];
  if (file) { const p = await uploadFormationImage(file); return p === null ? undefined : p; }
  if (document.getElementById(`${prefix}-pic-remove`)?.checked) return null;
  return undefined;
}

// Standard prompt for drafting a quiz with an AI tool (GOVERNANCE.md §2.3), shared by the
// "Copy prompt" button below and the matching Help entry (see supabase/83_formation_ai_prompt_help.sql)
// so both always say the same thing - only the Markdown format actually matters (parseQuizMarkdown below).
const QUIZ_AI_PROMPT = `You are helping build a quiz for an online course module. Based on the module content below, write 8-10 multiple-choice questions in this exact Markdown format (nothing else):

## <question text>
- [ ] <wrong option>
- [ ] <wrong option>
- [x] <correct option>
- [ ] <wrong option>
points: 1

Rules:
- Each question needs at least 2 options and exactly one marked [x] as correct.
- "points: N" is optional (defaults to 1) and, if present, must be its own line right after the last option.
- Do not add numbering, explanations, or any text outside this format.

Module content:
<paste the module's text here>`;

// Parses the Markdown format above into rows ready for formation_quiz_questions. Returns every
// well-formed question plus a human-readable error per malformed one, rather than failing the
// whole import over a single typo - the caller decides whether to import the valid ones anyway.
function parseQuizMarkdown(text) {
  const lines = (text || '').split(/\r?\n/);
  const questions = [];
  const errors = [];
  let current = null;
  let qNum = 0;
  function finalizeCurrent() {
    if (!current) return;
    const opts = current.options;
    const correctCount = opts.filter(o => o.correct).length;
    const label = `Question ${current.num} ("${current.text.slice(0, 40)}")`;
    if (opts.length < 2) { errors.push(`${label}: needs at least 2 options.`); return; }
    if (correctCount !== 1) { errors.push(`${label}: exactly one option must be marked correct (found ${correctCount}).`); return; }
    questions.push({ question_text: current.text, options: opts.map(o => o.text), correct_index: opts.findIndex(o => o.correct), points: current.points });
  }
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const hMatch = line.match(/^##\s+(.+)/);
    if (hMatch) { finalizeCurrent(); qNum++; current = { num: qNum, text: hMatch[1].trim(), options: [], points: 1 }; continue; }
    if (!current) continue;
    const optMatch = line.match(/^-\s*\[([ xX])\]\s*(.+)/);
    if (optMatch) { current.options.push({ correct: optMatch[1].toLowerCase() === 'x', text: optMatch[2].trim() }); continue; }
    const ptsMatch = line.match(/^points:\s*(\d+)/i);
    if (ptsMatch) { current.points = parseInt(ptsMatch[1], 10) || 1; continue; }
  }
  finalizeCurrent();
  if (!qNum) errors.unshift('No questions found - each question must start with a line like "## Question text".');
  return { questions, errors };
}

// A readable preview of a linked document's Urdu text - same idea as boards.js's textPreview()
// (duplicated rather than shared: project convention is modules import only from core.js).
function textPreview(body, maxChars = 280) {
  const trimmed = (body || '').trim();
  return trimmed.length > maxChars ? trimmed.slice(0, maxChars).trim() + '…' : trimmed;
}

// Which chapters are expanded in the tree - in-memory only, resets when switching paths.
let expandedChapters = new Set();
// The same for the modules, and for what a person who follows the course opened under "You are enrolled".
let expandedModules = new Set();
let toolsOpen = new Set();
// Whether the "Who's enrolled?" list is expanded - in-memory only, resets when switching paths.
let enrolleesOpen = false;
// Which of the two chat channels are expanded - in-memory only, resets when switching paths.
let chatOpen = { students: false, formatori: false };
// Which quizzes have their manage/take panel expanded (by quiz id) - resets when switching paths.
let quizManageOpen = new Set();
let quizTakeOpen = new Set();

export async function renderFormationView(main) {
  if (State.formationSelectedPathId) await renderPathDetail(main, State.formationSelectedPathId);
  else await renderCatalog(main);
}

// ---------- Catalog ----------

async function renderCatalog(main) {
  const { data: { user } } = await sb.auth.getUser();
  const paths = await withStatus(sb.from('formation_paths').select('*').order('created_at', { ascending: false }));
  // Preparing paths is work: from My work. In Home a formatore who is an Operator follows them like everyone (core.js quiet()).
  const prepares = State.isFormatore && !quiet();
  const mine = prepares ? paths.filter(p => p.owner_id === user.id) : [];
  const published = paths.filter(p => p.status === 'published' && !mine.some(m => m.id === p.id));
  const audienceList = State.optionListsByName.formation_audience || [];
  const shown = [...mine, ...published].map(p => p.id);
  const [moduleRows, myRows] = shown.length ? await Promise.all([
    withStatus(sb.from('formation_modules').select('path_id').in('path_id', shown)),
    withStatus(sb.from('formation_enrollments').select('path_id,withdrawn_at').eq('user_id', user.id)),
  ]) : [[], []];
  const enrolledIn = new Set(myRows.filter(r => !r.withdrawn_at).map(r => r.path_id));
  const card = isMine => p => renderPathCard(p, audienceList, isMine, moduleRows.filter(m => m.path_id === p.id).length, enrolledIn.has(p.id));
  // Whoever follows a course finds it first.
  const following = published.filter(p => enrolledIn.has(p.id)), others = published.filter(p => !enrolledIn.has(p.id));

  main.innerHTML = `
    <div class="panel">
      <h2>Formation Paths ${helpLinkHtml('formation-paths')}</h2>
      ${prepares ? `
        <h3>My Paths</h3>
        <div class="btn-row" style="margin-bottom:10px;"><button class="btn" id="fp-new">+ New path</button></div>
        <div id="fp-mine" class="fp-cards">${mine.length ? mine.map(card(true)).join('') : '<div class="empty-msg">You haven’t created any path yet.</div>'}</div>
        <h3 style="margin-top:20px;">Catalog</h3>
      ` : ''}
      ${following.length ? `<div class="fp-label">${following.length === 1 ? 'Your course' : 'Your courses'}</div><div class="fp-cards">${following.map(card(false)).join('')}</div>` : ''}
      ${following.length && others.length ? '<div class="fp-label">All the paths</div>' : ''}
      <div id="fp-catalog" class="fp-cards">${others.map(card(false)).join('')}</div>
      ${!published.length && !mine.length ? '<div class="empty-msg">No paths available yet.</div>' : ''}
    </div>`;

  document.querySelectorAll('[data-open-path]').forEach(el => el.addEventListener('click', () => {
    State.formationSelectedPathId = parseInt(el.dataset.openPath, 10);
    expandedChapters = new Set();
    expandedModules = new Set();
    toolsOpen = new Set();
    chatOpen = { students: false, formatori: false };
    quizManageOpen = new Set();
    quizTakeOpen = new Set();
    renderFormationView(main);
  }));

  if (prepares) {
    document.getElementById('fp-new').addEventListener('click', () => openPathPopup({
      onSaved: () => renderFormationView(main),
    }));
  }
}

// A handful of pleasant, fixed gradients (not random per render, so a path's card doesn't
// flicker to a different color on every refresh) - picked by the path's own id, so it stays
// stable for that path forever. Used as a placeholder cover whenever no thumbnail is uploaded,
// so the catalog reads like a grid of course cards (Coursera-style, the owner's reference) even
// before anyone gets around to adding real images.
const CARD_GRADIENTS = [
  'linear-gradient(135deg,#6b4f3b,#a9784f)', 'linear-gradient(135deg,#3b5a4f,#6f9c86)',
  'linear-gradient(135deg,#4f4a6b,#8577ad)', 'linear-gradient(135deg,#6b3b4a,#ad7789)',
  'linear-gradient(135deg,#3b526b,#5f8bad)', 'linear-gradient(135deg,#6b5f3b,#ad9a5f)',
];
// The cover of a path, small and square: it helps to recognise the path, it does not take the place of its words.
function coverHtml(p) {
  const url = thumbnailUrl(p.thumbnail_path);
  if (url) return `<img class="fp-cover" src="${esc(url)}" alt="" loading="lazy">`;
  const initial = (p.title || '?').trim().charAt(0).toUpperCase();
  return `<span class="fp-cover" style="background:linear-gradient(rgba(0,0,0,.28),rgba(0,0,0,.28)),${CARD_GRADIENTS[p.id % CARD_GRADIENTS.length]};" aria-hidden="true">${esc(initial)}</span>`;
}

// "24 January", with the year when it is not this one.
function niceDate(iso) {
  const [y, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return String(iso || '');
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(y === Number(today().slice(0, 4)) ? {} : { year: 'numeric' }) });
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const isClosed = p => !!(p.enrollment_deadline && p.enrollment_deadline < today());
const audienceOf = (p, audienceList) => (p.target_audience ? labelOf(audienceList, p.target_audience) : '');

function renderPathCard(p, audienceList, isMine, moduleCount, enrolled) {
  const state = isMine ? `<span class="fp-state">${p.status === 'draft' ? 'Draft' : (p.status === 'archived' ? 'Archived' : 'Published')}</span>`
    : enrolled ? `<span class="fp-state fp-state-in">${ico('check')}You are enrolled</span>`
    : isClosed(p) ? `<span class="fp-state fp-state-read">${ico('book')}Open for reading</span>`
    : `<span class="fp-state fp-state-open">${ico('people')}${p.enrollment_deadline ? 'Enroll by ' + esc(niceDate(p.enrollment_deadline)) : 'Read it, or enroll'}</span>`;
  const who = audienceOf(p, audienceList);
  const facts = [who && 'For ' + who, p.session_type === 'summer' && 'Summer session', moduleCount && plural(moduleCount, 'module')].filter(Boolean);
  return `
    <button type="button" class="fp-card" data-open-path="${p.id}">
      ${coverHtml(p)}
      <span class="fp-card-text">
        <span class="fp-card-title" dir="auto"${urdu(p.title)}>${esc(p.title)}</span>
        ${p.title_en ? `<span class="fp-soft">${esc(p.title_en)}</span>` : ''}
        ${facts.length ? `<span class="fp-soft">${esc(facts.join(' · '))}</span>` : ''}
        ${state}
      </span>
    </button>`;
}

// ---------- Popup: create/edit a path ----------

function openPathPopup({ path = null, onSaved } = {}) {
  document.getElementById('fp-path-popup')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'fp-path-popup';
  backdrop.className = 'overlay-backdrop';
  const audienceList = State.optionListsByName.formation_audience || [];
  backdrop.innerHTML = `
    <div class="panel overlay-panel">
      <h2 style="margin-top:0;">${path ? 'Edit path' : 'New path'}</h2>
      <div class="field"><label>Title</label><input id="fpp-title" dir="auto" value="${esc(path ? path.title : '')}"></div>
      <div class="field"><label>Description</label><textarea id="fpp-description" dir="auto" rows="3">${esc(path ? path.description : '')}</textarea></div>
      <div class="field"><label>English title <span class="hint">(optional gloss, shown alongside the title above)</span></label><input id="fpp-title-en" value="${esc(path ? path.title_en : '')}"></div>
      <div class="field"><label>English description <span class="hint">(optional)</span></label><textarea id="fpp-description-en" rows="2">${esc(path ? path.description_en : '')}</textarea></div>
      <div class="field"><label>Target audience</label><select id="fpp-audience">${optionsHtml(audienceList, path ? path.target_audience : '', true)}</select></div>
      <div class="field">
        <label>Thumbnail <span class="hint">(shown on the catalog card - optional, a plain color is used if you skip this)</span></label>
        ${path && path.thumbnail_path ? `<div style="margin-bottom:6px;"><img src="${esc(thumbnailUrl(path.thumbnail_path))}" alt="" style="max-width:220px;border-radius:6px;display:block;"></div>` : ''}
        <div class="btn-row" style="margin-bottom:6px;"><button type="button" class="btn secondary" id="fpp-gen-prompt">Generate image prompt</button></div>
        <div id="fpp-prompt-box" style="display:none;margin-bottom:8px;">
          <textarea id="fpp-prompt-text" dir="auto" rows="5" readonly style="font-size:var(--fs-1);"></textarea>
          <div class="btn-row" style="margin-top:4px;"><button type="button" class="btn secondary" id="fpp-copy-prompt" style="padding:4px 10px;">Copy</button>
            <span class="hint">Paste this into an AI image tool (Midjourney, ChatGPT/DALL-E, Copilot...), then upload the image it gives you below.</span></div>
        </div>
        <input id="fpp-thumbnail" type="file" accept="image/jpeg,image/png,image/webp,image/gif">
      </div>
      <div class="field"><label>Session type</label><select id="fpp-session">
        <option value="regular" ${!path || path.session_type === 'regular' ? 'selected' : ''}>Regular (October-May)</option>
        <option value="summer" ${path && path.session_type === 'summer' ? 'selected' : ''}>Summer (June-September)</option>
      </select></div>
      <div class="field-grid">
        <div class="field"><label>Course starts</label><input type="date" id="fpp-starts" value="${esc(path ? path.course_starts_at : '')}"></div>
        <div class="field"><label>Course ends</label><input type="date" id="fpp-ends" value="${esc(path ? path.course_ends_at : '')}"></div>
        <div class="field"><label>Enrollment deadline</label><input type="date" id="fpp-deadline" value="${esc(path ? path.enrollment_deadline : '')}"></div>
      </div>
      <div class="btn-row" style="justify-content:flex-end;">
        <button class="btn secondary" id="fpp-cancel">Cancel</button>
        <button class="btn" id="fpp-save">Save</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });
  document.getElementById('fpp-cancel').addEventListener('click', () => backdrop.remove());

  // Image prompt (owner's request, session of 2026-09-18): not automatic generation - that needs
  // a paid API and a secret key this vanilla-JS/no-backend app has nowhere safe to keep (see
  // QUIZ_AI_PROMPT above for the same reasoning applied to quizzes) - just a well-formed prompt
  // built from the path's own title/description/audience, for the formatore to paste into
  // whatever AI image tool they already use, then upload the result via the file input below.
  document.getElementById('fpp-gen-prompt').addEventListener('click', () => {
    const title = document.getElementById('fpp-title').value.trim();
    if (!title) { alert('Please enter a title first.'); return; }
    const description = document.getElementById('fpp-description').value.trim();
    const audienceSel = document.getElementById('fpp-audience');
    const audienceLabel = audienceSel.selectedOptions[0] && audienceSel.selectedOptions[0].value ? audienceSel.selectedOptions[0].textContent.trim() : '';
    const promptText = [
      'Create a vibrant, modern cover illustration for an online course catalog card (16:9, landscape).',
      `Course title: "${title}"`,
      description ? `Course theme: ${description}` : null,
      audienceLabel ? `Audience: ${audienceLabel}` : null,
      'Style: colourful, contemporary, flat/illustrative design, welcoming and energetic mood, suitable for a Catholic formation/spirituality learning platform.',
      'No text, letters, numbers or logos anywhere in the image.',
    ].filter(Boolean).join('\n');
    document.getElementById('fpp-prompt-text').value = promptText;
    document.getElementById('fpp-prompt-box').style.display = 'block';
  });
  document.getElementById('fpp-copy-prompt').addEventListener('click', async () => {
    const text = document.getElementById('fpp-prompt-text').value;
    try { await navigator.clipboard.writeText(text); alert('Prompt copied - paste it into your AI image tool of choice.'); }
    catch { alert('Could not copy automatically - select the text above and copy it manually.'); }
  });

  document.getElementById('fpp-save').addEventListener('click', async () => {
    const title = document.getElementById('fpp-title').value.trim();
    if (!title) { alert('Title is required.'); return; }
    let thumbnail_path = path ? path.thumbnail_path : null;
    const file = document.getElementById('fpp-thumbnail').files[0];
    if (file) {
      thumbnail_path = await uploadFormationImage(file);
      if (!thumbnail_path) return;
    }
    const row = {
      title,
      description: document.getElementById('fpp-description').value.trim() || null,
      title_en: document.getElementById('fpp-title-en').value.trim() || null,
      description_en: document.getElementById('fpp-description-en').value.trim() || null,
      thumbnail_path,
      target_audience: document.getElementById('fpp-audience').value || null,
      session_type: document.getElementById('fpp-session').value,
      course_starts_at: document.getElementById('fpp-starts').value || null,
      course_ends_at: document.getElementById('fpp-ends').value || null,
      enrollment_deadline: document.getElementById('fpp-deadline').value || null,
    };
    if (path) await withStatus(sb.from('formation_paths').update(row).eq('id', path.id), 'Saving...');
    else await withStatus(sb.from('formation_paths').insert(row), 'Saving...');
    backdrop.remove();
    if (onSaved) onSaved();
  });
}

// ---------- Popup: create/edit a post ----------

function openPostPopup({ chapterId, post = null, sequence = 0, onSaved }) {
  document.getElementById('fp-post-popup')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'fp-post-popup';
  backdrop.className = 'overlay-backdrop';
  backdrop.innerHTML = `
    <div class="panel overlay-panel">
      <h2 style="margin-top:0;">${post ? 'Edit post' : 'New post'}</h2>
      <div class="field"><label>Title</label><input id="fppost-title" value="${esc(post ? post.title : '')}"></div>
      <div class="field"><label>Text${post && post.document_id != null ? ' <span class="hint">(optional: the post shows a document)</span>' : ''}</label><textarea id="fppost-body" dir="auto" rows="8">${esc(post ? post.body : '')}</textarea></div>
      ${pictureFieldHtml('fppost', post && post.image_path, "optional: without one the post shows its module's picture")}
      <div class="btn-row" style="justify-content:flex-end;">
        <button class="btn secondary" id="fppost-cancel">Cancel</button>
        <button class="btn" id="fppost-save">Save</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });
  document.getElementById('fppost-cancel').addEventListener('click', () => backdrop.remove());
  document.getElementById('fppost-save').addEventListener('click', async () => {
    const title = document.getElementById('fppost-title').value.trim();
    const body = document.getElementById('fppost-body').value.trim();
    if (!title) { alert('Title is required.'); return; }
    // A post that shows a document may have no text of its own (the database requires one or the other).
    if (!body && !(post && post.document_id != null)) { alert('Text is required.'); return; }
    const image_path = await pictureFieldValue('fppost');
    const row = { title, body: body || null };
    if (image_path !== undefined) row.image_path = image_path;
    if (post) await withStatus(sb.from('formation_posts').update(row).eq('id', post.id), 'Saving...');
    else await withStatus(sb.from('formation_posts').insert({ ...row, chapter_id: chapterId, sequence_number: sequence }), 'Saving...');
    backdrop.remove();
    if (onSaved) onSaved();
  });
}

// ---------- Path detail ----------

async function renderPathDetail(main, pathId) {
  const { data: { user } } = await sb.auth.getUser();
  const path = await withStatus(sb.from('formation_paths').select('*').eq('id', pathId).maybeSingle());
  if (!path) { State.formationSelectedPathId = null; return renderFormationView(main); }

  // Flattened structure (migration 92): Path -> Module -> Chapter -> Post, one level shallower
  // than the original Path -> Year -> Module -> Chapter -> Post - "Anni" added a hierarchy level
  // almost nobody used (see PROJECT_HANDOFF_v29+ / GOVERNANCE.md session notes 2026-09-18).
  const modules = await withStatus(sb.from('formation_modules').select('*').eq('path_id', pathId).order('sequence_number').order('id'));
  const moduleIds = modules.map(m => m.id);
  const chapters = moduleIds.length ? await withStatus(sb.from('formation_chapters').select('*').in('module_id', moduleIds).order('sequence_number').order('id')) : [];
  const chapterIds = chapters.map(c => c.id);
  const posts = chapterIds.length ? await withStatus(sb.from('formation_posts').select('*').in('chapter_id', chapterIds).order('sequence_number').order('id')) : [];

  // Posts can optionally link an archive document (added via "+ Path" from Dashboard/My Space) -
  // same doc/text lookup pattern as renderBoardsView in boards.js.
  const docIds = [...new Set(posts.filter(p => p.document_id != null).map(p => p.document_id))];
  const docById = {}, textById = {};
  let docTexts = [];
  if (docIds.length) {
    const docs = await withStatus(sb.from('documents').select('document_id,title,en_title,ur_title,it_title,it_title_translated,original_title').in('document_id', docIds));
    for (const d of docs) docById[d.document_id] = d;
    docTexts = docIds;
  }

  // Co-authors (migration 82): any editor works the path exactly like the owner (can_edit_path()
  // server-side); only the owner or the Formation lead may add/remove co-authors themselves.
  const editorRows = await withStatus(sb.from('formation_path_editors').select('user_id,created_at').eq('path_id', pathId));
  const isCoAuthor = editorRows.some(e => e.user_id === user.id);
  const canManageCoAuthors = !quiet() && (path.owner_id === user.id || isDeptLead('FORM') || isAdmin());
  const editorNames = await nameMapForIds(editorRows.map(e => e.user_id));
  const editorProfileByUid = Object.fromEntries(Object.entries(editorNames).map(([uid, name]) => [uid, { full_name: name }]));
  let formMemberOptions = [];
  if (canManageCoAuthors) {
    const formMembers = await withStatus(sb.from('department_members').select('user_id').eq('department_code', 'FORM'));
    const candidateIds = formMembers.map(m => m.user_id).filter(uid => uid !== path.owner_id && !editorRows.some(e => e.user_id === uid));
    if (candidateIds.length) {
      const candidateNames = await nameMapForIds(candidateIds);
      formMemberOptions = candidateIds.map(uid => [uid, candidateNames[uid]]);
    }
  }

  const audienceList = State.optionListsByName.formation_audience || [];
  const canEdit = !quiet() && (path.owner_id === user.id || isCoAuthor || canReviewApplications());
  // The first lines of each text help whoever prepares the path; readers do not wait for them.
  if (canEdit && docTexts.length) {
    const texts = await withStatus(sb.from('document_texts').select('document_id,body,reviewed').in('document_id', docTexts));
    for (const t of texts) textById[t.document_id] = t;
  }
  const canSeeEnrollees = canEdit;  // owner or Coordinator/Admin - formation_enrollees() checks this itself too

  const partNumbers = numberParts(modules), partOf = partOfModules(modules);
  const chaptersOf = moduleId => chapters.filter(c => c.module_id === moduleId);
  const postsOf = chapterId => posts.filter(p => p.chapter_id === chapterId);

  const badge = path.status === 'draft' ? 'Draft' : (path.status === 'archived' ? 'Archived' : 'Published');

  // Read like a book (Owner's request, 2026-11-12): every post in the path's order, and the person's bookmark (migration
  // 139). If 139 hasn't been run yet the bookmark is simply absent, the rest works.
  const bookItems = bookOrder(modules, chapters, posts);
  let bookmarkPostId = null;
  if (bookItems.length) {
    const { data: bm } = await sb.from('formation_bookmarks').select('post_id').eq('path_id', pathId).eq('user_id', user.id).maybeSingle();
    if (bm && bookItems.some(it => it.post.id === bm.post_id)) bookmarkPostId = bm.post_id;
  }
  const childrens = /gen ?4/i.test(`${path.title} ${path.title_en || ''} ${audienceOf(path, audienceList)}`);  // the only path whose modules keep their picture, small
  reader = { main, pathId, pathTitle: path.title, modules, partOf, childrens, items: bookItems, docById, index: 0, bookmarkPostId, userId: user.id, loading: false };
  const bookmarkItem = bookItems.find(it => it.post.id === bookmarkPostId);

  let myEnrollment = null, enrolledCount = 0;
  if (path.status === 'published') {
    const [myRow, countRows] = await Promise.all([
      withStatus(sb.from('formation_enrollments').select('withdrawn_at').eq('path_id', pathId).eq('user_id', user.id).maybeSingle()),
      withStatus(sb.rpc('formation_enrollment_counts', { path_ids: [pathId] })),
    ]);
    myEnrollment = myRow;
    enrolledCount = (countRows[0] && countRows[0].enrolled_count) || 0;
  }
  const isEnrolled = myEnrollment && !myEnrollment.withdrawn_at;
  const deadlinePassed = isClosed(path);
  // Discussion (students channel): only makes sense once the path is actually published (that's
  // when enrollment - and so a cohort to talk to - exists); the owner can still see it in draft
  // via canEdit, matching formation_chat_messages' RLS (owner always qualifies for their channel).
  const canSeeStudentsChat = path.status === 'published' && (isEnrolled || canEdit);
  // Formatori notes: works even in draft, deliberately - see 75_formation_chat.sql.
  const canSeeFormatoriChat = (State.isFormatore && !quiet()) || canReviewApplications();

  // Quiz/attestato (Fase D): riservati, non "sempre pubblici" come i post - vedi
  // 76_formation_quizzes.sql. canTakeQuiz ricalca canSeeStudentsChat (iscritto o proprietario),
  // ma senza il vincolo "solo se pubblicato": il proprietario deve poter provare il proprio
  // quiz anche mentre il percorso e' ancora in bozza.
  const canManageQuiz = canEdit;
  const canTakeQuiz = isEnrolled || canEdit;
  let quizzes = [], passedQuizIds = new Set(), latestAttemptByQuiz = {}, myCertificate = null;
  if (canManageQuiz || canTakeQuiz) {
    quizzes = await withStatus(sb.from('formation_quizzes').select('*').eq('path_id', pathId));
    const quizIds = quizzes.map(q => q.id);
    const myAttempts = quizIds.length
      ? await withStatus(sb.from('formation_quiz_attempts').select('quiz_id,passed,score_percent').eq('user_id', user.id).in('quiz_id', quizIds).order('submitted_at', { ascending: false }))
      : [];
    for (const a of myAttempts) {
      if (a.passed) passedQuizIds.add(a.quiz_id);
      if (!latestAttemptByQuiz[a.quiz_id]) latestAttemptByQuiz[a.quiz_id] = a;  // rows already newest-first
    }
    myCertificate = await withStatus(sb.from('formation_certificates').select('*').eq('path_id', pathId).eq('user_id', user.id).maybeSingle());
  }
  const finalQuiz = quizzes.find(q => q.kind === 'final') || null;
  const quizByModule = {}; for (const q of quizzes.filter(q => q.kind === 'module')) quizByModule[q.module_id] = q;
  const quizCtx = { canManage: canManageQuiz, canTake: canTakeQuiz, passedQuizIds, latestAttemptByQuiz, quizByModule };

  const who = audienceOf(path, audienceList);
  const parts = Object.keys(partNumbers).length;
  const facts = [who && 'For ' + who, path.session_type === 'summer' && 'Summer session', parts > 1 && plural(parts, 'part'), modules.length && plural(modules.length, 'module')].filter(Boolean);
  const published = path.status === 'published';
  const bookmarkHtml = bookmarkItem ? `<div class="fp-bookmark-note" dir="auto"><span class="fp-soft">Your bookmark</span>Module ${bookmarkItem.moduleNumber} &middot; ${esc(bookmarkItem.post.title)}</div>` : '';
  const readBtnHtml = bookItems.length ? `<button type="button" class="btn big-btn fp-door-btn" id="fp-start-reading">${ico('book')} ${bookmarkItem ? 'Continue reading' : 'Start reading'}</button>` : '<p>There is nothing to read yet.</p>';
  const dates = path.course_starts_at || path.course_ends_at;
  const enrolledText = `${enrolledCount} enrolled`;

  // Two ways to use a path, one beside the other and unlike at first sight (Owner's decision, 2026-12-31): read it, or follow the course.
  const doorsHtml = `
    <div class="fp-label">${published ? 'Two ways to use this path' : 'Read this path'}</div>
    <div class="fp-doors${published ? '' : ' fp-one'}">
      <section class="fp-door fp-door-read">
        <h3>${ico('book')}Read on your own</h3>
        <p>${published ? 'Open to everyone, now. At your own pace, with a bookmark.' : 'Only the formatori see it until it is published.'}</p>
        ${bookmarkHtml}${readBtnHtml}
      </section>
      ${published ? `<section class="fp-door ${deadlinePassed ? 'fp-door-closed' : 'fp-door-course'}">
        <h3>${ico('people')}Follow the course</h3>
        ${deadlinePassed ? '<p><strong>Enrollment is closed for this path.</strong></p>' : `<ul><li>${ico('chat')}Discussion</li><li>${ico('pencil')}Quizzes</li><li>${ico('certificate')}Certificate</li></ul>
        <button type="button" class="btn big-btn fp-door-btn" id="fp-enroll">Enroll</button>`}
      </section>` : ''}
    </div>
    ${published ? `<p class="fp-when">${ico('clock')}<span>${[
      !deadlinePassed && path.enrollment_deadline ? `Enroll by <strong>${esc(niceDate(path.enrollment_deadline))}</strong>.` : '',
      path.course_starts_at && path.course_ends_at ? `The course goes from ${esc(niceDate(path.course_starts_at))} to ${esc(niceDate(path.course_ends_at))}.` : (dates ? `The course ${path.course_starts_at ? 'starts' : 'ends'} on ${esc(niceDate(dates))}.` : ''),
      enrolledText + '.'].filter(Boolean).join(' ')}</span></p>` : ''}`;

  // Whoever follows the course finds one thing to do at the top, then how far they are, then the tools of the course.
  const moduleQuizzes = quizzes.filter(q => q.kind === 'module'), passedCount = moduleQuizzes.filter(q => passedQuizIds.has(q.id)).length;
  const toolBtn = (id, icon, label) => `<button type="button" class="fp-tool" data-fp-tool="${id}" aria-expanded="${toolsOpen.has(id)}">${ico(icon)}${label}</button>`;
  const toolBox = (id, html) => `<div class="fp-tool-box" data-fp-tool-box="${id}"${toolsOpen.has(id) ? '' : ' hidden'}>${html}</div>`;
  const certificateHtml = myCertificate ? `<div>${ico('certificate')} Certificate earned on ${esc(niceDate(myCertificate.issued_at))} &middot; code ${esc(myCertificate.certificate_code)}</div>`
    : `<div>${quizzes.length ? 'You receive the certificate when you have passed all the quizzes of the path.' : 'The certificate comes when the formatori have added the quizzes and you have passed them.'}</div>`;
  const enrolledHtml = `
    <section class="fp-door fp-door-course fp-enrolled">
      <h3>${ico('people')}You are enrolled &#10003;</h3>
      ${path.course_ends_at ? `<p>The course ends on ${esc(niceDate(path.course_ends_at))}. ${enrolledText}.</p>` : `<p>${enrolledText}.</p>`}
      ${moduleQuizzes.length ? `<div class="fp-steps" aria-hidden="true">${moduleQuizzes.map((q, i) => `<i${i < passedCount ? ' class="on"' : ''}></i>`).join('')}</div><p class="fp-soft">${passedCount} of ${plural(moduleQuizzes.length, 'quiz').replace('quizs', 'quizzes')} passed</p>` : ''}
      ${bookmarkHtml}${readBtnHtml}
      <div class="fp-tools">${toolBtn('chat', 'chat', 'Discussion')}${finalQuiz ? toolBtn('final', 'pencil', 'Final exam') : ''}${toolBtn('certificate', 'certificate', 'Certificate')}</div>
      ${toolBox('chat', chatSectionHtml('students', '', true))}
      ${finalQuiz && !canManageQuiz ? toolBox('final', quizBlockHtml('final', null, finalQuiz, quizCtx)) : ''}
      ${toolBox('certificate', certificateHtml)}
    </section>`;

  const workHtml = canEdit || canSeeFormatoriChat ? `
    <section class="panel fp-work">
      <h3>Prepare this path</h3>
      ${canEdit ? `<div class="btn-row">
        <button class="btn secondary" id="fp-edit-details">Edit details</button>
        ${!published ? '<button class="btn secondary" id="fp-publish">Publish</button>' : '<button class="btn secondary" id="fp-archive">Archive</button>'}
        ${canSeeEnrollees && published ? `<button class="btn secondary" id="fp-toggle-enrollees" aria-expanded="${enrolleesOpen}">Who is enrolled?</button>` : ''}
        <button class="btn danger" id="fp-delete-path">Delete path</button>
      </div>
      <div id="fp-enrollees-list" class="hint" style="display:${enrolleesOpen ? 'block' : 'none'};margin-top:8px;"></div>` : ''}
      ${(canEdit && (editorRows.length || canManageCoAuthors)) ? renderCoAuthorsSectionHtml(editorRows, editorProfileByUid, canManageCoAuthors, formMemberOptions) : ''}
      ${isEnrolled ? '' : chatSectionHtml('students', 'Discussion', canSeeStudentsChat)}
      ${chatSectionHtml('formatori', 'Formatori notes (visible only to formatori)', canSeeFormatoriChat)}
      ${canManageQuiz ? `<div class="fp-label">Final exam</div>${quizBlockHtml('final', null, finalQuiz, quizCtx)}` : ''}
    </section>` : '';

  main.innerHTML = `
    <div class="fp-page">
      <div class="fp-side">
        <div class="fp-top"><button class="btn secondary back-btn" id="fp-back">&lsaquo; Back</button>${published ? '' : `<span class="fp-state">${badge}</span>`}</div>
        <section class="panel fp-about">
          <div class="fp-about-head">${coverHtml(path)}<div>
            <h2 dir="auto"${urdu(path.title)}>${esc(path.title)}</h2>
            ${path.title_en ? `<div class="fp-soft">${esc(path.title_en)}</div>` : ''}
            ${facts.length ? `<div class="fp-soft">${esc(facts.join(' · '))}</div>` : ''}
          </div></div>
          ${path.description ? `<p dir="auto"${urdu(path.description)}>${esc(path.description)}</p>` : ''}
          ${path.description_en ? `<p class="fp-soft">${esc(path.description_en)}</p>` : ''}
        </section>
        ${isEnrolled ? enrolledHtml : doorsHtml}
        ${workHtml}
      </div>
      <div class="fp-main" id="fp-tree">
        <div class="fp-label">What you will find</div>
        ${canEdit ? '<div class="btn-row" style="margin-bottom:10px;"><button class="btn" id="fp-add-module">+ Add module</button></div>' : ''}
        ${modules.length ? modules.map((m, i) => partHeadingHtml(m, partNumbers) + renderModuleBlock(m, i + 1, chaptersOf(m.id), postsOf, canEdit, quizCtx, docById, textById)).join('') : '<div class="empty-msg">No modules yet.</div>'}
        ${isEnrolled ? '<button type="button" class="btn secondary fp-withdraw" id="fp-withdraw">Withdraw</button>' : ''}
      </div>
    </div>`;

  document.getElementById('fp-back').addEventListener('click', () => {
    State.formationSelectedPathId = null;
    renderFormationView(main);
  });

  const enrollBtn = document.getElementById('fp-enroll');
  if (enrollBtn) enrollBtn.addEventListener('click', async () => {
    await withStatus(sb.rpc('enroll_in_formation_path', { pid: pathId }), 'Enrolling...');
    renderPathDetail(main, pathId);
  });
  const withdrawBtn = document.getElementById('fp-withdraw');
  if (withdrawBtn) withdrawBtn.addEventListener('click', async () => {
    if (!(await confirmPopup('You will no longer see its discussion, its quizzes and your certificate. You can still read the whole path.', { title: 'Withdraw from this path?', confirmLabel: 'Withdraw' }))) return;
    await withStatus(sb.rpc('withdraw_from_formation_path', { pid: pathId }), 'Withdrawing...');
    renderPathDetail(main, pathId);
  });
  const toggleEnrolleesEl = document.getElementById('fp-toggle-enrollees');
  if (toggleEnrolleesEl) toggleEnrolleesEl.addEventListener('click', async () => {
    enrolleesOpen = !enrolleesOpen;
    const box = document.getElementById('fp-enrollees-list');
    box.style.display = enrolleesOpen ? 'block' : 'none';
    toggleEnrolleesEl.setAttribute('aria-expanded', String(enrolleesOpen));
    if (!enrolleesOpen) return;
    box.innerHTML = 'Loading...';
    const rows = await withStatus(sb.rpc('formation_enrollees', { pid: pathId }));
    box.innerHTML = rows.length
      ? rows.map(r => `${esc(r.full_name) || esc(r.email)} &middot; ${esc((r.enrolled_at || '').slice(0, 10))}`).join('<br>')
      : 'Nobody yet.';
  });

  if (canEdit) {
    document.getElementById('fp-edit-details').addEventListener('click', () => openPathPopup({ path, onSaved: () => renderPathDetail(main, pathId) }));
    document.getElementById('fp-delete-path').addEventListener('click', async () => {
      if (!(await confirmPopup('All its modules, chapters and posts will be deleted with it. This cannot be undone.', { title: 'Delete this whole path?', danger: true, confirmLabel: 'Delete path' }))) return;
      await withStatus(sb.from('formation_paths').delete().eq('id', pathId), 'Deleting...');
      State.formationSelectedPathId = null;
      renderFormationView(main);
    });
    const publishBtn = document.getElementById('fp-publish');
    if (publishBtn) publishBtn.addEventListener('click', async () => {
      await withStatus(sb.from('formation_paths').update({ status: 'published' }).eq('id', pathId), 'Saving...');
      renderPathDetail(main, pathId);
    });
    const archiveBtn = document.getElementById('fp-archive');
    if (archiveBtn) archiveBtn.addEventListener('click', async () => {
      await withStatus(sb.from('formation_paths').update({ status: 'archived' }).eq('id', pathId), 'Saving...');
      renderPathDetail(main, pathId);
    });
    document.getElementById('fp-add-module').addEventListener('click', () => {
      openModulePopup({ pathId, sequence: modules.length, onSaved: () => renderPathDetail(main, pathId) });
    });
  }

  wireChatSection(main, pathId, 'students', canSeeStudentsChat);
  wireChatSection(main, pathId, 'formatori', canSeeFormatoriChat);
  wireCoAuthorsActions(main, pathId, canManageCoAuthors);
  wireQuizActions(main, pathId, quizzes);

  wireTreeActions(main, pathId, modules, chapters, posts, canEdit);
  main.querySelectorAll('[data-fp-tool]').forEach(el => el.addEventListener('click', () => {
    const id = el.dataset.fpTool, open = !toolsOpen.has(id);
    if (open) toolsOpen.add(id); else toolsOpen.delete(id);
    // An editor who is also enrolled has the final exam in "Prepare this path".
    const box = main.querySelector(`[data-fp-tool-box="${id}"]`);
    if (!box) { main.querySelector('.fp-work')?.scrollIntoView({ behavior: 'smooth', block: 'end' }); return; }
    el.setAttribute('aria-expanded', String(open));
    box.hidden = !open;
    if (id === 'chat' && open && !chatOpen.students) { chatOpen.students = true; renderPathDetail(main, pathId); }
  }));
  document.getElementById('fp-start-reading')?.addEventListener('click', () => {
    const i = bookItems.findIndex(it => it.post.id === bookmarkPostId);
    openReader(i < 0 ? 0 : i);
  });
}

// ---------- Reading a path like a book (Owner's request, 2026-11-12) ----------
// "Open" on a post no longer leaves for the Library: the post opens on a page of its own over the path, with the same
// document card as the Library's right-hand side and nothing else. Previous/Next (buttons, swipe, arrow keys) turn the
// pages in the path's order across chapters and modules; Contents jumps anywhere; the bookmark (migration 139, one per
// person and path) is where "Continue reading" starts. ✕ and the phone's Back return to the path where the reader was.

let reader = null;  // { main, pathId, pathTitle, modules, items, docById, index, bookmarkPostId, userId, loading }

// Every post of the path in reading order: modules, their chapters, their posts (all three already sorted by sequence).
function bookOrder(modules, chapters, posts) {
  const items = [];
  modules.forEach((m, mi) => {
    chapters.filter(c => c.module_id === m.id).forEach((c, ci) => {
      posts.filter(p => p.chapter_id === c.id).forEach(p => items.push({ post: p, module: m, moduleNumber: mi + 1, chapter: c, chapterLabel: `${mi + 1}.${ci + 1}` }));
    });
  });
  return items;
}

function openReader(index) {
  if (!reader || !reader.items.length) return;
  if (!document.getElementById('fp-reader')) {
    reader.main.insertAdjacentHTML('beforeend', `
      <div class="fp-reader" id="fp-reader" role="dialog" aria-label="${esc(reader.pathTitle)}">
        <div class="fp-reader-bar">
          <button type="button" class="btn secondary fp-reader-close back-btn" id="fp-reader-close">&lsaquo; Back</button>
          <div class="fp-reader-where">
            <div class="fp-reader-path" id="fp-reader-path" dir="auto"></div>
            <div class="fp-reader-pos" id="fp-reader-pos"></div>
          </div>
          <button type="button" class="btn secondary" id="fp-reader-toc-btn">&#9776; Contents</button>
        </div>
        ${progressHtml('fp-reader')}
        <div class="fp-reader-toc" id="fp-reader-toc" hidden></div>
        <div class="fp-bookmark-ribbon" id="fp-bookmark-ribbon" hidden>${ico('bookmark')} Your bookmark is on this page</div>
        <div class="fp-reader-body" id="fp-reader-body"></div>
        ${pagesBar('fp-reader')}
      </div>`);
    history.pushState({ fpReader: true }, '');
    wireReader();
  }
  showReaderPage(index);
}

// A text that begins in Urdu is drawn in Nastaliq, larger and with more room between the lines (style.css [lang="ur"]).
const urdu = text => (URDU_SCRIPT.test((text || '').trim().slice(0, 12)) ? ' lang="ur"' : '');
async function showReaderPage(index) {
  if (index < 0 || index >= reader.items.length || reader.loading) return;
  reader.loading = true;
  reader.index = index;
  const it = reader.items[index];
  const inChapter = reader.items.filter(x => x.chapter.id === it.chapter.id);
  document.getElementById('fp-reader').dataset.part = partColour(reader.partOf[it.module.id]);
  document.getElementById('fp-reader-path').textContent = it.module.title;
  document.getElementById('fp-reader-pos').innerHTML = `Module ${it.moduleNumber} &middot; ${inChapter.indexOf(it) + 1} of ${inChapter.length}`;
  showProgress('fp-reader', index, reader.items.length);
  document.getElementById('fp-reader-prev').disabled = index === 0;
  document.getElementById('fp-reader-next').disabled = index === reader.items.length - 1;
  document.getElementById('fp-reader-toc').hidden = true;
  updateBookmarkButton();
  const doc = it.post.document_id != null ? reader.docById[it.post.document_id] : null;
  const body = document.getElementById('fp-reader-body');
  // The post's own picture. The module's is not repeated on every page (Owner, 2026-12-31): the number and the name say where one is.
  const plain = isPlainChapter(it.chapter, reader.items.filter(x => x.module.id === it.module.id).every(x => x.chapter.id === it.chapter.id));
  const small = reader.childrens && it.module.image_path;
  body.innerHTML = `
    <div class="fp-opener">
      ${small ? `<img src="${esc(thumbnailUrl(it.module.image_path))}" alt="">` : `<b>${esc(plain ? it.moduleNumber : it.chapterLabel)}</b>`}
      <div><span>${plain ? 'Module' : 'Chapter'}${small ? ' ' + esc(plain ? it.moduleNumber : it.chapterLabel) : ''}</span>
        <div class="fp-reader-chapter" dir="auto"${urdu(plain ? it.module.title : it.chapter.title)}>${esc(plain ? it.module.title : it.chapter.title)}</div></div>
    </div>
    ${it.post.image_path ? `<img src="${esc(thumbnailUrl(it.post.image_path))}" alt="" class="fp-reader-img">` : ''}
    <div class="fp-reader-post">
      <h2 dir="auto"${urdu(it.post.title)}>${esc(it.post.title)}</h2>
      ${it.post.body ? `<div dir="auto" class="fp-reader-text"${urdu(it.post.body)}>${esc(it.post.body)}</div>` : ''}
    </div>
    ${doc ? '<div class="panel fp-reader-doc" id="doc-detail"></div>'
      : (it.post.document_id != null ? '<div class="hint">The document of this post is not available to you.</div>' : '')}`;
  body.scrollTop = 0;
  try {
    if (doc) await renderDocDetail(doc.document_id);
  } finally {
    reader.loading = false;
  }
}

function updateBookmarkButton() {
  const btn = document.getElementById('fp-reader-bookmark');
  if (!btn) return;
  // The two states look nothing alike (Owner's request, 2026-11-23): an empty outline "Bookmark", or a filled gold
  // "Bookmarked ✓" with a ribbon on the page itself.
  const here = reader.bookmarkPostId === reader.items[reader.index].post.id;
  showBookmarkBtn(btn, here);
  const ribbon = document.getElementById('fp-bookmark-ribbon');
  if (ribbon) ribbon.hidden = !here;
}

async function toggleBookmark() {
  const post = reader.items[reader.index].post;
  if (reader.bookmarkPostId === post.id) {
    await withStatus(sb.from('formation_bookmarks').delete().eq('path_id', reader.pathId).eq('user_id', reader.userId), 'Saving...');
    reader.bookmarkPostId = null;
  } else {
    await withStatus(sb.from('formation_bookmarks').upsert({ user_id: reader.userId, path_id: reader.pathId, post_id: post.id, updated_at: new Date().toISOString() }, { onConflict: 'user_id,path_id' }), 'Saving...');
    reader.bookmarkPostId = post.id;
  }
  updateBookmarkButton();
}

function readerTocHtml() {
  const partNumbers = numberParts(reader.modules);
  const current = reader.items[reader.index];
  let html = '', lastModule = null, lastChapter = null;
  reader.items.forEach((it, i) => {
    if (it.module.id !== lastModule) {
      lastModule = it.module.id;
      const colour = partColour(reader.partOf[it.module.id]);
      if (partNumbers[it.module.id]) html += `<div class="fp-toc-part" data-part="${colour}" dir="auto">Part ${partNumbers[it.module.id]} &middot; ${esc(it.module.part_title.trim())}</div>`;
      html += `<div class="fp-toc-module" data-part="${colour}" dir="auto"><b>${it.moduleNumber}</b>${esc(it.module.title)}</div>`;
    }
    if (it.chapter.id !== lastChapter) {
      lastChapter = it.chapter.id;
      const only = reader.items.filter(x => x.module.id === it.module.id).every(x => x.chapter.id === it.chapter.id);
      if (!isPlainChapter(it.chapter, only)) html += `<div class="fp-toc-chapter" dir="auto">${esc(it.chapterLabel)} &middot; ${esc(it.chapter.title)}</div>`;
    }
    const mark = it.post.id === reader.bookmarkPostId ? ' <span class="fp-toc-bookmark">' + ico('bookmark') + ' your bookmark</span>' : '';
    html += `<button type="button" class="fp-toc-post${it === current ? ' current' : ''}" data-reader-go="${i}" dir="auto">${esc(it.post.title)}${mark}</button>`;
  });
  return html;
}

function wireReader() {
  const go = d => showReaderPage(reader.index + d);
  wireSizeBtns('fp-reader', document.getElementById('fp-reader'), document.getElementById('fp-reader-body'), loadReadingPrefs(22));
  document.getElementById('fp-reader-prev').addEventListener('click', () => go(-1));
  document.getElementById('fp-reader-next').addEventListener('click', () => go(1));
  document.getElementById('fp-reader-close').addEventListener('click', () => {
    if (history.state && history.state.fpReader) history.back(); else closeReader();
  });
  document.getElementById('fp-reader-bookmark').addEventListener('click', () => toggleBookmark().catch(() => {}));
  const toc = document.getElementById('fp-reader-toc');
  document.getElementById('fp-reader-toc-btn').addEventListener('click', () => {
    toc.hidden = !toc.hidden;
    if (toc.hidden) return;
    toc.innerHTML = readerTocHtml();
    toc.querySelector('.current')?.scrollIntoView({ block: 'center' });
  });
  toc.addEventListener('click', e => {
    const b = e.target.closest('[data-reader-go]');
    if (b) showReaderPage(parseInt(b.dataset.readerGo, 10));
  });
  // A swipe turns the page, except on something that scrolls sideways (the table of other versions).
  const body = document.getElementById('fp-reader-body');
  let start = null;
  body.addEventListener('touchstart', e => {
    start = (e.touches.length === 1 && !e.target.closest('.grid-wrap')) ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  body.addEventListener('touchend', e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
    start = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) go(dx < 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('keydown', readerKeys);
}

function readerKeys(e) {
  if (!document.getElementById('fp-reader') || document.querySelector('.overlay-backdrop, .reading-view')) return;
  if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
  if (e.key === 'ArrowRight') showReaderPage(reader.index + 1);
  else if (e.key === 'ArrowLeft') showReaderPage(reader.index - 1);
  else if (e.key === 'Escape') document.getElementById('fp-reader-close').click();
}

// Back to the path, at the post the reader was on: its chapter opened, the post in view.
async function closeReader() {
  const el = document.getElementById('fp-reader');
  document.removeEventListener('keydown', readerKeys);
  if (!el) return;
  el.remove();
  const it = reader.items[reader.index];
  if (!it) return;
  // Drawn again even when the chapter was already open, because the bookmark may have moved while reading.
  expandedModules.add(it.module.id);
  expandedChapters.add(it.chapter.id);
  await renderPathDetail(reader.main, reader.pathId);
  reader.main.querySelector(`[data-post-row="${it.post.id}"]`)?.scrollIntoView({ block: 'center' });
}

window.addEventListener('popstate', () => { if (document.getElementById('fp-reader')) closeReader(); });

// ---------- Parts and contents (migration 133) ----------
// A module with a part_title starts a part, like the parts of a book (Owner's request, 2026-11-09); the modules after
// it belong to that part until another one starts. Modules keep one numbering across parts, so "Chapter 3.4" stays.

// Part number by module id, only for the modules that start a part.
function numberParts(modules) {
  const out = {};
  let n = 0;
  for (const m of modules) if (m.part_title && m.part_title.trim()) out[m.id] = ++n;
  return out;
}

function partHeadingHtml(m, partNumbers) {
  if (!partNumbers[m.id]) return '';
  return `<h3 class="fp-part-heading" data-part="${partColour(partNumbers[m.id])}" dir="auto"><span>Part ${partNumbers[m.id]}</span> ${esc(m.part_title.trim())}</h3>`;
}

// Every module's part number (0 before the first part), and the colour of a part: six, then again from the first
// (style.css [data-part]). The number and the name are always written, so the colour is never the only sign.
function partOfModules(modules) {
  const starts = numberParts(modules), out = {};
  let n = 0;
  for (const m of modules) { n = starts[m.id] || n; out[m.id] = n; }
  return out;
}
const partColour = n => (n > 0 ? ((n - 1) % 6) + 1 : 2);

// The only chapter of a module, when it is just called "Readings", tells nothing: its readings are shown at once.
const isPlainChapter = (c, only) => only && /^(readings?|مطالعہ)$/i.test((c.title || '').trim());

// A module's description: the first line is the one of the list, the others are read when the module is open. Lines that begin
// with "Draft note:" are for whoever prepares the path.
function moduleLines(m, canEdit) {
  const lines = (m.description || '').split('\n').map(l => l.trim()).filter(Boolean);
  const notes = lines.filter(l => /^draft note:/i.test(l)), rest = lines.filter(l => !/^draft note:/i.test(l));
  return { line: rest[0] || '', more: rest.slice(1), notes: canEdit ? notes : [] };
}

// ---------- Co-authors (migration 82) ----------

function renderCoAuthorsSectionHtml(editorRows, profileByUid, canManage, formMemberOptions) {
  const nameOf = uid => esc(profileByUid[uid]?.full_name || profileByUid[uid]?.email || uid);
  if (!canManage) {
    return editorRows.length ? `<div class="hint" style="margin-top:10px;">Co-authors: ${editorRows.map(e => nameOf(e.user_id)).join(', ')}</div>` : '';
  }
  return `
    <div style="margin-top:10px;">
      <div class="hint" style="font-weight:600;">Co-authors <span class="hint" style="font-weight:normal;">— work this path exactly like the owner</span></div>
      ${editorRows.length ? editorRows.map(e => `
        <div class="btn-row" style="justify-content:space-between;max-width:320px;margin:2px 0;">
          <span>${nameOf(e.user_id)}</span>
          <button class="btn secondary" data-remove-coauthor="${esc(e.user_id)}" style="padding:2px 8px;">Remove</button>
        </div>`).join('') : '<div class="hint">No co-authors yet.</div>'}
      ${formMemberOptions.length ? `
        <div class="field" style="max-width:320px;margin-top:6px;">
          <label>Add co-author <span class="hint">(Formation department members)</span></label>
          <div class="btn-row">
            <select id="fp-coauthor-add">${optionsHtml(formMemberOptions, '', true)}</select>
            <button class="btn secondary" id="fp-coauthor-add-btn" style="padding:4px 10px;">Add</button>
          </div>
        </div>` : '<div class="hint" style="margin-top:6px;">No other Formation department members available to add.</div>'}
    </div>`;
}

function wireCoAuthorsActions(main, pathId, canManageCoAuthors) {
  if (!canManageCoAuthors) return;
  const addBtn = document.getElementById('fp-coauthor-add-btn');
  if (addBtn) addBtn.addEventListener('click', async () => {
    const sel = document.getElementById('fp-coauthor-add');
    if (!sel.value) return;
    const { data: { user } } = await sb.auth.getUser();
    await withStatus(sb.from('formation_path_editors').insert({ path_id: pathId, user_id: sel.value }), 'Adding...');
    renderPathDetail(main, pathId);
  });
  document.querySelectorAll('[data-remove-coauthor]').forEach(btn => btn.addEventListener('click', async () => {
    if (!(await confirmPopup('They will lose edit access to this path.', { title: 'Remove this co-author?', danger: true, confirmLabel: 'Remove' }))) return;
    await withStatus(sb.from('formation_path_editors').delete().eq('path_id', pathId).eq('user_id', btn.dataset.removeCoauthor), 'Removing...');
    renderPathDetail(main, pathId);
  }));
}

// ---------- Chat (Fase C) ----------

function chatSectionHtml(channel, label, canAccess) {
  if (!canAccess) return '';
  const isOpen = chatOpen[channel];
  const thread = `<div class="chat-thread" id="fp-chat-thread-${channel}"></div>
        <div class="field"><textarea id="fp-chat-input-${channel}" rows="2" dir="auto" placeholder="Write a message..."></textarea></div>
        <div class="btn-row" style="justify-content:flex-end;"><button class="btn" id="fp-chat-send-${channel}">Send</button></div>`;
  if (!label) return isOpen ? thread : '';  // under "You are enrolled" the button Discussion opens it
  return `
    <div style="margin-top:10px;">
      <button type="button" class="btn secondary" data-toggle-chat="${channel}" aria-expanded="${isOpen}">${isOpen ? '&#9662;' : '&#9656;'} ${esc(label)}</button>
      ${isOpen ? `<div style="margin-top:8px;">${thread}</div>` : ''}
    </div>`;
}

function wireChatSection(main, pathId, channel, canAccess) {
  if (!canAccess) return;
  const toggle = document.querySelector(`[data-toggle-chat="${channel}"]`);
  if (toggle) toggle.addEventListener('click', () => {
    chatOpen[channel] = !chatOpen[channel];
    renderPathDetail(main, pathId);
  });
  if (chatOpen[channel]) refreshChatThread(main, pathId, channel);
}

async function refreshChatThread(main, pathId, channel) {
  const { data: { user } } = await sb.auth.getUser();
  const rows = await withStatus(sb.from('formation_chat_messages').select('*').eq('path_id', pathId).eq('channel', channel).order('created_at'));
  const nameMap = await nameMapForIds(rows.map(r => r.user_id));
  const box = document.getElementById(`fp-chat-thread-${channel}`);
  if (!box) return;
  box.innerHTML = rows.length
    ? rows.map(r => `
      <div class="chat-bubble ${r.user_id === user.id ? 'from-user' : 'from-admin'}">
        <div class="chat-meta">${esc(nameMap[r.user_id] || '')} &middot; ${esc((r.created_at || '').slice(0, 16).replace('T', ' '))}</div>
        <div dir="auto">${esc(r.message_text)}</div>
      </div>`).join('')
    : '<div class="empty-msg">No messages yet.</div>';
  box.scrollTop = box.scrollHeight;

  document.getElementById(`fp-chat-send-${channel}`).addEventListener('click', async () => {
    const input = document.getElementById(`fp-chat-input-${channel}`);
    const text = input.value.trim();
    if (!text) return;
    await withStatus(sb.from('formation_chat_messages').insert({ path_id: pathId, channel, message_text: text }), 'Sending...');
    renderPathDetail(main, pathId);
  });
}

// One line per module, numbered like the table of contents of a book (Owner's decision, 2026-12-31): a large number in the colour of
// its part, the title and one line on what it is about. It opens in place. The pictures drawn for the modules stay in the database;
// only the children's path shows them, small.
const smallBtn = (attr, id, label, name, cls = 'secondary') => `<button type="button" class="btn ${cls} fp-mini" ${attr}="${id}" title="${name}" aria-label="${name}">${label}</button>`;

function renderModuleBlock(m, moduleNumber, chapters, postsOf, canEdit, quizCtx, docById, textById) {
  const isOpen = expandedModules.has(m.id);
  const quiz = quizCtx.quizByModule[m.id];
  const passed = quiz && quizCtx.passedQuizIds.has(quiz.id);
  const { line, more, notes } = moduleLines(m, canEdit);
  const colour = partColour(reader.partOf[m.id]);
  const plain = !canEdit && chapters.length === 1 && isPlainChapter(chapters[0], true);
  const inside = plain ? readingsHtml(postsOf(chapters[0].id), docById)
    : chapters.length ? chapters.map((c, i) => (canEdit ? renderChapterBlock : chapterRowHtml)(c, `${moduleNumber}.${i + 1}`, postsOf(c.id), canEdit, docById, textById)).join('')
    : '<div class="hint">No chapters yet.</div>';
  return `
  <div class="fp-module" data-part="${colour}" data-module-block="${m.id}">
    <button type="button" class="fp-module-head" data-toggle-module="${m.id}" aria-expanded="${isOpen}">
      ${reader.childrens && m.image_path ? `<img class="fp-num" src="${esc(thumbnailUrl(m.image_path))}" alt="" loading="lazy">` : `<b class="fp-num">${moduleNumber}</b>`}
      <span class="fp-module-text"><span class="fp-module-title" dir="auto"${urdu(m.title)}>${reader.childrens && m.image_path ? moduleNumber + '. ' : ''}${esc(m.title)}</span>
        ${line ? `<span class="fp-soft" dir="auto"${urdu(line)}>${esc(line)}</span>` : ''}</span>
      ${passed ? `<span class="fp-passed">${ico('check')}<span class="sr-only">Quiz passed</span></span>` : ''}<span class="fp-arrow" aria-hidden="true"></span>
    </button>
    <div class="fp-module-body"${isOpen ? '' : ' hidden'}>
      ${canEdit ? `<div class="fp-edit-row">
        ${smallBtn('data-move-module-up', m.id, '&#9650;', 'Move up')}${smallBtn('data-move-module-down', m.id, '&#9660;', 'Move down')}
        ${smallBtn('data-edit-module', m.id, 'Edit', 'Edit module')}${smallBtn('data-add-chapter', m.id, '+ Chapter', 'Add a chapter')}${smallBtn('data-delete-module', m.id, 'Delete', 'Delete module', 'danger')}
      </div>` : ''}
      ${more.map(l => `<p dir="auto"${urdu(l)}>${esc(l)}</p>`).join('')}
      ${notes.map(l => `<p class="fp-note">${esc(l)}<br><span class="fp-soft">Only the formatori see this note.</span></p>`).join('')}
      ${inside}
      ${quizCtx.canManage || (quizCtx.canTake && quiz) ? quizBlockHtml('module', m.id, quiz, quizCtx) : ''}
    </div>
  </div>`;
}

// For readers: a chapter is a line with its number and its name, and opens the list of its readings.
function chapterRowHtml(c, chapterLabel, posts, canEdit, docById) {
  const isOpen = expandedChapters.has(c.id);
  return `
  <div class="fp-chapter" data-chapter-block="${c.id}">
    <button type="button" class="fp-chapter-head" data-toggle-chapter="${c.id}" aria-expanded="${isOpen}">
      <b>${esc(chapterLabel)}</b><span class="fp-chapter-title" dir="auto"${urdu(c.title)}>${esc(c.title)}</span>
      <span class="fp-soft">${plural(posts.length, 'reading')}</span><span class="fp-arrow" aria-hidden="true"></span>
    </button>
    <div class="fp-chapter-body"${isOpen ? '' : ' hidden'}>${readingsHtml(posts, docById)}</div>
  </div>`;
}

// Each reading is a line to touch, with its Urdu title under the other one; it opens its page of the book.
function readingsHtml(posts, docById) {
  if (!posts.length) return '<div class="hint">There is nothing to read here yet.</div>';
  return posts.map(p => {
    const ur = (docById[p.document_id] || {}).ur_title;
    const here = reader.bookmarkPostId === p.id;
    return `<button type="button" class="fp-reading" data-read-post="${p.id}" data-post-row="${p.id}">
      ${p.image_path ? `<img src="${esc(thumbnailUrl(p.image_path))}" alt="" class="fp-post-thumb" loading="lazy">` : ico('book')}
      <span class="fp-reading-text"><span dir="auto"${urdu(p.title)}>${esc(p.title)}</span>${ur && ur !== p.title ? `<span dir="rtl" lang="ur">${esc(ur)}</span>` : ''}
        ${here ? `<span class="fp-toc-bookmark">${ico('bookmark')} your bookmark</span>` : ''}</span>
    </button>`;
  }).join('');
}

// Title + description, used both to create a new module (pathId given, module null) and to
// edit an existing one (module given) - same shape as openPathPopup/openPostPopup elsewhere in
// this file.
function openModulePopup({ pathId, module = null, sequence = 0, onSaved }) {
  document.getElementById('fm-module-popup')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'fm-module-popup';
  backdrop.className = 'overlay-backdrop';
  backdrop.innerHTML = `
    <div class="panel overlay-panel">
      <h2 style="margin-top:0;">${module ? 'Edit module' : 'New module'}</h2>
      <div class="field"><label>Title</label><input id="fm-module-title" dir="auto" value="${esc(module ? module.title : '')}"></div>
      <div class="field"><label>Description <span class="hint">(optional)</span></label><textarea id="fm-module-desc" dir="auto" rows="4">${esc(module ? module.description || '' : '')}</textarea>
        <div class="hint">The first line is shown under the title, in the list: keep it short. The lines after it are read when the module is open. A line that begins with "Draft note:" is seen only by the formatori.</div></div>
      <div class="field"><label>Starts a part <span class="hint">(optional)</span></label><input id="fm-module-part" dir="auto" placeholder="For example: The Story" value="${esc(module ? module.part_title || '' : '')}">
        <div class="hint">Write the part's name only on its first module. The modules after it belong to the same part until another module starts a new one.</div></div>
      ${pictureFieldHtml('fm-module', module && module.image_path, 'optional: shown small, and only in the path of the Gen 4')}
      <div class="hint" id="fm-module-error"></div>
      <div class="btn-row" style="justify-content:flex-end;">
        <button class="btn secondary" id="fm-module-cancel">Cancel</button>
        <button class="btn" id="fm-module-save">Save</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });
  document.getElementById('fm-module-cancel').addEventListener('click', () => backdrop.remove());
  document.getElementById('fm-module-save').addEventListener('click', async () => {
    const title = document.getElementById('fm-module-title').value.trim();
    const description = document.getElementById('fm-module-desc').value.trim() || null;
    const part_title = document.getElementById('fm-module-part').value.trim() || null;
    if (!title) { document.getElementById('fm-module-error').textContent = 'Title is required.'; return; }
    const image_path = await pictureFieldValue('fm-module');
    const row = { title, description, part_title };
    if (image_path !== undefined) row.image_path = image_path;
    if (module) await withStatus(sb.from('formation_modules').update(row).eq('id', module.id), 'Saving...');
    else await withStatus(sb.from('formation_modules').insert({ ...row, path_id: pathId, sequence_number: sequence }), 'Saving...');
    backdrop.remove();
    onSaved();
  });
}

// Title-only counterpart to openModulePopup above, for creating/renaming a chapter - replaces
// the plain prompt() this used to be (session of 2026-09-18, same pass that replaced confirm()
// with confirmPopup() throughout this file).
function openChapterPopup({ moduleId, chapter = null, sequence = 0, onSaved }) {
  document.getElementById('fm-chapter-popup')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'fm-chapter-popup';
  backdrop.className = 'overlay-backdrop';
  backdrop.innerHTML = `
    <div class="panel overlay-panel">
      <h2 style="margin-top:0;">${chapter ? 'Rename chapter' : 'New chapter'}</h2>
      <div class="field"><label>Title</label><input id="fm-chapter-title" dir="auto" value="${esc(chapter ? chapter.title : '')}"></div>
      <div class="hint" id="fm-chapter-error"></div>
      <div class="btn-row" style="justify-content:flex-end;">
        <button class="btn secondary" id="fm-chapter-cancel">Cancel</button>
        <button class="btn" id="fm-chapter-save">Save</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });
  document.getElementById('fm-chapter-cancel').addEventListener('click', () => backdrop.remove());
  document.getElementById('fm-chapter-save').addEventListener('click', async () => {
    const title = document.getElementById('fm-chapter-title').value.trim();
    if (!title) { document.getElementById('fm-chapter-error').textContent = 'Title is required.'; return; }
    if (chapter) await withStatus(sb.from('formation_chapters').update({ title }).eq('id', chapter.id), 'Saving...');
    else await withStatus(sb.from('formation_chapters').insert({ module_id: moduleId, title, sequence_number: sequence }), 'Saving...');
    backdrop.remove();
    onSaved();
  });
}

// ---------- Quiz & certificate (Fase D) ----------

function quizBlockHtml(kind, moduleId, quiz, quizCtx) {
  const { canManage, canTake, passedQuizIds, latestAttemptByQuiz } = quizCtx;
  const noun = kind === 'final' ? 'final exam' : 'quiz';
  if (!quiz) {
    return canManage
      ? `<div class="hint" style="margin:4px 0;"><span style="cursor:pointer;text-decoration:underline;" data-create-quiz="1" data-kind="${kind}" data-module-id="${moduleId || ''}">+ Add ${noun}</span></div>`
      : `<div class="hint" style="margin:4px 0;">No ${noun} yet.</div>`;
  }
  const passed = passedQuizIds.has(quiz.id);
  const latest = latestAttemptByQuiz[quiz.id];
  const manageOpen = quizManageOpen.has(quiz.id);
  const takeOpen = quizTakeOpen.has(quiz.id);
  return `
    <div class="fp-quiz">
      <div class="btn-row" style="justify-content:space-between;flex-wrap:wrap;">
        <div dir="auto">${ico('pencil')} <strong>${esc(quiz.title)}</strong> <span class="hint">(pass ${quiz.pass_threshold_percent}%)</span>
          ${passed ? ' <span class="hint">&check; Passed</span>' : (latest ? ` <span class="hint">Last score: ${latest.score_percent}%</span>` : '')}
        </div>
        <div class="btn-row">
          ${canManage ? `<button class="btn secondary" data-manage-quiz="${quiz.id}">${manageOpen ? 'Close' : 'Manage'}</button>` : ''}
          ${canTake ? `<button class="btn secondary" data-take-quiz="${quiz.id}">${takeOpen ? 'Close' : (passed ? 'Retake' : 'Take quiz')}</button>` : ''}
        </div>
      </div>
      ${manageOpen ? `<div id="fp-quiz-manage-${quiz.id}" style="margin-top:8px;">Loading...</div>` : ''}
      ${takeOpen ? `<div id="fp-quiz-take-${quiz.id}" style="margin-top:8px;">Loading...</div>` : ''}
    </div>`;
}

function openQuizMetaPopup({ title, quiz = null, onSaved }) {
  document.getElementById('fp-quizmeta-popup')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'fp-quizmeta-popup';
  backdrop.className = 'overlay-backdrop';
  backdrop.innerHTML = `
    <div class="panel overlay-panel" style="max-width:400px;">
      <h2 style="margin-top:0;">${esc(title)}</h2>
      <div class="field"><label>Title</label><input id="fqm-title" value="${esc(quiz ? quiz.title : '')}"></div>
      <div class="field"><label>Pass threshold (%)</label><input id="fqm-threshold" type="number" min="1" max="100" value="${quiz ? quiz.pass_threshold_percent : 70}"></div>
      <div class="btn-row" style="justify-content:flex-end;">
        <button class="btn secondary" id="fqm-cancel">Cancel</button>
        <button class="btn" id="fqm-save">Save</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });
  document.getElementById('fqm-cancel').addEventListener('click', () => backdrop.remove());
  document.getElementById('fqm-save').addEventListener('click', () => {
    const t = document.getElementById('fqm-title').value.trim();
    const pct = parseInt(document.getElementById('fqm-threshold').value, 10);
    if (!t) { alert('Title is required.'); return; }
    if (!Number.isFinite(pct) || pct < 1 || pct > 100) { alert('Pass threshold must be a number between 1 and 100.'); return; }
    backdrop.remove();
    onSaved({ title: t, pass_threshold_percent: pct });
  });
}

function openQuestionPopup({ quizId, question = null, sequence = 0, onSaved }) {
  document.getElementById('fp-question-popup')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'fp-question-popup';
  backdrop.className = 'overlay-backdrop';
  const optionsText = question ? question.options.join('\n') : '';
  backdrop.innerHTML = `
    <div class="panel overlay-panel">
      <h2 style="margin-top:0;">${question ? 'Edit question' : 'New question'}</h2>
      <div class="field"><label>Question</label><textarea id="fq-text" dir="auto" rows="2">${esc(question ? question.question_text : '')}</textarea></div>
      <div class="field"><label>Options <span class="hint">(one per line, at least 2)</span></label><textarea id="fq-options" dir="auto" rows="5">${esc(optionsText)}</textarea></div>
      <div class="field"><label>Correct option number <span class="hint">(1, 2, 3...)</span></label><input id="fq-correct" type="number" min="1" value="${question ? question.correct_index + 1 : 1}"></div>
      <div class="btn-row" style="justify-content:flex-end;">
        <button class="btn secondary" id="fq-cancel">Cancel</button>
        <button class="btn" id="fq-save">Save</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });
  document.getElementById('fq-cancel').addEventListener('click', () => backdrop.remove());
  document.getElementById('fq-save').addEventListener('click', async () => {
    const question_text = document.getElementById('fq-text').value.trim();
    const options = document.getElementById('fq-options').value.split('\n').map(s => s.trim()).filter(Boolean);
    const correctNum = parseInt(document.getElementById('fq-correct').value, 10);
    if (!question_text) { alert('Question text is required.'); return; }
    if (options.length < 2) { alert('At least 2 options are required.'); return; }
    if (!Number.isFinite(correctNum) || correctNum < 1 || correctNum > options.length) { alert('Correct option number must be within the option list.'); return; }
    const row = { question_text, options, correct_index: correctNum - 1 };
    if (question) await withStatus(sb.from('formation_quiz_questions').update(row).eq('id', question.id), 'Saving...');
    else await withStatus(sb.from('formation_quiz_questions').insert({ quiz_id: quizId, sequence_number: sequence, ...row }), 'Saving...');
    backdrop.remove();
    if (onSaved) onSaved();
  });
}

// Pastes the QUIZ_AI_PROMPT format, parses it client-side (parseQuizMarkdown), and inserts every
// well-formed question in one batch - matching questions are skipped with a reason shown inline
// rather than blocking the whole import over one malformed line.
function openImportQuizPopup({ quizId, startingSequence, onSaved }) {
  document.getElementById('fp-import-quiz-popup')?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'fp-import-quiz-popup';
  backdrop.className = 'overlay-backdrop';
  backdrop.innerHTML = `
    <div class="panel overlay-panel">
      <h2 style="margin-top:0;">Import quiz from Markdown</h2>
      <p class="hint">Paste questions in the standard format (see "Copy AI prompt", or Help). Valid questions are imported even if others have errors.</p>
      <div class="field"><textarea id="fiq-text" rows="12" placeholder="## Question text&#10;- [ ] wrong option&#10;- [x] correct option&#10;points: 1"></textarea></div>
      <div id="fiq-errors" class="hint" style="color:var(--danger);white-space:pre-wrap;"></div>
      <div class="btn-row" style="justify-content:flex-end;">
        <button class="btn secondary" id="fiq-cancel">Cancel</button>
        <button class="btn" id="fiq-import">Import</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });
  document.getElementById('fiq-cancel').addEventListener('click', () => backdrop.remove());
  document.getElementById('fiq-import').addEventListener('click', async () => {
    const { questions, errors } = parseQuizMarkdown(document.getElementById('fiq-text').value);
    const errBox = document.getElementById('fiq-errors');
    errBox.textContent = errors.join('\n');
    if (!questions.length) { if (!errors.length) errBox.textContent = 'Nothing to import.'; return; }
    const rows = questions.map((q, i) => ({ quiz_id: quizId, sequence_number: startingSequence + i, ...q }));
    await withStatus(sb.from('formation_quiz_questions').insert(rows), 'Importing...');
    backdrop.remove();
    if (errors.length) alert(`Imported ${questions.length} question(s); ${errors.length} were skipped:\n\n${errors.join('\n')}`);
    if (onSaved) onSaved();
  });
}

async function renderQuizManagePanel(main, pathId, quiz) {
  const box = document.getElementById(`fp-quiz-manage-${quiz.id}`);
  if (!box) return;
  const questions = await withStatus(sb.from('formation_quiz_questions').select('*').eq('quiz_id', quiz.id).order('sequence_number').order('id'));
  box.innerHTML = `
    <div class="btn-row" style="justify-content:flex-end;margin-bottom:6px;">
      <button class="btn secondary" data-edit-quiz-meta="1" style="padding:2px 8px;">Edit title/threshold</button>
      <button class="btn danger" data-delete-quiz="1" style="padding:2px 8px;">Delete quiz</button>
    </div>
    ${questions.length ? questions.map((q, i) => `
      <div style="padding:6px 0;border-top:1px solid var(--accent-soft);">
        <div dir="auto"><strong>${i + 1}.</strong> ${esc(q.question_text)}</div>
        <div class="hint">${q.options.map((o, idx) => `${idx === q.correct_index ? '&check; ' : ''}${esc(o)}`).join(' &middot; ')}</div>
        <div class="btn-row" style="margin-top:2px;">
          <button class="btn secondary" data-edit-question="${q.id}" style="padding:2px 6px;">Edit</button>
          <button class="btn danger" data-delete-question="${q.id}" style="padding:2px 6px;">Delete</button>
        </div>
      </div>`).join('') : '<div class="hint">No questions yet.</div>'}
    <div class="btn-row" style="margin-top:8px;">
      <button class="btn secondary" data-add-question="1">+ Add question</button>
      <button class="btn secondary" data-import-quiz-md="1">Import quiz (.md)</button>
      <button class="btn secondary" data-copy-ai-prompt="1">Copy AI prompt</button>
    </div>`;

  box.querySelector('[data-edit-quiz-meta]').addEventListener('click', () => {
    openQuizMetaPopup({ title: 'Edit quiz', quiz, onSaved: async fields => {
      await withStatus(sb.from('formation_quizzes').update(fields).eq('id', quiz.id), 'Saving...');
      renderPathDetail(main, pathId);
    } });
  });
  box.querySelector('[data-delete-quiz]').addEventListener('click', async () => {
    if (!(await confirmPopup('All its questions and every attempt at it will be deleted too. This cannot be undone.', { title: 'Delete this quiz?', danger: true, confirmLabel: 'Delete quiz' }))) return;
    await withStatus(sb.from('formation_quizzes').delete().eq('id', quiz.id), 'Deleting...');
    renderPathDetail(main, pathId);
  });
  box.querySelector('[data-add-question]').addEventListener('click', () => {
    openQuestionPopup({ quizId: quiz.id, sequence: questions.length, onSaved: () => renderPathDetail(main, pathId) });
  });
  box.querySelector('[data-import-quiz-md]').addEventListener('click', () => {
    openImportQuizPopup({ quizId: quiz.id, startingSequence: questions.length, onSaved: () => renderPathDetail(main, pathId) });
  });
  box.querySelector('[data-copy-ai-prompt]').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(QUIZ_AI_PROMPT); alert('Prompt copied - paste it into your AI tool of choice, then paste the module content where it says so.'); }
    catch { alert('Could not copy automatically - the prompt is also in Help ("Formation: drafting a quiz with AI").'); }
  });
  box.querySelectorAll('[data-edit-question]').forEach(el => el.addEventListener('click', () => {
    const q = questions.find(x => x.id === parseInt(el.dataset.editQuestion, 10));
    openQuestionPopup({ quizId: quiz.id, question: q, onSaved: () => renderPathDetail(main, pathId) });
  }));
  box.querySelectorAll('[data-delete-question]').forEach(el => el.addEventListener('click', async () => {
    if (!(await confirmPopup('This cannot be undone.', { title: 'Delete this question?', danger: true, confirmLabel: 'Delete' }))) return;
    await withStatus(sb.from('formation_quiz_questions').delete().eq('id', el.dataset.deleteQuestion), 'Deleting...');
    renderPathDetail(main, pathId);
  }));
}

async function renderQuizTakePanel(main, pathId, quiz) {
  const box = document.getElementById(`fp-quiz-take-${quiz.id}`);
  if (!box) return;
  const questions = await withStatus(sb.rpc('formation_quiz_for_taking', { qid: quiz.id }));
  if (!questions.length) { box.innerHTML = '<div class="hint">This quiz has no questions yet.</div>'; return; }
  box.innerHTML = questions.map((q, i) => `
    <div style="margin-bottom:10px;">
      <div dir="auto"><strong>${i + 1}.</strong> ${esc(q.question_text)}</div>
      ${q.options.map((o, idx) => `
        <label style="display:block;text-transform:none;font-size:var(--fs-1);padding:2px 0;">
          <input type="radio" name="fq-answer-${q.question_id}" value="${idx}" style="width:auto;"> ${esc(o)}
        </label>`).join('')}
    </div>`).join('')
    + `<div class="btn-row"><button class="btn" id="fp-quiz-submit-${quiz.id}">Submit</button></div>
       <div id="fp-quiz-result-${quiz.id}" class="hint" style="margin-top:6px;"></div>`;

  document.getElementById(`fp-quiz-submit-${quiz.id}`).addEventListener('click', async () => {
    const answers = {};
    questions.forEach(q => {
      const checked = box.querySelector(`input[name="fq-answer-${q.question_id}"]:checked`);
      if (checked) answers[q.question_id] = parseInt(checked.value, 10);
    });
    const [result] = await withStatus(sb.rpc('submit_formation_quiz_attempt', { qid: quiz.id, answers }), 'Submitting...');
    const resultBox = document.getElementById(`fp-quiz-result-${quiz.id}`);
    resultBox.textContent = `Score: ${result.score_percent}% - ${result.passed ? 'Passed ✓' : 'Not passed yet - you can try again.'}`;
    setTimeout(() => renderPathDetail(main, pathId), 1400);
  });
}

function wireQuizActions(main, pathId, quizzes) {
  document.querySelectorAll('[data-create-quiz]').forEach(el => el.addEventListener('click', () => {
    const kind = el.dataset.kind;
    const moduleId = el.dataset.moduleId ? parseInt(el.dataset.moduleId, 10) : null;
    openQuizMetaPopup({
      title: kind === 'final' ? 'New final exam' : 'New quiz',
      onSaved: async fields => {
        await withStatus(sb.from('formation_quizzes').insert({ path_id: pathId, module_id: moduleId, kind, ...fields }), 'Saving...');
        renderPathDetail(main, pathId);
      },
    });
  }));
  document.querySelectorAll('[data-manage-quiz]').forEach(el => el.addEventListener('click', () => {
    const qid = parseInt(el.dataset.manageQuiz, 10);
    if (quizManageOpen.has(qid)) quizManageOpen.delete(qid); else quizManageOpen.add(qid);
    renderPathDetail(main, pathId);
  }));
  document.querySelectorAll('[data-take-quiz]').forEach(el => el.addEventListener('click', () => {
    const qid = parseInt(el.dataset.takeQuiz, 10);
    if (quizTakeOpen.has(qid)) quizTakeOpen.delete(qid); else quizTakeOpen.add(qid);
    renderPathDetail(main, pathId);
  }));
  quizzes.forEach(q => {
    if (quizManageOpen.has(q.id)) renderQuizManagePanel(main, pathId, q);
    if (quizTakeOpen.has(q.id)) renderQuizTakePanel(main, pathId, q);
  });
}

// For whoever prepares the path: a chapter with its tools, and its posts with the first lines of their texts.
function renderChapterBlock(c, chapterLabel, posts, canEdit, docById, textById) {
  const isOpen = expandedChapters.has(c.id);
  return `
  <div class="fp-chapter" data-chapter-block="${c.id}">
    <button type="button" class="fp-chapter-head" data-toggle-chapter="${c.id}" aria-expanded="${isOpen}">
      <b>${esc(chapterLabel)}</b><span class="fp-chapter-title" dir="auto"${urdu(c.title)}>${esc(c.title)}</span>
      <span class="fp-soft">${plural(posts.length, 'reading')}</span><span class="fp-arrow" aria-hidden="true"></span>
    </button>
    <div class="fp-chapter-body"${isOpen ? '' : ' hidden'}>
      <div class="fp-edit-row">
        ${smallBtn('data-move-chapter-up', c.id, '&#9650;', 'Move up')}${smallBtn('data-move-chapter-down', c.id, '&#9660;', 'Move down')}
        ${smallBtn('data-rename-chapter', c.id, 'Rename', 'Rename chapter')}${smallBtn('data-add-post', c.id, '+ Post', 'Add a post')}${smallBtn('data-delete-chapter', c.id, 'Delete', 'Delete chapter', 'danger')}
      </div>
      ${posts.length ? posts.map(p => renderPostRow(p, canEdit, docById[p.document_id], textById[p.document_id])).join('') : '<div class="hint">No posts yet.</div>'}
    </div>
  </div>`;
}

function renderPostRow(p, canEdit, doc, text) {
  return `
  <div style="padding:6px 0;border-top:1px solid var(--accent-soft);" data-post-row="${p.id}">
    <div class="btn-row" style="justify-content:space-between;align-items:flex-start;">
      <div style="font-weight:600;display:flex;align-items:center;gap:8px;" dir="auto">${p.image_path ? `<img src="${esc(thumbnailUrl(p.image_path))}" alt="" class="fp-post-thumb" loading="lazy">` : ''}${esc(p.title)}</div>
      ${canEdit ? `<div class="btn-row">
        <button class="btn secondary" data-move-post-up="${p.id}" style="padding:2px 6px;">&#9650;</button>
        <button class="btn secondary" data-move-post-down="${p.id}" style="padding:2px 6px;">&#9660;</button>
        <button class="btn secondary" data-edit-post="${p.id}" style="padding:2px 6px;">Edit</button>
        <button class="btn danger" data-delete-post="${p.id}" style="padding:2px 6px;">Delete</button>
      </div>` : ''}
    </div>
    ${p.body ? `<div dir="auto" style="white-space:pre-wrap;">${esc(p.body)}</div>` : ''}
    ${doc ? `<div class="field" style="margin-top:6px;">
      <label>Document</label>
      ${titleTrioHtml(doc, { small: true })}
      ${text ? `<div class="board-doc-preview" dir="auto">${esc(textPreview(text.body))}</div>` : ''}
    </div>` : ''}
    <button class="btn secondary" data-read-post="${p.id}" style="margin-top:4px;">${ico('book')} Open</button>
  </div>`;
}

// Swaps sequence_number between an item and its neighbor in the given direction, within the
// sibling list passed in (already ordered like the query - sequence_number then id).
async function reorderSibling(table, siblings, id, dir, onDone) {
  const idx = siblings.findIndex(x => x.id === id);
  const j = idx + dir;
  if (idx < 0 || j < 0 || j >= siblings.length) return;
  const a = siblings[idx], b = siblings[j];
  await withStatus(sb.from(table).update({ sequence_number: b.sequence_number }).eq('id', a.id), 'Saving...');
  await withStatus(sb.from(table).update({ sequence_number: a.sequence_number }).eq('id', b.id), 'Saving...');
  onDone();
}

function wireTreeActions(main, pathId, modules, chapters, posts, canEdit) {
  const refresh = () => renderPathDetail(main, pathId);

  // Opening and closing asks nothing of the network: everything is already on the page.
  const toggles = (attr, open) => main.querySelectorAll(`[${attr}]`).forEach(el => el.addEventListener('click', () => {
    const id = parseInt(el.getAttribute(attr), 10), on = !open.has(id);
    if (on) open.add(id); else open.delete(id);
    el.setAttribute('aria-expanded', String(on));
    el.nextElementSibling.hidden = !on;
  }));
  toggles('data-toggle-module', expandedModules);
  toggles('data-toggle-chapter', expandedChapters);

  // Opens the post as a page of the book, over the path (no longer the Library).
  document.querySelectorAll('[data-read-post]').forEach(btn => btn.addEventListener('click', () => {
    const i = reader ? reader.items.findIndex(it => it.post.id === parseInt(btn.dataset.readPost, 10)) : -1;
    if (i >= 0) openReader(i);
  }));

  if (!canEdit) return;

  document.querySelectorAll('[data-move-module-up]').forEach(el => el.addEventListener('click', () => {
    const m = modules.find(x => x.id === parseInt(el.dataset.moveModuleUp, 10));
    reorderSibling('formation_modules', modules, m.id, -1, refresh);
  }));
  document.querySelectorAll('[data-move-module-down]').forEach(el => el.addEventListener('click', () => {
    const m = modules.find(x => x.id === parseInt(el.dataset.moveModuleDown, 10));
    reorderSibling('formation_modules', modules, m.id, 1, refresh);
  }));
  document.querySelectorAll('[data-edit-module]').forEach(el => el.addEventListener('click', () => {
    const m = modules.find(x => x.id === parseInt(el.dataset.editModule, 10));
    openModulePopup({ pathId, module: m, onSaved: refresh });
  }));
  document.querySelectorAll('[data-delete-module]').forEach(el => el.addEventListener('click', async () => {
    if (!(await confirmPopup('All its chapters and posts will be deleted with it.', { title: 'Delete this module?', danger: true, confirmLabel: 'Delete module' }))) return;
    await withStatus(sb.from('formation_modules').delete().eq('id', el.dataset.deleteModule), 'Deleting...');
    refresh();
  }));
  document.querySelectorAll('[data-add-chapter]').forEach(el => el.addEventListener('click', () => {
    const moduleId = parseInt(el.dataset.addChapter, 10);
    const siblingCount = chapters.filter(c => c.module_id === moduleId).length;
    openChapterPopup({ moduleId, sequence: siblingCount, onSaved: refresh });
  }));

  document.querySelectorAll('[data-move-chapter-up]').forEach(el => el.addEventListener('click', () => {
    const c = chapters.find(x => x.id === parseInt(el.dataset.moveChapterUp, 10));
    reorderSibling('formation_chapters', chapters.filter(x => x.module_id === c.module_id), c.id, -1, refresh);
  }));
  document.querySelectorAll('[data-move-chapter-down]').forEach(el => el.addEventListener('click', () => {
    const c = chapters.find(x => x.id === parseInt(el.dataset.moveChapterDown, 10));
    reorderSibling('formation_chapters', chapters.filter(x => x.module_id === c.module_id), c.id, 1, refresh);
  }));
  document.querySelectorAll('[data-rename-chapter]').forEach(el => el.addEventListener('click', () => {
    const c = chapters.find(x => x.id === parseInt(el.dataset.renameChapter, 10));
    openChapterPopup({ moduleId: c.module_id, chapter: c, onSaved: refresh });
  }));
  document.querySelectorAll('[data-delete-chapter]').forEach(el => el.addEventListener('click', async () => {
    if (!(await confirmPopup('All its posts will be deleted with it.', { title: 'Delete this chapter?', danger: true, confirmLabel: 'Delete chapter' }))) return;
    await withStatus(sb.from('formation_chapters').delete().eq('id', el.dataset.deleteChapter), 'Deleting...');
    refresh();
  }));
  document.querySelectorAll('[data-add-post]').forEach(el => el.addEventListener('click', () => {
    const chapterId = parseInt(el.dataset.addPost, 10);
    const siblingCount = posts.filter(p => p.chapter_id === chapterId).length;
    expandedChapters.add(chapterId);
    openPostPopup({ chapterId, sequence: siblingCount, onSaved: refresh });
  }));

  document.querySelectorAll('[data-move-post-up]').forEach(el => el.addEventListener('click', () => {
    const p = posts.find(x => x.id === parseInt(el.dataset.movePostUp, 10));
    reorderSibling('formation_posts', posts.filter(x => x.chapter_id === p.chapter_id), p.id, -1, refresh);
  }));
  document.querySelectorAll('[data-move-post-down]').forEach(el => el.addEventListener('click', () => {
    const p = posts.find(x => x.id === parseInt(el.dataset.movePostDown, 10));
    reorderSibling('formation_posts', posts.filter(x => x.chapter_id === p.chapter_id), p.id, 1, refresh);
  }));
  document.querySelectorAll('[data-edit-post]').forEach(el => el.addEventListener('click', () => {
    const p = posts.find(x => x.id === parseInt(el.dataset.editPost, 10));
    openPostPopup({ chapterId: p.chapter_id, post: p, onSaved: refresh });
  }));
  document.querySelectorAll('[data-delete-post]').forEach(el => el.addEventListener('click', async () => {
    if (!(await confirmPopup('This cannot be undone.', { title: 'Delete this post?', danger: true, confirmLabel: 'Delete' }))) return;
    await withStatus(sb.from('formation_posts').delete().eq('id', el.dataset.deletePost), 'Deleting...');
    refresh();
  }));
}
