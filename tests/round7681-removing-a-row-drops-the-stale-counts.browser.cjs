// Run: node tests/round7681-removing-a-row-drops-the-stale-counts.browser.cjs
// Round 7681: after an import the queue box showed "Queue additions: 3 - Skipped duplicates or full queue: 0". Removing a
// row that was not playing left that line up, so the card kept reporting the counts of an import that no longer
// described the queue it was sitting on. Removing any row now drops them.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const msg = () => p.evaluate(() => (document.getElementById('mediaQueueMsg347') || {}).textContent || '');
  const store = () => p.evaluate(() => window.__vpMediaQueue349.read().length);
  await p.evaluate(() => {
    const ta = document.getElementById('mediaImportText347');
    ta.value = 'https://a.example/1.mp3\nhttps://a.example/2.mp3\nhttps://a.example/3.mp3';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('mediaImportPreview347').click();
    document.getElementById('mediaImportQueue349').click();
  });
  await p.waitForTimeout(250);
  assert.match(await msg(), /Queue additions: 3/, 'the import reports its three additions: ' + JSON.stringify(await msg()));
  assert.equal(await store(), 3);
  // remove a row that is not playing: nothing was played here, so no row is active
  await p.evaluate(() => {
    const li = document.querySelectorAll('#mediaLinkQueueRows347 li')[0];
    const b = Array.from(li.querySelectorAll('button')).find(x => /Remove/.test(x.textContent || ''));
    b.click();
  });
  await p.waitForTimeout(250);
  const after = await msg();
  assert.equal(await store(), 2, 'the row is gone from the queue');
  assert.doesNotMatch(after, /Queue additions/, 'the card stops reporting the counts of an import that no longer describes this queue: ' + JSON.stringify(after));
  assert.match(after, /This queue holds up to 50 links\./, 'it falls back to the plain line about the queue: ' + JSON.stringify(after));
  assert.deepEqual(errors, []);
  console.log('PASS removing a row drops the stale import counts');
}).catch(e => { console.error(e); process.exitCode = 1; });
