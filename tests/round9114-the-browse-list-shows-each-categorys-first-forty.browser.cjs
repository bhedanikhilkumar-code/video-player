// Round 9114: the browse list was one flat run of 1873 rows - 5640 elements and 1246 ms to paint at a quarter speed at
// 320 px, where a person sees about twelve rows. Each category now shows its first forty and ends with a row that says
// how many are behind it and reveals them on a tap.
//
// The count is the point: the category caption keeps the category's true total, and the tap row says how many it will
// reveal, so nothing is hidden quietly. The state is per open - a new search or a new palette starts folded again.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 640 });
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const state = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('.vp-pal-item')];
    const taps = [...document.querySelectorAll('.vp-pal-more-tap9114')].map((d) => d.textContent.replace(/[\u2606\uD83D\uDCCC]/g, '').trim());
    const caps = [...document.querySelectorAll('#vpPalList .vp-pal-grpcap')].map((c) => ({ name: (c.querySelector('.vp-pal-grp') || {}).textContent || '', count: (c.querySelector('.vp-pal-grpct') || {}).textContent || '' }));
    const perGroup = {};
    rows.forEach((d) => { const g = d.closest('[role="group"]'); const n = g ? g.getAttribute('aria-label') : '?'; perGroup[n] = (perGroup[n] || 0) + 1; });
    return { rows: rows.length, taps, caps, perGroup };
  });

  const folded = await state();
  assert.ok(folded.rows < 200, 'the browse list builds a bounded number of rows, not the whole catalogue (' + folded.rows + ')');
  assert.ok(folded.taps.length >= 2, 'and the categories with more than forty rows each end with a row that says so (' + JSON.stringify(folded.taps) + ')');
  // The Features caption carries round 8412's line of its own under the name, so the name is a prefix here.
  const features = folded.caps.find((c) => c.name.indexOf('Features') === 0);
  assert.ok(features && Number(features.count) > 1000, 'the Features caption still says how many it holds, not how many are shown (' + JSON.stringify(features) + ')');
  assert.ok(/Features/.test(folded.taps[0]) && /^\D*\d/.test(folded.taps[0].replace(/^Show the other /, '')), 'the tap names the category and the count (' + JSON.stringify(folded.taps) + ')');
  assert.equal(folded.perGroup['Features'], 41, 'forty rows and the tap (' + JSON.stringify(folded.perGroup) + ')');

  // The tap reveals the rest of that category, and only that one.
  await p.evaluate(() => { const t = document.querySelector('.vp-pal-more-tap9114'); if (t) t.click(); });
  await p.waitForTimeout(400);
  const opened = await state();
  assert.ok(opened.perGroup['Features'] > 1000, 'the tap reveals the rest of that category (' + JSON.stringify(opened.perGroup) + ')');
  assert.ok(opened.taps.length === folded.taps.length - 1, 'and the tap for that category is gone (' + JSON.stringify(opened.taps) + ')');
  assert.ok(opened.rows < 1873, 'while the other categories stay folded (' + opened.rows + ')');

  // A search starts folded again, so the next open is not carrying an expansion.
  await p.evaluate(() => { const i = document.getElementById('vpPalIn'); i.value = 'slow down'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(200);
  await p.evaluate(() => { const i = document.getElementById('vpPalIn'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(300);
  const again = await state();
  assert.equal(again.perGroup['Features'], 41, 'the browse list folds again after a search (' + JSON.stringify(again.perGroup) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the browse list shows each category\'s first forty, says how many are behind it, and reveals them on a tap (' + JSON.stringify({ rows: folded.rows, taps: folded.taps.length, features: features.count }) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
