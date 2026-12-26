// Round 8506: the weekday chart's heading was built from a translation key whose English side was
// "average each day name", so every English install read "Watch time by weekday (average each day
// name)" - a phrase that names nothing. The key is the words a reader should see now; the Hindi and
// Gujarati rows are unchanged.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  const seed = async (lang) => {
    const days = {}; for (let i = 0; i < 10; i++) days[ago(i)] = 1200;
    await p.evaluate(([s, l]) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, [{ total: 12000, plays: 10, firstDay: ago(10), videos: { dQw4w9WgXcQ: { secs: 12000, plays: 10, title: 'T' } }, days, hours: { 20: 12000 } }, lang]);
    await boot();
    return p.evaluate(() => {
      const lab = document.getElementById('statsWdayLab');
      const box = document.getElementById('statsWday');
      const bars = box ? [].map.call(box.querySelectorAll('.stats-bar'), (b) => b.title) : [];
      return { lab: lab ? lab.textContent : null, bars };
    });
  };
  const en = await seed('en');
  assert.equal(en.lab, 'Watch time by weekday (average per day)',
    'the heading says what the bars average, got ' + JSON.stringify(en.lab));
  assert.ok(!/name/.test(en.lab), 'and no key text is left in it, got ' + JSON.stringify(en.lab));
  // The bars themselves are untouched: seven of them, each still titled with its average and days.
  assert.equal(en.bars.length, 7, 'seven weekday bars, got ' + JSON.stringify(en.bars));
  assert.ok(en.bars.every((t) => /: ~ 20 min \(\d+ days?\)$/.test(t) || /: No watching$/.test(t)),
    'each bar still names its average and its day count, got ' + JSON.stringify(en.bars));

  const hi = await seed('hi');
  assert.equal(hi.lab, 'हफ़्ते के दिन अनुसार देखने का समय (हर दिन का औसत)',
    'the Hindi heading is unchanged, got ' + JSON.stringify(hi.lab));
  console.log('PASS the weekday heading reads "average per day" instead of a key');
});
