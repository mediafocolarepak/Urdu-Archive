// Hand-rolled test harness for the app's pure utility functions - no dependency, no npm.
// Run before every publish (see publish.ps1). Only tests functions with no Supabase calls;
// mocking supabase-js well enough to unit-test the CRUD glue isn't worth it for this app.

import { slugify, computeFileName, yearOf, titleOverlapScore, normalizeForCompare, readerChoices } from './core.js?v=p20261231073014';
import { extractDateFromFilename } from './bulkimport.js?v=p20261231073014';
import { rankByDateProximity } from './matchreview.js?v=p20261231073014';
import { inPageBytesToUnicode, oleStream } from './inpageconverter.js?v=p20261231073014';

let passed = 0, failed = 0;
const results = [];

function assert(condition, label) {
  if (condition) { passed++; results.push({ ok: true, label }); }
  else { failed++; results.push({ ok: false, label }); }
}
function assertEqual(actual, expected, label) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  assert(ok, `${label} — got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

// ---- slugify ----
assertEqual(slugify('The Family Life! (draft)'), 'the-family-life-draft', 'slugify strips punctuation');
assertEqual(slugify(''), 'untitled', 'slugify falls back to untitled on empty input');

// ---- yearOf ----
assertEqual(yearOf('1994-10-27', null), '1994', 'yearOf reads year from ref_date');
assertEqual(yearOf(null, 'Summer 2003 retreat'), '2003', 'yearOf falls back to a year found in ref_period');
assertEqual(yearOf(null, null), 'XXXX', 'yearOf falls back to XXXX with no date info at all');

// ---- computeFileName ----
assertEqual(
  computeFileName({ document_id: 1, title: 'Unity' }),
  '00001-unity.pdf',
  'computeFileName: 5-digit ID and title slug'
);
assertEqual(
  computeFileName({ document_id: 500, title: 'A Test Title' }),
  '00500-a-test-title.pdf',
  'computeFileName: pads ID to 5 digits, matching every existing file in Drive'
);

// ---- extractDateFromFilename ----
assertEqual(extractDateFromFilename('303.Linkup.27.10.94.pdf'), { ref_date: '1994-10-27', ref_period: null }, 'extractDateFromFilename: 2-digit year dd.mm.yy');
assertEqual(extractDateFromFilename('421-Linkup-9-10-86.pdf'), { ref_date: '1986-10-09', ref_period: null }, 'extractDateFromFilename: dashes, 2-digit year');
assertEqual(extractDateFromFilename('2003 Maria nel Movimento.pdf'), { ref_date: null, ref_period: '2003' }, 'extractDateFromFilename: bare year only');
assertEqual(extractDateFromFilename('2003-04p.10.pdf'), { ref_date: null, ref_period: '2003-04' }, 'extractDateFromFilename: year-month only');
assertEqual(extractDateFromFilename('no-date-here.pdf'), { ref_date: null, ref_period: null }, 'extractDateFromFilename: no date found at all');

// ---- titleOverlapScore / normalizeForCompare ----
assert(titleOverlapScore('Jesus Forsaken key of unity', 'jesus-forsaken-key-of-unity-1983') > 0.9, 'titleOverlapScore: near-identical titles score high');
assert(titleOverlapScore('Completely unrelated text', 'Something else entirely') < 0.3, 'titleOverlapScore: unrelated titles score low');
assertEqual(normalizeForCompare('Hello, World!.pdf'), 'hello world', 'normalizeForCompare strips punctuation and extension');

// ---- rankByDateProximity ----
{
  const refs = [{ id: 'a', data: '1990-01-01' }, { id: 'b', data: '1990-06-15' }, { id: 'c', data: null }, { id: 'd', data: '1990-06-10' }];
  const ranked = rankByDateProximity('1990-06-12', refs, 'data');
  assertEqual(ranked[0].id, 'd', 'rankByDateProximity: closest date ranked first');
  assertEqual(ranked[ranked.length - 1].id, 'c', 'rankByDateProximity: no-date candidate appended at the end, not dropped');
  assertEqual(rankByDateProximity(null, refs, 'data').length, 4, 'rankByDateProximity: with no target date, returns everything unranked');
}

// ---- readerChoices (read, listen or watch, one line per language) ----
{
  const aud = { document_id: 30, media_type: 'AUD', language: 'URD', path: 'gdrive:x.mp3', duration: '22:31' };
  const vid = { document_id: 31, media_type: 'VID', language: 'ITA', external_url: 'https://youtu.be/x' };
  const ita = { document_id: 10, language: 'ITA', media_type: 'DOC', file_name: 'a.pdf' };
  const urd = { document_id: 20, language: 'URD', media_type: null, file_name: 'b.pdf', is_preferred: true };
  const urdNoText = { document_id: 19, language: 'URD', media_type: 'DOC', file_name: 'c.pdf' };
  const proposed = { document_id: 40, language: 'ENG', media_type: 'DOC', file_name: 'd.pdf', workflow_status: 'proposed' };
  const ids = new Set(['10', '20']);
  // Opened from the audio card: the Urdu text and the recording on one line, Urdu first.
  const fromAudio = readerChoices(aud, [ita, urd, urdNoText, proposed, vid], ids, [aud, vid]);
  assertEqual(fromAudio.map(c => c.language), ['URD', 'ITA'], 'readerChoices: the language of the card first, proposals left out');
  assertEqual(fromAudio[0].text?.document_id, 20, 'readerChoices: on an audio card, the Urdu text is offered to read');
  assertEqual(fromAudio[0].audios.length, 1, 'readerChoices: the recording is on the Urdu line');
  assertEqual(fromAudio[1].videos.length, 1, 'readerChoices: the Italian video is on the Italian line');
  // Opened from a text with no text body: its own PDF, but the other Urdu record's text.
  const fromNoText = readerChoices(urdNoText, [ita, urd], ids, []);
  assertEqual([fromNoText[0].text?.document_id, fromNoText[0].pdf?.document_id], [20, 20], 'readerChoices: a text to read is found in another record of the language');
  assertEqual(readerChoices(ita, [urd], ids, [])[0].language, 'ITA', 'readerChoices: an Italian card starts with Italian');
  assertEqual(readerChoices({ document_id: 50, media_type: 'VID', language: 'URD' }, [], new Set(), []).length, 0, 'readerChoices: nothing to offer gives no lines');
}

// ---- InPage files (invented words only: this repository is public, no text of the archive in here) ----
{
  const LETTERS = { 'ا': 0x81, 'ب': 0x82, 'پ': 0x83, 'ت': 0x84, 'س': 0x92, 'م': 0x9F, '‘': 0xFE, '’': 0xFD, '×': 0xEB, ' ': 0x20 };
  const encode = line => [...line].flatMap(c => (LETTERS[c] ? [4, LETTERS[c]] : [c.charCodeAt(0)]));
  const u32 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  // The text as InPage keeps it: frames of paragraphs, each with its length; some layout before and after.
  const story = frames => Uint8Array.from([
    ...Array(40).fill(7), ...Array(16).fill(0),
    ...[[''], ...frames].flatMap(lines => [...lines.flatMap(l => { const b = [...encode(l), 13]; return [...u32(b.length), ...b]; }), 0, 0, 0, 0, 0]),
    255, 255, 255, 255, ...Array(60).fill(1),
  ]);
  // A small compound file around it. The sectors of the text go in the file from the last to the first, with a sector
  // of an older version between one and the next; a short text goes in the small sectors, also turned round.
  function inpFile(frames, oldLine) {
    const S = 512, text = story(frames), short = text.length < 4096;
    const chunk = (b, i, n) => { const c = new Uint8Array(n); c.set(b.subarray(i * n, (i + 1) * n)); return c; };
    const old = new Uint8Array(S); old.set(story([[oldLine]]).subarray(0, S));
    const sectors = [new Uint8Array(S).fill(255), new Uint8Array(S)]; // 0 = the table (FAT), 1 = the folder
    const fat = Array(128).fill(0xFFFFFFFF); fat[0] = 0xFFFFFFFD; fat[1] = 0xFFFFFFFE;
    let start = 0, rootStart = 0xFFFFFFFE, rootSize = 0, miniTable = 0xFFFFFFFE;
    if (short) {
      const n = Math.ceil(text.length / 64), mini = new Uint8Array(n * 64), table = new Uint8Array(S).fill(255);
      for (let i = 0; i < n; i++) {
        mini.set(chunk(text, i, 64), (n - 1 - i) * 64);
        table.set(u32(i === n - 1 ? 0xFFFFFFFE : n - 2 - i), 4 * (n - 1 - i));
      }
      start = n - 1; rootStart = 3; rootSize = mini.length; miniTable = 2;
      sectors.push(table); fat[2] = 0xFFFFFFFE;
      const big = Math.ceil(mini.length / S);
      for (let i = 0; i < big; i++) { sectors.push(chunk(mini, i, S)); fat[3 + i] = i === big - 1 ? 0xFFFFFFFE : 4 + i; }
    } else {
      const n = Math.ceil(text.length / S), place = i => 2 + 2 * (n - 1 - i);
      for (let k = 0; k < n; k++) sectors.push(chunk(text, n - 1 - k, S), old);
      for (let i = 0; i < n; i++) fat[place(i)] = i === n - 1 ? 0xFFFFFFFE : place(i + 1);
      start = place(0);
    }
    fat.forEach((v, i) => sectors[0].set(u32(v), 4 * i));
    const entry = (at, name, type, first, size) => {
      [...name].forEach((c, i) => { sectors[1][at + 2 * i] = c.charCodeAt(0); });
      sectors[1][at + 64] = 2 * name.length + 2; sectors[1][at + 66] = type;
      sectors[1].set(u32(first), at + 116); sectors[1].set(u32(size), at + 120);
    };
    entry(0, 'Root Entry', 5, rootStart, rootSize);
    entry(128, 'InPage100', 2, start, text.length);
    const head = new Uint8Array(S);
    head.set([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]);
    head[30] = 9; head[32] = 6;
    head.set(u32(1), 44); head.set(u32(1), 48); head.set(u32(4096), 56); head.set(u32(miniTable), 60); head.set(u32(0xFFFFFFFE), 68);
    head.fill(255, 76); head.set(u32(0), 76);
    const file = new Uint8Array(S * (1 + sectors.length));
    [head, ...sectors].forEach((x, i) => file.set(x, i * S));
    return file;
  }
  const read = (...a) => inPageBytesToUnicode(inpFile(...a)).split('\r\n');

  const lines = Array.from({ length: 400 }, (_, i) => `باب ${i + 1} سات`);
  const long = inpFile([lines], 'پپپ');
  assertEqual(inPageBytesToUnicode(long).split('\r\n'), lines, 'InPage: a text in scattered sectors is read whole, in order, without the old version');
  assertEqual(read([['باب', 'سات']], ''), ['باب', 'سات'], 'InPage: a short text, kept in the small sectors');
  assertEqual(read([['باب'], ['(' + String.fromCharCode(2) + ')'], ['سات', 'تاب'], ['باب']], ''), ['باب', '', 'سات', 'تاب'],
    'InPage: every frame is read, a repeated one once, a page number is not text');
  assertEqual(read([['‘‘تاب’’', '××× ×××', 'سات']], ''), ['‘‘تاب’’', 'سات'], 'InPage: a short line in quotes stays, a line of ornaments goes');
  assertEqual(read([['CH-28-12-95 باب']], ''), ['CH-28-12-95 باب'], 'InPage: a date with hyphens stays');
  assertEqual(oleStream(long.subarray(0, 3000), 'InPage100'), null, 'InPage: a file cut short is not taken for whole');
  assertEqual(inPageBytesToUnicode(story([['باب', 'سات']])).includes('باب\r\nسات'), true, 'InPage: a file that is not a compound file is still read by its markers');
  let refused = false;
  try { inPageBytesToUnicode(new Uint8Array(3000)); } catch { refused = true; }
  assert(refused, 'InPage: a file with no text of InPage is refused');
}

// ---- render results ----
const root = document.getElementById('results');
root.innerHTML = `
  <h1>${failed === 0 ? '✅' : '❌'} ${passed} passed, ${failed} failed</h1>
  <table border="1" cellpadding="6" style="border-collapse:collapse;font-family:monospace;font-size:13px;">
    ${results.map(r => `<tr style="background:${r.ok ? '#e6ffed' : '#ffecec'}"><td>${r.ok ? 'PASS' : 'FAIL'}</td><td>${r.label}</td></tr>`).join('')}
  </table>
`;
window.__testResults = { passed, failed };
