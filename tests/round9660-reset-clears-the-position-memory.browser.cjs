// Round 9660 (w2): the guard round 9193 left behind found the sixth store the reset walks past. vp-lp-pos.v1
// is the per-file position memory - the sibling of vp-lp.v1, which the reset list has always cleared - and it
// already rides the backup, so a fresh start kept yesterday's place in every device file with nothing to lose.
// The other store the guard found, vp-dl-req.v1, is not a choice: it records which download request produced
// which file and is written again by the next download, so it is named with that reason instead of cleared.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ 'file|a.webm': 42.5, 'file|b.webm': 7 }));
    localStorage.setItem('vp-dl-req.v1', JSON.stringify({ req123: 'file|a.webm' }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  assert.ok(await p.evaluate(() => !!localStorage.getItem('vp-lp-pos.v1')), 'the position memory was seeded');

  await p.evaluate(() => { const b = document.getElementById('resetAllBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    const d = document.getElementById('vpAskBg');
    const bs = Array.from(d.querySelectorAll('button'));
    bs[bs.length - 1].click();
  });
  await p.waitForTimeout(1500);

  const after = await p.evaluate(() => ({
    pos: localStorage.getItem('vp-lp-pos.v1'),
    req: localStorage.getItem('vp-dl-req.v1')
  }));
  assert.equal(after.pos, null, 'Reset to default clears the per-file position memory');
  assert.ok(after.req !== null, 'and leaves the download request record, which is bookkeeping rather than a choice (' + after.req + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the reset clears the per-file position memory and leaves the download record');
}).catch((e) => { console.error(e); process.exitCode = 1; });
