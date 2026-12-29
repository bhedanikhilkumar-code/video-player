// Round 9434: the playback error log holds 10, dropped the oldest with nothing said, and swallowed a refused write - so the
// one error a person opened the card to report could be missing from a list that looked complete.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const msg = () => p.evaluate(() => { const e = document.getElementById('errMsg295'); return e ? e.textContent || '' : '(none)'; });
  const rows = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-errlog.v1') || '[]') || []).length);
  const seed = (n, lang) => p.evaluate(({ n, l }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l || 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    const a = [];
    for (let i = 0; i < n; i++) a.push({ ts: Date.now() - (i + 1) * 1000, id: 'vid' + i + 'xxxxxxx', code: 2 });
    localStorage.setItem('vp-errlog.v1', JSON.stringify(a));
  }, { n, l: lang });
  const rec = (code) => p.evaluate((c) => { window.__vpErrLog295(c); }, code);
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700); };
  await boot();
  // a log with room says nothing about a drop
  await seed(3);
  await boot2();
  await rec(2);
  await p.waitForTimeout(200);
  assert.equal(await rows(), 4, 'the entry is recorded');
  assert.equal(await msg(), '', 'a log with room says nothing: ' + JSON.stringify(await msg()));
  // a full log names the entry it drops
  await seed(10);
  await boot2();
  await rec(100);
  await p.waitForTimeout(200);
  assert.equal(await rows(), 10, 'the log still holds 10');
  assert.equal(await msg(), 'The log keeps 10 errors - the oldest was dropped.', 'and says what it dropped: ' + JSON.stringify(await msg()));
  // a refused write is not silent
  await seed(2);
  await boot2();
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-errlog.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
    window.__restoreSetItem9434 = () => { Storage.prototype.setItem = real; };
  });
  await rec(2);
  await p.waitForTimeout(200);
  assert.equal(await msg(), 'This error could not be saved. Free some browser storage and try again.', 'a refused write says so: ' + JSON.stringify(await msg()));
  assert.equal(await rows(), 2, 'and the store is unchanged');
  await p.evaluate(() => window.__restoreSetItem9434 && window.__restoreSetItem9434());
  // translated
  for (const lang of ['hi', 'gu']) {
    await seed(10, lang);
    await boot2();
    await rec(100);
    await p.waitForTimeout(200);
    const line = await msg();
    assert.ok(line && !/The log keeps 10 errors/.test(line), lang + ': the sentence is translated: ' + JSON.stringify(line));
  }
  console.log('PASS the error log names its cap and a refused write');
}).catch(e => { console.error(e); process.exitCode = 1; });
