// Round 9302: the retry chip's count is seen, not written and erased.
//
// "Retrying 5 failed downloads." went to the status line, and qNext handed that line to the queue in the same
// tick (9061), so the sentence was never painted: the person tapped Retry failed and saw the line jump to
// "Downloading 1 / 5" with no word about how many rows the tap had picked up. The count now goes to a toast,
// which the queue taking the line cannot erase.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0, posts = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    // The first two download posts fail, so both rows come back as errors and the retry chip has two to take; the
    // retried attempts then hang, so the queue is still running when the line is read.
    if (u === '/tasks') {
      const info = body && body.type === 'info';
      if (info) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i' + (++n) }) });
      posts++;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(posts <= 2 ? { error: { code: 'extract_failed' } } : { id: 'd' + posts }) });
    }
    /* The bulk press opens each link before it queues the row (round 13968), so the lookup has to answer: a lookup left running
       keeps the batch inside its own thirty-second wait and no row is ever queued. The download attempts hang on purpose - that
       is what keeps the queue running when the line is read. */
    if (/^\/tasks\/i\d+$/.test(u)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track', formats: [{ kind: 'video', url: '/files/x', label: 'video' }], items: [] }, file: '/files/x', name: 'x.mp3' }) });
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 10 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  await p.locator('#dlUrl').fill('https://fixture.example/one.mp4 https://fixture.example/two.mp4');
  await p.locator('#dlQAllBtn').click();
  await p.locator('#dlQRetry').waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlQ .dl-q-item').length), 2, 'both rows are there');

  await p.locator('#dlQRetry').click();
  await p.waitForFunction(() => /Retrying 2 failed downloads/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 8000 });
  assert.match(await p.evaluate(() => document.getElementById('dlStatus').textContent), /Downloading 1 \/ 2/, 'and the queue line still says where it is');
  console.log('PASS the retry chip says how many rows it took, and the queue line keeps the position');
}).catch(error => { console.error(error); process.exitCode = 1; });
