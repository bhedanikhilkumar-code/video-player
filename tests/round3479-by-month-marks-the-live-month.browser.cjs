const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const cur = new Date(now.getFullYear(), now.getMonth(), 1);
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const days = {};
  days[dk(new Date(cur.getFullYear(), cur.getMonth(), 2))] = 1200;
  days[dk(new Date(prev.getFullYear(), prev.getMonth(), 6))] = 3600;
  days[dk(new Date(prev.getFullYear(), prev.getMonth(), 7))] = 600;
  const name = (d, lang) => d.toLocaleDateString(lang === 'hi' ? 'hi-IN' : lang === 'gu' ? 'gu-IN' : 'en-US', { month: 'long', year: 'numeric' });
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 5400, plays: 3, firstDay: s.first, videos: { dQw4w9WgXcQ: { secs: 5400, plays: 3, title: 'T' } }, days: s.days, hours: { 21: 5400 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang, first: dk(new Date(prev.getFullYear(), prev.getMonth(), 6)) });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(300);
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
  const curRow = en[i + 1], prevRow = en[i + 2];
  console.log('by month en: heading at line ' + i + ' -> ' + JSON.stringify([curRow, prevRow]));
  assert.ok(curRow.startsWith(name(cur, 'en') + ': '), 'the current month comes first, got "' + curRow + '"');
  assert.match(curRow, /\(so far\)$/, 'the month still in progress says so, got "' + curRow + '"');
  assert.ok(prevRow.startsWith(name(prev, 'en') + ': '), 'then last month, got "' + prevRow + '"');
  assert.doesNotMatch(prevRow, /so far/, 'a finished month does not say so, got "' + prevRow + '"');
  const hi = (await run('hi')).split('\n');
  const hiHead = hi.indexOf('महीने के हिसाब से:');
  console.log('by month hi: heading at line ' + hiHead + ' -> ' + JSON.stringify([hi[hiHead + 1], hi[hiHead + 2]]));
  assert.ok(hiHead > 0, 'Hindi heading, got ' + JSON.stringify(hi.slice(0, 30)));
  assert.match(hi[hiHead + 1], /\(अब तक\)$/, 'Hindi marks the live month, got "' + hi[hiHead + 1] + '"');
  assert.doesNotMatch(hi[hiHead + 2], /अब तक/, 'Hindi leaves a finished month alone, got "' + hi[hiHead + 2] + '"');
  const gu = (await run('gu')).split('\n');
  const guHead = gu.indexOf('મહિના પ્રમાણે:');
  console.log('by month gu: heading at line ' + guHead + ' -> ' + JSON.stringify([gu[guHead + 1]]));
  assert.ok(guHead > 0, 'Gujarati heading, got ' + JSON.stringify(gu.slice(0, 30)));
  assert.match(gu[guHead + 1], /\(અત્યાર સુધી\)$/, 'Gujarati marks the live month, got "' + gu[guHead + 1] + '"');
});
