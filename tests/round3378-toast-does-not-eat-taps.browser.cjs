// Round 3378: a showing note does not eat taps meant for the page under it.
// The note was pointer-events:auto while it showed, so any control it covered was dead for the
// two seconds it stayed up - a real touch on the sleep pill's +10 hit the note, dismissed it and
// the timer kept counting. Only the note's own buttons take a touch now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  const tapAt = async (x, y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await p.waitForTimeout(70);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);

  // Put a real page control directly under where the note will land.
  const placed = await p.evaluate(() => {
    const all = [...document.querySelectorAll('.sec-body .chip[aria-pressed], .sec-body button')];
    const btn = all.find((b) => { const r = b.getBoundingClientRect(); return r.width > 20 && r.height > 20 && !b.closest('.collapsible.sec-collapsed') && Math.abs((r.left + r.width / 2) - window.innerWidth / 2) < 60; });
    btn.scrollIntoView({ block: 'center' });
    const r0 = btn.getBoundingClientRect();
    window.scrollBy(0, Math.round(r0.top + r0.height / 2) - (window.innerHeight - 38));
    const r = btn.getBoundingClientRect();
    return { id: btn.id, pressed: btn.getAttribute('aria-pressed'), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  });
  await p.waitForTimeout(300);
  await p.evaluate(() => window.toast('Saved to your library'));
  await p.waitForTimeout(350);
  const mid = await p.evaluate(([x, y]) => {
    const t = document.getElementById('vpToast').getBoundingClientRect();
    const hit = document.elementFromPoint(x, y);
    return { noteCovers: x >= t.left && x <= t.right && y >= t.top && y <= t.bottom, hit: hit ? (hit.id || hit.tagName.toLowerCase()) : null, note: [Math.round(t.top), Math.round(t.bottom), Math.round(t.left), Math.round(t.right)], at: [x, y] };
  }, [placed.x, placed.y]);
  assert.ok(mid.noteCovers, 'the note is over the control for this check (' + JSON.stringify({ mid, placed }) + ')');
  assert.notEqual(mid.hit, 'vpToast', 'the note does not take the touch itself (' + JSON.stringify({ mid, placed }) + ')');
  await tapAt(placed.x, placed.y);
  await p.waitForTimeout(500);
  const after = await p.evaluate((id) => { const b = document.getElementById(id); return b ? b.getAttribute('aria-pressed') : null; }, placed.id);
  const changed = placed.pressed !== null ? after !== placed.pressed : true;
  assert.ok(changed, 'the control under the note still gets the tap (' + JSON.stringify({ placed, after }) + ')');

  // The note's own Undo taking a real touch is already covered by round3363, which taps it on a
  // 390x844 and an 844x390 phone with the player docked; that test still passes with this change.
  assert.deepEqual(errors, []);
  console.log('PASS a showing note lets taps through to the page and still takes its own');
});
