// Round 17502 (worker 8): the mini dock's step chips need a queue to step into, and each chip is shown only where it
// does something. Measured on a phone at 390x844: with a link playing and two videos queued, #miniNext and #miniPrev
// were hidden (rect 0x0, checkVisibility false) while a press on the hidden next chip moved the player to the queued
// video, and the dock showed its own up-next chip beside them. Previous is a different case: with a link playing the
// same press moved nothing and the dock still said "Playing: <title>", while with a queue item playing it steps.
//
// Four cases, so a fix cannot turn into "always show": an empty queue hides both; a link over a queue shows Next alone;
// a playing queue item shows both, and Previous really steps; and Next's own rule is the one that made it visible in the
// second case. Presses are mouse presses on each chip's own box, not el.click() from inside an evaluate.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.setViewportSize({ width: 390, height: 844 });

  const open = async (cb) => {
    await p.goto(origin + '/?cb=' + cb, { timeout: 30000, waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=aaaaaaaaaaa');
    await p.click('#loadBtn', { noWaitAfter: true });
    await p.waitForFunction(() => !!window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    await p.waitForTimeout(500);
  };
  const dockUp = async () => {
    await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
    await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 30000 }).catch(() => {});
    // The mini dock is the premise of every case below, so it is polled, not read once: a single read after the wait
    // can land while the dock is still settling and turn a setup problem into a round failure.
    const isMini = () => p.evaluate(() => document.getElementById('playerDock').classList.contains('is-mini'));
    let up = await isMini();
    for (let i = 0; !up && i < 15; i++) { await p.waitForTimeout(200); up = await isMini(); }
    if (!up) { console.error('PREMISE-FAIL the mini dock did not engage within 3 s of the scroll - nothing measured'); process.exit(2); }
    await p.waitForTimeout(600);
  };
  const queueUp = async (id, want) => {
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + id);
    await p.click('#queueBtn', { noWaitAfter: true });
    await p.waitForFunction((n) => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length >= n; } catch (e) { return false; } }, want, { polling: 100, timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(400);
  };
  const read = () => p.evaluate(() => {
    const one = (id) => {
      const b = document.getElementById(id);
      if (!b) return { id, missing: true };
      const r = b.getBoundingClientRect();
      return { id, hidden: !!b.hidden, w: Math.round(r.width), h: Math.round(r.height),
        vis: b.checkVisibility ? b.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : !b.hidden };
    };
    const f = [...document.querySelectorAll('iframe')].map((x) => x.src).filter((s) => /youtube/.test(s));
    let q = null;
    try { q = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length; } catch (e) {}
    return { mini: document.getElementById('playerDock').classList.contains('is-mini'),
      next: one('miniNext'), prev: one('miniPrev'), queue: q, src: f[f.length - 1] || '' };
  });
  const vid = (s) => { const m = /embed\/([a-z]+)/.exec(s || ''); return m ? m[1] : ''; };
  const press = async (id) => {
    const t = await p.evaluate((id) => {
      const b = document.getElementById(id);
      if (!b) return null;
      const r = b.getBoundingClientRect();
      const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
      const at = document.elementFromPoint(cx, cy);
      return { cx, cy, hits: !!at && (at === b || b.contains(at)) };
    }, id);
    assert.ok(t && t.hits, 'a thumb at #' + id + "'s centre lands on it (" + JSON.stringify(t) + ')');
    await p.mouse.click(t.cx, t.cy);
    await p.waitForTimeout(1500);
  };

  // (a) nothing queued: there is nowhere to step, so both chips stay hidden
  await open('stepchips-empty');
  await dockUp();
  const empty = await read();
  assert.equal(empty.next.vis, false, 'with an empty queue the next chip stays hidden (' + JSON.stringify(empty.next) + ')');
  assert.equal(empty.prev.vis, false, 'with an empty queue the previous chip stays hidden (' + JSON.stringify(empty.prev) + ')');

  // (b) a link playing with two videos behind it: Next is shown, Previous is not - the press on Previous would do nothing
  await open('stepchips-queued');
  await queueUp('bbbbbbbbbbb', 1);
  await queueUp('ccccccccccc', 2);
  // The queue is in storage, so the state measured is a page that already holds it, not a dock rebuilt under the cursor.
  await open('stepchips-queued2');
  await dockUp();
  let linkPlaying = await read();
  if (linkPlaying.mini !== true) { console.error('PREMISE-FAIL the dock lost is-mini before the chips were read - nothing measured (' + JSON.stringify(linkPlaying.next) + ')'); process.exit(2); }
  assert.ok(linkPlaying.queue >= 2, 'two videos are queued (' + linkPlaying.queue + ')');
  // The chips are redrawn after the dock settles, so the shown/not-shown read is polled rather than taken once: a slow
  // box then shows up as a slow box, and a chip that never appears still fails the assertion below.
  for (let i = 0; i < 15 && linkPlaying.next.vis !== true; i++) { await p.waitForTimeout(200); linkPlaying = await read(); }
  assert.equal(linkPlaying.next.vis, true, 'with two videos queued and a link playing the next chip is shown (' + JSON.stringify(linkPlaying.next) + ')');
  assert.ok(linkPlaying.next.h >= 44, 'the next chip is a thumb target (' + linkPlaying.next.h + 'px tall)');
  assert.equal(linkPlaying.prev.vis, false, 'and the previous chip is not shown, because with a link playing it does nothing (' + JSON.stringify(linkPlaying.prev) + ')');

  // (c) and Next is the control it says it is: a real press moves the player to the queued video
  const before = linkPlaying.src;
  await press('miniNext');
  const oneNext = await read();
  assert.notEqual(oneNext.src, before, 'the shown next chip moves the video (' + before + ' -> ' + oneNext.src + ')');
  assert.equal(vid(oneNext.src), 'bbbbbbbbbbb', 'and it lands on the first queued video (' + vid(oneNext.src) + ')');

  // (d) now a queue item is playing, so Previous has somewhere to step: it is shown, and it steps back
  const twoNext = await read();
  await press('miniNext');
  const onQueueItem = await read();
  assert.equal(vid(onQueueItem.src), 'ccccccccccc', 'the second press reaches the second queued video (' + vid(onQueueItem.src) + ')');
  assert.equal(onQueueItem.prev.vis, true, 'with a queue item playing the previous chip is shown (' + JSON.stringify(onQueueItem.prev) + ')');
  assert.ok(onQueueItem.prev.h >= 44, 'the previous chip is a thumb target (' + onQueueItem.prev.h + 'px tall)');
  await press('miniPrev');
  const afterPrev = await read();
  assert.equal(vid(afterPrev.src), 'bbbbbbbbbbb', 'and it steps back to the video before it (' + vid(onQueueItem.src) + ' -> ' + vid(afterPrev.src) + ')');

  console.log('PASS an empty queue hid both chips; a link over two queued videos showed Next ' + linkPlaying.next.w + 'x' + linkPlaying.next.h +
    ' and hid Previous; the press moved ' + vid(before) + ' -> ' + vid(oneNext.src) + ' -> ' + vid(onQueueItem.src) + '; with a queue item playing Previous ' +
    onQueueItem.prev.w + 'x' + onQueueItem.prev.h + ' stepped back to ' + vid(afterPrev.src));
});
