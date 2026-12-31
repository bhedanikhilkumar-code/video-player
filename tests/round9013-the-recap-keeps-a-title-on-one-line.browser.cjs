const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Today's recap is a plain-text list a person copies into a chat: one numbered line per video with its
  // link. A title holding a line break split that line, exactly as it did in the saved report (9011).
  const now = Date.now();
  const hist = [
    { id: 'dQw4w9WgXcQ', title: 'first line\nsecond line', ts: now - 60000, done: true },
    { id: 'aaaaaaaaaaa', title: 'plain title', ts: now - 120000, done: false },
  ];
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: a.hist }));
    const d = new Date(); const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1200, plays: 2, firstDay: key, videos: {}, days: { [key]: 1200 }, hours: { 20: 1200 } }));
  }, { hist });
  await boot();
  const recap = await p.evaluate(async () => {
    const b = document.getElementById('recapBtn'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 400));
    const box = document.getElementById('recapBox');
    return box ? box.value : null;
  });
  assert.ok(recap && recap.length, 'the recap was written, got ' + JSON.stringify(recap));
  const lines = String(recap).split('\n');
  // Round 9013: the entry read "1. first line" and then "second line - https://youtu.be/..." on the next
  // line, so the number and the link were on different lines and the list had an entry with no number.
  const first = lines.filter((l) => /^1\. /.test(l));
  assert.equal(first.length, 1, 'one numbered first entry, got ' + JSON.stringify(lines));
  assert.match(first[0], /first line second line - https:\/\/youtu\.be\/dQw4w9WgXcQ/, 'the entry carries its title and link on one line, got ' + JSON.stringify(first[0]));
  assert.ok(!lines.some((l) => /^second line/.test(l)), 'the title did not spill onto its own line, got ' + JSON.stringify(lines));
  console.log('PASS 9013: a recap entry keeps its title, its number and its link on one line, even when the title holds a line break');
});
