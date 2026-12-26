const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-16T20:30:00Z') });
  await p.setViewportSize({ width: 390, height: 1200 });
  await p.evaluate(() => {
    const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3500, plays: 5, firstDay: '2027-05-01', videos: {
      aaaaaaaaaaa: { secs: 2000, plays: 3, title: 'Named one' },
      bbbbbbbbbbb: { secs: 1500, plays: 2, title: '' }
    }, days: { [dk(new Date())]: 3500 }, hours: { 20: 3500 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15 }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 450));
    const list = Array.from(document.querySelectorAll('#statsList li')).map((li) => li.textContent.replace(/\s+/g, ' ').trim());
    window.__blobText = null; const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsCsvBtn').click();
    return { list, csv: (window.__blobText || '').split('\r\n') };
  });

  // Round 7649: the card names a video with no stored title ("Video bbbbbbbbbbb"), while the
  // spreadsheet wrote an empty title cell for it - the same row in two places, one of them blank.
  console.log('card list: ' + JSON.stringify(out.list));
  console.log('csv rows: ' + JSON.stringify(out.csv));
  assert.ok(out.list.some((r) => /^Video bbbbbbbbbbb/.test(r)), 'the card names the untitled video, got ' + JSON.stringify(out.list));
  const row = out.csv.find((r) => r.indexOf('video,bbbbbbbbbbb,') === 0);
  assert.ok(row, 'the spreadsheet has the row, got ' + JSON.stringify(out.csv));
  assert.match(row, /^video,bbbbbbbbbbb,Video bbbbbbbbbbb,1500,2,/, 'the spreadsheet names it too, got ' + JSON.stringify(row));
});
