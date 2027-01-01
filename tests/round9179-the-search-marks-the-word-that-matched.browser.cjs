// Run with: node tests/round9179-the-search-marks-the-word-that-matched.browser.cjs
//
// The library search marks the run that matched (round 5558): a span with class lshl5558 inside the title, and, when the
// note is the reason the row matched, a "Note: ..." line under the title with the matched run marked inside it
// (round 5559). Nothing pinned either behaviour, and nothing pinned the property that makes it safe: the painter builds
// its marks from text nodes, so a query is never parsed as markup. A later change that swapped the painter for
// innerHTML would ship a search box that runs what you type, with every test still green.
//
// So this test seeds a library and drives the real search box:
//   1. a title match marks the title and adds no note line;
//   2. a note-only match marks the note line and leaves the title unmarked;
//   3. a query made of markup is shown as text, creates no element and runs nothing.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    res.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
// A library row needs an 11-character id matching /^[a-zA-Z0-9_-]{11}$/ and a title; anything else is dropped at load.
const item = (id, title) => ({ id, title, url: 'https://example.com/' + id, dur: 120, added: 1700000000000 });
const seed = {
  queue: [item('aaaaaaaaaa1', 'Alpha clip'), item('aaaaaaaaaa2', 'Beta song'), item('aaaaaaaaaa3', 'Gamma film'), item('aaaaaaaaaa4', 'A <img src=x onerror=window.__ran=1> clip')],
  favs: [], hist: [], later: []
};
const notes = { aaaaaaaaaa1: 'zebra crossing' };
const PORT = 8501;

(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const steps = [];
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 800 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(({ seed, notes }) => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify(seed));
      localStorage.setItem('vp-notes.v1', JSON.stringify(notes));
    }, { seed, notes });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 120)));
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });

    const search = async (value) => {
      await p.evaluate((v) => { const i = document.getElementById('libSearch'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, value);
      await p.waitForTimeout(500);
    };
    // What the card is drawing now: the title element the app itself marks (the innermost span of the open button), the
    // marked runs inside it, the note line and the marked runs inside that, and every element a query could have created.
    const read = () => p.evaluate(() => [...document.querySelectorAll('#queueList li[data-vid]')]
      .filter((li) => li.style.display !== 'none')
      .map((li) => {
        const open = li.querySelector('.lib-open');
        const outer = open && open.querySelector('span');
        const titleEl = outer ? (outer.querySelector('span') || outer) : null;
        const noteLine = li.querySelector('.lib-notehit5559');
        return {
          id: li.dataset.vid,
          title: titleEl ? titleEl.textContent : '',
          titleMarks: titleEl ? [...titleEl.querySelectorAll('.lshl5558')].map((s) => s.textContent) : [],
          noteLine: noteLine ? noteLine.textContent : '',
          noteMarks: noteLine ? [...noteLine.querySelectorAll('.lshl5558')].map((s) => s.textContent) : [],
          // A row carries its own thumbnail image, so the question is not "any image" but "anything the query made":
          // an image whose src is the query's, and any element at all inside the title or the note line.
          injectedImg: li.querySelectorAll('img[src="x"]').length,
          inTitle: titleEl ? titleEl.querySelectorAll('img,script').length : 0,
          inNote: noteLine ? noteLine.querySelectorAll('img,script').length : 0,
          scripts: li.querySelectorAll('script').length
        };
      }));

    // 1. A title match marks the title, and adds no note line.
    await search('beta');
    const titleHit = await read();
    assert.equal(titleHit.length, 1, 'one row matches "beta" (saw ' + titleHit.length + ')');
    assert.equal(titleHit[0].title, 'Beta song', 'the row is the one whose title matched');
    assert.deepEqual(titleHit[0].titleMarks, ['Beta'], 'the matched run is marked inside the title');
    assert.equal(titleHit[0].noteLine, '', 'a title match needs no note line');
    steps.push('"beta": title marked ' + JSON.stringify(titleHit[0].titleMarks) + ', no note line');

    // 2. A note-only match marks the note line and leaves the title alone.
    await search('zebra');
    assert.deepEqual(await read(), [], 'with Include notes off, a note-only word matches nothing');
    await p.evaluate(() => document.getElementById('libNotesBtn').click());
    await p.waitForTimeout(600);
    const noteHit = await read();
    assert.equal(noteHit.length, 1, 'with Include notes on, the note-only word matches one row');
    assert.equal(noteHit[0].title, 'Alpha clip', 'the row is the one whose note matched');
    assert.match(noteHit[0].noteLine, /^Note: zebra crossing$/, 'the note line explains the row: ' + JSON.stringify(noteHit[0].noteLine));
    assert.deepEqual(noteHit[0].noteMarks, ['zebra'], 'the matched run is marked inside the note line');
    assert.deepEqual(noteHit[0].titleMarks, [], 'and the title is left unmarked, because the title is not why it matched');
    steps.push('"zebra" (notes on): note line marked ' + JSON.stringify(noteHit[0].noteMarks) + ', title unmarked');

    // 3. A query made of markup is text: shown as written, no element created, nothing run.
    await search('<img');
    const injected = await read();
    assert.equal(injected.length, 1, 'the row whose title contains markup is found by a markup query');
    assert.deepEqual(injected[0].titleMarks, ['<img'], 'the query is marked as the literal text it is');
    assert.equal(injected[0].injectedImg, 0, 'the query did not become an image element');
    assert.equal(injected[0].inTitle, 0, 'the title holds no element the query made');
    assert.equal(injected[0].inNote, 0, 'the note line holds no element the query made');
    assert.equal(injected[0].scripts, 0, 'no script element is created from the query');
    assert.equal(await p.evaluate(() => window.__ran), undefined, 'nothing in the query ran');
    assert.ok(injected[0].title.includes('<img src=x onerror=window.__ran=1>'), 'the row shows the markup as text: ' + JSON.stringify(injected[0].title));
    await search('onerror');
    const attr = await read();
    assert.deepEqual(attr[0].titleMarks, ['onerror'], 'a query inside the attribute text is marked as text too');
    assert.equal(await p.evaluate(() => window.__ran), undefined, 'still nothing ran');
    steps.push('"<img" and "onerror": marked as literal text, 0 elements created, nothing run');
    assert.deepEqual(errors, [], 'no page errors');
    await context.close();

    console.log('PASS the search marks the word that matched, per field, as text:\n  ' + steps.join('\n  '));
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
