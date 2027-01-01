// Guard (red-first): a download the reloaded page is finishing on its own credits its queue row when it lands, and the batch
// moves on. Measured on main 3ca662390: the card said "Done! Your download will start: x.mp3", every row stayed Waiting, and
// the next Start posted the finished link a second time.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';
const ONE = 'https://soundcloud.com/one', TWO = 'https://soundcloud.com/two';

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    let seq = 0; const starts = []; const st = { done: false };
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (u.startsWith(origin)) return route.continue();
      if (!u.startsWith(API)) return route.abort();
      const p = u.slice(API.length).split('?')[0];
      if (p === '/health') return route.fulfill({ status: 200, body: 'ok' });
      if (p === '/tasks' && route.request().method() === 'POST') {
        let body = null; try { body = route.request().postDataJSON(); } catch (e) {}
        seq++;
        if (body && body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i' + seq }) });
        starts.push(body && body.url);
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + seq }) });
      }
      if (/^\/tasks\/i\d+$/.test(p)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track', formats: [{ kind: 'video', url: '/files/x', label: 'video' }], items: [] }, file: '/files/x', name: 'x.mp3' }) });
      if (/^\/tasks\/d\d+$/.test(p)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(st.done ? { status: 'done', progress: 100, file: '/files/x', name: 'x.mp3' } : { status: 'running', progress: 40 }) });
      if (p.startsWith('/files/x')) return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'ID3' });
      return route.fulfill({ status: 404, body: '{}' });
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    await p.locator('#dlUrl').fill(ONE + '\n' + TWO + '\nhttps://soundcloud.com/three');
    await p.locator('#dlQAllBtn').click();
    await p.waitForFunction(() => /Downloading \d+%/.test((document.getElementById('dlQ') || {}).textContent || ''), null, { timeout: 20000 });
    await p.waitForFunction(() => { try { const r = JSON.parse(localStorage.getItem('vp-dl-task.v1') || 'null'); return !!(r && r.id); } catch (e) { return false; } }, null, { timeout: 15000 });
    const rec = JSON.parse(await p.evaluate(() => localStorage.getItem('vp-dl-task.v1') || 'null'));
    assert.ok(rec && rec.id, 'premise: the running row left a record (' + JSON.stringify(rec) + ')');

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(2500);
    assert.match(await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || ''), /Finishing the download you started/i, 'premise: the reloaded card picked the task up');

    // the download lands on its own - no press, the person is just watching
    st.done = true;
    await p.waitForTimeout(9000);
    const after = await p.evaluate(() => ({
      rows: Array.from(document.querySelectorAll('#dlQ li')).map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120)),
      status: (document.getElementById('dlStatus') || {}).textContent || '',
    }));
    assert.ok(starts.indexOf(TWO) >= 0, 'the batch moved on to the next link by itself: ' + JSON.stringify(starts));
    assert.equal(starts.filter((x) => x === ONE).length, 1, 'the finished link is posted once, never again: ' + JSON.stringify(starts));
    assert.equal(after.rows.filter((t) => /Waiting/.test(t)).length, 0, 'no row is left saying Waiting for a download that already landed: ' + JSON.stringify(after.rows));
    assert.doesNotMatch(after.status, /^Done! Your download will start/, 'the card does not say Done while the queue still holds rows: ' + JSON.stringify(after.status));
    console.log('PASS a download the reloaded page finished credits its queue row and the batch moves on');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
