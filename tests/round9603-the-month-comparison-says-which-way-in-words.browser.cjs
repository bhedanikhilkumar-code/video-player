// Round 9603: the month comparison printed a sign glued to a threshold. A month 0.4% above the last one
// read "Vs last month: +<1% · April 1-30 · 8 hr 2 min", and the other direction "-<1%": a sign with no
// figure behind it, which reads as a typo rather than as "less than one percent more". The week line had
// already settled the same question with words, so the month line uses words now for both sizes -
// "66% more" and "<1% more" - one convention instead of a sign for the big gap and a word for the small
// one. An even month still reads "0%", and the figure it compared stays where round 9602's sibling line
// puts it: named, with the range it came from.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-31T20:30:00'; // May 31: the previous month has 30 days, so the boundary is in play
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  const read = async (maySecs, aprSecs, lang) => {
    const days = {};
    for (let i = 0; i < 70; i++) {
      const d = back(i);
      days[dk(d)] = d.getMonth() === 4 ? maySecs : aprSecs;   // month 4 is May
    }
    const total = Object.values(days).reduce((a, b) => a + b, 0);
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
      localStorage.setItem('vp-stats.v1', JSON.stringify(s.stats));
    }, { lang: lang || 'en', stats: { total, plays: 4, firstDay: dk(back(69)), days, hours: { 20: 3000 }, videos: { aaaaaaaaaaa: { secs: 300, plays: 2, title: 'Alpha clip' } } } });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(800);
    return p.evaluate(() => {
      const e = document.getElementById('statsMonthCmp');
      return e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '';
    });
  };

  // May is 31 days at 600 s, April 30 days at 620 s: 18600 against 18600, an even month.
  const even = await read(600, 620);
  assert.ok(/^Vs last month: 0%/.test(even), 'an even month reads 0%, got ' + JSON.stringify(even));

  // April at 619 s is 18570 s, so May is 30 s ahead - under a tenth of a percent.
  const up = await read(600, 619);
  assert.ok(up.indexOf('<1% more') !== -1, 'a sliver up reads "<1% more", got ' + JSON.stringify(up));
  assert.equal(up.indexOf('+<1%'), -1, 'no sign glued to the threshold, got ' + JSON.stringify(up));
  assert.ok(/April 1-30/.test(up), 'the range it compared is still named, got ' + JSON.stringify(up));

  // April at 621 s is 18630 s, so May is 30 s behind.
  const down = await read(600, 621);
  assert.ok(down.indexOf('<1% less') !== -1, 'a sliver down reads "<1% less", got ' + JSON.stringify(down));
  assert.equal(down.indexOf('-<1%'), -1, 'no sign glued to the threshold, got ' + JSON.stringify(down));

  // A gap that rounds keeps its sign: "+107%" is a figure, and this round only took the sign off the
  // threshold it could not describe.
  const big = await read(600, 300);
  assert.ok(/^Vs last month: \+107% /.test(big), 'a clear gap still reads as a signed percentage, got ' + JSON.stringify(big));
  assert.equal(big.indexOf('<1%'), -1, 'and never as a threshold, got ' + JSON.stringify(big));

  // Hindi and Gujarati get the word, with the figure in its place.
  const hi = await read(600, 619, 'hi');
  assert.ok(hi.indexOf('% ज़्यादा') !== -1, 'Hindi says which way in words, got ' + JSON.stringify(hi));
  const gu = await read(600, 619, 'gu');
  assert.ok(gu.indexOf('% વધુ') !== -1, 'Gujarati says which way in words, got ' + JSON.stringify(gu));

  console.log('PASS 9603: the month comparison says which way in words at every size (' + JSON.stringify({ even, up, down, big }) + ')');
});
