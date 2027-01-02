// Round 17766 (w16, test-only): the landscape mini dock keeps its video, and its page room stays what it is.
//
// Round 10034 pins the landscape dock's height and round 14236 pins that every transport chip in the strip is reachable.
// Neither of them pins the video's width, so a later round can satisfy both by making the video smaller - and that is
// exactly the trade a "give the page more room" round would reach for.
//
// Measured on the tip at 568x320, landscape mini, one boot per variant (probe: inject the CSS, read the boxes):
//   A  today:                       dock 224 of 320 (70%), page 80px, frame 318x150, strip 200x156, every chip in + hit
//   B  strip 280 wide, two rows:    dock 194 (61%), page 110, frame 238x150, every chip in + hit
//   C  strip 300 wide, two rows:    dock 194 (61%), page 110, frame 218x150, every chip in + hit
//   D  strip 200 wide, two rows:    dock 194 (61%), page 110, frame 318x150, miniPlay/miniFwd/miniMute OUT and a tap at
//                                   their centres lands on #miniBar - round 14236's defect, back
// The dock's height comes from the strip, not from the frame: with three rows the dock is 223-224 whether the frame is
// 150, 130 or 110, and hiding the time row changes nothing while the strip is three rows. So page room >= 120px needs a
// two-row strip, and a 200px column cannot fit six 44px transport chips in two rows - the 14236 defect returns.
//
// Main's decision (2 Jan): A. This is a video player; 30px of page room is not worth 25-31% of the video, and landscape
// mini exists so the video keeps playing while a little page shows - the browsing happens in full landscape, where the
// dock sits in the page flow and scrolls. So this pins the shape as it is: the frame stays at least 300px wide, the dock
// stays within 70% plus a pixel, and every transport chip stays reachable. A round that buys page room by shrinking the
// video reddens here instead of shipping quietly.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, origin }) => {
  await p.setViewportSize({ width: 320, height: 568 });
  await p.addInitScript(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'Video One' }, { id: '9bZkp7q19f0', title: 'Video Two' }], later: [], favourites: [], history: [] })); });
  await p.goto(origin + '/?cb=17766-land&url=https://youtu.be/dQw4w9WgXcQ');
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(2500);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, 2400); });
  await p.waitForTimeout(1000);
  await p.setViewportSize({ width: 568, height: 320 });
  await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const tools = document.getElementById('miniTools'), dock = document.getElementById('playerDock'), frame = document.getElementById('frameBox');
    const tb = tools.getBoundingClientRect(), db = dock.getBoundingClientRect(), fb = frame.getBoundingClientRect();
    const ids = ['miniPrev', 'miniRew', 'miniPlay', 'miniFwd', 'miniNext', 'miniMute'];
    const rows = ids.map((id) => {
      const e = document.getElementById(id);
      const b = e.getBoundingClientRect();
      const h = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return { id, box: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)],
        inside: b.top >= tb.top - 0.5 && b.bottom <= tb.bottom + 0.5 && b.left >= tb.left - 0.5 && b.right <= tb.right + 0.5,
        hit: h ? (h.id || h.tagName.toLowerCase()) : null, self: !!h && (h === e || e.contains(h)) };
    });
    return { vp: [window.innerWidth, window.innerHeight],
      dockBox: [Math.round(db.left), Math.round(db.top), Math.round(db.width), Math.round(db.height)],
      frameBox: [Math.round(fb.left), Math.round(fb.top), Math.round(fb.width), Math.round(fb.height)],
      toolsBox: [Math.round(tb.left), Math.round(tb.top), Math.round(tb.width), Math.round(tb.height)], rows };
  });
  assert.ok(r.dockBox[3] <= Math.round(0.70 * r.vp[1]) + 1, 'at 568x320 the dock stays within 70% plus a pixel: ' + r.dockBox[3] + ' of ' + r.vp[1]);
  assert.ok(r.frameBox[2] >= 300, 'the video keeps its width - frame at least 300px wide, not traded for page room: frame ' + JSON.stringify(r.frameBox) + ' beside a ' + r.toolsBox[2] + 'px strip');
  const bad = r.rows.filter((x) => !x.inside || !x.self);
  assert.deepEqual(bad, [], 'every transport chip sits inside #miniTools and a tap at its centre reaches it: ' + JSON.stringify(bad));
  console.log('PASS round 17766: landscape mini keeps the video - dock ' + JSON.stringify(r.dockBox) + ' in ' + JSON.stringify(r.vp) +
    ', frame ' + JSON.stringify(r.frameBox) + ', strip ' + JSON.stringify(r.toolsBox) + ', every transport chip in and reachable');
}).catch((e) => { console.error(e); process.exitCode = 1; });
