// Round 9034: the third reader of the same days - the two files the card can save. Round 9003 took
// the spreadsheet's video rows onto the whole-second rule; this holds both exports to the days they
// name and to each other, the way rounds 9032 and 9033 hold the panel and the cards.
// Every figure is parsed and compared in seconds, so a reworded heading does not touch this test.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  const days = {};
  for (let i = 0; i < 96; i++) days[dk(back(i))] = i === 3 ? 0.4 : (i % 5 === 0 ? 3600 : 600);
  const hours = { 8: 1200, 9: 1200, 20: 3000 };
  const videos = { aaaaaaaaaaa: { secs: 6000.7, plays: 7, title: 'Alpha' }, bbbbbbbbbbb: { secs: 0.4, plays: 2, title: 'Beta' } };
  const total = Object.values(days).reduce((a, b) => a + b, 0);
  const plays = 9;

  await p.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
  }, { total, plays, firstDay: dk(back(95)), days, hours, videos });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(700);

  const grab = async (id) => p.evaluate((i) => {
    window.__blobText = null;
    const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById(i).click();
    window.Blob = OB;
    return window.__blobText;
  }, id);

  const csv = await grab('statsCsvBtn');
  assert.ok(csv && csv.length > 40, 'the spreadsheet was built, got ' + JSON.stringify(csv && csv.slice(0, 60)));
  const rows = csv.replace(/^\uFEFF/, '').trim().split('\r\n').map((l) => l.split(','));
  const byType = (t) => rows.filter((r) => r[0] === t);
  const dayRows = byType('day'), hourRows = byType('hour'), videoRows = byType('video'), totalRow = byType('total')[0];
  assert.ok(dayRows.length && hourRows.length && videoRows.length && totalRow, 'the file carries day, hour, video and total rows, got ' + JSON.stringify(rows.map((r) => r[0])));

  const wantDays = Object.keys(days).filter((k) => Math.floor(days[k]) > 0);
  assert.deepEqual(dayRows.map((r) => r[1]).sort(), wantDays.sort(), 'the spreadsheet carries one row per day holding a whole second');
  dayRows.forEach((r) => assert.equal(Number(r[3]), Math.floor(days[r[1]]), 'the day row for ' + r[1] + ' is the day it names'));
  const wantHours = Object.keys(hours).filter((h) => Math.floor(hours[h]) > 0).map((h) => String(h).padStart(2, '0') + ':00');
  assert.deepEqual(hourRows.map((r) => r[1]).sort(), wantHours.sort(), 'the spreadsheet carries one row per hour holding a whole second');
  hourRows.forEach((r) => assert.equal(Number(r[3]), Math.floor(hours[Number(r[1].slice(0, 2))]), 'the hour row for ' + r[1] + ' is the hour it names'));
  const wantVideos = Object.keys(videos).filter((k) => Math.floor(videos[k].secs) > 0);
  assert.deepEqual(videoRows.map((r) => r[1]).sort(), wantVideos.sort(), 'the spreadsheet carries one row per video holding a whole second');
  videoRows.forEach((r) => assert.equal(Number(r[3]), Math.floor(videos[r[1]].secs), 'the video row for ' + r[1] + ' is the video it names'));

  // Round 8542's convention: the day rows floor, the total row is the card's total, so the column can
  // come up to one second per day row short - and no more.
  const daySum = dayRows.reduce((a, r) => a + Number(r[3]), 0);
  assert.ok(Number(totalRow[3]) >= daySum && Number(totalRow[3]) - daySum <= dayRows.length,
    'the total row is the card\'s total and the day rows floor: total ' + totalRow[3] + ' against day rows ' + daySum + ' over ' + dayRows.length + ' days');
  assert.ok(Math.abs(Number(totalRow[3]) - Math.floor(total)) <= 1, 'the total row against the seeded total, got ' + totalRow[3] + ' for ' + total);
  assert.equal(Number(totalRow[4]), plays, 'the total row\'s play count against the seeded plays');
  const videoPlays = videoRows.reduce((a, r) => a + Number(r[4]), 0);
  assert.ok(videoPlays <= plays, 'the video rows never claim more plays than the total, got ' + videoPlays + ' of ' + plays);

  const text = await grab('statsTxtBtn');
  assert.ok(text && text.length > 40, 'the saved text file was built');
  const totalLine = text.split('\n').find((l) => /Total watched/.test(l));
  assert.ok(totalLine, 'the text file states its total, got ' + JSON.stringify(text.split('\n').slice(0, 3)));
  const h = /(\d+)\s*hr/.exec(totalLine), m = /(\d+)\s*min/.exec(totalLine), s = /(\d+)\s*sec/.exec(totalLine);
  const textTotal = (h ? Number(h[1]) * 3600 : 0) + (m ? Number(m[1]) * 60 : 0) + (s ? Number(s[1]) : 0);
  assert.ok(Math.abs(textTotal - total) <= 60, 'the text file total against the seeded days, got ' + textTotal + ' for ' + Math.round(total));

  console.log('PASS 9034: both exports carry the days they name (' + JSON.stringify({ dayRows: dayRows.length, hourRows: hourRows.length, videoRows: videoRows.length, totalRow: totalRow[3] }) + ')');
});
