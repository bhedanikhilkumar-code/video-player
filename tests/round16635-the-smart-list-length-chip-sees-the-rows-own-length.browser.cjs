// Round 16580 (lane w27, library smart list): the length chip sees the row's own length.
//
// Measured on 08bcc40f9 with three Watch later rows (2, 10 and 40 minutes), no history entries:
//
//   Any length      "3 videos match", all three drawn
//   Up to 5 min     "3 videos match", all three drawn
//   Up to 15 min    "3 videos match", all three drawn
//   Up to 30 min    "3 videos match", all three drawn
//
// The Watch later card draws each of those rows with its length ("Length 40:00"), so the app knows it. The smart list
// read the learned cache and the history row only, so the chip changed its own words and nothing else.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const later = [
    { id: vid('l', 1), title: 'Later two', dur: 120, ts: Date.now() - 2e6 },
    { id: vid('l', 2), title: 'Later ten', dur: 600, ts: Date.now() - 1e6 },
    { id: vid('l', 3), title: 'Later forty', dur: 2400, ts: Date.now() },
  ];
  const lib = { queue: [], favs: [], later, hist: [], playlists: [] };
  await p.evaluate(({ lib }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { lib });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(500);

  const st = () => p.evaluate(() => {
    const drawn = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const sl = document.getElementById('slList478');
    const rows = sl ? Array.from(sl.querySelectorAll('li')).filter(drawn).map((li) => txt(li).slice(0, 30)) : [];
    const len = document.getElementById('slLen478');
    return { count: txt(document.getElementById('slCount478')), rows, len: txt(len).slice(0, 20) };
  });

  // A: any length lists all three.
  const A = await st();
  console.log('A any length: ' + JSON.stringify(A));
  assert.match(A.len, /Any length/, 'the chip starts at any length: ' + JSON.stringify(A.len));
  assert.equal(A.rows.length, 3, 'all three rows are listed at any length: ' + JSON.stringify(A.rows));

  // B: up to 5 min keeps the two-minute row only.
  const clicked = await p.evaluate(() => { const b = document.getElementById('slLen478'); if (!b) return false; b.click(); return true; });
  assert.equal(clicked, true, 'the smart list has its length chip');
  await p.waitForTimeout(1400);
  const B = await st();
  console.log('B up to 5 min: ' + JSON.stringify(B));
  assert.match(B.len, /Up to 5 min/, 'the chip says up to 5 min: ' + JSON.stringify(B.len));
  assert.equal(B.rows.filter((r) => /Later two/.test(r)).length, 1, 'the two-minute row stays: ' + JSON.stringify(B.rows));
  assert.equal(B.rows.filter((r) => /Later ten|Later forty/.test(r)).length, 0, 'the ten and forty minute rows are gone: ' + JSON.stringify(B.rows));
  assert.match(B.count, /^1 video matches/, 'and the line counts one: ' + JSON.stringify(B.count));
});
