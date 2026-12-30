const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 6000;
  const videos = {
    a: { secs: 3000, plays: 2, title: 'A' }, b: { secs: 1800, plays: 1, title: 'B' }, c: { secs: 900, plays: 1, title: 'C' },
    d: { secs: 300, plays: 1, title: 'D' }, e: { secs: 30, plays: 1, title: 'E' }, f: { secs: 600, plays: 1, title: 'F' }
  };
  const chans = { a: 'Alpha', b: 'Beta', c: 'Alpha', d: 'Gamma', e: 'Tiny', f: 'Delta' };
  const seed = async (lang, cm) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 6630, plays: 7, videos: s.videos, days: s.days, hours: { 21: 6630 } }));
      localStorage.setItem('vp-chanmap.v1', JSON.stringify(s.cm));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang, videos, days, cm });
    await boot();
  };
  await seed('en', chans);
  const st = () => p.evaluate(() => {
    const b = document.getElementById('statsChanBtn'), l = document.getElementById('statsChanList');
    return b ? { btn: b.textContent, hidden: b.hidden, exp: b.getAttribute('aria-expanded'), listHidden: l.hidden, rows: [...l.children].map((x) => x.textContent) } : null;
  });
  let s0 = await st();
  assert.ok(s0 && !s0.hidden && s0.btn === 'Channel breakdown' && s0.exp === 'false' && s0.listHidden, 'a closed breakdown button shows with two or more channels, got ' + JSON.stringify(s0));
  await p.evaluate(() => document.getElementById('statsChanBtn').click());
  const s1 = await st();
  assert.equal(s1.exp, 'true'); assert.equal(s1.btn, 'Hide channel breakdown');
  // Alpha 3900, Beta 1800, Delta 600, Gamma 300 (Tiny is under a minute and left out); total 6600.
  assert.equal(s1.rows[0], 'Alpha \u00b7 1 hr 5 min \u00b7 59%', JSON.stringify(s1.rows));
  assert.equal(s1.rows[1], 'Beta \u00b7 30 min \u00b7 27%', JSON.stringify(s1.rows));
  assert.equal(s1.rows[2], 'Delta \u00b7 10 min \u00b7 9%', JSON.stringify(s1.rows));
  assert.equal(s1.rows[3], 'Gamma \u00b7 5 min \u00b7 5%', JSON.stringify(s1.rows));
  assert.ok(!s1.rows.some((r) => /Tiny/.test(r)), 'a channel under a minute is left out');
  assert.equal(s1.rows[4], 'of time on videos with a known channel');
  await p.evaluate(() => document.getElementById('statsChanBtn').click());
  const s2 = await st(); assert.ok(s2.listHidden && s2.exp === 'false', 'the button closes it again');
  await seed('en', { a: 'Alpha', c: 'Alpha' });
  const one = await st(); assert.ok(!one || one.hidden, 'one channel needs no breakdown, got ' + JSON.stringify(one));
  await seed('hi', chans);
  const hi = await st(); assert.ok(hi && /चैनल/.test(hi.btn), 'Hindi button is localized, got ' + JSON.stringify(hi));
  await seed('gu', chans);
  const gu = await st(); assert.ok(gu && /ચેનલ/.test(gu.btn), 'Gujarati button is localized, got ' + JSON.stringify(gu));
});
