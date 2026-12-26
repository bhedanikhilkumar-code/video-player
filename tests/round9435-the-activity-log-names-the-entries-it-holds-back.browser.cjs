// Round 9435: the activity log holds up to 100 changes and the card drew only the newest 30 with nothing said, so a person
// looking for an older change saw a list that ended as if that were all there was.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const more = () => p.evaluate(() => { const e = document.getElementById('alMore9435'); return e ? e.textContent || '' : '(none)'; });
  const rows = () => p.evaluate(() => document.querySelectorAll('#alList li').length);
  const seed = (n, lang) => p.evaluate(({ n, l }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l || 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    const a = [];
    for (let i = 0; i < n; i++) a.push({ t: Date.now() - (i + 1) * 60000, l: 'queue', k: 'a', x: ['Video ' + i], n: 1 });
    localStorage.setItem('vp-activity.v1', JSON.stringify(a));
  }, { n, l: lang });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800); };
  await boot();
  // 35 held: 30 drawn, the other 5 named
  await seed(35);
  await boot2();
  assert.equal(await rows(), 30, 'the card draws 30 rows');
  assert.equal(await more(), 'Showing the newest 30 - 5 older entries are not shown.', 'and names the five it holds back: ' + JSON.stringify(await more()));
  // 30 exactly: nothing held back, nothing said
  await seed(30);
  await boot2();
  assert.equal(await rows(), 30, '30 rows');
  assert.equal(await more(), '', 'nothing is said when nothing is held back: ' + JSON.stringify(await more()));
  // one held back reads as one
  await seed(31);
  await boot2();
  assert.equal(await more(), 'Showing the newest 30 - 1 older entry is not shown.', 'one reads as one: ' + JSON.stringify(await more()));
  // translated
  for (const lang of ['hi', 'gu']) {
    await seed(35, lang);
    await boot2();
    const line = await more();
    assert.ok(line && !/Showing the newest 30/.test(line), lang + ': the line is translated: ' + JSON.stringify(line));
  }
  console.log('PASS the activity log names the entries it holds back');
}).catch(e => { console.error(e); process.exitCode = 1; });
