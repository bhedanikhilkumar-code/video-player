// Round 13709 (worker 5, search box): a filter word with nothing after the colon says so, before the list is blamed.
//
// The search line picks one sentence for the reason nothing is showing. It used to check the list's own state first, so in an
// empty list - Watch later, as a new one is - typing "channel:" answered "Nothing in this list yet. Clear the search to see how
// to fill it." The search was the thing that could not run. Measured here (390x844, English), three titled rows seeded:
//
//   empty list, "channel:"     the colon hint, not the empty-list sentence
//   empty list, no query       "Nothing in Watch later yet." - the list really is what explains it
//   empty list, "zzz"          the empty-list sentence, because a word that finds nothing is not a broken word
//   all lists, "channel:"      the colon hint, as before
//   full list, "channel:"      the colon hint
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];
const HINT = /A filter needs a word after the colon/;

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    await nav;
    assert.ok(await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).then(() => true).catch(() => false),
      'round13709-a-broken-filter-word-says-so: the app finished booting (window.__vpMainOk325) - the state this guard reads below is an '
      + 'unbooted page without it, and an unbooted page can satisfy the assertion for the wrong reason');
    await p.waitForTimeout(1500);

    const msg = () => p.evaluate(() => ((document.querySelector('#libSearchMsg') || {}).textContent || '').trim());
    const scope = (name) => p.evaluate((s) => { const b = document.querySelector('[data-scope="' + s + '"]'); if (b) b.click(); return !!b; }, name);
    const say = async (q) => { await p.locator('#libSearch').fill(q); await p.waitForTimeout(700); return msg(); };

    assert.ok(await scope('later'), 'the Watch later scope button exists');
    const emptyDangling = await say('channel:');
    assert.match(emptyDangling, HINT, 'an empty list does not explain a word the app cannot read: ' + JSON.stringify(emptyDangling));
    assert.doesNotMatch(emptyDangling, /Nothing in this list yet/, 'the list is not the reason here: ' + JSON.stringify(emptyDangling));

    const emptyQuiet = await say('');
    assert.match(emptyQuiet, /Nothing in Watch later yet\./, 'with no query the list is the reason, and it says so: ' + JSON.stringify(emptyQuiet));

    const emptyMiss = await say('zzz');
    assert.match(emptyMiss, /Nothing in this list yet/, 'a word that simply finds nothing is still the list talking: ' + JSON.stringify(emptyMiss));
    assert.doesNotMatch(emptyMiss, HINT, 'and it is not called a broken filter word: ' + JSON.stringify(emptyMiss));

    assert.ok(await scope('all'), 'the All lists scope button exists');
    const allDangling = await say('channel:');
    assert.match(allDangling, HINT, 'the colon hint is unchanged where it already worked: ' + JSON.stringify(allDangling));

    assert.ok(await scope('queue'), 'the Queue scope button exists');
    const fullDangling = await say('channel:');
    assert.match(fullDangling, HINT, 'a full list with a broken word says the same: ' + JSON.stringify(fullDangling));

    console.log('ok: empty list "channel:" -> ' + JSON.stringify(emptyDangling) + ' | empty quiet -> ' + JSON.stringify(emptyQuiet)
      + ' | empty "zzz" -> ' + JSON.stringify(emptyMiss) + ' | all "channel:" -> ' + JSON.stringify(allDangling));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
