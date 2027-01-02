// Round 9990 (w15): the stats store kept a per-day row for every day a person had ever watched.
//
// pruneDays() keeps the day totals to the last 100 days, and it deleted only stats.days. The per-video rows
// (stats.vday, round 9935) and the per-hour rows (stats.hday, round 9936) were never pruned, so a device two years in
// carried 730 days of detail for days the card can no longer name. Measured on the shape this store writes: 92 KB at
// the intended 100-day window, 237 KB after a year at eight videos a day, 386 KB after two years at twenty.
//
// Row 1 is the growth: a store with 400 days of watching must leave the boot with detail for no more than the 100 days
// its day totals cover.
// Row 2 is the control: today's per-video row has to survive the prune, or the fix would be a deletion rather than a
// window.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const dayKey = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

harness(async ({ p, boot }) => {
  const seeded = await p.evaluate((dayKeys) => {
    const st = { total: 0, plays: 0, days: {}, hours: {}, videos: {}, vday: {}, hday: {}, firstDay: dayKeys[dayKeys.length - 1] };
    dayKeys.forEach((k, i) => {
      st.days[k] = 600;
      st.total += 600;
      st.plays += 1;
      st.videos['v' + i] = { secs: 600, plays: 1, title: 'Video ' + i };
      st.vday[k] = { ['v' + i]: { secs: 600, plays: 1 } };
      st.hday[k] = { 20: 600 };
    });
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(st));
    return dayKeys.length;
  }, Array.from({ length: 400 }, (_, i) => dayKey(i)));
  assert.strictEqual(seeded, 400, 'the fixture did not seed 400 days');

  await boot();
  // A save is what writes the store, and the app saves on a ten-second throttle or when the page goes away. Two seconds
  // of watching then a pagehide is the same write a person's tab does when they close it, without waiting out the
  // throttle.
  await p.evaluate(() => { if (typeof window.__vpStatsAdd8825 === 'function') window.__vpStatsAdd8825(2); });
  await p.evaluate(() => { window.dispatchEvent(new Event('pagehide')); });
  await p.waitForTimeout(600);

  const after = await p.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('vp-stats.v1') || '{}');
    const keys = (o) => Object.keys(o || {}).sort();
    const today = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
    return { days: keys(st.days).length, vday: keys(st.vday).length, hday: keys(st.hday).length,
             oldestVday: keys(st.vday)[0], newestVday: keys(st.vday)[keys(st.vday).length - 1], today,
             todayRow: !!(st.vday && st.vday[today]), bytes: JSON.stringify(st).length };
  });

  // Row 1: no more than the window the day totals cover.
  assert.ok(after.days <= 100, 'the day totals were not the 100-day window: ' + after.days);
  assert.ok(after.vday <= 100, 'the store left the boot with ' + after.vday + ' days of per-video rows against ' + after.days + ' day totals: the detail outlives the window');
  assert.ok(after.hday <= 100, 'the store left the boot with ' + after.hday + ' days of per-hour rows against ' + after.days + ' day totals: the detail outlives the window');

  // Row 2: today's row survives, so this is a window and not a deletion.
  assert.ok(after.todayRow, 'today has no per-video row after the prune: ' + JSON.stringify(after));

  console.log('PASS round9990: 400 days of watching leave ' + after.vday + ' days of per-video rows and ' + after.hday + ' of per-hour rows against ' + after.days + ' day totals, today kept, store ' + Math.round(after.bytes / 1024) + ' KB');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
