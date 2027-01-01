// Round 9606: a day can hold watching and still floor to nothing, and every day-shaped line called that
// "No watching" - a false statement about a day that was watched. The card already had the rule at a
// boundary: state the fact rather than print the value it floors to (the disabled-reason line, and round
// 9603's sub-one-percent month gap). A day holding watching under the floor says "under a minute" now; a
// day with nothing at all keeps "No watching"; and the total keeps its own record, which is why a device
// of five 0.4 s days still reads "2 sec watched" at the head of the card while every day it names is
// described as under a minute rather than as empty.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  const seed = async (days, lang) => {
    const total = Object.values(days).reduce((a, b) => a + b, 0);
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 1, firstDay: s.first, days: s.days, hours: { 20: s.total }, videos: { aaaaaaaaaaa: { secs: 0.4, plays: 1, title: 'A' } } }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'aaaaaaaaaaa', title: 'A', ts: Date.now() - 60000, t: 30, done: false }] }));
    }, { total, days, lang: lang || 'en', first: dk(back(5)) });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(800);
    return p.evaluate(() => {
      const t = (id) => { const e = document.getElementById(id); return e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '(hidden)'; };
      const titles = Array.from(document.querySelectorAll('#statsDays [title]')).map((e) => e.getAttribute('title'));
      return { total: t('statsTotal'), today: t('statsToday'), yest: t('statsYest'), week: t('statsWeek'), titles };
    });
  };

  // Five days at 0.4 s each: every day-shaped line has watching to report and nothing whole to print.
  const sub = {};
  for (let i = 0; i < 5; i++) sub[dk(back(i))] = 0.4;
  const thin = await seed(sub);
  assert.match(thin.today, /Today: under a minute/, 'today holds watching under the floor, got ' + JSON.stringify(thin.today));
  assert.match(thin.yest, /Yesterday: under a minute/, 'yesterday is shown rather than hidden, got ' + JSON.stringify(thin.yest));
  assert.match(thin.week, /This week: under a minute/, 'the week says the same, got ' + JSON.stringify(thin.week));
  // The chart draws seven days: the five this device watched at 0.4 s each, the day before them with
  // nothing, and the day before the first tracked day.
  assert.equal(thin.titles.filter((t) => /under a minute/.test(t)).length, 5, 'every day the device watched says under a minute, got ' + JSON.stringify(thin.titles));
  assert.equal(thin.titles.filter((t) => /No watching/.test(t)).length, 1, 'the one empty day keeps its words, got ' + JSON.stringify(thin.titles));
  assert.equal(thin.titles.filter((t) => /not tracked yet/.test(t)).length, 1, 'the day before tracking still says so, got ' + JSON.stringify(thin.titles));
  assert.match(thin.total, /2 sec watched/, 'the total keeps its own record, got ' + JSON.stringify(thin.total));

  // A day with nothing at all still reads as nothing, so the new word is about watching and not a blanket.
  const mixed = { [dk(back(0))]: 0.4, [dk(back(1))]: 0, [dk(back(2))]: 600 };
  const both = await seed(mixed);
  assert.match(both.today, /Today: under a minute/, 'a day with 0.4 s says under a minute, got ' + JSON.stringify(both.today));
  // Yesterday with nothing keeps the behaviour it had - the line stays away rather than claiming
  // anything about a day that was not watched.
  assert.equal(both.yest, '(hidden)', 'yesterday with nothing still hides its line, got ' + JSON.stringify(both.yest));
  assert.ok(both.titles.some((t) => /No watching/.test(t)), 'and the chart keeps them for that day, got ' + JSON.stringify(both.titles));

  // The saved text file follows the same helper, so it says the same thing the card does.
  const file = await p.evaluate(() => {
    window.__blobText = null; const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click(); window.Blob = OB;
    return window.__blobText;
  });
  assert.ok(String(file).indexOf('under a minute') !== -1, 'the saved file says it too, got ' + JSON.stringify(String(file).split('\n').slice(0, 6)));
  assert.ok(!/0 sec/.test(String(file)), 'and never a zero-second day, got ' + JSON.stringify(String(file).split('\n').slice(0, 6)));

  // Hindi and Gujarati carry the same words.
  const hi = await seed(sub, 'hi');
  assert.match(hi.today, /एक मिनट से कम/, 'Hindi says it in words, got ' + JSON.stringify(hi.today));
  const gu = await seed(sub, 'gu');
  assert.match(gu.today, /એક મિનિટથી ઓછું/, 'Gujarati says it in words, got ' + JSON.stringify(gu.today));

  console.log('PASS 9606: a day with watching under the floor says so, and a day with nothing keeps its words (' + JSON.stringify({ today: thin.today, yest: thin.yest, week: thin.week }) + ')');
});
