// "Turn Hide shorts off to see the full list" is only true while the search box is not itself hiding
// every row. With a word that matches nothing in this list, the chip is not the cause and following
// the line leaves the screen exactly as it was: the word still hides every row. The word now counts
// as one of the filters, so the list does not name a chip. Round 8977: that line now says which of the
// filters it means - "Nothing here matches your search." - instead of the vaguer "No saved videos match
// these filters.", because with a chip on and a word that matches nothing the search is the one that
// emptied the list and turning the chip off would change nothing. The behaviour this round protects is
// unchanged: the chip is never named for a word that hides every row.
// Driven in all three lists that carry these chip sentences, and the honest case is driven too -
// when the word does match a row here, the chip is still named and turning it off really does show
// the row. Round 8436.
const assert = require('node:assert/strict');
const item = (id, title, dur) => ({ id: (id + '0000abcdefghij').slice(0, 11), title, dur, ts: Date.now() });
const SHORT = 45, LONG = 600;
const LIB = {
  queue: [item('q1', 'queue one', LONG)],
  hist: [item('h1', 'history one', SHORT), item('h2', 'history two', SHORT)],
  favs: [item('f1', 'fav one', SHORT), item('f2', 'fav two', SHORT)],
  later: [item('l1', 'later one', SHORT), item('l2', 'later two', SHORT)]
};
const CHIP_FAVS = /Turn Hide shorts off to see the full list/;
const CHIP_LATER = /Turn Hide shorts off to see the full list/;
const CHIP_HIST = /Turn Hide shorts off to see the full list/;
const SILENT = '';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, LIB);
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(800);

  const line = (id) => p.evaluate((listId) => {
    const el = document.querySelector('#' + listId + ' .lib-empty');
    if (!el) return '';
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }, id);
  const rows = (id) => p.evaluate((listId) => [...document.querySelectorAll('#' + listId + ' li')]
    .filter((li) => li.getBoundingClientRect().height > 0 && !li.querySelector('.lib-empty')).length, id);
  const searchLine = () => p.evaluate(() => (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim());
  const click = async (sel) => {
    const ok = await p.evaluate((s) => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, sel);
    assert.ok(ok, 'found ' + sel);
    await p.waitForTimeout(450);
  };
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(400);
  };
  const scope = (s) => click('#libScope button[data-scope="' + s + '"]');

  // Favourites, no search: the chip is the whole story and still says so.
  await click('#favShortsBtn');
  assert.equal(await rows('favList'), 0, 'Hide shorts empties the favourites list');
  assert.match(await line('favList'), CHIP_FAVS, 'with no search the chip is named: ' + await line('favList'));

  // Favourites, word that matches nothing anywhere: the chip is not the cause.
  await type('zzz');
  assert.equal(await rows('favList'), 0, 'the word leaves nothing on screen');
  assert.doesNotMatch(await line('favList'), CHIP_FAVS, 'the chip is not blamed for a word that hides everything: ' + await line('favList'));
  assert.equal(await line('favList'), SILENT, 'and the card draws no line of its own, because the search line above says it: ' + await line('favList'));
  assert.match(await searchLine(), /Nothing matches\. Try another word\./, 'and the search line still names the word: ' + await searchLine());
  await type('');
  assert.match(await line('favList'), CHIP_FAVS, 'clearing the box hands the blame back to the chip: ' + await line('favList'));

  // Watch later, same word.
  await type('');
  await click('#favShortsBtn');
  await scope('later');
  await click('#laterShortsBtn330');
  assert.match(await line('laterList'), CHIP_LATER, 'Watch later names its chip with no search: ' + await line('laterList'));
  await type('zzz');
  assert.doesNotMatch(await line('laterList'), CHIP_LATER, 'Watch later does not blame the chip for the word: ' + await line('laterList'));
  assert.equal(await line('laterList'), SILENT, 'Watch later draws no line either: ' + await line('laterList'));

  // Watch later, a word that matches only in another list: the chip would change nothing either.
  await type('fav one');
  assert.equal(await rows('laterList'), 0, 'the word leaves no Watch later row');
  assert.doesNotMatch(await line('laterList'), CHIP_LATER, 'the chip is not blamed when the word matches only elsewhere: ' + await line('laterList'));
  assert.equal(await line('laterList'), SILENT, 'and the same when the word matches only elsewhere: ' + await line('laterList'));
  // Proof the old line was false here: the chip off still shows nothing, because the word hides it.
  await click('#laterShortsBtn330');
  assert.equal(await rows('laterList'), 0, 'turning the chip off would still show nothing - the word hides every row');

  // History, same word.
  await type('');
  await scope('hist');
  await click('#histShortsBtn');
  assert.match(await line('histList'), CHIP_HIST, 'History names its chip with no search: ' + await line('histList'));
  await type('zzz');
  assert.doesNotMatch(await line('histList'), CHIP_HIST, 'History does not blame the chip for the word: ' + await line('histList'));
  assert.equal(await line('histList'), SILENT, 'History draws no line either: ' + await line('histList'));

  // The honest case, driven to the end: a word that does match a favourite keeps the chip sentence,
  // and turning the chip off really does put the matching row on screen.
  await type('');
  await scope('favs');
  await click('#favShortsBtn');
  assert.equal(await rows('favList'), 0, 'Hide shorts still empties the list');
  await type('fav one');
  assert.equal(await rows('favList'), 0, 'the matching row is hidden by the chip');
  assert.match(await line('favList'), CHIP_FAVS, 'and the chip is named, because turning it off shows the row: ' + await line('favList'));
  await click('#favShortsBtn');
  assert.equal(await rows('favList'), 1, 'the chip off puts the matching favourite on screen');

  // The refresh must leave the favourites fold row alone: it wears the .lib-empty class for its
  // styling, and the first version of this fix overwrote its Show all label with the empty text.
  const many = Array.from({ length: 200 }, (_, i) => ({ id: ('f' + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: 'fold video ' + i, dur: LONG, ts: Date.now() - i * 60000 }));
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [], favs: many, later: [] });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  const foldLabel = () => p.evaluate(() => {
    const b = [...document.querySelectorAll('#favList button')].find((x) => /Show all|Show less/.test(x.textContent || ''));
    return b ? b.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  assert.match(await foldLabel(), /Show all \(170 more\)/, 'the fold row starts offering Show all: ' + await foldLabel());
  await type('zzz');
  await type('');
  assert.match(await foldLabel(), /Show all \(170 more\)/, 'and a word coming and going leaves the fold row alone: ' + await foldLabel());

  assert.deepEqual(errors, []);
  console.log('PASS a word that hides every row takes the blame off the chip in favourites, Watch later and history, and the chip is still named when it really is the cause');
}).catch((e) => { console.error(e); process.exitCode = 1; });
