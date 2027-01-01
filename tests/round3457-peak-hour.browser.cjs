const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const run = async (lang, hours) => {
    const days = {}; days[dk(new Date())] = 6000;
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 6000, plays: 4, videos: { dQw4w9WgXcQ: { secs: 6000, plays: 4, title: 'T' } }, days: s.days, hours: s.hours }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, hours, lang });
    await boot();
    return p.evaluate(() => {
      const e = document.getElementById('statsPeakHour');
      const sum = document.getElementById('statsHoursSum');
      return { text: e ? e.textContent : null, hidden: e ? e.hidden : null, sum: sum ? sum.textContent : null };
    });
  };
  const en = await run('en', { 21: 3600, 9: 1500, 14: 900 });
  assert.ok(en.text && !en.hidden, 'the peak hour line shows, got ' + JSON.stringify(en));
  assert.equal(en.text, 'Peak hour: 9 PM \u00b7 60%');
  assert.ok(en.sum && en.sum.length > 5, 'the day-part summary still shows');
  const hi = await run('hi', { 21: 3600, 9: 1500, 14: 900 });
  // The line's own label is a translation that can be reworded without the feature changing, so the
  // test reads its shape: a non-English label, the app's day word with the hour, and the share.
  assert.ok(/^[^:]+: (शाम|रात|सुबह|दोपहर) 9 \u00b7 60%$/.test(hi.text), 'Hindi names the line, got ' + hi.text);
  assert.ok(!/^Peak hour/.test(hi.text), 'the Hindi line is not the English label, got ' + hi.text);
  assert.ok(/रात 9|शाम 9|9 रात/.test(hi.text), 'Hindi hour name uses the app day word, got ' + hi.text);
  const gu = await run('gu', { 21: 3600, 9: 1500, 14: 900 });
  assert.ok(/^[^:]+: 9 (સાંજે|રાતે|સવારે|બપોરે) \u00b7 60%$/.test(gu.text), 'Gujarati names the line, got ' + gu.text);
  assert.ok(!/^Peak hour/.test(gu.text), 'the Gujarati line is not the English label, got ' + gu.text);
  const tiny = await run('en', { 21: 120 });
  assert.ok(!tiny.text || tiny.hidden, 'two minutes of hour data is not enough for a peak, got ' + JSON.stringify(tiny));
  const none = await run('en', {});
  assert.ok(!none.text || none.hidden, 'no hour data means no peak line');
  await run('en', { 21: 3600, 9: 1500, 14: 900 });
  const saved = await p.evaluate(() => {
    window.__blobText = null; const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    return window.__blobText;
  });
  const line = saved.split('\n').filter((l) => /^Peak hour: /.test(l));
  assert.equal(line.length, 1, 'the saved file carries the peak hour line, got ' + JSON.stringify(saved.split('\n').slice(0, 20)));
  const copied = await p.evaluate(async () => {
    window.__copied = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { window.__copied = t; return Promise.resolve(); } } });
    document.getElementById('statsCopyBtn').click();
    return true;
  });
  await p.waitForTimeout(300);
  const text = await p.evaluate(() => window.__copied);
  assert.ok(text && /Peak hour: /.test(text), 'the copied stats carry the peak hour line, got ' + JSON.stringify(text));
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the copied stats carry the peak hour line: "'
    + (text.split('\n').find((l) => l.startsWith('Peak hour: ')) || '').trim() + '"');
});
