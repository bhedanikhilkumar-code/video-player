const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3496: Alt+Z undoes what the live note offers and has a row in the app's shortcut list, but
// the key echo gave up on any Alt combination, so its cap was the one row in the list that never
// answered the key it names. Pressing Alt+Z now lights it, and plain Z still lights its own row.

await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(1600);

const lit = () => p.evaluate(() => {
  const out = [];
  document.querySelectorAll('#scBox li').forEach(li => {
    const cap = li.querySelector('b.key-echo');
    if (cap) out.push(li.id + ':' + cap.textContent.trim());
  });
  return out;
});
const clear = () => p.evaluate(() => {
  document.querySelectorAll('#scBox b.key-echo').forEach(b => b.classList.remove('key-echo'));
});

// 1. Alt+Z lights the row that names it.
await p.evaluate(() => window.scrollTo(0, 0));
await p.keyboard.press('Alt+z');
await p.waitForTimeout(250);
const altZ = await lit();
assert.ok(altZ.some(x => x.startsWith('sc57:')), 'Alt+Z lit no cap in its own row: ' + JSON.stringify(altZ));

// 2. It does not light the plain Z row, which is a different shortcut (skip and remove the video).
assert.ok(!altZ.some(x => x.startsWith('sc24:')), 'Alt+Z lit the plain Z row as well: ' + JSON.stringify(altZ));

// 3. Plain Z still lights its own row.
await clear();
await p.keyboard.press('z');
await p.waitForTimeout(250);
const plainZ = await lit();
assert.ok(plainZ.some(x => x.startsWith('sc24:')), 'plain Z no longer lights its row: ' + JSON.stringify(plainZ));
assert.ok(!plainZ.some(x => x.startsWith('sc57:')), 'plain Z lights the Alt+Z row: ' + JSON.stringify(plainZ));

// 4. An Alt combination that no row names still lights nothing.
await clear();
await p.keyboard.press('Alt+x');
await p.waitForTimeout(250);
assert.deepEqual(await lit(), [], 'Alt+X lit a cap although no row names it');

assert.deepEqual(errors, []);
console.log('PASS: Alt+Z lights the shortcut row that names it, plain Z still lights its own row, and an Alt combination with no row lights nothing.');
});
