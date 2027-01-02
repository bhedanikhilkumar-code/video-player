// Round w27 (lane w27, library select panel): Select all takes the rows the search is showing.
//
// Measured on a36766a70 with four favourites, the select panel open and "alpha" in the search box - one row drawn:
//
//   Select all   panel "4 selected", four boxes ticked, one row on screen
//   Remove       all four favourites went; the person had seen one
//
// The chip took every row in the list whatever the search was showing, while the panel's own code says it takes "what
// the current filter shows". The guard holds the chip to the rows on screen while a search is on, and to the whole list
// when it is not, and checks that Remove takes exactly what the count named.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const favs = [
    { id: vid('f', 1), title: 'Alpha one', dur: 600 },
    { id: vid('f', 2), title: 'Bravo two', dur: 600 },
    { id: vid('f', 3), title: 'Charlie three', dur: 600 },
    { id: vid('f', 4), title: 'Delta four', dur: 600 }
  ];
  const seed = async () => {
    await p.evaluate(({ favs }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs, later: [], hist: [], playlists: [] }));
    }, { favs });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const b = document.getElementById('selBtn'); if (b && document.getElementById('selPanel').hidden) b.click(); });
    await p.waitForTimeout(600);
  };
  const type = async (w) => {
    await p.evaluate((v) => { const b = document.getElementById('libSearch'); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); }, w);
    await p.waitForTimeout(1600);
  };
  const screen = () => p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const rows = Array.from(document.querySelectorAll('#favList li.lib-item')).filter(drawn)
      .map((li) => ({ t: txt(li).slice(0, 18), on: !!li.querySelector('input.sel-cb:checked') }));
    const boxes = Array.from(document.querySelectorAll('#favList input.sel-cb'));
    const info = txt(document.getElementById('selInfo'));
    const m = /^(\d+) selected$/.exec(info);
    return {
      rows, ticked: boxes.filter((c) => c.checked).length, said: m ? Number(m[1]) : null, info,
      chip: txt(document.getElementById('selAll')),
      left: (() => { try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return (l.favs || []).length; } catch (e) { return -1; } })()
    };
  });
  const pressAll = async () => { await p.evaluate(() => { const b = document.getElementById('selAll'); if (b) b.click(); }); await p.waitForTimeout(700); return screen(); };

  // A: a search shows one row. Select all takes that one, says so, and Remove takes one.
  await seed();
  await type('alpha');
  const a0 = await screen();
  console.log('A the search: ' + JSON.stringify(a0));
  assert.equal(a0.rows.length, 1, 'the search draws one row: ' + JSON.stringify(a0.rows));
  assert.match(a0.chip, /\(1 shown\)/i, 'the chip says what it will take while a search is on: ' + JSON.stringify(a0.chip));
  const a = await pressAll();
  console.log('A Select all: ' + JSON.stringify(a));
  assert.equal(a.said, 1, 'one row is selected, the one on screen: ' + JSON.stringify(a.info));
  assert.equal(a.ticked, 1, 'and one box is ticked: ' + JSON.stringify(a.ticked));
  assert.equal(a.rows.filter((r) => r.on).length, 1, 'the drawn row is the ticked one: ' + JSON.stringify(a.rows));
  await p.evaluate(() => { const b = document.getElementById('selRemove'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const a2 = await screen();
  console.log('A after Remove: ' + JSON.stringify({ left: a2.left, rows: a2.rows.length }));
  assert.equal(a2.left, 3, 'Remove took the one the count named, not the four in the list: ' + JSON.stringify(a2.left));

  // B: no search - the chip keeps its plain label and takes the whole list.
  await seed();
  const b0 = await screen();
  console.log('B no search: ' + JSON.stringify(b0));
  assert.equal(b0.chip, 'Select all', 'with nothing filtering, the chip says Select all: ' + JSON.stringify(b0.chip));
  const b = await pressAll();
  console.log('B Select all: ' + JSON.stringify(b));
  assert.equal(b.said, 4, 'four are selected: ' + JSON.stringify(b.info));
  assert.equal(b.ticked, 4, 'and four boxes are ticked: ' + JSON.stringify(b.ticked));
  await p.evaluate(() => { const b2 = document.getElementById('selRemove'); if (b2) b2.click(); });
  await p.waitForTimeout(1500);
  const b2 = await screen();
  console.log('B after Remove: ' + JSON.stringify({ left: b2.left }));
  assert.equal(b2.left, 0, 'and Remove takes all four: ' + JSON.stringify(b2.left));
  console.log('PASS select-all-takes-the-rows-the-search-shows: with a search on the chip names and takes the one shown row, and with none it takes all four');
});
