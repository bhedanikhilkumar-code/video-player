// A merged batch records several ranges into one clip, which can run for
// minutes, but its status line showed only "clip n of m" while single and batch
// recordings show elapsed / total / percent. The merged recording now shows the
// same time progress across the whole joined length.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick }) => {
  await pick();
  await p.evaluate(() => { lpVideo.muted = true; });
  const set = (id, val) => p.evaluate(([i, x]) => {
    const e = document.getElementById(i); e.value = x; e.dispatchEvent(new Event('change', { bubbles: true }));
  }, [id, val]);
  // Queue two 2-second ranges and turn merge on.
  await set('clipAT277', '0:02'); await set('clipBT277', '0:04');
  await p.evaluate(() => document.getElementById('clipAddB585').click());
  await set('clipAT277', '0:06'); await set('clipBT277', '0:08');
  await p.evaluate(() => document.getElementById('clipAddB585').click());
  await p.evaluate(() => { const m = document.getElementById('clipMerge586'); m.checked = true; });
  await p.evaluate(() => document.getElementById('clipBatchGo585').click());
  await p.waitForFunction(() => /\d+%/.test(document.getElementById('clipState277').textContent), null, { timeout: 15000 });
  const line = await p.evaluate(() => document.getElementById('clipState277').textContent);
  assert.ok(/clip 1 of 2/i.test(line), 'names the range being recorded: ' + line);
  assert.ok(/0:0[0-4] \/ 0:04 \(\d+%\)/.test(line), 'shows elapsed / total (percent): ' + line);
  await p.waitForFunction(() => document.querySelector('#clipBatchOut585 a'), null, { timeout: 15000 });
  console.log('PASS merged batch recording shows elapsed / total / percent');
}).catch(e => { console.error(e); process.exitCode = 1; });
