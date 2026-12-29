const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const days = {}; for (let i = 0; i < 20; i++) days[dk(new Date(now.getTime() - i * 86400000))] = 1200;
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 24000, plays: 12, firstDay: s.first, videos: { aaaaaaaaaaa: { secs: 9000, plays: 5, title: 'A' }, bbbbbbbbbbb: { secs: 8000, plays: 4, title: 'B' }, ccccccccccc: { secs: 7000, plays: 3, title: 'C' } }, days: s.days, hours: { 21: 24000 } }));
      localStorage.setItem('vp-chanmap.v1', JSON.stringify({ aaaaaaaaaaa: 'Lo-fi Beats', bbbbbbbbbbb: 'Cooking Shows', ccccccccccc: 'Tech Talks' }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang, first: dk(new Date(now.getTime() - 19 * 86400000)) });
    await p.setViewportSize({ width: 320, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(300);
    return p.evaluate(() => {
      const e = document.getElementById('statsTopChan');
      const spans = [].slice.call(e.querySelectorAll('.vp-piece3469'));
      return {
        text: e.textContent, hidden: e.hidden, spans: spans.length,
        nowrap: spans.every((s) => getComputedStyle(s).whiteSpace === 'nowrap' || s.style.whiteSpace === 'nowrap'),
        entries: spans.map((s) => s.textContent),
        lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))
      };
    });
  };
  const en = await run('en');
  assert.ok(!en.hidden && en.text, 'the top channels line shows, got ' + JSON.stringify(en));
  assert.equal(en.text, 'Top channels: Lo-fi Beats 2 hr 30 min \u00b7 Cooking Shows 2 hr 13 min \u00b7 Tech Talks 1 hr 57 min', 'the line reads the same as before, got "' + en.text + '"');
  assert.equal(en.spans, 3, 'each channel is its own piece, got ' + en.spans);
  assert.ok(en.nowrap, 'each piece cannot be broken in the middle');
  assert.deepEqual(en.entries, ['Top channels: Lo-fi Beats 2 hr 30 min', 'Cooking Shows 2 hr 13 min', 'Tech Talks 1 hr 57 min'], 'the label rides on the first channel, got ' + JSON.stringify(en.entries));
  const hi = await run('hi');
  assert.ok(/^टॉप चैनल: /.test(hi.text), 'Hindi label, got "' + hi.text + '"');
  assert.equal(hi.spans, 3);
  assert.ok(hi.nowrap, 'Hindi pieces cannot be broken either');
  assert.ok(hi.entries[1].indexOf('Cooking Shows') === 0 && hi.entries[1].indexOf(' ') > 0, 'the two-word channel name and its time stay in one piece, got "' + hi.entries[1] + '"');
  const saved = await p.evaluate(() => {
    window.__blobText = null; const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    return window.__blobText;
  });
  const card = await p.evaluate(() => document.getElementById('statsTopChan').textContent);
  assert.ok(saved.split('\n').includes(card), 'the saved file still carries the same line, got ' + JSON.stringify(saved.split('\n').slice(0, 20)));
});
