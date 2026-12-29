// Round 14468 (w5, tooling): pins how the single-switch card steps, measured on the tip rather than assumed.
// Two clicks on Start in the same JS turn must not start a second timer: the highlight moved one cell per second at
// the 1s rate (0,1,2,3,4 sampled every 200ms) and never jumped two cells between samples. A cell the card itself marks
// aria-disabled (Previous file, on the first file of a queue) is stepped over in one move - the run goes 5 then 7 and
// never rests on 6. Stop puts the card back with its own sentence. A guard that fails here means the scan double-steps,
// stalls on an action it cannot run, or stops saying it stopped.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  await pick();
  await p.evaluate(() => { const c = document.getElementById('switchCard431'); if (c) c.open = true; });
  await p.waitForFunction(() => document.querySelectorAll('#switchCard431 .switch-cell431').length === 9);
  const marked = () => p.evaluate(() => Array.from(document.querySelectorAll('#switchCard431 .switch-cell431')).findIndex((c) => c.getAttribute('data-current') === 'true'));
  const disabled = await p.evaluate(() => Array.from(document.querySelectorAll('#switchCard431 .switch-cell431')).map((c) => c.getAttribute('aria-disabled') === 'true'));
  assert.equal(disabled.length, 9, 'the card draws nine actions (' + disabled.length + ')');
  assert.equal(disabled[6], true, 'and on the first file of a queue, Previous file is the one it cannot run (' + JSON.stringify(disabled) + ')');
  await p.selectOption('#switchRate431', '1000');
  await p.evaluate(() => { const b = document.getElementById('switchStart431'); b.click(); b.click(); });
  const seen = [];
  for (let i = 0; i < 45; i++) { await p.waitForTimeout(200); seen.push(await marked()); }
  const moved = seen.filter((v, i) => i === 0 || v !== seen[i - 1]);
  assert.ok(moved.length >= 6, 'the scan keeps stepping (' + JSON.stringify(moved) + ')');
  assert.equal(moved[0], 0, 'it starts at the first action (' + JSON.stringify(moved) + ')');
  for (let i = 1; i < moved.length; i++) {
    const step = (moved[i] - moved[i - 1] + 9) % 9;
    const skipped = (moved[i - 1] + 1) % 9;
    const legalSkip = step === 2 && skipped === 6 && disabled[6];
    assert.ok(step === 1 || legalSkip, 'every step is one action, or two when the one between them cannot run - so a second click started no second timer (' + JSON.stringify(moved) + ')');
  }
  assert.ok(!moved.includes(6), 'the action it cannot run is stepped over, never rested on (' + JSON.stringify(moved) + ')');
  assert.ok(moved.includes(5) && moved.includes(7), 'and the run goes from the one before it to the one after (' + JSON.stringify(moved) + ')');
  await p.evaluate(() => { const s = document.getElementById('switchStop431'); if (s && !s.disabled) s.click(); });
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => ({ status: (document.getElementById('switchStatus431').textContent || '').trim(), running: !document.getElementById('switchStop431').disabled }));
  assert.equal(after.running, false, 'Stop stops it (' + JSON.stringify(after) + ')');
  assert.equal(after.status, 'Scanning is off. Playback is unchanged.', 'and says so in its own words (' + JSON.stringify(after.status) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the scan steps one action per tick (' + moved.join(',') + '), steps over the disabled one, and Stop says it stopped');
});
