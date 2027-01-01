// Round 10016: "0 appended. 0 did not fit." - a sentence with nothing behind it.
//
// 10015 fixed the smart-collections chip for the full-queue case. The other branch is the same defect with no queue in
// it: when nothing saved matches the collection's rules, the chip said "0 appended. 0 did not fit." - two counts of
// nothing, into a live region, where the app already has the sentence for this case, "Nothing matches these rules." (it
// is used by the search-rules card, in Hindi and Gujarati too). The fix borrows the app's own words rather than
// inventing a new sentence.
//
// The guard drives the empty case: a library with fifty queued videos and nothing saved to match, the chip clicked, the
// line read back.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const rows = [];
    for (let i = 0; i < 50; i++) rows.push({ id: 'q' + String(i).padStart(10, 'A'), title: 'Queued ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: rows, later: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
  });
  // nothing loaded and nothing saved: the collection's rules match nothing at all
  await p.waitForTimeout(800);

  const out = await p.evaluate(async () => {
    const b = document.getElementById('smQueue262');
    if (!b) return { missing: true };
    const m = document.getElementById('smMsg262');
    if (m) m.textContent = '';
    b.click();
    await new Promise((r) => setTimeout(r, 900));
    return { text: m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : null, role: m ? m.getAttribute('role') : null, queue: (JSON.parse(localStorage.getItem('vp-library.v1')) || {}).queue.length };
  });

  assert.equal(out.missing, undefined, 'the smart-collections chip is on the page');
  assert.equal(out.role, 'status', 'the line is a live region (' + JSON.stringify(out) + ')');
  assert.equal(out.text, 'Nothing matches these rules.', 'it says the app\'s own sentence for nothing matching (' + JSON.stringify(out.text) + ')');
  assert.doesNotMatch(out.text, /^0 appended/, 'it does not count nothing twice (' + JSON.stringify(out.text) + ')');
  assert.equal(out.queue, 50, 'the queue is untouched (' + JSON.stringify(out) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS nothing matched: ' + JSON.stringify(out.text));
}).catch((e) => { console.error(e); process.exitCode = 1; });
