const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 6000;
  const videos = {
    aaaaaaaaaaa: { secs: 3600, plays: 2, title: 'A' }, bbbbbbbbbbb: { secs: 1800, plays: 1, title: 'B' },
    ccccccccccc: { secs: 600, plays: 1, title: 'C' }, ddddddddddd: { secs: 30, plays: 1, title: 'D' }, eeeeeeeeeee: { secs: 999, plays: 1, title: 'E' }
  };
  const tags = { aaaaaaaaaaa: ['Workout', 'music'], bbbbbbbbbbb: ['workout'], ccccccccccc: ['Cooking'], ddddddddddd: ['tiny'] };
  const seed = async (lang, tg) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 7029, plays: 6, videos: s.videos, days: s.days, hours: { 21: 7029 } }));
      localStorage.setItem('vp-tags.v1', JSON.stringify(s.tg));
      localStorage.setItem('vp-chanmap.v1', JSON.stringify({ aaaaaaaaaaa: 'Alpha', bbbbbbbbbbb: 'Beta' }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang, videos, days, tg });
    await boot();
  };
  const st = () => p.evaluate(() => {
    const b = document.getElementById('statsTagBtn'), l = document.getElementById('statsTagList');
    return b ? { btn: b.textContent, hidden: b.hidden, exp: b.getAttribute('aria-expanded'), listHidden: l.hidden, rows: [...l.children].map((x) => x.textContent) } : null;
  });
  await seed('en', tags);
  const s0 = await st();
  assert.ok(s0 && !s0.hidden && s0.btn === 'Tag breakdown' && s0.exp === 'false' && s0.listHidden, 'a closed Tag breakdown button shows, got ' + JSON.stringify(s0));
  const order = await p.evaluate(() => { const c = document.getElementById('statsChanBtn'), t = document.getElementById('statsTagBtn'); return !c || !!(c.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING); });
  assert.ok(order, 'the tag breakdown sits below the channel breakdown');
  await p.evaluate(() => document.getElementById('statsTagBtn').click());
  const s1 = await st();
  assert.equal(s1.exp, 'true'); assert.equal(s1.btn, 'Hide tag breakdown');
  // Tagged time: A 3600 + B 1800 + C 600 + D 30 = 6030. Workout = A + B = 5400 (89.55%), music = A = 3600 (59.70%), Cooking 600 (9.95%).
  // Round 8501 supersedes the 90% this line used to expect: the column is apportioned as a whole now,
  // so its rows add up to the rounded 159% they hold rather than the 160% that rounding each row on
  // its own produced. Workout keeps 89% because the two leftover points belong to the two rows with
  // the largest fractions (Cooking .95, music .70) - every other assertion in this test is unchanged.
  assert.equal(s1.rows[0], 'Workout \u00b7 1 hr 30 min \u00b7 89%', JSON.stringify(s1.rows));
  assert.equal(s1.rows[1], 'music \u00b7 1 hr \u00b7 60%', JSON.stringify(s1.rows));
  assert.equal(s1.rows[2], 'Cooking \u00b7 10 min \u00b7 10%', JSON.stringify(s1.rows));
  assert.ok(!s1.rows.some((r) => /tiny/.test(r)), 'a tag under a minute is left out');
  // Round 8502: the note now says the shares can add up past 100% as well as why - the rows under it
  // are counted once per tag. This line recorded the older sentence; the reason is in round 8502.
  assert.equal(s1.rows[3], 'of time on tagged videos. A video with several tags counts in each of them, so these shares can add up to more than 100%.', JSON.stringify(s1.rows));
  await p.evaluate(() => document.getElementById('statsTagBtn').click());
  const s2 = await st(); assert.ok(s2.listHidden && s2.exp === 'false', 'the button closes it again');
  await seed('en', {});
  const none = await st(); assert.ok(!none || none.hidden, 'no tags means no button, got ' + JSON.stringify(none));
  await seed('hi', tags);
  const hi = await st(); assert.ok(hi && /टैग/.test(hi.btn), 'Hindi button is localized, got ' + JSON.stringify(hi));
  await seed('gu', tags);
  const gu = await st(); assert.ok(gu && /ટેગ/.test(gu.btn), 'Gujarati button is localized, got ' + JSON.stringify(gu));
});
