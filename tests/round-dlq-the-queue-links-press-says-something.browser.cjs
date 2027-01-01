// The downloads card's "Queue links" button must never be silent.
//
// Measured with every non-origin request aborted (the phone with no connection): a valid non-YouTube link pasted, the button
// pressed - and twelve seconds later there was no queue row, no error line, no note and no store, while its neighbours
// (Download video / Download MP3) both say "Tap Get formats first". The bulk loop opens each link before queueing it and the
// open never settles when the request cannot leave the phone, so the loop stalls before its own catch can add the row.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    await p.waitForTimeout(1600);
    // Round NNNN (w5): the download box and its queue-all chip were read inside the page with no check, so a page that did
    // not draw either of them killed this guard with "Cannot read properties of null (setting 'value')" - the guard's own
    // JavaScript, not a verdict about the app. This guard is about what the queue says after the press, so a missing id is
    // now a named failure that says which one was not there.
    const queued = await p.evaluate(() => {
      const u = document.getElementById('dlUrl');
      const b = document.getElementById('dlQAllBtn');
      if (!u || !b) return 'missing: ' + (!u ? '#dlUrl' : '') + (!b ? ' #dlQAllBtn' : '');
      u.value = 'https://vimeo.com/123456789';
      u.dispatchEvent(new Event('input', { bubbles: true }));
      b.click();
      return 'ok';
    });
    assert.equal(queued, 'ok', 'the download box draws its url field and its queue-all chip: ' + queued);
    const after = await p.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      await wait(34000);
      const rows = document.querySelectorAll('#dlQ li').length;
      const t = document.getElementById('vpToast');
      return {
        rows,
        err: (document.getElementById('dlError') || {}).textContent || '',
        status: (document.getElementById('dlStatus') || {}).textContent || '',
        toast: t ? t.textContent.trim() : '',
      };
    });
    const saidSomething = after.rows > 0 || /[A-Za-z]/.test(after.err) || /could not|couldn't|queue|link|connection|server/i.test(after.toast);
    assert.ok(saidSomething, 'the press says something: a queue row, the error line or a note - got ' + JSON.stringify(after));
    console.log('round-dlq ok: the Queue links press answered with ' + JSON.stringify({ rows: after.rows, err: after.err.slice(0, 60), toast: after.toast.slice(0, 60) }));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-dlq FAIL: ' + (e && e.message)); process.exit(1); });
