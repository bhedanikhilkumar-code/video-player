// Round 3377: with a real sleep timer running, the pill's own controls must work.
// The pill is interactive exactly when a timer runs (pill.inert = !on). Two things were wrong:
// the note that clears the pill was lifted by a fixed 72px, which assumed a one-line pill, and on
// a 320px phone a long countdown wraps the pill to 120px tall - the note landed on top of it and
// swallowed the taps on +10 and the x. A tap there dismissed the note and the timer kept counting.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  const tapAt = async (x, y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await p.waitForTimeout(70);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const secs = async () => p.evaluate(() => {
    const m = /(\d+):(\d\d):(\d\d)/.exec(document.getElementById('sleepPill').textContent || '');
    return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : null;
  });
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(250);
  await p.evaluate(() => {
    const chips = [...document.querySelectorAll('#sleepChips .chip, #sleepChips button')];
    const sixty = chips.find((c) => /60/.test(c.textContent || ''));
    (sixty || chips[chips.length - 1]).click();
  });
  await p.waitForFunction(() => { const pl = document.getElementById('sleepPill'); return pl && pl.classList.contains('show') && pl.inert === false; }, null, { timeout: 6000 });
  await p.waitForTimeout(300);
  const started = await secs();
  assert.ok(started && started > 3000, 'a real timer is running (' + started + ')');

  // The note that says the timer was set must not sit on the pill.
  await p.evaluate(() => window.toast('Sleep timer set'));
  await p.waitForTimeout(350);
  const geom = await p.evaluate(() => {
    const pl = document.getElementById('sleepPill').getBoundingClientRect();
    const t = document.getElementById('vpToast').getBoundingClientRect();
    return { pill: [Math.round(pl.top), Math.round(pl.bottom), Math.round(pl.height)], toast: [Math.round(t.top), Math.round(t.bottom)], overlap: !(t.bottom <= pl.top || t.top >= pl.bottom) };
  });
  assert.ok(!geom.overlap, 'the note does not cover the timer pill (' + JSON.stringify(geom) + ')');

  // +10 really extends the timer.
  const before = await secs();
  const plus = await p.evaluate(() => { const r = document.getElementById('sleepPillPlus').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; });
  await tapAt(plus.x, plus.y);
  await p.waitForTimeout(500);
  const after = await secs();
  assert.ok(after >= before + 540, 'the +10 button extends the timer (' + before + ' -> ' + after + ')');

  // The x cancels it and the pill goes away.
  const off = await p.evaluate(() => { const r = document.getElementById('sleepPillOff').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; });
  await tapAt(off.x, off.y);
  await p.waitForTimeout(600);
  const gone = await p.evaluate(() => { const pl = document.getElementById('sleepPill'); return { show: pl.classList.contains('show'), inert: pl.inert }; });
  assert.ok(!gone.show && gone.inert, 'the x cancels the timer and the pill goes away (' + JSON.stringify(gone) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the timer pill is tappable with a live timer: note clear, +10 extends, x cancels');
});
