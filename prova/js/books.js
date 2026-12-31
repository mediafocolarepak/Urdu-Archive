// Books (Owner's request, 2026-11-24): the texts of one kind read as a book - in date order, with a cover, an index by
// year, a large reader that turns pages, and a bookmark, like the formation paths. "Automatic" books: no list is kept
// by hand; a new Link-up in the archive appears in its book by itself. The Link-ups come first; another kind becomes a
// book by adding a line to BOOKS. The bookmark is in book_bookmarks (162_book_bookmarks.sql): until 162 is run there
// is simply no bookmark, the rest works.
//
// A page is one Work: the Urdu text when there is one, otherwise the Italian; when both exist the reader can switch.
// The recordings of the Work can be heard on the page. Reserved and hidden texts never appear: the database decides
// what each person can read (row level security), and proposals and removed texts are left out here.

import { ico } from './icons.js?v=p20261231073014';
import { sb, State, esc, withStatus, HIDDEN_DOC_STATUSES, mountAudioPlayer, URDU_SCRIPT, isAdmin, isCoordinator, popupShell, confirmPopup, promptPopup } from './core.js?v=p20261231073014';
import { loadReadingPrefs, wireSizeBtns, pagesBar, progressHtml, showProgress, showBookmarkBtn } from './readingprefs.js?v=p20261231073014';
import { downloadDocx, openPrintTab, fillPrintTab } from './bookexport.js?v=p20261231073014';

// A book: code (for its bookmark), category, title, the cover's author line, what a page is called, a line under the
// title. Optional: order 'title' (A to Z, with letters, for texts that seldom have a date; otherwise by date, with
// years), include (only the Works with a title like this), clean (what to take off the front of a title), cover (colour).
export const BOOKS = [
  { code: 'linkups', category: 'Lkp', title: 'Link-ups', author: 'Chiara Lubich', unit: ['Link-up', 'Link-ups'],
    about: 'Chiara’s Link-ups, one after the other, in the order she gave them.' },
  // 2026-11-24: most meditations have no date, so they are in alphabetical order.
  { code: 'meditations', category: 'Mdt', title: 'Meditations', author: 'Chiara Lubich', unit: ['meditation', 'meditations'],
    about: 'Chiara’s meditations, from A to Z: a page for each, to read slowly.', order: 'title', clean: /^Med\.?\s+/i, cover: 'green' },
  // 2026-11-24: from the Experiences, those of the first times and the stories of the first focolarini and focolarine
  // (the Owner's request); the recent experiences of Gen, families and volunteers stay out. A new story whose title
  // names one of them, or says story, profile, first times, comes in by itself.
  { code: 'early-stories', category: 'Exp', title: 'Stories of the early days', author: 'Focolarini and focolarine', unit: ['story', 'stories'],
    about: 'The experiences of the first times, and the stories of the first focolarini and focolarine, told by them.',
    include: /(stor(y|ies)|first times|profile|heavenly mariapolis|little flowers|telegram|protagonists)|\b(Dori|Ginetta|Foco|Igino|Fons|Palmira|Silvana|Vale|Virgo|Aletta|Marisa|Giosi|Danilo|Vera|Eli)\b/i,
    cover: 'red' },
  // 2026-11-24: one Word of Life a month. monthly: the pages are months, listed by year; verse: the verse at the top of
  // each text, between quotation marks, is shown large before the commentary.
  { code: 'word-of-life', category: 'Wol', title: 'Word of Life', author: 'Month by month', unit: ['Word of Life', 'Words of Life'],
    about: 'A Word of the Gospel for every month, with its commentary, to put into practice in daily life.',
    monthly: true, verse: true, cover: 'amber' },
];

const view = { book: null, items: [], index: 0, bookmarkKey: null, userId: null, main: null, lang: {}, loading: false, marking: false, wholeBooks: [] };

// ---------- Whole books (192_whole_books.sql, Owner's decision 2026-11-28) ----------
// A book kept whole in the archive (La fiammella), or in parts (one document a part), chosen by an Admin. Its pages are
// cut by the app: a page ends at the end of a paragraph once it is long enough, a chapter and a document begin a new
// page. The chapters are lines marked by a person; until there are some, the contents go by pages. Before 192 has been
// run there are simply no whole books.
const PAGE_CHARS = 1600, PAGE_MAX = 2600;
const canMarkChapters = () => isAdmin() || isCoordinator();
const wholeOf = row => ({
  code: 'book-' + row.id, id: row.id, whole: true, title: row.title, title_ur: row.title_ur || '', title_it: row.title_it || '', author: row.author || '',
  about: row.about || '', coverName: row.cover || 'blue', pattern: row.pattern || 'plain', shelfId: row.shelf_id ?? null, unit: ['page', 'pages'],
  docs: (row.book_items || []).slice().sort((a, b) => a.position - b.position || a.document_id - b.document_id).map(i => i.document_id),
});
// Before 193 has been run the books have no Italian title, pattern or shelf: they are read without them.
const WHOLE_SELECT = 'id,title,title_ur,title_it,author,about,cover,pattern,shelf_id,sort_order,book_items(document_id,position)';
const WHOLE_SELECT_192 = 'id,title,title_ur,author,about,cover,sort_order,book_items(document_id,position)';
async function selectBooks(ask) {
  const r = await ask(WHOLE_SELECT);
  return r.error && (r.error.code === '42703' || r.error.code === 'PGRST204') ? ask(WHOLE_SELECT_192) : r;
}

// The covers (193, Owner's request 2026-11-29): first the seven colours of the life of unity, in their order, each with
// its aspect; then other colours. And a pattern on the cloth.
export const COVER_COLOURS = [
  ['red', 'Red', 'communion of goods, economy, work'], ['orange', 'Orange', 'witness and spreading'],
  ['yellow', 'Yellow', 'union with God, prayer, formation'], ['green', 'Green', 'physical life, nature, health'],
  ['sky', 'Sky blue', 'harmony, home, art'], ['indigo', 'Indigo', 'wisdom and study'], ['violet', 'Violet', 'unity and the means of communication'],
  ['white', 'White'], ['blue', 'Deep blue'], ['amber', 'Amber'], ['brown', 'Brown'], ['black', 'Black'],
];
export const COVER_PATTERNS = [['plain', 'Plain'], ['linen', 'Linen'], ['stripes', 'Stripes'], ['dots', 'Dots'], ['checks', 'Checks'], ['diamonds', 'Diamonds'], ['waves', 'Waves']];
const SEVEN = 7;

// The shelves (193): the rows of Books, in their order. A book with no shelf of its own stays where it was before 193,
// on Collections or Whole books. Before 193 there are just those two.
const HOME = { collections: 'collections', whole: 'whole-books' };
const HOME_SHELVES = [{ id: null, code: HOME.collections, title: 'Collections', title_ur: '', title_it: '' }, { id: null, code: HOME.whole, title: 'Whole books', title_ur: '', title_it: '' }];
let shelvesCache = null;
async function loadShelves() {
  if (shelvesCache) return shelvesCache;
  const { data, error } = await sb.from('book_shelves').select('id,code,title,title_ur,title_it,sort_order').order('sort_order').order('id');
  shelvesCache = error || !data || !data.length ? { list: HOME_SHELVES, ready: false } : { list: data, ready: true };
  return shelvesCache;
}
const homeShelf = (book, list) => list.find(s => s.code === (book.whole ? HOME.whole : HOME.collections));
const shelfOf = (book, list) => list.find(s => s.id != null && String(s.id) === String(book.shelfId)) || homeShelf(book, list) || list[0];
const notReady = error => (['PGRST205', '42P01', 'PGRST204', '42703', '23514'].includes(error.code) ? 'This is not ready yet.' : error.code === '23503' ? 'There is no document with this number.' : 'It was not saved: ' + error.message);

// The cover's part of a form: the colours, the patterns, the shelf, and the cover as it will look.
async function coverFieldsHtml(book) {
  const sh = await loadShelves().catch(() => ({ list: HOME_SHELVES, ready: false }));
  const swatch = ([v, l, aspect]) => `<label class="cover-swatch book-cover-${v}" title="${esc(l + (aspect ? ' – ' + aspect : ''))}"><input type="radio" name="cv-colour" value="${v}" ${v === book.coverName ? 'checked' : ''}><span class="sr-only">${esc(l)}</span></label>`;
  const shelf = shelfOf(book, sh.list);
  return `<fieldset class="cover-pick"><legend>The cover</legend>
    <div class="cover-pick-row">
      <div class="cover-pick-preview" aria-hidden="true"></div>
      <div class="cover-pick-choices">
        <div class="cover-pick-label">The seven colours</div>
        <div class="cover-swatches">${COVER_COLOURS.slice(0, SEVEN).map(swatch).join('')}</div>
        <div class="cover-pick-label">Other colours</div>
        <div class="cover-swatches">${COVER_COLOURS.slice(SEVEN).map(swatch).join('')}</div>
        <div class="cover-pick-name" id="cv-name" aria-live="polite"></div>
        <div class="cover-pick-label">Pattern</div>
        <div class="cover-swatches">${COVER_PATTERNS.map(([v, l]) => `<label class="cover-swatch cover-swatch-pat" data-pat="${v}" title="${esc(l)}"><input type="radio" name="cv-pattern" value="${v}" ${v === (book.pattern || 'plain') ? 'checked' : ''}><span class="sr-only">${esc(l)}</span></label>`).join('')}</div>
      </div>
    </div></fieldset>
    ${sh.ready ? `<div class="field"><label for="cv-shelf">Shelf</label><select id="cv-shelf">${sh.list.map(s => `<option value="${s.id}" ${s === shelf ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}</select></div>` : ''}`;
}
// Draws the cover again at every change; gives back what was chosen. shelf: null when it is the book's place before 193.
function wireCover(panel, book) {
  const pick = name => panel.querySelector(`input[name="${name}"]:checked`)?.value;
  const val = sel => panel.querySelector(sel)?.value.trim() || '';
  const draw = () => {
    const c = COVER_COLOURS.find(x => x[0] === (pick('cv-colour') || 'blue')) || COVER_COLOURS[8];
    const p = COVER_PATTERNS.find(x => x[0] === (pick('cv-pattern') || 'plain'));
    panel.querySelector('#cv-name').textContent = `${c[1]}${c[2] ? ' – ' + c[2] : ''} · ${p[1]}`;
    panel.querySelectorAll('.cover-swatch-pat').forEach(el => { el.className = `cover-swatch cover-swatch-pat book-cover-${c[0]} book-pat-${el.dataset.pat}`; });
    const look = { ...book, title: val('#be-title, #bk-title') || book.title || 'Title', title_ur: val('#be-ur'), title_it: val('#be-it, #bk-it'), author: val('#be-author, #bk-author'), coverName: c[0], pattern: p[0] };
    panel.querySelector('.cover-pick-preview').innerHTML = coverHtml(look, [], 'tabindex="-1" disabled');
  };
  panel.addEventListener('input', draw);
  panel.addEventListener('change', draw);
  draw();
  return {
    colour: () => pick('cv-colour') || 'blue',
    pattern: () => pick('cv-pattern') || 'plain',
    shelf: () => {
      const s = panel.querySelector('#cv-shelf');
      if (!s || !shelvesCache?.ready) return undefined;
      const home = homeShelf(book, shelvesCache.list);
      return home && String(home.id) === s.value ? null : +s.value;
    },
  };
}

// The Collections as an Admin changed them (193_book_titles.sql): titles, author, the line about it, the colour, and the
// documents taken out. An empty field keeps the words of BOOKS. Before 193 the Collections are as written in BOOKS.
let settingsCache = null;
async function loadSettings() {
  if (settingsCache) return settingsCache;
  const [s, o] = await Promise.all([sb.from('book_settings').select('*'), sb.from('book_left_out').select('code,document_id')]);
  settingsCache = { byCode: new Map((s.error ? [] : s.data || []).map(r => [r.code, r])), out: o.error ? [] : o.data || [] };
  return settingsCache;
}
const collectionOf = (base, set) => {
  const s = set.byCode.get(base.code) || {};
  return { ...base, base, title: s.title || base.title, title_ur: s.title_ur || '', title_it: s.title_it || '', author: s.author || base.author,
    about: s.about || base.about, coverName: s.cover || base.cover || 'blue', pattern: s.pattern || 'plain', shelfId: s.shelf_id ?? null,
    leftOut: new Set(set.out.filter(x => x.code === base.code).map(x => x.document_id)) };
};
async function collections() {
  const set = await loadSettings().catch(() => ({ byCode: new Map(), out: [] }));
  return BOOKS.map(b => collectionOf(b, set));
}
export async function loadWholeBooks() {
  const { data, error } = await selectBooks(cols => sb.from('books').select(cols).order('sort_order').order('title'));
  return error ? [] : (data || []).map(wholeOf);
}
async function loadWholeBook(id) {
  const { data, error } = await selectBooks(cols => sb.from('books').select(cols).eq('id', id).maybeSingle());
  return error || !data ? null : wholeOf(data);
}
const docName = d => bare(d.en_title) || bare(d.it_title) || bare(d.ur_title) || `Document #${d.document_id}`;
// The line a chapter is kept by: its words (trimmed), and which time those words come in the document.
const lineWords = l => l.trim().slice(0, 500);

async function loadWhole(book) {
  if (!book.docs.length) return [];
  const [docs, marks] = await Promise.all([
    withStatus(sb.from('documents').select('document_id,language,en_title,it_title,ur_title,workflow_status,deleted_at').in('document_id', book.docs), 'Opening the book...'),
    sb.from('book_chapters').select('id,document_id,line_text,occurrence,title').eq('book_id', book.id).then(r => r.data || [], () => []),
  ]);
  const readable = new Map(docs.filter(d => !d.deleted_at && !HIDDEN_DOC_STATUSES.includes(d.workflow_status)).map(d => [d.document_id, d]));
  const list = book.docs.map(id => readable.get(id)).filter(Boolean);
  const bodies = await Promise.all(list.map(d => bodyOf(d)));
  const items = [];
  list.forEach((d, n) => cutPages(d, bodies[n], marks.filter(c => c.document_id === d.document_id), items, list.length > 1));
  items.forEach((it, i) => { it.page = i + 1; });
  return items;
}

function cutPages(d, body, marks, items, several) {
  const lines = (body || '').split('\n');
  const seen = new Map(), chapterAt = new Map();
  lines.forEach((l, i) => {
    const w = lineWords(l);
    if (!w) return;
    const n = (seen.get(w) || 0) + 1;
    seen.set(w, n);
    const m = marks.find(c => c.line_text === w && c.occurrence === n);
    if (m) chapterAt.set(i, m);
  });
  const lang = d.language === 'ITA' ? 'ITA' : 'URD';
  // In a book of several documents each one is a part, under its own title, until a chapter is marked inside it.
  let chapter = several ? { title: docName(d) } : null, opens = several, start = 0, size = 0;
  const flush = end => {
    if (end > start && lines.slice(start, end).some(l => l.trim()))
      items.push({ key: `p${d.document_id}-${start}`, whole: true, doc: d, lines, from: start, to: end, lang, chapter, opens, chapterAt, date: null, audios: [] });
    opens = false; start = end; size = 0;
  };
  for (let i = 0; i < lines.length; i++) {
    if (chapterAt.has(i)) { flush(i); chapter = chapterAt.get(i); opens = true; }
    size += lines[i].length + 1;
    if (size >= PAGE_MAX || (size >= PAGE_CHARS && !lines[i].trim())) flush(i + 1);
  }
  flush(lines.length);
}

// A bookmark keeps where its page began: after chapters are marked, the page that holds that line.
function nearestPage(items, key) {
  const m = /^p(\d+)-(\d+)$/.exec(key || '');
  if (!m) return null;
  const here = items.filter(i => i.doc.document_id === +m[1] && i.from <= +m[2]).pop();
  return here ? here.key : null;
}

function wholeIndexHtml(items, current = -1) {
  // The chapters; without any, a line every ten pages.
  const heads = items.some(i => i.opens) ? items.filter(i => i.opens) : items.filter(i => (i.page - 1) % 10 === 0);
  return heads.map(it => {
    const i = items.indexOf(it);
    const at = items.slice(i).findIndex((x, k) => k > 0 && heads.includes(x));
    const last = at < 0 ? items.length : i + at;
    const here = current >= i && current < last;
    const mark = items.slice(i, last).some(x => x.key === view.bookmarkKey) ? '<span class="fp-toc-bookmark">' + ico('bookmark') + ' your bookmark</span>' : '';
    return `
      <button type="button" class="book-index-item${here ? ' current' : ''}" data-go="${i}">
        <span class="book-index-date">p. ${it.page}</span>
        <span class="book-index-text"><span class="book-index-name" dir="auto">${esc(it.chapter && it.opens ? it.chapter.title : last > it.page ? `Pages ${it.page}–${last}` : `Page ${it.page}`)}</span></span>${mark}
      </button>`;
  }).join('');
}

// "Found a mistake? Tell us": Share with us, already on "Something doesn't work" and with the number of the text being read
// (Owner's decision, 2026-12-30).
function reportMistake(doc) {
  State.selectedDocId = doc.document_id;
  State.shareDocument = doc.document_id;
  State.shareKind = 'BUG';
  State.chatMessagePrefill = null;
  closeReader(false);
  window.__renderTab('sharewithus', 'home');
}

function wholeLeafHtml(it) {
  const lines = it.lines.slice(it.from, it.to);
  const text = lines.map((l, k) => {
    const i = it.from + k;
    if (!l.trim()) return '\n';
    return it.chapterAt.has(i) ? `<span class="bk-chapter" data-line="${i}">${esc(l.trim())}</span>\n` : `<span class="bk-line" data-line="${i}">${esc(l)}</span>\n`;
  }).join('');
  return `
    <article class="book-leaf">
      ${it.chapter ? `<div class="book-leaf-date" dir="auto">${esc(it.chapter.title)}</div>` : ''}
      <div class="book-leaf-num">#${esc(it.doc.document_id)} &middot; page ${it.page} of ${view.items.length}</div>
      ${canMarkChapters() ? `<div class="book-leaf-tools"><button type="button" class="btn secondary" id="br-mark" aria-pressed="${view.marking}">${view.marking ? ico('check') + ' Done marking' : 'Mark chapters'}</button></div>
      ${view.marking ? '<p class="hint">Touch the line where a chapter begins. Touch a chapter title to take it away.</p>' : ''}` : ''}
      <div class="book-leaf-text reading-text${it.lang === 'ITA' ? ' reading-text-latin' : ''}${view.marking ? ' bk-marking' : ''}" dir="${it.lang === 'URD' ? 'rtl' : 'ltr'}" lang="${it.lang === 'URD' ? 'ur' : 'it'}">${text}</div>
      <div class="book-leaf-end" aria-hidden="true">&#10086;</div>
      <button type="button" class="btn secondary book-report" id="br-report">Found a mistake? Tell us</button>
    </article>`;
}

// Marking: a line becomes the beginning of a chapter, with the title the contents show; a chapter title is taken away.
async function markLine(it, i) {
  const words = lineWords(it.lines[i]);
  if (!words) return;
  const chapter = it.chapterAt.get(i);
  if (chapter) {
    if (!await confirmPopup(`Take away the chapter "${chapter.title}"? The text stays as it is.`)) return;
    const { error } = await sb.from('book_chapters').delete().eq('id', chapter.id);
    if (error) { alert('It was not saved: ' + error.message); return; }
  } else {
    const title = await promptPopup('A chapter begins here. Its title in the contents:', words.slice(0, 200), { okLabel: 'Save' });
    if (title === null || !title.trim()) return;
    const occurrence = it.lines.slice(0, i + 1).filter(l => lineWords(l) === words).length;
    const { error } = await sb.from('book_chapters').insert({ book_id: view.book.id, document_id: it.doc.document_id, line_text: words, occurrence, title: title.trim().slice(0, 200) });
    if (error) { alert(error.code === 'PGRST205' || error.code === '42P01' ? 'This is not ready yet.' : 'It was not saved: ' + error.message); return; }
  }
  const doc = it.doc.document_id;
  view.items = await loadWhole(view.book);
  view.bookmarkKey = nearestPage(view.items, view.bookmarkKey);
  const at = view.items.filter(x => x.doc.document_id === doc && x.from <= i).pop();
  showPage(at ? view.items.indexOf(at) : 0);
}

// For an Admin, on the card of a document: make a book with it, or add it to a book. Its books, for everyone.
export async function openBookPopup(doc) {
  const books = await loadWholeBooks();
  const inBooks = books.filter(b => b.docs.includes(doc.document_id));
  const others = books.filter(b => !b.docs.includes(doc.document_id));
  const fresh = { whole: true, title: '', coverName: 'blue', pattern: 'plain', shelfId: null, unit: ['page', 'pages'] };
  const coverFields = await coverFieldsHtml(fresh);
  const { panel, close } = popupShell('book-add', { width: 620, label: 'Book' });
  panel.innerHTML = `<h2 style="margin-top:0;">A book with #${esc(doc.document_id)}</h2>
    ${inBooks.length ? `<p>Already in: ${inBooks.map(b => `<b>${esc(b.title)}</b>`).join(', ')}.</p>` : ''}
    ${others.length ? `<div class="field"><label for="bk-to">Add it at the end of a book</label><div class="btn-row" style="margin:0;">
      <select id="bk-to">${others.map(b => `<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select>
      <button type="button" class="btn secondary" id="bk-add">Add</button></div></div><h3>Or a new book</h3>` : ''}
    <div class="field"><label for="bk-title">Title in English</label><input id="bk-title" maxlength="120" value="${esc(bare(doc.en_title) || bare(doc.it_title) || '')}"></div>
    <div class="field"><label for="bk-it">Title in Italian</label><input id="bk-it" lang="it" maxlength="200" value="${esc(bare(doc.it_title) || '')}"></div>
    <div class="field"><label for="bk-author">Author</label><input id="bk-author" maxlength="120" value="Chiara Lubich"></div>
    ${coverFields}
    <p class="hint">The book shows in Books, on its shelf. Its pages are made by the app; the chapters are marked while reading it.</p>
    <div class="btn-row" style="justify-content:flex-end;"><button type="button" class="btn secondary" id="bk-cancel">Cancel</button><button type="button" class="btn" id="bk-new">Make the book</button></div>`;
  const cover = wireCover(panel, fresh);
  const opened = id => { close(); State.bookOpen = { code: 'book-' + id }; window.__renderTab('books'); };
  panel.querySelector('#bk-cancel').addEventListener('click', close);
  panel.querySelector('#bk-add')?.addEventListener('click', async () => {
    const book = others.find(b => String(b.id) === panel.querySelector('#bk-to').value);
    const { error } = await sb.from('book_items').insert({ book_id: book.id, document_id: doc.document_id, position: book.docs.length + 1 });
    if (error) { alert('It was not saved: ' + error.message); return; }
    opened(book.id);
  });
  panel.querySelector('#bk-new').addEventListener('click', async () => {
    const title = panel.querySelector('#bk-title').value.trim();
    if (!title) { alert('Please write the title of the book.'); return; }
    const row = { title, author: panel.querySelector('#bk-author').value.trim() || null, cover: cover.colour() };
    // The Italian title, the pattern and the shelf come with 193.
    if (shelvesCache?.ready) Object.assign(row, { title_it: panel.querySelector('#bk-it').value.trim() || null, pattern: cover.pattern(), shelf_id: cover.shelf() ?? null });
    const { data, error } = await sb.from('books').insert(row).select('id').single();
    if (error) { alert(notReady(error)); return; }
    const { error: e2 } = await sb.from('book_items').insert({ book_id: data.id, document_id: doc.document_id, position: 1 });
    if (e2) { alert('The book was made, but the document was not added: ' + e2.message); return; }
    opened(data.id);
  });
}

export async function fillDocBooks(box, docId) {
  if (!box) return;
  const { data, error } = await sb.from('book_items').select('book_id,books(title)').eq('document_id', docId);
  if (error || !data || !data.length || !box.isConnected) return;
  box.innerHTML = data.map(r => `<div class="doc-head-facts">In the book <a href="#" data-open-book="${esc(r.book_id)}">${esc(r.books?.title || '')}</a></div>`).join('');
  box.querySelectorAll('[data-open-book]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    State.bookOpen = { code: 'book-' + a.dataset.openBook };
    window.__renderTab('books');
  }));
}

// For an Admin, on the page of a Collection (193): its titles, author, line, colour, and the documents taken out of it.
// What fills it stays the archive itself.
async function openEditCollection(book) {
  const base = book.base || book;
  let out = [...(book.leftOut || [])];
  const named = out.length ? await withStatus(sb.from('documents').select('document_id,en_title,it_title,ur_title').in('document_id', out)) : [];
  const byId = new Map(named.map(d => [d.document_id, d]));
  const coverFields = await coverFieldsHtml(book);
  const { panel, close } = popupShell('book-edit', { width: 640, label: 'Edit the book' });
  const outHtml = () => out.map(id => `<div class="dep-member"><span dir="auto">#${id} ${esc(byId.get(id) ? docName(byId.get(id)) : '')}</span>
      <button type="button" class="btn secondary" data-back="${id}">Put back</button></div>`).join('') || '<p class="hint">Nothing is left out.</p>';
  panel.innerHTML = `<h2 style="margin-top:0;">Edit the book</h2>
    <p class="hint">This book fills itself from the archive. Here you change how it looks, and you can leave out a document.</p>
    <div class="field"><label for="be-title">Title in English</label><input id="be-title" maxlength="120" value="${esc(book.title)}"></div>
    <div class="field"><label for="be-ur">Title in Urdu</label><input id="be-ur" dir="rtl" lang="ur" maxlength="200" value="${esc(book.title_ur)}"></div>
    <div class="field"><label for="be-it">Title in Italian</label><input id="be-it" lang="it" maxlength="200" value="${esc(book.title_it)}"></div>
    <div class="field"><label for="be-author">Author</label><input id="be-author" maxlength="120" value="${esc(book.author)}"></div>
    <div class="field"><label for="be-about">A line about the book</label><textarea id="be-about" maxlength="600" rows="2">${esc(book.about)}</textarea></div>
    ${coverFields}
    <h3>Left out of this book</h3><div id="be-out">${outHtml()}</div>
    <div class="btn-row"><label class="sr-only" for="be-out-n">Document number</label><input id="be-out-n" type="text" inputmode="numeric" placeholder="#1314" style="width:9ch;">
      <button type="button" class="btn secondary" id="be-out-add">Leave out</button></div>
    ${exportHtml(book)}
    <div class="btn-row" style="justify-content:flex-end;margin-top:14px;"><button type="button" class="btn secondary" id="be-cancel">Cancel</button><button type="button" class="btn" id="be-save">Save</button></div>`;
  const cover = wireCover(panel, book);
  wireExport(panel, book);
  let changed = false;
  const redraw = () => { panel.querySelector('#be-out').innerHTML = outHtml(); };
  panel.querySelector('#be-out').addEventListener('click', async e => {
    const b = e.target.closest('[data-back]');
    if (!b) return;
    const { error } = await sb.from('book_left_out').delete().eq('code', base.code).eq('document_id', +b.dataset.back);
    if (error) { alert(notReady(error)); return; }
    out = out.filter(x => x !== +b.dataset.back); changed = true; redraw();
  });
  panel.querySelector('#be-out-add').addEventListener('click', async () => {
    const n = parseInt(panel.querySelector('#be-out-n').value.replace(/\D/g, ''), 10);
    if (!n) { alert('Please write the number of the document.'); return; }
    if (out.includes(n)) return;
    const { error } = await sb.from('book_left_out').insert({ code: base.code, document_id: n });
    if (error) { alert(notReady(error)); return; }
    const [d] = await withStatus(sb.from('documents').select('document_id,en_title,it_title,ur_title').eq('document_id', n));
    if (d) byId.set(n, d);
    out.push(n); changed = true; panel.querySelector('#be-out-n').value = ''; redraw();
  });
  const reopen = async () => { settingsCache = null; shelvesCache = null; const fresh = (await collections()).find(c => c.code === base.code); await renderBookPage(view.main, fresh || base); };
  panel.querySelector('#be-cancel').addEventListener('click', () => { close(); if (changed) reopen(); });
  panel.querySelector('#be-save').addEventListener('click', async () => {
    const val = id => panel.querySelector(id).value.trim();
    // A field like the words of the app is kept empty, so that a later change of the app reaches it.
    const own = (v, was) => (v && v !== was ? v : null);
    const { error } = await sb.from('book_settings').upsert({ code: base.code, title: own(val('#be-title'), base.title), title_ur: val('#be-ur') || null, title_it: val('#be-it') || null,
      author: own(val('#be-author'), base.author), about: own(val('#be-about'), base.about), cover: own(cover.colour(), base.cover || 'blue'),
      pattern: own(cover.pattern(), 'plain'), shelf_id: cover.shelf() ?? null, updated_at: new Date().toISOString() }, { onConflict: 'code' });
    if (error) { alert(notReady(error)); return; }
    close();
    await reopen();
  });
}

// For an Admin, on the page of a whole book: its names, its colour, its documents in order, or no book at all.
async function openEditBook(book) {
  const docs = book.docs.length ? await withStatus(sb.from('documents').select('document_id,en_title,it_title,ur_title').in('document_id', book.docs)) : [];
  const byId = new Map(docs.map(d => [d.document_id, d]));
  let order = book.docs.slice();
  const coverFields = await coverFieldsHtml(book);
  const { panel, close } = popupShell('book-edit', { width: 640, label: 'Edit the book' });
  const listHtml = () => order.map((id, k) => `<div class="dep-member"><span dir="auto">#${id} ${esc(byId.get(id) ? docName(byId.get(id)) : '')}</span><span class="btn-row" style="margin:0;">
      <button type="button" class="btn secondary" data-up="${k}" ${k ? '' : 'disabled'} aria-label="Up">&uarr;</button>
      <button type="button" class="btn secondary" data-down="${k}" ${k < order.length - 1 ? '' : 'disabled'} aria-label="Down">&darr;</button>
      <button type="button" class="btn secondary" data-out="${k}">Take out</button></span></div>`).join('') || '<p class="hint">No documents: add one from the card of a document, More &rarr; + Book.</p>';
  panel.innerHTML = `<h2 style="margin-top:0;">Edit the book</h2>
    <div class="field"><label for="be-title">Title in English</label><input id="be-title" maxlength="120" value="${esc(book.title)}"></div>
    <div class="field"><label for="be-ur">Title in Urdu</label><input id="be-ur" dir="rtl" lang="ur" maxlength="200" value="${esc(book.title_ur)}"></div>
    <div class="field"><label for="be-it">Title in Italian</label><input id="be-it" lang="it" maxlength="200" value="${esc(book.title_it)}"></div>
    <div class="field"><label for="be-author">Author</label><input id="be-author" maxlength="120" value="${esc(book.author)}"></div>
    <div class="field"><label for="be-about">A line about the book</label><textarea id="be-about" maxlength="600" rows="2">${esc(book.about)}</textarea></div>
    ${coverFields}
    <h3>Documents, in order</h3><div id="be-docs">${listHtml()}</div>
    ${exportHtml(book)}
    <div class="btn-row" style="justify-content:space-between;margin-top:14px;"><button type="button" class="btn danger" id="be-delete">Delete the book</button>
      <span class="btn-row" style="margin:0;"><button type="button" class="btn secondary" id="be-cancel">Cancel</button><button type="button" class="btn" id="be-save">Save</button></span></div>`;
  const cover = wireCover(panel, book);
  wireExport(panel, book);
  const redraw = () => { panel.querySelector('#be-docs').innerHTML = listHtml(); };
  panel.querySelector('#be-docs').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const k = +(b.dataset.up ?? b.dataset.down ?? b.dataset.out);
    if (b.dataset.up) [order[k - 1], order[k]] = [order[k], order[k - 1]];
    else if (b.dataset.down) [order[k + 1], order[k]] = [order[k], order[k + 1]];
    else order.splice(k, 1);
    redraw();
  });
  panel.querySelector('#be-cancel').addEventListener('click', close);
  panel.querySelector('#be-delete').addEventListener('click', async () => {
    if (!await confirmPopup(`Delete the book "${book.title}"? The documents stay in the archive; only the book and its chapters go.`, { danger: true, confirmLabel: 'Delete the book' })) return;
    const { error } = await sb.from('books').delete().eq('id', book.id);
    if (error) { alert('It was not deleted: ' + error.message); return; }
    close();
    renderBooksView(view.main);
  });
  panel.querySelector('#be-save').addEventListener('click', async () => {
    const title = panel.querySelector('#be-title').value.trim();
    if (!title) { alert('Please write the title of the book.'); return; }
    const row = { title, title_ur: panel.querySelector('#be-ur').value.trim() || null, author: panel.querySelector('#be-author').value.trim() || null,
      about: panel.querySelector('#be-about').value.trim() || null, cover: cover.colour(), updated_at: new Date().toISOString() };
    // The Italian title, the pattern and the shelf come with 193.
    if (shelvesCache?.ready) Object.assign(row, { title_it: panel.querySelector('#be-it').value.trim() || null, pattern: cover.pattern(), shelf_id: cover.shelf() ?? null });
    const { error } = await sb.from('books').update(row).eq('id', book.id);
    if (error) { alert(notReady(error)); return; }
    shelvesCache = null;
    for (const id of book.docs.filter(x => !order.includes(x))) await sb.from('book_items').delete().eq('book_id', book.id).eq('document_id', id);
    for (const [k, id] of order.entries()) if (book.docs[k] !== id) await sb.from('book_items').update({ position: k + 1 }).eq('book_id', book.id).eq('document_id', id);
    close();
    const fresh = await loadWholeBook(book.id);
    if (fresh) await renderBookPage(view.main, fresh); else renderBooksView(view.main);
  });
}
// ---------- The whole book as a Word file or a PDF (Owner's request, 2026-11-29) ----------
// For an Admin, in Edit the book: the book as it is saved, from the title page to the last text, written by bookexport.js.
// A Collection is in Urdu, or Italian where there is no Urdu (or the other way round); a text with only a recording is
// left out. The texts are those of the archive, so the file is to be kept with care.
const exportHtml = book => `
    <h3>Export the whole book</h3>
    <p class="hint">The title page, the contents, then every text in full, as the book is saved now. The file holds the texts of the archive: keep it with care.</p>
    ${book.whole ? '' : `<div class="field"><label for="ex-lang">Texts in</label><select id="ex-lang">
      <option value="URD">Urdu, or Italian where there is no Urdu</option><option value="ITA">Italian, or Urdu where there is no Italian</option></select></div>`}
    <div class="btn-row"><button type="button" class="btn secondary" id="ex-word">${ico('file')} Word</button><button type="button" class="btn secondary" id="ex-pdf">${ico('print')} PDF</button></div>
    <p class="hint" id="ex-status" aria-live="polite">PDF: the book opens in a new tab; there, choose Print, then Save as PDF.</p>`;

async function bookForExport(book, lang, say) {
  const items = view.book === book && view.items.length ? view.items : book.whole ? await loadWhole(book) : await loadBook(book);
  const parts = [];
  let left = 0;
  if (book.whole) {
    // A part begins at every chapter (and at every document, in a book of several).
    let part = null;
    for (const it of items) {
      if (!part || (it.opens && it.chapter)) parts.push(part = { heading: it.opens && it.chapter ? it.chapter.title : '', notes: [], rtl: it.lang === 'URD', paras: [] });
      for (let i = it.from; i < it.to; i++) {
        const line = it.lines[i].trim();
        if (!line || (it.chapterAt.has(i) && lineWords(line) === part.heading.trim())) continue;
        part.paras.push(line);
      }
    }
  } else {
    const docOf = it => (lang === 'ITA' ? it.italian || it.urdu : it.urdu || it.italian);
    const want = items.map(docOf).filter(d => d && !textCache.has(d.document_id));
    for (let i = 0; i < want.length; i += 40) {
      say(`Gathering the texts: ${Math.min(i + 40, want.length)} of ${want.length}...`);
      const { data, error } = await sb.from('document_texts').select('document_id,body').in('document_id', want.slice(i, i + 40).map(d => d.document_id));
      if (error) throw error;
      (data || []).forEach(r => textCache.set(r.document_id, r.body || ''));
    }
    for (const it of items) {
      const doc = docOf(it);
      const body = doc ? textCache.get(doc.document_id) || '' : '';
      if (!body.trim()) { left++; continue; }
      const heading = book.monthly && it.date ? dayLabel(it.date) : titleOf(it, book);
      const others = [it.ur, it.it, it.en].filter((t, k, a) => t && t.toLowerCase() !== heading.toLowerCase() && a.findIndex(u => u && u.toLowerCase() === t.toLowerCase()) === k);
      const notes = [...(!book.monthly && it.date ? [dayLabel(it.date)] : []), ...others, `#${doc.document_id}`];
      parts.push({ heading, notes, rtl: doc.language === 'URD', paras: body.split('\n').map(l => l.trim()).filter(Boolean) });
    }
  }
  const cover = coverHtml(book, items, 'aria-hidden="true"').replace('<button type="button"', '<div').replace(/<\/button>\s*$/, '</div>');
  return { book: { title: book.title, title_ur: book.title_ur, title_it: book.title_it, author: book.author, about: book.about, cover, parts: parts.filter(p => p.paras.length || p.heading) }, left };
}

function wireExport(panel, book) {
  const status = panel.querySelector('#ex-status');
  const say = t => { status.textContent = t; };
  const lang = () => panel.querySelector('#ex-lang')?.value || 'URD';
  const busy = on => panel.querySelectorAll('#ex-word, #ex-pdf').forEach(b => { b.disabled = on; });
  const done = (left, what) => say(`${what}${left ? ` ${left} ${left === 1 ? 'page has' : 'pages have'} no written text yet and ${left === 1 ? 'is' : 'are'} not in it.` : ''}`);
  panel.querySelector('#ex-word').addEventListener('click', async () => {
    busy(true); say('Preparing the book...');
    try {
      const { book: out, left } = await bookForExport(book, lang(), say);
      const size = downloadDocx(out);
      done(left, `The Word file is ready (${Math.max(1, Math.round(size / 1024))} KB): look in your downloads.`);
    } catch (e) { say('It did not work: ' + (e.message || e)); } finally { busy(false); }
  });
  panel.querySelector('#ex-pdf').addEventListener('click', async () => {
    const tab = openPrintTab();
    if (!tab) { say('The browser did not open the new tab. Please allow pop-ups for DUA, then try again.'); return; }
    busy(true); say('Preparing the book...');
    try {
      const { book: out, left } = await bookForExport(book, lang(), say);
      await fillPrintTab(tab, out);
      done(left, 'The book is open in a new tab: choose Print, then Save as PDF.');
    } catch (e) { tab.close(); say('It did not work: ' + (e.message || e)); } finally { busy(false); }
  });
}

// For an Admin (193): the shelves of Books - a new one, its names in three languages, its place, or no shelf at all.
// Collections and Whole books always stay: a book with no shelf of its own goes there. Books behind the window are drawn
// again at every change.
async function openShelves() {
  const sh = await loadShelves();
  let shelves = sh.list.map(s => ({ ...s })), editing = null; // null: no form open; 0: a new shelf; otherwise the shelf's id
  const { panel, close } = popupShell('book-shelves', { width: 620, label: 'Shelves' });
  const isHome = s => Object.values(HOME).includes(s.code);
  const countOf = s => (view.shelfAll || []).filter(b => String(shelfOf(b, shelves)?.id) === String(s.id)).length;
  const names = s => `<b>${esc(s.title)}</b>${s.title_ur ? ` <span class="book-shelf-ur" dir="rtl" lang="ur">${esc(s.title_ur)}</span>` : ''}${s.title_it ? ` <span class="book-shelf-it" lang="it">${esc(s.title_it)}</span>` : ''}`;
  const formHtml = () => {
    const s = shelves.find(x => x.id === editing) || { title: '', title_ur: '', title_it: '' };
    return `<div class="shelf-form"><h3 style="margin-top:0;">${editing ? 'Change the shelf' : 'A new shelf'}</h3>
      <div class="field"><label for="sh-title">Name in English</label><input id="sh-title" maxlength="80" value="${esc(s.title)}"></div>
      <div class="field"><label for="sh-ur">Name in Urdu</label><input id="sh-ur" dir="rtl" lang="ur" maxlength="120" value="${esc(s.title_ur || '')}"></div>
      <div class="field"><label for="sh-it">Name in Italian</label><input id="sh-it" lang="it" maxlength="120" value="${esc(s.title_it || '')}"></div>
      <div class="btn-row" style="justify-content:flex-end;"><button type="button" class="btn secondary" id="sh-cancel">Cancel</button><button type="button" class="btn" id="sh-save">Save</button></div></div>`;
  };
  const draw = () => {
    panel.innerHTML = `<h2 style="margin-top:0;">Shelves</h2>
      <p class="hint">The rows of Books, in this order. To put a book on a shelf: open the book, then Edit the book.</p>
      <div id="sh-list">${shelves.map((s, k) => { const n = countOf(s); return `<div class="dep-member shelf-row"><span dir="auto">${names(s)}<br><span class="hint">${n} ${n === 1 ? 'book' : 'books'}</span></span>
        <span class="btn-row" style="margin:0;">
          <button type="button" class="btn secondary" data-up="${k}" ${k ? '' : 'disabled'} aria-label="Up">&uarr;</button>
          <button type="button" class="btn secondary" data-down="${k}" ${k < shelves.length - 1 ? '' : 'disabled'} aria-label="Down">&darr;</button>
          <button type="button" class="btn secondary" data-edit="${s.id}">Change</button>
          ${isHome(s) ? '' : `<button type="button" class="btn danger" data-del="${s.id}">Take away</button>`}</span></div>`; }).join('')}</div>
      ${editing === null ? '<div class="btn-row"><button type="button" class="btn" id="sh-add">+ A new shelf</button></div>' : formHtml()}
      <div class="btn-row" style="justify-content:flex-end;margin-top:14px;"><button type="button" class="btn secondary" id="sh-close">Close</button></div>`;
    if (editing !== null) panel.querySelector('#sh-title').focus();
  };
  const after = async () => { shelvesCache = null; await renderBooksView(view.main); draw(); };
  panel.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'sh-close') { close(); return; }
    if (b.id === 'sh-add') { editing = 0; draw(); return; }
    if (b.id === 'sh-cancel') { editing = null; draw(); return; }
    if (b.dataset.edit) { editing = +b.dataset.edit; draw(); return; }
    if (b.id === 'sh-save') {
      const val = sel => panel.querySelector(sel).value.trim();
      const row = { title: val('#sh-title'), title_ur: val('#sh-ur') || null, title_it: val('#sh-it') || null };
      if (!row.title) { alert('Please write the name of the shelf in English.'); return; }
      const r = editing
        ? await sb.from('book_shelves').update(row).eq('id', editing).select('*').single()
        : await sb.from('book_shelves').insert({ ...row, sort_order: Math.max(0, ...shelves.map(s => s.sort_order || 0)) + 10 }).select('*').single();
      if (r.error) { alert(notReady(r.error)); return; }
      if (editing) Object.assign(shelves.find(s => s.id === editing), row); else shelves.push(r.data);
      editing = null;
      await after();
      return;
    }
    if (b.dataset.up || b.dataset.down) {
      const k = +(b.dataset.up ?? b.dataset.down), j = b.dataset.up ? k - 1 : k + 1;
      [shelves[j], shelves[k]] = [shelves[k], shelves[j]];
      for (const [i, s] of shelves.entries()) {
        if (s.sort_order === (i + 1) * 10) continue;
        const { error } = await sb.from('book_shelves').update({ sort_order: (i + 1) * 10 }).eq('id', s.id);
        if (error) { alert(notReady(error)); return; }
        s.sort_order = (i + 1) * 10;
      }
      await after();
      return;
    }
    if (b.dataset.del) {
      const s = shelves.find(x => String(x.id) === b.dataset.del), n = countOf(s);
      if (!await confirmPopup(`Take away the shelf "${s.title}"?${n ? ` Its ${n === 1 ? 'book goes' : n + ' books go'} back to Collections or Whole books.` : ''} No book is deleted.`, { danger: true, confirmLabel: 'Take away' })) return;
      const { error } = await sb.from('book_shelves').delete().eq('id', s.id);
      if (error) { alert(notReady(error)); return; }
      shelves = shelves.filter(x => x !== s);
      await after();
    }
  });
  draw();
}

const textCache = new Map();

// ---------- Reading the book from the archive ----------

// A full date ("3 September 1981"), a month ("April 2001") or a year ("1997"): many texts only have the year or month.
const dayLabel = when => {
  if (!when) return '';
  const [y, m, d] = when.split('-').map(Number);
  if (d) return new Date(y, m - 1, d).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
  if (m) return new Date(y, m - 1, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' });
  return String(y);
};
// The date of a text for the book: its ref_date, else the year or month in ref_period ("1997", "2001-04", "Summer 2003").
// Many have only the year where the Italian title gives the month too ("Parola di vita, marzo 2006"): then the month.
const IT_MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const monthFromItalian = d => {
  const m = /(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(\d{4})/i.exec(d.it_title || '');
  return m ? `${m[2]}-${String(IT_MONTHS.indexOf(m[1].toLowerCase()) + 1).padStart(2, '0')}` : null;
};
const whenOf = d => d.ref_date || (/^\d{4}-\d{2}/.exec(d.ref_period || '') || [])[0] || monthFromItalian(d)
  || (/^\d{4}/.exec(d.ref_period || '') || [])[0] || (/\b(19|20)\d{2}\b/.exec(d.ref_period || '') || [])[0] || null;
// The titles without what stands in front: "Linkup-1990-10-25-" / "CH-1990-10-25-" (161_linkup_titles.sql), and on the
// few Link-ups without a date the older "Linkup - P ..." and "Link-up: " / "Collegamento: ". A code alone is no title.
const bare = s => (s || '').replace(/^(?:Linkup|CH)-\d{4}-\d{2}-\d{2}-?/, '').replace(/^\d{2}-\d{2}-\d{4}\s+(?=Linkup)/, '')
  .replace(/^Linkup\s*-\s*[A-Z]\s*(?:\d{2}-\d{2}-\d{4}[A-Za-z]?|\d+)?\s*/, '')
  .replace(/^(?:Link-?up|Collegamento)\s*:\s*/i, '').trim();

async function loadBook(book) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const page = await withStatus(sb.from('documents')
      .select('document_id,work_id,language,media_type,ref_date,ref_period,en_title,it_title,ur_title,original_title,is_preferred,workflow_status,external_url,duration')
      .eq('category', book.category).is('deleted_at', null).order('document_id').range(from, from + 999), 'Opening the book...');
    rows.push(...page);
    if (page.length < 1000) break;
  }
  const docs = rows.filter(d => !HIDDEN_DOC_STATUSES.includes(d.workflow_status) && !(book.leftOut && book.leftOut.has(d.document_id)));
  // Which texts have a body, and which recordings have a file: asked in groups, without the texts themselves.
  const textIds = new Set();
  const textDocs = docs.filter(d => (d.media_type || 'DOC') === 'DOC');
  for (let i = 0; i < textDocs.length; i += 150) {
    const ids = textDocs.slice(i, i + 150).map(d => d.document_id);
    const got = await withStatus(sb.from('document_texts').select('document_id,char_count').in('document_id', ids), 'Opening the book...');
    got.filter(t => t.char_count > 0).forEach(t => textIds.add(t.document_id));
  }
  const audioIds = docs.filter(d => d.media_type === 'AUD').map(d => d.document_id);
  const readings = new Map();
  for (let i = 0; i < audioIds.length; i += 150) {
    const got = await withStatus(sb.from('audio_readings').select('document_id,path,reader_name').in('document_id', audioIds.slice(i, i + 150)));
    got.forEach(r => readings.set(r.document_id, r));
  }
  // One page per Work.
  const groups = new Map();
  for (const d of docs) {
    const key = d.work_id != null ? `w${d.work_id}` : `d${d.document_id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(d);
  }
  const pick = (list, lang) => list.filter(d => d.language === lang && (d.media_type || 'DOC') === 'DOC' && textIds.has(d.document_id))
    .sort((a, b) => (!!b.is_preferred - !!a.is_preferred) || (a.document_id - b.document_id))[0] || null;
  const items = [];
  const clean = s => (book.clean ? bare(s).replace(book.clean, '').trim() : bare(s));
  for (const [key, list] of groups) {
    if (book.include && !list.some(d => book.include.test([d.en_title, d.it_title, d.original_title].filter(Boolean).join(' ')))) continue;
    const urdu = pick(list, 'URD');
    const italian = pick(list, 'ITA');
    const audios = list.filter(d => d.media_type === 'AUD' && readings.has(d.document_id)).map(d => ({ ...d, ...readings.get(d.document_id) }));
    const video = list.find(d => d.media_type === 'VID' && d.external_url);
    if (!urdu && !italian && !audios.length) continue;
    const dated = list.map(whenOf).filter(Boolean).map(w => (book.monthly ? w.slice(0, 7) : w)).sort();
    const titled = [italian, urdu, ...list].filter(Boolean);
    const en = titled.map(d => clean(d.en_title)).find(t => t && !/^link-?up$/i.test(t)) || '';
    const it = titled.map(d => clean(d.it_title)).find(Boolean) || '';
    const ur = titled.map(d => bare(d.ur_title) || (URDU_SCRIPT.test(d.original_title || '') ? d.original_title : '')).find(Boolean) || '';
    items.push({ key, date: dated[0] || null, en, it, ur, urdu, italian, audios, video });
  }
  // The same text kept twice in the archive (same date, same Italian title): one page, with every recording.
  const seen = new Map();
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (!it.date || !it.it) continue;
    const k = `${it.date}|${it.it.toLowerCase()}`;
    const other = seen.get(k);
    if (!other) { seen.set(k, it); continue; }
    const keep = (other.audios.length >= it.audios.length) ? other : it;
    const drop = keep === other ? it : other;
    keep.audios = [...keep.audios, ...drop.audios.filter(a => !keep.audios.some(x => x.document_id === a.document_id))];
    keep.urdu = keep.urdu || drop.urdu;
    keep.italian = keep.italian || drop.italian;
    items.splice(items.indexOf(drop), 1);
    seen.set(k, keep);
  }
  if (book.order === 'title') items.sort((a, b) => titleOf(a, book).localeCompare(titleOf(b, book), 'en', { sensitivity: 'base' }) || a.key.localeCompare(b.key));
  else items.sort((a, b) => (a.date === null) - (b.date === null) || (a.date || '').localeCompare(b.date || '') || a.key.localeCompare(b.key));
  return items;
}

async function loadBookmark(book) {
  const { data: { user } } = await sb.auth.getUser();
  view.userId = user?.id || null;
  const { data } = await sb.from('book_bookmarks').select('item_key').eq('book_code', book.code).maybeSingle();
  return data?.item_key || null;
}

// The heading a page is listed under: its year, or for a book in A to Z order the first letter of its title.
const yearOf = it => {
  if (view.book && view.book.order === 'title') {
    const c = titleOf(it, view.book).charAt(0).toUpperCase();
    return /[A-Z]/.test(c) ? c : '#';
  }
  return it.date ? it.date.slice(0, 4) : 'Without a date';
};
const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
function titleOf(it, book) {
  if (it.whole) return `page ${it.page}${it.chapter ? ', ' + it.chapter.title : ''}`;
  if (book.monthly && it.date) return dayLabel(it.date);
  return it.en || it.it || it.ur || (it.date ? `${capital(book.unit[0])} of ${dayLabel(it.date)}` : `${capital(book.unit[0])} without a title`);
}
const itemTitle = it => titleOf(it, view.book);
// Under the name of a page, the titles it does not already say (Owner's request, 2026-11-27: always the three languages).
const otherTitles = it => { const name = itemTitle(it).toLowerCase(); return [['ur', it.ur], ['it', it.it], ['en', it.en]].filter(([, t], i, a) => t && t.toLowerCase() !== name && a.findIndex(([, u]) => u && u.toLowerCase() === t.toLowerCase()) === i); };
const numberOf = (it, doc) => (doc || it.urdu || it.italian || it.audios[0] || {}).document_id;

// ---------- The shelf ----------

// Beside the title on a book's page: from when to when, and how many pages.
function factsOf(book, items) {
  const years = items.filter(i => i.date).map(i => i.date.slice(0, 4)).sort();
  const first = years[0], last = years[years.length - 1];
  return [first && (first === last ? first : `${first} – ${last}`), `${items.length} ${book.unit[items.length === 1 ? 0 : 1]}`].filter(Boolean).map(esc).join(' &middot; ');
}

function coverHtml(book, items, attrs = '', big = false) {
  const years = items.filter(i => i.date).map(i => i.date.slice(0, 4)).sort();
  const span = years.length ? (years[0] === years[years.length - 1] ? years[0] : `${years[0]} – ${years[years.length - 1]}`) : '';
  return `
    <button type="button" class="book-cover${big ? ' book-cover-big' : ''} book-cover-${esc(book.coverName || 'blue')}${book.pattern && book.pattern !== 'plain' ? ` book-pat-${esc(book.pattern)}` : ''}" ${attrs}>
      <span class="book-cover-frame">
        <span class="book-cover-author">${esc(book.author)}</span>
        <span class="book-cover-title book-cover-title-${book.title.length <= 8 ? 's' : book.title.length <= 12 ? 'm' : 'l'}">${esc(book.title).replace(/-/g, '\u2011')}</span>
        ${book.title_ur ? `<span class="book-cover-ur" dir="rtl" lang="ur">${esc(book.title_ur)}</span>` : ''}
        ${book.title_it ? `<span class="book-cover-it" lang="it">${esc(book.title_it)}</span>` : ''}
        <span class="book-cover-rule" aria-hidden="true"></span>
        ${span ? `<span class="book-cover-years">${esc(span)}</span>` : ''}
        ${items.length ? `<span class="book-cover-count">${items.length} ${esc(book.unit[items.length === 1 ? 0 : 1])}</span>` : ''}
      </span>
    </button>`;
}

export async function renderBooksView(main) {
  view.main = main;
  // Opened from Home's "Continue" tile, or from the Library: straight to that book.
  if (State.bookOpen) {
    const { code, key } = State.bookOpen;
    State.bookOpen = null;
    const book = (await collections()).find(b => b.code === code) || (/^book-\d+$/.test(code) ? await loadWholeBook(+code.slice(5)) : null);
    if (book) { await renderBookPage(main, book, key); return; }
  }
  // The shelves (Owner's decisions, 2026-11-28 and 2026-11-29): first Collections and Whole books, then those an Admin
  // adds. On a shelf, the collections first, then the whole books. An empty shelf is seen only by an Admin.
  shelvesCache = null;
  const [whole, cols, sh] = await Promise.all([loadWholeBooks().catch(() => []), collections(), loadShelves().catch(() => ({ list: HOME_SHELVES, ready: false }))]);
  view.wholeBooks = whole;
  const all = [...cols, ...whole];
  const rows = sh.list.map(s => ({ s, books: all.filter(b => shelfOf(b, sh.list) === s) })).filter(r => r.books.length || isAdmin());
  const emptyHint = s => (s.code === HOME.whole ? 'None yet. To make one: open a document, then More &rarr; + Book.' : 'No books on this shelf yet. To put one here: open the book, then Edit the book, and choose this shelf.');
  main.innerHTML = `
    <div class="panel">
      <div class="books-top"><h2>Books</h2>${isAdmin() && sh.ready ? '<button type="button" class="btn secondary" id="books-shelves">Shelves</button>' : ''}</div>
      <p class="hint" style="margin:-4px 0 16px;">The texts of the archive read like a book, from the first page to the last.</p>
      ${rows.map(({ s, books }) => `
      <h3 class="book-shelf-name">${esc(s.title)}${s.title_ur ? ` <span class="book-shelf-ur" dir="rtl" lang="ur">${esc(s.title_ur)}</span>` : ''}${s.title_it ? ` <span class="book-shelf-it" lang="it">${esc(s.title_it)}</span>` : ''}</h3>
      ${books.length ? `<div class="book-shelf">${books.map(b => coverHtml(b, [], b.whole ? `data-whole="${b.id}"` : `data-book="${esc(b.code)}"`)).join('')}</div>` : `<p class="hint">${emptyHint(s)}</p>`}`).join('')}
    </div>`;
  view.shelfAll = all;
  document.getElementById('books-shelves')?.addEventListener('click', () => openShelves());
  main.querySelectorAll('[data-book]').forEach(b => b.addEventListener('click', () => renderBookPage(main, cols.find(x => x.code === b.dataset.book))));
  main.querySelectorAll('[data-whole]').forEach(b => b.addEventListener('click', () => renderBookPage(main, whole.find(x => String(x.id) === b.dataset.whole))));
}

// ---------- A book: cover, Start / Continue, index by year ----------

// cached: coming back from the reader, the book already in memory is drawn again without asking the archive.
async function renderBookPage(main, book, openKey, cached = false) {
  view.main = main;
  if (!(cached && view.book === book && view.items.length)) {
    const [loaded, bookmarkKey] = await Promise.all([book.whole ? loadWhole(book) : loadBook(book), loadBookmark(book).catch(() => null)]);
    view.items = loaded;
    view.bookmarkKey = book.whole ? nearestPage(loaded, bookmarkKey) : bookmarkKey && loaded.some(i => i.key === bookmarkKey) ? bookmarkKey : null;
    view.marking = false;
  }
  view.book = book;
  const items = view.items;
  const marked = items.find(i => i.key === view.bookmarkKey);
  const years = book.whole ? [] : [...new Set(items.map(yearOf))];
  if (openKey && book.whole) openKey = nearestPage(items, openKey) || openKey;
  main.innerHTML = `
    <div class="panel book-page">
      <div class="btn-row start-back-row"><button class="btn secondary back-btn" id="book-back">&lsaquo; Back</button></div>
      <div class="book-head">
        ${coverHtml(book, items, 'tabindex="-1" aria-hidden="true"', true)}
        <div class="book-head-text">
          <h2 class="book-title">${esc(book.title)}</h2>
          ${book.title_ur ? `<div class="book-title-ur" dir="rtl" lang="ur">${esc(book.title_ur)}</div>` : ''}
          ${book.title_it ? `<div class="book-title-it" lang="it">${esc(book.title_it)}</div>` : ''}
          ${items.length ? `<div class="book-facts">${factsOf(book, items)}</div>` : ''}
          ${book.about ? `<p class="book-about">${esc(book.about)}</p>` : ''}
          ${isAdmin() ? '<div class="btn-row" style="margin:0 0 10px;"><button type="button" class="btn secondary" id="book-edit">Edit the book</button></div>' : ''}
          ${items.length ? `<button class="btn big-btn" id="book-start">${ico('book')} ${marked ? 'Continue reading' : 'Start reading'}</button>
          ${marked ? `<div class="fp-bookmark-note" dir="auto">${ico('bookmark')} Your bookmark: ${esc(itemTitle(marked))}${marked.date ? ` &middot; ${esc(dayLabel(marked.date))}` : ''}</div>` : ''}` : '<p class="empty-msg">There is nothing to read here yet.</p>'}
        </div>
      </div>
      ${items.length ? `
      <h3 class="book-index-title">Contents</h3>
      ${years.length ? `<div class="book-years" role="navigation" aria-label="${book.order === 'title' ? 'Letters' : 'Years'}">${years.map(y => `<button type="button" class="book-year-chip" data-year="${esc(y)}">${esc(y)}</button>`).join('')}</div>` : ''}
      <div class="book-index">${book.whole ? wholeIndexHtml(items) : indexHtml(items)}</div>` : ''}
    </div>`;
  document.getElementById('book-back').addEventListener('click', () => renderBooksView(main));
  document.getElementById('book-edit')?.addEventListener('click', () => (book.whole ? openEditBook(book) : openEditCollection(book)));
  document.getElementById('book-start')?.addEventListener('click', () => openReader(Math.max(0, items.indexOf(marked))));
  main.querySelectorAll('[data-year]').forEach(b => b.addEventListener('click', () =>
    main.querySelector(`[data-year-head="${b.dataset.year}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })));
  main.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => openReader(parseInt(b.dataset.go, 10))));
  if (openKey) {
    const i = items.findIndex(x => x.key === openKey);
    if (i >= 0) openReader(i);
  }
}

// The date beside a title in the index: day and month under a year's heading; in an A to Z book, the year.
function indexDate(it) {
  if (!it.date || view.book.monthly) return '';
  if (view.book.order === 'title') return it.date.slice(0, 4);
  const [y, m, d] = it.date.split('-').map(Number);
  if (d) return new Date(y, m - 1, d).toLocaleDateString('en', { day: 'numeric', month: 'short' });
  if (m) return new Date(y, m - 1, 1).toLocaleDateString('en', { month: 'short' });
  return '';
}

function indexHtml(items, current = -1) {
  let html = '', lastYear = null;
  items.forEach((it, i) => {
    const y = yearOf(it);
    if (y !== lastYear) { lastYear = y; html += `<div class="book-index-year" data-year-head="${esc(y)}">${esc(y)}</div>`; }
    const mark = it.key === view.bookmarkKey ? '<span class="fp-toc-bookmark">' + ico('bookmark') + ' your bookmark</span>' : '';
    const kinds = `${it.urdu || it.italian ? ico('book') : ''}${it.audios.length ? ' ' + ico('sound') : ''}`;
    html += `
      <button type="button" class="book-index-item${i === current ? ' current' : ''}" data-go="${i}">
        <span class="book-index-date">${esc(indexDate(it))}</span>
        <span class="book-index-text">
          <span class="book-index-name" dir="auto">${esc(itemTitle(it))}</span>
          ${otherTitles(it).map(([k, t]) => (k === 'ur' ? `<span class="book-index-ur" dir="rtl" lang="ur">${esc(t)}</span>` : `<span class="book-index-it" dir="auto">${esc(t)}</span>`)).join('')}
          ${numberOf(it) ? `<span class="book-index-num">#${esc(numberOf(it))}</span>` : ''}
        </span>
        <span class="book-index-kinds" aria-hidden="true">${kinds}</span>${mark}
      </button>`;
  });
  return html;
}

// ---------- The reader ----------

function openReader(index) {
  if (!view.items.length) return;
  if (!document.getElementById('book-reader')) {
    view.main.insertAdjacentHTML('beforeend', `
      <div class="fp-reader book-reader" id="book-reader" role="dialog" aria-label="${esc(view.book.title)}">
        <div class="fp-reader-bar">
          <button type="button" class="btn secondary back-btn" id="br-close">&lsaquo; Back</button>
          <div class="fp-reader-where">
            <div class="fp-reader-path">${esc(view.book.title)}</div>
            <div class="fp-reader-pos" id="br-pos"></div>
          </div>
          <button type="button" class="btn secondary" id="br-toc-btn">&#9776; Contents</button>
        </div>
        ${progressHtml('br')}
        <div class="fp-reader-toc" id="br-toc" hidden></div>
        <div class="fp-bookmark-ribbon" id="br-ribbon" hidden>${ico('bookmark')} Your bookmark is on this page</div>
        <div class="fp-reader-body" id="br-body"></div>
        ${pagesBar('br')}
      </div>`);
    history.pushState({ bookReader: true }, '');
    wireReader();
  }
  showPage(index);
}

// quiet: fetching the next page in the background, without the "Loading" wheel.
async function bodyOf(doc, quiet = false) {
  if (textCache.has(doc.document_id)) return textCache.get(doc.document_id);
  const query = sb.from('document_texts').select('body').eq('document_id', doc.document_id);
  const rows = quiet ? ((await query).data || []) : await withStatus(query, 'Turning the page...');
  const body = rows[0]?.body || '';
  textCache.set(doc.document_id, body);
  return body;
}

async function showPage(index) {
  if (index < 0 || index >= view.items.length || view.loading) return;
  view.loading = true;
  view.index = index;
  const it = view.items[index];
  document.getElementById('br-pos').textContent = view.book.order === 'title' || it.whole
    ? `page ${index + 1} of ${view.items.length}` : `${yearOf(it)} · page ${index + 1} of ${view.items.length}`;
  showProgress('br', index, view.items.length);
  document.getElementById('br-prev').disabled = index === 0;
  document.getElementById('br-next').disabled = index === view.items.length - 1;
  document.getElementById('br-toc').hidden = true;
  updateBookmark();
  if (it.whole) {
    const body = document.getElementById('br-body');
    body.innerHTML = wholeLeafHtml(it);
    view.loading = false;
    body.scrollTop = 0;
    document.getElementById('br-mark')?.addEventListener('click', () => { view.marking = !view.marking; showPage(view.index); });
    if (view.marking) body.querySelector('.bk-marking').addEventListener('click', e => {
      const line = e.target.closest('[data-line]');
      if (line) markLine(it, +line.dataset.line);
    });
    document.getElementById('br-report').addEventListener('click', () => reportMistake(it.doc));
    return;
  }
  // Urdu first; the reader's choice of language is kept for this page while the book is open.
  const lang = view.lang[it.key] || (it.urdu ? 'URD' : 'ITA');
  const doc = lang === 'URD' ? it.urdu : it.italian;
  const body = document.getElementById('br-body');
  try {
    const text = doc ? await bodyOf(doc) : '';
    body.innerHTML = `
      <article class="book-leaf">
        <div class="book-leaf-date">${esc(dayLabel(it.date))}</div>
        <h2 class="book-leaf-title" dir="auto">${esc(view.book.monthly && it.date ? view.book.unit[0] : itemTitle(it))}</h2>
        ${otherTitles(it).map(([k, t]) => (k === 'ur' ? `<div class="book-leaf-ur" dir="rtl" lang="ur">${esc(t)}</div>` : `<div class="book-leaf-it" dir="auto">${esc(t)}</div>`)).join('')}
        ${numberOf(it, doc) ? `<div class="book-leaf-num">#${esc(numberOf(it, doc))}</div>` : ''}
        <div class="book-leaf-tools">
          ${it.urdu && it.italian ? `<div class="reading-langs" role="group" aria-label="Language">
            <button type="button" data-lang="URD" aria-pressed="${lang === 'URD'}">Urdu</button>
            <button type="button" data-lang="ITA" aria-pressed="${lang === 'ITA'}">Italian</button>
          </div>` : (doc ? `<span class="book-lang-only">${lang === 'URD' ? 'In Urdu' : 'In Italian: the Urdu text is not in the archive yet'}</span>` : '')}
          ${it.audios.length ? `<button type="button" class="btn book-listen" id="br-listen">${ico('sound')} Listen${it.audios[0].duration ? ` <span class="reader-btn-note">${esc(it.audios[0].duration)}</span>` : ''}</button>` : ''}
          ${it.video ? `<a class="btn secondary" href="${esc(it.video.external_url)}" target="_blank" rel="noopener noreferrer">${ico('play')} Watch</a>` : ''}
        </div>
        <div id="br-player"></div>
        ${view.book.verse && doc ? verseHtml(text, lang) : ''}
        ${doc ? `<div class="book-leaf-text ${lang === 'URD' ? 'reading-text' : 'reading-text reading-text-latin'}" dir="${lang === 'URD' ? 'rtl' : 'ltr'}" lang="${lang === 'URD' ? 'ur' : 'it'}">${esc(text)}</div>`
          : '<p class="hint">There is no written text of this one yet: you can listen to it.</p>'}
        <div class="book-leaf-end" aria-hidden="true">&#10086;</div>
        ${doc ? `<button type="button" class="btn secondary book-report" id="br-report">Found a mistake? Tell us</button>` : ''}
      </article>`;
  } finally {
    view.loading = false;
  }
  body.scrollTop = 0;
  body.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => { view.lang[it.key] = b.dataset.lang; showPage(view.index); }));
  document.getElementById('br-listen')?.addEventListener('click', () => {
    document.getElementById('br-listen').classList.add('playing');
    mountAudioPlayer(document.getElementById('br-player'), it.audios[0], true);
  });
  document.getElementById('br-report')?.addEventListener('click', () => reportMistake(doc));
  // The next page is fetched while this one is read, so turning the page is quick.
  const next = view.items[index + 1];
  const nextDoc = next && (next.urdu || next.italian);
  if (nextDoc) bodyOf(nextDoc, true).catch(() => {});
}

// The verse at the top of a Word of Life: the first line between quotation marks near the start (it may run on to the
// next lines until the quotation closes), with the reference in brackets that follows it. Nothing when none is found.
function verseHtml(text, lang) {
  const lines = (text || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 10);
  const opens = /[‘“"«']/;
  const ref = /\([^()]*\d+\s*[:：]\s*\d+[^()]*\)/;
  const words = l => l.replace(/[^\p{L}]/gu, '').length > 8;
  // First a line that carries its Bible reference "(Luke 6:38)", or whose next line is only that reference; else the
  // first line between quotation marks.
  let i = lines.findIndex((l, k) => words(l) && k < 6 && (ref.test(l) || (lines[k + 1] && /^\(.{2,40}\)$/.test(lines[k + 1]) && ref.test(lines[k + 1]))));
  if (i > 0 && !ref.test(lines[i]) && !opens.test(lines[i])) {
    // The reference may close a verse that began on an earlier line with the quotation mark.
    const start = lines.slice(0, i).map((l, k) => (opens.test(l) && words(l) ? k : -1)).filter(k => k >= 0).pop();
    if (start != null && i - start <= 3) i = start;
  }
  // A line that only contains quotation marks somewhere (a note in brackets, say) is no verse: it must begin with one.
  if (i < 0) i = lines.findIndex(l => /^[‘“"«']/.test(l) && words(l));
  if (i < 0) return '';
  let verse = lines[i];
  let j = i;
  const closes = /[’”»]/;
  while (!closes.test(verse) && j < i + 3 && lines[j + 1]) verse += ' ' + lines[++j];
  // The verse ends with its closing quotation mark, and the reference in brackets right after it, when there is one:
  // the commentary that may follow on the same line is not part of it.
  const end = /[’”»]+(?:\s*[۔.]?\s*\([^()]{2,40}\))?/.exec(verse);
  const sameLineRef = end && /\(/.test(end[0]);
  if (end) verse = verse.slice(0, end.index + end[0].length).trim();
  const cite = !sameLineRef && lines[j + 1] && /^\(.{2,40}\)$/.test(lines[j + 1]) ? lines[j + 1] : '';
  return `<blockquote class="book-verse" dir="${lang === 'URD' ? 'rtl' : 'ltr'}" lang="${lang === 'URD' ? 'ur' : 'it'}">${esc(verse)}${cite ? `<cite>${esc(cite)}</cite>` : ''}</blockquote>`;
}

function updateBookmark() {
  const btn = document.getElementById('br-bookmark');
  if (!btn) return;
  const here = view.bookmarkKey === view.items[view.index].key;
  showBookmarkBtn(btn, here);
  document.getElementById('br-ribbon').hidden = !here;
}

async function toggleBookmark() {
  const key = view.items[view.index].key;
  try {
    if (view.bookmarkKey === key) {
      await withStatus(sb.from('book_bookmarks').delete().eq('book_code', view.book.code).eq('user_id', view.userId), 'Saving...');
      view.bookmarkKey = null;
    } else {
      await withStatus(sb.from('book_bookmarks').upsert({ user_id: view.userId, book_code: view.book.code, item_key: key, updated_at: new Date().toISOString() }, { onConflict: 'user_id,book_code' }), 'Saving...');
      view.bookmarkKey = key;
    }
  } catch {
    alert('The bookmark could not be saved just now. Please try again later.');
    return;
  }
  updateBookmark();
}

function wireReader() {
  const go = d => showPage(view.index + d);
  wireSizeBtns('br', document.getElementById('book-reader'), document.getElementById('br-body'), loadReadingPrefs(22));
  document.getElementById('br-prev').addEventListener('click', () => go(-1));
  document.getElementById('br-next').addEventListener('click', () => go(1));
  document.getElementById('br-close').addEventListener('click', () => {
    if (history.state && history.state.bookReader) history.back(); else closeReader(true);
  });
  document.getElementById('br-bookmark').addEventListener('click', toggleBookmark);
  const toc = document.getElementById('br-toc');
  document.getElementById('br-toc-btn').addEventListener('click', () => {
    toc.hidden = !toc.hidden;
    if (toc.hidden) return;
    toc.innerHTML = `<div class="book-index">${view.book.whole ? wholeIndexHtml(view.items, view.index) : indexHtml(view.items, view.index)}</div>`;
    toc.querySelector('.current')?.scrollIntoView({ block: 'center' });
  });
  toc.addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (b) showPage(parseInt(b.dataset.go, 10));
  });
  // A swipe turns the page.
  const body = document.getElementById('br-body');
  let start = null;
  body.addEventListener('touchstart', e => { start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
  body.addEventListener('touchend', e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
    start = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) go(dx < 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('keydown', readerKeys);
}

function readerKeys(e) {
  if (!document.getElementById('book-reader') || document.querySelector('.overlay-backdrop, .reading-view')) return;
  if (e.target.closest && e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowRight') showPage(view.index + 1);
  else if (e.key === 'ArrowLeft') showPage(view.index - 1);
  else if (e.key === 'Escape') document.getElementById('br-close').click();
}

// Back to the book's page, its index showing where the reader was.
function closeReader(refresh) {
  const el = document.getElementById('book-reader');
  if (!el) return;
  el.querySelectorAll('audio').forEach(a => a.pause());
  el.remove();
  document.removeEventListener('keydown', readerKeys);
  if (refresh && view.main && document.body.contains(view.main)) {
    const at = view.items[view.index];
    renderBookPage(view.main, view.book, null, true).then(() => {
      view.main.querySelector(`[data-go="${view.items.findIndex(i => i.key === at?.key)}"]`)?.scrollIntoView({ block: 'center' });
    });
  }
}
window.addEventListener('popstate', () => { if (document.getElementById('book-reader')) closeReader(true); });

// For Home: the book this person was reading, from their latest bookmark.
export async function lastBookBookmark() {
  const { data } = await sb.from('book_bookmarks').select('book_code,item_key,updated_at').order('updated_at', { ascending: false }).limit(1);
  const row = data && data[0];
  const book = row && ((await collections()).find(b => b.code === row.book_code) || (/^book-\d+$/.test(row.book_code) ? await loadWholeBook(+row.book_code.slice(5)) : null));
  return book ? { book, key: row.item_key } : null;
}
