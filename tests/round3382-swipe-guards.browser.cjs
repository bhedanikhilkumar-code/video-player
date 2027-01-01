// Round 3382: the swipe changes file only when it is a swipe on the picture.
// It must not fire while the finger is on the browser's own video controls (their seek bar lives
// in the bottom strip of the video and no listener can see inside it), while a slider is being
// dragged, while a horizontally scrolling row is being swiped, or when only one file is picked.
// Everything here is a real touch path through CDP.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, origin }) => {
  const cdp = await c.newCDPSession(p);
  const fixture = require('./round799-sqrt-fixture.cjs');
  const files = ['one', 'two', 'three'].map(k => { const f = fixture('stereo'); f.name = 'guard-' + k + '.wav'; return f; });
  const drag = async (fromX, fromY, toX, toY) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fromX, y: fromY }] });
    // Two samples keep the path inside the flick limit even when CDP acks are slow.
    for (let i = 1; i <= 2; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(fromX + (toX - fromX) * i / 2), y: Math.round(fromY + (toY - fromY) * i / 2) }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(600);
  };
  const current = () => p.evaluate(() => document.getElementById('lpVideo').dataset.fileName276 || '');
  const load = async (list) => {
    await p.goto(origin, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.locator('#lpFile').setInputFiles(list);
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
    await p.evaluate(() => {
      const o = document.getElementById('lp360'); if (o) o.remove();
      document.getElementById('lpVideo').scrollIntoView({ block: 'center', behavior: 'instant' });
      // Paused: a playing file that reaches its end makes the player open the next one, which is
      // the player's normal behaviour and would be confused with a swipe here.
      document.getElementById('lpVideo').pause();
    });
    await p.waitForTimeout(400);
  };
  await p.setViewportSize({ width: 390, height: 844 });
  await load(files);
  const box = () => p.evaluate(() => { const r = document.getElementById('lpVideo').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, cx: r.left + r.width / 2, cy: r.top + r.height * 0.4 }; });
  assert.equal(await current(), 'guard-one.wav', 'the first file is open');
  const pause = async () => { await p.evaluate(() => document.getElementById('lpVideo').pause()); await p.waitForTimeout(120); };
  await pause();
  // 1. a horizontal drag inside the browser's own control strip changes nothing. It is kept
  // short and away from the very end of the bar: dragging the native seek bar to the end ends
  // the file, and the player's own "play the next one" takes over from there, which is a
  // different behaviour than the one this guard is about.
  let b = await box();
  await drag(b.cx - 40, b.b - 26, b.cx + 40, b.b - 26);
  assert.equal(await current(), 'guard-one.wav', 'a drag on the video control strip does not change file');
  // 2. the picture itself still swipes
  await pause();
  b = await box();
  await drag(b.cx + 70, b.cy, b.cx - 70, b.cy);
  assert.equal(await current(), 'guard-two.wav', 'a swipe on the picture still changes file');
  // 3. dragging the app's seek bar changes nothing
  await pause();
  const bar = await p.evaluate(() => {
    const el = document.getElementById('lpSeekBar');
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    return { l: r.left, r: r.right, y: r.top + r.height / 2, shown: r.width > 0 };
  });
  assert.ok(bar.shown, 'the seek bar is on screen');
  // A short drag in the left half of the bar: 70px is past the swipe threshold, and it stays away
  // from the end of the file, where seeking to the end ends it and the player opens the next one.
  await drag(bar.l + 20, bar.y, bar.l + 90, bar.y);
  const diag = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return { cur: v.dataset.fileName276, t: Math.round(v.currentTime * 10) / 10, d: Math.round(v.duration * 10) / 10, paused: v.paused, ended: v.ended }; });
  assert.equal(await current(), 'guard-two.wav', 'dragging the seek bar does not change file (' + JSON.stringify(diag) + ' ' + JSON.stringify(bar) + ')');
  // 4. swiping a horizontally scrolling row changes nothing (the row scrolls instead)
  await pause();
  const before = await current();
  const row = await p.evaluate(() => {
    const el = document.getElementById('featNav');
    if (!el) return null;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    return { l: r.left, r: r.right, y: r.top + r.height / 2, scrollLeft: el.scrollLeft, scrollW: el.scrollWidth, clientW: el.clientWidth };
  });
  assert.ok(row, 'the horizontally scrolling feature row is on the page');
  await drag(row.r - 30, row.y, row.l + 30, row.y);
  const afterRow = await p.evaluate(() => ({ file: document.getElementById('lpVideo').dataset.fileName276, scrollLeft: document.getElementById('featNav').scrollLeft }));
  assert.equal(afterRow.file, before, 'swiping a horizontally scrolling row does not change file (' + JSON.stringify(row) + ' ' + JSON.stringify(afterRow) + ')');
  assert.ok(afterRow.scrollLeft > row.scrollLeft, 'the swipe scrolled the row instead (' + JSON.stringify(afterRow) + ')');
  // Repeat makes the normal Next button usable even with one file; a swipe must not reopen it.
  await load([files[0]]);
  const start = await p.evaluate(() => {
    document.getElementById('lpRepeatBtn').click();
    return { src: lpVideo.src, name: lpVideo.dataset.fileName276, next: !document.getElementById('lpNext').disabled };
  });
  assert.equal(start.name, 'guard-one.wav');
  assert.equal(start.next, true, 'Repeat all enables the existing Next button');
  await p.evaluate(() => lpVideo.scrollIntoView({block: 'center', behavior: 'instant'}));
  b = await box();
  assert.equal(await p.evaluate(b => document.elementFromPoint(b.cx + 70, b.cy)?.id, b), 'lpVideo');
  await drag(b.cx + 70, b.cy, b.cx - 70, b.cy);
  assert.equal(await p.evaluate(() => lpVideo.src), start.src, 'swipe must not reopen the only file, even with Repeat all on');
  console.log('PASS the swipe ignores the video control strip, slider drags, horizontal rows and a single file, and still works on the picture');
});
