/* Round 10160 (w2): the queue row said it was downloading while the free server was still asleep.

   Round 10130 fixed the card's Download button, which named a download before its start request had been answered.
   The queue row is the same sentence one layer down: qNext marks the row "running" and its text is written only by
   the progress callback, so until the start request comes back the row reads "Downloading 0%".

   Measured with a start request that never answers, the way a sleeping server behaves: at 0 s, at 7 s and at 63 s the
   row read "Downloading 0%" and the card's own line read "Downloading 1 / 1". A person who queued a download on a cold
   server was told it was running when nothing had been asked for yet - and unlike the card, the row had no waking line
   at all, because its onWake only fires after a failed start request.

   The row now arms the card's own two lines as plain text - six seconds "Waking up the free server. This can take up to
   a minute, please wait.", sixty "Still waking the free server - this is taking longer than a minute." - and clears
   them at the first progress report, so "Downloading N%" takes the row back and keeps it.

   What this test cannot see: how long the real server takes to wake, or whether the person watches the row. It drives
   the slowest case the queue has, then lets the task start, which is the case where the waking lines must get out of
   the way of the real progress line. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const held = { start: null };
  // Round 17426 (w29): the card's route comes from tests/fixtures/dl-route.cjs - it answers the downloader's /health probe too.
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u === '/tasks/d1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 40 }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    // the queue's own start request: held until the test lets it through
    held.start = route;
  });
  await p.clock.install();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  // The row's status line is the last line of the row: the title comes first, then what the row is doing.
  // Round 17426 (w29): the row now draws a Cancel chip under its status line, so "the last line of the row" was the
  // chip's own label ("Cancel") and not what the row was doing. The chip labels are skipped.
  const CHIP = /^(Cancel|Retry|Save|Clear|x|Check again)$/;
  const row = () => p.evaluate((chipSrc) => {
    const chip = new RegExp(chipSrc);
    const q = document.getElementById('dlQ');
    const lines = (q.innerText || '').split('\n').map(s => s.trim()).filter(Boolean).filter((s) => !chip.test(s));
    return lines.length ? lines[lines.length - 1] : '';
  }, CHIP.source);

  // Queueing a download with nothing running starts it at once, so the start request goes out on this click.
  await p.locator('#dlQVideoBtn').click();
  // Round 17388 (w13): the `|| true` made this true whatever the row did, so the one line about the start request
// could not fail.
assert.ok(held.start, 'the queue start request goes out on its own: ' + JSON.stringify(held));
  await p.clock.runFor(7000);
  const early = await row();
  assert.match(early, /up to a minute/, 'at about 7 seconds the queue row should say the server is being woken, got: ' + early);

  await p.clock.runFor(56000);
  const late = await row();
  assert.ok(!/up to a minute/.test(late), 'at about 63 seconds the queue row still promises a minute: ' + late);
  assert.match(late, /taking longer than a minute/, 'the row after the minute should say the wait is longer, got: ' + late);

  // The server answers, the task starts and reports progress: the waking lines must give the row back.
  assert.ok(held.start, 'the queue start request should have been made');
  await held.start.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
  const until = async (re, ms) => {
    const end = Date.now() + ms;
    let last = '';
    while (Date.now() < end) {
      last = await row();
      if (re.test(last)) return last;
      await new Promise(r => setTimeout(r, 200));
    }
    return last;
  };
  const moving = await until(/Downloading 40%/, 15000);
  assert.match(moving, /Downloading 40%/, 'real progress should put the row back, got: ' + moving);
  await p.clock.runFor(70000);
  const settled = await row();
  assert.match(settled, /Downloading 40%/, 'the waking lines should not come back over a running row, got: ' + settled);

  assert.deepEqual(errors, []);
  console.log('PASS the queue row says the server is being woken, and gives the row back when it is');
});
