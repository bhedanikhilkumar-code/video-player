// Round 13936 (queue lane): parking a playlist into Watch later answered every refusal with one sentence that named two
// causes joined by an "or" - "Those videos are already in Watch later (or the list is full at 50)." - so a list holding 2
// of 50 videos was told it might be full, and a full list never said how many rows the cap kept out. The chip now counts
// both reasons and names the true one, or both with their counts.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const A = { id: 'AAAAAAAAAAA', title: 'Half one' };
  const B = { id: 'BBBBBBBBBBB', title: 'Half two' };
  const filler = [];
  for (let i = 0; i < 49; i++) filler.push({ id: 'C'.repeat(8) + i.toString(36).padStart(3, '0'), title: 'Q' + i, ts: 1700000000000 });

  async function run(later, label) {
    await p.evaluate((later) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Park me', items: [{ id: 'AAAAAAAAAAA', title: 'Half one' }, { id: 'BBBBBBBBBBB', title: 'Half two' }] }]));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: later, hist: [] }));
    }, later);
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
    const out = await p.evaluate(async () => {
      const btns = Array.prototype.slice.call(document.querySelectorAll('#plList button, .pl-card button'));
      const b = btns.filter(x => /To Watch later/i.test((x.textContent || '') + ' ' + (x.getAttribute('aria-label') || '')))[0];
      if (!b) return { said: 'no chip', later: -1 };
      b.click();
      await new Promise(r => setTimeout(r, 700));
      const m = document.getElementById('plMsg');
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { said: (m ? m.textContent : '').trim().slice(0, 220), later: (lib.later || []).length };
    });
    console.log(label + ': ' + JSON.stringify(out));
    assert.notEqual(out.said, 'no chip', 'the playlist card offers To Watch later: ' + label);
    return out;
  }

  // A: both videos are already parked and the list has room - the full-list clause was the false half of the old sentence.
  const a = await run([{ id: A.id, title: A.title }, { id: B.id, title: B.title }], 'A both parked, room in the list');
  assert.match(a.said, /Everything in this playlist is already in Watch later\./, 'a list with room says the playlist is already in it: ' + JSON.stringify(a.said));
  assert.doesNotMatch(a.said, /full|left out/, 'and does not offer a full list as a reason: ' + JSON.stringify(a.said));
  assert.equal(a.later, 2, 'nothing was parked twice: ' + JSON.stringify(a.later));

  // B: the list is full and neither video is in it - the cap is the reason, and the count it kept out belongs in the line.
  const b = await run(filler.concat([{ id: 'D'.repeat(11), title: 'Q49', ts: 1700000000000 }]), 'B list full, neither parked');
  assert.match(b.said, /2 left out - Watch later is full at 50\./, 'a full list names the cap and how many it left out: ' + JSON.stringify(b.said));
  assert.doesNotMatch(b.said, /already in Watch later/, 'and does not claim the rows are already parked: ' + JSON.stringify(b.said));
  assert.equal(b.later, 50, 'the list stays at its cap: ' + JSON.stringify(b.later));

  // C: both reasons at once - one row already parked, the other kept out by the cap. Neither count may be dropped.
  const c = await run(filler.concat([{ id: A.id, title: A.title }]), 'C both reasons');
  assert.match(c.said, /1 already in Watch later, 1 left out - Watch later is full at 50\./, 'both reasons are named with their counts: ' + JSON.stringify(c.said));
  assert.equal(c.later, 50, 'the list stays at its cap: ' + JSON.stringify(c.later));
});
