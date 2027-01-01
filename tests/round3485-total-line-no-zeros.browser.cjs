const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const run = async (stats) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    }, stats);
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    return p.evaluate(() => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      window.__blobText = null;
      const OB = window.Blob;
      window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
      document.getElementById('statsCsvBtn').click();
      document.getElementById('statsTxtBtn').click();
      const t = document.getElementById('statsTotal');
      const txt = window.__blobText || '';
      const line = txt.split('\n').find((l) => l.indexOf('Total watched') === 0) || '';
      return { total: t ? t.textContent.replace(/\s+/g, ' ').trim() : '', line };
    });
  };
  // Plays recorded, but never a whole second of watching.
  const noTime = await run({ total: 0, plays: 5, videos: { aaaaaaaaaaa: { secs: 0, plays: 5, title: 'A' } }, days: {}, hours: {} });
  assert.doesNotMatch(noTime.total, /0 sec/, 'the total line does not claim 0 sec watched, got "' + noTime.total + '"');
  assert.doesNotMatch(noTime.total, /0 plays/, 'nor 0 plays, got "' + noTime.total + '"');
  assert.match(noTime.total, /5 plays/, 'it still says how many plays, got "' + noTime.total + '"');
  assert.match(noTime.total, /1 video/, 'and how many videos, got "' + noTime.total + '"');
  assert.match(noTime.line, /^Total watched: 5 plays/, 'the saved file says the same, got "' + noTime.line + '"');
  assert.doesNotMatch(noTime.line, /0 sec/, 'the saved file does not claim 0 sec either, got "' + noTime.line + '"');
  // Watching recorded, but no play counted.
  const noPlays = await run({ total: 600, plays: 0, videos: { aaaaaaaaaaa: { secs: 600, plays: 0, title: 'A' } }, days: { [today]: 600 }, hours: { 21: 600 } });
  assert.match(noPlays.total, /10 min watched/, 'the time is still on the line, got "' + noPlays.total + '"');
  assert.doesNotMatch(noPlays.total, /0 plays/, 'a zero play count is left off, got "' + noPlays.total + '"');
  assert.match(noPlays.total, /1 video/, 'the video count stays, got "' + noPlays.total + '"');
  assert.equal(noPlays.line, 'Total watched: 10 min \u00b7 1 video', 'the saved file matches the card, got "' + noPlays.line + '"');
  // An ordinary device is untouched.
  const normal = await run({ total: 900, plays: 2, videos: { aaaaaaaaaaa: { secs: 900, plays: 2, title: 'A' } }, days: { [today]: 900 }, hours: { 21: 900 } });
  assert.equal(normal.total, '15 min watched \u00b7 2 plays \u00b7 1 video', 'an ordinary total line is unchanged, got "' + normal.total + '"');
  assert.equal(normal.line, 'Total watched: 15 min \u00b7 2 plays \u00b7 1 video', 'and so is the saved file, got "' + normal.line + '"');
  // Nothing counted at all keeps its own sentence.
  const empty = await run({ total: 0, plays: 0, videos: {}, days: {}, hours: {} });
  assert.match(empty.total, /Nothing counted yet/, 'an empty panel still explains itself, got "' + empty.total + '"');
  console.log('PASS the total line and the saved file never print a zero time or a zero count');
});
