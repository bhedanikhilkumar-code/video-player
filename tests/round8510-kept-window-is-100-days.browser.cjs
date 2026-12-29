const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Round 8510: every line that names the kept window says "the last 100 days", but pruneDays() kept
  // the cut day plus the 100 days after it - 101 calendar days - so a long history read "101 days
  // with watching in the last 100 days" on the since line. Round 3480 pinned that count to the window
  // it names and was red from the day the cut day was counted. The window is exactly 100 days now,
  // today included, so the count and the sentence cover the same days.
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => { const d = new Date('2027-05-15T12:00:00'); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return dk(d); };
  const seed = (days, firstDay) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 5, firstDay: s.firstDay, videos: { aaaaaaaaaaa: { secs: s.total, plays: 5, title: 'A' } }, days: s.days, hours: { 21: 600 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { days, firstDay, total: Object.keys(days).reduce((a, k) => a + days[k], 0) });
  const read = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 350));
      const el = document.getElementById('statsSince');
      const orig = URL.createObjectURL;
      URL.createObjectURL = function (bl) { try { const fr = new FileReader(); fr.onload = function () { window.__t = String(fr.result); }; fr.readAsText(bl); } catch (e) {} return 'blob:t'; };
      window.__t = null; document.getElementById('statsCsvBtn').click();
      await new Promise((r) => setTimeout(r, 450));
      URL.createObjectURL = orig;
      const rows = String(window.__t || '').split('\n').filter((l) => /^day,/.test(l));
      return { since: el && !el.hidden ? el.textContent.replace(/\s+/g, ' ').trim() : '(hidden)', kept: rows };
    });
  };

  // A history far older than the kept window.
  const long = {}; for (let i = 0; i < 120; i++) long[ago(i)] = 600;
  await seed(long, ago(119));
  const cut = await read();
  assert.equal(cut.kept.length, 100, 'the saved file lists the last 100 days, got ' + cut.kept.length);
  assert.match(cut.kept[0], new RegExp(',' + ago(99) + ','), 'the oldest kept day is 99 days back, got ' + JSON.stringify(cut.kept[0]));
  assert.match(cut.since, /100 days with watching in the last 100 days/, 'the count fits the window it names, got ' + JSON.stringify(cut.since));

  // A history that fills the window exactly dropped nothing, so it claims no window.
  const full = {}; for (let i = 0; i < 100; i++) full[ago(i)] = 600;
  await seed(full, ago(99));
  const exact = await read();
  assert.equal(exact.kept.length, 100, 'a full window keeps all 100 days, got ' + exact.kept.length);
  assert.match(exact.since, /100 days with watching$/, 'a full window needs no note, got ' + JSON.stringify(exact.since));
  console.log('PASS the kept window is the last 100 days, and the since count fits it');
});
