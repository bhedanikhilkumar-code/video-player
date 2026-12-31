// Guard (red-first): the Cancel chip on a download the reloaded page is finishing stops the resume poll, so the card stops
// saying it is finishing and nothing asks for the task the person just cancelled. Measured on main: the DELETE went out, the
// error line said "You cancelled this download.", and the status line still said "Finishing ... 40%" with the poll running on.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';
const ONE = 'https://soundcloud.com/one';

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    let seq = 0; const reqs = [];
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (u.startsWith(origin)) return route.continue();
      if (!u.startsWith(API)) return route.abort();
      const p = u.slice(API.length).split('?')[0];
      reqs.push(route.request().method() + ' ' + p);
      if (p === '/health') return route.fulfill({ status: 200, body: 'ok' });
      if (p === '/tasks' && route.request().method() === 'POST') {
        let body = null; try { body = route.request().postDataJSON(); } catch (e) {}
        seq++;
        if (body && body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i' + seq }) });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + seq }) });
      }
      if (/^\/tasks\/i\d+$/.test(p)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track', formats: [{ kind: 'video', url: '/files/x', label: 'video' }], items: [] }, file: '/files/x', name: 'x.mp3' }) });
      if (/^\/tasks\/d\d+$/.test(p)) {
        if (route.request().method() === 'DELETE') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"cancelled"}' });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 40 }) });
      }
      if (p.startsWith('/files/x')) return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'ID3' });
      return route.fulfill({ status: 404, body: '{}' });
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    await p.locator('#dlUrl').fill(ONE + '\nhttps://soundcloud.com/two\nhttps://soundcloud.com/three');
    await p.locator('#dlQAllBtn').click();
    await p.waitForFunction(() => /Downloading \d+%/.test((document.getElementById('dlQ') || {}).textContent || ''), null, { timeout: 20000 });
    await p.waitForFunction(() => { try { const r = JSON.parse(localStorage.getItem('vp-dl-task.v1') || 'null'); return !!(r && r.id); } catch (e) { return false; } }, null, { timeout: 15000 });
    const rec = JSON.parse(await p.evaluate(() => localStorage.getItem('vp-dl-task.v1') || 'null'));
    assert.ok(rec && rec.id, 'premise: the running row left a record (' + JSON.stringify(rec) + ')');

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForFunction(() => /Finishing the download you started/i.test((document.getElementById('dlStatus') || {}).textContent || ''), null, { timeout: 20000 });
    const chip = p.locator('#dlCancel14017');
    assert.equal(await chip.isVisible(), true, 'premise: the card offers Cancel while it finishes the download');

    reqs.length = 0;
    await chip.click();
    await p.waitForTimeout(7000);
    const after = await p.evaluate(() => ({
      status: (document.getElementById('dlStatus') || {}).textContent || '',
      err: (document.getElementById('dlError') || {}).textContent || '',
      rows: Array.from(document.querySelectorAll('#dlQ li')).map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)),
    }));
    assert.ok(reqs.some((x) => x === 'DELETE /tasks/' + rec.id), 'the cancel reached the server: ' + JSON.stringify(reqs.slice(0, 6)));
    assert.match(after.err, /cancelled this download/i, 'the card says the download was cancelled: ' + JSON.stringify(after.err));
    const afterCancel = reqs.slice(reqs.indexOf('DELETE /tasks/' + rec.id) + 1);
    assert.deepEqual(afterCancel.filter((x) => x.indexOf('/tasks/' + rec.id) >= 0), [], 'nothing asks for the cancelled task after the cancel: ' + JSON.stringify(afterCancel));
    assert.doesNotMatch(after.status, /Finishing/i, 'the line does not still say it is finishing a cancelled download: ' + JSON.stringify(after.status));
    assert.equal(after.rows.filter((t) => /Waiting/.test(t)).length, 3, 'a cancel stops the batch, so the rows stay waiting: ' + JSON.stringify(after.rows));
    console.log('PASS cancelling the download a reloaded page is finishing stops the poll and the line');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
