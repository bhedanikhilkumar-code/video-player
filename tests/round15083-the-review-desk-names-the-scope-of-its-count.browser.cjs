// GUARD-BUDGET: 70 s - one boot, three cards, the filter pressed with no video open; measured on this box 2026-12-27
// Round 15083 (lane w17): the review desk names the scope of its count when Only this video is on.
//
// Measured on main: three cards due, none open. Checking "Only this video" left the line reading "0 due now" and pressing
// "Review due cards" answered "No due cards. Add cards or practice all." - both statements about the whole store, and both
// false. The box is now disabled while no video is open, the count says "N due for this video" whenever the filter is on,
// and the empty answer names the same scope.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();
  const cards = [
    { key: 'v1', q: 'V one', a: 'A one', video: 'dQw4w9WgXcQ', title: 'A video', t: 0, due: now - 3000, step: 0 },
    { key: 'v2', q: 'V two', a: 'A two', video: 'dQw4w9WgXcQ', title: 'A video', t: 0, due: now - 2000, step: 0 },
    { key: 'g1', q: 'General', a: 'A gen', video: '', title: '', t: 0, due: now - 1000, step: 0 },
  ];
  await p.evaluate((cards) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
    localStorage.setItem('vp-recall.v1', JSON.stringify(cards));
  }, cards);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(400);
  const snap = () => p.evaluate(() => ({
    due: (document.getElementById('rvDue261') || {}).textContent || '',
    checked: (document.getElementById('rvOnly261') || {}).checked,
    disabled: (document.getElementById('rvOnly261') || {}).disabled,
    hidden: (document.getElementById('rvStage261') || {}).hidden,
    storeDue: JSON.parse(localStorage.getItem('vp-recall.v1') || '[]').filter(x => x.due <= Date.now()).length,
  }));

  const open = await snap();
  console.log('no video open: ' + JSON.stringify(open));
  assert.ok(/3 due now/.test(open.due), 'the count does not name the whole store while the filter is off: ' + JSON.stringify(open.due));
  assert.equal(open.disabled, true, 'the Only this video box can be pressed while no video is open');

  await p.evaluate(() => { const c = document.getElementById('rvOnly261'); c.disabled = false; c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(400);
  const filtered = await snap();
  console.log('filter forced on: ' + JSON.stringify(filtered));
  assert.ok(!/0 due now/.test(filtered.due), 'the count still claims 0 due now about the whole store while the filter is on: ' + JSON.stringify(filtered.due));
  assert.ok(/0 due for this video/.test(filtered.due), 'the count does not name the filter as its scope: ' + JSON.stringify(filtered.due));

  await p.evaluate(() => { document.getElementById('rvStart261').click(); });
  await p.waitForTimeout(500);
  const started = await snap();
  console.log('start pressed: ' + JSON.stringify(started));
  assert.ok(!/^No due cards\./.test(started.due), 'the desk answers about the whole store while the filter is on: ' + JSON.stringify(started.due));
  assert.ok(/No due cards for this video/.test(started.due), 'the empty answer does not name the filter as its scope: ' + JSON.stringify(started.due));
  console.log('PASS: the count and the empty answer name the filter as their scope, and the box is disabled without a video.');
});
