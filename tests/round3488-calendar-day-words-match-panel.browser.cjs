const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const day = (n) => dk(new Date(now.getFullYear(), now.getMonth(), n));
  const days = { [day(1)]: 5400, [day(2)]: 43200, [day(3)]: 45 };
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 48645, plays: 5, days: s.days, videos: { aaaaaaaaaaa: { secs: 48645, plays: 5, title: 'A' } }, hours: { 21: 48645 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang });
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    return p.evaluate(() => {
      const c = document.getElementById('actCalCard'); if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); }
      const btns = [].slice.call(document.querySelectorAll('#acGrid .ac-d'));
      const labels = btns.slice(0, 3).map((b) => b.getAttribute('aria-label') || '');
      if (btns[1]) btns[1].click();
      return { labels, detail: (document.getElementById('acDay') || {}).textContent || '' };
    });
  };
  const en = await run('en');
  assert.match(en.labels[0], /1 hr 30 min$/, 'a day of ninety minutes is named in hours, got "' + en.labels[0] + '"');
  assert.match(en.labels[1], /12 hr$/, 'a twelve hour day is named in hours, got "' + en.labels[1] + '"');
  assert.match(en.labels[2], /45 sec$/, 'a 45 second day is named in seconds, got "' + en.labels[2] + '"');
  assert.doesNotMatch(en.labels.join(' | '), /\b(720|90) min\b/, 'no day is described in raw minutes any more, got ' + JSON.stringify(en.labels));
  assert.match(en.detail, /12 hr watched$/, 'the day detail uses the same words as the panel, got "' + en.detail + '"');
  const hi = await run('hi');
  assert.match(hi.labels[1], /12 \u0918\u0902$/, 'Hindi names the twelve hour day in hours, got "' + hi.labels[1] + '"');
  assert.doesNotMatch(hi.labels.join(' | '), /720/, 'and not in 720 minutes, got ' + JSON.stringify(hi.labels));
  console.log('PASS the calendar names a day in the panel\u2019s own words: ' + en.labels[1]);
});
