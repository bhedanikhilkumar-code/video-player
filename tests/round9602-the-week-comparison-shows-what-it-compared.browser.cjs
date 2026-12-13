// Round 9602: the week line compared fewer days than it printed. A device tracking from May 6 with
// 35 minutes today and 10 minutes on each of the five days before read "This week: 1 hr 25 min . 83%
// more than last week (3 days)": the 83% is 55 min against 30 min - the three days last week was
// tracked - while the figure beside it is six days, and 1 hr 25 min against 30 min is +183%. So the
// percentage described a pair of figures neither of which the card printed, which is round 7519's
// complaint in the one case round 8508 created when it stopped comparing days the device never saw.
// The line names the figure it compared now, in the same formatter the rest of the panel uses, as a
// piece of its own so the sentence stays unbroken (round 3471) and the note is not clipped at 320 px.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00'; // a Saturday, so the week so far is six days
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  // Tracked from May 6: today 35 min, and 10 min on each of the five days before it. Last week's
  // May 6, 7 and 8 were tracked at 10 min each; May 3, 4 and 5 were not, so the comparison covers
  // three days - 55 min against 30 min, which is 83% more.
  const days = {}; days[dk(back(0))] = 2100;
  for (let i = 1; i <= 9; i++) days[dk(back(i))] = 600;
  const total = Object.values(days).reduce((a, b) => a + b, 0);
  await p.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
  }, { total, plays: 4, firstDay: dk(back(9)), days, hours: { 20: 1500, 9: 600 }, videos: { aaaaaaaaaaa: { secs: 300, plays: 2, title: 'Alpha clip' }, bbbbbbbbbbb: { secs: 300, plays: 2, title: 'Beta clip' } } });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(800);

  const line = await p.evaluate(() => {
    const el = document.getElementById('statsWeek');
    return el && !el.hidden ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });

  // The figure the comparison used: this week's tracked days that last week also had - today plus the
  // two days before it, 2100 + 600 + 600 = 3300 s, which the app's own formatter prints as "55 min".
  const wantCompared = await p.evaluate(() => window.__vpFmtWatch3488(3300));
  assert.ok(/83% more than last week/.test(line), 'the comparison still reads as a percentage, got ' + JSON.stringify(line));
  assert.ok(line.indexOf('(3 days') !== -1, 'the note still says how many days it covers, got ' + JSON.stringify(line));
  assert.ok(line.indexOf(wantCompared) !== -1, 'the note names the figure it compared (' + wantCompared + '), got ' + JSON.stringify(line));
  assert.ok(line.indexOf('1 hr 25 min') !== -1, 'the week figure itself is unchanged, got ' + JSON.stringify(line));
  // And it does not print the figure a reader would have to invent to check 83% against the week.
  assert.equal(line.indexOf('55 min, 30 min'), -1, 'the note is not a second pair of figures, got ' + JSON.stringify(line));

  // At 320 px the note is a piece of its own: nothing clipped, and the sentence is not broken.
  await p.setViewportSize({ width: 320, height: 720 });
  await p.waitForTimeout(400);
  const m = await p.evaluate(() => {
    const el = document.getElementById('statsWeek');
    const kids = Array.from(el.children).filter((c) => c.textContent.trim()).map((c) => ({ t: c.textContent.trim(), clipped: c.scrollWidth > c.clientWidth + 1 }));
    return { clipped: kids.filter((k) => k.clipped).map((k) => k.t), sentences: kids.map((k) => k.t), docW: document.documentElement.scrollWidth };
  });
  assert.deepEqual(m.clipped, [], 'nothing on the line is cut off at 320 px, got ' + JSON.stringify(m));
  assert.ok(m.sentences.indexOf('83% more than last week') !== -1, 'the sentence stays whole at 320 px, got ' + JSON.stringify(m.sentences));
  assert.ok(m.sentences.some((t) => t.indexOf('(3 days') === 0), 'the note has its own line at 320 px, got ' + JSON.stringify(m.sentences));
  assert.equal(m.docW, 320, 'the line does not push the page sideways, got ' + m.docW);

  console.log('PASS 9602: the week comparison names the figure it compared, and nothing is clipped at 320 px (' + JSON.stringify(line) + ')');
});
