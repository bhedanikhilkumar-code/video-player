// Round 12977 (worker 8): the Save link is the one control a person presses when a download has already gone wrong, and it
// took the app away when it did. The handler checked the file and the anchor then followed its own href, so a file the
// server had forgotten answered 404 with an HTML page and the browser navigated to it - while the row saying "Save link is
// no longer available" was written in a page already leaving. The check and the hidden iframe are the whole save; the
// anchor's default action is the hole the iframe exists to close.
// Both cases are asserted: a file that is there (the save goes through the iframe and the page stays) and a file that is
// gone (the row says so and the page still stays). The downloader's API is stubbed, and the file's disappearance is a 404
// on /files/.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const st = { n: 0, polled: new Map(), gone: false };
  await c.route(API + '/**', async (route) => {
    try { const req = route.request(), url = req.url(), m = req.method();
      if (m === 'POST' && /\/tasks$/.test(url)) { st.n++; return await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't' + st.n }) }); }
      if (m === 'GET' && /\/tasks\/t\d+$/.test(url)) { const id = url.split('/').pop(), k = (st.polled.get(id) || 0) + 1; st.polled.set(id, k);
        if (k < 2) return await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 50 }) });
        return await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, file: '/files/' + id + '.mp4', name: 'clip-' + id + '.mp4' }) }); }
      if (/\/files\//.test(url)) { if (st.gone) return await route.fulfill({ status: 404, contentType: 'text/html', body: '<h1>Not found</h1>' });
        return m === 'HEAD' ? await route.fulfill({ status: 204 }) : await route.fulfill({ status: 204 }); }
      return await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    } catch (e) { try { await route.continue(); } catch (e2) {} }
  });
  const read = () => p.evaluate(() => { const h = document.getElementById('dlStatus');
    const s = document.querySelector('#dlQ li .st');
    return { header: h ? h.textContent.trim() : null, rowState: s ? s.textContent.trim().slice(0, 80) : null,
      chips: [...document.querySelectorAll('#dlQ li button')].map(b => (b.textContent || '').trim()).filter(Boolean) }; });
  await p.setViewportSize({ width: 320, height: 568 });
  await boot(); await p.waitForTimeout(400);
  await p.evaluate(() => { try { localStorage.removeItem('vp-dl-queue.v1'); } catch (e) {} });
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200);
  const appUrl = p.url();
  await p.evaluate(() => { const d = document.getElementById('dl'); if (d) { const det = d.closest('details'); if (det) det.open = true; } });
  await p.waitForTimeout(250);
  await p.fill('#dlUrl', 'https://example.com/a.mp4'); await p.click('#dlQAllBtn');
  await p.waitForFunction(() => /Save/.test((document.querySelector('#dlQ li .st') || {}).textContent || ''), null, { timeout: 15000 });
  await p.waitForTimeout(400);

  // the file is there: the save goes through the hidden iframe and the page stays
  await p.click('#dlQ li .st a');
  await p.waitForTimeout(1500);
  assert.equal(p.url(), appUrl, 'clicking Save with the file present keeps the page (' + p.url() + ')');
  const present = await read();
  assert.ok(present.header, 'the card is still on the page after a Save with the file present (' + JSON.stringify(present) + ')');

  // the file is gone: the row must say so, and the page must still be the app
  st.gone = true;
  await p.click('#dlQ li .st a');
  await p.waitForTimeout(1800);
  assert.equal(p.url(), appUrl, 'clicking Save with the file gone keeps the page - the anchor must not follow its href (' + p.url() + ')');
  const gone = await read();
  assert.ok(gone.header, 'the card is still on the page after a Save with the file gone (' + JSON.stringify(gone) + ')');
  assert.match(gone.rowState || '', /no longer available/, 'the row says the save link is gone (' + JSON.stringify(gone) + ')');
  assert.ok((gone.chips || []).some(x => /Download again/.test(x)), 'the row offers Download again (' + JSON.stringify(gone.chips) + ')');
  // the automatic path: a queued row that finishes while its file is already gone. The app saves itself on completion,
  // and on main that save clicked a real anchor straight at the server's file, which replaced the page with its 404.
  st.gone = true; st.polled.clear();
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200);
  await p.evaluate(() => { try { localStorage.removeItem('vp-dl-queue.v1'); } catch (e) {} });
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200);
  await p.evaluate(() => { const d = document.getElementById('dl'); if (d) { const det = d.closest('details'); if (det) det.open = true; } });
  await p.waitForTimeout(250);
  await p.fill('#dlUrl', 'https://example.com/b.mp4'); await p.click('#dlQAllBtn');
  await p.waitForFunction(() => { const s2 = document.querySelector('#dlQ li .st'); return s2 && /Save|no longer/.test(s2.textContent); }, null, { timeout: 15000 });
  await p.waitForTimeout(1200);
  assert.equal(p.url(), appUrl, 'a queued row that saves itself with the file gone keeps the page (' + p.url() + ')');
  const auto = await read();
  assert.ok(auto.header, 'the card is still on the page after an automatic save with the file gone (' + JSON.stringify(auto) + ')');
  console.log('PASS the automatic save keeps the page too: row "' + auto.rowState + '"');

  console.log('PASS the Save link keeps the page in both cases: present -> "' + present.rowState + '", gone -> "' + gone.rowState + '" with ' + JSON.stringify(gone.chips));
});
