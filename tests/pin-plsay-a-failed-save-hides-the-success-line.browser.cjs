// Pin: a failed playlist save hides the success line. Round 7345 made savePlaylists() write its failure into plMsg and
// set a flag that makes plSay() swallow the next success line, so a chip cannot claim a change the device refused.
// This pin drives the Pin chip with vp-playlists.v1 refused and requires the failure line, not "Pinned on top:".
// Mutation check: delete the flag test inside plSay (or clear plFail7345 before the success call) and this goes red.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Pin me', items: [{ id: 'aaaaaaaaaaa', title: 'one' }] }])); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(300);

  await p.evaluate(() => {
    window.__setPin = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new DOMException('QuotaExceededError'); return window.__setPin.call(this, k, v); };
    var m = document.getElementById('plMsg'); if (m) m.textContent = '';
  });
  await p.locator('#plList button', { hasText: 'Pin' }).first().click();
  await p.waitForTimeout(600);
  const refused = await p.evaluate(() => (document.getElementById('plMsg') || {}).textContent || '');
  assert.doesNotMatch(refused, /Pinned on top/, 'a refused pin does not claim it pinned: ' + JSON.stringify(refused));
  assert.match(refused, /Could not save/, 'the failure line stands instead: ' + JSON.stringify(refused));

  // the refused save left the pin in memory only, so reload to the stored state before pinning for real
  await p.evaluate(() => { Storage.prototype.setItem = window.__setPin; });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(300);
  await p.locator('#plList button', { hasText: 'Pin' }).first().click();
  await p.waitForTimeout(600);
  const done = await p.evaluate(() => (document.getElementById('plMsg') || {}).textContent || '');
  assert.match(done, /Pinned on top/, 'and a real pin says so: ' + JSON.stringify(done));
  assert.deepEqual(errors, []);
  console.log('PASS a failed playlist save hides the success line');
}).catch(e => { console.error(e); process.exitCode = 1; });
