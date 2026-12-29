// Round 14605 (w15): the A-B repeat read "Repeating 0:05 to 0:08" over a device file and the file ran straight past B. The
// readout is honest; playback ignored it. Measured on the base tree: A set at 5 s and B at 8 s through #aBtn and #bBtn, then
// played from 8 s, and the element reached 12.21 s in four seconds and never came back to 5.
// The page already carries a device-file loop engine for the practice loops (round 8857); this round hands it the pair.
const assert = require('node:assert');
require('./local-fixture.cjs')();  // round 14633: the /tmp fixture this guard names, written if missing
const harness = require('./round538-harness.cjs');
const FIXTURE = '/tmp/fixture60.mp4';
const SECOND = '/tmp/fixture30.mp4';
const label = (p) => p.evaluate(() => { const e = document.getElementById('abLabel'); return (e.innerText || e.textContent || '').trim(); });
const wrapped = (t) => t.some((x, i) => i > 0 && x < t[i - 1] - 1);
const peak = (t) => Math.max.apply(null, t);
const last = (t) => t[t.length - 1];
const sample = (p, from, ms) => p.evaluate(async ([from, ms]) => {
  const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
  v.currentTime = from; await wait(300);
  v.play().catch(() => {});
  const out = [];
  for (let i = 0; i < Math.round(ms / 100); i++) { await wait(100); out.push(Number(v.currentTime.toFixed(2))); }
  v.pause();
  return out;
}, [from, ms]);

harness(async ({ p, c, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  await p.locator('#lpFile').setInputFiles(FIXTURE);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });

  // Control: with no A-B set, the file must run past 8 s and never jump back. The fix must not loop every file.
  const control = await sample(p, 7.5, 2500);
  const startLabel = await label(p);
  assert.ok(!/^Repeating/.test(startLabel), 'a fresh page already claimed a repeat: "' + startLabel + '"');
  assert.ok(!wrapped(control), 'a file with no A-B set jumped back mid-play: ' + JSON.stringify(control));
  assert.ok(last(control) > 9, 'the control file did not play past 8 s: it ended at ' + last(control));

  // Set A at 5 s and B at 8 s the way a person does: put the playhead there and press the chip.
  await p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    v.currentTime = 5; await wait(700); document.getElementById('aBtn').click(); await wait(400);
    v.currentTime = 8; await wait(700); document.getElementById('bBtn').click(); await wait(400);
    v.pause();
  });
  const setLabel = await label(p);
  assert.strictEqual(setLabel, 'Repeating 0:05 to 0:08', 'the readout after setting A at 5 and B at 8 said "' + setLabel + '"');

  const looped = await sample(p, 7.5, 4000);
  assert.ok(wrapped(looped), 'the file never came back to A: from 7.5 s it ran to ' + peak(looped) + ' s with B at 8 s');
  assert.ok(peak(looped) < 9.2, 'the file ran past B before it wrapped: peak ' + peak(looped) + ' s with B at 8 s');
  assert.strictEqual(await label(p), 'Repeating 0:05 to 0:08', 'the readout changed while the loop ran');

  // Clear A-B: the loop must stop and the file must run to its end again.
  await p.click('#abClearBtn');
  await new Promise((r) => setTimeout(r, 300));
  assert.strictEqual(await label(p), 'Off', 'Clear left the readout at "' + (await label(p)) + '"');
  const afterClear = await sample(p, 7.5, 2500);
  assert.ok(!wrapped(afterClear), 'the file still looped after Clear A-B: ' + JSON.stringify(afterClear));
  assert.ok(last(afterClear) > 9, 'the file did not run past 8 s after Clear: it ended at ' + last(afterClear));

  // B before A: the app must say so and must not arm a loop it cannot honour.
  await p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    v.currentTime = 5; await wait(700); document.getElementById('aBtn').click(); await wait(400);
    v.currentTime = 3; await wait(700); document.getElementById('bBtn').click(); await wait(400);
    v.pause();
  });
  const badB = await label(p);
  assert.ok(/after A/.test(badB), 'setting B before A said "' + badB + '" instead of naming the rule');
  const afterBadB = await sample(p, 7.5, 2500);
  assert.ok(!wrapped(afterBadB), 'a refused B still armed a loop: ' + JSON.stringify(afterBadB));

  // A second device file must not inherit the first one's loop.
  await p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    v.currentTime = 5; await wait(700); document.getElementById('aBtn').click(); await wait(400);
    v.currentTime = 8; await wait(700); document.getElementById('bBtn').click(); await wait(400);
    v.pause();
  });
  await p.locator('#lpFile').setInputFiles(SECOND);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2 && lpVideo.duration > 0 && lpVideo.duration < 40, null, { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 800));
  const secondLabel = await label(p);
  assert.strictEqual(secondLabel, 'Off', 'the second file kept the first file\'s A-B: readout "' + secondLabel + '"');
  const second = await sample(p, 7.5, 2500);
  assert.ok(!wrapped(second), 'the second file looped on the first file\'s A-B: ' + JSON.stringify(second));

  console.log('PASS round14605 (start label "' + startLabel + '"): the A-B repeat loops a device file - wrap at ' + peak(looped) + ' s back to A, control ran to ' + last(control) + ' s, after Clear to ' + last(afterClear) + ' s, second file Off');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
