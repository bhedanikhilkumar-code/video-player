// A resume time is a promise about where playback will start: the row must not print one that the row's own facts contradict.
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
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [
        { id: 'dQw4w9WgXcQ', title: 'Long video', t: 272, dur: 600 },      // position inside a ten minute video
        { id: '9bZkp7q19f0', title: 'Short now', t: 272, dur: 60 },       // the file is a minute long now
        { id: 'aaaaaaaaaaa', title: 'Finished one', t: 598, dur: 600, done: true } // watched to the end
      ], favs: [], queue: [], later: [] }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(2500);
    const rows = await p.evaluate(() => [...document.querySelectorAll('#histList li')].map((li) => li.textContent.trim()));
    const row = (name) => rows.find((t) => t.indexOf(name) === 0) || '';
    assert.ok(/Resume 4:32/.test(row('Long video')), 'a position inside the video is still offered: ' + JSON.stringify(row('Long video')));
    assert.ok(!/Resume/.test(row('Short now')), 'a position past the end of the file is not offered: ' + JSON.stringify(row('Short now')));
    assert.ok(!/Resume/.test(row('Finished one')), 'a watched video is not offered a resume time: ' + JSON.stringify(row('Finished one')));
    console.log('round-resume ok: ' + JSON.stringify(rows.map((t) => t.split('☆')[0].trim())));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-resume FAIL: ' + (e && e.message)); process.exit(1); });
