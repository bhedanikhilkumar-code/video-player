// Round 13204 (downloader): the pattern a person types reaches the request, and the name the server serves is the one saved.
//
// The page cannot rename a download: the browser obeys the server's Content-Disposition filename over the anchor's download
// attribute (measured - an anchor asking for "Fixture - Fixture clip.m4a" saved "Fixture clip.m4a"), which is why the name is
// decided on the server. What the page owns is the pattern and the list of names it has already saved, so this holds exactly
// that: the pattern goes with both download paths, the name the server served is recorded, and the next request carries it so
// the server can keep two names that differ only by case apart.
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
  let served = 'Fixture clip.m4a';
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
    if (url.pathname === '/tasks/d1') return route.fulfill(json({ id: 'd1', type: 'download', status: 'done', progress: 100, file: '/files/d1', name: served }));
    if (url.pathname === '/files/d1') {
      // the real server answers with Content-Disposition: attachment and a filename it chose; that header is what the browser
      // saves under, whatever the anchor asked for (measured in this round)
      return route.fulfill({ status: 200, body: 'fixture-bytes', headers: { 'content-type': 'audio/mp4', 'content-disposition': 'attachment; filename="' + served + '"' } });
    }
    return route.fulfill({ status: 404, body: '{}', headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
  });
  await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(25000);
  const setPattern = async (v) => { await p.evaluate((val) => { const el = document.getElementById('dlNamePat'); el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); }, v); };
  const save = async () => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.evaluate(() => document.getElementById('dlMp3Btn').click())]);
    await p.waitForTimeout(300);
    return dl.suggestedFilename();
  };
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    const field = await p.evaluate(() => { const el = document.getElementById('dlNamePat'); return el ? { lab: document.getElementById('dlNameLab').textContent.trim(), hint: document.getElementById('dlNameHint').textContent.trim() } : null; });
    assert.ok(field, 'the card offers a filename pattern field');
    assert.equal(field.lab, 'Filename pattern', 'and it is named (' + field.lab + ')');
    assert.ok(field.hint.indexOf('{title}') >= 0 && field.hint.indexOf('{site}') >= 0, 'and says which placeholders it fills (' + field.hint + ')');

    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });

    // the pattern travels with the request, and the name the server served is what the person's disk gets
    await setPattern('{site} - {title}');
    served = 'Fixture - Fixture clip.m4a';
    const firstSaved = await save();
    const first = posted.filter((b) => b.type === 'download')[0];
    assert.equal(first.namepattern, '{site} - {title}', 'the pattern goes with the download (' + JSON.stringify(first) + ')');
    assert.equal(first.taken, undefined, 'and nothing is claimed as taken before anything has been saved');
    assert.equal(firstSaved, 'Fixture - Fixture clip.m4a', 'the file is saved under the name the server chose (' + firstSaved + ')');

    // the second save carries the name already saved, so the server can keep two names that differ only by case apart
    await setPattern('FIXTURE CLIP');
    served = 'FIXTURE CLIP (2).m4a';
    const secondSaved = await save();
    const second = posted.filter((b) => b.type === 'download')[1];
    assert.equal(second.namepattern, 'FIXTURE CLIP', 'the second pattern goes too (' + JSON.stringify(second) + ')');
    assert.deepEqual(second.taken, ['Fixture - Fixture clip.m4a'], 'and the names already saved go with it (' + JSON.stringify(second.taken) + ')');
    assert.equal(secondSaved, 'FIXTURE CLIP (2).m4a', 'and the served name is the one saved (' + secondSaved + ')');

    // the queue path sends the same wish, so the two paths cannot drift apart
    await p.evaluate(() => document.getElementById('dlQMp3Btn').click());
    await p.waitForTimeout(800);
    const queued = posted.filter((b) => b.type === 'download')[2];
    assert.equal(queued.namepattern, 'FIXTURE CLIP', 'the queue path carries the pattern too (' + JSON.stringify(queued) + ')');
    assert.ok(Array.isArray(queued.taken) && queued.taken.indexOf('FIXTURE CLIP (2).m4a') >= 0, 'and the newest saved name (' + JSON.stringify(queued.taken) + ')');

    // and the pattern survives a reload, because it is a setting
    const stored = await p.evaluate(() => localStorage.getItem('vp-dl-name'));
    assert.equal(stored, 'FIXTURE CLIP', 'the pattern is kept on this device (' + stored + ')');

    console.log('  pattern ' + JSON.stringify(first.namepattern) + ' -> ' + firstSaved + ' · then ' + JSON.stringify(second.namepattern) + ' with taken ' + JSON.stringify(second.taken) + ' -> ' + secondSaved + ' · queue ' + JSON.stringify(queued.namepattern));
    console.log('ok: the pattern reaches both download paths, and the name saved is the one the server served');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
