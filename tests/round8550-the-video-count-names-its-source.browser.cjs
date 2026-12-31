/* Round 8550: the video count on the total line names its source, like the plays count beside it.

   Round 8825 made the watch time include local files while the per-video records stay YouTube-only, and
   the total line's plays count has said "YouTube plays" since then - but the video count was still bare,
   so "30 min watched · 4 YouTube plays · 2 videos" read as two videos of everything watched, when a local
   file has no row at all. No figure changes; one word names the source. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-15T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  const seed = (lang) => {
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {};
    for (let i = 0; i < 20; i++) { const d = new Date('2027-05-15T20:30:00'); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days[key(d)] = 600; }
    const keys = Object.keys(days).sort();
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3600, plays: 4, firstDay: keys[0], videos: { aaaaaaaaaaa: { secs: 300, plays: 2, title: 'Alpha' }, bbbbbbbbbbb: { secs: 200, plays: 2, title: 'Beta' } }, days, hours: { 20: 3600 } }));
  };
  await p.evaluate(seed, 'en');
  await boot();
  const read = () => p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const e = document.getElementById('statsTotal');
    return e ? e.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const en = await read();
  assert.equal(en, '1 hr watched · 4 YouTube plays · 2 YouTube videos', 'the video count does not name its source, got ' + JSON.stringify(en));

  // The same line in the two other languages: the brand is the same, so the count reads the same way.
  const langs = {};
  for (const lang of ['hi', 'gu']) {
    await p.evaluate(seed, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    langs[lang] = await read();
  }
  for (const lang of ['hi', 'gu']) assert.match(langs[lang], /2 YouTube (वीडियो|વીડિયો)$/, 'the ' + lang + ' line does not name the source: ' + JSON.stringify(langs[lang]));
  console.log('EN ' + JSON.stringify(en));
  console.log('HI ' + JSON.stringify(langs.hi));
  console.log('GU ' + JSON.stringify(langs.gu));
  console.log('PASS 8550: the video count on the total line names its source, with no figure changed');
});
