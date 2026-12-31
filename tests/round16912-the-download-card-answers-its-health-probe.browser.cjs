/* Round 16912 (w29): the downloader card's own fixture answers the /health probe too.

   Round 10200 (w2): a batch of one said "1 downloads finished."

   queueResult9061 names a batch that finished with "{done} downloads finished." and special-cases only the failure
   side: one failed download gets "The download failed." rather than "All 1 downloads failed.", because that is not
   English. The success side never got the same treatment, so a single queued download that finished left the card
   reading "1 downloads finished." - a plural on a count of one, in all three languages, since the Hindi and Gujarati
   rows are written as plurals too.

   Measured by queuing one row and letting its task complete: the card read "1 downloads finished."

   The singular now has its own sentence, "The download finished.", with its Hindi and Gujarati rows in the same edit,
   and it is used when the batch is exactly one. Two or more still say the count.

   What this test cannot see: a batch of one that failed (that sentence already existed), or how the plural reads for
   counts above two. It drives the case that was wrong. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  // Round 16912 (w29): the card asks the downloader's /health before it looks a link up, and a route that only answers
  // /tasks leaves that probe to a network this box does not have - the card then says it could not reach the server and
  // #dlBox never opens (measured: 90 s hidden, while the page polled /tasks/i1 every 2.5 s and got nothing).
  await p.route('**/*', async (route) => {
    const full = new URL(route.request().url());
    if (full.host.indexOf('onrender') < 0) return route.continue();
    const u = full.pathname;
    if (u === '/health') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u === '/tasks/d1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/d1', name: 'clip.mp4' }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4' }, body: '' });
  });
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  await p.locator('#dlQVideoBtn').click();
  await p.waitForFunction(() => /finished|failed/i.test(document.getElementById('dlStatus').textContent), null, { timeout: 20000 });
  const line = await p.evaluate(() => document.getElementById('dlStatus').textContent.trim());
  assert.equal(/\b1 downloads\b/.test(line), false, 'a batch of one should not carry a plural, got: ' + line);
  assert.match(line, /^The download finished\.$/, 'a batch of one says one download finished, got: ' + line);
  assert.deepEqual(errors, []);
  console.log('PASS a batch of one says the download finished, not "1 downloads finished"');
});
