// Round 9083: a retired key must not duplicate a pinned row or take its own slot.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const key = 'vp-pal-pins.v1';
  const pins = ['feat:#pvVolBtn', 'act:themeBtn', 'act:langBtn', 'act:secAllBtn', 'act:pvVolBtn', 'act:cinemaBtn'];
  await p.evaluate(([key, pins]) => localStorage.setItem(key, JSON.stringify(pins.concat(pins.slice(0, 2)))), [key, pins]);
  await p.locator('#palBtn').click();
  const grouped = p.getByRole('group', { name: 'Pinned', exact: true });
  const rows = await grouped.getByRole('option').count();
  const input = p.locator('#vpPalIn');
  await input.fill('Back to top');
  await p.waitForFunction(() => document.querySelector('#vpPalList .is-act')?.getAttribute('aria-label') === 'Back to top');
  await input.press('Shift+Enter');
  const store = await p.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  assert.deepEqual({ rows, store }, {
    rows: 5,
    store: ['act:pvVolBtn', 'act:themeBtn', 'act:langBtn', 'act:secAllBtn', 'act:cinemaBtn', 'act:backTop'],
  });
  console.log('PASS finder pins count rows, not retired or duplicate keys');
}).catch(e => { console.error(e); process.exitCode = 1; });
