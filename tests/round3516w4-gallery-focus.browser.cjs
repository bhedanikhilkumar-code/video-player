const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3516: the saved-frame viewer opens as a modal dialog, but closing it - Escape, the Close button, or a
// click outside - left focus on the page body. A keyboard user who opened a frame lost their place in the grid
// and had to tab back through the whole page. The viewer now puts focus back on the frame it was opened from,
// and on the gallery's own header when that frame is gone (deleted while open).

async function addFrame() {
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 1; v.play && v.play().catch(() => {}); });
  await p.waitForTimeout(900);
  await p.evaluate(() => document.getElementById('lpGalAdd285').click());
  await p.waitForTimeout(2200);
}
const state = () => p.evaluate(() => {
  const d = document.getElementById('lpGalView285');
  const a = document.activeElement;
  return {
    open: d ? !d.hidden : false,
    activeId: a ? (a.id || '') : '',
    activeInGrid: !!(a && a.closest && a.closest('#lpGalGrid285')),
    activeTag: a ? a.tagName : '',
    activeText: a ? (a.textContent || '').trim().slice(0, 40) : '',
  };
});

await p.setViewportSize({ width: 1100, height: 800 });
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
await p.goto('http://localhost:8538/?cb=r3516', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
await p.waitForTimeout(2000);
await addFrame();
// the card the frames live in, opened the way a reader opens it
await p.evaluate(() => { const d = document.getElementById('lpGal285'); if (!d.open) d.querySelector('summary').click(); });
await p.waitForTimeout(400);
const thumbs = await p.evaluate(() => document.getElementById('lpGalGrid285').children.length);
assert.ok(thumbs > 0, 'no saved frame to open');

// Escape
await p.evaluate(() => { const b = document.querySelector('#lpGalGrid285 button'); b.focus(); b.click(); });
await p.waitForTimeout(800);
assert.equal((await state()).open, true, 'the viewer did not open');
await p.keyboard.press('Escape');
await p.waitForTimeout(700);
let s = await state();
assert.equal(s.open, false, 'Escape did not close the viewer');
assert.ok(s.activeInGrid, 'after Escape focus is on ' + s.activeTag + ' "' + s.activeText + '", not the frame it came from');

// Close button
await p.evaluate(() => { const b = document.querySelector('#lpGalGrid285 button'); b.focus(); b.click(); });
await p.waitForTimeout(800);
await p.evaluate(() => document.getElementById('lpGalClose285').click());
await p.waitForTimeout(700);
s = await state();
assert.equal(s.open, false, 'the Close button did not close the viewer');
assert.ok(s.activeInGrid, 'after Close focus is on ' + s.activeTag + ' "' + s.activeText + '", not the frame it came from');

// The frame is deleted while the viewer is open, so the opener no longer exists: focus must land on the
// gallery's own header rather than on the page body.
await p.evaluate(() => { const b = document.querySelector('#lpGalGrid285 button'); b.focus(); b.click(); });
await p.waitForTimeout(800);
await p.evaluate(() => document.getElementById('lpGalDel285').click());
await p.waitForTimeout(400);
await p.evaluate(() => { const d = document.getElementById('lpGalDel285'); if (d && !d.disabled) d.click(); });
await p.waitForTimeout(1200);
s = await state();
if (s.open) { await p.keyboard.press('Escape'); await p.waitForTimeout(600); s = await state(); }
assert.ok(!s.open, 'the viewer is still open after deleting its frame');
assert.notEqual(s.activeTag, 'BODY', 'after deleting the open frame, focus fell to the page body');
assert.equal(s.activeId, 'lpGalSum285', 'after deleting the open frame focus went to "' + s.activeTag + ' ' + s.activeId + '", not the gallery header');

assert.deepEqual(errors, []);
console.log('PASS: the saved-frame viewer gives focus back - to the frame it opened from on Escape and Close, and to the gallery header when that frame is gone.');
});
