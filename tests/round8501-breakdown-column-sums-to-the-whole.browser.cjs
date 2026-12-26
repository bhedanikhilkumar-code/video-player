// Round 8501: the breakdown rows each rounded their own share, so the column could add up to more
// than the whole it names. Two channels of 606 and 594 seconds are 50.5% and 49.5% of the ten
// minutes watched, and they printed "51%" and "50%" - 101% of the time the list says it divides.
// Reachable with real data: both channels only have to pass the one-minute threshold the list
// already applies, so ten minutes of watching split two ways does it.
//
// The column is apportioned as a whole now (largest remainder), so the printed percentages add up to
// the rounded total of the rows they describe: exactly 100% when the list holds every channel, less
// when a channel is left out for being under a minute, never more. Round 7686's rule stays - a row
// below the whole stops at 99% - and 7517/7524's "<1%" stays for a row whose true share is under
// half a percent. The tag list uses the same apportionment; its column may honestly pass 100% (a
// video with several tags counts in each row), so there it keeps the true total instead of forcing
// the whole.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const run = async (vids, chans) => {
    const days = {}; days[dk(new Date())] = 1;
    const total = Object.keys(vids).reduce((a, k) => a + vids[k].secs, 0);
    await p.evaluate(([s, c]) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [] }));
      localStorage.setItem('vp-chanmap.v1', JSON.stringify(c));
      localStorage.removeItem('vp-tags.v1');
    }, [{ total, plays: 4, videos: vids, days, hours: {} }, chans]);
    await boot();
    return p.evaluate(() => {
      const b = document.getElementById('statsChanBtn'); if (b && !b.hidden) b.click();
      const list = document.getElementById('statsChanList');
      const rows = list ? [].map.call(list.querySelectorAll('[role="listitem"]'), (n) => n.textContent) : [];
      const file = (typeof window.__vpBreakdownLines3453 === 'function' ? window.__vpBreakdownLines3453() : [])
        .filter((l) => / \u00b7 \d+ min| \u00b7 \d+ hr/.test(l) && /%$/.test(l));
      return { rows, file };
    });
  };
  const pcts = (rows) => rows.map((r) => Number((r.match(/(\d+)%$/) || [])[1]));
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  // 50.5% and 49.5% - the pair that used to read 51% and 50%.
  const half = await run({ aaaaaaaaaaa: { secs: 606, plays: 1, title: 'A' }, bbbbbbbbbbb: { secs: 594, plays: 1, title: 'B' } },
    { aaaaaaaaaaa: 'Alpha', bbbbbbbbbbb: 'Beta' });
  assert.deepEqual(pcts(half.rows), [51, 49], 'the column adds up to the whole, got ' + JSON.stringify(half.rows));
  assert.equal(sum(pcts(half.rows)), 100, 'and not to 101%, got ' + JSON.stringify(half.rows));
  assert.deepEqual(pcts(half.file), [51, 49], 'the saved file writes the same column, got ' + JSON.stringify(half.file));

  // Three equal thirds: 33.3% each used to read 33/33/33 and lose a point.
  const thirds = await run({ aaaaaaaaaaa: { secs: 333, plays: 1, title: 'A' }, bbbbbbbbbbb: { secs: 333, plays: 1, title: 'B' }, ccccccccccc: { secs: 334, plays: 1, title: 'C' } },
    { aaaaaaaaaaa: 'Alpha', bbbbbbbbbbb: 'Beta', ccccccccccc: 'Gamma' });
  assert.deepEqual(pcts(thirds.rows), [34, 33, 33], 'the leftover point goes to the row that lost the most, got ' + JSON.stringify(thirds.rows));
  assert.equal(sum(pcts(thirds.rows)), 100, 'got ' + JSON.stringify(thirds.rows));

  // A row that holds every tagged second still reads 100% (round 7686's rule), and the tag column
  // may pass 100% - the second tag is carried by a video the first tag also holds, which the note
  // says out loud.
  const tags = await p.evaluate(() => {
    localStorage.setItem('vp-tags.v1', JSON.stringify({ aaaaaaaaaaa: ['everything'], bbbbbbbbbbb: ['everything', 'extra'] }));
    return true;
  });
  assert.ok(tags);
  await boot();
  const tagRows = await p.evaluate(() => {
    const b = document.getElementById('statsTagBtn'); if (b && !b.hidden) b.click();
    const list = document.getElementById('statsTagList');
    return list ? [].map.call(list.querySelectorAll('[role="listitem"]'), (n) => n.textContent) : [];
  });
  assert.deepEqual(pcts(tagRows), [100, 50], 'a tag holding every tagged second reads 100%, and the tag column keeps the true total, got ' + JSON.stringify(tagRows));

  // A channel under a minute is not listed, so the listed rows add up to less than the whole -
  // and never to more.
  const under = await run({ aaaaaaaaaaa: { secs: 900, plays: 1, title: 'A' }, bbbbbbbbbbb: { secs: 60, plays: 1, title: 'B' }, ccccccccccc: { secs: 40, plays: 1, title: 'C' } },
    { aaaaaaaaaaa: 'Alpha', bbbbbbbbbbb: 'Beta', ccccccccccc: 'Gamma' });
  assert.deepEqual(pcts(under.rows), [90, 6], 'the rows keep their share of the time the note names, got ' + JSON.stringify(under.rows));
  assert.equal(sum(pcts(under.rows)), 96, 'and add up to the 96% they hold, not to 100%, got ' + JSON.stringify(under.rows));
  console.log('PASS the breakdown column adds up to the whole it names, never past it');
});
