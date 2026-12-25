const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // A Hindi phone whose tracking began on May 13. The month report names that start on its day
  // count line (round 7586). The words for it were registered only when the text file was saved,
  // so the report printed the English "from" inside a Hindi line.
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  const days = { '2027-05-13': 1800, '2027-05-14': 900, '2027-05-15': 600 };
  const grab = async () => p.evaluate(async () => {
    window.__t = null;
    const orig = URL.createObjectURL;
    URL.createObjectURL = function (b) { try { const fr = new FileReader(); fr.onload = function () { window.__t = String(fr.result); }; fr.readAsText(b); } catch (e) {} return 'blob:t'; };
    document.getElementById(window.__btn).click();
    await new Promise((r) => setTimeout(r, 450));
    URL.createObjectURL = orig;
    return String(window.__t || '').split('\n');
  });
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3300, plays: 3, firstDay: '2027-05-13', videos: { aaaaaaaaaaa: { secs: 3300, plays: 3, title: 'A' } }, days: s.days, hours: { 21: 3300 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { days, lang });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(300);
    // The month report first, on a phone that has never saved the text file.
    await p.evaluate(() => { window.__btn = 'statsMonthReportBtn'; });
    const report = await grab();
    // Then the text file, whose By month row carries the same words.
    await p.evaluate(() => { window.__btn = 'statsTxtBtn'; });
    const file = await grab();
    return { report, file };
  };

  const hi = await run('hi');
  const hiDays = hi.report.find((l) => /देखने वाले दिन/.test(l)) || '';
  assert.ok(hiDays, 'the Hindi report counts days with watching, got ' + JSON.stringify(hi.report.slice(0, 4)));
  assert.ok(!/from/.test(hiDays), 'the Hindi day count carries no English word, got ' + JSON.stringify(hiDays));
  assert.ok(/\(13 मई से\)/.test(hiDays), 'it names May 13 in Hindi, got ' + JSON.stringify(hiDays));
  const hiMon = hi.file.find((l) => /^मई 2027/.test(l)) || '';
  console.log('hi report day line: "' + hiDays + '" | hi saved file row: "' + hiMon + '"');
  assert.ok(/\(13 मई से\)/.test(hiMon), 'the saved file says the same, got ' + JSON.stringify(hiMon));

  const gu = await run('gu');
  const guDays = gu.report.find((l) => /જોવાના દિવસો/.test(l)) || '';
  console.log('gu report day line: "' + guDays + '"');
  assert.ok(guDays, 'the Gujarati report counts days with watching, got ' + JSON.stringify(gu.report.slice(0, 4)));
  assert.ok(!/from/.test(guDays), 'the Gujarati day count carries no English word, got ' + JSON.stringify(guDays));
  assert.ok(/\(13 મે થી\)/.test(guDays), 'it names May 13 in Gujarati, got ' + JSON.stringify(guDays));
});
