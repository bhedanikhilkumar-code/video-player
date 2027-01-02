// Round 9071: the two accessibility cards never said why their controls were dead.
//
// With no video open at all, the single-switch card shows Start, Stop and Choose disabled under
// "Scanning is off. Playback is unchanged.", and the pointer-rest card shows "Enable pointer rest"
// disabled under "Pointer rest is off. Buttons still work with a click or keyboard." Neither sentence
// mentions the thing that is missing, so a person who opens these cards finds dead controls and no
// reason for them. Worse, two cells in each grid - "Previous video in queue" and "Next video in queue" -
// were still enabled, and choosing one announced "Action chosen: Previous video in queue" for an action
// that did nothing.
//
// With nothing open both cards now say to load a video first, and no cell in either grid offers an
// action that cannot run.
const assert = require('node:assert/strict');

const switchStatus = (p) => p.evaluate(() => document.getElementById('switchStatus431').textContent.trim());
const dwellStatus = (p) => p.evaluate(() => document.getElementById('dwellStatus432').textContent.trim());
const switchCells = (p) => p.evaluate(() => [...document.querySelectorAll('.switch-cell431')]
  .map((c) => ({ txt: c.textContent.trim(), dis: c.getAttribute('aria-disabled') })));
const dwellCells = (p) => p.evaluate(() => [...document.querySelectorAll('.dwell-action432')]
  .map((b) => ({ txt: b.textContent.trim(), dis: b.disabled })));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();                                   // nothing open: no link video, no picked file
  await p.evaluate(() => { ['switchCard431', 'dwellCard432'].forEach((id) => { const c = document.getElementById(id); if (c) c.open = true; }); });
  await p.waitForTimeout(400);

  assert.match(await switchStatus(p), /Load a video first/, 'the switch card names the missing video');
  assert.match(await dwellStatus(p), /Load a video first/, 'the pointer-rest card names the missing video');

  const sw = await switchCells(p);
  assert.ok(sw.length > 0, 'the switch grid is there');
  assert.deepEqual(sw.filter((c) => c.dis !== 'true').map((c) => c.txt), [],
    'no switch cell offers an action while nothing is open');

  const dw = await dwellCells(p);
  assert.ok(dw.length > 0, 'the pointer-rest grid is there');
  assert.deepEqual(dw.filter((c) => !c.dis).map((c) => c.txt), [],
    'no pointer-rest cell offers an action while nothing is open');

  // The false confirmation: choosing a cell that cannot run must not claim it did.
  await p.evaluate(() => { const b = document.querySelector('.dwell-action432:not([disabled])'); if (b) b.click(); });
  await p.waitForTimeout(300);
  assert.doesNotMatch(await dwellStatus(p), /Action chosen/,
    'nothing announces a chosen action while there is nothing to act on');

  // With a video open the cards go back to their own words and offer their actions again.
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.waitForTimeout(500);
  assert.doesNotMatch(await switchStatus(p), /Load a video first/, 'the switch card drops the hint once a video is open');
  assert.match(await switchStatus(p), /Scanning is off/, 'and goes back to its own state line');
  assert.doesNotMatch(await dwellStatus(p), /Load a video first/, 'the pointer-rest card drops the hint too');
  assert.match(await dwellStatus(p), /Pointer rest is off/, 'and goes back to its own state line');
  assert.equal((await dwellCells(p)).filter((c) => !c.dis && c.txt === 'Play or pause').length, 1,
    'the play action is offered again with a video open');

  assert.deepEqual(errors, []);
  console.log('PASS dead controls name the reason');
}).catch((e) => { console.error(e); process.exitCode = 1; });
