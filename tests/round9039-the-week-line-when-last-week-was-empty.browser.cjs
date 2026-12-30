// Round 9039: the week line compares with last week, and it said "no stats from last week yet" both
// when the device had not been tracking last week and when it had been tracking and the person
// watched nothing. Those are different facts, and the second one is not a missing week - it is a
// week with nothing in it, which the comparison can state plainly instead of implying there is
// nothing to know. A percentage against zero is not a figure, so neither case prints one.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00'; // a Saturday, so the week has a part-week to compare
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  const read = async (days, firstDay, lang) => {
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: Object.values(s.days).reduce((a, b) => a + b, 0), plays: 4, firstDay: s.firstDay, days: s.days, hours: { 20: 3600 }, videos: { aaaaaaaaaaa: { secs: 3600, plays: 4, title: 'Alpha' } } }));
    }, { days, firstDay, lang });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(700);
    return p.evaluate(() => { const e = document.getElementById('statsWeek'); return e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  };

  // Nothing was tracked last week: the comparison has nothing to compare with.
  const untracked = {}; for (let i = 0; i < 3; i++) untracked[dk(back(i))] = 3600;
  const a = await read(untracked, dk(back(3)), 'en');
  assert.match(a, /no stats from last week yet/, 'a week the device never tracked says so, got ' + JSON.stringify(a));
  assert.ok(!/%/.test(a), 'and prints no percentage, got ' + JSON.stringify(a));

  // Last week was tracked and empty: that is a fact, not a missing week.
  const emptyLastWeek = {}; for (let i = 0; i < 6; i++) emptyLastWeek[dk(back(i))] = 3600;
  const b = await read(emptyLastWeek, dk(back(30)), 'en');
  assert.match(b, /no watching last week/, 'a tracked week with nothing watched says that, got ' + JSON.stringify(b));
  assert.ok(!/no stats from last week/.test(b), 'and does not claim last week is missing, got ' + JSON.stringify(b));
  assert.ok(!/%/.test(b), 'and prints no percentage against zero, got ' + JSON.stringify(b));

  // The new sentence is translated, not English in a Hindi or Gujarati card.
  const hi = await read(emptyLastWeek, dk(back(30)), 'hi');
  assert.match(hi, /पिछले हफ़्ते कुछ नहीं देखा/, 'Hindi says it in Hindi, got ' + JSON.stringify(hi));
  const gu = await read(emptyLastWeek, dk(back(30)), 'gu');
  assert.match(gu, /ગયા અઠવાડિયે કંઈ જોયું નથી/, 'Gujarati says it in Gujarati, got ' + JSON.stringify(gu));

  console.log('PASS 9039: a missing last week and an empty last week read differently, in all three languages');
});
