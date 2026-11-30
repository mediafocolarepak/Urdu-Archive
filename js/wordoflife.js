// "Word of Life on Home" (Owner's request, 2026-11-30, migration 194): Coordinators and Admins choose, month by month, the
// Urdu Word of Life that Home and the landing page show (public_word_of_life()). A month nobody chose is automatic, as
// before: the Urdu Word of Life of the latest month that has a typed text. Months are counted in Pakistan time.

import { sb, State, esc, popupShell, confirmPopup, alertPopup, helpLinkHtml, titleTrioHtml, canReviewApplications, errorText } from './core.js?v=20261130151418';
import { openReadingView } from './docdetail.js?v=20261130151418';

const MONTHS_AHEAD = 6;
const HIDDEN_STATES = ['proposed', 'revision', 'pending_publish', 'removed'];
const DOC_FIELDS = 'document_id,category,language,ref_period,ur_title,en_title,title,original_title,it_title,access_level,deleted_at,workflow_status,is_preferred';
const MISSING = ['PGRST205', '42P01', 'PGRST200', 'PGRST204', '42703'];

// "2026-11" in Pakistan, whatever the clock of this device says about its own place.
function pakistanMonth(add = 0) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  let y = +p.find(x => x.type === 'year').value, m = +p.find(x => x.type === 'month').value + add;
  while (m > 12) { m -= 12; y++; }
  while (m < 1) { m += 12; y--; }
  return `${y}-${String(m).padStart(2, '0')}`;
}
const monthName = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' }); };

// Why a document cannot be shown on Home, or '' when it can (the same rules as public_word_of_life()).
function cannotShow(d, hasText) {
  if (!d) return 'it is no longer in the archive';
  if (d.deleted_at) return 'it was deleted';
  if (d.language !== 'URD') return 'it is not in Urdu';
  if (d.access_level === 'reserved') return 'it is reserved';
  if (d.workflow_status && HIDDEN_STATES.includes(d.workflow_status)) return 'it is not published';
  if (!hasText) return 'it has no typed text';
  return '';
}

async function withText(ids) {
  if (!ids.length) return new Set();
  const { data, error } = await sb.from('document_texts').select('document_id').in('document_id', [...new Set(ids)]);
  if (error) throw error;
  return new Set((data || []).map(r => r.document_id));
}

// What the app shows by itself in a month: the Urdu Word of Life of the latest month up to it that has a text.
function automaticFor(month, wol, texts) {
  return wol.filter(d => d.ref_period.slice(0, 7) <= month && !cannotShow(d, texts.has(d.document_id)))
    .sort((a, b) => b.ref_period.slice(0, 7).localeCompare(a.ref_period.slice(0, 7)) || (b.is_preferred === true) - (a.is_preferred === true) || a.document_id - b.document_id)[0] || null;
}

async function load() {
  const months = Array.from({ length: MONTHS_AHEAD }, (_, i) => pakistanMonth(i));
  const [now, chosen, wol] = await Promise.all([
    sb.rpc('public_word_of_life').then(r => (r.data && r.data[0]) || null, () => null),
    sb.from('word_of_life_months').select(`month,document_id,chosen_at,documents(${DOC_FIELDS})`).in('month', months),
    // The Word of Life of the last three years is enough to know what the app shows by itself in the next months.
    sb.from('documents').select(DOC_FIELDS).eq('category', 'Wol').eq('language', 'URD').is('deleted_at', null)
      .gte('ref_period', pakistanMonth(-36)).lte('ref_period', months[months.length - 1] + '-99').order('ref_period', { ascending: false }),
  ]);
  if (wol.error) throw wol.error;
  const ready = !chosen.error;
  if (chosen.error && !MISSING.includes(chosen.error.code)) throw chosen.error;
  const choices = Object.fromEntries((chosen.data || []).map(c => [c.month, c]));
  const wolRows = (wol.data || []).filter(d => /^\d{4}-\d{2}/.test(d.ref_period || ''));
  const texts = await withText([...wolRows.map(d => d.document_id), ...Object.values(choices).map(c => c.document_id)]);
  return { months, now, ready, choices, wol: wolRows, texts };
}

export async function renderWordOfLifeView(main) {
  if (!canReviewApplications()) { main.innerHTML = '<div class="empty-msg">This page is for Coordinators and Admins.</div>'; return; }
  main.innerHTML = '<div class="empty-msg">Loading...</div>';
  const s = await load();
  if (main.dataset.section !== 'wordoflife') return;
  const thisMonth = s.months[0];
  const nowChosen = s.now && s.choices[thisMonth] && s.choices[thisMonth].document_id === s.now.document_id;
  main.innerHTML = `
    <div class="panel">
      <h2>Word of Life on Home ${helpLinkHtml('word-of-life')}</h2>
      <p class="hint">Everyone sees this Word of Life at the top of Home, and visitors see it before they sign in. Choose it month by month, or let the app choose: then it shows the latest month that has an Urdu text. A new month starts at midnight, Pakistan time.</p>
      ${s.ready ? '' : '<p class="panel wol-warn">Choosing is not ready yet: the database needs migration 194. Until then the app chooses by itself.</p>'}
    </div>
    <div class="panel wol-now">
      <h3 style="margin-top:0;">Shown now</h3>
      ${s.now ? `
        <div class="wol-badges"><span class="st ${nowChosen ? 'st-violet' : 'st-grey'}">${nowChosen ? 'Chosen' : 'Automatic'}</span> <span class="hint">${esc(monthName(s.now.month))}</span></div>
        ${titleTrioHtml(s.now)}
        <div class="btn-row"><button class="btn" id="wol-read">Read it</button><button class="btn secondary" id="wol-card">Open its card</button></div>`
      : '<p class="hint">Nothing is shown: there is no Urdu Word of Life with a typed text yet.</p>'}
    </div>
    <div class="panel">
      <h3 style="margin-top:0;">Month by month</h3>
      <div class="wol-months">${s.months.map(m => monthRowHtml(m, s, m === thisMonth)).join('')}</div>
    </div>`;
  main.querySelector('#wol-read')?.addEventListener('click', () =>
    openReadingView({ en_title: s.now.en_title || '', ur_title: s.now.ur_title || s.now.original_title || '', language: s.now.language }, { body: s.now.body }));
  main.querySelector('#wol-card')?.addEventListener('click', () => {
    State.selectedDocId = s.now.document_id;
    State.dashOpenDetail = true;
    window.__renderTab('dashboard', 'work');
  });
  main.querySelectorAll('[data-choose]').forEach(b => b.addEventListener('click', () => openChooser(main, b.dataset.choose, s)));
  main.querySelectorAll('[data-auto]').forEach(b => b.addEventListener('click', async () => {
    const month = b.dataset.auto;
    if (!await confirmPopup(`${monthName(month)}: let the app choose the Word of Life again?`, { confirmLabel: 'Back to automatic', cancelLabel: 'Keep it' })) return;
    const { error } = await sb.from('word_of_life_months').delete().eq('month', month);
    if (error) { alertPopup(errorText(error)); return; }
    renderWordOfLifeView(main);
  }));
}

function monthRowHtml(month, s, isThis) {
  const c = s.choices[month];
  const auto = automaticFor(month, s.wol, s.texts);
  const autoLine = auto
    ? (auto.ref_period.slice(0, 7) === month ? '' : `<p class="hint">No Urdu text for this month yet: the app keeps showing the one of ${esc(monthName(auto.ref_period.slice(0, 7)))}.</p>`) + titleTrioHtml(auto, { small: true })
    : '<p class="hint">No Urdu Word of Life with a typed text yet.</p>';
  let body, buttons;
  if (c) {
    const why = cannotShow(c.documents, s.texts.has(c.document_id));
    body = `<span class="st st-violet">Chosen</span>${titleTrioHtml(c.documents || { document_id: c.document_id }, { small: true })}
      ${why ? `<p class="wol-warn">This one cannot be shown: ${esc(why)}. The app shows the automatic one instead.</p>` : ''}`;
    buttons = `<button class="btn secondary" data-choose="${month}">Change</button><button class="btn secondary" data-auto="${month}">Back to automatic</button>`;
  } else {
    body = `<span class="st st-grey">Automatic</span>${autoLine}`;
    buttons = `<button class="btn" data-choose="${month}" ${s.ready ? '' : 'disabled'}>Choose</button>`;
  }
  return `<div class="wol-month${isThis ? ' wol-month-this' : ''}">
    <div class="wol-month-name"><b>${esc(monthName(month))}</b>${isThis ? '<span class="hint">this month</span>' : ''}</div>
    <div class="wol-month-body">${body}</div>
    <div class="btn-row wol-month-btns">${buttons}</div>
  </div>`;
}

// The window to choose: the Words of Life near the month first, or a search by number or by words of a title.
function openChooser(main, month, s) {
  const { panel, close } = popupShell('wol-choose', { width: 640, label: 'Choose the Word of Life' });
  panel.innerHTML = `
    <h3 style="margin-top:0;">The Word of Life of ${esc(monthName(month))}</h3>
    <p class="hint">Only an Urdu document with a typed text can be shown. Write its number, or words of its title.</p>
    <div class="btn-row"><input type="search" id="wol-q" dir="auto" placeholder="Number or words of the title" style="flex:1;min-width:200px;"><button class="btn" id="wol-find">Search</button></div>
    <div id="wol-list" class="wol-list"><div class="empty-msg">Loading...</div></div>
    <div class="btn-row"><button class="btn secondary" id="wol-cancel">Cancel</button></div>`;
  panel.querySelector('#wol-cancel').addEventListener('click', close);
  const list = panel.querySelector('#wol-list');
  const show = async q => {
    list.innerHTML = '<div class="empty-msg">Searching...</div>';
    let rows;
    try { rows = await candidates(q, month); } catch (e) { list.innerHTML = `<div class="empty-msg">${esc(errorText(e))}</div>`; return; }
    const texts = await withText(rows.map(d => d.document_id)).catch(() => new Set());
    if (!rows.length) { list.innerHTML = '<div class="empty-msg">Nothing found. Try the number, or other words.</div>'; return; }
    list.innerHTML = rows.map(d => {
      const why = cannotShow(d, texts.has(d.document_id));
      const when = /^\d{4}-\d{2}$/.test(d.ref_period || '') ? monthName(d.ref_period) : d.ref_period || '';
      const about = [when, d.category && d.category !== 'Wol' ? d.category : '', why ? `cannot be shown: ${why}` : ''].filter(Boolean).join(' · ');
      return `<div class="wol-pick${why ? ' wol-pick-no' : ''}">
        <div>${titleTrioHtml(d, { small: true })}<span class="hint">${esc(about)}</span></div>
        ${why ? '' : `<button class="btn" data-pick="${d.document_id}">Show this one</button>`}
      </div>`;
    }).join('');
    list.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      const { error } = await sb.from('word_of_life_months').upsert({ month, document_id: Number(b.dataset.pick) }, { onConflict: 'month' });
      if (error) {
        b.disabled = false;
        alertPopup(MISSING.includes(error.code) ? 'This is not ready yet: the database needs migration 194.' : errorText(error));
        return;
      }
      close();
      renderWordOfLifeView(main);
    }));
  };
  const input = panel.querySelector('#wol-q');
  panel.querySelector('#wol-find').addEventListener('click', () => show(input.value.trim()));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); show(input.value.trim()); } });
  input.focus();
  show('');
}

// No words: the Urdu Words of Life of that month, then the latest ones before it. A number: that document. Words: Urdu
// documents of any kind whose titles hold them, the Words of Life first.
async function candidates(q, month) {
  const base = () => sb.from('documents').select(DOC_FIELDS).eq('language', 'URD').is('deleted_at', null);
  const num = /^#?\s*(\d{1,6})$/.exec(q);
  if (num) {
    const { data, error } = await base().eq('document_id', Number(num[1]));
    if (error) throw error;
    return data || [];
  }
  if (q) {
    const w = q.replace(/[,()*%\\]/g, ' ').trim();
    if (!w) return [];
    const like = `%${w}%`;
    const { data, error } = await base().or(['ur_title', 'en_title', 'title', 'original_title', 'it_title'].map(f => `${f}.ilike.${like}`).join(','))
      .order('ref_period', { ascending: false, nullsFirst: false }).limit(40);
    if (error) throw error;
    return (data || []).sort((a, b) => (b.category === 'Wol') - (a.category === 'Wol'));
  }
  const { data, error } = await base().eq('category', 'Wol').lte('ref_period', month + '-99').order('ref_period', { ascending: false }).limit(24);
  if (error) throw error;
  const rows = data || [];
  return [...rows.filter(d => (d.ref_period || '').startsWith(month)), ...rows.filter(d => !(d.ref_period || '').startsWith(month))];
}
