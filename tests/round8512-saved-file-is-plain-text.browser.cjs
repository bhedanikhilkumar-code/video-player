const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Round 8512: the weekend line is built with non-breaking spaces so it wraps as one phrase on the
  // card, and the saved text file copied them straight through. A file saved to compare later carried
  // an invisible character where the card shows a space, so a plain search in a text editor for
  // "15 min/day" found nothing - the words were there, the bytes were not.
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  await p.evaluate((s) => {
    const days = {}; days[s.t0] = 900; days[s.t1] = 600; days[s.t3] = 1200;
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 2700, plays: 5, firstDay: s.t3, videos: { aaa: { secs: 1500, plays: 3, title: 'First video' } }, days: days, hours: { 9: 300, 14: 600, 20: 1800 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { t0: ago(0), t1: ago(1), t3: ago(3) });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);

  const out = await p.evaluate(() => {
    window.__cap8512 = null;
    const OrigBlob = window.Blob;
    window.Blob = function (parts, opts) { try { window.__cap8512 = parts.join(''); } catch (e) {} return new OrigBlob(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    const el = document.getElementById('statsWend');
    return {
      file: String(window.__cap8512 || ''),
      wend: el && !el.hidden ? el.textContent : '',
    };
  });
  assert.ok(out.file, 'the text file was built');
  assert.match(out.wend, /\u00a0/, 'sanity: the card wraps the weekend line with non-breaking spaces');
  assert.ok(out.file.indexOf('Weekend') !== -1, 'the file carries the weekend line, got ' + JSON.stringify(out.file.split('\n').filter((l) => /Weekend/.test(l))));
  assert.equal(/\u00a0/.test(out.file), false, 'the saved file is plain text, with no non-breaking spaces');
  assert.ok(out.file.indexOf('min/day') !== -1, 'a plain search for "min/day" finds the weekend figures');
  assert.match(out.file, /Weekend vs weekday: about the same \u00b7 weekends 15 min\/day \(1 day\)/, 'the line reads on screen as it does in the file, got ' + JSON.stringify(out.file.split('\n').filter((l) => /Weekend/.test(l))));
});
