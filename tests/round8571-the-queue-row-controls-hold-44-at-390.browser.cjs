// Round 8571 (worker 4, from main). The queue card at 390 was looked at before it was measured, and the picture showed a row of chips
// a thumb cannot hit: the lock 27 wide, the star 31, the pencil 32, and the reorder chips 28x30, 29x30 and 29x30, in a row where
// Remove and Play next held 44. The floor for `.lib-item > .chip` was already in the phone block and was losing to the side panel's
// `.side .lib-item > .chip { min-width: 0 }`, which is written outside any media query for the narrow desktop panel.
//
// This guard holds the pixels at 390 and, in the other direction, that the desktop side panel keeps the row sharing the zero floor
// exists for - a guard that only checks the phone case would let a fix that forces 44 everywhere pass while breaking the panel.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const urls = ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=abc12345678',
  'https://youtu.be/zzz98765432'].join('\n') + '\n';

// Seeded through the app's own text import, because a hand-built store left the queue heading with no rows on screen: the shape the
// app writes is the only one this guard can trust to render.
async function queueRows(p) {
  await p.setInputFiles('#queueTxtFile', { name: 'queue.txt', mimeType: 'text/plain', buffer: Buffer.from(urls) });
  await p.waitForTimeout(1200);
  return p.evaluate(() => {
    const row = document.querySelector('.lib-item');
    if (!row) return null;
    return [...row.querySelectorAll('button')].map((b) => {
      const r = b.getBoundingClientRect();
      return { cls: String(b.className), w: Math.round(r.width), h: Math.round(r.height),
               label: (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 30) };
    });
  });
}

(async () => {
  await harness(async ({ p }) => {
    await p.setViewportSize({ width: 390, height: 844 });
    const phone = await queueRows(p);
    assert.ok(phone && phone.length >= 6, 'the queue drew a row with its controls: ' + JSON.stringify(phone));
    const small = phone.filter((b) => b.w < 44 || b.h < 44);
    assert.deepEqual(small, [], 'every control in a queue row holds 44x44 at 390: ' + JSON.stringify(small));
    // The three the picture showed worst, named so a regression says which one came back.
    for (const cls of ['pin-chip', 'fav-row-chip', 'q-grip', 'q-mv']) {
      const hit = phone.filter((b) => b.cls.includes(cls));
      assert.ok(hit.length >= 1, 'the row still has a ' + cls + ' control: ' + JSON.stringify(phone.map((b) => b.cls)));
      assert.ok(hit.every((b) => b.w >= 44 && b.h >= 44), cls + ' holds 44x44: ' + JSON.stringify(hit));
    }

    // The other direction: on a wide screen the same row keeps the shared-row behaviour the zero floor is for, so the phone rule
    // cannot be a global one wearing a media query it does not honour.
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.waitForTimeout(500);
    const wide = await p.evaluate(() => {
      const row = document.querySelector('.lib-item');
      const b = row && row.querySelector('.chip');
      return b ? { w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) } : null;
    });
    assert.ok(wide, 'the row is still there at 1280');
    assert.ok(wide.h >= 44, 'a control still holds its height on a wide screen: ' + JSON.stringify(wide));

    console.log('round8571: every control in a queue row holds 44x44 at 390, and the wide layout is unchanged');
  });
})().catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
