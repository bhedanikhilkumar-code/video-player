const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3517: the Library's quick-actions sheet says it is a modal dialog, but Tab walked straight out of it
// after six presses - onto the page behind, which the sheet covers. A keyboard user who opened it with the
// keyboard could not stay in it. Escape does close it and hand focus back; Tab now stays inside too.

await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'abcdefghijk', title: 'Seeded video one' }, { id: 'lmnopqrstuv', title: 'Seeded video two' }], favs: [], queue: [], later: [] }));
});
await p.goto('http://localhost:8538/?cb=r3517', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
await p.waitForTimeout(1200);

const row = await p.evaluate(() => {
  const b = [...document.querySelectorAll('#library .lib-item button, #library .lib-item [role=button]')].find(x => /Seeded video one/.test(x.textContent || ''));
  if (!b) return null;
  b.scrollIntoView({ block: 'center', behavior: 'instant' });
  const r = b.getBoundingClientRect();
  return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), id: b.id, cls: (b.className || '').toString() };
});
assert.ok(row, 'the seeded library row is not on the page');

await p.mouse.move(row.x, row.y);
await p.mouse.down();
await p.waitForTimeout(800);
await p.mouse.up();
await p.waitForTimeout(700);

const sheet = await p.evaluate(() => {
  const s = document.querySelector('.lpa-sheet281');
  if (!s) return null;
  const a = document.activeElement;
  return { label: s.getAttribute('aria-label'), modal: s.getAttribute('aria-modal'), inside: s.contains(a), buttons: s.querySelectorAll('button').length };
});
assert.ok(sheet, 'holding a library row did not open the quick-actions sheet');
assert.equal(sheet.label, 'Quick actions', 'the sheet announces "' + sheet.label + '"');
assert.equal(sheet.modal, 'true', 'the sheet is not marked modal');
assert.equal(sheet.inside, true, 'focus did not land inside the sheet');

let escaped = null;
for (let i = 0; i < 12; i++) {
  await p.keyboard.press('Tab');
  await p.waitForTimeout(70);
  const st = await p.evaluate(() => {
    const s = document.querySelector('.lpa-sheet281');
    const a = document.activeElement;
    return { inside: s ? s.contains(a) : false, act: a ? (a.id || a.className || a.tagName) : null };
  });
  if (!st.inside) { escaped = (i + 1) + ' Tab: ' + st.act; break; }
}
assert.equal(escaped, null, 'Tab leaves the quick-actions sheet - ' + escaped);

await p.keyboard.press('Escape');
await p.waitForTimeout(600);
const after = await p.evaluate(() => {
  const s = document.querySelector('.lpa-sheet281');
  const a = document.activeElement;
  return { gone: !s, active: a ? (a.className || a.tagName) : null, inRow: !!(a && a.closest && a.closest('.lib-item')) };
});
assert.equal(after.gone, true, 'Escape did not close the quick-actions sheet');
assert.ok(after.inRow, 'after Escape focus is on "' + after.active + '", not the library row that opened it');

assert.deepEqual(errors, []);
console.log('PASS: the quick-actions sheet keeps Tab inside it, closes on Escape and gives focus back to the library row.');
});
