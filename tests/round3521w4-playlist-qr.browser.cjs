const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3521: the playlist QR dialog had no accessible name at all - its title is a plain div, so a screen
// reader announced "dialog" and nothing else. Tab after its last button also landed on the page body, and
// closing it dropped focus there too. It is named by its own title now, keeps Tab inside, and hands focus back
// to the QR chip it was opened from.

await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seeded list', items: [{ id: 'abcdefghijk', title: 'One' }, { id: 'lmnopqrstuv', title: 'Two' }] }]));
});
await p.goto('http://localhost:8538/?cb=r3521', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.waitForTimeout(900);

const opened = await p.evaluate(() => {
  // the playlist card has to be open for its rows to be on screen, which is how a reader reaches the chip
  const card = document.querySelector('.pl-item') && document.querySelector('.pl-item').closest('details');
  if (card && !card.open) card.querySelector('summary').click();
  const more = document.querySelector('.pl-item summary, .pl-more, .pl-item details summary');
  if (more) more.click();
  const b = document.querySelector('.pl-qr');
  if (!b) return null;
  b.scrollIntoView({ block: 'center', behavior: 'instant' });
  b.focus();
  b.click();
  return { chip: b.textContent };
});
assert.ok(opened, 'the playlist QR chip is not on the page');

await p.waitForTimeout(1200);
const qr = () => p.evaluate(() => {
  const d = [...document.querySelectorAll('dialog')].find(x => x.open && /Scan to open this playlist/.test(x.textContent || ''));
  if (!d) return null;
  const a = document.activeElement;
  const lb = d.getAttribute('aria-labelledby');
  return {
    name: d.getAttribute('aria-label') || (lb ? (document.getElementById(lb) || {}).textContent : null),
    inside: d.contains(a),
    act: a ? (a.id || a.className || a.tagName) : null,
    buttons: d.querySelectorAll('button').length,
  };
});

const open = await qr();
assert.ok(open, 'the QR dialog did not open');
assert.ok(open.name && /Scan to open this playlist/.test(open.name), 'the QR dialog has no accessible name (got ' + JSON.stringify(open.name) + ')');

let left = null;
for (let i = 0; i < open.buttons + 3; i++) {
  await p.keyboard.press('Tab');
  await p.waitForTimeout(60);
  const s = await qr();
  if (!s) { left = 'closed at press ' + (i + 1); break; }
  if (!s.inside) { left = (i + 1) + ': ' + s.act; break; }
}
assert.equal(left, null, 'Tab leaves the QR dialog - ' + left);

await p.keyboard.press('Escape');
await p.waitForTimeout(700);
const after = await p.evaluate(() => {
  const d = [...document.querySelectorAll('dialog')].find(x => x.open && /Scan to open this playlist/.test(x.textContent || ''));
  const a = document.activeElement;
  return { gone: !d, act: a ? (a.className || a.tagName) : null, inRow: !!(a && a.closest && a.closest('.pl-item')) };
});
assert.equal(after.gone, true, 'Escape did not close the QR dialog');
assert.ok(after.inRow, 'after closing, focus is on ' + after.act + ', not the playlist row the QR came from');

assert.deepEqual(errors, []);
console.log('PASS: the playlist QR dialog is named by its title, keeps Tab inside, and hands focus back to the row it was opened from.');
});
