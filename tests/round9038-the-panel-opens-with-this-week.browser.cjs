// Round 9038: a person opens Watch stats to ask "how much did I watch this week". The panel opened
// with a lifetime figure - "32 hr 30 min watched · 9 YouTube plays · 1 YouTube video" - and the
// week's answer was the fourth line, behind today and yesterday. The week line is the first thing
// now, and the lifetime total stays one glance below it, because "how much ever" is the other
// question people open this panel with.
//
// The order is asserted by element id, not by wording, and the figures are compared in seconds, so a
// reworded label does not touch this test.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  const days = {};
  for (let i = 0; i < 96; i++) days[dk(back(i))] = i === 3 ? 0.4 : (i % 5 === 0 ? 3600 : 600);
  const total = Object.values(days).reduce((a, b) => a + b, 0);
  const week = Object.keys(days).filter((k) => new Date(k + 'T00:00:00') >= back(5)).reduce((a, k) => a + Math.floor(days[k]), 0);

  await p.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
  }, { total, plays: 9, firstDay: dk(back(95)), days, hours: { 20: 3000 }, videos: { aaaaaaaaaaa: { secs: 6000, plays: 9, title: 'Alpha' } } });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(800);

  const shown = await p.evaluate(() => {
    const ids = ['statsTotal', 'statsToday', 'statsYest', 'statsWeek', 'statsMonth', 'statsMonthCmp', 'statsLastMonth', 'statsPerPlay', 'statsBest', 'statsAvg', 'statsWend', 'statsSince'];
    // In the order a person reads them: the panel's own DOM order, not the order of this list.
    return ids.map((id) => document.getElementById(id)).filter((e) => e && !e.hidden && e.textContent.trim())
      .sort((a, b) => (a.compareDocumentPosition(b) & 4) ? -1 : 1)
      .map((e) => ({ id: e.id, text: e.textContent.replace(/\s+/g, ' ').trim() }));
  });

  assert.ok(shown.length >= 5, 'the panel shows its summary lines, got ' + shown.length);
  assert.equal(shown[0].id, 'statsWeek', 'the first line answers "how much did I watch this week", got ' + JSON.stringify(shown[0]));

  const secs = (text, where) => {
    const h = /(\d+)\s*hr/.exec(text), m = /(\d+)\s*min/.exec(text), s = /(\d+)\s*sec/.exec(text);
    assert.ok(h || m || s, where + ' prints a duration, got ' + JSON.stringify(text));
    return (h ? Number(h[1]) * 3600 : 0) + (m ? Number(m[1]) * 60 : 0) + (s ? Number(s[1]) : 0);
  };
  assert.ok(Math.abs(secs(shown[0].text, 'the first line') - week) <= 60, 'and its figure is this week\'s, got ' + JSON.stringify(shown[0].text) + ' for ' + Math.round(week) + ' s');

  const totalLine = shown.find((l) => l.id === 'statsTotal');
  assert.ok(totalLine, 'the lifetime total is still on the panel, got ' + JSON.stringify(shown.map((l) => l.id)));
  assert.ok(shown.indexOf(totalLine) <= 3, 'and it is one glance below the week, at line ' + (shown.indexOf(totalLine) + 1));
  assert.ok(Math.abs(secs(totalLine.text, 'the lifetime line') - total) <= 60, 'with the same days it always counted, got ' + JSON.stringify(totalLine.text));

  console.log('PASS 9038: the panel opens with this week (' + JSON.stringify(shown.slice(0, 4).map((l) => l.id)) + ')');
});
