const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const ls = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lmName = ls.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const day = (n) => dk(new Date(ls.getFullYear(), ls.getMonth(), n));
  const seed = async (lang, lmDays, firstDay) => {
    const days = {}; Object.keys(lmDays).forEach((n) => { days[day(+n)] = lmDays[n]; });
    days[dk(now)] = 600;
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 9999, plays: 4, firstDay: s.firstDay, videos: { a: { secs: 9999, plays: 4, title: 'A' } }, days: s.days, hours: { 21: 9999 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang, days, firstDay });
    await boot();
    return p.evaluate(() => { const e = document.getElementById('statsLastMonth'); return e ? { text: e.textContent, hidden: e.hidden } : null; });
  };
  const full = await seed('en', { 3: 3600, 10: 1800, 20: 600 }, day(1));
  assert.ok(full && !full.hidden, 'a complete last month shows the line, got ' + JSON.stringify(full));
  assert.equal(full.text, 'Last month: ' + lmName + ' \u00b7 1 hr 40 min \u00b7 3 active days');
  const one = await seed('en', { 7: 1800 }, day(1));
  assert.equal(one.text, 'Last month: ' + lmName + ' \u00b7 30 min \u00b7 1 active day');
  const partial = await seed('en', { 10: 1800, 20: 600 }, day(5));
  assert.ok(!partial || partial.hidden, 'a month that began mid-month on the device gets no total, got ' + JSON.stringify(partial));
  const none = await seed('en', {}, day(1));
  assert.ok(!none || none.hidden, 'nothing watched last month shows no line');
  const hi = await seed('hi', { 3: 3600 }, day(1));
  assert.ok(/^पिछला महीना:/.test(hi.text) && /सक्रिय दिन$/.test(hi.text), 'Hindi is localized, got ' + hi.text);
  const gu = await seed('gu', { 3: 3600 }, day(1));
  assert.ok(/^ગયો મહિનો:/.test(gu.text) && /સક્રિય દિવસ$/.test(gu.text), 'Gujarati is localized, got ' + gu.text);
  await seed('en', { 3: 3600, 10: 1800 }, day(1));
  const file = await p.evaluate(() => {
    window.__blobText = null; const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    return window.__blobText;
  });
  const lmLine = file.split('\n').find((l) => l.startsWith('Last month: ' + lmName)) || '';
  assert.ok(lmLine, 'the saved file carries the line');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the saved file carries the last-month line it was compared against: "' + lmLine.trim() + '"');
});
