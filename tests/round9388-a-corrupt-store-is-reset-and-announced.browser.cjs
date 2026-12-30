// Round 9388: a store the app cannot read is reset at boot, but never destroyed silently. The raw value is copied to
// vp-corrupt-<store> first, the store is cleared so the app sees its default, and the person is told in the app's own
// words. Round 443 still holds - a save must not clobber what it cannot read - because the bytes are kept before the
// reset. Two guards on the reset: a plain-string store is not damage, and a value over 100 KB is reset without a copy.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const note = () => p.evaluate(() => { const el = document.getElementById('vpToast'); return el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120) : ''; });
  const get = (k) => p.evaluate((kk) => { try { return localStorage.getItem(kk); } catch (e) { return 'ERR'; } }, k);
  await boot();
  const boot1 = async (seed) => {
    await p.evaluate((s) => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); }, seed);
    await p.reload(); await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
  };
  // 1. a JSON store holding invalid JSON: reset, copied, and said
  await boot1({ 'vp-lp-pos.v1': '{broken', 'vp-lphist.v1': JSON.stringify({ 'a.mp4': { p: 1, t: 1, d: 60 } }) });
  assert.equal(await get('vp-lp-pos.v1'), null, 'the unreadable store is reset to the app default');
  assert.equal(await get('vp-corrupt-vp-lp-pos.v1'), '{broken', 'the raw value is kept under its own key');
  assert.equal(JSON.parse(await get('vp-lphist.v1'))['a.mp4'].p, 1, 'a readable store beside it is untouched');
  const said1 = await note();
  assert.ok(/Could not read your saved .* Starting fresh/.test(said1), 'the person is told (' + said1 + ')');
  assert.ok(/copy was kept/.test(said1), 'and that a copy was kept (' + said1 + ')');
  // 2. a plain-string store is not damage and is left alone
  await boot1({ 'vp-histsort.v1': 'A to Z', 'vp-favsort.v1': 'Z to A' });
  assert.equal(await get('vp-histsort.v1'), 'A to Z', 'a plain-string sort order is left alone');
  assert.equal(await get('vp-favsort.v1'), 'Z to A', 'and so is another one');
  assert.equal(await get('vp-corrupt-vp-histsort.v1'), null, 'nothing was copied for them');
  assert.equal(await get('vp-corrupt-vp-favsort.v1'), null, 'and nothing for the second one either');
  // 3. a corrupt value over 100 KB is reset without a copy, and the note says so
  const big = '{' + 'x'.repeat(120000);
  await boot1({ 'vp-notes.v1': big });
  assert.equal(await get('vp-notes.v1'), null, 'the oversized corrupt store is reset');
  assert.equal(await get('vp-corrupt-vp-notes.v1'), null, 'no copy is kept for it');
  const said3 = await note();
  assert.ok(/No copy could be kept/.test(said3), 'and the note says the copy was skipped (' + said3 + ')');
  console.log('PASS an unreadable store is reset, copied and announced; a plain string is left alone; an oversized value is reset without a copy');
}).catch(e => { console.error(e); process.exitCode = 1; });
