const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); let sat = null, mon = null;
  for (let i = 1; i < 60 && (!sat || !mon); i++) {
    const d = new Date(now.getTime() - i * 86400000);
    if (!sat && d.getDay() === 6) sat = d;
    if (!mon && d.getDay() === 1) mon = d;
  }
  const days = {}; days[dk(sat)] = 3600; days[dk(mon)] = 1200; days[dk(new Date(mon.getTime() - 7 * 86400000))] = 1200;
  const run = async (lang, width) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 6000, plays: 4, videos: { dQw4w9WgXcQ: { secs: 6000, plays: 4, title: 'T' } }, days: s.days, hours: { 21: 6000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang });
    await p.setViewportSize({ width, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(300);
    return p.evaluate(() => {
      const e = document.getElementById('statsWend');
      const spans = [].slice.call(e.querySelectorAll('.vp-piece3469'));
      return {
        text: e.textContent, hidden: e.hidden, spans: spans.length,
        nowrap: spans.every((s) => getComputedStyle(s).whiteSpace === 'nowrap' || s.style.whiteSpace === 'nowrap'),
        pieces: spans.map((s) => s.textContent),
        lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))
      };
    });
  };
  const checked = [];
  for (const [lang, width] of [['en', 320], ['hi', 320], ['gu', 320]]) {
    const out = await run(lang, width);
    assert.ok(!out.hidden && out.text, lang + ': the weekend line shows, got ' + JSON.stringify(out));
    assert.equal(out.spans, 3, lang + ': the line is three pieces (change, weekends, weekdays), got ' + out.spans);
    assert.ok(out.nowrap, lang + ': every piece is unbreakable, so a figure cannot leave its word');
    assert.ok(out.pieces[1].indexOf('\u00a0') === -1 && / \d/.test(out.pieces[1]), lang + ': the weekend piece reads as one sentence, got "' + out.pieces[1] + '"');
    assert.ok(/\//.test(out.pieces[1]), lang + ': the piece carries the per-day unit, got "' + out.pieces[1] + '"');
    checked.push(lang + ' first piece "' + out.pieces[0].replace(/\u00a0/g, ' ').trim() + '"');
    assert.ok(/\d+%$|about the same|\u0932\u0917\u092d\u0917|\u0ab2\u0917\u0aad\u0a97/.test(out.pieces[0].replace(/\u00a0/g, ' ')), lang + ': the first piece carries the comparison, got "' + out.pieces[0] + '"');
  }
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the weekend line is three unbreakable pieces in ' + checked.length + ' languages: '
    + checked.join('; '));
});
