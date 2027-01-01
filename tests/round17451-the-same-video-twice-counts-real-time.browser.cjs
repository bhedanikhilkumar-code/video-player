// Round 17398 (lane w30): the stats count the time a person really spent, and the hour badge turns on at an hour.
//
// Two claims on the same card. Watching one video twice adds the second watch's real time, not the whole video
// again - measured here: 11.9 s then 23.8 s with plays 1 then 2, and the card said "23 sec watched · 2 YouTube
// plays". And "One hour" is earned at an hour: 3600 s earns it, 3599 s does not.
//
// The player below runs its clock with real time and answers the app's play/state handshake - a player whose clock
// stands still counts nothing at all, which is what the first attempt measured.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

harness(async ({ p, boot }) => {
  const seed = (total) => p.evaluate((total) => {
    const key = (off) => { const d = new Date(); d.setDate(d.getDate() - off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const d1 = key(1);
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({
      total, plays: 3, videos: { dQw4w9WgXcQ: { secs: total, plays: 3, title: 'fixture video' } },
      days: { [d1]: total }, hours: { 5: total }, vday: { [d1]: { dQw4w9WgXcQ: { secs: total, plays: 3 } } },
      hday: { [d1]: { 5: total } }, firstDay: d1,
    }));
  }, total);
  const hourBadge = () => p.evaluate(() => {
    const c = [...document.querySelectorAll('.badge-chip')].find((x) => /^One hour\b/.test(x.getAttribute('title') || ''));
    return c ? c.classList.contains('on') : null;
  });

  await seed(3600);
  await boot();
  await p.waitForTimeout(1500);
  assert.strictEqual(await hourBadge(), true, 'an hour of watching (3600 s) did not earn the One hour badge');

  await seed(3599);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1600);
  assert.strictEqual(await hourBadge(), false, 'the One hour badge was earned before a whole hour (3599 s)');

  // A clean card, then the same video twice.
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);
  await require('./fixture-playing-video.cjs')({ p, duration: 600, id: 'dQw4w9WgXcQ' });
  const snap = () => p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('vp-stats.v1') || 'null');
    const el = document.getElementById('statsTotal');
    return { total: s ? s.total : null, plays: s ? s.plays : null, line: el && !el.hidden ? (el.textContent || '').trim() : '' };
  });
  await p.waitForTimeout(12000);
  await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const first = await snap();
  await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
  await p.waitForTimeout(12000);
  await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const second = await snap();

  assert.ok(first.total > 5, 'premise: the first watch counted some time: ' + JSON.stringify(first));
  assert.strictEqual(first.plays, 1, 'premise: one play after the first watch: ' + JSON.stringify(first));
  const added = second.total - first.total;
  assert.ok(added > 5 && added < 20,
    'the second watch of the same video added ' + Math.round(added) + ' s for about twelve seconds of watching: ' + JSON.stringify(second));
  assert.strictEqual(second.plays, 2, 'the second watch did not count as a play: ' + JSON.stringify(second));
  const said = (second.line.match(/^(\d+)\s*sec/) || [])[1];
  assert.ok(said !== undefined && Math.abs(Number(said) - Math.round(second.total)) <= 1,
    'the card and the store disagree: line "' + second.line + '" against a store total of ' + Math.round(second.total) + ' s');
  console.log('GREEN the-same-video-twice-counts-real-time', JSON.stringify({ first: first.total, second: second.total, line: second.line }));
});
