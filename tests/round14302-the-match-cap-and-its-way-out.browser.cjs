// Round w27 (lane w27, library search): the 150-match cap says how many it drew, and "Show more matches" draws more.
//
// Measured on this tree first (2026-12-25, lane w27, base b0fa590) with 400 favourites whose titles all carry "video":
//
//   search "video"   -> 150 rows drawn, the note reads "Showing the first 150 of 400 matches - type more of the title to
//                       narrow it." and the chip reads "Show more matches"
//   chip once        -> 300 rows drawn, the note reads "the first 300 of 400 matches", the chip is still there
//   chip again       -> 400 rows drawn, the note is gone and so is the chip
//   chip again       -> nothing to click; the list stays at 400
//
// Round 10910 caps the drawn rows at 150 so one keystroke cannot freeze the page, and round 11324 rebuilds the note from
// the rows this word drew. The two must agree at every step, and the chip must be the way out it claims to be.
//
// Nothing here changes the page. The assertion is on the note and the drawn rows, not on the summary line, so this guard
// holds on a tree with or without the headline repair from the same lane.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();
  const favs = [];
  for (let i = 0; i < 400; i++) favs.push({ id: ('f' + i.toString(36) + 'abcdefghij').slice(0, 11), title: 'Fav video ' + i, dur: 300, ts: now - i * 60000 });
  await p.evaluate((favs) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs, later: [], hist: [] }));
  }, favs);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(400);

  const screen = () => p.evaluate(() => {
    const vis = (li) => li.getClientRects().length > 0 && li.offsetParent !== null;
    const items = Array.from(document.querySelectorAll('#favList .lib-item'));
    const notes = Array.from(document.querySelectorAll('#favList li')).filter(vis).filter((li) => !li.classList.contains('lib-item'))
      .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim());
    const chip = Array.from(document.querySelectorAll('#favList button, #favList .chip')).filter(vis)
      .find((b) => /Show more matches/.test(b.textContent || ''));
    return { drawn: items.length, visible: items.filter(vis).length, note: notes.join(' | '), chip: chip ? (chip.textContent || '').trim() : null };
  });
  const more = async () => {
    const r = await p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('#favList button, #favList .chip'))
        .find((x) => /Show more matches/.test(x.textContent || '') && x.getClientRects().length > 0);
      if (!b) return 'no chip';
      b.click();
      return 'clicked';
    });
    await p.waitForTimeout(1500);
    return { clicked: r, s: await screen() };
  };

  await p.evaluate(() => { const b = document.querySelector('#libSearch'); b.value = 'video'; b.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(1500);
  const first = await screen();
  assert.equal(first.visible, 150, 'the list draws its first 150 matches: ' + JSON.stringify(first));
  assert.match(first.note, /first 150 of 400 matches/, 'and says how many of the 400 it drew: ' + JSON.stringify(first.note));
  assert.equal(first.chip, 'Show more matches', 'and offers the way to the rest: ' + JSON.stringify(first.chip));
  console.log('search "video": ' + first.visible + ' rows · ' + first.note);

  const second = await more();
  assert.equal(second.s.visible, 300, 'the chip draws the next 150: ' + JSON.stringify(second.s));
  assert.match(second.s.note, /first 300 of 400 matches/, 'and the note follows it: ' + JSON.stringify(second.s.note));
  console.log('chip once: ' + second.s.visible + ' rows · ' + second.s.note);

  const third = await more();
  assert.equal(third.s.visible, 400, 'the chip again draws the rest: ' + JSON.stringify(third.s));
  assert.equal(third.s.note, '', 'and the note goes when nothing is left out: ' + JSON.stringify(third.s.note));
  assert.equal(third.s.chip, null, 'and the chip goes with it: ' + JSON.stringify(third.s.chip));
  console.log('chip twice: ' + third.s.visible + ' rows · no note, no chip');

  const fourth = await more();
  assert.equal(fourth.clicked, 'no chip', 'there is nothing left to click: ' + JSON.stringify(fourth.clicked));
  assert.equal(fourth.s.visible, 400, 'and the list stays whole: ' + JSON.stringify(fourth.s.visible));
});
