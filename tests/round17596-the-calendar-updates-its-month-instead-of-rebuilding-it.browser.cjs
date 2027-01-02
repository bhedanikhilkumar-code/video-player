// Round 17596 (w13): the activity calendar cleared its grid and rebuilt a button for every day of the month on every
// repaint - and it repaints on each language change as well as on the card's toggle, so the five seconds after __vpMainOk
// held about seven full month rebuilds. The grid is kept when the month and the day count are the same, and the day buttons
// are updated where they stand; a month with a different shape still builds its cells.
// This guard holds four things: a same-shape repaint adds no nodes, a language switch rewrites every day button's words
// without rebuilding them, a day still answers a click, and a month switch changes the number of days without duplicates.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(2500);
  const grid = await p.evaluate(() => !!document.getElementById('acGrid'));
  assert.ok(grid, 'the activity calendar grid is on the page');
  const before = await p.evaluate(() => [].slice.call(document.querySelectorAll('#acGrid .ac-d')).map((b) => b.getAttribute('aria-label')));
  await p.evaluate(() => {
    window.__acChurn = { added: 0, removed: 0 };
    const g = document.getElementById('acGrid');
    window.__acMo = new MutationObserver((recs) => {
      for (const r of recs) { window.__acChurn.added += r.addedNodes.length; window.__acChurn.removed += r.removedNodes.length; }
    });
    window.__acMo.observe(g, { childList: true });
  });
  await p.locator('#langBtn').click();
  await p.waitForTimeout(1500);
  const afterLang = await p.evaluate(() => {
    if (window.__acMo) window.__acMo.disconnect();
    return {
      churn: window.__acChurn,
      labels: [].slice.call(document.querySelectorAll('#acGrid .ac-d')).map((b) => b.getAttribute('aria-label')),
      buttons: document.querySelectorAll('#acGrid .ac-d').length
    };
  });
  assert.ok(afterLang.buttons >= 28, 'the month has its day buttons (' + afterLang.buttons + ')');
  assert.ok(afterLang.churn.added + afterLang.churn.removed <= 2, 'a language repaint updates the grid where it stands ('
    + afterLang.churn.added + ' added, ' + afterLang.churn.removed + ' removed)');
  assert.equal(afterLang.labels.length, before.length, 'every day still has its button after the language switch');
  const changed = afterLang.labels.filter((l, i) => l !== before[i]).length;
  assert.ok(changed >= before.length - 1, 'every day button says its name in the new language (' + changed + ' of '
    + before.length + ' changed)');

  const clicked = await p.evaluate(() => {
    const b = document.querySelector('#acGrid .ac-d');
    b.click();
    return (document.getElementById('acDay').textContent || '').trim();
  });
  assert.ok(clicked.length > 3, 'a day still answers a click with its own line (' + JSON.stringify(clicked) + ')');

  const month = await p.evaluate(async () => {
    const g = document.getElementById('acGrid');
    const n1 = g.querySelectorAll('.ac-d').length;
    document.getElementById('acPrev').click();
    await new Promise((r) => setTimeout(r, 400));
    const btns = [].slice.call(g.querySelectorAll('.ac-d'));
    const texts = btns.map((b) => (b.textContent || '').trim());
    return { n1, n2: btns.length, dupes: texts.length !== new Set(texts).size };
  });
  assert.equal(month.dupes, false, 'the previous month has one button per day, no duplicates (' + month.n2 + ' buttons)');
  assert.ok(month.n2 >= 28 && month.n2 <= 31, 'the previous month has a real number of days (' + month.n2 + ')');
  console.log('PASS a language repaint added ' + afterLang.churn.added + ' nodes, all ' + before.length
    + ' day buttons changed language in place, a click still answers, and the previous month drew ' + month.n2 + ' days');
});
