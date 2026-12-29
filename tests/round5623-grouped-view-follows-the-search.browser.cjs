// Watch later, Favourites and Recently watched can fold into channel groups (rounds 281,
// 324, 327) and Recently watched into day groups (round 478), but none of those grouped
// views read the library search box. With grouping on, typing a word that matched one
// saved video left the whole plain list visible under the group box and the box still
// listed every saved row, while the summary above counted one. The grouped views now
// match the same predicate as the plain lists, a heading only stays with a match under
// it, a matching grouped row carries the same mark, and a list folded into groups keeps
// its plain rows hidden even after the scope picker hands them back. Round 5623.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      later: [mk('aaaaaaaaaa1', 'Zebra lesson', 10), mk('bbbbbbbbb01', 'Alpha lesson', 20)],
      favs: [mk('cccccccccc1', 'Zebra favourite', 30), mk('dddddddddd1', 'Beta favourite', 40)],
      hist: [mk('eeeeeeeeee1', 'Zebra watched', 50), mk('ffffffffff1', 'Gamma watched', 60)]
    }));
    localStorage.setItem('vp-latergroup.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, favGroup324: true, histGroup327: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(400);

  const rows = (sel) => p.evaluate((s) => {
    const box = document.querySelector(s);
    if (!box) return null;
    return [...box.querySelectorAll('li')].map(li => ((li.querySelector('.lib-open span span') || {}).textContent || '').trim());
  }, sel);
  const hidden = (sel) => p.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    return el.hidden || getComputedStyle(el).display === 'none';
  }, sel);
  const heads = (sel) => p.evaluate((s) => [...document.querySelectorAll(s + ' .later-group-h281')].map(h => h.textContent), sel);
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(450); };

  assert.equal(await hidden('#laterList'), true, 'with grouping on the plain Watch later list stays hidden');
  assert.equal(await hidden('#favList'), true, 'with grouping on the plain Favourites list stays hidden');
  assert.equal(await hidden('#histList'), true, 'with grouping on the plain Recently watched list stays hidden');
  assert.deepEqual(await rows('#laterGroup281'), ['Zebra lesson', 'Alpha lesson'], 'every saved row shows before a search');

  await type('zebra');
  assert.deepEqual(await rows('#laterGroup281'), ['Zebra lesson'], 'the Watch later group box follows the search');
  assert.deepEqual(await rows('#favGroup324'), ['Zebra favourite'], 'the Favourites group box follows the search');
  assert.deepEqual(await rows('#histGroup327'), ['Zebra watched'], 'the Recently watched group box follows the search');
  assert.equal(await hidden('#laterList'), true, 'the plain Watch later list does not come back under the group box while searching');
  assert.equal(await hidden('#favList'), true, 'nor does the plain Favourites list');
  const msg = await p.evaluate(() => document.getElementById('libSearchMsg').textContent);
  assert.ok(/Showing 3 of 6 matching rows/.test(msg), 'the summary counts the same three matches (' + msg + ')');
  assert.deepEqual(await heads('#laterGroup281'), ['Other channel · 1 video'], 'a heading only stays with a match under it');
  const mark = await p.evaluate(() => { const m = document.querySelector('#laterGroup281 li .lshl5558'); return m ? m.textContent : ''; });
  assert.equal(mark, 'Zebra', 'the grouped row marks the matched word like a plain row');

  await type('zzzz');
  assert.equal(await hidden('#laterGroup281'), true, 'a word nothing here matches keeps the Watch later group box away');
  assert.equal(await hidden('#favGroup324'), true, 'and the Favourites one');
  assert.equal(await hidden('#histGroup327'), true, 'and the Recently watched one');
  const msg2 = await p.evaluate(() => document.getElementById('libSearchMsg').textContent);
  assert.ok(/Nothing matches/.test(msg2), 'the summary says nothing matched (' + msg2 + ')');

  await type('');
  assert.deepEqual(await rows('#laterGroup281'), ['Zebra lesson', 'Alpha lesson'], 'clearing the box brings every grouped row back');
  assert.equal(await hidden('#laterGroup281'), false, 'the group box is back');
  assert.equal(await hidden('#laterList'), true, 'and the plain list is still out of the way');

  await p.locator('#libScope button[data-scope="later"]').click();
  await p.waitForTimeout(400);
  assert.equal(await hidden('#favGroup324'), true, 'a Favourites list out of scope takes its group box with it');
  assert.equal(await hidden('#laterGroup281'), false, 'the Watch later group box stays in its own scope');
  assert.equal(await hidden('#laterList'), true, 'and the plain Watch later list stays out of the way');
  await p.locator('#libScope button[data-scope="all"]').click();
  await p.waitForTimeout(400);
  assert.equal(await hidden('#laterGroup281'), false, 'back to All brings the group box back');

  await p.locator('#histGroupBtn327').click();
  await p.waitForTimeout(300);
  await p.locator('#histDayBtn478').click();
  await p.waitForTimeout(300);
  await type('zebra');
  assert.deepEqual(await rows('#histDay478'), ['Zebra watched'], 'the day-grouped Recently watched follows the search too');
  assert.equal((await heads('#histDay478')).length, 1, 'only the day with a match keeps its heading');
  assert.equal(await hidden('#histList'), true, 'the plain Recently watched list stays hidden under the day groups');
  await type('');
  assert.deepEqual(await rows('#histDay478'), ['Zebra watched', 'Gamma watched'], 'clearing the box brings both days back');

  assert.deepEqual(errors, []);
  console.log('PASS grouped views follow the library search');
});
