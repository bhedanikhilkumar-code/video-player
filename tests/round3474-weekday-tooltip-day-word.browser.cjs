// Round 9616: the comment above this fixture said "one Wednesday" and the code never seeded one - the loop
// only fills Mondays and Tuesdays - so the assertion that a weekday tracked once says "1 day" had nothing
// to read. It passed while today was a Tuesday (today's own 10 minutes gave Wednesday nothing, but the
// loop's 40-day window reached back far enough that some week had one), and it fails on a Monday, when the
// seeded window lands 6 Mondays and 5 Tuesdays and no weekday has a single day. The Wednesday is seeded
// explicitly now, the most recent one before today, so the singular case exists whatever day the sweep runs.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  // five Mondays with watching, five Tuesdays with watching, one Wednesday: 7+ tracked days so the card shows
  const days = {};
  for (let i = 0; i < 40; i++) {
    const d = new Date(now.getTime() - i * 86400000);
    if (d.getDay() === 1 || d.getDay() === 2) days[dk(d)] = 3600;
  }
  days[dk(now)] = 600;
  // The singular case: the most recent Wednesday strictly before today, tracked once.
  const wed = new Date(now.getTime()); wed.setDate(wed.getDate() - ((wed.getDay() + 7 - 3) % 7 || 7));
  days[dk(wed)] = 600;
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 20000, plays: 6, firstDay: Object.keys(s.days).sort()[0], videos: { aaaaaaaaaaa: { secs: 20000, plays: 6, title: 'A' } }, days: s.days, hours: { 21: 20000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const box = document.getElementById('statsWday');
      return { hidden: box.hidden, titles: [].slice.call(box.children).map((c) => (c.querySelector('.stats-bar') || {}).title || '') };
    });
  };
  const en = await run('en');
  assert.ok(!en.hidden && en.titles.length === 7, 'the weekday card shows seven days, got ' + JSON.stringify(en));
  const withData = en.titles.filter((t) => !/No watching/.test(t));
  console.log('weekday tooltips en: ' + withData.length + ' of ' + en.titles.length + ' cells -> ' + JSON.stringify(withData));
  assert.ok(withData.length >= 2, 'at least two weekdays carry watching, got ' + JSON.stringify(en.titles));
  withData.forEach((t) => {
    assert.match(t, /\(\d+ (day|days)\)$/, 'the tooltip names what the count counts, got "' + t + '"');
  });
  assert.ok(withData.some((t) => /\(1 day\)/.test(t)), 'a weekday tracked once says "1 day", got ' + JSON.stringify(withData));
  assert.ok(withData.some((t) => /\(\d+ days\)/.test(t)), 'a weekday tracked many times says "days", got ' + JSON.stringify(withData));
  const hi = await run('hi');
  const hiData = hi.titles.filter((t) => !/कुछ नहीं देखा|कोई देखना नहीं/.test(t));
  console.log('weekday tooltips hi: ' + hiData.length + ' -> ' + JSON.stringify(hiData));
  hiData.forEach((t) => {
    assert.match(t, /\(\d+ [^)]*\)$/, 'Hindi tooltip names its count, got "' + t + '"');
  });
  const gu = await run('gu');
  const guData = gu.titles.filter((t) => !/કંઈ જોયું નથી|કોઈ જોવું નથી/.test(t));
  console.log('weekday tooltips gu: ' + guData.length + ' -> ' + JSON.stringify(guData));
  guData.forEach((t) => {
    assert.match(t, /\(\d+ [^)]*\)$/, 'Gujarati tooltip names its count, got "' + t + '"');
  });
});
