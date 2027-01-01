// The Continue watching card shows six rows, and its total line used to say "6 videos" for them while ten
// were in progress - a fact about the shelf read as a fact about the person's rotation. The line names both
// numbers when they differ ("6 of 10 videos"), and the time stays the shelf's own sum, because the shelf is
// what the line adds up. With six or fewer there is nothing behind the shelf and the line says "3 videos"
// as before. Round 8981.
const assert = require('node:assert/strict');

const mkHist = (n) => Array.from({ length: n }, (_, i) => ({
  id: ('h' + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: 'video ' + i, dur: 600, t: 120, ts: Date.now() - i * 60000
}));

require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = async (n) => {
    await p.evaluate(({ lib }) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, { lib: { queue: [], hist: mkHist(n), favs: [], later: [] } });
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
  };
  const total = () => p.evaluate(() => {
    const ct = document.getElementById('contTime');
    return ct && ct.getBoundingClientRect().height > 0 ? (ct.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });

  // Ten in progress, six on the shelf: both numbers, and the time is the six's.
  await seed(10);
  let t = await total();
  assert.match(t, /Total left: 48 min · 6 of 10 videos/, 'the line names what it left out (' + t + ')');
  assert.doesNotMatch(t, /· 6 videos/, 'and no longer reads as a count of the whole rotation (' + t + ')');

  // Six or fewer: there is nothing behind the shelf, so the line keeps its plain count.
  await seed(3);
  t = await total();
  assert.match(t, /· 3 videos/, 'three in progress reads as three videos (' + t + ')');
  assert.doesNotMatch(t, /of/, 'with no "of" when nothing is left out (' + t + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Continue watching total names the rows it left out');
}).catch((e) => { console.error(e); process.exitCode = 1; });
