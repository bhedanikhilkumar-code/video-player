const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  // find a weekend day and a weekday inside the last 100 days
  const now = new Date(); let sat = null, mon = null;
  for (let i = 1; i < 60 && (!sat || !mon); i++) {
    const d = new Date(now.getTime() - i * 86400000);
    if (!sat && d.getDay() === 6) sat = d;
    if (!mon && d.getDay() === 1) mon = d;
  }
  const days = {}; days[dk(sat)] = 3600; days[dk(mon)] = 1200; days[dk(new Date(mon.getTime() - 7 * 86400000))] = 1200;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 6000, plays: 4, videos: { dQw4w9WgXcQ: { secs: 6000, plays: 4, title: 'T' } }, days: s.days, hours: { 21: 6000 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
  }, { days, lang: 'en' });
  await boot();
  const en = await p.evaluate(() => { const e = document.getElementById('statsWend'); return { text: e.textContent.replace(/\u00a0/g, ' '), hidden: e.hidden }; });
  assert.ok(!en.hidden && en.text, 'the weekend line shows, got ' + JSON.stringify(en));
  assert.ok(/\(1 day\)/.test(en.text), 'the single weekend day is counted with its word, got "' + en.text + '"');
  assert.ok(/\(2 days\)/.test(en.text), 'the two weekdays are counted with their word, got "' + en.text + '"');
  assert.ok(!/\(\d+\)/.test(en.text), 'no bare number in brackets is left, got "' + en.text + '"');
  const texts = [en.text];
  for (const [lang, words] of [['hi', ['(1 दिन)', '(2 दिन)']], ['gu', ['(1 દિવસ)', '(2 દિવસ)']]]) {
    await p.evaluate((s) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang });
    await boot();
    const t = await p.evaluate(() => document.getElementById('statsWend').textContent.replace(/\u00a0/g, ' '));
    texts.push(t);
    words.forEach((w) => assert.ok(t.indexOf(w) !== -1, lang + ' counts carry the word ' + w + ', got "' + t + '"'));
    assert.ok(!/\(\d+\)/.test(t), lang + ' leaves no bare number, got "' + t + '"');
  }
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the weekend day counts carry their word in ' + texts.length + ' languages, and English reads "'
    + en.text.trim() + '"');
});
