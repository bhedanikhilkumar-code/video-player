// Round 9417: with every pasted link refused at the 50-row cap, the link box said only "The queue is full at 50 videos."
// and threw away the count it already had, so a person who pasted three links learned nothing about how many were
// waiting in the box. It names the number now, in the words round 9414 gave the other cap paths.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const queue = [];
    for (let i = 0; i < 50; i++) queue.push({ id: ('boxrow' + i).padEnd(11, 'x'), title: 'Row ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue, favs: [], later: [], hist: [], qcur: null }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(700);
  // a first-run tour overlay sits over the page on a cleared profile and would swallow the click
  await p.evaluate(() => { const o = document.getElementById('tourOverlay'); if (o) { try { o.hidePopover(); } catch (e) {} if (o.parentNode) o.remove(); } });
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length);
  assert.equal(before, 50, 'the queue is full: ' + before);
  const links = ['boxlink0001', 'boxlink0002', 'boxlink0003'].map((id) => 'https://www.youtube.com/watch?v=' + id);
  await p.fill('#linkInput', links.join(' '));
  await p.click('#queueBtn');
  await p.waitForTimeout(600);
  const after = await p.evaluate(() => ({
    n: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length,
    err: (document.getElementById('linkError') || {}).textContent || '',
    hidden: !!(document.getElementById('linkError') || {}).hidden,
    box: (document.getElementById('linkInput') || {}).value || '',
  }));
  assert.equal(after.n, 50, 'nothing was added: ' + after.n);
  assert.equal(after.hidden, false, 'the line is shown: ' + JSON.stringify(after.err));
  assert.match(after.err, /^3 left out - the queue holds 50 videos\.$/, 'the line names the three links that could not go in: ' + JSON.stringify(after.err));
  assert.ok(after.box.length > 0, 'the links stay in the box: ' + JSON.stringify(after.box));
  console.log('PASS the link box names how many were left out (' + after.err + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
