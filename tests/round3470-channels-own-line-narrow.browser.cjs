const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const days = {}; for (let i = 0; i < 20; i++) days[dk(new Date(now.getTime() - i * 86400000))] = 1200;
  const run = async (lang, width) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 24000, plays: 12, firstDay: s.first, videos: { aaaaaaaaaaa: { secs: 9000, plays: 5, title: 'A' }, bbbbbbbbbbb: { secs: 8000, plays: 4, title: 'B' }, ccccccccccc: { secs: 7000, plays: 3, title: 'C' } }, days: s.days, hours: { 21: 24000 } }));
      localStorage.setItem('vp-chanmap.v1', JSON.stringify({ aaaaaaaaaaa: 'Lo-fi Beats', bbbbbbbbbbb: 'Cooking Shows', ccccccccccc: 'Tech Talks' }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang, first: dk(new Date(now.getTime() - 19 * 86400000)) });
    await p.setViewportSize({ width, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const e = document.getElementById('statsTopChan');
      const pieces = [].slice.call(e.querySelectorAll('.vp-piece3469'));
      const seps = [].slice.call(e.querySelectorAll('.vp-sep3469'));
      const vis = (el) => getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
      return {
        text: e.textContent, hidden: e.hidden,
        pieces: pieces.map((s) => s.textContent),
        displays: pieces.map((s) => getComputedStyle(s).display),
        tops: pieces.map((s) => Math.round(s.getBoundingClientRect().top)),
        sepsShown: seps.filter(vis).length,
        overflow: e.scrollWidth > e.clientWidth + 1,
        pieceOverflow: pieces.some((s) => s.getBoundingClientRect().width > e.getBoundingClientRect().width + 1)
      };
    });
  };
  for (const lang of ['gu', 'hi', 'en']) {
    const r = await run(lang, 320);
    assert.ok(!r.hidden && r.text, lang + ': the channels line shows, got ' + JSON.stringify(r));
    assert.equal(r.pieces.length, 3, lang + ': three channels, got ' + r.pieces.length);
    assert.ok(/^[^·]+: /.test(r.pieces[0]) || /: /.test(r.pieces[0]), lang + ': the label rides on the first channel, got "' + r.pieces[0] + '"');
    assert.ok(r.displays.every((d) => d === 'block'), lang + ': each channel sits on its own line at 320, got ' + JSON.stringify(r.displays));
    assert.equal(r.sepsShown, 0, lang + ': the dots step aside when the channels stack, got ' + r.sepsShown);
    assert.equal(new Set(r.tops).size, 3, lang + ': every channel starts its own line, tops ' + JSON.stringify(r.tops));
    assert.equal(r.overflow, false, lang + ': the line does not overflow the panel');
    assert.equal(r.pieceOverflow, false, lang + ': no channel piece is wider than the panel');
  }
  const wide = await run('gu', 1280);
  assert.ok(wide.displays.every((d) => d === 'inline'), 'wide screens keep the channels on one line, got ' + JSON.stringify(wide.displays));
  assert.equal(wide.sepsShown, 2, 'both dots show again on a wide screen, got ' + wide.sepsShown);
  assert.equal(wide.text, 'ટોપ ચેનલ: Lo-fi Beats 2 કલાક 30 મિ \u00b7 Cooking Shows 2 કલાક 13 મિ \u00b7 Tech Talks 1 કલાક 57 મિ', 'the line reads the same as before, got "' + wide.text + '"');
});
