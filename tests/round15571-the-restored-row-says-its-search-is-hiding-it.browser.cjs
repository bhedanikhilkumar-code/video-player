// Round w27 (lane w27, library bin): a restored row the search is hiding says so, instead of "Restored to the top".
//
// Measured on b8c9d2e10 with three favourites (Alpha one, Bravo two, Charlie three) and "Mango fav" in the bin:
//
//   search "alpha"   "Showing 1 of 3 videos · Favourites 1", one row drawn
//   Restore Mango    note: "Restored to the top"
//                    list: "Alpha one" only - Mango is not on the screen the note is about
//                    headline: "Showing 1 of 4 videos · Favourites 1"
//   clear the search  Mango fav, Alpha one, Bravo two, Charlie three - the note was right about the order
//
// So the sentence describes the stored order while the row it names is hidden by the active search. The guard checks
// both sides: with a query on, the note may not claim a place on a list that is not showing the row; with no query,
// the note still says where it went.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const now = Date.now();
  const lib = { queue: [], favs: [
    { id: vid('f', 1), title: 'Alpha one', dur: 600 },
    { id: vid('f', 2), title: 'Bravo two', dur: 600 },
    { id: vid('f', 3), title: 'Charlie three', dur: 600 }
  ], later: [], hist: [], playlists: [] };
  const bin = [
    { list: 'favs', item: { id: vid('m', 1), title: 'Mango fav', dur: 600 }, at: now - 3600 * 1000 },
    { list: 'favs', item: { id: vid('m', 2), title: 'Kiwi fav', dur: 600 }, at: now - 7200 * 1000 }
  ];
  await p.evaluate(({ lib, bin }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-bin.v1', JSON.stringify(bin));
  }, { lib, bin });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(400);

  const screen = () => p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const rows = Array.from(document.querySelectorAll('#favList li.lib-item')).filter(drawn).map((li) => txt(li).slice(0, 22));
    const note = Array.from(document.querySelectorAll('.toast,[role=status]')).filter(drawn).map(txt).filter((t) => /^Restored/.test(t))[0] || '';
    return { rows, note, search: (document.getElementById('libSearch') || {}).value || '', msg: txt(document.querySelector('#libSearchMsg')) };
  });
  const type = async (w) => {
    await p.evaluate((v) => { const b = document.getElementById('libSearch'); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); }, w);
    await p.waitForTimeout(1500);
  };
  const restore = async (title) => {
    await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b && document.getElementById('binPanel').hidden) b.click(); });
    await p.waitForTimeout(700);
    const pressed = await p.evaluate((t) => {
      const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const row = Array.from(document.querySelectorAll('#binList .bin-row')).filter(drawn)
        .find((r) => (r.textContent || '').indexOf(t) >= 0);
      if (!row) return 'no row';
      const b = Array.from(row.querySelectorAll('button')).find((x) => /restore/i.test(x.getAttribute('aria-label') || x.textContent || ''));
      if (!b) return 'no chip';
      b.click();
      return 'clicked';
    }, title);
    assert.equal(pressed, 'clicked', 'the bin offers Restore for ' + title + ': ' + pressed);
    let out = null;
    for (let i = 0; i < 10; i++) {
      await p.waitForTimeout(250);
      out = await screen();
      if (out.note) break;
    }
    return out;
  };

  // A: a search that hides the video about to be restored.
  await type('alpha');
  const a0 = await screen();
  console.log('A the search: ' + JSON.stringify(a0));
  assert.equal(a0.rows.length, 1, 'the search draws one favourite: ' + JSON.stringify(a0.rows));
  const a = await restore('Mango fav');
  console.log('A the restore: ' + JSON.stringify(a));
  assert.equal(a.rows.indexOf('Mango fav') >= 0 || a.rows.some((t) => /Mango/.test(t)), false,
    'the restored row is not drawn while the search hides it: ' + JSON.stringify(a.rows));
  assert.equal(/^Restored to the top/.test(a.note), false,
    'the note may not send the person to the top of a list that is not showing the row: ' + JSON.stringify(a.note));
  assert.match(a.note, /hiding/i, 'it says the search is hiding the row: ' + JSON.stringify(a.note));

  // B: with the search cleared the row is there, at the top, where the old note said it was.
  await type('');
  const b = await screen();
  console.log('B search cleared: ' + JSON.stringify(b));
  assert.equal(b.rows.length, 4, 'all four favourites are drawn: ' + JSON.stringify(b.rows));
  assert.match(b.rows[0], /Mango/, 'and the restored one is first: ' + JSON.stringify(b.rows[0]));

  // C: with no search, the note still says where the row went.
  const c = await restore('Kiwi fav');
  console.log('C the restore with no search: ' + JSON.stringify(c));
  assert.match(c.note, /^Restored to the top/, 'with nothing hiding it the note keeps saying the top: ' + JSON.stringify(c.note));
  assert.match(c.rows[0], /Kiwi/, 'and the row is on top: ' + JSON.stringify(c.rows[0]));
});
