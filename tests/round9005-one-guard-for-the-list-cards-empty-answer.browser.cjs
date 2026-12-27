// Round 9005: the three library lists each have their own empty sentence (5602, 5606, 5607, 5608) and the
// line above them is one shared path. Round 8994 made that line step aside when a card already names the
// filters; this states the invariant once for all three lists instead of trusting the one case that round
// happened to hit. Each list is emptied by its own filters with a word that matches its rows: the card
// names the filters, and the line above never says "Nothing matches while these filters are on." too.
// On the page before 8994 it fails on the first list, with both lines saying it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const cases = [
    { name: 'Favourites', list: 'favs', card: 'favList', prefs: { favRated: true, favHideShorts: true } },
    { name: 'Watch later', list: 'later', card: 'laterList', prefs: { laterUnwatched: true, laterHideShorts330: true } },
    { name: 'Recently watched', list: 'hist', card: 'histList', prefs: { histUnwatched: true, histHideShorts: true } }
  ];
  for (const c of cases) {
    await p.evaluate(([c]) => {
      const row = (id, t) => ({ id, title: t, dur: 900, ts: 1, done: true });
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en' }, c.prefs)));
      const lib = { favs: [], later: [], hist: [], queue: [] };
      const rows = [row('dQw4w9WgXcQ', 'alpha one'), row('dQw4w9WgXc2', 'alpha two'), row('dQw4w9WgXc3', 'alpha three')];
      lib[c.list] = rows;
      // Only unwatched on Watch later reads the watched flag from the history row, so these are watched there.
      if (c.list === 'later') lib.hist = rows;
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, [c]);
    await boot();
    await p.fill('#libSearch', 'alpha');
    await p.waitForTimeout(700);
    const st = await p.evaluate((id) => {
      const el = document.getElementById(id);
      return {
        card: el ? el.textContent.replace(/\s+/g, ' ').trim().slice(0, 70) : '',
        line: (document.getElementById('libSearchMsg') || {}).textContent.trim()
      };
    }, c.card);
    assert.match(st.card, /match these filters/, c.name + ' names the filters that emptied it (' + JSON.stringify(st) + ')');
    assert.notEqual(st.line, 'Nothing matches while these filters are on.',
      c.name + ': the line above does not repeat the card (' + JSON.stringify(st) + ')');

    // A word that matches nothing is the word's doing: the card goes quiet and the line names the word.
    await p.fill('#libSearch', 'zzz');
    await p.waitForTimeout(700);
    const miss = await p.evaluate((id) => {
      const el = document.getElementById(id);
      return {
        card: el ? el.textContent.replace(/\s+/g, ' ').trim().slice(0, 70) : '',
        line: (document.getElementById('libSearchMsg') || {}).textContent.trim()
      };
    }, c.card);
    assert.doesNotMatch(miss.card, /match these filters/, c.name + ' does not blame the filters for a miss (' + JSON.stringify(miss) + ')');
    assert.equal(miss.line, 'Nothing matches. Try another word.', c.name + ': and the line names the word (' + JSON.stringify(miss) + ')');
  }
  console.log('PASS the line above the lists never repeats a filter sentence a card is already showing');
}).catch((e) => { console.error(e); process.exitCode = 1; });
