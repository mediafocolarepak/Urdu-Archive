// The pages to read (restyling, phase 4, 2026-12-30): the large text of a document, the books and the formation paths share
// one page and one bar of commands at the bottom, under the thumb. The size of the letters is one for all three; it is kept on
// the device (localStorage, in try/catch: reading works without it).
import { ico } from './icons.js?v=p20261231073014';

const READING_SIZES = [18, 22, 26, 32, 40, 48];
export const READING_MODES = ['normal', 'dark', 'light'];

// usual: the size of a page on which nobody has chosen one yet.
export function loadReadingPrefs(usual = 26) {
  try {
    const p = JSON.parse(localStorage.getItem('readingPrefs') || '{}');
    return { size: READING_SIZES.includes(p.size) ? p.size : usual, mode: READING_MODES.includes(p.mode) ? p.mode : 'normal' };
  } catch { return { size: usual, mode: 'normal' }; }
}
export function saveReadingPrefs(prefs) { try { localStorage.setItem('readingPrefs', JSON.stringify({ size: prefs.size, mode: prefs.mode })); } catch { /* private mode: not remembered */ } }

// A command of the bar: its drawing and, under it, its name.
export const readBtn = (id, drawing, label, extra = '') => `<button type="button" class="read-btn" id="${id}" ${extra}><span class="read-ic" aria-hidden="true">${drawing}</span><span class="read-label">${label}</span></button>`;
export const sizeBtns = prefix => readBtn(`${prefix}-smaller`, 'A&minus;', 'Smaller', 'aria-label="Smaller text"') + readBtn(`${prefix}-bigger`, 'A+', 'Larger', 'aria-label="Larger text"');

// Smaller and Larger: page is the element that carries the size (--read-size), scroller the one that scrolls. The line being read
// stays where it is: without this, a long text would jump away at every touch.
export function wireSizeBtns(prefix, page, scroller, prefs) {
  const smaller = document.getElementById(`${prefix}-smaller`), bigger = document.getElementById(`${prefix}-bigger`);
  const show = () => {
    page.style.setProperty('--read-size', prefs.size + 'px');
    smaller.disabled = prefs.size === READING_SIZES[0];
    bigger.disabled = prefs.size === READING_SIZES[READING_SIZES.length - 1];
  };
  const step = d => {
    const at = scroller.scrollHeight ? scroller.scrollTop / scroller.scrollHeight : 0;
    prefs.size = READING_SIZES[Math.min(READING_SIZES.length - 1, Math.max(0, READING_SIZES.indexOf(prefs.size) + d))];
    show();
    scroller.scrollTop = at * scroller.scrollHeight;
    saveReadingPrefs(prefs);
    document.dispatchEvent(new CustomEvent('readingsize', { detail: prefs }));
  };
  // The large text can be opened over a path: a size chosen there is the size of the page under it too.
  const follow = e => {
    if (!page.isConnected) { document.removeEventListener('readingsize', follow); return; }
    if (e.detail !== prefs) { prefs.size = e.detail.size; show(); }
  };
  document.addEventListener('readingsize', follow);
  smaller.addEventListener('click', () => step(-1));
  bigger.addEventListener('click', () => step(1));
  show();
}

// The bookmark of a book or of a path: an outline when off, filled gold when on (Owner's request, 2026-11-23).
export function showBookmarkBtn(btn, here) {
  btn.querySelector('.read-label').textContent = here ? 'Bookmarked' : 'Bookmark';
  btn.setAttribute('aria-pressed', String(here));
  btn.classList.toggle('fp-bookmark-on', here);
  btn.title = here ? 'Remove the bookmark' : 'Keep my place here';
}
// The bar of the books and of the paths: turn the page, the size of the letters, the bookmark.
export const pagesBar = prefix => `
  <div class="read-bar">
    ${readBtn(`${prefix}-prev`, '&lsaquo;', 'Previous')}
    ${sizeBtns(prefix)}
    ${readBtn(`${prefix}-bookmark`, ico('bookmark'), 'Bookmark')}
    ${readBtn(`${prefix}-next`, '&rsaquo;', 'Next')}
  </div>`;
// How far one has come, as a thin gold line under the title.
export const progressHtml = prefix => `<div class="read-progress" aria-hidden="true"><i id="${prefix}-progress"></i></div>`;
export const showProgress = (prefix, index, total) => { document.getElementById(`${prefix}-progress`).style.width = `${((index + 1) / total) * 100}%`; };
