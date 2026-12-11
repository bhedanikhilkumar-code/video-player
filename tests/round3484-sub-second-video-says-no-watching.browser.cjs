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
    return { rows, txt: window.__blobText };
  });
  const byTitle = (t) => out.rows.find((r) => r.title === t);
  const tapped = byTitle('Tapped once'), barely = byTitle('Barely started');
  assert.ok(tapped && barely, 'both short videos are listed, got ' + JSON.stringify(out.rows));
  assert.doesNotMatch(tapped.all, /0 sec/, 'a video watched for less than a second does not say 0 sec on the card, got "' + tapped.all + '"');
  assert.match(tapped.nums, /1 play/, 'it still shows its play count, got "' + tapped.nums + '"');
  assert.doesNotMatch(barely.all, /0 sec/, 'nor does one barely started, got "' + barely.all + '"');
  assert.match(barely.nums, /No watching/, 'it says no watching instead, got "' + barely.nums + '"');
  assert.ok(out.txt && out.txt.length > 40, 'the text file was built');
  const line = (t) => (out.txt.split('\n').find((l) => /^\d+\. /.test(l) && l.includes(t)) || '');
  const tappedLine = line('Tapped once'), barelyLine = line('Barely started');
  assert.doesNotMatch(tappedLine, /0 sec/, 'the saved file does not say 0 sec for it either, got "' + tappedLine + '"');
  assert.match(tappedLine, /1 play/, 'the saved file keeps its play count, got "' + tappedLine + '"');
  assert.doesNotMatch(barelyLine, /0 sec/, 'the saved file does not say 0 sec for the barely started one, got "' + barelyLine + '"');
  assert.match(barelyLine, /No watching/, 'the saved file says no watching for it, got "' + barelyLine + '"');
  assert.match(line('Watched'), /15 min \u00b7 2 plays/, 'an ordinary video keeps its time and plays in the file, got "' + line('Watched') + '"');
  console.log('PASS a video with under a second of watching says No watching, on the card and in the saved file');
});
