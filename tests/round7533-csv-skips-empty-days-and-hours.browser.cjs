const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // One real day (21:00, two hours) and one day and one hour that hold only a fraction of a second.
  // The card's seven day chart and hour chart call those two "No watching".
  const days = { [ago(0)]: 7200.6, [ago(2)]: 0.4 };
  const hours = { 21: 7200.6, 9: 0.4 };
  const run = async () => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { total: 7201, plays: 3, firstDay: ago(2), videos: { dQw4w9WgXcQ: { secs: 7201, plays: 3, title: 'Test video' } }, days, hours });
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

  // Round 7533: the spreadsheet wrote a row for every day key and every hour with a fraction of a
  // second in it, as 0 seconds, while the seven day chart and the hour chart beside it say
  // "No watching" for those days and hours. A row is written only for a day or hour with a whole
  // second now, the same rule the video rows follow (round 3484).
  const csv = await run();
  assert.ok(csv && csv.length, 'the spreadsheet was written, got ' + JSON.stringify(csv));
  const lines = csv.split('\r\n').filter((l) => l.trim());
  assert.match(lines[0], /^type,date_or_video_id/, 'the header is the first row, got ' + JSON.stringify(lines[0]));
  const dayRows = lines.filter((l) => /^day,/.test(l));
  const hourRows = lines.filter((l) => /^hour,/.test(l));
  console.log('csv: ' + lines.length + ' rows | day rows ' + JSON.stringify(dayRows) + ' | hour rows ' + JSON.stringify(hourRows) + ' | header "' + lines[0] + '"');
  assert.deepEqual(dayRows.map((l) => l.split(',')[1]), [ago(0)], 'only the day with watching keeps a row, got ' + JSON.stringify(dayRows));
  assert.deepEqual(hourRows.map((l) => l.split(',')[1]), ['21:00'], 'only the hour with watching keeps a row, got ' + JSON.stringify(hourRows));
  assert.equal(lines.filter((l) => /^(day|hour),/.test(l) && /,0,/.test(l)).length, 0, 'no day or hour row claims zero seconds, got ' + JSON.stringify(lines));
  assert.ok(lines.some((l) => /^video,dQw4w9WgXcQ,/.test(l)), 'the video row is still there, got ' + JSON.stringify(lines));
});
