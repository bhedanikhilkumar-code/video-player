// Round 11213 (worker 19): the Undo path caught every error from the undo's own work and then printed the done message
// anyway, so "Queue restored" (and every sibling sentence) could be said over a restore that threw and never happened.
// This is the rule round 8851 built for a refused write, one case out: the app must not claim an undo it did not do.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const note = () => p.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');

  // A real undo path that throws: the offer is the app's own (window.vpToastUndo), and its work throws the way a restore
  // whose store write or repaint dies would.
  const offered = await p.evaluate(() => {
    if (typeof window.vpToastUndo !== 'function') return 'no vpToastUndo';
    window.vpToastUndo('Pretend action', function () { throw new Error('the undo work died'); }, 'Pretend restored');
    return document.querySelector('.vp-undo') ? 'offered' : 'no undo button';
  });
  assert.equal(offered, 'offered', 'the app offers an Undo: ' + offered);
  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const said = await note();
  assert.ok(!/Pretend restored/.test(said),
    'an undo whose work threw does not claim it worked: "' + said + '"');

  // The control: the same offer with work that does not throw still says so, so a fix that silences every undo cannot pass.
  const offered2 = await p.evaluate(() => {
    window.vpToastUndo('Pretend action', function () {}, 'Pretend restored');
    return document.querySelector('.vp-undo') ? 'offered' : 'no undo button';
  });
  assert.equal(offered2, 'offered', 'the app offers the second Undo: ' + offered2);
  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const said2 = await note();
  assert.ok(/Pretend restored/.test(said2), 'an undo that worked still says so: "' + said2 + '"');
  console.log('PASS an undo that threw does not claim it worked, and one that worked still does');
}).catch((e) => { console.error(e); process.exitCode = 1; });
