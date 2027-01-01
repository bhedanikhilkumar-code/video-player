const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 40; i++) { const d = new Date(Date.now() - i * 86400000); if (i % 5 === 0) continue; days[dk(d)] = 1200; total += 1200; }
  const seed = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { st: { total, plays: 32, videos: { dQw4w9WgXcQ: { secs: total, plays: 32, title: 'Test video' } }, days, hours: { 20: total } }, lang });
    await boot();
  };
  const read = () => p.evaluate(() => {
    const cal = document.getElementById('statsCal');
    if (!cal) return null;
    const labels = [...cal.querySelectorAll('.stats-cal-wd')];
    const cells = [...cal.querySelectorAll('i')];
    const lab = labels.map((l) => ({ t: l.textContent.trim(), c: l.getBoundingClientRect().top + l.getBoundingClientRect().height / 2 }));
    // the first week column's seven squares, one per weekday row
    const rowTops = cells.slice(0, 7).map((c) => c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2);
    return { count: labels.length, lab, rowTops, cells: cells.length };
  });

  await seed('en');
  const en = await read();
  assert.ok(en && en.cells > 80, 'the watch calendar drew its squares, got ' + (en && en.cells));
  assert.equal(en.count, 7, 'the calendar labels its seven weekday rows, got ' + en.count);
  assert.deepEqual(en.lab.map((l) => l.t), ['M', 'T', 'W', 'T', 'F', 'S', 'S'], 'English rows read Monday first, got ' + JSON.stringify(en.lab.map((l) => l.t)));
  en.lab.forEach((l, i) => {
    assert.ok(Math.abs(l.c - en.rowTops[i]) <= 2, 'label ' + i + ' sits on row ' + i + ' (' + l.c + ' vs ' + en.rowTops[i] + ')');
  });

  await seed('hi');
  const hi = await read();
  assert.equal(hi.count, 7, 'the Hindi calendar labels its seven rows, got ' + hi.count);
  assert.ok(hi.lab.every((l) => l.t && !/^[A-Z]$/.test(l.t)), 'the Hindi labels are Hindi, got ' + JSON.stringify(hi.lab.map((l) => l.t)));
  assert.notDeepEqual(hi.lab.map((l) => l.t), en.lab.map((l) => l.t), 'the labels follow the language');

  console.log('PASS watch calendar names its weekday rows in the card language');
});
