// Round 9082: the retired and current keys for one finder row use one recent slot.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const key = 'vp-pal-recent.v1';
  const canonical = 'act:pvVolBtn';
  const old = 'feat:#pvVolBtn';
  // Round 9125: 'act:backTop' was the back-to-top row's key until the row became 'act:toTop', and a recent that
  // resolves to no row is dropped on read by design (round 8408) - so the fixture, not the app, was the failure.
  const others = ['act:themeBtn', 'act:langBtn', 'act:secAllBtn', 'act:toTop'];
  const seed = values => p.evaluate(([key, values]) => localStorage.setItem(key, JSON.stringify(values)), [key, values]);
  const stored = () => p.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  const open = () => p.evaluate(() => window.__vpPalette.open());
  await seed([old, canonical, ...others.slice(0, 3)]);
  await open();
  // The fills below depend on these keys naming real rows; say which one does not, rather than reporting a store
  // that came back shorter. The alias key is allowed to resolve to the canonical row.
  const unresolved = await p.evaluate((keys) => {
    const have = new Set([...document.querySelectorAll('.vp-pal-item')].map((x) => x.getAttribute('data-key')));
    return keys.filter((k) => !have.has(k));
  }, [canonical, ...others]);
  // The retired key is left out on purpose: it is the alias this test is about, so it is not a row of its own -
  // it resolves through the row it was retired in favour of, which the first assertion below checks.
  assert.deepEqual(unresolved, [], 'every seeded recent still names a row (' + JSON.stringify(unresolved) + ')');
  const afterRead = await stored();
  await p.keyboard.press('Escape');

  // Re-picking an alias-only recent moves it to the top without evicting another row.
  await seed([old, ...others]);
  await open();
  await p.locator('#vpPalIn').fill('Per-video volume');
  await p.waitForFunction(() => /^Per-video volume:/.test(document.querySelector('#vpPalList .is-act')?.getAttribute('aria-label') || ''));
  await p.keyboard.press('Enter');
  assert.deepEqual({ afterRead, afterPick: await stored() }, {
    afterRead: [canonical, ...others.slice(0, 3)], afterPick: [canonical, ...others],
  });
  console.log('PASS inherited finder keys do not take a second recent slot');
}).catch(e => { console.error(e); process.exitCode = 1; });
