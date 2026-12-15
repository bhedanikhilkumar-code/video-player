const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // One video watched for two hours and one opened and closed inside half a second. The saved text
  // file calls the second one "No watching" rather than printing a zero (round 3484), and the day and
  // hour rows are dropped on the same rule (round 7533).
  const watched = 'dQw4w9WgXcQ';
  const barely = 'aaaaaaaaaaa';
  const videos = {
    [watched]: { secs: 7201, plays: 3, title: 'Test video' },
    [barely]: { secs: 0.4, plays: 1, title: 'Barely started' },
  };
  const run = async () => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { total: 7201.4, plays: 4, firstDay: ago(2), videos, days: { [ago(0)]: 7201.4 }, hours: { 21: 7201.4 } });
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

  // Round 9003: round 7533 stopped the spreadsheet writing a row for a day or an hour with no whole
  // second, and its header said the video rows already followed that rule from round 3484. They did
  // not: 3484 changed the saved text file's wording to "No watching", and the spreadsheet kept a row
  // for a video opened and closed inside a second, with 0 in the seconds column beside a link. A
  // spreadsheet that summed the video column counted videos the card's own list leaves out.
  const csv = await run();
  assert.ok(csv && csv.length, 'the spreadsheet was written, got ' + JSON.stringify(csv));
  const lines = csv.split('\r\n').filter((l) => l.trim());
  assert.match(lines[0], /^type,date_or_video_id/, 'the header is the first row, got ' + JSON.stringify(lines[0]));
  const videoRows = lines.filter((l) => /^video,/.test(l));
  console.log('csv rows: ' + JSON.stringify(lines));
  assert.deepEqual(videoRows.map((l) => l.split(',')[1]), [watched], 'only the video with a whole second keeps a row, got ' + JSON.stringify(videoRows));
  assert.equal(lines.filter((l) => /^video,/.test(l) && l.split(',')[3] === '0').length, 0, 'no video row claims zero seconds, got ' + JSON.stringify(lines));
  assert.ok(!lines.some((l) => l.indexOf(barely) !== -1), 'the video with no whole second is nowhere in the file, got ' + JSON.stringify(lines));
  const totalRow = lines.filter((l) => /^total,/.test(l));
  assert.equal(totalRow.length, 1, 'the total row is still there, got ' + JSON.stringify(lines));
  assert.equal(totalRow[0].split(',')[3], '7201', 'the total row still carries the card\'s floored total, got ' + JSON.stringify(totalRow[0]));
});
