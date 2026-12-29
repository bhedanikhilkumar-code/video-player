// Round 12901 (w19): the bin names the removals its own load dropped, where the person looks for them.
//
// The load drops entries older than 30 days (round 9431) and entries whose shape this build cannot read (round 9439), and
// the sentence about them is written once into the library's own line at boot. The person who notices a shorter bin opens
// the bin, and the panel said nothing: one row, no explanation, with the only account of the other two somewhere else in
// the library and written minutes earlier. This drives that exact case - two aged entries and one fresh one - and requires
// the panel to name what it dropped while it shows what it kept.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const now = Date.now(), day = 86400000;
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-bin.v1', JSON.stringify([
      { list: 'favs', at: now - 31 * day, item: { id: 'expiredaaa1', title: 'Old removal' } },
      { list: 'favs', at: now - 40 * day, item: { id: 'expiredbbb1', title: 'Older removal' } },
      { list: 'later', at: now - 2 * day, item: { id: 'freshccc001', title: 'Fresh removal' } }
    ]));
  });
  await boot();
  const seen = await p.evaluate(async () => {
    const btn = document.getElementById('binBtn');
    if (btn) btn.click();
    await new Promise((r) => setTimeout(r, 300));
    const list = document.getElementById('binList');
    return {
      rows: document.querySelectorAll('#binList .bin-row').length,
      panel: (list ? list.textContent : '').replace(/\s+/g, ' ').trim(),
      button: (btn ? btn.textContent : '').trim()
    };
  });

  assert.equal(seen.rows, 1, 'the bin keeps the one removal inside 30 days: ' + seen.rows + ' row(s)');
  assert.match(seen.panel, /keeps 30 days/, 'the bin panel names the 30-day rule that took the other two: ' + JSON.stringify(seen.panel));
  assert.match(seen.panel, /2 older items were dropped/, 'and says how many it dropped: ' + JSON.stringify(seen.panel));
  assert.match(seen.button, /\(1\)/, 'while the button still counts the row it kept: ' + JSON.stringify(seen.button));
  console.log('PASS the bin panel names the 2 removals its load dropped while it shows the 1 it kept');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
