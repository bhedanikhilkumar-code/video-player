// Round 16219 (lane w27): the pinned row that is watched is named, not called unwatched.
//
// Round 16168 made Clear watched count a video the history holds as finished wherever it sits in the queue. That left one
// answer wrong: when the only watched rows are pinned, nothing is removed, and the chip said "No watched videos before
// the current one." over a watched row on screen. Measured on the base: a queue of one pinned finished video, nothing
// playing, chip pressed - queue unchanged, that sentence in #libError.
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const row = (i, pre, pin) => ({ id: (pre || 'pw') + String(i).padStart(9, '0'), title: 'W' + i, pin: !!pin });
  const done = (i, pre) => ({ id: row(i, pre).id, title: 'W' + i, done: true, t: 0, dur: 10 });

  const seed = async (queue, hist) => {
    await p.evaluate(({ queue, hist }) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue, favs: [], later: [], hist }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      var e = document.getElementById('libError'); if (e) e.textContent = '';
      var t = document.getElementById('vpToast'); if (t) t.textContent = '';
    }, { queue, hist });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    if (await p.locator('#library').evaluate((e) => e.classList.contains('sec-collapsed'))) {
      await p.locator('#library .sec-toggle').click();
    }
    await p.waitForTimeout(250);
  };

  const press = async () => {
    await p.evaluate(() => {
      var e = document.getElementById('libError'); if (e) e.textContent = '';
      var t = document.getElementById('vpToast'); if (t) t.textContent = '';
      window.__notes16219 = [];
      new MutationObserver(function () {
        var el = document.getElementById('vpToast');
        var x = el ? el.textContent : '';
        if (x && window.__notes16219.indexOf(x) < 0) window.__notes16219.push(x);
      }).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await p.evaluate(() => { var b = document.getElementById('clearPlayedBtn'); if (b) b.click(); });
    await p.waitForTimeout(800);
    return p.evaluate(() => ({
      line: ((document.getElementById('libError') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      notes: (window.__notes16219 || []).map((x) => x.replace(/\s+/g, ' ').trim()),
    }));
  };

  const queueNow = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id + (x.pin ? '*' : '')));
  const said = (r) => (r.line + ' ' + (r.notes || []).join(' ')).replace(/\s+/g, ' ').trim();

  // A. the only watched row is pinned: the chip names the pin instead of saying there is nothing watched.
  await seed([row(1, 'pw', true)], [done(1, 'pw')]);
  const a = await press();
  assert.deepEqual(await queueNow(), [row(1, 'pw', true).id + '*'], 'A: the pinned row stays: ' + JSON.stringify(await queueNow()));
  assert.doesNotMatch(said(a), /No watched videos/, 'A: the chip does not say there is nothing watched: ' + said(a));
  assert.match(said(a), /pinned/i, 'A: it names the pin as the reason: ' + said(a));

  // B. control: a pinned watched row and an unpinned one - the unpinned one goes and the count is named.
  await seed([row(1, 'px', true), row(2, 'px', false)], [done(1, 'px'), done(2, 'px')]);
  const b = await press();
  assert.deepEqual(await queueNow(), [row(1, 'px', true).id + '*'], 'B: only the pinned row is left: ' + JSON.stringify(await queueNow()));
  assert.match(said(b), /1 watched video removed/, 'B: and the chip names how many it removed: ' + said(b));

  // C. control: a pinned row that was never watched - there really is nothing watched, and the chip says so.
  await seed([row(1, 'py', true)], []);
  const c = await press();
  assert.deepEqual(await queueNow(), [row(1, 'py', true).id + '*'], 'C: the queue is untouched: ' + JSON.stringify(await queueNow()));
  assert.match(said(c), /No watched videos/, 'C: and the chip says there is nothing watched: ' + said(c));

  console.log('PASS a pinned watched row is named as pinned, not called unwatched');
});
