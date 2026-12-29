// Round 9415: "Play next" with the queue at 50 and nothing of the batch already queued said "The queue holds up to 50
// videos. Extra links were skipped." - but nothing had been added at all, so "extra" described a batch that never
// partly landed, and the number of links that could not go in was never named. It now names that number.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const queue = [];
    for (let i = 0; i < 50; i++) queue.push({ id: ('fullrow' + i).padEnd(11, 'x'), title: 'Row ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue, favs: [], later: [], hist: [], qcur: null }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(700);
  // a first-run tour overlay sits over the page on a cleared profile and would swallow the click
  await p.evaluate(() => { const o = document.getElementById('tourOverlay'); if (o) { try { o.hidePopover(); } catch (e) {} if (o.parentNode) o.remove(); } });
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length);
  assert.equal(before, 50, 'the queue is full: ' + before);
  const links = ['nextlink001', 'nextlink002', 'nextlink003'].map((id) => 'https://www.youtube.com/watch?v=' + id);
  await p.fill('#linkInput', links.join(' '));
  await p.click('#queueNextBtn');
  await p.waitForTimeout(600);
  const after = await p.evaluate(() => ({
    n: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length,
    err: (document.getElementById('libError') || {}).textContent || '',
    hidden: !!(document.getElementById('libError') || {}).hidden,
    box: (document.getElementById('linkInput') || {}).value || '',
  }));
  assert.equal(after.n, 50, 'the queue is unchanged at 50: ' + after.n);
  assert.equal(after.hidden, false, 'the line is shown: ' + JSON.stringify(after.err));
  assert.match(after.err, /^3 left out - the queue holds 50 videos\.$/, 'the line names the three links that could not go in: ' + JSON.stringify(after.err));
  assert.doesNotMatch(after.err, /Extra links were skipped/, 'and does not claim part of the batch landed: ' + JSON.stringify(after.err));
  assert.ok(after.box.length > 0, 'the links are still in the box, so nothing is lost: ' + JSON.stringify(after.box));
  console.log('PASS play next on a full queue names what happened (' + after.err + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
