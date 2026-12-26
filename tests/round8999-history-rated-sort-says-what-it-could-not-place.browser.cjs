// Round 8999: Recently watched's rated sort leaves unrated videos at the end, and its choice is recorded in
// vp-histsort.v1, which the line beside the chips can read. History now says how many in the same words
// favourites and the queue use.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-histsort.v1', 'rate');
    localStorage.setItem('vp-rate.v1', JSON.stringify({ dQw4w9WgXcQ: 4 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [], queue: [], later: [],
      hist: [
        { id: 'dQw4w9WgXcQ', title: 'Alpha', dur: 900, ts: 3 },
        { id: 'dQw4w9WgXc5', title: 'Echo', dur: 900, ts: 2 },
        { id: 'dQw4w9WgXc6', title: 'Foxtrot', dur: 900, ts: 1 }
      ]
    }));
  });
  await boot();
  const s = await p.evaluate(() => {
    const el = document.getElementById('histLenSay8995');
    return el ? { hidden: el.hidden, text: String(el.textContent || '').trim() } : null;
  });
  assert.ok(s, 'history has the line');
  assert.equal(s.text, '2 unrated videos stayed at the end', 'history uses the same words as favourites and the queue (' + JSON.stringify(s) + ')');
  assert.equal(s.hidden, false, 'and it is showing');
  console.log('PASS history names how many unrated videos its rated sort left at the end');
}).catch((e) => { console.error(e); process.exitCode = 1; });
