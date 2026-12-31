/* Round 10190 (w2): the card's count grew with the list and never shrank.

   Round 10180 made the card's "Downloading <n> / <total>" line a fact about the list, so a row joining a running queue
   is counted. The other half of that fact is a row leaving it: removing a waiting row while the queue runs repaints the
   list and leaves the count where it was.

   Measured: a video queued and started on a held start request, then two MP3 rows behind it - the card read
   "Downloading 1 / 3", which is right. Removing one waiting row left the list at two rows and the card still reading
   "Downloading 1 / 3". A person who removed a row was told the batch was one longer than it is.

   The same line is now rewritten when the list shrinks, and when a finished row is put back with Download again.

   What this test cannot see: a row removed after the queue has drained, or the batch result sentences. It drives the
   case that was wrong - a waiting row removed while another runs. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  // Round 16934 (w29): the card's route comes from tests/fixtures/dl-route.cjs - it answers the downloader's /health
  // probe too, which a **/tasks**-only route left to a network the test box does not have.
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    // the queue's start request never answers: the first row keeps the queue running while rows come and go
  });
  await p.clock.install();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  const status = () => p.evaluate(() => document.getElementById('dlStatus').textContent.trim());

  await p.locator('#dlQVideoBtn').click();
  await p.locator('#dlQMp3Btn').click();
  await p.locator('#dlQMp3Btn').click();
  await p.clock.runFor(1000);
  assert.match(await status(), /Downloading 1 \/ 3/, 'three rows are counted, got: ' + (await status()));

  // The running row has no remove chip; the waiting ones do. Remove the last one.
  await p.locator('#dlQ button.chip').last().click();
  await p.clock.runFor(1000);
  const after = await status();
  assert.match(after, /Downloading 1 \/ 2/, 'the count shrinks with the list, got: ' + after);

  assert.deepEqual(errors, []);
  console.log('PASS the card counts the rows that are there, growing and shrinking with the list');
});
