// GUARD-BUDGET: 70 s - one boot, a seeded history and one language change; measured 25 s on this box 2026-12-27
// Round 14973 (lane w17): the history rows say when they were watched.
//
// Measured on main: a row under "Recently watched" carried no time at all - "Newest one ✓ Watched ☆ Save ..." - while the
// same row in Watch later says "Added today". A row that was watched is not one that was added, so the line is built for
// the history list too, with its own verb, and the verb rides the row so the minute tick rebuilds the same words.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const now = Date.now(), day = 86400000;
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      later: [{ id: 'w17l0000001', title: 'Later one', added: now - 60000, ts: now - 60000 }],
      favs: [],
      hist: [
        { id: 'w17h0000003', title: 'Newest one', ts: now - 60000, t: 0, dur: 0, done: true },
        { id: 'w17h0000002', title: 'Yesterday one', ts: now - day, t: 0, dur: 0, done: true },
        { id: 'w17h0000001', title: 'Older one', ts: now - 3 * day, t: 0, dur: 0, done: true }
      ]
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button,a,[role=tab]')).find(x => /^Library$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const read = () => p.evaluate(() => {
    const rows = (ul) => ul ? Array.from(ul.querySelectorAll('li.lib-item')).filter(li => li.getClientRects().length).map(li => (li.textContent || '').replace(/\s+/g, ' ').trim()) : [];
    return { hist: rows(document.getElementById('histList')), later: rows(document.getElementById('laterList')) };
  });
  const before = await read();
  console.log('history: ' + JSON.stringify(before.hist.map(t => t.slice(0, 60))));
  console.log('watch later: ' + JSON.stringify(before.later.map(t => t.slice(0, 60))));
  assert.equal(before.hist.length, 3, 'the three history rows were not drawn: ' + JSON.stringify(before.hist));
  assert.ok(/Watched today/.test(before.hist[0]), 'the row from today does not say it was watched today: ' + JSON.stringify(before.hist[0]));
  assert.ok(/Watched yesterday/.test(before.hist[1]), 'the row from yesterday does not say so: ' + JSON.stringify(before.hist[1]));
  assert.ok(/Watched 3 days ago/.test(before.hist[2]), 'the older row does not count its days: ' + JSON.stringify(before.hist[2]));
  assert.ok(/Added today/.test(before.later[0] || ''), 'the Watch later row stopped saying "Added today": ' + JSON.stringify(before.later[0]));

  await p.evaluate(() => { const b = document.getElementById('langBtn'); if (b) b.click(); });
  await p.waitForTimeout(2200);
  const after = await read();
  console.log('after the language change: ' + JSON.stringify(after.hist.map(t => t.slice(0, 40))));
  assert.ok(/आज देखा/.test(after.hist[0] || ''), 'the watched line did not follow the language: ' + JSON.stringify(after.hist[0]));
  assert.ok(/देखा/.test(after.hist[1] || ''), 'the yesterday row did not follow the language: ' + JSON.stringify(after.hist[1]));
  console.log('PASS: history rows say when they were watched, in the language on screen.');
});
