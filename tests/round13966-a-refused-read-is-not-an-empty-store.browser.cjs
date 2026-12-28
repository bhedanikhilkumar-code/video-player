// Round 13966 (w9-notes): a refused read is not an empty store.
//
// w3 measured the same shape in the shelf: when the browser blocks localStorage.getItem, the reader answers {} and the
// card says "No suggestions yet" - the person is told they saved nothing, when in fact the app could not look. The
// notes, moments and lyrics cards had the same hole, measured on 2026-12-24 at 390x844 with one key refusing:
//   vp-marks.v1 refused  -> #markList still said "No moments saved for this video yet."
//   vp-notes.v1 refused  -> #noteStatus "", #noteCount "0 / 600", the box empty
//   vp-lyrics.v1 refused -> #lyricsStatus "", #lyricsCount "0 / 4000", the box empty
// Three states for each surface, because the promise is that the three answers differ:
//   data     the saved note / moment / lyric line is painted
//   empty    the empty-state sentence, and no refusal sentence
//   refused  the refusal sentence - the one the export path already owns - and NOT the empty-state sentence
// A phase that paints nothing is a named failure here: this file's whole subject is an answer given about nothing.
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const fake = require('./fake-player-iframe.cjs');
const VID = 'M7lc1UVf-VE';
const KEYS = ['vp-marks.v1', 'vp-notes.v1', 'vp-lyrics.v1'];
const REFUSAL = "Could not read this video's saved items - the browser is blocking this device's storage.";
const EMPTY_MOMENTS = 'No moments saved for this video yet.';
const NOTE = 'a note that was saved before the browser started refusing';
const LYRIC = 'a lyric line that was saved before the browser started refusing';
const MOMENT = 'a moment saved before the browser started refusing';

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(root, rel);
        if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('e'); }
    });
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

const read = p => p.evaluate(() => {
  const t = id => { const e = document.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
  const box = id => { const e = document.getElementById(id); return e ? { value: e.value, painted: !!(e.offsetWidth || e.offsetHeight) } : null; };
  const list = document.getElementById('markList');
  return {
    markList: list ? list.textContent.replace(/\s+/g, ' ').trim() : null,
    markRows: list ? Array.from(list.children).map(e => (e.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean) : [],
    noteStatus: t('noteStatus'), noteCount: t('noteCount'), noteBox: box('noteBox'),
    lyricsStatus: t('lyricsStatus'), lyricsCount: t('lyricsCount'), lyricsBox: box('lyricsBox'),
  };
});

async function boot(p, origin, cb, refused) {
  await p.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await fake.install(p);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VID);
  await p.click('#loadBtn');
  await p.waitForTimeout(2500);
  if (refused) await p.waitForTimeout(200);
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const problems = [];
  const phase = async (label, refused, seed) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    if (refused) await c.addInitScript(keys => {
      const orig = Storage.prototype.getItem;
      Storage.prototype.getItem = function (k) {
        if (keys.indexOf(k) >= 0) throw new DOMException('blocked by this browser', 'SecurityError');
        return orig.call(this, k);
      };
    }, KEYS);
    if (seed) await c.addInitScript(v => {
      try {
        localStorage.setItem('vp-marks.v1', JSON.stringify({ [v.id]: [{ t: 5, name: v.moment }] }));
      } catch (e) {}
    }, { id: VID, moment: MOMENT });
    const p = await c.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await boot(p, origin, 'r13966' + label.replace(/\W/g, ''), refused);
    if (seed) {
      // the notes and lyrics are written through their own boxes: a seeded store is rewritten by the card at load
      await p.evaluate(t => { const nb = document.getElementById('noteBox'); nb.value = t; nb.dispatchEvent(new Event('input', { bubbles: true })); }, NOTE);
      await p.waitForTimeout(700);
      await p.evaluate(t => { const lb = document.getElementById('lyricsBox'); lb.value = t; lb.dispatchEvent(new Event('input', { bubbles: true })); }, LYRIC);
      await p.waitForTimeout(800);
    }
    const r = await read(p);
    await c.close();
    return { r, errs };
  };

  // ---- data: the saved row, the saved note and the saved line are all painted
  const d = await phase('data', null, true);
  if (!d.r.markRows.some(x => x.indexOf(MOMENT) >= 0)) problems.push('data: the saved moment is not painted in #markList (' + JSON.stringify(d.r.markRows).slice(0, 160) + ')');
  if (!d.r.noteBox || d.r.noteBox.value.indexOf(NOTE) < 0) problems.push('data: the saved note is not in #noteBox (' + JSON.stringify(d.r.noteBox) + ')');
  if (!d.r.lyricsBox || d.r.lyricsBox.value.indexOf(LYRIC) < 0) problems.push('data: the saved lyric line is not in #lyricsBox (' + JSON.stringify(d.r.lyricsBox) + ')');
  if (d.r.markList.indexOf(REFUSAL) >= 0) problems.push('data: the refusal sentence is painted while the store reads fine');
  console.log('data: moments ' + d.r.markRows.length + ', note ' + (d.r.noteBox ? d.r.noteBox.value.length : 'no box') + ' chars, lyrics ' + (d.r.lyricsBox ? d.r.lyricsBox.value.length : 'no box') + ' chars');

  // ---- empty: the empty-state sentence, and no refusal sentence anywhere
  const e = await phase('empty', null, false);
  if (e.r.markList.indexOf(EMPTY_MOMENTS) < 0) problems.push('empty: #markList does not say "' + EMPTY_MOMENTS + '" (' + JSON.stringify(e.r.markList).slice(0, 160) + ')');
  for (const [where, text] of [['#markList', e.r.markList], ['#noteStatus', e.r.noteStatus], ['#lyricsStatus', e.r.lyricsStatus]]) {
    if (text.indexOf(REFUSAL) >= 0) problems.push('empty: ' + where + ' claims a refused read on an empty store');
  }
  if (e.r.noteBox && e.r.noteBox.value) problems.push('empty: #noteBox is not empty (' + JSON.stringify(e.r.noteBox.value.slice(0, 40)) + ')');
  if (e.r.lyricsBox && e.r.lyricsBox.value) problems.push('empty: #lyricsBox is not empty (' + JSON.stringify(e.r.lyricsBox.value.slice(0, 40)) + ')');
  console.log('empty: moments say ' + JSON.stringify(e.r.markList.slice(0, 60)) + ', note status ' + JSON.stringify(e.r.noteStatus) + ', lyrics status ' + JSON.stringify(e.r.lyricsStatus));

  // ---- refused: the refusal sentence in each surface, and the empty-state sentence nowhere
  const f = await phase('refused', true, false);
  if (f.r.markList.indexOf(EMPTY_MOMENTS) >= 0) problems.push('refused: #markList answers "' + EMPTY_MOMENTS + '" for a read the browser refused');
  if (f.r.markList.indexOf(REFUSAL) < 0) problems.push('refused: #markList does not say the read was refused (' + JSON.stringify(f.r.markList.slice(0, 160)) + ')');
  if (f.r.noteStatus.indexOf(REFUSAL) < 0) problems.push('refused: #noteStatus does not say the read was refused (' + JSON.stringify(f.r.noteStatus) + ')');
  if (f.r.lyricsStatus.indexOf(REFUSAL) < 0) problems.push('refused: #lyricsStatus does not say the read was refused (' + JSON.stringify(f.r.lyricsStatus) + ')');
  console.log('refused: moments ' + JSON.stringify(f.r.markList.slice(0, 70)) + ', note ' + JSON.stringify(f.r.noteStatus.slice(0, 50)) + ', lyrics ' + JSON.stringify(f.r.lyricsStatus.slice(0, 50)));

  await b.close();
  await new Promise(r => srv.close(r));
  const errs = [].concat(d.errs, e.errs, f.errs);
  if (errs.length) problems.push('page errors: ' + JSON.stringify(errs.slice(0, 3)));
  if (problems.length) {
    console.error('Round 13966: FAIL - a refused read is answered as an empty store:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS a refused read says so on the notes, moments and lyrics cards, and an empty store still says it is empty');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
