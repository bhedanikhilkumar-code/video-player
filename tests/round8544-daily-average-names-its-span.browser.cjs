/* Round 8544: the daily average names the span it divides by.

   The line read "Daily average: 10 min · 120 days" on a card whose best day, weekend and since lines
   all say "in the last 100 days" - two spans named in one place as a bare count and in another as a
   window, so a reader had to work out that the two answer different questions. The figure is
   deliberate (the lifetime total over the first-day-to-today span, round 7580) and does not change;
   the span now says from when, in all three languages. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-15T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  const seed = (lang) => {
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {};
    for (let i = 0; i < 120; i++) { const d = new Date('2027-05-15T20:30:00'); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days[key(d)] = 600; }
    const keys = Object.keys(days).sort();
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 72000, plays: 30, firstDay: keys[0], videos: { aaaaaaaaaaa: { secs: 72000, plays: 30, title: 'Alpha' } }, days, hours: { 20: 72000 } }));
    return keys[0];
  };
  const first = await p.evaluate(seed, 'en');
  await boot();
  const read = () => p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const e = document.getElementById('statsAvg');
    return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)';
  });
  const en = await read();
  // 120 calendar days from Jan 16 to May 15, so the span is the whole history and the figure is the
  // lifetime total over it: 72000 s / 120 = 600 s a day.
  assert.match(en, /^Daily average: 10 min · 120 days since Jan 16, 2027$/, 'the daily average does not name the span it divides by, got ' + JSON.stringify(en));

  const langs = {};
  for (const lang of ['hi', 'gu']) {
    await p.evaluate(seed, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    langs[lang] = await read();
  }
  assert.match(langs.hi, /16 जन॰ 2027 से 120 दिन$/, 'the Hindi line does not name the span in its own words, got ' + JSON.stringify(langs.hi));
  assert.match(langs.gu, /16 જાન્યુ,? 2027 થી 120 દિવસ$/, 'the Gujarati line does not name the span in its own words, got ' + JSON.stringify(langs.gu));
  for (const lang of ['hi', 'gu']) assert.ok(!/since/.test(langs[lang]), 'English "since" left in the ' + lang + ' line: ' + JSON.stringify(langs[lang]));

  console.log('EN ' + JSON.stringify(en));
  console.log('HI ' + JSON.stringify(langs.hi));
  console.log('GU ' + JSON.stringify(langs.gu));
  console.log('PASS 8544: the daily average names the span it divides by, in English, Hindi and Gujarati');
});
