// Round 17484 (w13): a library row's click answered after the page had finished scrolling to the player. The handler ran
// the smooth scroll itself, so the row's own response - the current marker and the equalizer bars - waited for the
// browser to finish it. Measured on a play click with 800 rows in the library, five clicks: the handler took 252.6 to
// 449.3 ms, median 273.2, and scrollIntoView was 170-270 ms of self time inside it. The scroll is scheduled for the next
// frame now, so the click returns and paints first.
//
// This guard holds the order, not a stopwatch: the scroll must not happen inside the click handler, and it must still
// happen - a scroll that was simply dropped would pass an order check on its own.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, files }) => {
  await boot();
  // A library to click in: the rows are what a person presses.
  await p.evaluate(() => {
    const rows = [];
    for (let i = 0; i < 12; i++) rows.push({ id: ('guard' + i.toString(36)).padEnd(11, 'x').slice(0, 11), title: 'Row ' + i, dur: 30 + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
  await p.waitForTimeout(400);

  // Every scroll the page asks for, and whether it was asked for inside the click.
  await p.evaluate(() => {
    window.__scrolls = [];
    window.__inClick = false;
    const orig = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function () {
      window.__scrolls.push({ inClick: window.__inClick === true, at: Math.round(performance.now()), id: this.id || this.className || this.nodeName });
      return orig.apply(this, arguments);
    };
  });

  const rows = await p.evaluate(() => document.querySelectorAll('#queueList li .lib-open').length);
  assert.ok(rows >= 5, 'the library drew rows to press: ' + rows);

  const clicked = await p.evaluate(() => {
    const btn = document.querySelectorAll('#queueList li .lib-open')[2];
    const li = btn.closest('li');
    window.__inClick = true;
    const t = performance.now();
    btn.click();
    const handlerMs = Math.round((performance.now() - t) * 10) / 10;
    window.__inClick = false;
    return { handlerMs, current: li.classList.contains('is-current') || !!li.querySelector('.row-eq') };
  });

  // The click is over. Nothing may have scrolled inside it.
  const inside = await p.evaluate(() => window.__scrolls.filter((s) => s.inClick).length);
  assert.equal(inside, 0, 'the click handler does not scroll the page itself: ' + JSON.stringify(await p.evaluate(() => window.__scrolls)));
  assert.ok(clicked.handlerMs < 200, 'the row answers without waiting for the page to scroll (handler ' + clicked.handlerMs + ' ms, base 252.6-449.3)');

  // And the scroll still happens, a frame later, to the player.
  await p.waitForFunction(() => window.__scrolls.length > 0, null, { timeout: 5000 });
  // A smooth scroll is animated: the target is the element the page asked to scroll, and it has to land on screen.
  const target = await p.evaluate(() => window.__scrolls[0].id);
  try {
    await p.waitForFunction((id) => {
      const v = document.getElementById(id) || document.getElementsByClassName(id)[0];
      if (!v) return false;
      const r = v.getBoundingClientRect();
      return r.top < window.innerHeight && r.bottom > 0;
    }, target, { timeout: 6000 });
  } catch (e) {}
  const after = await p.evaluate((id) => {
    const v = document.getElementById(id) || document.getElementsByClassName(id)[0];
    const r = v ? v.getBoundingClientRect() : null;
    return { scrolls: window.__scrolls.length, target: id, top: r ? Math.round(r.top) : null, inView: !!(r && r.top < window.innerHeight && r.bottom > 0) };
  }, target);
  assert.ok(after.scrolls > 0, 'the page still scrolls to the player, one frame later: ' + JSON.stringify(after));
  assert.equal(after.inView, true, 'and the player is on screen afterwards: ' + JSON.stringify(after));
  console.log('PASS a row answers before the page scrolls, and the scroll still lands on the player (' + JSON.stringify({ handlerMs: clicked.handlerMs, after }) + ')');
});
