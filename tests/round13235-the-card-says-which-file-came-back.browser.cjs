// Round 13235 (downloader): when the server had to substitute a format, the card says so and names what arrived.
//
// The server retries with the next format the site offers rather than failing, and marks the answer. This drives the card
// against a stubbed server twice - once with the marker, once without - and holds that the sentence appears only when the
// substitution happened, and that it names the extension the file actually came as rather than a generic apology.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', acceptDownloads: true });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  let used = 'fallback';
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o) => ({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const body = JSON.parse(req.postData() || '{}');
      return route.fulfill(json({ id: body.type === 'info' ? 'i1' : 'd1' }));
    }
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'Fixture', site: 'Fixture', webpage_url: 'https://fixture.example/clip',
        formats: [ { id: '137', ext: 'mp4', kind: 'video', height: 1080 } ], subtitles: {}, audio: ['mp3'] } }));
    if (url.pathname === '/tasks/d1') {
      const out = { id: 'd1', type: 'download', status: 'done', progress: 100, file: '/files/d1', name: 'Fixture clip.m4a' };
      if (used) out.used = used;
      return route.fulfill(json(out));
    }
    if (url.pathname === '/files/d1') return route.fulfill({ status: 200, body: 'fixture-bytes', headers: { 'content-type': 'audio/mp4', 'content-disposition': 'attachment; filename="Fixture clip.m4a"' } });
    return route.fulfill({ status: 404, body: '{}', headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
  });
  await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(25000);
  const sayIt = 'That format was not available, so the file came as M4A.';
  /* Round 15426 (guard hygiene, downloader lane): the sentence is a toast, so this reads the toast. A whole-page read
     found the same words anywhere on the page - the store, a row, another card - and could not tell the card's own
     note from anything else that says them. */
  const toastText = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.innerText : ''; });
  const seen = async () => (await toastText()).indexOf(sayIt) >= 0;
  const lookUp = async () => {
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
  };
  const download = async () => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.evaluate(() => document.getElementById('dlVideoBtn').click())]); await p.waitForTimeout(500); return dl.suggestedFilename(); };
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await lookUp();
    const first = await download();
    await p.waitForFunction((s) => { const t = document.getElementById('vpToast'); return !!t && t.innerText.indexOf(s) >= 0; },
      sayIt, { timeout: 8000 });
    const saidWithMarker = await seen();
    assert.equal(saidWithMarker, true, 'the substitution is said out loud, with the extension it arrived as');

    used = '';
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await lookUp();
    await download();
    await p.waitForTimeout(1200);
    const saidWithoutMarker = await seen();
    assert.equal(saidWithoutMarker, false, 'and nothing is said when no substitution happened');

    console.log('  with the marker: "' + sayIt + '" said=' + saidWithMarker + ' (file ' + first + ') · without it: said=' + saidWithoutMarker);
    console.log('ok: the card says which file came back, and only when the server had to substitute one');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
