// Round 8504: the saved spreadsheet had no row for the total the card prints, and its day rows cover
// only the days the device still keeps (pruneDays drops anything older than 100 days). A spreadsheet
// that added the day rows up came to less than the app's own total with nothing inside the file to
// explain the gap. One "total" row now carries the card's total and names the day the day rows start,
// so the difference is stated in the file rather than left to the reader.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  const run = async (seed) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, seed);
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    return p.evaluate(async () => {
      window.__csvText = null;
      const origCreate = URL.createObjectURL;
      URL.createObjectURL = function (b) { try { const fr = new FileReader(); fr.onload = function () { window.__csvText = String(fr.result); }; fr.readAsText(b); } catch (e) {} return 'blob:test'; };
      const b = document.getElementById('statsCsvBtn'); if (b) b.click();
      await new Promise((r) => setTimeout(r, 500));
      URL.createObjectURL = origCreate;
      return window.__csvText;
    });
  };
  const rowsOf = (csv) => csv.split('\r\n').filter((l) => l.trim()).map((l) => l.split(','));
  const daySum = (rows) => rows.filter((r) => r[0] === 'day').reduce((a, r) => a + Number(r[3]), 0);

  // Every day still on the device: the total row matches the sum of the day rows and names their start.
  const kept = await run({ total: 7800, plays: 6, firstDay: ago(5), videos: { dQw4w9WgXcQ: { secs: 7800, plays: 6, title: 'Test video' } },
    days: { [ago(0)]: 2400, [ago(1)]: 1800, [ago(2)]: 3000, [ago(5)]: 600 }, hours: { 21: 7800 } });
  assert.ok(kept, 'the spreadsheet was written');
  const kRows = rowsOf(kept);
  assert.match(kept.split('\r\n')[0], /^type,date_or_video_id/, 'the header is still the first row');
  const kTotal = kRows.find((r) => r[0] === 'total');
  assert.ok(kTotal, 'the file carries a total row, got ' + JSON.stringify(kRows.map((r) => r[0])));
  assert.equal(Number(kTotal[3]), 7800, 'the total row is the card\'s own total, got ' + JSON.stringify(kTotal));
  assert.equal(Number(kTotal[4]), 6, 'and its play count, got ' + JSON.stringify(kTotal));
  // Round 8734: the gap is stated in the note row now, not in the total row's date column - a column holds one kind of
  // value, so the total row's date cell is empty. The intent this pin protects is unchanged: the file says where the day
  // rows start, so a spreadsheet that adds them up can tell why it falls short of the total.
  assert.equal(kTotal[1], '', 'the total row leaves the date column empty, got ' + JSON.stringify(kTotal));
  const kNote = kRows.find((r) => r[0] === 'note');
  assert.ok(kNote, 'the file carries a note row');
  assert.match(kNote[2], /day rows from/, 'the note row names where the day rows start, got ' + JSON.stringify(kNote));
  assert.equal(daySum(kRows), 7800, 'here the day rows add up to it, got ' + JSON.stringify(kRows.filter((r) => r[0] === 'day')));

  // A device whose older days were pruned: the total row still carries the card's total, and the
  // title says which day the day rows start, so the gap between the two is explained in the file.
  const pruned = await run({ total: 9000, plays: 9, firstDay: ago(150), videos: { dQw4w9WgXcQ: { secs: 9000, plays: 9, title: 'Test video' } },
    days: { [ago(0)]: 2400 }, hours: { 21: 2400 } });
  const pRows = rowsOf(pruned);
  const pTotal = pRows.find((r) => r[0] === 'total');
  assert.ok(pTotal, 'the pruned device gets a total row too');
  assert.equal(Number(pTotal[3]), 9000, 'carrying the card\'s total, not the day rows\' sum, got ' + JSON.stringify(pTotal));
  assert.equal(daySum(pRows), 2400, 'while its day rows only hold the day still on the device, got ' + JSON.stringify(pRows.filter((r) => r[0] === 'day')));
  assert.equal(pTotal[1], '', 'the pruned file\'s total row leaves the date column empty, got ' + JSON.stringify(pTotal));
  const pNote = pRows.find((r) => r[0] === 'note');
  assert.ok(pNote, 'the pruned file carries a note row');
  assert.match(pNote[2], /day rows from/, 'and the note row names where those day rows start, got ' + JSON.stringify(pNote));
  console.log('PASS the spreadsheet carries the card\'s total and names where its day rows start');
});
