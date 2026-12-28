// Run with: node tests/round11809-the-search-box-finds-what-it-says-it-searches.browser.cjs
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
    await p.evaluate(() => {
      document.querySelectorAll('section.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
      document.querySelectorAll('details:not([open])').forEach((d) => { const sm = d.querySelector('summary'); if (sm) sm.click(); });
    });
    await p.waitForTimeout(600);
    // Round 15508 (w4): the whole-page innerText this used to return was never read by any assertion - every claim here
    // is the search line (#libSearchMsg) or a row found by its own text and scrolled into view. Dropped rather than left
    // as a page-wide read a later edit could start trusting.
    return p.evaluate(() => ({
      msg: (document.getElementById('libSearchMsg') || {}).textContent || ''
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

  const cases = [
    ['Queue Only', 'queue', 'My Renamed Thing'],
    ['Favs Only', 'favourites'],
    ['Later Only', 'watch later'],
    ['Hist Only', 'recently watched'],
    ['Archive Only', 'the archive'],
    ['Playlist Only', 'playlists'],
    ['My Renamed', 'the name the person gave a video']
  ];
  for (const [term, where, shown] of cases) {
    const r = await search(term);
    assert.ok(/^Showing 1 of /.test(r.msg), 'searching "' + term + '" finds it in ' + where + ': ' + JSON.stringify(r.msg));
    const want = shown || term;
    // Round 15335 (w12), measured on the tip at 390x844: the row's own span carries a real box (104x14) and an EMPTY innerText
    // until it is scrolled to, because the lists run content-visibility: auto. So the row is found by its text, scrolled into
    // view, and then read - a body-wide innerText read before the scroll says the row is missing when it is below the fold.
    const row = await p.evaluate((w) => {
      const leaf = [...document.querySelectorAll('*')].filter((el) => (el.textContent || '').indexOf(w) >= 0 &&
        ![...el.children].some((c) => (c.textContent || '').indexOf(w) >= 0));
      for (const el of leaf) {
        el.scrollIntoView({ block: 'center' });
        const b = el.getBoundingClientRect();
        if (b.width > 0 && b.height > 0) return { found: true, w: Math.round(b.width), h: Math.round(b.height), text: (el.textContent || '').slice(0, 80) };
      }
      return { found: false };
    }, want);
    assert.ok(row.found && row.w > 0 && row.h > 0 && row.text.indexOf(want) >= 0,
      'and the row itself is drawn for "' + term + '" (' + want + '): ' + JSON.stringify(row));
  }

  const noteOff = await search('secretnote');
  assert.equal(noteOff.msg, 'Nothing matches. Include notes is off, so your notes were not searched.',
    'a note is refused with the reason: ' + JSON.stringify(noteOff.msg));
  await p.click('#libNotesBtn');
  await p.waitForTimeout(400);
  const noteOn = await search('secretnote');
  assert.ok(/^Showing 1 of /.test(noteOn.msg), 'with notes on, the same word finds the note: ' + JSON.stringify(noteOn.msg));
  const noteRow = await p.evaluate((w) => {
    const leaf = [...document.querySelectorAll('*')].filter((el) => (el.textContent || '').indexOf(w) >= 0 &&
      ![...el.children].some((c) => (c.textContent || '').indexOf(w) >= 0));
    for (const el of leaf) {
      el.scrollIntoView({ block: 'center' });
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0) return { found: true, w: Math.round(b.width), h: Math.round(b.height) };
    }
    return { found: false };
  }, 'secretnote');
  assert.ok(noteRow.found && noteRow.w > 0 && noteRow.h > 0, 'and the note is drawn on the page: ' + JSON.stringify(noteRow));

  const beforeClear = await search('Favs Only');
  assert.ok(/^Showing 1 of /.test(beforeClear.msg), 'a search is in effect: ' + JSON.stringify(beforeClear.msg));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(500);
  const cleared = await p.evaluate(() => ({ msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
    rows: [...document.querySelectorAll('.lib-item')].filter((li) => li.getClientRects().length).length }));
  assert.equal(cleared.msg, '', 'clearing the box takes the search line away: ' + JSON.stringify(cleared.msg));
  assert.ok(cleared.rows >= 4, 'and the lists are back: ' + cleared.rows + ' rows');

  const noMatch = await search('zzzzzznothing');
  assert.equal(noMatch.msg, 'Nothing matches. Try another word.', 'a word that matches nothing says so: ' + JSON.stringify(noMatch.msg));

  await seed({ queue: [], favs: [], later: [], hist: [] }, { arch: [], playlists: [], notes: {}, customNames: {} });
  const nothing = await search('zzzzzznothing');
  assert.equal(nothing.msg, 'Nothing saved yet to search. Save a video link to your library - local files stay on this device.',
    'an empty library says there is nothing to search, not that the word failed: ' + JSON.stringify(nothing.msg));

  assert.deepEqual(errors, []);
  console.log('round11809: the search box finds every place it names, gates notes with its own sentence, and tells its empty answers apart');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
