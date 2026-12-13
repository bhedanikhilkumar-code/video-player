// Round 9082: the retired and current keys for one finder row use one recent slot.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const key = 'vp-pal-recent.v1';
  const canonical = 'act:pvVolBtn';
  const old = 'feat:#pvVolBtn';
  const others = ['act:themeBtn', 'act:langBtn', 'act:secAllBtn', 'act:backTop'];
  const seed = values => p.evaluate(([key, values]) => localStorage.setItem(key, JSON.stringify(values)), [key, values]);
  const stored = () => p.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  const open = () => p.evaluate(() => window.__vpPalette.open());
  await seed([old, canonical, ...others.slice(0, 3)]);
  await open();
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
