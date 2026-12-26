const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const m0 = new Date(now.getFullYear(), now.getMonth(), 1);
  const m1 = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const m2 = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  const days = {};
  days[dk(new Date(m0.getFullYear(), m0.getMonth(), 1))] = 1200;
  days[dk(new Date(m0.getFullYear(), m0.getMonth(), 2))] = 600;
  days[dk(new Date(m1.getFullYear(), m1.getMonth(), 5))] = 3600;
  days[dk(new Date(m2.getFullYear(), m2.getMonth(), 20))] = 1800;
  const name = (d) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 7200, plays: 4, firstDay: s.first, videos: { dQw4w9WgXcQ: { secs: 7200, plays: 4, title: 'T' } }, days: s.days, hours: { 21: 7200 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang, first: dk(new Date(m2.getFullYear(), m2.getMonth(), 20)) });
    await boot();
    return p.evaluate(() => {
      window.__blobText = null; const OB = window.Blob;
      window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
      document.getElementById('statsTxtBtn').click();
      return window.__blobText;
    });
  };
  const en = (await run('en')).split('\n');
  const i = en.indexOf('By month:');
  assert.ok(i > 0, 'the file has a By month section, got ' + JSON.stringify(en.slice(0, 30)));
  assert.equal(en[i + 1], name(m0) + ': 30 min \u00b7 2 days (so far)', 'the month still in progress says so, got "' + en[i + 1] + '"');
  assert.equal(en[i + 2], name(m1) + ': 1 hr \u00b7 1 day');
  const oldest = en[i + 3];
  assert.ok(oldest.startsWith(name(m2) + ': 30 min \u00b7 1 day'), 'the oldest month row, got "' + oldest + '"');
  assert.ok(/ \(from \w+ \d+\)$/.test(oldest), 'a month the device only holds part of says where it starts, got "' + oldest + '"');
  const hi = (await run('hi')).split('\n');
  const hiLine = hi.find((l) => l.indexOf(': ') > 0 && /कुल|^\S/.test(l) && hi.indexOf(l) > hi.indexOf('महीने के हिसाब से:'));
  assert.ok(hi.indexOf('महीने के हिसाब से:') > 0, 'Hindi heading, got ' + JSON.stringify(hi.slice(0, 30)));
  const hiRows = hi.slice(hi.indexOf('महीने के हिसाब से:') + 1, hi.indexOf('महीने के हिसाब से:') + 4);
  assert.ok(hiRows.every((l) => /(दिन|से\)|\(अब तक\))$/.test(l.trim())), 'Hindi rows are localized, got ' + JSON.stringify(hiRows));
  const gu = (await run('gu')).split('\n');
  const guIdx = gu.indexOf('મહિના પ્રમાણે:');
  assert.ok(guIdx > 0, 'Gujarati heading, got ' + JSON.stringify(gu.slice(0, 30)));
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the saved file groups its days by month and the Gujarati heading sits at line ' + guIdx
    + ': "' + (gu[guIdx] || '').trim() + '"');
});
