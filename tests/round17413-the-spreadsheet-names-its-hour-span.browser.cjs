// Round 17413 (lane w30): the spreadsheet says which span its hour rows cover.
//
// The card keeps day totals to the last 100 days (pruneDays drops older days and their per-day detail) while the
// hour profile is all-time. That is right on the card, and it makes the two kinds of row in the spreadsheet add up
// to different numbers - measured here: day rows 120 s, hour rows 720 s in one file. The note row already said
// where the day rows start; it now says the hour rows cover all your history too, so a spreadsheet adding either
// set knows what it added.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const fs = require('node:fs');

harness(async ({ p, boot }) => {
  await p.evaluate(() => {
    const key = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const old = key(-200), today = key(0);
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({
      total: 720, plays: 6, videos: { dQw4w9WgXcQ: { secs: 720, plays: 6, title: 'fixture video' } },
      days: { [old]: 600, [today]: 120 }, hours: { 5: 720 },
      vday: { [old]: { dQw4w9WgXcQ: { secs: 600, plays: 3 } }, [today]: { dQw4w9WgXcQ: { secs: 120, plays: 3 } } },
      hday: { [old]: { 5: 600 }, [today]: { 5: 120 } }, firstDay: old,
    }));
  });
  await boot();
  await p.waitForTimeout(1600);

  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.locator('#statsCsvBtn').click({ timeout: 15000 })]);
  const tmp = '/tmp/w30-csvspan-' + process.pid + '.csv';
  await dl.saveAs(tmp);
  const csv = fs.readFileSync(tmp, 'utf8');
  const rows = csv.split(/\r?\n/).filter(Boolean).map((line) => line.split(','));
  const dayRows = rows.filter((r) => r[0] === 'day');
  const hourRows = rows.filter((r) => r[0] === 'hour');
  const note = (rows.find((r) => r[0] === 'note') || []).join(',');
  const sum = (list) => list.reduce((n, r) => n + Number(r[3] || 0), 0);

  assert.ok(dayRows.length >= 1 && hourRows.length >= 1, 'premise: the file carries both day and hour rows: ' + csv.slice(0, 200));
  assert.notStrictEqual(sum(hourRows), sum(dayRows),
    'premise: this seed is meant to have hour rows covering more than the day rows: days ' + sum(dayRows) + ', hours ' + sum(hourRows));
  assert.match(note, /hour rows cover all your history/i,
    'the note does not say which span the hour rows cover, while the day rows and the hour rows add up to different numbers: ' + note);
  assert.match(note, /last 100 days/i, 'the note does not name the day rows\' window: ' + note);
  console.log('GREEN the-spreadsheet-names-its-hour-span', JSON.stringify({ days: sum(dayRows), hours: sum(hourRows), note: note.slice(0, 200) }));
});
