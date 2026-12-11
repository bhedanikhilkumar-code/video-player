// Run: node tests/round7678-queue-says-there-are-no-saved-links.browser.cjs
// Round 7678: "Add saved media links" on an empty shelf reported "Queue additions: 0 - Skipped duplicates or full
// queue: 0", a line that explains nothing and blames a full queue that is not the reason. The card now says there
// are no saved links to add, and still counts a real add.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const msg = () => p.evaluate(() => (document.getElementById('mediaQueueMsg347') || {}).textContent || '');
  const assert = require('node:assert/strict');
  await p.evaluate(() => { localStorage.removeItem('vp-media-shelf346.v1'); document.dispatchEvent(new Event('vp-media-shelf346-change')); });
  await p.evaluate(() => document.getElementById('mediaQueueSaved347').click());
  await p.waitForTimeout(250);
  const empty = await msg();
  assert.doesNotMatch(empty, /Queue additions: 0/, 'an empty shelf no longer reports a zero-to-zero count: ' + JSON.stringify(empty));
  assert.doesNotMatch(empty, /full queue/, 'and it does not blame a full queue: ' + JSON.stringify(empty));
  assert.match(empty, /No saved media links to add/, 'it says there are no saved links to add: ' + JSON.stringify(empty));
  // a real add still counts
  await p.evaluate(() => { localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{ url: 'https://a.example/x.mp3', name: 'x' }])); document.dispatchEvent(new Event('vp-media-shelf346-change')); });
  await p.evaluate(() => document.getElementById('mediaQueueSaved347').click());
  await p.waitForTimeout(250);
  const one = await msg();
  assert.match(one, /Queue additions: 1/, 'one saved link still reports one addition: ' + JSON.stringify(one));
  // the new sentence is translated, not English under a Hindi card
  await p.evaluate(() => { localStorage.removeItem('vp-media-shelf346.v1'); document.dispatchEvent(new Event('vp-media-shelf346-change')); });
  await p.click('#langBtn');
  await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
  await p.evaluate(() => document.getElementById('mediaQueueSaved347').click());
  await p.waitForTimeout(250);
  const hi = await msg();
  assert.match(hi, /[\u0900-\u097F]/, 'a Hindi reader gets the sentence in Hindi: ' + JSON.stringify(hi.slice(0, 120)));
  assert.deepEqual(errors, []);
  console.log('PASS the queue says there are no saved links to add, and still counts a real add');
}).catch(e => { console.error(e); process.exitCode = 1; });
