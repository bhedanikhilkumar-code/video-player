/* Pin (w19): with nothing watched, the watch-stats save says so instead of writing an empty file.

   The writer's first branch is `if (!stats.plays && !ids0.length) { toast(T("No watch stats yet."), 2200, {now:true});
   return; }` - measured today on a fresh profile: the chip is offered, pressing it writes no file, and the only thing a
   person sees is that line for 2.2 seconds. Nothing in tests/ pinned it (neither the chip's id nor the sentence).

   The line is short-lived on purpose, so this watches #vpToast with a MutationObserver and asserts it saw the sentence,
   rather than reading the element after a sleep - a probe that waits for the download first reads an empty toast.

   What this cannot see: the file's body once there is something watched (the \\u00a0 normalisation of round 8512 and the
   "Most watched (top 10)" heading), which needs real watching. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 45000 });
  await p.evaluate(() => { document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(400);

  const chip = p.locator('#statsTxtBtn');
  assert.equal(await chip.count(), 1, 'premise: the watch-stats card must offer its save chip');

  await p.evaluate(() => {
    window.__toastsStats = [];
    const el = document.getElementById('vpToast');
    if (!el) return;
    new MutationObserver(() => {
      const x = (el.textContent || '').trim();
      if (x && window.__toastsStats[window.__toastsStats.length - 1] !== x) window.__toastsStats.push(x);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });

  let downloaded = false;
  p.waitForEvent('download', { timeout: 2000 }).then(() => { downloaded = true; }).catch(() => {});
  await chip.click();
  await p.waitForTimeout(1200);

  const said = await p.evaluate(() => window.__toastsStats || []);
  assert.ok(said.indexOf('No watch stats yet.') >= 0, 'with nothing watched the save must say so, the card said ' + JSON.stringify(said));
  assert.equal(downloaded, false, 'and it must not write a file for a profile with no watching');
  assert.deepEqual(errors, []);
  console.log('PASS with nothing watched the watch-stats save says so and writes no file');
});
