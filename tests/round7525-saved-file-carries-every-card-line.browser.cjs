const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  const today = ago(0);
  await p.evaluate((s) => {
    const days = {}; days[s.t0] = 900; days[s.t1] = 600; days[s.t3] = 1200;
    const vids = { aaa: { secs: 1500, plays: 3, title: 'First video' }, bbb: { secs: 1200, plays: 2, title: 'Second video' } };
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 2700, plays: 5, firstDay: s.t3, videos: vids, days: days, hours: { 9: 300, 14: 600, 20: 1800 } }));
    localStorage.setItem('vp-chanmap.v1', JSON.stringify({ aaa: 'Channel One', bbb: 'Channel Two' }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ aaa: ['howto'], bbb: ['music'] }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ t: 'a', done: true }, { t: 'b', done: true }, { t: 'c', done: false }, { t: 'd', done: true }] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15, weekGoalMin: 60 }));
  }, { t0: today, t1: ago(1), t3: ago(3) });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);

  const captured = await p.evaluate(() => {
    window.__captured7525 = null;
    const OrigBlob = window.Blob;
    window.Blob = function (parts, opts) { try { window.__captured7525 = parts.join(''); } catch (e) {} return new OrigBlob(parts, opts); };
    const btn = document.getElementById('statsTxtBtn');
    if (!btn) return null;
    btn.click();
    return window.__captured7525;
  });
  assert.ok(captured, 'the text file was built, got ' + JSON.stringify(captured && captured.slice(0, 80)));
  const file = captured.replace(/\r\n/g, '\n');

  const card = await p.evaluate(() => {
    const out = [];
    ['statsTotal', 'statsToday', 'statsYest', 'statsWeek', 'statsMonth', 'statsMonthCmp', 'statsLastMonth', 'statsPerPlay', 'statsBest', 'statsAvg', 'statsWend', 'statsSince', 'statsHoursSum', 'statsPeakHour', 'statsInsight', 'statsTopChan', 'goalStatus', 'wgoalStatus'].forEach((id) => {
      const e = document.getElementById(id);
      if (e && !e.hidden && e.textContent.trim()) out.push([id, e.textContent.replace(/\s+/g, ' ').trim()]);
    });
    return out;
  });
  assert.ok(card.length >= 12, 'the card shows most of its lines for this fixture, got ' + card.length);

  // Round 7525: the saved text file is built by copying the card's own lines, so every line the card
  // shows must appear in the file. Three rounds (3404, 3422, 3443/3452) each fixed a line that the
  // file was missing; this holds the whole set together instead of one line at a time.
  // The total line is the one the file builds itself rather than copying: the card prints
  // "45 min watched" and the file needs a label, "Total watched: 45 min". Its figures still have to
  // agree, so it is checked by its numbers rather than by its wording.
  const totalCard = (card.find(([id]) => id === 'statsTotal') || [])[1] || '';
  assert.match(file, /^Total watched: 45 min \u00b7 5 plays \u00b7 2 videos$/m, 'the file\'s total carries the card\'s figures, got ' + JSON.stringify(file.split('\n')[1]));
  assert.match(totalCard, /45 min watched/, 'sanity: the card prints the same total, got ' + JSON.stringify(totalCard));
  const missing = card.filter(([id, text]) => id !== 'statsTotal' && file.indexOf(text) === -1);
  assert.deepEqual(missing, [], 'every card line is in the saved file, missing ' + JSON.stringify(missing));
});
