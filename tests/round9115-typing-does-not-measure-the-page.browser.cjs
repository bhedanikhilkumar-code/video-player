// Round 9115: a profile of three keystrokes put scrollIntoView at 46% of the whole cost - a forced layout and a scroll
// per character, for a row that is already on screen, because a keystroke rebuilds the list from the top with the first
// row active. Measuring the box and the row instead just moved the cost to getBoundingClientRect (49%).
//
// So the typing path reads no geometry at all. Scrolling stays where it exists for: moving the highlight with the
// keyboard, which is the only time the active row can be off screen. This test is about that half still working.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 640 });
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const box = () => p.evaluate(() => {
    const list = document.getElementById('vpPalList');
    const act = document.querySelector('.vp-pal-item.is-act');
    const lb = list.getBoundingClientRect(), rb = act ? act.getBoundingClientRect() : null;
    return { scrollTop: Math.round(list.scrollTop), active: act ? act.textContent.trim().slice(0, 30) : null, visible: !!(rb && rb.top >= lb.top - 1 && rb.bottom <= lb.bottom + 1) };
  });

  // Round 9119: the assertions below describe what a person sees, and they were also true of the code before round
  // 9115 - a test that cannot fail tells you nothing, which is the family this lane keeps finding. So the cost itself is
  // asserted: during a keystroke the list must call neither scrollIntoView nor getBoundingClientRect, and a keyboard move
  // must still call the scroll. Both are counted on the prototypes for the length of one event.
  const measured = await p.evaluate(() => {
    const i = document.getElementById('vpPalIn');
    const oScroll = Element.prototype.scrollIntoView, oRect = Element.prototype.getBoundingClientRect;
    let scrolls = 0, rects = 0;
    Element.prototype.scrollIntoView = function () { scrolls++; return oScroll.apply(this, arguments); };
    Element.prototype.getBoundingClientRect = function () { rects++; return oRect.apply(this, arguments); };
    i.value = 's'; i.dispatchEvent(new Event('input', { bubbles: true }));
    const typing = { scrolls, rects };
    scrolls = 0; rects = 0;
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    const moving = { scrolls, rects };
    Element.prototype.scrollIntoView = oScroll;
    Element.prototype.getBoundingClientRect = oRect;
    return { typing, moving };
  });
  assert.deepEqual(measured.typing, { scrolls: 0, rects: 0 }, 'a keystroke measures nothing and scrolls nothing (' + JSON.stringify(measured.typing) + ')');
  assert.ok(measured.moving.scrolls > 0, 'while a keyboard move still scrolls the active row (' + JSON.stringify(measured.moving) + ')');

  // A query with forty rows, so there is somewhere to scroll to.
  await p.evaluate(() => { const i = document.getElementById('vpPalIn'); i.value = 's'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(300);
  const typed = await box();
  assert.equal(typed.scrollTop, 0, 'a keystroke leaves the list at the top, with the first row active (' + JSON.stringify(typed) + ')');

  for (let i = 0; i < 30; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(30); }
  const walked = await box();
  assert.ok(walked.scrollTop > 0, 'moving the highlight with the keyboard still scrolls the list (' + JSON.stringify(walked) + ')');
  assert.ok(walked.visible, 'and the active row is on screen after the walk (' + JSON.stringify(walked) + ')');

  for (let i = 0; i < 30; i++) { await p.keyboard.press('ArrowUp'); await p.waitForTimeout(30); }
  const back = await box();
  assert.ok(back.visible, 'walking back up leaves the active row on screen too (' + JSON.stringify(back) + ')');

  // Home and End still move, and still leave the active row visible.
  await p.keyboard.press('End');
  await p.waitForTimeout(200);
  const end = await box();
  assert.ok(end.visible, 'End leaves the last row on screen (' + JSON.stringify(end) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS typing reads no geometry and keyboard moves still scroll the active row into view (' + JSON.stringify({ typed: typed.scrollTop, walked: walked.scrollTop }) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
