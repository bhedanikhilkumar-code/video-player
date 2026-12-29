/* Round 8549: the spreadsheet's note names where its plays column comes from.

   Round 8825 made the watch time include local files while the plays column still counts YouTube plays
   only, so the total row paired a mixed figure with a YouTube-only one - and a spreadsheet dividing them
   got the average the card stopped printing in 8546. The note row says so now, in all three languages,
   and no figure or column name changes: a script reading the file still finds the same columns. */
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
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3600, plays: 4, firstDay: keys[0], videos: { aaaaaaaaaaa: { secs: 360, plays: 2, title: 'Alpha' } }, days, hours: { 20: 3600 } }));
  };
  const csv = async (lang) => {
    if (lang) { await p.evaluate(seed, lang); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); }
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 300));
      const blobs = [], orig = URL.createObjectURL;
      URL.createObjectURL = function (x) { blobs.push(x); return orig.call(URL, x); };
      const btn = document.getElementById('statsCsvBtn'); if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 500));
      URL.createObjectURL = orig;
      return blobs.length ? await blobs[0].text() : '';
    });
  };
  await p.evaluate(seed, 'en');
  await boot();
  const en = await csv(null);
  const noteEn = en.split('\r\n').filter((l) => l.indexOf('note,') === 0)[0] || '';
  assert.match(noteEn, /the plays column counts YouTube plays only/, 'the spreadsheet note does not name the plays column\'s source: ' + JSON.stringify(noteEn));
  // The figures and the column names are untouched.
  assert.match(en.split('\r\n')[0], /^type,date_or_video_id,title,seconds_watched,plays,link$/, 'the header row changed');
  assert.match(en.split('\r\n').filter((l) => l.indexOf('total,') === 0)[0] || '', /,3600,4,$/, 'the total row changed its figures');

  const hi = await csv('hi');
  const noteHi = hi.split('\r\n').filter((l) => l.indexOf('note,') === 0)[0] || '';
  assert.match(noteHi, /YouTube प्ले हैं/, 'the Hindi note does not name the source: ' + JSON.stringify(noteHi));
  assert.ok(noteHi.indexOf('day rows') === -1, 'English left in the Hindi note: ' + JSON.stringify(noteHi));
  const gu = await csv('gu');
  const noteGu = gu.split('\r\n').filter((l) => l.indexOf('note,') === 0)[0] || '';
  assert.match(noteGu, /YouTube પ્લે છે/, 'the Gujarati note does not name the source: ' + JSON.stringify(noteGu));
  assert.ok(noteGu.indexOf('day rows') === -1, 'English left in the Gujarati note: ' + JSON.stringify(noteGu));
  console.log('EN ' + JSON.stringify(noteEn));
  console.log('HI ' + JSON.stringify(noteHi));
  console.log('GU ' + JSON.stringify(noteGu));
  console.log('PASS 8549: the spreadsheet names the source of its plays column, in all three languages, with no figure changed');
});
