// Round 9400: unloading the file takes its name off the listening card.
//
// Round 9399 made the card name the file that is playing. Unloading it - the selection row's Remove, which stops playback
// and clears the source - left the card naming a file that was no longer open. The empty sentence comes back with it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const line = () => p.evaluate(() => (document.getElementById('backgroundVideo') || {}).textContent.replace(/\s+/g, ' ').trim());

  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1500);
  assert.match(await line(), /Your file: round9218-thirty-seconds\.mp4/, 'the file is named while it is open (' + (await line()) + ')');

  // The selection row's own Remove is the control a person uses; it stops playback and unloads the source.
  const removed = await p.evaluate(() => {
    const row = Array.from(document.querySelectorAll('#lpQueue button')).find((b) => /remove/i.test(b.textContent || '') && !b.disabled);
    if (!row) return false;
    row.click();
    return true;
  });
  assert.ok(removed, 'the selection row offers Remove for the open file');
  await p.waitForTimeout(1200);

  const after = await line();
  assert.equal(after, 'No video selected yet. Load one above.', 'unloading the file puts the empty sentence back (' + after + ')');
  const unloaded = await p.evaluate(() => ({ src: document.getElementById('lpVideo').getAttribute('src'), name: document.getElementById('lpVideo').dataset.fileName276 || '' }));
  assert.equal(unloaded.src, null, 'and the player really has no source (' + JSON.stringify(unloaded) + ')');

  console.log('Round 9400: named while open, back to "' + after + '" after Remove');
  process.exit(0);
});
