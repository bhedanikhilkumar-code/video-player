// Round 9193: Reset to default clears the screen-lock store.
//
// The reset clears the stores named in its own list, and that list has been extended by hand five times for
// the same fault: a store added later survived a full reset (rounds 6013, 8156, 8212, 9193, 9660). Round
// 9193 found the fifth by driving it: with six stores seeded and the confirm accepted, five cleared and
// vp-lock288.v1 - the screen-lock card's store - was still there.
//
// This file is the live half only: press Reset to default on a page with the lock store seeded and check it
// is gone. The static half - every vp-* key the code writes with a literal name must be one the reset clears
// or one the guard names with a reason - moved in round 9661 to scripts/ci-static.test.cjs, where the prepush
// gate runs it on every merge instead of only when somebody remembers to sweep. Round 9660 is why: main was
// red on that rule with two stores nobody had noticed.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  await p.evaluate(() => {
    localStorage.setItem('vp-lock288.v1', JSON.stringify({ on: true, code: '1234' }));
    localStorage.setItem('vp-suboff314.v1', JSON.stringify({ 'a|1|2': 2.5 }));
    localStorage.setItem('vp-lp.v1', JSON.stringify({ gain: 150, rate: 1.25 }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.evaluate(() => { const b = document.getElementById('resetAllBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(700);
  const ask = await p.evaluate(() => {
    const d = document.getElementById('vpAskBg');
    if (!d || d.hidden) return null;
    return Array.from(d.querySelectorAll('button')).map((b) => b.textContent.trim());
  });
  assert.ok(ask && ask.length, 'the confirm dialog opened (' + JSON.stringify(ask) + ')');
  await p.evaluate(() => {
    const d = document.getElementById('vpAskBg');
    const bs = Array.from(d.querySelectorAll('button'));
    bs[bs.length - 1].click();
  });
  await p.waitForTimeout(1500);

  const after = await p.evaluate(() => ({
    lock: localStorage.getItem('vp-lock288.v1'),
    suboff: localStorage.getItem('vp-suboff314.v1'),
    lp: localStorage.getItem('vp-lp.v1'),
  }));
  assert.equal(after.lock, null, 'the lock store is cleared by the reset');
  assert.equal(after.suboff, null, 'and the subtitle-timing store beside it');
  assert.ok(!/"gain":150/.test(after.lp || ''), 'and the local player store is back to its defaults');

  assert.deepEqual(errors, []);
  console.log('PASS the reset clears the lock store');
}).catch((e) => { console.error(e); process.exitCode = 1; });
