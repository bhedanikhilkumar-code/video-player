const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // The device keeps the last 100 days of day totals, and pruneDays() drops only the days before
  // that window - so the oldest day it keeps is still on the device and appears in the CSV. The since
  // line counted only the days after it.
  // Round 8510: the window is exactly 100 days now (today back to 99 days ago), so the boundary day
  // this fixture pins moved from 4 February to 5 February. The test's point is unchanged: the oldest
  // day the device keeps is counted, and a device whose only watched day is that one still says so.
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  const cut = '2027-02-05';
  const days = { '2027-02-05': 600, '2027-05-14': 300 };
  const seed = (d, firstDay) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 2, firstDay: s.firstDay, videos: { aaaaaaaaaaa: { secs: s.total, plays: 2, title: 'A' } }, days: s.days, hours: { 20: s.total } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { days: d, firstDay, total: 900 });
  const read = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 350));
      const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; };
      let csv = '';
      const orig = URL.createObjectURL;
      URL.createObjectURL = function (bl) { try { const fr = new FileReader(); fr.onload = function () { window.__t = String(fr.result); }; fr.readAsText(bl); } catch (e) {} return 'blob:t'; };
      window.__t = null; document.getElementById('statsCsvBtn').click();
      await new Promise((r) => setTimeout(r, 450));
      URL.createObjectURL = orig;
      csv = String(window.__t || '');
      return { since: g('statsSince'), csv };
    });
  };

  await seed(days, cut);
  const out = await read();
  const csvDays = out.csv.split('\n').filter((l) => /^day,/.test(l));
  console.log('since line "' + out.since + '" | csv day rows ' + JSON.stringify(csvDays));
  assert.equal(csvDays.length, 2, 'the CSV lists both kept days, got ' + JSON.stringify(csvDays));
  assert.match(out.since, /2 days with watching/, 'the since line counts the same two days, got ' + JSON.stringify(out.since));
  assert.ok(!/in the last 100 days/.test(out.since), 'and the whole kept history is inside the window, got ' + JSON.stringify(out.since));

  // A device whose only watched day is the cut day still has watching to report.
  await seed({ '2027-02-05': 600 }, cut);
  const one = await read();
  console.log('only the cut day watched: since line "' + one.since + '"');
  assert.ok(one.since !== '(hidden)', 'the since line is shown when the cut day is the only watched day');
  assert.match(one.since, /1 day with watching/, 'and it counts that day, got ' + JSON.stringify(one.since));
});
