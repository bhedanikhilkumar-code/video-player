/* Round 8546: the average per play and the exported total count YouTube plays the way the card does.

   Round 8825 made stats.total include local watching, while stats.plays still counts YouTube plays only. It
   fixed the card's total line ("40 YouTube plays") but two readers of the same count were left behind: the
   average per play divided the mixed total by YouTube-only plays, so a device with local watching read an
   average no play had, and the saved text file's total line kept the bare count, so an exported line read
   as plays of the whole total. This also compares the two readers' strings to each other, which is the
   check round 8545's defect needed. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-15T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  await p.evaluate(() => {
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {};
    for (let i = 0; i < 20; i++) { const d = new Date('2027-05-15T20:30:00'); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days[key(d)] = 600; }
    const keys = Object.keys(days).sort();
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    // 30 min in the total, of which 5 min is four YouTube plays and 25 min is local watching, which has no
    // per-video record. The average per play is 1 min 15 s; the mixed total over the same plays is 7 min 30 s.
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 4, firstDay: keys[0], videos: { aaaaaaaaaaa: { secs: 180, plays: 2, title: 'Alpha' }, bbbbbbbbbbb: { secs: 120, plays: 2, title: 'Beta' } }, days, hours: { 20: 1800 } }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__vpCap8546 = t; return Promise.resolve(); } } });
    const chip = document.getElementById('statsCopyBtn'); if (chip) chip.click();
    await new Promise((r) => setTimeout(r, 500));
    const blobs = [], orig = URL.createObjectURL;
    URL.createObjectURL = function (x) { blobs.push(x); return orig.call(URL, x); };
    const txt = document.getElementById('statsTxtBtn'); if (txt) txt.click();
    await new Promise((r) => setTimeout(r, 700));
    URL.createObjectURL = orig;
    const file = blobs.length ? await blobs[0].text() : '';
    return { perPlay: g('statsPerPlay'), total: g('statsTotal'), copy: window.__vpCap8546 || '', file };
  });

  // The average is over the videos' own seconds, which are YouTube-only like the count.
  // Round 9004: this pin was written by round 8546 for the wording 8546 shipped, and round 8547 changed
  // that same count hours later - the per-play line now names its source the way the total line does,
  // so "4 plays" became "4 YouTube plays" and this expectation went stale without anything on the card
  // changing. The behaviour it was written for is unchanged: the average divides the YouTube-only
  // seconds, not the mixed total.
  assert.match(out.perPlay, /^Average per play: 1 min · 4 YouTube plays$/, 'the average per play divides the mixed total, got ' + JSON.stringify(out.perPlay));
  assert.match(out.total, /30 min watched · 4 YouTube plays · 2 YouTube videos/, 'the card total lost its source word, got ' + JSON.stringify(out.total));
  const fileTotal = out.file.split('\n').filter((l) => l.indexOf('Total watched:') === 0)[0] || '';
  assert.match(fileTotal, /4 YouTube plays/, 'the saved file counts plays without naming their source, got ' + JSON.stringify(fileTotal));

  // The two readers of the same card lines, compared to each other rather than to their own expectations.
  const copyLines = out.copy.split('\n').slice(1).filter((l) => l.trim());
  const fileLines = out.file.split('\n');
  // The file's total line has its own heading ("Total watched:") by design, so it is held to the same
  // count words below rather than to the card's sentence; every other line the two readers share is
  // compared word for word.
  for (const line of copyLines.filter((l) => !/^\d/.test(l))) assert.ok(fileLines.indexOf(line) !== -1, 'a line the copy carries is not in the saved file word for word: ' + JSON.stringify(line));
  for (const id of ['statsPerPlay', 'statsBest', 'statsAvg', 'statsWend', 'statsSince']) {
    const line = await p.evaluate((i) => { const e = document.getElementById(i); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, id);
    if (!line) continue;
    assert.ok(copyLines.indexOf(line) !== -1, 'card line missing from the copy: ' + JSON.stringify(line));
    assert.ok(fileLines.indexOf(line) !== -1, 'card line missing from the saved file: ' + JSON.stringify(line));
  }
  assert.ok(out.copy.indexOf('\u00a0') === -1 && out.file.indexOf('\u00a0') === -1, 'a reader carries non-breaking spaces');

  console.log('PERPLAY ' + JSON.stringify(out.perPlay));
  console.log('FILETOTAL ' + JSON.stringify(fileTotal));
  console.log('PASS 8546: the average and the export count YouTube plays the way the card does, and the two readers agree');
});
