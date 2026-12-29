// Round 9399: the boot note for unreadable stores speaks about the copies it kept. With more than one store damaged in
// the same boot it was still deciding that clause from the first store alone, so a small store's copy made the note say
// "A copy was kept." even when a second store's bytes were too large to keep and were dropped. A sentence that claims a
// copy exists when it does not is worse than one that stays quiet about a copy that does, so the note must never claim a
// copy for a store whose bytes were dropped: when any store was dropped, that store is the one the note names.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const note = () => p.evaluate(() => { const el = document.getElementById('vpToast'); return el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 200) : ''; });
  const get = (k) => p.evaluate((kk) => { try { return localStorage.getItem(kk); } catch (e) { return 'ERR'; } }, k);
  await boot();
  const big = '{' + 'x'.repeat(120000);
  const boot1 = async (seed) => {
    await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); }, seed);
    await p.reload(); await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
  };
  // 1. the small store is written first, so it is the one the note used to describe: a copy exists for it, and the big
  //    store beside it was dropped. The note may not claim a copy for both.
  await boot1({ 'vp-lp-pos.v1': '{broken', 'vp-notes.v1': big });
  assert.equal(await get('vp-lp-pos.v1'), null, 'the small unreadable store is reset');
  assert.equal(await get('vp-notes.v1'), null, 'the oversized unreadable store is reset too');
  assert.equal(await get('vp-corrupt-vp-lp-pos.v1'), '{broken', 'the small store bytes are still kept');
  assert.equal(await get('vp-corrupt-vp-notes.v1'), null, 'the oversized store bytes were dropped, as designed');
  const said1 = await note();
  assert.ok(/Could not read your saved .* Starting fresh/.test(said1), 'the person is told (' + said1 + ')');
  assert.ok(/No copy could be kept/.test(said1), 'the note says a copy was skipped, because one was (' + said1 + ')');
  assert.ok(/notes/.test(said1), 'and it names the store whose bytes were dropped (' + said1 + ')');
  // 2. the same two stores in the other order: the oversized one is written first, which the old code already got right.
  //    Both orders have to end with the same sentence, since the order of two damaged stores is not something the person
  //    can see or control.
  await boot1({ 'vp-notes.v1': big, 'vp-lp-pos.v1': '{broken' });
  assert.equal(await get('vp-corrupt-vp-lp-pos.v1'), '{broken', 'the small store bytes are kept in this order too');
  const said2 = await note();
  assert.ok(/No copy could be kept/.test(said2), 'and the note says a copy was skipped in this order too (' + said2 + ')');
  assert.ok(/notes/.test(said2), 'naming the same store as the first order (' + said2 + ')');
  // 3. control: when every damaged store was small enough to copy, the note still claims the copy it kept, so the fix
  //    cannot pass by never saying it.
  await boot1({ 'vp-lp-pos.v1': '{broken', 'vp-notes.v1': '[nope' });
  assert.equal(await get('vp-corrupt-vp-lp-pos.v1'), '{broken', 'a copy is kept for the first small store');
  assert.equal(await get('vp-corrupt-vp-notes.v1'), '[nope', 'and for the second small store');
  const said3 = await note();
  assert.ok(/A copy was kept\./.test(said3), 'and the note says a copy was kept when one was, for all of them (' + said3 + ')');
  console.log('PASS a copy is never claimed for a store whose bytes were dropped, in either order, and is still claimed when every store was copied');
}).catch(e => { console.error(e); process.exitCode = 1; });
