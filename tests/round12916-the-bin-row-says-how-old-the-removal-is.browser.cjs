// Round 12916 (w19): a bin row says how long ago its removal happened, so the 30-day edge is visible.
//
// The bin keeps a removal for 30 days and drops it silently after that. Every row read the same whether it was removed a
// minute ago or twenty-nine days ago, so the one thing a person deciding whether to restore now rather than later cannot
// see is how long they have. The row carries the age now, from the same translated pieces the rest of the app uses
// ("today", "yesterday", "N days ago"), so no new words.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const now = Date.now(), day = 86400000;
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-bin.v1', JSON.stringify([
      { list: 'favs', at: now - 2 * 3600000, item: { id: 'agetoday001', title: 'Alpha clip' } },
      { list: 'later', at: now - day - 3600000, item: { id: 'ageyester01', title: 'Beta clip' } },
      { list: 'favs', at: now - 5 * day, item: { id: 'agefivedays', title: 'Gamma clip' } }
    ]));
  });
  await boot();
  const rows = await p.evaluate(async () => {
    const btn = document.getElementById('binBtn');
    if (btn) btn.click();
    await new Promise((r) => setTimeout(r, 300));
    return [...document.querySelectorAll('#binList .bin-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim());
  });
  assert.equal(rows.length, 3, 'three removals in the bin: ' + rows.length);
  assert.match(rows[0], /today/i, 'the row removed hours ago says today: ' + JSON.stringify(rows[0]));
  assert.match(rows[1], /yesterday/i, 'the row removed a day ago says yesterday: ' + JSON.stringify(rows[1]));
  assert.match(rows[2], /5 days ago/i, 'the row removed five days ago says so: ' + JSON.stringify(rows[2]));
  assert.ok(!/undefined|NaN/.test(rows.join(' ')), 'and no row says undefined or NaN: ' + JSON.stringify(rows));
  console.log('PASS every bin row says how long ago its removal happened');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
