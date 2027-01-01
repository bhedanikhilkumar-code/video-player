// Round 13234 (downloader): the tags choice a person makes is the one that reaches the request.
//
// A converted download arrived with no title and no artist. This drives the card against a stubbed server and holds the page's
// half of the feature: the box is offered and named, it is off until it is ticked, ticking it puts tags: true on both download
// paths, unticking it puts nothing on them, and the choice survives a reload because it is kept on the device.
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
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'Fixture', site: 'Fixture', webpage_url: 'https://fixture.example/clip',
        formats: [ { id: '140', ext: 'm4a', kind: 'audio', abr: 128 } ], subtitles: {}, audio: ['mp3', 'm4a'] } }));
    if (url.pathname === '/tasks/d1') return route.fulfill(json({ id: 'd1', type: 'download', status: 'done', progress: 100, file: '/files/d1', name: 'Fixture clip.m4a' }));
    if (url.pathname === '/files/d1') {
      // the real server answers with Content-Disposition: attachment; without it the save link navigates the page away
      return route.fulfill({ status: 200, body: 'fixture-bytes', headers: { 'content-type': 'audio/mp4', 'content-disposition': 'attachment; filename="Fixture clip.m4a"' } });
    }
    return route.fulfill({ status: 404, body: '{}', headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
  });
  await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(25000);
  const downloads = () => posted.filter((b) => b.type === 'download');
  const save = async () => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.evaluate(() => document.getElementById('dlMp3Btn').click())]); await p.waitForTimeout(300); return dl.suggestedFilename(); };
  const tick = async (on) => { await p.evaluate((v) => { const b = document.getElementById('dlTagsBox'); if (b.checked !== v) { b.checked = v; b.dispatchEvent(new Event('change', { bubbles: true })); } }, on); };
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    const box = await p.evaluate(() => { const b = document.getElementById('dlTagsBox'); return b ? { label: document.getElementById('dlTagsT').textContent.trim(), checked: b.checked, aria: b.getAttribute('aria-label') } : null; });
    assert.ok(box, 'the card offers a tags box');
    assert.equal(box.label, 'Write title and artist tags', 'and it is named (' + box.label + ')');
    assert.equal(box.checked, false, 'and it is off until a person ticks it');

    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });

    await save();
    assert.equal(downloads()[0].tags, undefined, 'an unticked box asks for no tags (' + JSON.stringify(downloads()[0]) + ')');

    await tick(true);
    await save();
    assert.equal(downloads()[1].tags, true, 'a ticked box asks for them (' + JSON.stringify(downloads()[1]) + ')');

    await p.evaluate(() => document.getElementById('dlQMp3Btn').click());
    await p.waitForTimeout(800);
    assert.equal(downloads()[2].tags, true, 'and the queue path asks for them too (' + JSON.stringify(downloads()[2]) + ')');

    await tick(false);
    await save();
    assert.equal(downloads()[3].tags, undefined, 'unticking it stops asking (' + JSON.stringify(downloads()[3]) + ')');

    await tick(true);
    const stored = await p.evaluate(() => localStorage.getItem('vp-dl-tags'));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    const after = await p.evaluate(() => document.getElementById('dlTagsBox').checked);
    assert.equal(stored, '1', 'the choice is kept on the device (' + stored + ')');
    assert.equal(after, true, 'and the box comes back ticked after a reload');

    console.log('  box "' + box.label + '" off by default · unticked ' + JSON.stringify(downloads()[0].tags) + ' · ticked ' + JSON.stringify(downloads()[1].tags) + ' · queue ' + JSON.stringify(downloads()[2].tags) + ' · unticked again ' + JSON.stringify(downloads()[3].tags) + ' · kept ' + stored);
    console.log('ok: the tags choice reaches both download paths, and nothing asks for tags unless a person ticks the box');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
