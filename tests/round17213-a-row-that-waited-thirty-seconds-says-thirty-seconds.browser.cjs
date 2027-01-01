// GUARD-BUDGET: 75 s - one boot, one pasted link whose lookup never answers, the batch's own 30 s deadline, one download
// that finishes; measured ~34 s a pass, and it runs twice (fine pointer, then the harness's coarse-pointer pass).
// Run: node tests/roundKITBULK-a-row-that-waited-thirty-seconds-does-not-claim-a-minute.browser.cjs
//
// Round KITBULK (downloader): the batch's own deadline is thirty seconds (app-2 bulkNext13968), and the row it queued at that
// deadline carried the card's SIXTY-second sentence - "Still waking the free server - this is taking longer than a minute."
// Measured on the base at 2026-01-01 00:51 IST with a lookup that never answers: at 30.6 s the row read "Video - vimeo.com
// Downloading 0% Still waking the free server - this is taking longer than a minute." and the card, for the same state, was
// still saying "Waking up the free server. This can take up to a minute, please wait." At 00:53 the same run with the
// download answered done read "Save ... Still waking the free server - this is taking longer than a minute. x": a finished
// row, whose server had answered, claiming a server that was still waking and a minute that had not passed.
//
// The guard holds the words, not the pixels: after the deadline the row says what happened in thirty seconds, and it does
// not say either of the two false things - "longer than a minute", or that the server is still waking.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const bytes = Buffer.from('M');
  let dl = 0;
  await p.route(API + '/**', async (route) => {
    const req = route.request(), url = req.url(), method = req.method();
    if (method === 'POST' && url.endsWith('/tasks')) {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      /* the lookup never answers: this is the state the batch's thirty-second deadline exists for */
      if (b.type === 'info') return;
      dl++;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'dl-' + dl }) });
    }
    if (/\/tasks\/dl-\d+$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, phase: 'download', file: '/files/x', name: 'clip.mp4', size: bytes.length, bytes: bytes.length }) });
    if (/\/files\//.test(url)) return route.fulfill({ status: 200, contentType: 'video/mp4', body: bytes });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(700);
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#dlQ li')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()));
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
  await p.locator('#dlUrl').fill('https://vimeo.com/151515151');
  const t0 = Date.now();
  await p.locator('#dlQAllBtn').click({ force: true });
  let afterDeadline = '';
  for (let i = 0; i < 90; i++) {
    await p.waitForTimeout(500);
    const r = await rows();
    if (r.length) { afterDeadline = r.join(' | '); break; }
    if (Date.now() - t0 > 50000) break;
  }
  assert.ok(afterDeadline, 'premise: the batch queued a row at its own thirty-second deadline: ' + JSON.stringify(afterDeadline));
  assert.equal(/longer than a minute/.test(afterDeadline), false, 'a row queued after thirty seconds does not claim a minute has passed: ' + afterDeadline);
  assert.equal(/still waking the free server/i.test(afterDeadline), false, 'and it does not claim the server is still waking: ' + afterDeadline);
  assert.equal(/thirty seconds/.test(afterDeadline), true, 'it says how long it really waited, and what that means: ' + afterDeadline);
  /* the row's words must stay true when the download it started finishes: the flag used to outlive the answer */
  let finished = '';
  for (let i = 0; i < 40; i++) {
    await p.waitForTimeout(500);
    const r = await rows();
    if (r.length && /Save/.test(r.join(' '))) { finished = r.join(' | '); break; }
  }
  assert.ok(finished, 'premise: the download the row started finished and offered Save: ' + JSON.stringify(await rows()));
  assert.equal(/still waking the free server/i.test(finished), false, 'a finished row does not claim the server is still waking: ' + finished);
  assert.equal(/longer than a minute/.test(finished), false, 'nor that a minute passed: ' + finished);
  console.log('PASS a row queued after thirty seconds says thirty seconds, and stays true when its download finishes');
});
