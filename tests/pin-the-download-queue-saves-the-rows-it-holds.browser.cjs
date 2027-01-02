/* Pin (w19): "Save as text file" on the download card writes the queue it holds.

   The queue's own save chip is only offered once something is queued (qTxtRender hides it on an empty Q), so the empty
   case answers on #dlError and is covered by its own probe. This pins the branch a person actually reaches: two rows in
   the queue, one video and one MP3, and the file that comes out of the chip.

   The writer builds each row as "<n>. <title> (<tags>)\n<url>", where the tags are "MP3" for an MP3 body and then the
   row's own state - "Waiting", a percentage while running, "Done" or "Failed" - and the whole file ends with a newline.
   The app's line afterwards is "Download queue saved as a text file": it names what was saved and claims no count, so
   this guard asserts the file's rows against the queue the page is showing rather than against a number in the line.

   What this cannot see: a row that finishes or fails inside the window (the fixture holds every start request, so the
   rows stay where they are), and a batch longer than two. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const held = {};
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x' } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u.indexOf('/tasks/') === 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 40 }) });
    (held.starts = held.starts || []).push(route);
  });
  if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });

  // Premise: with nothing queued the chip is not offered at all.
  assert.equal(await p.locator('#dlQTxtBtn').isVisible(), false, 'premise: the save chip must stay hidden while the queue is empty');

  await p.locator('#dlQVideoBtn').click();
  await p.locator('#dlQMp3Btn').click();
  await p.locator('#dlQTxtBtn').waitFor({ state: 'visible', timeout: 20000 });

  const dlP = p.waitForEvent('download', { timeout: 20000 });
  await p.locator('#dlQTxtBtn').click();
  const dl = await dlP;
  const text = require('node:fs').readFileSync(await dl.path(), 'utf8');

  assert.equal(dl.suggestedFilename(), 'video-player-downloads.txt', 'the chip must name its file video-player-downloads.txt, it was "' + dl.suggestedFilename() + '"');

  const lines = text.split('\n');
  const rows = lines.filter((l) => /^\d+\. /.test(l));
  const urls = lines.filter((l) => /^https?:\/\//.test(l));
  assert.equal(rows.length, 2, 'the file must hold one numbered row per queued download, it held ' + rows.length + ': ' + JSON.stringify(text));
  assert.equal(urls.length, 2, 'each row must carry its own link, the file held ' + urls.length + ': ' + JSON.stringify(text));
  assert.match(rows[0], /^\d+\. .+\([^)]+\)$/, 'the first row must name its download and its state, it read "' + rows[0] + '"');
  assert.ok(!/MP3/.test(rows[0]), 'the video row must not be marked MP3, it read "' + rows[0] + '"');
  assert.match(rows[1], /\(MP3, [^)]+\)$/, 'the MP3 row must say MP3 and its state, it read "' + rows[1] + '"');
  assert.match(rows[0], /Fixture clip/, 'the row must carry the title the card showed, it read "' + rows[0] + '"');
  assert.equal(rows[0].replace(/^\d+\. /, ''), 'Fixture clip (' + rows[0].match(/\(([^)]+)\)$/)[1] + ')', 'the row reads "<n>. <title> (<state>)", it read "' + rows[0] + '"');
  assert.ok(urls.every((u) => u === 'https://fixture.example/clip.mp4'), 'both rows must carry the queued link, they were ' + JSON.stringify(urls));
  assert.equal(text.slice(-1), '\n', 'the file must end with a newline, it ended with ' + JSON.stringify(text.slice(-3)));

  const said = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').trim());
  assert.equal(said, 'Download queue saved as a text file', 'the app must say what it saved, it said "' + said + '"');

  assert.deepEqual(errors, []);
  console.log('PASS the queue save writes one row per download with its marker, its state and its link');
});
