// Guard: the restore-point rows' chips are a finger target on a phone.
// Run with: node tests/round14535-restore-row-chips-are-a-finger-target.browser.cjs
// GUARD-BUDGET 150
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const seed = [{ name: 'Point one', ts: Date.now() - 3600000, kind: 'manual', d: { favs: [], queue: [], hist: [], later: [], playlists: [] } }];
  const measure = async (width) => {
    await p.setViewportSize({ width, height: 844 });
    await p.goto(origin + '/?cb=rp' + width, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate((s) => { localStorage.setItem('vp-restorepoints.v1', JSON.stringify(s)); }, seed);
    await p.goto(origin + '/?cb=rp' + width + 'b', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const d = document.getElementById('restoreCard'); if (d) d.open = true; });
    await p.waitForTimeout(500);
    return p.evaluate(() => {
      const coarse = matchMedia('(pointer: coarse)').matches;
      const chips = [...document.querySelectorAll('#rpRows .row .chip')].filter((c) => c.offsetParent !== null);
      return {
        coarse,
        count: chips.length,
        boxes: chips.map((c) => { const r = c.getBoundingClientRect(); return { label: (c.textContent || '').trim().slice(0, 14), w: Math.round(r.width), h: Math.round(r.height) }; }),
      };
    });
  };
  const phone = await measure(390);
  assert.ok(phone.count >= 3, 'the restore-point card draws its row chips: ' + phone.count);
  if (phone.coarse) {
    for (const b of phone.boxes) {
      assert.ok(b.h >= 44 && b.w >= 44, 'every restore-row chip is a finger target on a phone: ' + b.label + ' is ' + b.w + 'x' + b.h);
    }
  }
  const wide = await measure(1280);
  if (!wide.coarse) {
    const under = wide.boxes.filter((b) => b.h < 44);
    assert.ok(under.length > 0, 'a mouse keeps the compact row: ' + JSON.stringify(wide.boxes.slice(0, 3)));
  }
  console.log('ok - the restore-row chips are 44x44 under a finger and stay compact under a mouse (coarse=' + phone.coarse + ')');
});
