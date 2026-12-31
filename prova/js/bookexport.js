// A whole book out of the app, as a Word file or as a PDF (Owner's request, 2026-11-29). books.js gathers the book - its
// titles and its parts, each with a heading, small lines under it and the paragraphs of its text - and this file writes it.
//   Word: a real .docx made here in the browser (a zip of a few XML files), with styles a person can change in Word in one
//   place: "DUA Urdu text" (right to left, Jameel Noori Nastaleeq), "DUA Latin text", "DUA heading", and page numbers at the bottom.
//   PDF: the browser's own printing, which is the only way the Nastaliq letters come out joined as they should. The book
//   opens in a new tab ready to print, and the person chooses "Save as PDF".
// Nothing is sent anywhere: the file is made on the device.

import { esc } from './core.js?v=p20261231094036';

// The book: { title, title_ur, title_it, author, about, cover (HTML), parts: [{ heading, notes: [text], rtl, paras: [text] }] }.
const URDU = /[؀-ۿ]/;
const fileName = (title, ext) => (String(title || 'Book').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Book') + ext;

// ---------- Word ----------

const xml = s => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// A paragraph in a style. rtl: Urdu, right to left. The order of the parts inside w:pPr and w:rPr is the one Word expects.
const para = (style, text, { rtl = URDU.test(text), pageBreak = false } = {}) =>
  `<w:p><w:pPr><w:pStyle w:val="${style}"/>${pageBreak ? '<w:pageBreakBefore/>' : ''}${rtl ? '<w:bidi/>' : ''}</w:pPr>` +
  `<w:r>${rtl ? '<w:rPr><w:rtl/></w:rPr>' : ''}<w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;

// Jameel Noori Nastaleeq: the Nastaliq of most computers in Pakistan (the Owner's too). Where it is missing, Word shows
// another Urdu letter; the style DUA Urdu text changes it for the whole book.
const URDU_FONT = 'Jameel Noori Nastaleeq';
const style = (id, name, { based = 'Normal', next, ppr = '', rpr = '', outline } = {}) =>
  `<w:style w:type="paragraph" w:customStyle="1" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="${based}"/>${next ? `<w:next w:val="${next}"/>` : ''}<w:qFormat/>` +
  `<w:pPr>${ppr}${outline != null ? `<w:outlineLvl w:val="${outline}"/>` : ''}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
const fonts = `<w:rFonts w:ascii="Georgia" w:hAnsi="Georgia" w:cs="${URDU_FONT}"/>`;
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr>${fonts}<w:sz w:val="24"/><w:szCs w:val="32"/><w:lang w:val="en-GB" w:bidi="ur-PK"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
${style('BookTitle', 'DUA title', { ppr: '<w:spacing w:before="2400" w:after="240"/><w:jc w:val="center"/>', rpr: '<w:b/><w:color w:val="1B416B"/><w:sz w:val="60"/><w:szCs w:val="60"/>' })}
${style('BookTitleOther', 'DUA title, other language', { ppr: '<w:spacing w:after="160" w:line="360" w:lineRule="auto"/><w:jc w:val="center"/>', rpr: '<w:i/><w:color w:val="444444"/><w:sz w:val="32"/><w:szCs w:val="48"/>' })}
${style('BookAuthor', 'DUA author', { ppr: '<w:spacing w:before="480" w:after="120"/><w:jc w:val="center"/>', rpr: '<w:caps/><w:spacing w:val="20"/><w:sz w:val="24"/>' })}
${style('BookAbout', 'DUA about', { ppr: '<w:spacing w:before="240"/><w:jc w:val="center"/>', rpr: '<w:i/><w:color w:val="555555"/>' })}
${style('ContentsTitle', 'DUA contents', { ppr: '<w:pageBreakBefore/><w:spacing w:after="240"/>', rpr: '<w:b/><w:color w:val="1B416B"/><w:sz w:val="36"/><w:szCs w:val="36"/>' })}
${style('ContentsLine', 'DUA contents line', { ppr: '<w:spacing w:after="40" w:line="276" w:lineRule="auto"/>', rpr: '<w:sz w:val="22"/><w:szCs w:val="30"/>' })}
${style('PartHeading', 'DUA heading', { next: 'LatinText', outline: 0, ppr: '<w:keepNext/><w:spacing w:before="240" w:after="120" w:line="360" w:lineRule="auto"/><w:jc w:val="center"/>', rpr: '<w:b/><w:color w:val="1B416B"/><w:sz w:val="34"/><w:szCs w:val="44"/>' })}
${style('PartNote', 'DUA note', { ppr: '<w:keepNext/><w:spacing w:after="80" w:line="300" w:lineRule="auto"/><w:jc w:val="center"/>', rpr: '<w:color w:val="666666"/><w:sz w:val="20"/><w:szCs w:val="28"/>' })}
${style('LatinText', 'DUA Latin text', { ppr: '<w:spacing w:after="140" w:line="320" w:lineRule="auto"/><w:jc w:val="both"/>' })}
${style('UrduText', 'DUA Urdu text', { ppr: '<w:bidi/><w:spacing w:after="160" w:line="420" w:lineRule="auto"/><w:jc w:val="both"/>', rpr: '<w:sz w:val="28"/><w:szCs w:val="36"/><w:rtl/>' })}
${style('PageNumber', 'DUA page number', { ppr: '<w:jc w:val="center"/>', rpr: '<w:color w:val="666666"/><w:sz w:val="18"/>' })}
</w:styles>`;

export function bookDocx(book) {
  const body = [];
  body.push(para('BookTitle', book.title, { rtl: false }));
  if (book.title_ur) body.push(para('BookTitleOther', book.title_ur));
  if (book.title_it) body.push(para('BookTitleOther', book.title_it, { rtl: false }));
  if (book.author) body.push(para('BookAuthor', book.author));
  if (book.about) body.push(para('BookAbout', book.about));
  const named = book.parts.filter(p => p.heading);
  if (named.length > 1) {
    body.push(para('ContentsTitle', 'Contents', { rtl: false }));
    named.forEach(p => body.push(para('ContentsLine', p.heading)));
  }
  book.parts.forEach(p => {
    const textStyle = p.rtl ? 'UrduText' : 'LatinText';
    let first = true;
    const take = (st, text, rtl) => { body.push(para(st, text, { rtl, pageBreak: first })); first = false; };
    if (p.heading) take('PartHeading', p.heading, URDU.test(p.heading));
    p.notes.forEach(n => take('PartNote', n, URDU.test(n)));
    p.paras.forEach(t => take(textStyle, t, p.rtl));
  });
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const files = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    'docProps/core.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${xml(book.title)}</dc:title><dc:creator>DUA</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`,
    'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`,
    'word/styles.xml': STYLES,
    'word/footer1.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr ${W}><w:p><w:pPr><w:pStyle w:val="PageNumber"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`,
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document ${W}><w:body>${body.join('')}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1304" w:bottom="1418" w:left="1304" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  };
  const enc = new TextEncoder();
  return zip(Object.entries(files).map(([name, text]) => ({ name, data: enc.encode(text) })), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

export function downloadDocx(book) {
  const blob = bookDocx(book);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName(book.title, '.docx');
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 10000);
  return blob.size;
}

// A zip with the files stored as they are (Word reads it; a book of text needs no squeezing).
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(files, type) {
  const enc = new TextEncoder(), parts = [], central = [];
  const d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = f.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const size = central.reduce((n, p) => n + p.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type });
}

// ---------- PDF: the book in a new tab, ready to print ----------

// Opened at once, inside the click (a browser lets a page open a tab only then); filled when the book is ready.
export function openPrintTab() {
  const w = window.open('', '_blank');
  if (w) w.document.write('<!doctype html><title>DUA</title><p style="font:18px Georgia,serif;padding:24px;">Preparing the book…</p>');
  return w;
}

// An Urdu line is marked as Urdu, right to left: the browser draws Nastaliq only for text it knows is Urdu.
const urAttr = t => (URDU.test(t) ? ' class="bp-ur" dir="rtl" lang="ur"' : ' dir="auto"');

export async function fillPrintTab(w, book) {
  const base = document.baseURI;
  const named = book.parts.filter(p => p.heading);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(book.title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${esc(new URL('css/style.css', base).href)}">
<style>
  @font-face { font-family: 'Noto Nastaliq Urdu'; src: url('${new URL('../fonts/NotoNastaliqUrdu-Regular.woff2', base).href}') format('woff2'); font-display: block; }
  @page { size: A4; margin: 20mm 18mm 22mm; @bottom-center { content: counter(page); font: 10pt Georgia, serif; color: #666; } }
  html, body { background: #fff !important; color: #1a1a1a !important; }
  body { margin: 0; padding: 0 16px; font: 12pt/1.6 Georgia, 'Times New Roman', serif; display: block !important; }
  .bp-bar { position: sticky; top: 0; z-index: 2; display: flex; gap: 12px; align-items: center; justify-content: center; flex-wrap: wrap; background: #f4efe3; margin: 0 -16px; padding: 10px 16px; font-size: 15px; }
  .bp-bar .bp-print { font: inherit; font-weight: 700; padding: 10px 18px; border-radius: 8px; border: 0; background: #1b416b; color: #fff; cursor: pointer; display: inline-block !important; }
  .bp-page { max-width: 170mm; margin: 0 auto; }
  .bp-title { min-height: 230mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; break-after: page; }
  .bp-title .book-cover { width: 200px; margin: 0 auto 30px; cursor: default; -webkit-print-color-adjust: exact; print-color-adjust: exact; box-shadow: 0 6px 18px rgba(0,0,0,.25); }
  .bp-title h1 { font-size: 30pt; line-height: 1.2; margin: 0 0 6px; color: #1b416b; }
  .bp-ur { font-family: 'Noto Nastaliq Urdu', serif; line-height: 2.2; }
  .bp-title .bp-ur { font-size: 20pt; }
  .bp-title .bp-it { font-style: italic; font-size: 16pt; color: #444; }
  .bp-author { margin-top: 26px; letter-spacing: .14em; text-transform: uppercase; font-size: 11pt; }
  .bp-about { margin-top: 14px; font-style: italic; color: #555; max-width: 120mm; }
  .bp-contents { break-after: page; }
  .bp-contents h2, .bp-part h2 { color: #1b416b; }
  .bp-contents ol { list-style: none; padding: 0; margin: 0; }
  .bp-contents li { margin: 2px 0; }
  .bp-contents li.bp-ur { font-size: 14pt; line-height: 2.1; }
  .bp-part { break-before: page; }
  .bp-part h2 { font-size: 18pt; line-height: 1.4; text-align: center; margin: 0 0 6px; }
  .bp-part h2.bp-ur { font-weight: 400; font-size: 19pt; line-height: 2.2; }
  .bp-note { text-align: center; color: #555; font-size: 10.5pt; margin: 0 0 4px; }
  .bp-note.bp-ur { font-size: 12pt; line-height: 2.1; }
  .bp-text { margin-top: 16px; }
  .bp-text p { margin: 0 0 .65em; text-align: justify; orphans: 2; widows: 2; }
  .bp-text[lang="ur"] p { font-family: 'Noto Nastaliq Urdu', serif; font-size: 14pt; line-height: 2.35; text-align: justify; }
  @media print { .bp-bar { display: none !important; } body { padding: 0; } .bp-page { max-width: none; } }
</style></head><body>
<div class="bp-bar"><span>To keep it as a PDF: Print, then choose <b>Save as PDF</b>.</span><button type="button" class="bp-print" onclick="print()">Print or save as PDF</button></div>
<main class="bp-page">
  <section class="bp-title">${book.cover || ''}<h1>${esc(book.title)}</h1>
    ${book.title_ur ? `<div class="bp-ur" dir="rtl" lang="ur">${esc(book.title_ur)}</div>` : ''}
    ${book.title_it ? `<div class="bp-it" lang="it">${esc(book.title_it)}</div>` : ''}
    ${book.author ? `<div class="bp-author">${esc(book.author)}</div>` : ''}
    ${book.about ? `<div class="bp-about">${esc(book.about)}</div>` : ''}</section>
  ${named.length > 1 ? `<section class="bp-contents"><h2>Contents</h2><ol>${named.map(p => `<li${urAttr(p.heading)}>${esc(p.heading)}</li>`).join('')}</ol></section>` : ''}
  ${book.parts.map(p => `<section class="bp-part">
    ${p.heading ? `<h2${urAttr(p.heading)}>${esc(p.heading)}</h2>` : ''}
    ${p.notes.map(n => `<div class="bp-note${URDU.test(n) ? ' bp-ur" dir="rtl" lang="ur' : '" dir="auto'}">${esc(n)}</div>`).join('')}
    <div class="bp-text" dir="${p.rtl ? 'rtl' : 'ltr'}" lang="${p.rtl ? 'ur' : 'it'}">${p.paras.map(t => `<p>${esc(t)}</p>`).join('')}</div></section>`).join('')}
</main></body></html>`;
  w.document.open();
  w.document.write(html);
  w.document.close();
  // The letters first, then the printing window.
  try { await new Promise(r => (w.document.readyState === 'complete' ? r() : w.addEventListener('load', r, { once: true }))); await w.document.fonts.ready; } catch { /* print anyway */ }
  w.focus();
  w.print();
}
