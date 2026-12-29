/* Round 8542: the spreadsheet's column sum can land short of its own total row, and now says why.

   The day rows floor their seconds (round 3483, so no row claims more than the card shows) while the
   total row is the card's total. On a history with fractional seconds the two disagree by the fractions
   the floor dropped - at most one second per day row - and a person who sums the column sees a number
   that does not match the stated total and concludes the file is broken rather than floored. No figure
   changes here: the card is the reading and the file is the record. One row states the convention, so a
   discrepancy becomes a documented one.

   The bound is asserted as well as the note: the difference must be at least zero and less than the
   number of day rows. A difference larger than that is not flooring, and the test says so instead of
   passing it. */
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

  // Twelve days, each with a fractional second, so the floors drop twelve fractions.
  const days = {};
  for (let i = 0; i < 12; i++) days[ago(i)] = 600.7;
  const total = Object.keys(days).reduce((a, k) => a + days[k], 0);
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 12, firstDay: a.first, videos: { aaaaaaaaaaa: { secs: a.total, plays: 12, title: 'Alpha' } }, days: a.days, hours: { 20: a.total } }));
  }, { days, total, first: ago(11) });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(600);

  await p.evaluate(() => { window.__blobs = []; const b = document.getElementById('statsCsvBtn'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const csv = await p.evaluate(() => (window.__blobs || [])[0] || '');
  assert.ok(csv.length > 50, 'the spreadsheet button wrote nothing');
  const rows = csv.replace(/^\uFEFF/, '').trim().split('\r\n').map((l) => l.split(','));

  const totalRow = rows.filter((r) => r[0] === 'total')[0];
  const noteRow = rows.filter((r) => r[0] === 'note')[0];
  const dayRows = rows.filter((r) => r[0] === 'day');
  assert.ok(totalRow && noteRow, 'the file has no total or note row: ' + JSON.stringify(rows.slice(0, 3)));
  assert.equal(Number(totalRow[3]), Math.floor(total), 'the total row is not the card\'s total');
  assert.ok(/floored to whole seconds/.test(noteRow[2]) && /total row is the card's total/.test(noteRow[2]), 'the note does not state the convention: ' + JSON.stringify(noteRow));
  assert.equal(dayRows.length, 12, 'the day rows are not all there: ' + dayRows.length);

  const daySum = dayRows.reduce((a, r) => a + Number(r[3]), 0);
  const gap = Math.floor(total) - daySum;
  assert.ok(gap >= 0, 'the day rows add up to more than the total, which flooring cannot do: ' + gap);
  assert.ok(gap < dayRows.length, 'the gap is larger than one second per day row, so it is not flooring: ' + gap + ' over ' + dayRows.length + ' rows');

  console.log('CSVARITH ' + JSON.stringify({ rows: rows.length, total: Number(totalRow[3]), daySum, gap, bound: dayRows.length, note: noteRow[2] }));
  console.log('PASS 8542: the spreadsheet states its own arithmetic, and the gap between its column sum and its total stays inside the flooring bound');
});
