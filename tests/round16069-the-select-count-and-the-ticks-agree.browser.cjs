// Round w27 (lane w27, library select panel): the count and the row ticks describe the same set.
//
// Measured on 9c20caacd with four favourites (Alpha one, Bravo two, Charlie three, Delta four), the select panel open
// and "alpha" in the search box:
//
//   Select all        panel "4 selected", four boxes ticked (the three hidden rows carry boxes too)
//   clear the search  four rows drawn, NO tick box on any of them, panel still "4 selected"
//   Remove            all four favourites went
//
// The search repaints the rows after renderLib has returned, so decorate() ran against rows that were then replaced:
// the panel counted four and the rows showed none. The guard holds the two statements together - the number in
// "N selected" is the number of boxes ticked on the rows - and checks that Remove acts on that same set.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const lib = { queue: [], favs: [
    { id: vid('f', 1), title: 'Alpha one', dur: 600 },
    { id: vid('f', 2), title: 'Bravo two', dur: 600 },
    { id: vid('f', 3), title: 'Charlie three', dur: 600 },
    { id: vid('f', 4), title: 'Delta four', dur: 600 }
  ], later: [], hist: [], playlists: [] };
  await p.evaluate(({ lib }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { lib });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(400);

  const screen = () => p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const boxes = Array.from(document.querySelectorAll('#favList input.sel-cb'));
    const rows = Array.from(document.querySelectorAll('#favList li.lib-item')).filter(drawn)
      .map((li) => ({ t: txt(li).slice(0, 20), cb: !!li.querySelector('input.sel-cb'), on: !!li.querySelector('input.sel-cb:checked') }));
    const info = txt(document.getElementById('selInfo'));
    const m = /^(\d+) selected$/.exec(info);
    return { info, said: m ? Number(m[1]) : null, boxes: boxes.length, ticked: boxes.filter((c) => c.checked).length, rows };
  });
  const type = async (w) => {
    await p.evaluate((v) => { const b = document.getElementById('libSearch'); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); }, w);
    await p.waitForTimeout(1600);
  };

  // A: the panel opens on four favourites with no search, nothing ticked.
  await p.evaluate(() => { const b = document.getElementById('selBtn'); if (b) b.click(); });
  await p.waitForTimeout(800);
  const a = await screen();
  console.log('A the panel: ' + JSON.stringify(a));
  assert.equal(a.said, 0, 'the panel starts at 0 selected: ' + JSON.stringify(a.info));
  assert.equal(a.rows.length, 4, 'four rows are drawn: ' + JSON.stringify(a.rows.length));
  assert.equal(a.boxes, 4, 'every row carries a tick box: ' + JSON.stringify({ boxes: a.boxes, rows: a.rows.length }));

  // B: a search narrows the rows. Round 16371 (lane w27) moved what Select all takes while a search is on - the chip
  // names the shown row and takes only that one, so the panel counts one and one box is ticked. This round repins the
  // sentence this guard used to assert (four), which 16371 deliberately changed; what this guard is named for - the
  // count and the ticks describing the same set - is asserted in every state below, search on and off.
  await type('alpha');
  const b0 = await screen();
  console.log('B the search: ' + JSON.stringify(b0));
  assert.equal(b0.rows.length, 1, 'the search draws one row: ' + JSON.stringify(b0.rows));
  const chipB = await p.evaluate(() => (document.getElementById('selAll') || {}).textContent || '');
  assert.match(chipB, /\(1 shown\)/i, 'the chip says what it will take while a search is on: ' + JSON.stringify(chipB));
  await p.evaluate(() => { const b = document.getElementById('selAll'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const b = await screen();
  console.log('B Select all: ' + JSON.stringify(b));
  assert.equal(b.said, 1, 'the panel counts the one row the search shows: ' + JSON.stringify(b.info));
  assert.equal(b.ticked, b.said, 'and exactly that many boxes are ticked: ' + JSON.stringify({ said: b.said, ticked: b.ticked }));

  // C: clearing the search draws the rows again - and the ticks have to come with them.
  await type('');
  const c = await screen();
  console.log('C the search cleared: ' + JSON.stringify(c));
  assert.equal(c.rows.length, 4, 'all four rows are drawn: ' + JSON.stringify(c.rows));
  assert.equal(c.rows.filter((r) => r.cb).length, 4,
    'every drawn row carries its tick box: ' + JSON.stringify(c.rows));
  assert.equal(c.ticked, c.said,
    'the rows show as many ticks as the panel counts: ' + JSON.stringify({ said: c.said, ticked: c.ticked, rows: c.rows }));

  // D: and Remove takes exactly the set the panel named.
  await p.evaluate(() => { const b = document.getElementById('selRemove'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const left = await p.evaluate(() => {
    try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return (l.favs || []).map((x) => x.title); } catch (e) { return 'ERR'; }
  });
  console.log('D after Remove: ' + JSON.stringify(left));
  assert.equal(left.length, 3, 'exactly the row the panel counted went, and the three it did not count stayed: ' + JSON.stringify(left));
});
