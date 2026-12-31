// GUARD-BUDGET: 180 s - one boot, one queued trimmed download to done, one reload, one chip press; measured ~50 s a pass
// and it runs twice (fine pointer, then the harness's coarse-pointer pass).
// Run: node tests/round17018-a-restored-row-asks-for-the-file-it-describes.browser.cjs
// Round 17018 (downloader): a finished row is kept in vp-dl-done.v1 and comes back after a reload. The store kept the row's
// file, name, title, kind, url, codec and quality, but not the request that made the file - no from/to, no format, no mux,
// no vformat, no tags. When the kept file had expired the row offered "Download again", and that chip re-posts the row's
// body: so a person who had asked for a 3 s cut, reloaded, and pressed Download again asked the server for the UNTRIMMED
// source, and the row still called the result by the same name. Measured before pinning: with the base tree the re-post
// body is {"type":"download","url":...,"kind":"video"} and the server answers with the whole clip.
//
// The guard holds the request, not the pixels: the row that comes back must ask for the file it describes.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'Clip', duration: 5, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 1080, width: 1920, fps: 30, tbr: 900, size: 2848208, note: '1080p', protocol: 'https' }], subtitles: {} } };
  const bytes = Buffer.from('M');
  let n = 0, fileGone = false, starts = [];
  await p.route(API + '/**', async (route) => {
    const req = route.request(), url = req.url(), method = req.method();
    if (method === 'POST' && url.endsWith('/tasks')) {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      starts.push(b);
      n++;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'dl-' + n }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    if (/\/tasks\/dl-\d+$/.test(url)) {
      const id = url.split('/').pop();
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, phase: 'download', file: '/files/' + id, name: 'clip.mp4', size: bytes.length, bytes: bytes.length }) });
    }
    if (/\/files\//.test(url)) {
      if (fileGone) return route.fulfill({ status: 404, contentType: 'text/html', body: 'gone' });
      return route.fulfill({ status: 200, contentType: 'video/mp4', body: bytes });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(800);
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#dlQ li')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()));

  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
  await p.locator('#dlUrl').fill('https://vimeo.com/151515151');
  await p.locator('#dlInfoBtn').click();
  for (let i = 0; i < 10; i++) { await p.waitForTimeout(700); const s = await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || ''); if (s && !/Checking|Waking|reading/i.test(s)) break; }
  // the cut the person asked for, then queue it
  await p.evaluate(() => { const f = document.getElementById('dlFrom'), t = document.getElementById('dlTo'); if (f) f.value = '0'; if (t) t.value = '3'; });
  await p.locator('#dlQVideoBtn').click({ force: true });
  for (let i = 0; i < 30; i++) { await p.waitForTimeout(500); const r = await rows(); if (r.some((t) => /Save/.test(t))) break; }
  const first = starts.filter((b) => b.type === 'download');
  assert.equal(first.length >= 1, true, 'premise: the queued row asked the server for a download: ' + JSON.stringify(starts));
  assert.equal(first[0].from, 0, 'premise: the queued request carried the range from: ' + JSON.stringify(first[0]));
  assert.equal(first[0].to, 3, 'premise: the queued request carried the range to: ' + JSON.stringify(first[0]));
  const stored = await p.evaluate(() => localStorage.getItem('vp-dl-done.v1'));
  assert.ok(stored && /"file"/.test(stored), 'premise: the finished row is in the store a reload reads: ' + JSON.stringify(stored));
  const kept = JSON.parse(stored).pop();
  assert.equal(kept.req && kept.req.from, 0, 'the store keeps the request that made the file (from): ' + JSON.stringify(kept));
  assert.equal(kept.req && kept.req.to, 3, 'the store keeps the request that made the file (to): ' + JSON.stringify(kept));
  assert.equal(kept.req && kept.req.type, 'download', 'and the type the server dispatches on: ' + JSON.stringify(kept));

  // the kept file has expired by the time the person comes back
  fileGone = true; starts = [];
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
  let chip = p.locator('#dlQ button[data-qkind="again"]');
  for (let i = 0; i < 20; i++) { await p.waitForTimeout(600); if (await chip.count()) break; }
  assert.equal(await chip.count(), 1, 'premise: the restored row offers Download again once its file is gone; rows=' + JSON.stringify(await rows()));
  // the card's own resume record would let the row adopt the old task instead of asking again. A person coming back to a
  // file the server has dropped has no live task to adopt, so the record goes - cleared here, after the reload has finished
  // writing it, because the resume writes it on load and a clear before that only puts it back.
  // One step inside the page: the row re-renders on every poll, so a locator click can land on a node the next paint has
  // already replaced. Measured in a landing's own run on a loaded box: the click did nothing and the row never asked.
  const pressed = await p.evaluate(() => {
    try { localStorage.removeItem('vp-dl-task.v1'); } catch (e) {}
    const b = document.querySelector('#dlQ button[data-qkind="again"]');
    if (b) b.click();
    return !!b;
  });
  assert.equal(pressed, true, 'the restored row\'s Download again is there to press');
  for (let i = 0; i < 30; i++) { await p.waitForTimeout(500); if (starts.some((b) => b.type === 'download')) break; }
  const again = starts.filter((b) => b.type === 'download');
  console.log('re-post body=' + JSON.stringify(again[0] || null));
  assert.ok(again.length >= 1, 'the restored row asks the server for the file again: ' + JSON.stringify(starts));
  assert.equal(again[0].from, 0, 'the row that describes a cut asks for the cut again (from): ' + JSON.stringify(again[0]));
  assert.equal(again[0].to, 3, 'the row that describes a cut asks for the cut again (to): ' + JSON.stringify(again[0]));
  console.log('PASS round17018: a restored row asks for the file it describes ' + JSON.stringify(again[0]));
}).catch((e) => { console.error(e.message ? e.message.split('\n')[0] : e); process.exitCode = 1; });
