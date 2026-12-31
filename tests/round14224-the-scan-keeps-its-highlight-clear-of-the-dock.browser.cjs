// Round 14224 (worker 5): the single-switch scan kept stepping through actions the person could not see. The card
// scrolled the grid clear of the mini dock once, when scanning began (revealControls), and paint() only moved the
// mark after that - so any page scroll during a scan carried the grid back under the dock and the highlight went
// with it. Measured at 390x844 with the dock parked at 72..274: after a 220px scroll the grid sat at 70..274 and the
// marked cell at 70..127, so 55-57px of its 57px height was under the dock while the scan went on to the next
// actions. The mark is revealed on every step now. The assertions are on window.scrollY coming back and on the
// marked cell's rect against the dock's, not on a picture, because a highlight under a floating panel is exactly
// what a screenshot makes hard to judge - and because "the mark is not covered" alone can be true by luck when the
// scan steps into a column the dock does not reach, which is why the scroll itself is asserted here.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot, errors }) => {
  // This guard needs the dock to go mini, and the dock only goes mini for an embed, so the embed answers like one.
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=8)clearInterval(t);},300);</script>' }));
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(2500);
  await p.evaluate(() => { window.scrollTo(0, Math.max(2000, document.body.scrollHeight - innerHeight)); window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 9000 });
  await p.evaluate(() => { const card = document.getElementById('switchCard431'); if (card) card.open = true; });
  await p.waitForFunction(() => document.querySelectorAll('#switchCard431 .switch-cell431').length === 9);
  const mark = () => p.evaluate(() => {
    const dock = document.getElementById('playerDock'), cell = document.querySelector('#switchCard431 .switch-cell431[data-current="true"]');
    const cells = Array.from(document.querySelectorAll('#switchCard431 .switch-cell431'));
    const R = (e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; };
    const covered = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0;
    const d = R(dock), m = cell ? R(cell) : null;
    return { idx: cells.indexOf(cell), dock: d, cell: m, covered: m ? covered(m, d) : null, scrollY: Math.round(scrollY), running: !document.getElementById('switchStop431').disabled };
  });
  await p.evaluate(() => document.getElementById('switchCard431').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await p.waitForTimeout(500);
  await p.selectOption('#switchRate431', '1000');
  await p.locator('#switchStart431').click();
  await p.waitForFunction(() => document.querySelector('#switchCard431 .switch-cell431[data-current="true"]') !== null, null, { timeout: 6000 });
  await p.waitForTimeout(1000);
  const before = await mark();
  assert.equal(before.covered, false, 'the scan starts with its first action clear of the dock (' + JSON.stringify(before) + ')');
  // the person scrolls the page while the scan runs; focus stays on Choose, so the scan keeps stepping
  await p.evaluate(() => { window.scrollBy({ top: 220, behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  await p.waitForTimeout(300);
  const moved = await mark();
  assert.equal(moved.covered, true, 'the scroll put the marked action under the dock, so this guard is not vacuous (' + JSON.stringify(moved) + ')');
  // the reveal itself: the next step brings the page back to where the grid clears the dock
  const returned = await p.waitForFunction((want) => Math.abs(scrollY - want) <= 8, before.scrollY, { timeout: 3000 }).then(() => true).catch(() => false);
  const settled = await mark();
  assert.ok(returned, 'the next step scrolled the grid clear of the dock again (from scrollY ' + moved.scrollY + ' back to ' + before.scrollY + ', now ' + settled.scrollY + ')');
  assert.equal(settled.covered, false, 'and the action it is on is clear of the dock (' + JSON.stringify(settled) + ')');
  const seen = [settled];
  let last = settled.idx;
  for (let i = 0; i < 3; i++) {
    await p.waitForFunction((prev) => {
      const cells = Array.from(document.querySelectorAll('#switchCard431 .switch-cell431'));
      return cells.findIndex((cell) => cell.getAttribute('data-current') === 'true') !== prev;
    }, last, { timeout: 6000 }).catch((e) => { throw new Error('round14224: the scan never moved to another action, so the highlight it measures was never there: ' + e.message); });
    const cleared = await p.waitForFunction(() => {
      const dock = document.getElementById('playerDock').getBoundingClientRect();
      const cell = document.querySelector('#switchCard431 .switch-cell431[data-current="true"]');
      if (!cell) return false;
      const r = cell.getBoundingClientRect();
      return !(Math.min(r.bottom, dock.bottom) - Math.max(r.top, dock.top) > 0 && Math.min(r.right, dock.right) - Math.max(r.left, dock.left) > 0);
    }, null, { timeout: 3000 }).then(() => true).catch(() => false);
    const m = await mark();
    seen.push(m);
    last = m.idx;
    assert.ok(cleared, 'the action the scan is on comes clear of the dock (step ' + (i + 2) + ': ' + JSON.stringify(m) + ')');
  }
  assert.ok(seen.length >= 3, 'the scan kept stepping after the scroll (' + JSON.stringify(seen.map((s) => s.idx)) + ')');
  assert.ok(seen.every((s) => s.running), 'the scan was still running through those steps');
  assert.deepEqual(errors, []);
  console.log('PASS the scan kept its highlight clear of the dock through steps ' + seen.map((s) => s.idx).join(',') + ' after a 220px scroll: scrollY ' + moved.scrollY + ' came back to ' + seen.map((s) => s.scrollY).join('/') + ' (dock ' + JSON.stringify(moved.dock) + ')');
  await p.evaluate(() => { const stop = document.getElementById('switchStop431'); if (stop && !stop.disabled) stop.click(); });
});
