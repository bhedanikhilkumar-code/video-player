// Round 17486 (w13): the feature nav's clearance is a root variable, and it was written whether or not it had changed.
// Measured at boot: 82px written twice (the second a no-op) and 84px once, and a resize with nothing moved wrote 84px
// again. A root variable is inherited, so every one of those writes restyles the whole page. It is written only when it
// would change now. This guard holds three things:
//   1. boot writes the clearance only when the value changes, so no write puts a value back in place;
//   2. a resize that leaves the nav the same size writes nothing at all;
//   3. the clearance still measures the nav - it equals the nav's height plus its top plus the gap.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__navWrites = [];
    const P = CSSStyleDeclaration.prototype, real = P.setProperty;
    P.setProperty = function (name, value, prio) {
      if (name === '--nav-clearance') {
        let was = null;
        try { was = this.getPropertyValue(name); } catch (e) {}
        window.__navWrites.push({ value: String(value), was: String(was), noop: String(was) === String(value) });
      }
      return real.call(this, name, value, prio);
    };
  });
  await boot();
  await p.waitForTimeout(1500);

  const boot1 = await p.evaluate(() => window.__navWrites.slice());
  const noops1 = boot1.filter((w) => w.noop);
  assert.equal(noops1.length, 0, 'boot does not write the clearance back with the value it already has (' + JSON.stringify(noops1) + ')');
  assert.ok(boot1.length >= 1, 'and it does write it (' + JSON.stringify(boot1) + ')');

  // 2. a resize that leaves the nav the same size writes nothing
  const before = await p.evaluate(() => window.__navWrites.length);
  await p.setViewportSize({ width: 700, height: 900 });
  await p.waitForTimeout(900);
  const resized = await p.evaluate(() => window.__navWrites.slice());
  const added = resized.slice(before);
  assert.equal(added.length, 0, 'a resize with nothing moved writes no clearance at all (' + JSON.stringify(added) + ')');

  // 3. the clearance still measures the nav
  const measured = await p.evaluate(() => {
    const nav = document.querySelector('.feat-nav');
    const top = parseFloat(getComputedStyle(nav).top) || 8;
    const want = (nav.offsetHeight + top + 16) + 'px';
    return { want: want, got: getComputedStyle(document.documentElement).getPropertyValue('--nav-clearance').trim() };
  });
  assert.equal(measured.got, measured.want, 'the clearance is still the nav\'s height plus its top plus the gap (' + JSON.stringify(measured) + ')');
  console.log('PASS boot writes the clearance only on a change (' + boot1.length + ' writes, 0 no-ops), a resize with nothing moved writes none, and it still measures the nav (' + measured.got + ')');
});
