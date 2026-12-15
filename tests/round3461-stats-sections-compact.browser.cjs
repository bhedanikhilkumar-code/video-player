const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const days = {};
  for (let i = 0; i < 12; i++) days[dk(new Date(now.getTime() - i * 86400000))] = 600 + i * 60;
  const seed = async (lang, compact) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 9000, plays: 6, firstDay: s.first, videos: { dQw4w9WgXcQ: { secs: 9000, plays: 6, title: 'T' } }, days: s.days, hours: { 21: 5000, 9: 4000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, goalMin: 30, weekGoalMin: 300, statsCompact: s.compact }));
    }, { days, lang, compact, first: dk(new Date(now.getTime() - 11 * 86400000)) });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(300);
    return p.evaluate(() => {
      const ids = ['statsSecTotals', 'statsSecTrends', 'statsSecWhen', 'statsSecGoals'];
      const secs = ids.map((i) => document.getElementById(i));
      const vis = (id) => { const e = document.getElementById(id); if (!e) return false; if (typeof e.checkVisibility === 'function') return e.checkVisibility(); return e.getBoundingClientRect().height > 0; };
      return {
        present: secs.filter(Boolean).length,
        titles: secs.map((s) => s && s.querySelector('summary').textContent),
        open: secs.map((s) => s && s.open),
        inTotals: !!document.getElementById('statsSecTotals').contains(document.getElementById('statsTotal')),
        inTotals2: !!document.getElementById('statsSecTotals').contains(document.getElementById('statsMonth')),
        inTrends: !!document.getElementById('statsSecTrends').contains(document.getElementById('statsBest')),
        inTrendsDays: !!document.getElementById('statsSecTrends').contains(document.getElementById('statsDays')),
        inWhen: !!document.getElementById('statsSecWhen').contains(document.getElementById('statsHours')),
        inGoals: !!document.getElementById('statsSecGoals').contains(document.getElementById('goalStatus')),
        listOutside: !document.getElementById('statsSecGoals').contains(document.getElementById('statsList')),
        totalVisible: vis('statsTotal'), bestVisible: vis('statsBest'), hoursVisible: vis('statsHours'), goalVisible: vis('goalStatus'),
        totalText: document.getElementById('statsTotal').textContent,
        chip: document.getElementById('statsCompactBtn').textContent,
        height: Math.round(document.getElementById('statsBox').getBoundingClientRect().height)
      };
    });
  };
  const full = await seed('en', false);
  assert.equal(full.present, 4, 'the card has four sections, got ' + full.present);
  assert.deepEqual(full.titles, ['Totals', 'Trends', 'When you watch', 'Goals']);
  assert.deepEqual(full.open, [true, true, true, true], 'the full list keeps every section open');
  assert.ok(full.inTotals && full.inTotals2, 'the total and month lines sit in Totals');
  assert.ok(full.inTrends && full.inTrendsDays, 'the best day and the 7-day chart sit in Trends');
  assert.ok(full.inWhen, 'the hour chart sits in When you watch');
  assert.ok(full.inGoals, 'the goal line sits in Goals');
  assert.ok(full.listOutside, 'the top videos list stays outside the sections');
  assert.ok(full.totalVisible && full.bestVisible && full.hoursVisible && full.goalVisible, 'every line shows in the full list');
  assert.equal(full.chip, 'Compact view');
  const compact = await seed('en', true);
  assert.deepEqual(compact.open, [true, false, false, false], 'compact keeps only Totals open');
  assert.ok(compact.totalVisible, 'the most-wanted numbers stay on screen');
  assert.ok(!compact.bestVisible && !compact.hoursVisible && !compact.goalVisible, 'the folded sections are not rendered');
  assert.equal(compact.totalText, full.totalText, 'the lines keep their numbers');
  assert.ok(compact.height < full.height - 40, 'compact is shorter than the full list (' + compact.height + ' vs ' + full.height + ')');
  assert.equal(compact.chip, 'Full view');
  const toggled = await p.evaluate(() => {
    document.getElementById('statsCompactBtn').click();
    const s = ['statsSecTotals', 'statsSecTrends', 'statsSecWhen', 'statsSecGoals'].map((i) => document.getElementById(i).open);
    return { open: s, chip: document.getElementById('statsCompactBtn').textContent, saved: JSON.parse(localStorage.getItem('vp-prefs.v1')).statsCompact };
  });
  assert.deepEqual(toggled.open, [true, true, true, true], 'the chip opens everything again');
  assert.equal(toggled.chip, 'Compact view');
  assert.equal(toggled.saved, false, 'the choice is saved with the other preferences');
  const hi = await seed('hi', true);
  assert.deepEqual(hi.titles, ['कुल', 'रुझान', 'आप कब देखते हैं', 'लक्ष्य'], 'Hindi section titles, got ' + JSON.stringify(hi.titles));
  assert.equal(hi.chip, 'पूरा व्यू');
  const gu = await seed('gu', true);
  assert.deepEqual(gu.titles, ['કુલ', 'વલણ', 'તમે ક્યારે જુઓ છો', 'લક્ષ્ય'], 'Gujarati section titles, got ' + JSON.stringify(gu.titles));
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the compact stats sections read in Gujarati as ' + gu.titles.length + ' titles: '
    + gu.titles.join(' / '));
});
