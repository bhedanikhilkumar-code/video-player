/* Round 8548: the harness waits for the boot signal with a ceiling and reports the wait.

   The boot wait used the page's 8-second default timeout - a sleep with a name. On this box a solo boot
   reaches the signal in about 3 s (document 2.6 s, flag 0.5 s), and four concurrent browsers took the
   document to 15.6-16.1 s and the flag to 2.0-3.8 s, so the fixed 8 s misses under load that is normal
   for eight lanes. The wait now has its own ceiling and returns how long it took, which is the number a
   contention report needs.

   The delay here is real: an init script holds the app's own assignment to __vpMainOk325 for nine
   seconds, past the old default, and the boot still succeeds. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    let held;
    Object.defineProperty(window, '__vpMainOk325', {
      configurable: true,
      get() { return held; },
      set(v) { setTimeout(() => { held = v; }, 9000); }
    });
  });
  const t0 = Date.now();
  const ms = await boot();
  const wall = Date.now() - t0;
  assert.equal(typeof ms, 'number', 'boot() does not report how long the wait took');
  assert.ok(ms >= 8800, 'the boot returned before the held signal was released: ' + ms + 'ms');
  assert.ok(ms <= wall + 50, 'the reported wait is not the wait that happened: ' + ms + 'ms vs wall ' + wall + 'ms');
  const ok = await p.evaluate(() => window.__vpMainOk325 === true);
  assert.ok(ok, 'the page never reached its boot signal');
  console.log('BOOT_MS ' + ms);
  console.log('PASS 8548: a boot signal held nine seconds past the old default still boots, and the wait is reported');
});
