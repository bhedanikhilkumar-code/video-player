// Round 11365 (w15): the total-time lines find their rows in one pass, not one scan per row.
//
// updateFavTime asked Recently watched where each favourite was with lib.hist.findIndex, and updateQueueTime did the same
// for the queue: at 10,000 favourites that was 40,000 findIndex calls across a boot, each one a scan of a 200-row history
// and a closure per row. The boot profile put 241 ms in updateFavTime, 139 ms in the queue's scan and 252 ms in the garbage
// collector they feed. A map of history by id, built once, answers the same question: 40,000 becomes 0, and the two lines
// say exactly what they said before.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: dur || 600 }));

harness(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__findIndexCalls = 0; (function(){ var orig = Array.prototype.findIndex; Array.prototype.findIndex = function(){ window.__findIndexCalls++; return orig.apply(this, arguments); }; })();' });
  const run = async (favs) => {
    const rows = mkRows(favs, 'f');
    // the first 200 favourites are also the history, with a learned length, so both total lines have something to say
    const hist = rows.slice(0, 200).map((x) => ({ id: x.id, title: x.title, ts: x.ts, t: 0, dur: 600 }));
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(d));
    }, { hist: hist, favs: rows, later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
    await boot();
    return p.evaluate(() => ({
      calls: window.__findIndexCalls || 0,
      favTime: ((document.getElementById('favTime') || {}).textContent || '').trim(),
      queueTime: ((document.getElementById('queueTime') || {}).textContent || '').trim()
    }));
  };

  const small = await run(1000);
  const big = await run(10000);

  assert.ok(big.calls < 100, 'a boot at 10,000 favourites made ' + big.calls + ' findIndex calls - one per favourite per line');
  // the line legitimately names how many of how many lengths are known, so the total is what must not move
  assert.strictEqual(big.favTime.split(' \u00b7 ')[0], small.favTime.split(' \u00b7 ')[0], 'the favourites total changed with the size of the store: ' + JSON.stringify(small.favTime) + ' at 1,000 against ' + JSON.stringify(big.favTime) + ' at 10,000');
  assert.ok(/200\/10000 lengths known/.test(big.favTime), 'the line does not count the lengths it knows at 10,000: ' + JSON.stringify(big.favTime));
  assert.ok(/200\/1000 lengths known/.test(small.favTime), 'the line does not count the lengths it knows at 1,000: ' + JSON.stringify(small.favTime));
  assert.strictEqual(big.queueTime.split(' \u00b7 ')[0], small.queueTime.split(' \u00b7 ')[0], 'the queue total changed with the size of the store: ' + JSON.stringify(small.queueTime) + ' against ' + JSON.stringify(big.queueTime));
  assert.ok(/Total length/.test(big.favTime), 'the favourites total line no longer says anything: ' + JSON.stringify(big.favTime));

  console.log('PASS round11365: 40,000 findIndex calls became ' + big.calls + ', and both lines read the same at 1,000 and 10,000: "' + big.favTime + '" / "' + big.queueTime + '"');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
