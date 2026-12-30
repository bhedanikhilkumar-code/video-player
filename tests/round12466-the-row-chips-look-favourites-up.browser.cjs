// Round 12466 (w15): the row chips look the video up in a set, not by scanning the favourites list per chip.
//
// The three chips on every row asked whether the video is a favourite, and each answer was a scan of the whole favourites
// list: 150 rows times three chips times 10,000 favourites. The call count never moves - 4,234 calls at both sizes - which is
// why 11368's call counter called this seam clean while 6,425,800 rows were read at 10,000 favourites against 1,205,800 at
// 1,000. This guard reads rows examined, and holds the chips to what they say.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: dur || 600 }));

harness(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__vpFindInCount11368 = true;' });
  const run = async (favs) => {
    const rows = mkRows(favs, 'f');
    const hist = mkRows(200, 'h', 600);
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(d));
      // five Watch later rows are favourites and the rest are not, so both states of the chip are on screen
    }, { hist: hist, favs: rows, later: mkRows(50, 'l').map((x, i) => (i < 5 ? { ...x, id: rows[i].id, title: rows[i].title } : x)), queue: mkRows(50, 'q') });
    await boot();
    return p.evaluate(() => ({
      hook: typeof window.__vpFindInRows12466,
      calls: window.__vpFindInCalls11368 || 0,
      rows: window.__vpFindInRows12466 || 0,
      favChip: (() => { const b = document.querySelector('#laterList .lib-item .fav-row-chip'); return b ? { text: b.textContent, aria: b.getAttribute('aria-label'), on: b.classList.contains('active') } : null; })(),
      notChip: (() => { const rows = document.querySelectorAll('#laterList .lib-item'); const r = rows[10]; const b = r && r.querySelector('.fav-row-chip'); return b ? { text: b.textContent, aria: b.getAttribute('aria-label'), on: b.classList.contains('active') } : null; })()
    }));
  };

  const small = await run(1000);
  const big = await run(10000);

  assert.strictEqual(big.hook, 'number', 'this round is proved by the rows-examined counter, and the bundle under test has none - the scans are still there');
  assert.ok(big.rows <= small.rows * 1.25, 'a boot at 10,000 favourites examines ' + big.rows + ' rows against ' + small.rows + ' at 1,000 - the work still grows with the library');
  assert.ok(big.favChip && /★/.test(big.favChip.text), 'a favourite row no longer shows a filled star: ' + JSON.stringify(big.favChip));
  assert.ok(big.favChip && /Remove from favourites/.test(big.favChip.aria), 'a favourite row no longer says it removes from favourites: ' + JSON.stringify(big.favChip));
  assert.ok(big.notChip && /☆/.test(big.notChip.text), 'a Watch later row that is not a favourite no longer shows an empty star: ' + JSON.stringify(big.notChip));

  // the set is rebuilt with the paint, so a chip that changes a favourite changes the row it is on
  const toggled = await p.evaluate(async () => {
    const rows = document.querySelectorAll('#laterList .lib-item');
    const b = rows[10] && rows[10].querySelector('.fav-row-chip');
    if (!b) return { before: null, after: null };
    const before = b.textContent; b.click();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => setTimeout(r, 600));
    const rows2 = document.querySelectorAll('#laterList .lib-item');
    const a = rows2[10] && rows2[10].querySelector('.fav-row-chip');
    return { before, after: a ? a.textContent : null };
  });
  assert.notStrictEqual(toggled.after, toggled.before, 'tapping the star did not change the row: ' + JSON.stringify(toggled));

  console.log('PASS round12466: ' + small.rows + ' rows examined at 1,000 favourites and ' + big.rows + ' at 10,000 (' + big.calls + ' calls, the same as before the round), with the star chips still reading right and a tap still changing them');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
