// Round 16570 (lane w27, library smart list): the smart list counts a row marked done as watched.
//
// Measured on 9bdb2579d with one Watch later row marked done (no history entry) and one fresh row:
//
//   the Watch later card, "Only unwatched: on"   the marked row is hidden - only "Fresh other" is drawn
//   the smart list,      "Only unwatched: on"   both rows drawn, the line says "2 videos match"
//
// The same words on the same screen, two answers. The guard pins both sides: the Watch later card's behaviour does not
// change, and the smart list hides the marked row and counts one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const later = [
    { id: vid('k', 1), title: 'Marked done clip', dur: 600, ts: Date.now() - 2e6, done: true },
    { id: vid('k', 2), title: 'Fresh other', dur: 600, ts: Date.now() - 1e6 },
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
    const laterRows = [];
    document.querySelectorAll('#laterList li.lib-item').forEach((li) => { if (drawn(li)) laterRows.push(txt(li).slice(0, 30)); });
    const sl = document.getElementById('slList478');
    const slRows = sl ? Array.from(sl.querySelectorAll('li')).filter(drawn).map((li) => txt(li).slice(0, 30)) : [];
    const chip = document.getElementById('slUnw478');
    return {
      laterRows,
      slCount: txt(document.getElementById('slCount478')),
      slRows,
      slChip: txt(chip).slice(0, 24),
      slPress: chip ? chip.getAttribute('aria-pressed') : null,
    };
  });

  // A: the smart list carries the same words, switched on, and must not list the row the app draws as watched.
  const A = await st();
  console.log('A the smart list: ' + JSON.stringify(A));
  assert.equal(A.slPress, 'true', 'the smart list chip is on: ' + JSON.stringify(A.slChip));
  assert.equal(A.slRows.filter((r) => /Marked done/.test(r)).length, 0, 'the row marked done is not in the smart list: ' + JSON.stringify(A.slRows));
  assert.match(A.slCount, /^1 video matches/, 'and the line counts one video: ' + JSON.stringify(A.slCount));

  // B: the Watch later card's own chip still hides that row - the rule the smart list now shares.
  const pressed = await p.evaluate(() => { const b = document.getElementById('laterUnwBtn'); if (!b) return false; b.click(); return true; });
  assert.equal(pressed, true, 'the Watch later card has its Only unwatched chip');
  await p.waitForTimeout(1500);
  const B = await st();
  console.log('B the Watch later card: ' + JSON.stringify(B));
  assert.equal(B.laterRows.filter((r) => /Marked done/.test(r)).length, 0, 'the Watch later card hides the marked row: ' + JSON.stringify(B.laterRows));
  assert.equal(B.laterRows.filter((r) => /Fresh other/.test(r)).length, 1, 'and keeps the fresh one: ' + JSON.stringify(B.laterRows));
  assert.equal(B.slRows.filter((r) => /Marked done/.test(r)).length, 0, 'the smart list still leaves it out: ' + JSON.stringify(B.slRows));
});
