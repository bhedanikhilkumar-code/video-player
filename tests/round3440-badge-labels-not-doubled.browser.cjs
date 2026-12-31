const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 40; i++) { const d = new Date(Date.now() - i * 86400000); days[dk(d)] = 3600; total += 3600; }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { st: { total, plays: 60, videos: { a: { secs: total, plays: 60, title: 'Vid' } }, days, hours: { 20: total } } });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
  await p.waitForTimeout(600); // the accessibility pass settles after 250ms
  const chips = await p.evaluate(() => [...document.querySelectorAll('#badges .badge-chip')].map((c) => ({ text: c.textContent.trim(), aria: c.getAttribute('aria-label') || '' })));
  assert.ok(chips.length >= 6, 'the badges are drawn, got ' + chips.length);
  for (const c of chips) {
    assert.ok(!/^[\uFE00-\uFE0F]/.test(c.aria), 'no label starts with a stray variation selector: ' + JSON.stringify(c));
    const name = c.text.replace(/^[^\p{L}\p{N}]+/u, '').trim();
    const hits = c.aria.split(name).length - 1;
    assert.equal(hits, 1, 'the label names the badge once (' + name + '): ' + JSON.stringify(c));
  }
  const hour = chips.find((c) => /One hour/.test(c.text));
  assert.ok(hour && /^One hour - earned!$/.test(hour.aria), 'the hour badge reads its name once, got ' + JSON.stringify(hour));
  const owl = chips.find((c) => /Night owl/.test(c.text));
  assert.ok(owl && /Night owl - locked: /.test(owl.aria), 'a locked badge still says how to earn it, got ' + JSON.stringify(owl));
  console.log('PASS the badge labels name each badge once');
});
