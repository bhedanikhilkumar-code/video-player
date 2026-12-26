// Round 13189 (downloader): the audio format a person picks is the one the server is asked to make.
//
// The panel offered MP3 and nothing else. This drives it against a stubbed downloader that reports five formats in the info
// answer and holds three things: the row offers exactly what the server reported, the format a person picks is the one that
// reaches the request body (single download and queue row), and a format the panel has no name for is left out rather than
// shown as a bare token - the second load reports "flac", which is real on this ffmpeg but is not offered, and the row must
// stay hidden. Nothing is fetched at load: the list travels with the formats the panel already asked for, which is also why
// this guard never stubs /health.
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
  let audio = ['mp3', 'm4a', 'wav', 'ogg', 'opus'];
  const posted = [];
  let healthAsked = 0;
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o) => ({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (url.pathname === '/health') { healthAsked++; return route.fulfill(json({ ok: true })); }
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const body = JSON.parse(req.postData() || '{}'); posted.push(body);
      return route.fulfill(json({ id: body.type === 'info' ? 'i1' : 'd1' }));
    }
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'Fixture', site: 'Fixture', webpage_url: 'https://fixture.example/clip',
        formats: [ { id: '140', ext: 'm4a', kind: 'audio', abr: 128 }, { id: '22', ext: 'mp4', kind: 'video+audio', height: 720 } ], subtitles: {},
        audio: audio } }));
    if (url.pathname === '/tasks/d1') return route.fulfill(json({ id: 'd1', type: 'download', status: 'done', progress: 100, file: '/files/d1', name: 'Fixture clip.m4a' }));
    if (url.pathname === '/files/d1') {
      // the real server answers with Content-Disposition: attachment; without it the app's save link navigates the page to
      // the file and every control this guard reads is gone from the DOM (measured in round 13164)
      return route.fulfill({ status: 200, body: 'fixture-bytes', headers: { 'content-type': 'audio/mp4', 'content-disposition': 'attachment; filename="Fixture clip.m4a"' } });
    }
    return route.fulfill({ status: 404, body: '{}', headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
  });
  await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(25000);
  const askFormats = async () => {
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
  };
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    const before = await p.evaluate(() => { const r = document.getElementById('dlCodecRow'); return r ? r.hidden : 'missing'; });
    assert.equal(before, true, 'nothing is offered before a format is asked for, and nothing is fetched at load (' + before + ')');
    assert.equal(healthAsked, 0, 'the page asks the server nothing at load (' + healthAsked + ' health requests)');

    await askFormats();
    const first = await p.evaluate(() => ({
      chips: [...document.querySelectorAll('#dlCodecChips .chip')].map((b) => b.textContent.trim()),
      hidden: document.getElementById('dlCodecRow').hidden,
      btn: document.getElementById('dlMp3Btn').textContent.trim(),
      qbtn: document.getElementById('dlQMp3Btn').textContent.trim(),
    }));
    assert.deepEqual(first.chips, ['MP3', 'M4A', 'WAV', 'OGG', 'OPUS'], 'the row offers exactly what the server reported (' + JSON.stringify(first.chips) + ')');
    assert.equal(first.hidden, false, 'and it is on the page once there is more than MP3');
    assert.equal(first.btn, 'Download MP3', 'MP3 is the default the buttons name (' + first.btn + ')');
    assert.equal(first.qbtn, '+ Queue MP3', 'and the queue button names it too (' + first.qbtn + ')');

    // pick M4A and hold the whole path: the button says so, the request carries it, and the queue row names it
    await p.evaluate(() => [...document.querySelectorAll('#dlCodecChips .chip')].find((b) => b.textContent.trim() === 'M4A').click());
    const picked = await p.evaluate(() => ({ btn: document.getElementById('dlMp3Btn').textContent.trim(), qbtn: document.getElementById('dlQMp3Btn').textContent.trim() }));
    assert.equal(picked.btn, 'Download M4A', 'the download button names the format that is picked (' + picked.btn + ')');
    assert.equal(picked.qbtn, '+ Queue M4A', 'and so does the queue button (' + picked.qbtn + ')');

    await p.evaluate(() => document.getElementById('dlMp3Btn').click());
    await p.waitForTimeout(800);
    const dl = posted.filter((b) => b.type === 'download');
    assert.equal(dl.length, 1, 'one download was asked for (' + dl.length + ')');
    assert.equal(dl[0].kind, 'mp3', 'it is the converted-audio kind (' + JSON.stringify(dl[0]) + ')');
    assert.equal(dl[0].codec, 'm4a', 'and it asks for the format that was picked (' + JSON.stringify(dl[0]) + ')');

    await p.evaluate(() => document.getElementById('dlQMp3Btn').click());
    await p.waitForTimeout(600);
    const queued = await p.evaluate(() => [...document.querySelectorAll('#dlQ .dl-q-item .l')].map((e) => e.textContent.trim()));
    assert.equal(queued.length, 1, 'the queue holds the row that was queued (' + JSON.stringify(queued) + ')');
    assert.ok(queued[0].startsWith('M4A - '), 'and the row names the format (' + JSON.stringify(queued) + ')');

    // a format the panel cannot name is not offered: flac is real on this ffmpeg, and the row must stay out of the way
    audio = ['mp3', 'flac'];
    await p.evaluate(() => { localStorage.removeItem('vp-dl-codec'); });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await askFormats();
    const second = await p.evaluate(() => ({
      chips: [...document.querySelectorAll('#dlCodecChips .chip')].map((b) => b.textContent.trim()),
      hidden: document.getElementById('dlCodecRow').hidden,
      btn: document.getElementById('dlMp3Btn').textContent.trim(),
    }));
    assert.deepEqual(second.chips, ['MP3'], 'only formats the panel can name are shown (' + JSON.stringify(second.chips) + ')');
    assert.equal(second.hidden, true, 'and with nothing beyond MP3 the row stays hidden');
    assert.equal(second.btn, 'Download MP3', 'the download is MP3, as it was before this round (' + second.btn + ')');
    assert.equal(healthAsked, 0, 'and the second load asks the server nothing either (' + healthAsked + ' health requests)');

    console.log('  formats ' + JSON.stringify(first.chips) + ' · download ' + JSON.stringify(dl[0]) + ' · queue ' + JSON.stringify(queued) + ' · unknown codec ' + JSON.stringify(second.chips) + ' · health requests ' + healthAsked);
    console.log('ok: the picked format is offered only where the server can make it, and it is the one the request asks for');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
