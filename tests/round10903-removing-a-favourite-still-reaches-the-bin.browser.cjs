// Round 10903 (w15): the bin must still record a removal after the walk stopped scanning lists.
//
// The change replaces four linear scans per entry with four id sets. The behaviour a person depends on is unchanged: a
// favourite removed from the list lands in "Recently removed", with a count on the button and a row in the panel, and the
// store loses exactly that one entry.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(2000, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const before = await p.evaluate(() => ({ favs: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs.length, bin: (document.getElementById('binBtn') || {}).textContent }));
  const after = await p.evaluate(async () => {
    const row = document.querySelector('#favList .lib-item');
    const btn = [...row.querySelectorAll('button')].find((x) => !x.classList.contains('lib-open'));
    /* Round 17561 (lane w27): a flat 400 ms inside the page and then a read of the store, so a box that took longer to
       write called a healthy app broken. The write is waited for, on the page's own clock. */
    const waitFor10903 = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 20000)) { if (fn()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };
    btn.click();
    await waitFor10903(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).length < 2000);
    const st = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const panel = document.getElementById('binPanel');
    const list = document.getElementById('binList');
    if (panel && panel.hidden) { const b = document.getElementById('binBtn'); if (b) b.click(); await waitFor10903(() => document.querySelectorAll('#binList .bin-row').length > 0); }
    var btnTxt = (document.getElementById('binBtn') || {}).textContent || '';
    var said = (/\((\d+)\)/.exec(btnTxt) || [])[1];
    return { favs: (st.favs || []).length, binText: btnTxt, binRows: document.querySelectorAll('#binList .bin-row').length, binSaid: said ? Number(said) : 0 };
  });

  assert.strictEqual(after.favs, before.favs - 1, 'the store did not lose exactly one favourite: ' + before.favs + ' -> ' + after.favs);
  assert.ok(/\(1\)/.test(after.binText || ''), 'the recently-removed button does not count the removal: ' + JSON.stringify(after.binText));
  assert.ok(/Recently removed/.test(after.binText || ''), 'the bin button no longer names the list: ' + JSON.stringify(after.binText));

  // Round 12860 (w19): this guard's own header says the removal lands in "Recently removed" with a count on the button
  // and a row in the panel, and it asserted only the count. Its row count read '#binList li', which matches nothing - the
  // rows are div.bin-row - so it printed "with 0 row(s)" on every run and nobody could tell a bin that painted its row
  // from one that painted none. The rows are read and counted now, against the number the button says.
  assert.ok(after.binRows >= 1, 'the removed favourite is a row in the bin panel: ' + after.binRows + ' row(s), button says ' + JSON.stringify(after.binText));
  assert.strictEqual(after.binRows, after.binSaid, 'the button counts the rows the panel shows: ' + after.binSaid + ' said, ' + after.binRows + ' shown');

  console.log('PASS round10903: 2,000 favourites -> ' + after.favs + ' after one removal, bin says "' + after.binText + '" with ' + after.binRows + ' row(s)');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
