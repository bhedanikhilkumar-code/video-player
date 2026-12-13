// Round 9480 (w2): the sweep that found round 9479, kept as a test.
//
// Round 9479 came out of pressing every pressed control once, reloading, and comparing. This keeps the half of
// that sweep a test can hold: a preference a control writes that the restore list in the prefs block never
// reads back, so the app accepts a choice and forgets it on the next load. The other half - a control that never
// stores its state at all, which is what round 9479 fixed - cannot be swept this way, because session state
// (mute, loop this file, car mode, play/pause) legitimately resets and nothing distinguishes the two from the
// outside. That half needs a test per control, like round 9479's.
//
// The test presses every visible button that carries aria-pressed, collects the preference keys whose value
// changed, reloads, presses one control twice so the app writes its in-memory preferences again, and checks
// every key came back. Comparing the stored copy straight after a reload would prove nothing: the app only
// writes that store when a preference changes, so the copy from before the reload is still sitting there.
//
// The floors are there so the test cannot pass by pressing nothing: on this tree the sweep presses 56 controls
// and changes 41 preference keys.
const assert = require('node:assert/strict');

// Keys a control writes that are deliberately not carried across a reload, each with the reason it is session
// state. Empty today: the nine controls that do not survive a reload (mute, loop this file, play/pause, car mode,
// stop after this video, guest session, library notes search, archive rows) keep no preference at all.
const SESSION_ONLY = {};

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  const flat = (o, pre, out) => {
    Object.keys(o || {}).forEach((k) => {
      const v = o[k], kk = pre ? pre + '.' + k : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, kk, out); else out[kk] = JSON.stringify(v);
    });
    return out;
  };
  const snap = async () => flat(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}')), '', {});
  const openAll = () => p.evaluate(() => {
    document.querySelectorAll('section.collapsible.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
  });

  await openAll();
  await p.waitForTimeout(700);
  const ids = await p.evaluate(() => [...document.querySelectorAll('[aria-pressed]')]
    .filter((b) => b.tagName === 'BUTTON' && b.id && b.getBoundingClientRect().height > 0).map((b) => b.id));
  assert.ok(ids.length > 30, 'there are controls to press (' + ids.length + ')');

  const before = await snap();
  for (const id of ids) {
    await p.evaluate((i) => { const b = document.getElementById(i); if (b && !b.disabled) b.click(); }, id);
    await p.waitForTimeout(25);
    // A control that opens a dialog must not swallow the rest of the sweep.
    await p.keyboard.press('Escape');
  }
  await p.waitForTimeout(400);
  const after = await snap();

  const changed = Object.keys(after).filter((k) => after[k] !== before[k]);
  assert.ok(changed.length > 20, 'the sweep moved a real share of the preferences (' + changed.length + ' keys)');

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  // Comparing localStorage straight after a reload proves nothing: the app only writes the store when a
  // preference changes, so the stale copy from before the reload is still sitting there. One control pressed
  // twice - on and back off - makes the app write its in-memory preferences again, and that is what gets read.
  await p.evaluate(() => {
    const b = document.getElementById('statsPlaysBtn');
    if (b) { b.click(); b.click(); }
  });
  await p.waitForTimeout(400);
  const reloaded = await snap();

  const lost = changed.filter((k) => !(k in SESSION_ONLY) && reloaded[k] !== after[k]);
  assert.deepEqual(lost.map((k) => k + ': was ' + after[k] + ', came back ' + reloaded[k]), [],
    'every preference a control wrote came back after the reload');

  assert.deepEqual(errors, []);
  console.log('PASS ' + changed.length + ' preference keys were written by the controls and every one came back after a reload');
}).catch((e) => { console.error(e); process.exitCode = 1; });
