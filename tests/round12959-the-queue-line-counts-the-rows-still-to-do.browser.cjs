// Round 12959 (worker 8): the download card's line and its rows are two counts of the same batch, and they disagreed. With
// one row finished and the next still downloading, the line read "Downloading 2 / 2" over a row that said 40% - the header
// claimed the batch was on its last item while an item was still downloading. queuePos9061 counted the running row's index
// in the whole list, finished and failed rows included, for its "at".
// The downloader's own API is stubbed here, because these states need a server: POST /tasks answers an id, GET /tasks/<id>
// answers running and then done, and /files/ answers 204 - a real body makes the app's own save click navigate the page to
// the file, and every read after that is a new document with no #dlStatus in it.
// The assertions are the whole sentence, not the two numbers: the defect is what a person reads.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  let n = 0; const polled = new Map();
  await c.route(API + '/**', async (route) => {
    try {
      const req = route.request(), url = req.url(), m = req.method();
      if (m === 'POST' && /\/tasks$/.test(url)) { n++; return await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't' + n }) }); }
      if (m === 'GET' && /\/tasks\/t\d+$/.test(url)) {
        const id = url.split('/').pop(), k = (polled.get(id) || 0) + 1; polled.set(id, k);
        const slow = (id === 't2' || id === 't4');
        if (k < (slow ? 9 : 2)) return await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 40 }) });
        return await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, file: '/files/' + id + '.mp4', name: id + '.mp4' }) });
      }
      if (m === 'HEAD') return await route.fulfill({ status: 204 });
      if (/\/files\//.test(url)) return await route.fulfill({ status: 204 });
      if (/\/health/.test(url)) return await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return await route.continue();
    } catch (e) { try { await route.continue(); } catch (e2) {} }
  });
  const read = () => p.evaluate(() => {
    const st = document.getElementById('dlStatus');
    const rows = [...document.querySelectorAll('#dlQ li')].map(li => { const s = li.querySelector('.st'); return s ? s.textContent.trim() : null; });
    return { header: st ? st.textContent.trim() : null, rows };
  });
  const queue = async (urls) => { for (const u of urls) { await p.fill('#dlUrl', u); await p.click('#dlQAllBtn'); await p.waitForTimeout(350); } };
  await p.setViewportSize({ width: 320, height: 568 });
  await boot(); await p.waitForTimeout(400);
  await p.evaluate(() => { try { localStorage.removeItem('vp-dl-queue.v1'); } catch (e) {} });
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200);
  await p.evaluate(() => { const d = document.getElementById('dl'); if (d) { const det = d.closest('details'); if (det) det.open = true; } });
  await p.waitForTimeout(300);

  // 10180's case, first: a row joins a running queue and the line must grow with the list, no row finished yet
  await queue(['https://example.com/a.mp4']);
  await p.waitForTimeout(300);
  await queue(['https://example.com/b.mp4']);
  await p.waitForTimeout(600);
  const both = await read();
  assert.equal(both.header, 'Downloading 1 / 2', '10180 holds: a waiting row counts in the line (read "' + both.header + '" over ' + JSON.stringify(both.rows) + ')');

  // state A: the first row finishes while the second is still downloading
  await p.waitForFunction(() => { const s = [...document.querySelectorAll('#dlQ li .st')]; return s.length > 1 && /Save/.test(s[0].textContent) && /%/.test(s[1].textContent); }, null, { timeout: 20000 });
  const a = await read();
  assert.equal(a.header, 'Downloading 1 / 2', 'with one row finished and the next downloading the line counts what is left (read "' + a.header + '" over ' + JSON.stringify(a.rows) + ')');
  assert.match(a.rows[1], /40%/, 'the second row is still downloading in state A (' + JSON.stringify(a.rows) + ')');

  // state B: the finished row is removed while the other runs, and the total follows the list down, never up
  await p.evaluate(() => { const li = document.querySelector('#dlQ li'); const x = li && li.querySelector('button[aria-label]'); if (x) x.click(); });
  await p.waitForTimeout(900);
  const b = await read();
  assert.equal(b.rows.length, 1, 'the finished row is gone in state B (' + JSON.stringify(b.rows) + ')');
  assert.equal(b.header, 'Downloading 1 / 1', 'after removing a finished row the line counts the one still downloading (read "' + b.header + '" over ' + JSON.stringify(b.rows) + ')');
  assert.ok(Number(b.header.split('/')[1]) <= Number(a.header.split('/')[1]), 'the total never moves up when a row is removed (' + a.header + ' then ' + b.header + ')');
  console.log('PASS the queue line counts the rows still to do: 10180 "' + both.header + '", A "' + a.header + '" over ' + JSON.stringify(a.rows) + ', B "' + b.header + '" over ' + JSON.stringify(b.rows));
});
