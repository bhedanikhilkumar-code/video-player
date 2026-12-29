// Round 9091: once the pointer leaves, the card should no longer tell it to leave.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo?.readyState >= 2);
  await p.locator('#dwellCard432 > summary').click();
  await p.locator('#dwellTime432').selectOption('1000');
  await p.locator('#dwellEnable432').click();
  const mute = p.locator('#dwellCard432').getByRole('button', { name: 'Mute or unmute' });
  await mute.scrollIntoViewIfNeeded();
  const status = p.locator('#dwellStatus432');
  await mute.hover();
  await p.waitForFunction(() => /Leave the button/.test(document.getElementById('dwellStatus432').textContent));
  const first = await p.locator('#lpVideo').evaluate(v => v.muted);
  await p.mouse.move(1, 1);
  assert.equal(await status.textContent(), 'Pointer rest is on. Move onto an action to begin.');
  await mute.hover();
  await p.waitForFunction(value => document.getElementById('lpVideo').muted !== value, first);
  await mute.click();
  await p.mouse.move(1, 1);
  assert.equal(await status.textContent(), 'Action chosen: Mute or unmute', 'an ordinary click has no instruction to clear');
  console.log('PASS pointer rest clears the leave instruction when the pointer leaves');
}).catch(e => { console.error(e); process.exitCode = 1; });
