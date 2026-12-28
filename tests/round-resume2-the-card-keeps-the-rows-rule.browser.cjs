// The "Continue where you left off" card must keep the same rule as the library row: no resume point past the end, and none on a watched video.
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
  const open = async (resume, hist) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(([resume, hist]) => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: hist, favs: [], queue: [], later: [] }));
      localStorage.setItem('vp-resume.v1', JSON.stringify(resume));
    }, [resume, hist]);
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(2200);
    const seen = await p.evaluate(() => ({
      card: (document.getElementById('resumeText') || {}).textContent || '',
      hidden: !!(document.getElementById('resumeBox') || {}).hidden,
      row: (() => { const li = [...document.querySelectorAll('#histList li')].find((x) => !/Earlier|Clear this day/.test(x.textContent)); return li ? li.textContent.split('\u2606')[0].trim() : ''; })(),
    }));
    await ctx.close();
    return seen;
  };
  try {
    // a saved point near the end, on a record that carries no duration of its own
    const near = await open({ id: 'dQw4w9WgXcQ', t: 598 }, [{ id: 'dQw4w9WgXcQ', title: 'Ten min', t: 598, dur: 600 }]);
    assert.ok(near.hidden || !/at 9:58/.test(near.card), 'the card does not offer a point the row calls finished: ' + JSON.stringify(near.card));
    // a saved point past the end of a file that is now a minute long
    const past = await open({ id: '9bZkp7q19f0', t: 272 }, [{ id: '9bZkp7q19f0', title: 'Short now', t: 272, dur: 60 }]);
    assert.ok(past.hidden || !/at 4:32/.test(past.card), 'the card does not offer a point past the file end: ' + JSON.stringify(past.card));
    // a real point is still offered, and the row offers it too
    const good = await open({ id: 'dQw4w9WgXcQ', t: 272 }, [{ id: 'dQw4w9WgXcQ', title: 'Ten min', t: 272, dur: 600 }]);
    assert.ok(!good.hidden && /at 4:32/.test(good.card), 'a point inside the video is still offered: ' + JSON.stringify(good.card));
    assert.ok(/Resume 4:32/.test(good.row), 'the row offers the same point: ' + JSON.stringify(good.row));
    console.log('round-resume2 ok: near ' + JSON.stringify(near.card) + ' past ' + JSON.stringify(past.card) + ' good ' + JSON.stringify(good.card));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-resume2 FAIL: ' + (e && e.message)); process.exit(1); });
