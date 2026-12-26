// Round 3344: the docked mini player fits on screen when the phone is turned sideways.
// The mini player is a bottom-anchored card about 390px tall (video frame plus its tool
// row). A phone held sideways is about 390px tall in total, so the card grew up past the
// top of the screen: its top edge, the top of the video, was cut off, and the dock sat
// over the page with no way to see all of it. On a short screen the video frame now
// shrinks so the whole mini player stays inside the display.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { window.scrollTo({ top: 3000, behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  await p.waitForTimeout(700);
  // Round 8417 restatement: the dock's and the video frame's own right edge, not the document. documentElement.scrollWidth
  // on this page is always wider than the screen because #featNav is a horizontal scroller and body has overflow-x: clip,
  // so it never described the dock; the page-level claim belongs to round 8417 and is not repeated here.
  const snap = () => p.evaluate(() => {
    const dock = document.getElementById('playerDock'), r = dock.getBoundingClientRect();
    const frame = document.getElementById('frameBox').getBoundingClientRect();
    return { mini: dock.classList.contains('is-mini'), vw: window.innerWidth, vh: window.innerHeight, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), frameH: Math.round(frame.height), frameL: Math.round(frame.left), frameR: Math.round(frame.right) };
  });
  const portrait = await snap();
  assert.equal(portrait.mini, true, 'scrolling away docks the mini player');
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(900);
  const land = await snap();
  assert.equal(land.mini, true, 'the mini player is still docked after the turn');
  assert.ok(land.top >= 0, 'turned sideways the whole mini player is on screen, its top edge not above the display (top ' + land.top + ' on a ' + land.vh + 'px tall screen)');
  assert.ok(land.bottom <= land.vh, 'and its bottom edge is inside the screen too (bottom ' + land.bottom + ')');
  assert.ok(land.frameH >= 100, 'the video frame is still worth watching at that size (' + land.frameH + 'px tall)');
  assert.ok(land.left >= -0.5 && land.right <= land.vw, 'turned sideways the dock sits inside the screen horizontally too (left ' + land.left + ', right ' + land.right + ' of ' + land.vw + ')');
  assert.ok(land.frameR <= land.vw, 'and the video frame ends inside the sideways screen (' + land.frameR + ' of ' + land.vw + ')');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(900);
  const back = await snap();
  assert.ok(back.frameH >= 180, 'turned back upright the mini player returns to its full size (' + back.frameH + 'px frame, was ' + portrait.frameH + ')');
  assert.ok(back.left >= -0.5 && back.right <= back.vw, 'and it sits inside the screen horizontally (' + back.left + '..' + back.right + ' of ' + back.vw + ')');
  assert.ok(back.top >= 0 && back.bottom <= back.vh, 'and it still sits fully on screen (' + JSON.stringify(back) + ')');
  console.log('PASS the mini player fits on screen when the phone is turned sideways and returns to full size upright');
});
