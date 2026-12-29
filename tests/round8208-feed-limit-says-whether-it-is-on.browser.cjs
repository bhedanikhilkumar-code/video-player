// Round 8208: the Feed limit chip lit up and told a screen reader nothing.
//
// Every other chip in the app whose text ends in "on" or "off" carries aria-pressed; this one
// toggled its .active class and its wording and set an aria-label, but no pressed state. A screen
// reader heard "Feed limit: 5" with no way to know whether the limit was on. It carries the same
// state as the others now, pressed while the limit is set.
// Mutation check: drop the setAttribute and this pin goes red at the first assertion.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.waitForTimeout(500);
  const chip = () => p.evaluate(() => {
    const b = document.getElementById('qFeedLimitBtn272');
    return { text: b.textContent.trim(), pressed: b.getAttribute('aria-pressed'), active: b.classList.contains('active') };
  });
  const off = await chip();
  assert.match(off.text, /:\s*off$/i, 'it starts off: ' + JSON.stringify(off.text));
  assert.equal(off.pressed, 'false', 'and says it is not pressed: ' + JSON.stringify(off.pressed));

  await p.evaluate(() => document.getElementById('qFeedLimitBtn272').click());
  await p.waitForTimeout(400);
  const on = await chip();
  assert.match(on.text, /:\s*3$/, 'one press sets three: ' + JSON.stringify(on.text));
  assert.equal(on.pressed, 'true', 'and says it is pressed: ' + JSON.stringify(on.pressed));
  assert.equal(on.active, true, 'the lit state agrees with it');

  for (let i = 0; i < 3; i++) { await p.evaluate(() => document.getElementById('qFeedLimitBtn272').click()); await p.waitForTimeout(300); }
  const back = await chip();
  assert.match(back.text, /:\s*off$/i, 'four presses come back to off: ' + JSON.stringify(back.text));
  assert.equal(back.pressed, 'false', 'and the pressed state follows: ' + JSON.stringify(back.pressed));

  assert.deepEqual(errors, []);
  console.log('PASS the feed limit chip says whether it is on');
}).catch((e) => { console.error(e); process.exitCode = 1; });
