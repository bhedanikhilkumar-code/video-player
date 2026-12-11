// Five picks are remembered for the Recently used group, so a pick recorded against a key that no longer
// resolves to any row held one of those five slots and showed nothing - the person got fewer recents than
// the app promises and nothing said why. Such a key is dropped when the group is read. The test is the
// catalogue, never the current list: a pick on a row that is merely hidden right now is kept.
// Round 8408.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const boot = async (prefs, recents) => {
    await p.evaluate(([s, r]) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
      localStorage.setItem('vp-pal-recent.v1', JSON.stringify(r));
    }, [prefs, recents]);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
    await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.open(); });
    await p.waitForTimeout(400);
  };
  const closePal = async () => { await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.close(); }); await p.waitForTimeout(150); };
  const recent = () => p.evaluate(() => {
    const g = [...document.querySelectorAll('#vpPalList [role="group"]')].find((x) => x.getAttribute('aria-label') === 'Recently used');
    return {
      rows: g ? [...g.querySelectorAll('.vp-pal-item')].map((d) => (d.getAttribute('aria-label') || d.textContent || '').replace(/[☆📌]/g, '').replace(/ - Pinned$/, '').trim()) : [],
      store: JSON.parse(localStorage.getItem('vp-pal-recent.v1') || '[]'),
    };
  });

  // 1. Two real picks and three keys that resolve to nothing: the group shows the two, and the dead keys
  //    stop holding slots.
  await boot({ lang: 'en' }, ['act:themeBtn', 'feat:#goneX1', 'act:langBtn', 'feat:#goneX2', 'feat:#goneX3']);
  let r = await recent();
  assert.deepEqual(r.rows, ['Change theme', 'Switch language'], 'the two real picks are shown (' + JSON.stringify(r.rows) + ')');
  assert.deepEqual(r.store, ['act:themeBtn', 'act:langBtn'], 'and the three keys that resolve to no row are gone from storage (' + JSON.stringify(r.store) + ')');
  await closePal();

  // 2. A pick on a row Simple mode is hiding right now is a real pick: kept, not eaten.
  await boot({ lang: 'en', simpleMode: true }, ['feat:#pcSaved509']);
  r = await recent();
  assert.deepEqual(r.rows, [], 'in simple mode that row is not in the list, so the group is not shown (' + JSON.stringify(r.rows) + ')');
  assert.deepEqual(r.store, ['feat:#pcSaved509'], 'but the pick is kept, not dropped (' + JSON.stringify(r.store) + ')');
  await closePal();

  // 3. Turning Simple mode off brings it back.
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.open(); });
  await p.waitForTimeout(400);
  r = await recent();
  assert.deepEqual(r.rows, ['Saved cues for this file'], 'out of simple mode the pick is back (' + JSON.stringify(r.rows) + ')');
  assert.deepEqual(r.store, ['feat:#pcSaved509'], 'and it never left storage (' + JSON.stringify(r.store) + ')');
  await closePal();

  // 4. A pick that resolves normally is never dropped, and the group still works after a fresh pick.
  await boot({ lang: 'en' }, ['act:backTop']);
  r = await recent();
  assert.deepEqual(r.rows, ['Back to top'], 'a normal pick is shown (' + JSON.stringify(r.rows) + ')');
  assert.deepEqual(r.store, ['act:backTop'], 'and kept (' + JSON.stringify(r.store) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a recent that points at no row is dropped, a recent whose row is only hidden is kept');
}).catch((e) => { console.error(e); process.exitCode = 1; });
