// Round 9665 (w2): round 3204's rule - a caption file made of "<" characters must not freeze the page - is
// still true and still worth guarding, but its test stopped testing it. The test read the caption parser out of
// index.html by its exact first line, and that line grew a dropped-cue count in round 9622, so the test found
// nothing, threw, and reported the parser as broken. Then the parser grew to more than one line, which the
// one-line extraction could not survive either.
//
// So the rule is checked where a person meets it: the file is handed to the app's own caption reader and has to
// come back, with the small case still reading correctly through the same path.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  const notice = () => p.evaluate(() => (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim());
  // The reader reads the file the person picked, so the target is the device file.
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  const lines = () => p.evaluate(() => [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()).slice(0, 4));

  // The small case first, through the same file input: a known tag is stripped, the words stay.
  await p.locator('#trFile261').setInputFiles({
    name: 'tags.vtt', mimeType: 'text/vtt',
    buffer: Buffer.from('WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<i>Hi</i> there\n')
  });
  await p.waitForTimeout(900);
  const rows = await lines();
  assert.ok(rows.some((r) => /Hi there/.test(r)), 'a cue with a known tag still reads as its words (' + JSON.stringify(rows) + ')');

  // The flood: 300,000 "<" characters with no ">" anywhere. Round 3204 measured this at about 30 s before the fix.
  const flood = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n' + '<'.repeat(300000) + '\n';
  const t0 = Date.now();
  await p.locator('#trFile261').setInputFiles({ name: 'flood.vtt', mimeType: 'text/vtt', buffer: Buffer.from(flood) });
  // The flood is one cue whose text is the "<" run, so the reader answers with a row rather than a notice: wait
  // for the file to be read, which is what the old test measured.
  await p.waitForFunction(() => {
    const n = document.getElementById('trName261');
    const rows = [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).length;
    return n && /flood\.vtt/.test(n.textContent || '') && rows > 0;
  }, null, { timeout: 15000 });
  const ms = Date.now() - t0;
  assert.ok(ms < 8000, 'a caption file of 300,000 "<" characters is parsed and reported in bounded time (' + ms + ' ms)');
  const floodRows = await lines();
  assert.ok(floodRows.length === 1, 'the flood stays one cue, not thousands (' + floodRows.length + ')');

  // The page is still answering after the flood: a real file loads and reads.
  await p.locator('#trFile261').setInputFiles({
    name: 'after.vtt', mimeType: 'text/vtt',
    buffer: Buffer.from('WEBVTT\n\n00:00:03.000 --> 00:00:04.000\nStill here\n')
  });
  await p.waitForTimeout(900);
  const after = await lines();
  assert.ok(after.some((r) => /Still here/.test(r)), 'and the page still reads a file after the flood (' + JSON.stringify(after) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a caption flood parses in bounded time (' + ms + ' ms), and the reader keeps working');
}).catch((e) => { console.error(e); process.exitCode = 1; });
