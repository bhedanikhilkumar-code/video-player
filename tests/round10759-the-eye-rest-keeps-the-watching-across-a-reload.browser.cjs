// Round 10759 (w12): the eye rest promises a rest after twenty minutes of watching, and a reload threw the watching away.
//
// Round 10738 gave the break reminder's own watching a store for one sitting - a reload inside ten minutes keeps what was
// watched, and a return after that starts fresh. The eye rest counts the same thing next door and was left out: its count
// lived only in the page, so every reload started it again from zero and the rest the setting promises ("After this much
// watching, the video pauses for a 20 second eye break and then continues") simply never came for anyone who reloads, or
// whose phone puts the app away and brings it back. Nothing said so; the counter just began again.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, pick, files }) => {
  const drive = (ticks) => p.evaluate((n) => {
    for (let i = 0; i < n; i++) window.__vpEyeTick268();
    const o = document.getElementById('eyeOverlay268');
    return { up: !!(o && !o.hidden), h3: o ? o.querySelector('h3').textContent : null };
  }, ticks);
  const start = async () => {
    await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
    await pick([files[0]]);
    await p.locator('#lpVideo').evaluate((v) => { v.volume = 0; return v.play(); });
    await p.waitForTimeout(500);
  };
  const store = () => p.evaluate(() => localStorage.getItem('vp-eyewatch.v1'));

  await boot();
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.eyeRest = 20;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await start();

  // nineteen minutes of watching: no rest yet, and the watching is written down as it happens
  const nineteen = await drive(1150);
  assert.equal(nineteen.up, false, 'nineteen minutes of watching is not twenty: ' + JSON.stringify(nineteen));
  const saved = await store();

  // a reload, then five minutes more: that is the twenty the setting promises
  await p.reload({ waitUntil: 'domcontentloaded' });
  await start();
  const five = await drive(60);
  assert.equal(five.up, true, 'five minutes more, after a reload, is the twenty minutes the person already watched: ' + JSON.stringify(five));
  assert.match(String(five.h3), /Rest your eyes/, 'with its own words: ' + five.h3);
  assert.ok(saved, 'and the watching was written down as it happened, so the reload had something to carry');

  // and a return long after the sitting has ended starts fresh rather than carrying stale watching
  await p.evaluate(() => {
    localStorage.setItem('vp-eyewatch.v1', JSON.stringify({ sec: 1150, at: new Date().getTime() - 11 * 60000 }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await start();
  const stale = await drive(60);
  assert.equal(stale.up, false, 'eleven minutes after the last watching, the old count is not carried: ' + JSON.stringify(stale));
  const fresh = await drive(1150);
  assert.equal(fresh.up, true, 'and a full twenty minutes of this sitting brings the rest again: ' + JSON.stringify(fresh));

  console.log('PASS: the eye rest carries its watching across a reload inside ten minutes, and starts fresh outside it.');
}).catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
