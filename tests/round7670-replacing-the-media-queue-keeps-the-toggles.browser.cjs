// Run: node tests/round7670-replacing-the-media-queue-keeps-the-toggles.browser.cjs
// Round 7670: loading a collection into the media queue (replace) set auto=false, so "Automatic next" - a choice the
// user had made - was quietly turned off. Nothing auto-plays on a replace (active is null until a row is picked), so
// the reset protected nothing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const before = await p.evaluate(() => {
    const a = document.getElementById('mediaQueueAuto347'), s = document.getElementById('mediaQueueSkip349');
    a.checked = true; a.dispatchEvent(new Event('change'));
    s.checked = true; s.dispatchEvent(new Event('change'));
    return { auto: a.checked, skip: s.checked };
  });
  assert.deepEqual(before, { auto: true, skip: true }, 'both toggles are on before the replace');
  const after = await p.evaluate(() => {
    window.__vpMediaQueue349.replace([
      { url: 'https://example.com/a.mp4', name: 'a.mp4' },
      { url: 'https://example.com/b.mp4', name: 'b.mp4' }
    ]);
    const a = document.getElementById('mediaQueueAuto347'), s = document.getElementById('mediaQueueSkip349');
    return { auto: a.checked, skip: s.checked, items: window.__vpMediaQueue349.read().length };
  });
  assert.equal(after.items, 2, 'the collection landed in the queue; it held ' + after.items);
  assert.equal(after.auto, true, 'Automatic next stays on across a replace - the user turned it on and a replace is not a reason to turn it off');
  assert.equal(after.skip, true, 'and the skip-failed toggle stays on too');
  assert.deepEqual(errors, []);
  console.log('PASS replacing the media queue keeps the toggles where the user put them');
}).catch(e => { console.error(e); process.exitCode = 1; });
