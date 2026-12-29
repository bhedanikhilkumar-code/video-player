// Round 11939 (w2): three queue sorts name a current video when the queue holds none.
//
// Round 12202 fixed the length sort and round 12308 the title sort: on an empty queue each refused with "Need at least 2
// more videos after the current one to sort." Measured on the current build, the rating sort says exactly that, and the
// most-played and channel sorts sit on the same line. This guard taps every queue sort on an empty queue and requires
// the empty state's own sentence, then proves the sorts still work on a queue that has rows.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

const CHIPS = [
  ['length', '#sortLenQueueBtn'],
  ['A to Z', '#sortAzQueueBtn'],
  ['rating', '[aria-label^="Sort by rating - Sort queue"]'],
  ['most played', '[aria-label^="Sort by most played - Sort queue"]'],
  ['channel', '[aria-label^="Sort by channel - Sort queue"]'],
];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  const open = async (queue) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((seed) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(seed)); }, { queue, favs: [], later: [], hist: [] });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(400);
    return { ctx, p };
  };
  const say = (p) => p.evaluate(() => { const e = document.getElementById('libSayNear');
    return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; });

  const bad = [];
  try {
    const a = await open([]);
    for (const [name, sel] of CHIPS) {
      const btn = a.p.locator(sel).first();
      await btn.scrollIntoViewIfNeeded();
      await btn.click();
      await a.p.waitForTimeout(700);
      const said = await say(a.p);
      if (process.env.VP_SORT_REPORT) console.log('EMPTY ' + name + ': ' + JSON.stringify(said));
      if (/after the current one/i.test(said)) bad.push(name + ' -> ' + said);
      else if (!/empty/i.test(said)) bad.push(name + ' -> not the empty sentence: ' + said);
    }
    await a.ctx.close();
    assert.deepEqual(bad, [], 'every queue sort tells an empty queue it is empty: ' + JSON.stringify(bad));

    // the sorts still work when there is something to sort
    const b = await open([{ id: 'aaaaaaaaaaa', title: 'Long one', dur: 1200 },
                          { id: 'bbbbbbbbbbb', title: 'Short one', dur: 30 },
                          { id: 'ccccccccccc', title: 'Medium one', dur: 300 }]);
    const before = await b.p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((x) => x.id.slice(0, 3)).join(','));
    const lenBtn = b.p.locator('#sortLenQueueBtn');
    await lenBtn.scrollIntoViewIfNeeded();
    await lenBtn.click();
    await b.p.waitForTimeout(900);
    const after = await b.p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((x) => x.id.slice(0, 3)).join(','));
    assert.notEqual(after, before, 'three known lengths still sort: ' + before + ' -> ' + after);
    await b.ctx.close();

    console.log('PASS every queue sort tells an empty queue it is empty, and a queue with rows still sorts (' + before + ' -> ' + after + ')');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message || '').split('\n')[0]); process.exit(1); });
