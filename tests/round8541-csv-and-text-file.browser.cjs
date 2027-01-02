/* Round 8541: the spreadsheet and the saved text file against the card, and what happens when a save fails.

   The CSV is the surface a person opens in a spreadsheet and reasons from, so a wrong number there
   stops being a display bug and becomes someone's own analysis being wrong. Three things are asserted
   beyond the figures: the total row carries the card's total, the total row names the day the day rows
   start - a CSV with no denominator is a claim without one - and the day, hour and video rows agree
   with the card's own rules (whole seconds, no row for a day or hour the card calls "No watching").
   Then the refusal: a save that fails quietly leaves the person believing they have the file, so a
   throwing createObjectURL must produce the failure sentence and never the success one.

   The saved text file gets the same treatment in one respect: it must carry the window notes the card
   prints, because those notes are what make its figures readable later. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return dk(d); };
  await p.clock.install({ time: new Date(at) });
  await p.addInitScript(() => {
    window.__blobs = [];
    const B = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobs.push(parts.join('')); } catch (e) {} return new B(parts, opts); };
    window.Blob.prototype = B.prototype;
  });

  const days = {};
  for (let i = 0; i < 100; i += 3) days[ago(i)] = 600;
  for (let i = 102; i < 120; i += 3) days[ago(i)] = 3600;
  const keptDays = Object.keys(days).filter((k) => k >= ago(99)).sort();
  const total = Object.keys(days).reduce((a, k) => a + days[k], 0);
  const videos = { aaaaaaaaaaa: { secs: 12000, plays: 10, title: 'Alpha' }, bbbbbbbbbbb: { secs: 9000, plays: 8, title: 'Beta' } };

  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: 15, weekGoalMin: 180, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 24, firstDay: a.first, videos: a.videos, days: a.days, hours: { 20: 12000, 8: 9000 } }));
  }, { days, videos, total, first: ago(119) });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(700);

  // The CSV.
  await p.evaluate(() => { window.__blobs = []; const b = document.getElementById('statsCsvBtn'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const csv = await p.evaluate(() => (window.__blobs || [])[0] || '');
  assert.ok(csv.length > 50, 'the spreadsheet button wrote nothing');
  const rows = csv.replace(/^\uFEFF/, '').trim().split('\r\n').map((l) => l.split(','));
  assert.deepEqual(rows[0], ['type', 'date_or_video_id', 'title', 'seconds_watched', 'plays', 'link'], 'the header changed: ' + JSON.stringify(rows[0]));
  const byType = (t) => rows.filter((r) => r[0] === t);
  const totalRow = byType('total')[0];
  assert.ok(totalRow, 'the file has no total row');
  assert.equal(Number(totalRow[3]), Math.floor(total), 'the total row does not carry the card\'s total: ' + totalRow[3] + ' vs ' + total);
  assert.ok(/day rows from/.test(totalRow[2]), 'the total row does not name where the day rows start, so the file has no denominator: ' + JSON.stringify(totalRow));
  const dayRows = byType('day');
  assert.equal(dayRows.length, keptDays.length, 'the day rows do not cover the kept days: ' + dayRows.length + ' vs ' + keptDays.length);
  const daySum = dayRows.reduce((a, r) => a + Number(r[3]), 0);
  assert.equal(daySum, keptDays.reduce((a, k) => a + days[k], 0), 'the day rows do not add up to the kept days');
  for (const r of dayRows) assert.equal(Number(r[3]), Math.floor(days[r[1]]), 'a day row disagrees with the stored seconds: ' + JSON.stringify(r));
  const hourRows = byType('hour');
  assert.deepEqual(hourRows.map((r) => r[1]), ['08:00', '20:00'], 'the hour rows are not in clock order: ' + JSON.stringify(hourRows.map((r) => r[1])));
  const videoRows = byType('video');
  assert.deepEqual(videoRows.map((r) => r[2]), ['Alpha', 'Beta'], 'the video rows are not the card\'s order: ' + JSON.stringify(videoRows.map((r) => r[2])));
  const sumCheck = videoRows.reduce((a, r) => a + Number(r[3]), 0);
  assert.equal(sumCheck, 21000, 'the video rows do not carry their seconds: ' + sumCheck);

  // The refusal: a save that cannot start the download must say so.
  await p.evaluate(() => {
    window.__toasts = [];
    const t = document.getElementById('vpToast'); if (t) { t.click(); t.textContent = ''; }
    URL.createObjectURL = () => { throw new Error('refused'); };
    const seen = [];
    new MutationObserver(() => { const el = document.getElementById('vpToast'); const s = el ? el.textContent.trim() : ''; if (s && seen[seen.length - 1] !== s) seen.push(s); window.__toasts = seen; }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await p.evaluate(() => { const b = document.getElementById('statsCsvBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const refused = await p.evaluate(() => window.__toasts || []);
  assert.ok(!refused.some((t) => /saved as a spreadsheet/.test(t)), 'the app claimed the spreadsheet was saved when the download could not start: ' + JSON.stringify(refused));
  assert.ok(refused.some((t) => /Could not save the file/.test(t)), 'the app said nothing true about the failed save: ' + JSON.stringify(refused));

  // The saved text file carries the card's window notes.
  await p.evaluate(() => { window.__blobs = []; const t = document.getElementById('vpToast'); if (t) { t.click(); t.textContent = ''; } const b = document.getElementById('statsTxtBtn'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const txt = await p.evaluate(() => (window.__blobs || [])[0] || '');
  assert.ok(txt.length > 50, 'the text file button wrote nothing');
  assert.ok(/in the last 100 days/.test(txt), 'the saved file dropped the window note the card prints: ' + txt.slice(0, 300));
  assert.ok(/Total watched: 11 hr 40 min/.test(txt), 'the saved file does not carry the card\'s total: ' + txt.split('\n')[1]);
  assert.ok(/By month:/.test(txt), 'the saved file has no month section: ' + txt.slice(0, 400));

  console.log('FILES ' + JSON.stringify({ csvRows: rows.length, dayRows: dayRows.length, hourRows: hourRows.length, videoRows: videoRows.length, refused }));
  console.log('PASS 8541: the spreadsheet and the saved file carry the card\'s figures and its denominators, and a save that cannot start says so');
});
