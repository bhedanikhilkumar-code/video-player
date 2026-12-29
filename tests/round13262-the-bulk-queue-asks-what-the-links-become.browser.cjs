// Round 13262 (downloader): the bulk queue asks what the pasted links should become, and the old checkbox's choice is not lost.
//
// The bulk path had one checkbox - "Queue links as MP3 only" - which is one special case of the choice a person with twenty
// links makes once. It is a select offering the four kinds the card already has. This holds three things: each kind picked
// reaches the queued request; the checkbox is gone rather than sitting beside it; and a device carrying the old checkbox's saved
// value comes back as the kind it chose - "1" as MP3, "0" as Video, nothing as the default.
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
  const boot = async () => { await p.goto(origin + '/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); };
  const state = () => p.evaluate(() => {
    const sel = document.getElementById('dlBulkKind');
    return { exists: !!sel, value: sel ? sel.value : null, options: sel ? [...sel.options].map((o) => o.value + '=' + o.textContent.trim()) : [], checkbox: !!document.getElementById('dlBulkMp3') };
  });
  const queueOne = async (kind) => {
    // a batch already queued keeps running; clear it and wait for the list to empty, or the request counted here is an older
    // item with the kind it was built with
    await p.evaluate(() => { const c = document.getElementById('dlQClear'); if (c) c.click(); });
    await p.waitForFunction(() => document.querySelectorAll('#dlQ .dl-q-item').length === 0, null, { timeout: 15000 }).catch((e) => { throw new Error('round13262-the-bulk-queue-asks-what-the-links-become: the download queue never emptied within its timeout - the state this guard reads below is the queue itself, so a timeout here is the finding, not a slow box: ' + e.message); });
    posted.length = 0;
    await p.evaluate((k) => { const sel = document.getElementById('dlBulkKind'); sel.value = k; sel.dispatchEvent(new Event('change', { bubbles: true })); }, kind);
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example.com/one'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlQAllBtn').click());
    for (let i = 0; i < 40 && posted.filter((b) => b.type === 'download').length < 1; i++) await p.waitForTimeout(250);
    const dl = posted.filter((b) => b.type === 'download');
    assert.equal(dl.length, 1, 'one link was queued as ' + kind + ' (' + dl.length + ')');
    return dl[0].kind;
  };
  try {
    // no stored choice at all: the default, and the checkbox is gone
    await boot();
    const fresh = await state();
    assert.equal(fresh.exists, true, 'the bulk path offers a "queue as" choice');
    assert.equal(fresh.checkbox, false, 'and the old checkbox is gone, not kept beside it');
    assert.equal(fresh.value, 'video', 'a device with no saved choice starts at Video (' + fresh.value + ')');
    assert.deepEqual(fresh.options.map((o) => o.split('=')[0]), ['video', 'mp3', 'audio', 'muted'], 'the four kinds the card has (' + JSON.stringify(fresh.options) + ')');

    for (const k of ['video', 'mp3', 'audio', 'muted']) {
      const got = await queueOne(k);
      assert.equal(got, k, 'a pasted link is queued as ' + k + ' (' + got + ')');
    }

    // the old checkbox's saved value migrates: "1" -> MP3
    await p.evaluate(() => { localStorage.removeItem('vp-dl-bulkkind'); localStorage.setItem('vp-dl-mp3', '1'); });
    await boot();
    const one = await state();
    assert.equal(one.value, 'mp3', 'a device that had "Queue links as MP3 only" comes back as MP3 (' + one.value + ')');
    assert.equal(await queueOne('mp3'), 'mp3', 'and its pasted links are queued as MP3');

    // "0" -> Video
    await p.evaluate(() => { localStorage.removeItem('vp-dl-bulkkind'); localStorage.setItem('vp-dl-mp3', '0'); });
    await boot();
    const zero = await state();
    assert.equal(zero.value, 'video', 'a device that had it unticked comes back as Video (' + zero.value + ')');

    // and the new choice is kept on the device
    await queueOne('muted');
    const kept = await p.evaluate(() => localStorage.getItem('vp-dl-bulkkind'));
    await boot();
    const after = await state();
    assert.equal(kept, 'muted', 'the choice is kept on the device (' + kept + ')');
    assert.equal(after.value, 'muted', 'and the select comes back on it after a reload (' + after.value + ')');

    console.log('  options ' + JSON.stringify(fresh.options) + ' · default ' + fresh.value + ' · old "1" -> ' + one.value + ' · old "0" -> ' + zero.value + ' · kept ' + kept);
    console.log('ok: the bulk queue asks what the links should become, every kind reaches the request, and the old checkbox choice is carried over');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
