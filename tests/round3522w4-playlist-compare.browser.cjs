const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3522: the playlist comparison dialog is named by its own heading and Escape closes it and hands focus
// back to the row, but Tab past its last control landed on the page body for a press - the same shape as the
// passport review and the sleep sheet. It uses the shared trap now.

await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  localStorage.setItem('vp-playlists.v1', JSON.stringify([
    { name: 'List A', items: [{ id: 'abcdefghijk', title: 'One' }] },
    { name: 'List B', items: [{ id: 'lmnopqrstuv', title: 'Two' }] },
  ]));
});
await p.goto('http://localhost:8538/?cb=r3522', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.waitForTimeout(1000);

const opened = await p.evaluate(() => {
  const card = document.querySelector('.pl-item') && document.querySelector('.pl-item').closest('details');
  if (card && !card.open) card.querySelector('summary').click();
  const b = [...document.querySelectorAll('#plList button, .pl-item button')].find(x => (x.textContent || '').trim() === 'Compare');
  if (!b) return false;
  b.scrollIntoView({ block: 'center', behavior: 'instant' });
  b.focus();
  b.click();
  return true;
});
assert.ok(opened, 'the Compare chip is not on the page');
await p.waitForTimeout(900);

const state = () => p.evaluate(() => {
  const d = document.getElementById('plCompare202');
  if (!d) return null;
  const a = document.activeElement;
  const lb = d.getAttribute('aria-labelledby');
  return {
    name: d.getAttribute('aria-label') || (lb ? (document.getElementById(lb) || {}).textContent : null),
    inside: d.contains(a),
    act: a ? (a.id || a.className || a.tagName) : null,
    focusables: d.querySelectorAll('button:not([disabled]), select:not([disabled]), input:not([disabled]), a[href]').length,
  };
});
const open = await state();
assert.ok(open, 'the comparison dialog did not open');
assert.equal(open.name, 'Compare playlists', 'the comparison dialog announces "' + open.name + '"');

let left = null;
for (let i = 0; i < open.focusables + 3; i++) {
  await p.keyboard.press('Tab');
  await p.waitForTimeout(60);
  const s = await state();
  if (!s) { left = 'closed at press ' + (i + 1); break; }
  if (!s.inside) { left = (i + 1) + ': ' + s.act; break; }
}
assert.equal(left, null, 'Tab leaves the comparison dialog - ' + left);

await p.keyboard.press('Escape');
await p.waitForTimeout(700);
const after = await p.evaluate(() => {
  const a = document.activeElement;
  return { gone: !document.getElementById('plCompare202'), act: a ? (a.className || a.tagName) : null, inRow: !!(a && a.closest && a.closest('.pl-item')) };
});
assert.equal(after.gone, true, 'Escape did not close the comparison dialog');
assert.ok(after.inRow, 'after closing, focus is on ' + after.act + ', not the playlist row');

assert.deepEqual(errors, []);
console.log('PASS: the playlist comparison dialog keeps Tab inside, and Escape closes it and returns focus to the row.');
});
