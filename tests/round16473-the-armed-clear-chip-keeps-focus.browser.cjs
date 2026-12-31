// GUARD-BUDGET: 120 s - one boot at a phone width, four seeded rows, a reload, one Tab walk, two Enters; measured ~45 s
// Run: node tests/round16473-the-armed-clear-chip-keeps-focus.browser.cjs
// Round 16473 (w30): the storage card's Clear chip is a two-press confirm. Measured at 390x844 with seeded rows: Tab to
// "Clear Local file history (vp-lphist.v1)", press Enter, and the whole list is repainted - the pressed chip is a new
// element, focus lands on #storageSum298, and nothing is said. The armed chip ("Tap again to clear ...") is two Tabs
// away and its new name is never read out, so a keyboard or screen-reader user presses once, hears nothing, and the
// entry is never cleared.
//
// The guard holds the claim: the first press arms the chip and never clears, the armed chip holds focus so the second
// press lands, and the second press clears the rows.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(800);
  const rows = () => p.evaluate(() => { try { return Object.keys(JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}')).length; } catch (e) { return -1; } });
  const active = () => p.evaluate(() => { const a = document.activeElement; return a ? ((a.getAttribute('aria-label') || a.textContent || '').replace(/\s+/g, ' ').trim()) : ''; });
  const activeId = () => p.evaluate(() => (document.activeElement && document.activeElement.id) || '');

  await p.evaluate(() => {
    const now = Date.now(), o = {};
    for (let i = 0; i < 4; i++) o['file:w30seed' + i + '.mp4|' + (20000 + i) + '|' + (now - i * 1000)] = { p: '/videos/w30seed' + i + '.mp4', t: 2 + i, d: 20000 + i, n: 'w30seed' + i + '.mp4' };
    localStorage.setItem('vp-lphist.v1', JSON.stringify(o));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => !!document.getElementById('storageSum298'), null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  assert.equal(await rows(), 4, 'the four seeded rows are on the device before anything is pressed');

  // Open the storage card the way a person does, with a real tap on its summary.
  await p.locator('#storageSum298').click();
  await p.waitForTimeout(500);
  await p.locator('#storageSum298').focus();
  let onChip = false;
  for (let i = 0; i < 8; i++) {
    await p.keyboard.press('Tab');
    await p.waitForTimeout(120);
    if (/^Clear Local file history/i.test(await active())) { onChip = true; break; }
  }
  assert.ok(onChip, 'Tab reaches the "Clear Local file history" chip, landed on ' + JSON.stringify(await active()));

  await p.keyboard.press('Enter');
  await p.waitForTimeout(400);
  assert.equal(await rows(), 4, 'the first press only arms the chip - it never clears the rows');
  const armed = await active();
  assert.match(armed, /^Tap again to clear .*vp-lphist\.v1/, 'the armed chip holds focus, so the second press lands on it; focus was on ' + JSON.stringify(armed) + ' (#' + (await activeId()) + ')');

  await p.keyboard.press('Enter');
  await p.waitForTimeout(300);
  assert.equal(await rows(), 0, 'the second press on the armed chip clears the rows');
  console.log('PASS round16473: the first press arms the chip and keeps focus on it ("' + armed + '"), the second press clears the rows');
});
