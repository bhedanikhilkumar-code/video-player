// The "Only rated" chip in Watch later and Recently watched hides rows through a wrapper on the view,
// and neither list's empty line counted that filter. Twenty saved videos with no star ratings read
// "Nothing saved for later yet. Load a video and tap Watch later." and "Videos you play will show up
// here." - both false, with the chip beside them reading "Only rated: on" and nothing on screen naming
// the filter that emptied the list. Both sentences count the chip now and name it on its own; a second
// filter still says the filters are the reason, because an intersection is not one chip's fault.
// Round 8971.
const assert = require('node:assert/strict');

const later = Array.from({ length: 20 }, (_, i) => ({
  id: ('l' + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: 'saved ' + i, dur: 600, ts: Date.now() - i * 60000
}));
const hist = Array.from({ length: 20 }, (_, i) => ({
  id: ('h' + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: 'played ' + i, dur: 600, ts: Date.now() - i * 60000
}));
const ratedId = later[3].id;

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(({ later, hist, ratedId }) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: hist, favs: [], later: later }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ [ratedId]: 4 }));
  }, { later, hist, ratedId });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const list = (sel) => p.evaluate((s) => {
    const ul = document.querySelector(s);
    const shown = [...ul.querySelectorAll('li.lib-item')].filter((li) => li.getBoundingClientRect().height > 0);
    const empties = [...ul.querySelectorAll('.lib-empty')].filter((e) => e.getBoundingClientRect().height > 0)
      .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim());
    return { rows: shown.length, empties: empties, text: (ul.textContent || '').replace(/\s+/g, ' ') };
  }, sel);
  const click = async (sel) => {
    await p.evaluate((s) => { const b = document.querySelector(s); if (b) b.click(); }, sel);
    await p.waitForTimeout(700);
  };
  const chip = (sel) => p.evaluate((s) => (document.querySelector(s) || {}).textContent, sel);

  // Both lists start full, with one rated row in Watch later.
  let l = await list('#laterList');
  let h = await list('#histList');
  assert.equal(l.rows, 20, 'Watch later shows its twenty rows (' + l.rows + ')');
  assert.equal(h.rows, 20, 'Recently watched shows its twenty rows (' + h.rows + ')');
  assert.deepEqual(l.empties, [], 'and no empty line');

  // Rated on: the one rated row stays, and nothing is explained away.
  await click('#laterRatedBtn333');
  assert.match(await chip('#laterRatedBtn333'), /Only rated: on/, 'the Watch later chip is on');
  l = await list('#laterList');
  assert.equal(l.rows, 1, 'only the rated row is left (' + l.rows + ')');
  assert.deepEqual(l.empties, [], 'and the list does not call itself empty');

  // Unrated: the chip now hides all twenty, and the line has to say the rating filter is why.
  await click('#laterRatedBtn333');
  await p.evaluate(() => localStorage.setItem('vp-rate.v1', '{}'));
  await click('#laterRatedBtn333');
  l = await list('#laterList');
  assert.equal(l.rows, 0, 'the chip hides every row once no row is rated (' + l.rows + ')');
  assert.match(l.empties.join(' | '), /Nothing saved here has a star rating yet\. Turn the filter off to see the full list\./,
    'and the line names the rating filter (' + l.empties.join(' | ') + ')');
  assert.doesNotMatch(l.text, /Nothing saved for later yet/,
    'the line no longer says nothing is saved, over a list of twenty');

  // Off again: the rows come back and the line goes away.
  await click('#laterRatedBtn333');
  l = await list('#laterList');
  assert.equal(l.rows, 20, 'turning the chip off brings the twenty rows back (' + l.rows + ')');
  assert.deepEqual(l.empties, [], 'and the empty line is gone');

  // Recently watched, the same way.
  await click('#histRatedBtn333');
  assert.match(await chip('#histRatedBtn333'), /Only rated: on/, 'the history chip is on');
  h = await list('#histList');
  assert.equal(h.rows, 0, 'no played video is rated, so the chip hides them all (' + h.rows + ')');
  assert.match(h.empties.join(' | '), /No video here has a star rating yet\. Turn the filter off to see the full list\./,
    'and the line names the rating filter (' + h.empties.join(' | ') + ')');
  assert.doesNotMatch(h.text, /Videos you play will show up here/,
    'the line no longer says history is empty, over twenty played videos');

  // A second filter on top: the line blames the filters together, not the rating chip alone.
  await click('#histShortsBtn');
  h = await list('#histList');
  assert.equal(h.rows, 0, 'still nothing shown with two filters on (' + h.rows + ')');
  assert.match(h.empties.join(' | '), /No saved videos match these filters: Only rated\. Turn one off to see the full list\./,
    'two filters get the shared sentence (' + h.empties.join(' | ') + ')');
  assert.doesNotMatch(h.empties.join(' | '), /star rating/,
    'and the rating chip is not singled out for an empty intersection');

  // Back to one filter, then off: the rating sentence returns, then the rows.
  await click('#histShortsBtn');
  h = await list('#histList');
  assert.match(h.empties.join(' | '), /No video here has a star rating yet/, 'one filter again names itself');
  await click('#histRatedBtn333');
  h = await list('#histList');
  assert.equal(h.rows, 20, 'and turning it off brings the twenty played videos back (' + h.rows + ')');
  assert.deepEqual(h.empties, [], 'with no empty line');

  assert.deepEqual(errors, []);
  console.log('PASS the rated chip that empties a list says so in Watch later and Recently watched');
}).catch((e) => { console.error(e); process.exitCode = 1; });
