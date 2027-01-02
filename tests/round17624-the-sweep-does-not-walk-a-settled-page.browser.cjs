// Round 17624 (lane w11): the emoji sweep does not walk the page for a batch it has already handled.
//
// The sweep turns an emoji in a text node into an icon span, and the observer that drives it watched every childList and
// characterData change. Converting an emoji is itself such a change, and a batch whose records carried nothing worth
// sweeping swept the whole body instead - so a page where nothing happens still walked the document again and again:
// measured on a settled page with nothing playing, six sweeps in six seconds with four records between them.
//
// This counts the walks the sweep makes, which is its only observable work on a page that is not changing: a settled page
// must stop walking it. The second half keeps the behaviour - a new emoji is still converted.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__tw = 0;
    const orig = document.createTreeWalker.bind(document);
    document.createTreeWalker = function () { window.__tw++; return orig.apply(document, arguments); };
  });
  await boot();
  await p.evaluate(() => {
    const rows = [];
    for (let i = 0; i < 6; i++) rows.push({ id: ('sw' + i).padEnd(11, 'x').slice(0, 11), title: 'video ' + i, dur: 30 + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(5000);   // boot churn settles first

  const out = await p.evaluate(async () => {
    const before = window.__tw;
    await new Promise((r) => setTimeout(r, 6000));
    const settled = window.__tw - before;
    const probe = document.createElement('div');
    probe.textContent = '🔁 a new emoji';
    document.body.appendChild(probe);
    await new Promise((r) => setTimeout(r, 700));
    const converted = /<svg/.test(probe.innerHTML);
    probe.remove();
    return { settled, converted };
  });

  assert.ok(out.settled <= 4, 'a settled page stops walking itself (' + out.settled + ' sweeps in six seconds, base 6)');
  assert.equal(out.converted, true, 'and a new emoji is still turned into its icon: ' + JSON.stringify(out));
  console.log('PASS the sweep stops walking a settled page (' + out.settled + ' in six seconds, base 6) and still converts a new emoji');
});
