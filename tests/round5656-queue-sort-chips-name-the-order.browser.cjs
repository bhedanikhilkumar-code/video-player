// The queue's play-count and rating chips named the next direction instead of the order they
// applied, forgot it on reload while the sorted order stayed, and said nothing about the rows
// they keep at the end (never played, unrated) or about the fact that they only sort what comes
// after the playing row. They now name the order and "after current", remember it, and report
// the rows that stayed at the end the way the length chip already did.
// Round 5656.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const mk = (id, t) => ({ id, title: t, dur: 300 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('qqqqqqqqqq1', 'Alpha one'), mk('qqqqqqqqqq2', 'Bravo two'), mk('qqqqqqqqqq3', 'Charlie three'), mk('qqqqqqqqqq4', 'Delta four')],
      hist: [], favs: [], later: [], qcur: null,
    }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 8, plays: 8, videos: {
      qqqqqqqqqq1: { plays: 2 }, qqqqqqqqqq2: { plays: 5 }, qqqqqqqqqq3: { plays: 1 },
    } }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ qqqqqqqqqq1: 5, qqqqqqqqqq2: 1, qqqqqqqqqq3: 3 }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => ({
    plays: document.getElementById('sortPlaysQueueBtn').textContent.trim(),
    rate: document.getElementById('sortRateQueueBtn').textContent.trim(),
    err: (document.getElementById('libError') || {}).textContent || '',
    order: [...document.querySelectorAll('#queueList > li')].filter((li) => li.querySelector('.lib-open'))
      .map((li) => li.querySelector('.lib-open').textContent.replace(/\s+/g, ' ').trim()),
  }));
  const first = (rows) => rows.map((t) => t.split(' ')[0]);
  const click = async (id) => { await p.evaluate((i) => document.getElementById(i).click(), id); await p.waitForTimeout(600); };

  let st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Bravo', 'Charlie', 'Delta'], 'the queue starts in add order (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort by most played', 'the play-count chip offers the sort (' + st.plays + ')');
  assert.equal(st.rate, 'Sort by rating', 'and so does the rating chip (' + st.rate + ')');

  await click('sortPlaysQueueBtn');
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Alpha', 'Charlie', 'Delta'], 'the first tap sorts most played first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort: most played first \u00b7 after current', 'the chip names that order and that it starts after the playing row (' + st.plays + ')');
  assert.match(st.err, /never-played video stayed at the end/, 'and the row it kept at the end is reported (' + st.err + ')');

  await click('sortPlaysQueueBtn');
  st = await look();
  assert.deepEqual(first(st.order), ['Charlie', 'Alpha', 'Bravo', 'Delta'], 'the second tap sorts least played first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort: least played first \u00b7 after current', 'and the chip names that order (' + st.plays + ')');

  await p.evaluate(() => document.querySelector('.vp-undo').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Alpha', 'Charlie', 'Delta'], 'Undo restores the order the last tap replaced (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort: most played first \u00b7 after current', 'and the chip names that order again (' + st.plays + ')');

  await click('sortRateQueueBtn');
  st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Charlie', 'Bravo', 'Delta'], 'the rating chip sorts best rated first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.rate, 'Sort: best rated first \u00b7 after current', 'and names that order and that it starts after the playing row (' + st.rate + ')');
  assert.match(st.err, /unrated video stayed at the end/, 'and the unrated row it kept at the end is reported (' + st.err + ')');

  await click('sortRateQueueBtn');
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Charlie', 'Alpha', 'Delta'], 'a second tap sorts lowest rated first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.rate, 'Sort: lowest rated first \u00b7 after current', 'and names that order (' + st.rate + ')');

  await p.evaluate(() => document.querySelector('.vp-undo').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Charlie', 'Bravo', 'Delta'], 'Undo restores the rating order it replaced (' + JSON.stringify(st.order) + ')');
  assert.equal(st.rate, 'Sort: best rated first \u00b7 after current', 'and the chip names that order again (' + st.rate + ')');

  // A reload keeps both chips and the order in step.
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(900);
  st = await look();
  assert.equal(st.plays, 'Sort: most played first \u00b7 after current', 'after a reload the play-count chip still names its order (' + st.plays + ')');
  assert.equal(st.rate, 'Sort: best rated first \u00b7 after current', 'and the rating chip names its order (' + st.rate + ')');
  assert.deepEqual(first(st.order), ['Alpha', 'Charlie', 'Bravo', 'Delta'], 'and the queue is still in the last order (' + JSON.stringify(st.order) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the queue sort chips name the order they applied');
});
