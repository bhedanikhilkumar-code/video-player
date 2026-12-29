// Round 9068: a paused scan still shows where it will continue from.
//
// Pressing Start marks the cell the highlight is on, but any pause - looking away, leaving the card,
// switching tabs, moving focus - cleared the mark, so the person resuming had no way to see which action
// the scan would land on next. The status line said the scan was paused; nothing said where it stopped.
//
// The cell the scan will continue from now stays marked while paused, and it reads as paused rather than
// running: a dashed outline on the plain background instead of the solid outline on the filled chip.
const assert = require('node:assert/strict');

const marked = (p) => p.evaluate(() => [...document.querySelectorAll('.switch-cell431')]
  .map((c, i) => ({ i, cur: c.getAttribute('aria-current'), paused: c.getAttribute('data-paused') }))
  .filter((c) => c.cur === 'true'));
const chooseText = (p) => p.evaluate(() => document.getElementById('switchChoose431').textContent.trim());

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.locator('#switchCard431 > summary').click();
  await p.waitForTimeout(300);

  await p.locator('#switchStart431').click();
  await p.waitForTimeout(2400);                       // one move on the 2s interval
  const running = await marked(p);
  assert.equal(running.length, 1, 'running: exactly one cell is current');
  const at = running[0].i;
  assert.ok(at > 0, 'the highlight moved at least once (' + at + ')');
  assert.equal(running[0].paused, 'false', 'running: the current cell does not read as paused');

  // Look away: the scan pauses. The cell it will resume on stays marked, and reads as paused.
  await p.evaluate(() => document.getElementById('libSearch').focus());
  await p.waitForTimeout(400);
  assert.match(await chooseText(p), /Resume scanning/, 'the button says the scan is paused');
  const held = await marked(p);
  assert.equal(held.length, 1, 'paused: exactly one cell is still marked');
  assert.equal(held[0].i, at, 'paused: the same cell the scan stopped on is the one marked');
  assert.equal(held[0].paused, 'true', 'paused: the marked cell reads as paused, not running');

  // Resume: the mark stops reading as paused, and the scan continues from the next cell.
  await p.locator('#switchChoose431').click();
  await p.waitForTimeout(300);
  const resumed = await marked(p);
  assert.equal(resumed.length, 1, 'resumed: still one cell marked');
  assert.equal(resumed[0].i, at, 'resumed: the mark stays on the cell it resumes from');
  assert.equal(resumed[0].paused, 'false', 'resumed: the mark reads as running again');

  await p.waitForTimeout(2400);
  const next = await marked(p);
  assert.equal(next.length, 1, 'after one more move: one cell marked');
  assert.equal(next[0].i, (at + 1) % 9, 'the scan continued from the cell it was paused on');

  assert.deepEqual(errors, []);
  console.log('PASS a paused scan keeps its place');
}).catch((e) => { console.error(e); process.exitCode = 1; });
