// Round 13164 (downloader): a person can take a file with no audio track.
//
// The panel could trim a video and could pull the audio out, but there was no way to take the video with the sound gone - the
// shape a person wants for a background loop, a silent clip, or a video they will lay their own sound over. This drives the
// panel against a stubbed downloader and holds both ends: the no-sound button asks the server for kind "muted", and the queue
// button puts a no-sound row in the queue that says so.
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
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const posted = [];
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (url.pathname === '/health') return route.fulfill({ status: 200, body: '{}', headers: { 'content-type': 'application/json' } });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const body = JSON.parse(req.postData() || '{}');
      posted.push(body);
      return route.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: body.type === 'info' ? 'i1' : 'd1' }) });
    }
    if (url.pathname === '/tasks/i1') {
      return route.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'i1', type: 'info', status: 'done',
        result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'Fixture', site: 'Fixture', webpage_url: 'https://fixture.example/clip',
          formats: [ { id: '137', ext: 'mp4', kind: 'video', height: 1080 }, { id: '22', ext: 'mp4', kind: 'video+audio', height: 720 } ], subtitles: {} } }) });
    }
    if (url.pathname === '/tasks/d1') {
      return route.fulfill({ status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'd1', type: 'download', status: 'done', progress: 100, file: '/files/d1', name: 'Fixture clip.mp4' }) });
    }
    if (url.pathname === '/files/d1') {
      // the real server answers with Content-Disposition: attachment, which is what keeps the page where it is when the
      // app follows the link to save the file - without it the browser navigates to the file and the panel is gone
      return route.fulfill({ status: 200, body: 'fixture-bytes', headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="Fixture clip.mp4"' } });
    }
    return route.fulfill({ status: 404, body: '{}', headers: { 'content-type': 'application/json' } });
  });
  await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(25000);
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    const names = await p.evaluate(() => {
      const a = document.getElementById('dlMutedBtn'), b = document.getElementById('dlQMutedBtn');
      return { a: a ? a.textContent.trim() : null, b: b ? b.textContent.trim() : null };
    });
    assert.equal(names.a, 'Video, no sound', 'the panel offers a no-sound video (' + names.a + ')');
    assert.equal(names.b, '+ Queue no sound', 'and a way to queue one (' + names.b + ')');

    // the card's own controls are driven through the DOM: the section is a collapsible whose buttons report a box only
    // once it is open, and what this guard is holding is the request the app makes, not the hit-testing of a button
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });

    await p.evaluate(() => document.getElementById('dlMutedBtn').click());
    await p.waitForTimeout(600);
    const dl = posted.filter((b) => b.type === 'download');
    assert.equal(dl.length, 1, 'one download was asked for (' + dl.length + ')');
    assert.equal(dl[0].kind, 'muted', 'and it asks for the no-sound kind (' + JSON.stringify(dl[0]) + ')');
    assert.equal(dl[0].format, undefined, 'the server picks the video-only stream itself, so no format is forced on it');

    const qErr = await p.evaluate(() => { try { document.getElementById('dlQMutedBtn').click(); return null; } catch (e) { return String(e && e.stack || e); } });
    if (qErr) console.log('  queue click threw: ' + qErr.split('\n').slice(0, 4).join(' | '));
    await p.waitForTimeout(600);
    const queued = await p.evaluate(() => ({
      rows: [...document.querySelectorAll('#dlQ .dl-q-item .l')].map((e) => e.textContent.trim()),
    }));
    assert.equal(queued.rows.length, 1, 'the queue holds the row that was queued (' + JSON.stringify(queued.rows) + ')');
    assert.ok(queued.rows[0].startsWith('No sound - '), 'and the row says it has no sound (' + JSON.stringify(queued.rows) + ')');
    console.log('  buttons: ' + JSON.stringify(names) + ' · download ' + JSON.stringify(dl[0]) + ' · queue ' + JSON.stringify(queued.rows));
    console.log('ok: the no-sound download is asked for, queued, and named in the queue');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
