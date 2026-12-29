/* Round 8551: the month report names every day that ties for best, not whichever came first.

   The report picked the best day with a strict >, so two days holding the same watching left the
   earlier one as "the" best - while the card counts its tied days (8534) and the month card names them
   (8536). A file read later made a claim the app itself had stopped making. Ties are named here, and a
   tie too long to list is counted. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-20T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  const seed = (lang) => {
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    // May 2027: two days tie at 30 min (the 5th and the 9th), the rest hold 10 min, the 2nd holds nothing.
    const days = {};
    for (let d = 1; d <= 20; d++) days[key(new Date(2027, 4, d))] = 600;
    days[key(new Date(2027, 4, 5))] = 1800;
    days[key(new Date(2027, 4, 9))] = 1800;
    delete days[key(new Date(2027, 4, 2))];
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 17400, plays: 30, firstDay: '2027-05-01', videos: { aaaaaaaaaaa: { secs: 17400, plays: 30, title: 'Alpha' } }, days, hours: { 20: 17400 } }));
  };
  const report = async (lang) => {
    if (lang) { await p.evaluate(seed, lang); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); }
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 300));
      const blobs = [], orig = URL.createObjectURL;
      URL.createObjectURL = function (x) { blobs.push(x); return orig.call(URL, x); };
      const btn = document.getElementById('statsMonthReportBtn'); if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 500));
      URL.createObjectURL = orig;
      return blobs.length ? await blobs[0].text() : '';
    });
  };
  await p.evaluate(seed, 'en');
  await boot();
  const en = await report(null);
  const bestLine = en.split('\n').filter((l) => /^Best day/.test(l))[0] || '';
  assert.equal(bestLine, 'Best days: May 5, May 9 (30 min each)', 'the report decides a tie instead of naming it, got ' + JSON.stringify(bestLine));
  // The day rows and the total are untouched.
  assert.match(en, /^Total watched: 3 hr 50 min$/m, 'the total changed: ' + JSON.stringify(en.split('\n').slice(0, 3)));
  assert.match(en, /^Wed, May 5: 30 min$/m, 'a day row changed');

  const hi = await report('hi');
  const hiLine = hi.split('\n').filter((l) => /^सबसे अच्छे दिन/.test(l))[0] || '';
  assert.match(hiLine, /^सबसे अच्छे दिन: 5 मई, 9 मई \(30 मि प्रत्येक\)$/, 'the Hindi report decides the tie, got ' + JSON.stringify(hiLine));
  const gu = await report('gu');
  const guLine = gu.split('\n').filter((l) => /^શ્રેષ્ઠ દિવસો/.test(l))[0] || '';
  assert.match(guLine, /^શ્રેષ્ઠ દિવસો: 5 મે, 9 મે \(30 મિ દરેક\)$/, 'the Gujarati report decides the tie, got ' + JSON.stringify(guLine));
  console.log('EN ' + JSON.stringify(bestLine));
  console.log('HI ' + JSON.stringify(hiLine));
  console.log('GU ' + JSON.stringify(guLine));
  console.log('PASS 8551: the month report names every tied best day, in all three languages');
});
