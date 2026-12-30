// Round 10275 (worker 5, labels vs effects): the queue's total time says what it knows and nothing more.
//
// The line under the queue sums the lengths it has learned: "3 videos in queue · about 17 min · ends ~1:21 PM". The claim
// worth testing is the one that fails quietly - a total that adds up only the lengths it knows and presents the result as
// the queue's length. Measured (390x844, English), three rows, seeding one length and then all three through the backup
// import:
//
//   one of three known   "3 videos in queue · about 5 min · 1/3 lengths known"
//   all three known      "3 videos in queue · about 17 min · ends ~1:21 PM"
//
// So with one length known the line names the fraction instead of implying the other two are counted, and only when every
// length is known does it add the finish clock. A total that read "about 5 min" for a 17-minute queue would be the wrong
// number in the one place a person looks for the right one.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const T = Date.now();
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];
const ONE = [{ id: 'aaaaaaaaaaa', title: 'Zebra', ts: T - 3000, dur: 300 }];
const ALL = [
  { id: 'aaaaaaaaaaa', title: 'Zebra', ts: T - 3000, dur: 300 },
  { id: 'bbbbbbbbbbb', title: 'Apple', ts: T - 2000, dur: 120 },
  { id: 'ccccccccccc', title: 'Mango', ts: T - 1000, dur: 600 },
];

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

    const line = () => p.evaluate(() => {
      const e = document.getElementById('queueTime');
      return e ? { text: (e.textContent || '').trim(), hidden: e.hidden } : { missing: true };
    });
    const importFile = async (history) => {
      await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [], history }), 'utf8') });
    // Round 13501 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
      await p.waitForTimeout(1500);
    };

    await importFile(ONE);
    const partial = await line();
    assert.match(partial.text, /3 videos in queue/, 'the count of videos is there: ' + JSON.stringify(partial.text));
    assert.match(partial.text, /1\/3 lengths known/, 'and the line says how much of it it actually knows: ' + JSON.stringify(partial.text));
    assert.ok(!/ends ~/.test(partial.text), 'no finish clock is claimed while two lengths are unknown: ' + JSON.stringify(partial.text));

    await importFile(ALL);
    const full = await line();
    assert.match(full.text, /3 videos in queue/, 'the count is still there: ' + JSON.stringify(full.text));
    assert.match(full.text, /about \d+ min/, 'with every length known it names the total: ' + JSON.stringify(full.text));
    assert.match(full.text, /ends ~/, 'and adds the finish clock: ' + JSON.stringify(full.text));
    assert.ok(!/lengths known/.test(full.text), 'and stops qualifying itself once it knows them all: ' + JSON.stringify(full.text));

    console.log('ok: partial ' + JSON.stringify(partial.text) + ' | full ' + JSON.stringify(full.text));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
