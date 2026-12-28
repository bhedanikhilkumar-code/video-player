// Round 9162: the Home / End row promised the end of the video and End lands a second before it.
//
// End sets currentTime to duration - 1 (index.html:13176) on purpose, so the video does not finish
// under the press and the reader keeps the last second. The row said "jump to the start / end of the
// video", which is a claim the key does not keep: on a two-second clip End reads 1, not 2, and on a
// long video the last second is never reached.
//
// The pin drives both keys and then reads the row, so the words and the behaviour are checked against
// each other rather than the words against themselves. Hindi is checked too, because the row is
// translated and English is what T() falls back to.
// Mutation check: put "end of the video" back and the words assertion goes red; change the seek and
// the behaviour assertion goes red.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.waitForTimeout(700);
  const st = () => p.evaluate(() => { const v = document.getElementById('lpVideo'); return { t: v.currentTime, dur: v.duration }; });
  const key = async (k) => { await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }); await p.keyboard.press(k); await p.waitForTimeout(400); };

  const dur = (await st()).dur;
  assert.ok(dur > 1.5, 'the fixture is long enough for a one-second landing to be visible: ' + dur);

  await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 0.2; });
  await p.waitForTimeout(200);
  await key('End');
  const atEnd = await st();
  assert.ok(Math.abs(atEnd.t - Math.max(0, dur - 1)) < 0.2, 'End lands a second before the end: ' + JSON.stringify(atEnd) + ' of ' + dur);
  assert.ok(atEnd.t < dur - 0.4, 'and not at the end itself: ' + JSON.stringify(atEnd));

  await key('Home');
  assert.ok((await st()).t < 0.2, 'Home lands at the start: ' + JSON.stringify(await st()));

  const row = await p.evaluate(() => document.getElementById('sc26').textContent);
  assert.match(row, /second before the end/, 'the row says where End lands: ' + JSON.stringify(row));
  assert.doesNotMatch(row, /jump to the start \/ end of the video/, 'and no longer claims the end: ' + JSON.stringify(row));

  await p.locator('#langBtn').click();
  await p.waitForTimeout(1200);
  const hi = await p.evaluate(() => document.getElementById('sc26').textContent);
  assert.match(hi, /एक सेकंड पहले/, 'and the Hindi row says it too: ' + JSON.stringify(hi));

  assert.deepEqual(errors, []);
  console.log('PASS the Home / End row says End lands a second before the end, and it does');
}).catch((e) => { console.error(e); process.exitCode = 1; });
