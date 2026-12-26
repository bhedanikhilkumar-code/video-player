// Round 9607 moved this test's expectations, not its subject. The subject is that a video with under a
// second of watching is never written up as a zero-second row. It still holds, and each surface holds it
// by its own rule. The list above the button is a ranking (round 8556's filter, the videos the count in
// 9025 adds up), so a sub-second video is not ranked at all. The saved text file's "Most watched" list is
// a ledger, so it keeps the row and words it "No watching" or by its play count rather than "0 sec"
// (3482's own fix). The spreadsheet writes no video row without a whole second, because its seconds
// column is summed (round 9003). A ranking has nothing to rank a video with no whole second by; a ledger
// records that the video was opened. That distinction is why the surfaces differ, and this test holds
// each to its own rule.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const vids = {
    aaaaaaaaaaa: { secs: 900, plays: 2, title: 'Watched' },
    bbbbbbbbbbb: { secs: 0.4, plays: 1, title: 'Tapped once' },
    ccccccccccc: { secs: 0.4, plays: 0, title: 'Barely started' }
  };
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total: 900.8, plays: 3, firstDay: dk(now), videos: vids, days: { [dk(now)]: 900.8 }, hours: { 21: 900.8 } });
  await p.setViewportSize({ width: 360, height: 900 });
  await boot();
  const out = await p.evaluate(() => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const rows = [].slice.call(document.querySelectorAll('#statsList li')).map((li) => {
      const t = li.querySelector('.stats-li-title'), n = li.querySelector('.stats-li-nums');
      return { title: t ? t.textContent.trim() : '', nums: n ? n.textContent.trim() : '', all: li.textContent.replace(/\s+/g, ' ').trim() };
    });
    window.__blobText = null;
    const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    return { rows, txt: String(window.__blobText || '') };
  });
  const byTitle = (t) => out.rows.find((r) => r.title === t);
  const line = (t) => (out.txt.split('\n').find((l) => /^\d+\. /.test(l) && l.includes(t)) || '');
  assert.equal(out.rows.length, 1, 'only the video with a whole second is ranked, got ' + JSON.stringify(out.rows));
  assert.ok(byTitle('Watched'), 'and it is the one with 15 min, got ' + JSON.stringify(out.rows));
  assert.equal(byTitle('Tapped once'), undefined, 'a video watched for less than a second is not ranked, got ' + JSON.stringify(out.rows));
  assert.equal(byTitle('Barely started'), undefined, 'nor is one barely started, got ' + JSON.stringify(out.rows));
  // The fallback that printed "No watching" on a row is gone with the branches that could reach it
  // (round 9607), so no row of this list can carry it.
  assert.equal(out.rows.filter((r) => /No watching/.test(r.all)).length, 0, 'no row of the ranking says No watching, got ' + JSON.stringify(out.rows));
  assert.equal(out.rows.filter((r) => /0 sec/.test(r.all)).length, 0, 'and no row says 0 sec, got ' + JSON.stringify(out.rows));
  assert.ok(out.txt.length > 40, 'the text file was built');
  // The file is a ledger: the sub-second video keeps its row there, and the row says what the app does
  // know - the play it got - rather than a zero-second figure. That is 3484's own fix, still standing.
  assert.match(line('Tapped once'), /1 play/, 'the saved file keeps the sub-second video, worded by its play count, got "' + line('Tapped once') + '"');
  assert.match(line('Barely started'), /No watching/, 'and the one with no play says No watching rather than 0 sec, got "' + line('Barely started') + '"');
  assert.doesNotMatch(out.txt, /0 sec/, 'the file says 0 sec nowhere, got ' + JSON.stringify(out.txt.split('\n').slice(0, 8)));
  assert.match(line('Watched'), /15 min \u00b7 2 plays/, 'an ordinary video keeps its time and plays in the file, got "' + line('Watched') + '"');
  console.log('PASS a video with under a second of watching is not ranked, and the saved file words its row without a zero-second figure');
});
