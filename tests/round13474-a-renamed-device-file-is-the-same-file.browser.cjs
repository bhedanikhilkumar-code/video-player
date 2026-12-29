// GUARD-BUDGET: 60 s - it opens the same bytes under three names, each with a short play.
// Round NUM (lane 13): a renamed device file is the same file.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  const open = async (name, buffer) => {
    await p.locator('#lpFile').setInputFiles({ name, mimeType: 'video/mp4', buffer: buffer || bytes });
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    await p.evaluate(() => lpVideo.play().catch(() => {}));
    await p.waitForTimeout(1200);
    await p.evaluate(() => lpVideo.pause());
  };
  const hist = async () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}'); } catch (e) { return {}; } });
  const rowFor = (m, name) => Object.keys(m).filter((k) => m[k] && m[k].n === name).map((k) => m[k]);

  await open('clip.mp4');
  const first = await hist();
  assert.equal(rowFor(first, 'clip.mp4').length, 1, 'the first open records the file once, saw ' + JSON.stringify(first));

  // the same bytes, renamed: one file, so one row, and it knows it has been opened twice
  await open('clip-renamed.mp4');
  await p.waitForTimeout(1500);
  const after = await hist();
  const renamed = rowFor(after, 'clip-renamed.mp4');
  assert.equal(renamed.length, 1, 'a renamed file is one row under its new name, saw ' + JSON.stringify(after));
  assert.equal(renamed[0].p, 2, 'and the count of opens came with it, saw ' + JSON.stringify(renamed[0]));
  assert.equal(rowFor(after, 'clip.mp4').length, 0, 'and the row under the old name is gone, not left beside it, saw ' + JSON.stringify(after));
  assert.equal(Object.keys(after).length, 1, 'the store holds one row after a rename, not two, saw ' + JSON.stringify(Object.keys(after)));

  // a different file of the same size keeps its own row: the fingerprint, not the size, is what moves a row
  await p.evaluate(() => {
    const m = JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}');
    m['file:other.mp4|' + 384238 + '|1'] = { p: 7, t: 1, d: 30, n: 'other.mp4', pf: 'deadbeef' };
    localStorage.setItem('vp-lphist.v1', JSON.stringify(m));
  });
  await open('clip.mp4');
  await p.waitForTimeout(1500);
  const third = await hist();
  assert.equal(rowFor(third, 'other.mp4').length, 1, 'a file of the same size and a different fingerprint keeps its row, saw ' + JSON.stringify(third));
  assert.equal(rowFor(third, 'other.mp4')[0].p, 7, 'and its count is untouched, saw ' + JSON.stringify(rowFor(third, 'other.mp4')[0]));

  // a row written before this round carries no fingerprint: 13419's name-and-size rule still finds it
  await p.evaluate(() => {
    const m = JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}');
    m['file:legacy.mp4|384238|1'] = { p: 5, t: 2, d: 30, n: 'legacy.mp4' };
    localStorage.setItem('vp-lphist.v1', JSON.stringify(m));
  });
  await open('legacy.mp4');
  await p.waitForTimeout(1500);
  const fourth = await hist();
  const legacy = rowFor(fourth, 'legacy.mp4');
  assert.equal(legacy.length, 1, 'a row from before this round is still one row, saw ' + JSON.stringify(fourth));
  assert.ok(legacy[0].p >= 6, 'and its count still counts this open, saw ' + JSON.stringify(legacy[0]));

  console.log('PASS NUM: a renamed device file keeps its row, its count and its place; same-size different files stay apart; a row from before this round still counts');
  process.exit(0);
}).catch((e) => { console.error('FAIL NUM: ' + e.message); process.exit(1); });
