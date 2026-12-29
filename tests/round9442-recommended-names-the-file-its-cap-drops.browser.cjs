// Round 9442: the Recommended shelf's 40-file cap dropped the least recently opened file with no word, so a file a person was
// watching vanished from the shelf as if the app had never known it. It names the file now, and only when the write that did
// the forgetting landed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const msg = () => p.evaluate(() => { const e = document.getElementById('lpRecsMsg505'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '(none)'; });
  const keys = () => p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}') || {}));
  const seed = (n, lang) => p.evaluate(({ n, l }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l || 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    const m = {};
    for (let i = 0; i < n; i++) m['file-' + i + '.mp4'] = { p: 1, t: 1000 + i, d: 300 };
    localStorage.setItem('vp-lphist.v1', JSON.stringify(m));
  }, { n, l: lang });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800); };
  await boot();
  // a shelf with room: nothing is said
  await seed(39);
  await boot2();
  await p.evaluate(() => window.__vpLpHistNote505('new-file.mp4', 300));
  await p.waitForTimeout(300);
  assert.equal((await keys()).length, 40, 'the fortieth file fits');
  assert.equal(await msg(), '', 'and nothing is said about a drop: ' + JSON.stringify(await msg()));
  // a full shelf: the least recently opened file drops, and is named
  await seed(40);
  await boot2();
  const oldest = await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}'); return Object.keys(m).sort((a, b) => m[a].t - m[b].t)[0]; });
  await p.evaluate(() => window.__vpLpHistNote505('new-file.mp4', 300));
  await p.waitForTimeout(300);
  const after = await keys();
  assert.equal(after.length, 40, 'the shelf still holds 40');
  assert.equal(after.indexOf(oldest), -1, 'the least recently opened file is the one that went: ' + oldest);
  assert.equal(await msg(), 'Recommended holds 40 files - ' + oldest + ' dropped off it.', 'and it is named: ' + JSON.stringify(await msg()));
  // a refused write forgot nothing, so nothing is claimed
  await seed(40);
  await boot2();
  const res = await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-lphist.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
    let threw = false;
    try { localStorage.setItem('vp-lphist.v1', '{}'); } catch (e) { threw = true; }
    const before = (document.getElementById('lpRecsMsg505') || {}).textContent || '';
    window.__vpLpHistNote505('another-file.mp4', 300);
    Storage.prototype.setItem = real;
    return { threw: threw, said: (document.getElementById('lpRecsMsg505') || {}).textContent || '', before: before };
  });
  assert.equal(res.threw, true, 'the refusal is really in place');
  assert.ok(!/dropped off it/.test(res.said), 'a refused write claims no drop: ' + JSON.stringify(res.said));
  assert.equal((await keys()).length, 40, 'and the store still holds 40');
  // translated
  for (const lang of ['hi', 'gu']) {
    await seed(40, lang);
    await boot2();
    await p.evaluate(() => window.__vpLpHistNote505('new-file.mp4', 300));
    await p.waitForTimeout(300);
    const t = await msg();
    assert.ok(t && !/dropped off it/.test(t), lang + ': the sentence is translated: ' + JSON.stringify(t));
  }
  console.log('PASS Recommended names the file its cap drops');
}).catch(e => { console.error(e); process.exitCode = 1; });
