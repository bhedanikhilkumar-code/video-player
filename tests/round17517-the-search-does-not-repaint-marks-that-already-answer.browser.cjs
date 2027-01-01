// Round 17512 (lane w11): the library search repainted every row's marks on a pass that had nothing new to paint.
// The mark pass cleared the marks in every row of every list and painted them again each time it ran, and it runs more
// than once for one word (the favourites and Watch later folds re-enter it). Measured on a 40-row queue, dispatching the
// same value a second time rewrote 320 nodes in the list while nothing on screen changed. A row remembers the word it
// was painted for and the text it was painted over, so a row whose marks already answer this word is left alone.
//
// This guard holds the saving, not a stopwatch: a pass for the word the rows already carry writes nothing inside a row's
// title, the marks are still there afterwards, and a word that really changes the matches still repaints them.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const rows = [];
    for (let i = 0; i < 40; i++) rows.push({ id: ('g' + i.toString(36)).padEnd(11, 'x').slice(0, 11), title: 'video ' + i, dur: 30 + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const out = await p.evaluate(async () => {
    const list = document.getElementById('queueList');
    const titles = () => Array.prototype.slice.call(list.querySelectorAll('li .lib-open')).map((open) => {
      const outer = open.querySelector('span');
      return outer ? (outer.querySelector('span') || outer) : open;
    });
    // Every title the page drew, flagged so a mutation can be traced back to one.
    const flag = () => titles().forEach((t) => { t.__hlTitle5558 = true; });
    flag();
    let markWrites = 0, otherWrites = 0;
    const obs = new MutationObserver((ms) => ms.forEach((m) => {
      let n = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      let inTitle = false;
      while (n) { if (n.__hlTitle5558) { inTitle = true; break; } n = n.parentElement; }
      if (inTitle) markWrites++; else otherWrites++;
    }));
    obs.observe(list, { childList: true, subtree: true, characterData: true, attributes: true });
    const box = document.getElementById('libSearch');
    const step = async (v) => { markWrites = 0; otherWrites = 0; box.value = v; box.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return { markWrites, otherWrites }; };
    const first = await step('video');
    const repeat = await step('video');
    const repeat2 = await step('video');
    flag();
    const changed = await step('video 1');
    obs.disconnect();
    const marked = document.querySelectorAll('#queueList .lshl5558').length;
    const visible = Array.prototype.filter.call(list.querySelectorAll('li'), (li) => li.getClientRects().length > 0).length;
    return { first, repeat, repeat2, changed, marked, visible };
  });

  assert.ok(out.first.markWrites > 0, 'the first pass marks the rows it shows: ' + JSON.stringify(out.first));
  assert.equal(out.repeat.markWrites, 0, 'a pass for the word the rows already carry writes nothing in their titles (' + JSON.stringify(out) + ')');
  assert.equal(out.repeat2.markWrites, 0, 'and the same again on the next one (' + JSON.stringify(out) + ')');
  assert.ok(out.marked > 0, 'the marks are still on the page afterwards: ' + out.marked);
  assert.ok(out.changed.markWrites > 0, 'a word that really changes the matches still repaints them: ' + JSON.stringify(out.changed));
  console.log('PASS a repeated pass writes nothing in the rows\' titles (' + JSON.stringify({ repeat: out.repeat, marked: out.marked, changed: out.changed.markWrites }) + ')');
});
