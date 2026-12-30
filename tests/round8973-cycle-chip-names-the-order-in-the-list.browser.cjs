// The favourites view-sort cycle chip (#favSortBtn) named "Sort: Newest" whenever one of the physical
// sort chips had run, because a physical sort puts the view mode back to its default and the default was
// labelled Newest. The list was in A to Z order while the chip claimed newest-first, and the person had no
// way to tell which chip the list was obeying. While the view is on that default the list is in the
// physical sort's order, so the cycle chip names it in the sort's own words; cycling the view away from
// the default makes the physical chips stand down, because the view order is what the list is in then.
// Round 8973.
const assert = require('node:assert/strict');

const titles = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
const durs = [900, 120, 600, 1500, 300, 60];
const favs = titles.map((t, i) => ({
  id: ('f' + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: durs[i], ts: Date.now() - i * 60000
}));

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [], favs: favs, later: [] });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const state = () => p.evaluate(() => {
    const label = (id) => { const b = document.getElementById(id); return b ? b.textContent.replace(/\s+/g, ' ').trim() : null; };
    const rows = [...document.querySelectorAll('#favList li.lib-item')]
      .filter((li) => li.getBoundingClientRect().height > 0)
      .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().split('Remove')[0].trim());
    return { view: label('favSortBtn'), az: label('favSortAzBtn'), len: label('favSortLenBtn'), rows: rows };
  });
  const click = async (sel) => {
    await p.evaluate((s) => { const b = document.querySelector(s); if (b) b.click(); }, sel);
    await p.waitForTimeout(800);
  };

  // Nothing sorted: the list is in its saved order, which is what "Newest" describes.
  let s = await state();
  assert.equal(s.view, 'Sort: Newest', 'the cycle chip names the saved order to begin with (' + s.view + ')');
  assert.deepEqual(s.rows, titles, 'and the list is in its saved order');

  // A physical A to Z sort: the cycle chip must name A to Z, not Newest.
  await click('#favSortAzBtn');
  s = await state();
  assert.deepEqual(s.rows, titles, 'the list is A to Z (' + s.rows.join(',') + ')');
  assert.equal(s.az, 'Sort: A to Z', 'the A to Z chip names its order (' + s.az + ')');
  assert.equal(s.view, 'Sort: A to Z', 'and the cycle chip names the order the list is actually in, not Newest (' + s.view + ')');

  // A length sort takes the list; both chips that describe it say length.
  await click('#favSortLenBtn');
  s = await state();
  assert.deepEqual(s.rows, ['foxtrot', 'bravo', 'echo', 'charlie', 'alpha', 'delta'], 'the list is shortest first (' + s.rows.join(',') + ')');
  assert.equal(s.len, 'Sort: shortest first', 'the length chip names its order (' + s.len + ')');
  assert.equal(s.view, 'Sort: shortest first', 'and so does the cycle chip (' + s.view + ')');
  assert.equal(s.az, 'Sort A to Z', 'while the A to Z chip has stood down (' + s.az + ')');

  // Cycling the view takes the list: the physical chips stop claiming an order they no longer describe.
  await click('#favSortBtn');
  s = await state();
  assert.equal(s.view, 'Sort: A to Z', 'the cycle chip names the view order it applied (' + s.view + ')');
  assert.deepEqual(s.rows, titles, 'and the list follows it (' + s.rows.join(',') + ')');
  assert.equal(s.len, 'Sort by length', 'the length chip stands down (' + s.len + ')');
  assert.equal(s.az, 'Sort A to Z', 'and so does the A to Z chip (' + s.az + ')');

  await click('#favSortBtn');
  s = await state();
  assert.equal(s.view, 'Sort: Top rated', 'the next cycle names its own order (' + s.view + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the favourites cycle chip names the order the list is in, and the sort chips stand down');
}).catch((e) => { console.error(e); process.exitCode = 1; });
