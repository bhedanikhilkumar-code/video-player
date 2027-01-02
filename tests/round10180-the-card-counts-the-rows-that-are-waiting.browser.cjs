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
  // Round 10180 (w29): the card's route comes from tests/fixtures/dl-route.cjs - it answers the downloader's /health probe too.
  const held = {};
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    // the queue's start request is held until the test lets it through: the first row is still waking while the
    // second joins
    if (u.indexOf('/tasks/') === 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 40 }) });
    (held.starts = held.starts || []).push(route);
  });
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
  // Real time, not a fake clock: the card's waking line is a timer, and under a fake clock the row's wake flag did
  // not clear when real progress arrived (measured: the card stayed on the waking line 30 s of fake time after both
  // start requests were answered).
  await p.waitForTimeout(7000);
  const early = await read();
  assert.equal(early.list.length >= 4, true, 'both rows are in the list: ' + JSON.stringify(early.list));
  assert.equal(early.list.indexOf('Waiting') >= 0, true, 'the second row waits its turn: ' + JSON.stringify(early.list));
  // Round 10180 (w29): while the first row is waking the card says so - a count of rows that are not downloading reads
  // as if one were (round 14610 made the running row's waking sentence take the line).
  assert.match(early.status, /up to a minute/, 'while the first row is waking the card says so, got: ' + early.status);
  assert.ok(!/Downloading 1 \/ 2/.test(early.status), 'and it does not count rows that are not downloading, got: ' + early.status);

  assert.ok(held.starts && held.starts.length, 'the queue start requests should have been held');
  for (let i = 0; i < held.starts.length; i++) {
    try { await held.starts[i].fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + (i + 1) }) }); } catch (e) {}
  }
  let late = early;
  for (let i = 0; i < 10; i++) {
    await p.waitForTimeout(1000);
    late = await read();
    if (/Downloading 1 \/ 2/.test(late.status)) break;
  }
  assert.match(late.status, /Downloading 1 \/ 2/, 'once the first row is downloading the card counts both rows, got: ' + late.status);

  assert.deepEqual(errors, []);
  console.log('PASS the card says the waking line while it wakes and counts both rows once one is downloading');
});
