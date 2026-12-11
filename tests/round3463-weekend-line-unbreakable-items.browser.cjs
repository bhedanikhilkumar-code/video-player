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
      return { text: e.textContent, hidden: e.hidden, lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || '20')) };
    });
  };
  for (const [lang, width] of [['en', 320], ['hi', 320], ['gu', 320]]) {
    const out = await run(lang, width);
    assert.ok(!out.hidden && out.text, lang + ': the weekend line shows, got ' + JSON.stringify(out));
    const parts = out.text.split(' \u00b7 ');
    assert.equal(parts.length, 3, lang + ': three parts (change, weekends, weekdays), got "' + out.text + '"');
    for (const i of [1, 2]) {
      assert.ok(parts[i].indexOf(' ') === -1, lang + ': part ' + i + ' is one unbreakable unit, so its number cannot leave its word - got "' + parts[i] + '"');
      assert.ok(parts[i].indexOf('\u00a0') > 0, lang + ': part ' + i + ' keeps its words together with non-breaking spaces');
    }
    assert.ok(/^[\s\S]*\d+%$|about the same|\u0932\u0917\u092d\u0917|\u0ab2\u0917\u0aad\u0a97/.test(parts[0].replace(/\u00a0/g, ' ')), lang + ': the first part carries the comparison, got "' + parts[0] + '"');
  }
});
