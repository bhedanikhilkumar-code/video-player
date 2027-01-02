// Round 16168 (lane w27): a video the history says is finished is watched wherever it sits in the queue.
//
// The queue's Clear watched counted only the rows above the playing row, so a queue holding videos the history already
// has as done answered "No watched videos before the current one." and removed nothing while those rows sat there - and
// with nothing playing at all it could not remove anything, whatever the history said.
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  await boot();

  // Each case seeds its own ids: the app restores the last video it played as the playing row after a reload, and a
  // case that reused the previous case's ids would find rows above that row and measure the other rule instead.
  const row = (i, pre) => ({ id: (pre || 'cw') + String(i).padStart(9, '0'), title: 'W' + i });

  const seed = async (n, done, pre) => {
    const queue = []; for (let i = 1; i <= n; i++) queue.push(row(i, pre));
    const hist = (done || []).map((i) => ({ id: row(i, pre).id, title: 'W' + i, done: true, t: 0, dur: 10 }));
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
    await p.waitForTimeout(200);
    await fake.install(p);
  };

  const load = async (id) => {
    await p.evaluate((vid) => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=' + vid;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }, id);
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    await p.waitForTimeout(600);
  };

  const press = async (sel) => {
    await p.evaluate(() => {
      var e = document.getElementById('libError'); if (e) e.textContent = '';
      var t = document.getElementById('vpToast'); if (t) t.textContent = '';
      window.__notes16168 = [];
      new MutationObserver(function () {
        var el = document.getElementById('vpToast');
        var x = el ? el.textContent : '';
        if (x && window.__notes16168.indexOf(x) < 0) window.__notes16168.push(x);
      }).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await p.evaluate((s) => { var b = document.querySelector(s); if (b) b.click(); }, sel);
    await p.waitForTimeout(700);
    return p.evaluate(() => ({
      line: ((document.getElementById('libError') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      notes: (window.__notes16168 || []).map((x) => x.replace(/\s+/g, ' ').trim()),
    }));
  };

  const queueNow = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id));
  const said = (r) => (r.line + ' ' + (r.notes || []).join(' ')).replace(/\s+/g, ' ').trim();

  // A. five queued, two of them finished in the history, nothing playing: the two go and the chip names how many.
  await seed(5, [1, 2]);
  const a = await press('#clearPlayedBtn');
  const qa = await queueNow();
  assert.equal(qa.length, 3, 'A: the two finished rows leave the queue: ' + JSON.stringify(qa));
  assert.deepEqual(qa, [row(3).id, row(4).id, row(5).id], 'A: the rows left are the three unwatched ones: ' + JSON.stringify(qa));
  assert.match(said(a), /2 watched videos removed/, 'A: the chip names how many it removed: ' + said(a));
  assert.doesNotMatch(said(a), /No watched videos/, 'A: and does not say there were none: ' + said(a));

  // C. nothing watched anywhere: the chip says so and the queue is untouched.
  await seed(3, [], 'cx');
  const c = await press('#clearPlayedBtn');
  const qc = await queueNow();
  assert.equal(qc.length, 3, 'C: an untouched queue stays at three: ' + JSON.stringify(qc));
  assert.match(said(c), /No watched videos/, 'C: and the chip says there were none: ' + said(c));

  // D. Clear upcoming with nothing playing clears nothing, and does not claim it removed anything.
  await seed(4, [], 'cy');
  const d = await press('#clearUpcomingBtn');
  const qd = await queueNow();
  assert.equal(qd.length, 4, 'D: Clear upcoming leaves a queue with nothing playing alone: ' + JSON.stringify(qd));
  assert.doesNotMatch(said(d), /removed|cleared/i, 'D: and does not say it removed anything: ' + said(d));

  /* Round 17758 (w21): the cases that mean "nothing is playing" now run before the one case that loads a video. The app
     restores the last video it played from vp-resume.v1 and appends it to the queue, so once case B had loaded a row every
     later case carried a current row from it - measured: after case C's seed the queue was cx1, cx2, cx3 and
     cw000000003, and Clear watched then removed the three rows above cw3 by the rule case B itself asserts. Case B is
     last now, so no case after it needs a playing row it did not create. */
  // B. the playing row is real (a queue of five, the third loaded), the history says nothing: the two above it go.
  await seed(5, []);
  await load(row(3).id);
  const b = await press('#clearPlayedBtn');
  const qb = await queueNow();
  assert.equal(qb.length, 3, 'B: the two rows above the playing one leave: ' + JSON.stringify(qb));
  assert.ok(qb.indexOf(row(3).id) >= 0, 'B: the playing row stays: ' + JSON.stringify(qb));
  assert.match(said(b), /2 watched videos removed/, 'B: and the chip names how many: ' + said(b));

  console.log('PASS a finished video is watched wherever it sits in the queue, and the chip names how many it removed');
});
