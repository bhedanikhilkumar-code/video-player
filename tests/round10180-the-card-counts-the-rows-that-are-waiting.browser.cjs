/* Round 10180 (w2): the card counted one download while a second row waited its turn.

   The card's line while the queue runs is queueLine9061's "Downloading <n> / <total>", written when a row starts.
   Queueing another row while one is running adds it to the list and repaints the list, but nothing rewrote the line -
   so the card kept saying "Downloading 1 / 1" while the list under it held two rows, the second reading "Waiting".

   Measured: a video queued and started on a held start request, then an MP3 of the same clip queued behind it. At 7 s
   and again at 63 s the card read "Downloading 1 / 1" and the list read "Video - Fixture clip / Downloading 0% / MP3
   192k - Fixture clip / Waiting". A person who queued two things was told the batch was one thing long, and the row
   underneath contradicted it.

   The card and the row already divide the work cleanly - the card says where in the list the queue is, the row says
   what that one download is doing - so the fix is only that the card's count is refreshed when a row joins a running
   queue. The row's own line is not touched here.

   What this test cannot see: a batch of more than two, or a row that fails and leaves the list. It drives the one case
   that was wrong - a row joining a running queue - and reads the two lines a person would see. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.route('**/tasks**', async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    // the queue's start request never answers: the first row is still waking while the second joins
  });
  await p.clock.install();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  const read = () => p.evaluate(() => ({
    status: document.getElementById('dlStatus').textContent.trim(),
    list: (document.getElementById('dlQ').innerText || '').split('\n').map(s => s.trim()).filter(Boolean),
  }));

  await p.locator('#dlQVideoBtn').click();
  await p.locator('#dlQMp3Btn').click();
  await p.clock.runFor(7000);
  const early = await read();
  assert.equal(early.list.length >= 4, true, 'both rows are in the list: ' + JSON.stringify(early.list));
  assert.equal(early.list.indexOf('Waiting') >= 0, true, 'the second row waits its turn: ' + JSON.stringify(early.list));
  assert.match(early.status, /Downloading 1 \/ 2/, 'the card counts both rows while the first runs, got: ' + early.status);

  await p.clock.runFor(56000);
  const late = await read();
  assert.match(late.status, /Downloading 1 \/ 2/, 'the count stays true while the first row is still waking, got: ' + late.status);

  assert.deepEqual(errors, []);
  console.log('PASS the card counts the rows that are waiting, not only the one that is running');
});
