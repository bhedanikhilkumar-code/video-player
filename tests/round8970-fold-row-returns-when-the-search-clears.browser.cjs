// The favourites fold row is left out of a render made while the search box has text, because a search
// shows every matching row rather than thirty. Clearing the box used to leave the list exactly as the
// search drew it, so after sorting during a search the list came back as 200 rows with no Show less -
// the control was gone from the page, not hidden behind the scroll. Emptying the box renders the lists
// once more now, and both fold states come back as the person left them: open stays open, closed stays
// closed with its Show all count. Round 8970.
const assert = require('node:assert/strict');
const mk = (k) => Array.from({ length: k }, (_, i) => ({
  id: ('f' + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11),
  title: 'video ' + i, dur: 600, ts: Date.now() - i * 60000
}));

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [], favs: mk(200), later: [] });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const state = () => p.evaluate(() => {
    const vis = (el) => el && el.getBoundingClientRect().height > 0;
    const fold = [...document.querySelectorAll('#favList button')].find((b) => /Show all|Show less/.test(b.textContent || ''));
    return {
      rows: [...document.querySelectorAll('#favList li')].filter((li) => vis(li) && !li.querySelector('.lib-empty')).length,
      fold: fold ? fold.textContent.replace(/\s+/g, ' ').trim() : null,
      foldShown: (() => { const li = document.querySelector('#favList li.fav-fold-row'); return !!li && li.getBoundingClientRect().height > 0; })(),
      msg: (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim()
    };
  });
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(500);
  };
  const sort = async () => {
    await p.evaluate(() => document.getElementById('favSortAzBtn').click());
    await p.waitForTimeout(700);
  };
  const foldClick = async () => {
    await p.evaluate(() => { const b = [...document.querySelectorAll('#favList button')].find((x) => /Show all|Show less/.test(x.textContent || '')); if (b) b.click(); });
    await p.waitForTimeout(700);
  };

  // Folded at 200 rows to begin with.
  let s = await state();
  assert.equal(s.rows, 31, 'the list starts folded (' + s.rows + ' rows)');
  assert.match(s.fold, /Show all \(170 more\)/, 'and says how many are behind it (' + s.fold + ')');

  // Opened, then sorted, then searched, then sorted again inside the search.
  await foldClick();
  s = await state();
  assert.match(s.fold, /Show less/, 'the fold opens (' + s.fold + ')');
  await sort();
  s = await state();
  assert.match(s.fold, /Show less/, 'sorting keeps the fold open (' + s.fold + ')');
  await type('video 1');
  s = await state();
  assert.ok(!s.foldShown, 'a search takes the fold row off the screen, because it shows every matching row (' + s.msg + ')');
  await sort();
  s = await state();
  assert.match(s.msg, /(?:matching rows|videos)/, 'the search still counts while sorted (' + s.msg + ')');

  // Clearing brings the control back, open as the person left it.
  await type('');
  s = await state();
  assert.ok(s.foldShown, 'the fold row is back on the screen after clearing the box');
  assert.match(s.fold, /Show less/, 'and still open, as the person left it (' + s.fold + ')');
  assert.equal(s.rows, 201, 'with every row on screen (' + s.rows + ')');

  // The other way round: a closed fold stays closed, with its count, after the same trip.
  await foldClick();
  s = await state();
  assert.match(s.fold, /Show all \(170 more\)/, 'the fold closes again (' + s.fold + ')');
  await type('video 1');
  await sort();
  await type('');
  s = await state();
  assert.ok(s.foldShown, 'the fold row is back after a search and a sort on a closed fold too');
  assert.match(s.fold, /Show all \(170 more\)/, 'and the fold is still closed with its count (' + s.fold + ')');
  assert.equal(s.rows, 31, 'with thirty rows and the fold row on screen (' + s.rows + ')');

  assert.deepEqual(errors, []);
  console.log('PASS clearing the search box puts the favourites fold row back, open or closed as the person left it');
}).catch((e) => { console.error(e); process.exitCode = 1; });
