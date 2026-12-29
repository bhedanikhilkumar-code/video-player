// The playlists panel is the one surface where a match can be the row's own name or something inside it,
// and it tells them apart on purpose: a name match marks the title and carries no hit line, because there
// is nothing to explain; an item match carries "Found in: <video>" under the name and does not mark the
// title, because the video is the reason the row is there. A later round "simplifying" those into one rule
// - both marked, or both with a hit line - would quietly lose the distinction. This pins it in both
// directions, with the count and the order. Round 8979.
const assert = require('node:assert/strict');

const it = (k, t) => ({ id: ('v' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t });
const pls = [
  { name: 'Morning', items: [it(1, 'alpha one'), it(2, 'bravo')] },
  { name: 'Evening', items: [it(3, 'charlie')] },
  { name: 'Alpha mix', items: [it(4, 'delta')] }
];

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(({ pls }) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(pls));
  }, { pls: pls });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const state = () => p.evaluate(() => {
    const ul = document.getElementById('plList');
    const rows = [...ul.querySelectorAll('li')].filter((li) => li.getBoundingClientRect().height > 0).map((li) => ({
      name: ((li.querySelector('.pl-top') || li).textContent || '').replace(/\s+/g, ' ').trim(),
      titleMarks: li.querySelectorAll('.pl-top .lshl5558, .pl-name .lshl5558').length,
      hit: ((li.querySelector('.lib-plhit5562') || {}).textContent || '').replace(/\s+/g, ' ').trim()
    }));
    return {
      rows: rows,
      head: (document.getElementById('lhPlaylists') || {}).textContent,
      msg: (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim(),
      label: (document.getElementById('plSortBtn') || {}).textContent
    };
  });
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(600);
  };

  await type('alpha');
  let s = await state();
  assert.equal(s.rows.length, 2, 'the search shows the two matching playlists (' + s.rows.length + ')');
  const morning = s.rows.find((r) => /^Morning/.test(r.name));
  const alphaMix = s.rows.find((r) => /^Alpha mix/.test(r.name));
  assert.ok(morning && alphaMix, 'both matching playlists are on screen');

  // The item match: names the video, does not mark the playlist's own title.
  assert.equal(morning.hit, 'Found in: alpha one', 'the item match names the video that matched (' + morning.hit + ')');
  assert.equal(morning.titleMarks, 0, 'and leaves the playlist title unmarked, because the title is not the match (' + morning.titleMarks + ')');

  // The name match: marks the title, carries no hit line.
  assert.equal(alphaMix.titleMarks, 1, 'the name match marks the playlist title (' + alphaMix.titleMarks + ')');
  assert.equal(alphaMix.hit, '', 'and carries no hit line, because there is nothing to explain (' + alphaMix.hit + ')');

  // The count follows the search.
  assert.equal(s.head, 'Saved playlists (2)', 'the heading counts what the search shows (' + s.head + ')');
  assert.equal(s.msg, 'Showing 2 of 3 matching rows. · Playlists 2', 'and so does the summary line (' + s.msg + ')');

  // A to Z: the item-matched row moves by its playlist's name, and the distinction holds after the sort.
  await p.evaluate(() => { const b = document.getElementById('plSortBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.label, 'Sort: A to Z', 'the chip names the order it applied (' + s.label + ')');
  assert.match(s.rows[0].name, /^Alpha mix/, 'A to Z puts the name match first (' + s.rows[0].name + ')');
  assert.match(s.rows[1].name, /^Morning/, 'and the item match second, by its playlist name (' + s.rows[1].name + ')');
  assert.equal(s.rows[0].titleMarks, 1, 'the name match still marks its title after the sort');
  assert.equal(s.rows[0].hit, '', 'and still carries no hit line');
  assert.equal(s.rows[1].hit, 'Found in: alpha one', 'the item match still names its video after the sort (' + s.rows[1].hit + ')');
  assert.equal(s.rows[1].titleMarks, 0, 'and still leaves the title unmarked');

  // No match: the heading drops its count rather than saying (0).
  await type('zzz');
  s = await state();
  assert.equal(s.rows.length, 0, 'no playlist matches');
  assert.equal(s.head, 'Saved playlists', 'and the heading says nothing about a count (' + s.head + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a playlist name match and an item match stay distinct: one marks the title, the other names the video');
}).catch((e) => { console.error(e); process.exitCode = 1; });
