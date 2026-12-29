// Round 9072: a disabled chip was drawn exactly like a live one.
//
// The app fades a disabled .btn (opacity .55, cursor not-allowed) and a disabled button inside #lp, but
// nothing reached a disabled .chip anywhere else: it kept full opacity, normal ink and cursor: pointer,
// so the app was telling the person to click something it would ignore. Measured with nothing open, 35
// visible chips were disabled and drawn live, across thirteen cards - Start scanning, Enable pointer
// rest, the transcript and subtitle editors, the calibration and handout cards, the run sheet, the
// library's Play all / Add all rows.
//
// One rule covers all of them, and the sweep below is the guard: no visible disabled chip may be drawn
// live, in any state, and a live chip must still look live so the rule cannot over-reach.
const assert = require('node:assert/strict');

const liveDisabledChips = (p) => p.evaluate(() => {
  const out = [];
  document.querySelectorAll('.chip').forEach((e) => {
    const hard = e.disabled === true || e.hasAttribute('disabled');
    if (!hard) return;
    const s = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return;                    // off screen in this state
    if (s.opacity === '1' && s.cursor === 'pointer') {
      out.push((e.id || e.textContent.trim().slice(0, 24)) + ' op=' + s.opacity + ' cur=' + s.cursor);
    }
  });
  return out;
});
const look = (p, id) => p.evaluate((i) => {
  const e = document.getElementById(i);
  if (!e) return null;
  const s = getComputedStyle(e);
  return { disabled: e.disabled === true, op: s.opacity, cur: s.cursor };
}, id);

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();                                                    // nothing open
  await p.waitForTimeout(500);
  assert.deepEqual(await liveDisabledChips(p), [],
    'no disabled chip is drawn as a live control while nothing is open');

  const start = await look(p, 'switchStart431');
  assert.equal(start.disabled, true, 'Start scanning is disabled with nothing open');
  assert.notEqual(start.op, '1', 'and it is faded (' + start.op + ')');
  assert.equal(start.cur, 'not-allowed', 'and it does not invite a click (' + start.cur + ')');

  // The rule must not reach a live chip: this one is enabled and keeps its live appearance.
  const liveChip = await p.evaluate(() => {
    const e = [...document.querySelectorAll('.chip')].find((b) => !b.disabled && !b.hasAttribute('disabled')
      && b.getBoundingClientRect().width > 0 && !b.classList.contains('active'));
    if (!e) return null;
    const s = getComputedStyle(e);
    return { id: e.id || e.textContent.trim().slice(0, 20), op: s.opacity, cur: s.cursor };
  });
  assert.ok(liveChip, 'a live chip is on screen');
  assert.equal(liveChip.op, '1', 'a live chip is not faded (' + liveChip.id + ')');
  assert.equal(liveChip.cur, 'pointer', 'a live chip still invites a click (' + liveChip.id + ')');

  // A second state, with a video open: the same sweep, so the rule holds where the page has more on it.
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.waitForTimeout(600);
  assert.deepEqual(await liveDisabledChips(p), [],
    'no disabled chip is drawn as a live control with a video open either');

  assert.deepEqual(errors, []);
  console.log('PASS disabled chips look disabled');
}).catch((e) => { console.error(e); process.exitCode = 1; });
