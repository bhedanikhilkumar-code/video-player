const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-16T12:00:00Z') });
  await p.setViewportSize({ width: 390, height: 1200 });
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 5430, plays: 6, firstDay: '2027-05-01', videos: {
      aaaaaaaaaaa: { secs: 3600, plays: 2, title: 'A1' },
      bbbbbbbbbbb: { secs: 1800, plays: 2, title: 'B1' },
      ccccccccccc: { secs: 30, plays: 2, title: 'C1' }
    }, days: { '2027-05-16': 5430 }, hours: { 20: 5430 } }));
    localStorage.setItem('vp-chanmap.v1', JSON.stringify({ aaaaaaaaaaa: 'Alpha', bbbbbbbbbbb: 'Beta', ccccccccccc: 'Gamma' }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const cb = document.getElementById('statsChanBtn');
    if (cb && !cb.hidden) cb.click();
    await new Promise((r) => setTimeout(r, 300));
    const rows = Array.from(document.querySelectorAll('#statsChanList [role="listitem"]')).map((e) => e.textContent.replace(/\s+/g, ' ').trim());
    window.__blobText = null; const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    const txt = window.__blobText || '';
    return { rows, file: txt.split('\n') };
  });

  // Round 7645: the shares divided by the time on channels big enough to list, not by the time on
  // known channels the note under them names - so a channel left out for being under a minute
  // pushed the listed ones up to a whole they did not hold. 3600 of 5430 is 66%, not 67%.
  assert.ok(out.rows.length === 2, 'two channels are listed, got ' + JSON.stringify(out.rows));
  assert.match(out.rows[0], /^Alpha .* 66%$/, 'the top channel holds 66% of the known-channel time, got ' + JSON.stringify(out.rows));
  const i = out.file.indexOf('Channel breakdown:');
  assert.ok(i > 0, 'the saved file has the channel section, got ' + JSON.stringify(out.file.slice(0, 12)));
  assert.match(out.file[i + 1], /^Alpha .* 66%$/, 'the file agrees with the card, got ' + JSON.stringify(out.file.slice(i, i + 3)));
});
