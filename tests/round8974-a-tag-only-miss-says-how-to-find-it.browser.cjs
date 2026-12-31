// A plain word never matches a tag - tags are reached with tag:name - so someone who tagged a video
// "alpha", typed alpha and read "Nothing matches. Try another word." could only conclude the tag had not
// saved. The tips line under the box lists tag:name, but a list of operators is not an answer to the miss
// in front of the person. When no row matches the word and a tag would, the miss says how many rows carry
// it and names the form that finds them; when no tag matches it says nothing, because a hint that leads to
// a second empty screen teaches the person the hint is decoration. Round 8974.
const assert = require('node:assert/strict');

const favs = ['bravo', 'charlie', 'delta'].map((t, i) => ({
  id: ('f' + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: 30, ts: Date.now() - i * 60000
}));
const allTagged = { [favs[0].id]: ['alpha'], [favs[1].id]: ['alpha', 'work'], [favs[2].id]: ['alpha'] };
const oneTagged = { [favs[0].id]: ['alpha'] };

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(({ lib, tags }) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-tags.v1', JSON.stringify(tags));
  }, { lib: { queue: [], hist: [], favs: favs, later: [] }, tags: allTagged });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const msg = () => p.evaluate(() => (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim());
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#favList li.lib-item')].filter((li) => li.getBoundingClientRect().height > 0).length);
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(600);
  };

  // Three rows carry the tag: the miss names the count and the form.
  await type('alpha');
  assert.equal(await rows(), 0, 'a plain word matches no row, because it never matches a tag');
  assert.equal(await msg(), 'Nothing here matches "alpha". 3 rows are tagged alpha - try tag:alpha.',
    'and the miss says how many rows carry the tag and how to find them (' + await msg() + ')');

  // One row carries it: the same sentence, in the singular.
  await p.evaluate((tags) => localStorage.setItem('vp-tags.v1', JSON.stringify(tags)), oneTagged);
  /* scopedCount17290 (w2): the row filter reads the tag map once at boot, so a store written under the running app never reached it -
     the hint sentence read the new store and the count did not, and the guard's own fixture was the disagreement. Reload,
     the way a person's own edit reaches the app. */
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await type('alpha');
  assert.equal(await msg(), 'Nothing here matches "alpha". 1 row is tagged alpha - try tag:alpha.',
    'one tagged row gets the singular sentence (' + await msg() + ')');

  // No tag carries the word: nothing is said about tags at all.
  await type('zulu');
  assert.equal(await msg(), 'Nothing matches. Try another word.',
    'with no tagged row the miss says only that (' + await msg() + ')');
  assert.doesNotMatch(await msg(), /tag:/, 'and never sends the person to a second empty screen');

  // A phrase is not the plain-word case, so the hint stays out of it.
  await type('two words');
  assert.doesNotMatch(await msg(), /tag:/, 'a two-word query gets no tag hint (' + await msg() + ')');

  // The form the sentence names really does find the row.
  await type('tag:alpha');
  assert.equal(await rows(), 1, 'tag:alpha shows the tagged row (' + await rows() + ')');
  assert.match(await msg(), /^Showing 1 of 3\b/, 'and the count says so (' + await msg() + ')');

  // Round 8975: under a scope that does not hold the tagged row, the hint stays out - tag:alpha under
  // that scope answers "Nothing in this list", the second empty screen the sentence exists to avoid.
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="hist"]'); if (b) b.click(); });
  await type('alpha');
  const scopedMsg = await msg();
  assert.doesNotMatch(scopedMsg, /tag:/, 'a scope without the tagged row gets no tag hint (' + scopedMsg + ')');
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="all"]'); if (b) b.click(); });
  await type('alpha');
  assert.match(await msg(), /try tag:alpha/, 'and the hint comes back under All (' + await msg() + ')');

  // A chip that hides rows is not the cause of a tag-only miss: turning it off would still show nothing,
  // so the miss keeps the tag sentence rather than blaming the chip for it.
  await p.evaluate(() => { const b = document.getElementById('favShortsBtn'); if (b) b.click(); });
  await type('alpha');
  const chipMsg = await msg();
  assert.match(chipMsg, /try tag:alpha/, 'a chip that hides nothing the word matches does not take the blame (' + chipMsg + ')');
  assert.doesNotMatch(chipMsg, /filters are on/, 'and the filter sentence stays out of it');

  assert.deepEqual(errors, []);
  console.log('PASS a miss that a tag would have found says so, with the count, and says nothing otherwise');
}).catch((e) => { console.error(e); process.exitCode = 1; });
