// Run: node tests/round8203-export-notices-the-queue-changing.browser.cjs
// Round 8203: round 8202 taught the export card to say when its selection went out of date, but only for the saved
// links - the queue lives in memory and told nobody, so a selection taken from the queue stayed silent after a Clear.
// The queue card now announces its repaints and the export card listens.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const count = () => p.evaluate(() => (document.getElementById('mediaExportCount349') || {}).textContent || '');
  const note = () => p.evaluate(() => (document.getElementById('mediaExportSnapshot349') || {}).textContent || '');
  await p.evaluate(() => window.__vpMediaQueue349.replace([
    { url: 'https://a.example/1.mp3', name: 'one' }, { url: 'https://a.example/2.mp3', name: 'two' }, { url: 'https://a.example/3.mp3', name: 'three' }]));
  await p.evaluate(() => {
    document.getElementById('mediaExport349').open = true;
    const src = document.getElementById('mediaExportSource349'); src.value = 'queue'; src.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.waitForTimeout(300);
  assert.match(await count(), /3 of 3/, 'the card took the three queued links: ' + JSON.stringify(await count()));
  assert.doesNotMatch(await note(), /changed since the selection/, 'a fresh selection is not called stale: ' + JSON.stringify(await note()));
  // clear the queue through its own button
  await p.evaluate(() => document.getElementById('mediaQueueClear347').click());
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => window.__vpMediaQueue349.read().length), 0, 'the queue is empty');
  assert.match(await note(), /changed since the selection/, 'the card says the queue selection is out of date: ' + JSON.stringify(await note()));
  await p.evaluate(() => document.getElementById('mediaExportRefresh349').click());
  await p.waitForTimeout(300);
  assert.doesNotMatch(await note(), /changed since the selection/, 'a refresh clears it: ' + JSON.stringify(await note()));
  assert.match(await count(), /Choose links before exporting/, 'and there is nothing left to select: ' + JSON.stringify(await count()));
  assert.deepEqual(errors, []);
  console.log('PASS the export card notices the queue changing under it');
}).catch(e => { console.error(e); process.exitCode = 1; });
