// Round 10072: the local practice loop lives in memory, and nothing claims otherwise.
//
// A comment from round 7459 said the loop is remembered per device file under vp-lploops.v1. Measured: setting A and B
// writes no loop store, and the storage card never names it. This pins that, so the comment cannot drift back into a claim
// the code does not make.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, openSource, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await openSource();
  await p.waitForTimeout(900);

  const out = await p.evaluate(async () => {
    const btns = Array.from(document.querySelectorAll('#lpLoopBox button'));
    const a = btns.find((b) => /set\s*a/i.test(b.textContent));
    const b = btns.find((b) => /set\s*b/i.test(b.textContent));
    const vid = document.getElementById('lpVideo');
    if (vid) vid.currentTime = 0.5;
    if (a) a.click();
    await new Promise((r) => setTimeout(r, 300));
    if (vid) vid.currentTime = 1.7;
    if (b) b.click();
    await new Promise((r) => setTimeout(r, 900));
    const loopKeys = Object.keys(localStorage).filter((k) => /loop/i.test(k));
    const msg = (document.getElementById('lpLoopMsg') || {}).textContent || '';
    return { aFound: !!a, bFound: !!b, msg: msg.trim(), loopKeys };
  });

  assert.ok(out.aFound && out.bFound, 'the loop chips are on the page: ' + JSON.stringify(out));
  assert.ok(out.msg.indexOf('Loop active') >= 0, 'the loop is live while the file is open: ' + JSON.stringify(out.msg));
  assert.deepEqual(out.loopKeys, [], 'setting a loop writes no loop store: ' + JSON.stringify(out.loopKeys));

  assert.deepEqual(errors, []);
  console.log('PASS the local loop is not remembered, and nothing claims it is');
}).catch(e => { console.error(e); process.exitCode = 1; });
