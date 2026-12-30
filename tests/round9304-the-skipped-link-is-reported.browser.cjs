// Round 9304: the skipped count reaches the person.
//
// Queue links pastes a batch and reports "Added 2 to the queue. Skipped 1 YouTube link(s)". That sentence went to
// the status line, and the queue took the line in the same tick (9061) as soon as anything was added - so the one
// fact a person cannot get anywhere else, that a pasted link was refused, was never painted. When the queue was
// already running the sentence was not written at all. The skip count now goes to a toast, which survives both.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/')) { const id = u.split('/').pop(); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track ' + id, formats: [{ kind: 'video', url: '/files/' + id, label: 'video' }], items: [] }, file: '/files/' + id, name: 'track-' + id + '.mp3' }) }); }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  // One link the downloader refuses and one it accepts: the batch starts, so the line is the queue's.
  await p.locator('#dlUrl').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ https://fixture.example/clip.mp4');
  await p.locator('#dlQAllBtn').click();
  await p.waitForFunction(() => /Skipped 1 YouTube link/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 8000 });
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlQ .dl-q-item').length), 1, 'the accepted link is the one row');
  assert.match(await p.evaluate(() => document.getElementById('dlStatus').textContent), /Downloading 1 \/ 1/, 'and the queue owns the line');
  console.log('PASS a refused link is reported even though the queue takes the line');
}).catch(error => { console.error(error); process.exitCode = 1; });
