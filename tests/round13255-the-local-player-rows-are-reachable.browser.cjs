// Round 13255: the eight local-player rows are reachable after one action - a local file open.
//
// Round 13258 put eight What's-new targets into round8753's STATE_GATED, each naming the state it waits for, because that
// guard cannot open a local file and those controls have no size until one is. That exclusion is honest but it is not
// proof: eight rows then rest on "the guard cannot reach this state". This guard reaches it. One action - a local file
// chosen in the local player - and each of the eight must be on the page and sized, so a row that points at a control
// nobody can see fails here rather than being excused there.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const EIGHT = ['#lpPitchRow', '#lpShotCopyBtn', '#lpSilBtn', '#lpLoudBtn', '#lpSinkBtn', '#lpInfoBtn278',
    '#lpChAutoRow278', '#lpLoopCountRow278'];
  const measure = () => p.evaluate((sels) => sels.map((sel) => {
    const el = document.querySelector(sel);
    if (!el) return [sel, 'missing', ''];
    const r = el.getBoundingClientRect();
    return [sel, Math.round(r.width) + 'x' + Math.round(r.height), getComputedStyle(el).display];
  }), EIGHT);
  const sized = (row) => row[1] !== 'missing' && !/^0x|x0$/.test(row[1]);

  const before = await measure();
  assert.equal(before.filter((row) => row[1] !== 'missing').length, EIGHT.length,
    'all eight controls are on the page before a file is open, which is why 13258 excludes them rather than calling them dead: ' + JSON.stringify(before));
  assert.ok(before.some((row) => !sized(row)),
    'and at least one has no size until a file is open, which is the state 13258 names: ' + JSON.stringify(before));

  await p.setInputFiles('#lpFile', __dirname + '/round9192-dark-frame.mp4');
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(300);

  const after = await measure();
  assert.deepEqual(after.filter((row) => !sized(row)), [],
    'after one action - a local file open - every one of the eight has size: ' + JSON.stringify(after));
  console.log('round13255: ' + EIGHT.length + ' local-player rows the What\'s new list points at, every one sized after one file open: ' +
    JSON.stringify(after.map((r) => r[0].replace('#', '') + ' ' + r[1])));
});
