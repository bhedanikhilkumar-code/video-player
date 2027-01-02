// Round 13261 (downloader): a pasted batch carries the pattern and the tags.
//
// The card's settings were "set once" for two of the three paths that start a download. The bulk loop - the one a person uses
// with twenty links - built its items from url, kind, quality and codec only, so the filename pattern and the tags flag never
// travelled. This sets both, pastes two links, and holds that every queued request carries them; then clears both and holds
// that nothing is asked for that was not set.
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
  const posted = [];
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o) => ({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const body = JSON.parse(req.postData() || '{}'); posted.push(body);
      return route.fulfill(json({ id: body.type === 'info' ? 'i1' : 'd1' }));
    }
    if (url.pathname === '/tasks/d1') return route.fulfill(json({ id: 'd1', type: 'download', status: 'done', progress: 100, file: '/files/d1', name: 'Fixture clip.m4a' }));
    if (url.pathname === '/files/d1') return route.fulfill({ status: 200, body: 'fixture-bytes', headers: { 'content-type': 'audio/mp4', 'content-disposition': 'attachment; filename="Fixture clip.m4a"' } });
    return route.fulfill({ status: 404, body: '{}', headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
  });
  await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(25000);
  const paste = async (v) => p.evaluate((val) => { const el = document.getElementById('dlUrl'); el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  const queued = () => posted.filter((b) => b.type === 'download');
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

    // both settings on
    await p.evaluate(() => { const el = document.getElementById('dlNamePat'); el.value = '{site} - {title}'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => { const b = document.getElementById('dlTagsBox'); if (!b.checked) { b.checked = true; b.dispatchEvent(new Event('change', { bubbles: true })); } });
    await paste('https://fixture.example.com/one https://fixture.example.com/two');
    await p.evaluate(() => document.getElementById('dlQAllBtn').click());
    // the queue runs one at a time, so wait for both requests to have been made rather than for two rows to exist
    for (let i = 0; i < 40 && queued().length < 2; i++) await p.waitForTimeout(250);
    const withSettings = queued();
    assert.equal(withSettings.length, 2, 'two links were queued (' + withSettings.length + ')');
    for (const b of withSettings) {
      assert.equal(b.namepattern, '{site} - {title}', 'the pattern travels with a pasted link (' + JSON.stringify(b) + ')');
      assert.equal(b.tags, true, 'and so does the tags flag (' + JSON.stringify(b) + ')');
    }

    // both settings off
    posted.length = 0;
    await p.evaluate(() => { const el = document.getElementById('dlNamePat'); el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => { const b = document.getElementById('dlTagsBox'); if (b.checked) { b.checked = false; b.dispatchEvent(new Event('change', { bubbles: true })); } });
    await p.evaluate(() => document.getElementById('dlQClear').click());
    await paste('https://fixture.example.com/three');
    await p.evaluate(() => document.getElementById('dlQAllBtn').click());
    for (let i = 0; i < 40 && queued().length < 1; i++) await p.waitForTimeout(250);
    const bare = queued();
    assert.equal(bare.length, 1, 'one link was queued (' + bare.length + ')');
    assert.equal(bare[0].namepattern, undefined, 'no pattern is sent when none is set (' + JSON.stringify(bare[0]) + ')');
    assert.equal(bare[0].tags, undefined, 'and no tags either (' + JSON.stringify(bare[0]) + ')');

    console.log('  with settings: ' + JSON.stringify(withSettings.map((b) => ({ namepattern: b.namepattern, tags: b.tags }))) + ' · without: ' + JSON.stringify({ namepattern: bare[0].namepattern, tags: bare[0].tags }));
    console.log('ok: a pasted batch carries the pattern and the tags, and sends neither when neither is set');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
