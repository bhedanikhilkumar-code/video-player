// Round 9414: seven paths hit the 50-row queue cap with the number of links they left out already in hand, and said
// only "Extra links were skipped" - the count was thrown away at the moment the person needed it. The sentence now
// names it, in the same words the queue's toasts already use. This drives the link box with room for two of four.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const queue = [];
    for (let i = 0; i < 48; i++) queue.push({ id: ('seedrow' + i).padEnd(11, 'x'), title: 'Seed ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue, favs: [], later: [], hist: [], qcur: null }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(700);
  // a first-run tour overlay sits over the page on a cleared profile and would swallow the click
  await p.evaluate(() => { const o = document.getElementById('tourOverlay'); if (o) { try { o.hidePopover(); } catch (e) {} if (o.parentNode) o.remove(); } });
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length);
  assert.equal(before, 48, 'the queue starts with room for two: ' + before);
  const links = ['pastelink01', 'pastelink02', 'pastelink03', 'pastelink04'].map((id) => 'https://www.youtube.com/watch?v=' + id);
  await p.fill('#linkInput', links.join(' '));
  await p.click('#queueBtn');
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => ({
    n: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length,
    err: (document.getElementById('libError') || {}).textContent || '',
    hidden: !!(document.getElementById('libError') || {}).hidden,
  }));
  assert.equal(after.n, 50, 'two of the four filled the queue to 50: ' + after.n);
  assert.equal(after.hidden, false, 'the line is shown: ' + JSON.stringify(after.err));
  assert.match(after.err, /^2 left out - the queue holds 50 videos\.$/, 'the line names how many links were left out: ' + JSON.stringify(after.err));
  console.log('PASS the queue cap names how many links it left out (' + after.err + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
