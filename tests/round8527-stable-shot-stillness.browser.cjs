/* Round 8527: a stable rect does not mean a stable page, and stableShot only ever checked the rect.

   What this round found, measured on the real app first: guestBtn339's box read y=512 h=48 in four reads
   around two screenshots while scrollY moved 247px and then 95px between them, because the What's new card
   in the settings body swaps list items between one line and two and changes the document height every cycle,
   and scroll anchoring pins the measured control's viewport rect while the document moves under it. The shot
   that came back was captured at a scroll offset nobody had read: its ring painted at 473..521 against a box
   at 512..560, a 39px disagreement that had been 13px and 20px on earlier runs. A constant layout error
   cannot vary, so the varying delta was the page moving, not the paint.

   The assertion in a caller of this helper is not what is under test here, and nothing in this round weakens
   one: a two-edge ring measurement stays a two-edge ring measurement. This round's output may be a helper fix
   with no app change at all, and a caller going green afterwards is not an app fix.

   What is pinned here is the helper's contract, on a synthetic page so it does not depend on the app's
   cycle: a page that never stops moving must yield null, not a shot. A shot is only returned once two reads
   about 50ms apart agree on the rect and on scrollY, and the read taken after the shot agrees again. The
   second half of the test is the control: with the page still, a shot must still come back, so a fix that
   simply always returned null cannot pass. */
const assert = require('node:assert/strict');
const { stableShot } = require('./w4-measure.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  const build = async () => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.setContent(`<!doctype html><html><head><style>
      body{margin:0;font:16px/1.4 sans-serif}
      #spacer{height:100px}
      #target{display:block;width:160px;height:44px;margin:220px auto;background:#fff;border:0;outline:3px solid #3a8a77}
      #tail{height:3000px}
    </style></head><body>
      <div id="spacer"></div>
      <button id="target">target</button>
      <div id="tail"></div>
      <script>
        // Grow the spacer and scroll by the same amount: the target's viewport rect never moves while scrollY
        // does, which is the scroll-anchoring shape this round is about. 20ms so two reads 50ms apart cannot
        // both land between ticks and look still.
        window.__drift = setInterval(function () {
          var s = document.getElementById('spacer');
          var h = parseInt(s.style.height, 10) || 100;
          if (h >= 380) window.__dir = -1; else if (h <= 120) window.__dir = 1;
          var d = 7 * (window.__dir || 1);
          s.style.height = (h + d) + 'px';
          window.scrollBy(0, d);
        }, 20);
      <\/script>
    </body></html>`);
    await p.evaluate(() => window.scrollTo(0, 300));
    await p.waitForTimeout(150);
  };

  await build();
  const moving = await p.evaluate(() => Math.round(scrollY));
  const shotWhileMoving = await stableShot(p, 'target');
  const movedTo = await p.evaluate(() => Math.round(scrollY));
  assert.notEqual(moving, movedTo, 'the synthetic page was supposed to move scrollY during the call');
  assert.equal(shotWhileMoving, null, 'stableShot returned a shot of a page that never stopped moving (scrollY went from ' + moving + ' to ' + movedTo + ')');

  await p.evaluate(() => { clearInterval(window.__drift); document.getElementById('target').scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(300);
  const still = await stableShot(p, 'target');
  assert.ok(still, 'stableShot returned null on a page that had stopped moving');
  const rect = await p.evaluate(() => {
    const r = document.getElementById('target').getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
  });
  assert.deepEqual({ x: still.box.x, y: still.box.y, w: still.box.w, h: still.box.h }, rect, 'the returned box does not match the control');
  console.log('STILLNESS ' + JSON.stringify({ moving, movedTo, attempts: still.attempts, rect }));
  console.log('PASS 8527: a page that never stops moving yields no shot, and a page that has stopped still yields one');
});
