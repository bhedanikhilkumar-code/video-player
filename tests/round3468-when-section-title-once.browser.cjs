const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const days = {}; for (let i = 0; i < 14; i++) days[dk(new Date(now.getTime() - i * 86400000))] = 1200;
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 24000, plays: 12, firstDay: s.first, videos: { a: { secs: 24000, plays: 6, title: 'Alpha video' } }, days: s.days, hours: { 21: 18000, 9: 6000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang, first: dk(new Date(now.getTime() - 13 * 86400000)) });
    await p.setViewportSize({ width: 320, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(500);
    return p.evaluate(() => {
      const sec = document.getElementById('statsSecWhen');
      const sum = sec.querySelector('summary');
      const lab = document.getElementById('statsHoursLab');
      const title = (sum.textContent || '').trim();
      const vis = (el) => !!(el && el.getClientRects().length && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden');
      // count how many visible elements inside the panel show exactly the section title
      const shown = [].slice.call(sec.querySelectorAll('*')).filter((el) => vis(el) && el.children.length === 0 && (el.textContent || '').trim() === title);
      return {
        title, labText: (lab.textContent || '').trim(), labShown: vis(lab),
        shownCount: shown.length,
        hoursVisible: vis(document.getElementById('statsHours')),
        sumVisible: vis(document.getElementById('statsHoursSum')),
        calLab: (document.getElementById('statsCalLab').textContent || '').trim(),
        calLabShown: vis(document.getElementById('statsCalLab')),
        secH: Math.round(sec.getBoundingClientRect().height)
      };
    });
  };
  for (const lang of ['hi', 'gu', 'en']) {
    const r = await run(lang);
    assert.ok(r.title, lang + ': the section header names the section, got ' + JSON.stringify(r));
    assert.equal(r.labText, r.title, lang + ': the inner label still carries the same words, got "' + r.labText + '" vs "' + r.title + '"');
    assert.equal(r.labShown, false, lang + ': the inner duplicate title is hidden, got ' + JSON.stringify(r));
    assert.equal(r.shownCount, 1, lang + ': the section title is on screen exactly once, got ' + r.shownCount);
    assert.equal(r.hoursVisible, true, lang + ': the hour chart still shows');
    assert.equal(r.sumVisible, true, lang + ': the hour summary line still shows');
    assert.ok(r.calLab && r.calLab !== r.title && r.calLabShown, lang + ': the calendar card keeps its own title, got "' + r.calLab + '"');
  }
  // the section still collapses from its header
  await p.evaluate(() => { document.getElementById('statsSecWhen').querySelector('summary').click(); });
  await p.waitForTimeout(300);
  const open = await p.evaluate(() => ({ isOpen: document.getElementById('statsSecWhen').open, hours: document.getElementById('statsHours').getClientRects().length }));
  assert.equal(open.isOpen, false, 'the header still collapses the section, got ' + JSON.stringify(open));
});
