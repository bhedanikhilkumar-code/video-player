/* Round 10496 (w2): the page either reaches its ready flag or says so, and it does not thrash on the way.

   Round 10493 found a boot path that dies with no error and no test: three vpWhyCard declarations shared one reason key
   and disagreed, so each card's observer rewrote the line the others watched, the loop ate the tab, and DOMContentLoaded
   never fired. A guard that reads the source catches that one member (round 10494). This one catches the class from the
   other side: it boots the page itself and fails by name when the ready flag never arrives, and it measures whether the
   page is still writing to itself after it is up.

   What it cannot see: a loop that runs and still reaches the ready flag, and a page that is slow for an honest reason -
   the ceiling is set from a measurement on this box, so it is a thrash detector, not a performance test. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, origin }) => {
  // Counted from before the first script runs, so a loop that starts during boot is not missed.
  await p.addInitScript(() => {
    window.__w2mut = 0;
    const start = () => new MutationObserver((ms) => { window.__w2mut += ms.length; })
      .observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
    if (document.documentElement) start(); else document.addEventListener('readystatechange', start, { once: true });
  });
  const t0 = Date.now();
  await p.goto(origin + '/?cb=w2-boot', { waitUntil: 'domcontentloaded', timeout: 40000 });
  const ready = await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 25000 }).then(() => true).catch(() => false);
  assert.equal(ready, true, 'the page reaches its ready flag instead of dying silently (it did not within 25 s)');
  const bootMut = await p.evaluate(() => window.__w2mut);
  await p.waitForTimeout(3000);
  const idleMut = await p.evaluate(() => window.__w2mut) - bootMut;
  assert.ok(idleMut < 3000, 'the page is not writing to itself after it is up: ' + idleMut + ' mutations in 3 s');
  assert.deepEqual(errors, []);
  console.log('PASS the page reached its ready flag in ' + (Date.now() - t0) + ' ms and settled (' + bootMut + ' mutations on the way up, ' + idleMut + ' in the 3 s after)');
});
