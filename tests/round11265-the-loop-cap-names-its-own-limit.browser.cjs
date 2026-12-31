/* Round 11265 (w2): the loop cap that stops you names its own limit.

   The practice loop save path refuses for two different reasons - this video already holds 12 loops, or loops exist for
   200 videos at all - and both refusals say "You can save 12 loops per video. Remove one first." A person with loops on
   200 videos who saves a loop on a new one, a video with no loops at all, is told to remove one of twelve loops it does
   not have.

   This guard seeds loops for 200 videos, opens a device file, marks an A-B range, names and saves a loop, and reads what
   the app says. The video cap has its own sentence, so the twelve-loop sentence must not be what answers here.
*/
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, c }) => {
  await p.evaluate(() => {
    const seeded = {};
    for (let i = 0; i < 200; i++) seeded['s' + String(i).padStart(9, '0') + 'x'] = [{ name: 'L' + i, a: 0, b: 1 }];
    localStorage.setItem('vp-practice-loops.v1', JSON.stringify(seeded));
  });
  await boot();
  const seededCount = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-practice-loops.v1') || '{}')).length);
  assert.equal(seededCount, 200, 'loops are saved for 200 videos');

  // the marks come from the player's own clock, so this runs on the stubbed YouTube player, where that clock moves
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10+n,duration:100,playerState:1}}),"*");if(++n>=40)clearInterval(t);},300);</script>',
  }));
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(2500);
  await p.locator('#aBtn').click();
  await p.waitForTimeout(1200);
  await p.locator('#bBtn').click();
  await p.waitForTimeout(300);
  await p.locator('#practiceName').fill('Probe loop');
  await p.locator('#practiceSave').click();
  await p.waitForTimeout(500);

  // Round 15436 (w2, guard hygiene): this read document.body.innerText, so the positive assertion below could be answered
  // by any text anywhere on the page. Measured: a line added elsewhere on the page answered "200 videos" while the toast
  // said nothing about it. The refusal is a toast (toastFail9064), so the toast is what is read now.
  const said = await p.evaluate(() => {
    const t = document.querySelector('#vpToast .vp-toast-text3391');
    return t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : '';
  });
  assert.ok(said, 'the refusal reaches the toast: ' + JSON.stringify(said));
  assert.doesNotMatch(said, /12 loops per video/, 'a video with no loops is not told to remove one of its twelve: ' + said.slice(0, 400));
  assert.match(said, /200 videos/i, 'the line names the limit that actually stopped it: ' + said.slice(0, 400));
  console.log('PASS a full set of 200 looped videos is answered with its own limit');
});
