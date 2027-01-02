/* Round 11256 (w2): the progress line works on a local file, not only on YouTube.

   The Progress line chip promises "A thin line at the bottom of the video fills as you watch, even in the mini player.",
   and the round that added it says it works on YouTube and local videos. Measured with the chip on and a device file
   playing: the line is display:none and its bar carries no scaleX, because prgTick() reads the YouTube player's duration
   and currentTime, and a local file leaves both at zero.

   This guard plays a device file, reads the line's own style and the bar's transform, and asks for a fill that matches
   the file's own position.
*/
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.progLine = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 0.2; await v.play().catch(() => {}); });
  await p.waitForTimeout(1200);
  // paused before reading, so the file position cannot move between the app's half-second tick and this read
  await p.evaluate(() => document.getElementById('lpVideo').pause());
  await p.waitForTimeout(600);

  const st = await p.evaluate(() => {
    const el = document.getElementById('vpProgLine');
    const bar = el && el.firstElementChild;
    const v = document.getElementById('lpVideo');
    return { exists: !!el, display: el ? el.style.display : null, scale: bar ? bar.style.transform : '',
             t: v.currentTime, d: v.duration };
  });
  assert.equal(st.exists, true, 'the line element is on the page');
  assert.notEqual(st.display, 'none', 'the line is drawn while a device file plays: ' + JSON.stringify(st));
  const m = /scaleX\(([\d.]+)\)/.exec(st.scale || '');
  assert.ok(m, 'the bar carries a fill: ' + st.scale);
  const want = Math.max(0, Math.min(1, st.t / st.d));
  assert.ok(Math.abs(Number(m[1]) - want) < 0.05, 'and the fill matches the file position ' + want.toFixed(3) + ': ' + m[1]);
  console.log('PASS a device file at ' + st.t.toFixed(2) + 's of ' + st.d.toFixed(2) + 's draws the line at ' + m[1]);
});
