// Run with: node tests/round11809-the-search-box-finds-what-it-says-it-searches.browser.cjs
//
// Round 11809 (lane 11, search and filtering). A pin, test-only. The search box carries one promise in its accessible name:
// "Search your queue, playlists, favourites, Watch later, the archive and recently watched videos" - six places - and one
// beside it: the "Include notes" chip, which says notes are searched only while it is on. Measured on 2026-12-18 before this
// was written: every one of the six finds its own row, a video renamed by hand is found by that name, a note is refused with a
// sentence that says why while the chip is off and found once it is on, and the empty answers separate "nothing matches" from
// "nothing saved yet".
//
// So this holds the sentence to the box. Each list gets one row whose title appears nowhere else, the search is driven the way
// a person drives it, and the result is read off the line under the box and the page.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const seed = async (lib, extra) => {
    await p.evaluate(({ lib, extra }) => {
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
      localStorage.setItem('vp-archive388.v1', JSON.stringify(extra.arch));
      localStorage.setItem('vp-playlists.v1', JSON.stringify(extra.playlists));
      localStorage.setItem('vp-notes.v1', JSON.stringify(extra.notes));
      let prefs = {}; try { prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); } catch (e) {}
      prefs.customNames480 = extra.customNames;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    }, { lib, extra });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(900);
  };
  const search = async (term) => {
    await p.locator('#libSearch').fill('');
    await p.waitForTimeout(200);
    await p.locator('#libSearch').fill(term);
    await p.waitForTimeout(700);
    return p.evaluate(() => ({
      msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
      body: document.body.textContent || ''
    }));
  };

  const full = {
    queue: [{ id: 'qqqqqqqqqqq', title: 'Queue Only Video' }],
    favs: [{ id: 'fffffffffff', title: 'Favs Only Video' }],
    later: [{ id: 'lllllllllll', title: 'Later Only Video' }],
    hist: [{ id: 'hhhhhhhhhhh', title: 'Hist Only Video' }]
  };
  const extra = {
    arch: [{ id: 'aaaaaaaaaab', title: 'Archive Only Video' }],
    playlists: [{ name: 'Evening', items: [{ id: 'ppppppppppp', title: 'Playlist Only Video' }] }],
    notes: { hhhhhhhhhhh: 'secretnote about this one' },
    customNames: { qqqqqqqqqqq: 'My Renamed Thing' }
  };
  await seed(full, extra);

  // Every place the box names, and the two extra fields it promises elsewhere in the card.
  const cases = [
    ['Queue Only', 'queue'],
    ['Favs Only', 'favourites'],
    ['Later Only', 'watch later'],
    ['Hist Only', 'recently watched'],
    ['Archive Only', 'the archive'],
    ['Playlist Only', 'playlists'],
    ['My Renamed', 'the name the person gave a video']
  ];
  for (const [term, where] of cases) {
    const r = await search(term);
    assert.ok(/^Showing 1 of /.test(r.msg), 'searching "' + term + '" finds it in ' + where + ': ' + JSON.stringify(r.msg));
    assert.ok(r.body.indexOf(term) >= 0, 'and the row itself is on the page for "' + term + '"');
  }

  // The note is not searched while the chip is off, and the line says so rather than "nothing matches".
  const noteOff = await search('secretnote');
  assert.equal(noteOff.msg, 'Nothing matches. Include notes is off, so your notes were not searched.',
    'a note is refused with the reason: ' + JSON.stringify(noteOff.msg));
  await p.click('#libNotesBtn');
  await p.waitForTimeout(400);
  const noteOn = await search('secretnote');
  assert.ok(/^Showing 1 of /.test(noteOn.msg), 'with notes on, the same word finds the note: ' + JSON.stringify(noteOn.msg));
  assert.ok(noteOn.body.indexOf('secretnote') >= 0, 'and the note is on the page');

  // Clearing the box puts the list back instead of leaving a filter on the screen.
  const beforeClear = await search('Favs Only');
  assert.ok(/^Showing 1 of /.test(beforeClear.msg), 'a search is in effect: ' + JSON.stringify(beforeClear.msg));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(500);
  const cleared = await p.evaluate(() => ({ msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
    rows: [...document.querySelectorAll('.lib-item')].filter((li) => li.getClientRects().length).length }));
  assert.equal(cleared.msg, '', 'clearing the box takes the search line away: ' + JSON.stringify(cleared.msg));
  assert.ok(cleared.rows >= 4, 'and the lists are back: ' + cleared.rows + ' rows');

  // The two empty answers are different answers.
  const noMatch = await search('zzzzzznothing');
  assert.equal(noMatch.msg, 'Nothing matches. Try another word.', 'a word that matches nothing says so: ' + JSON.stringify(noMatch.msg));

  await seed({ queue: [], favs: [], later: [], hist: [] }, { arch: [], playlists: [], notes: {}, customNames: {} });
  const nothing = await search('zzzzzznothing');
  assert.equal(nothing.msg, 'Nothing saved yet to search. Play or save a video first.',
    'an empty library says there is nothing to search, not that the word failed: ' + JSON.stringify(nothing.msg));

  assert.deepEqual(errors, []);
  console.log('round11809: the search box finds every place it names, gates notes with its own sentence, and tells its empty answers apart');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
