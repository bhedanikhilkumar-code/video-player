const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // The report copies the card's own lines, and the insights line names the most replayed video. A
  // title with a line break in it therefore reached the report through a line nobody thought of as a
  // title - round 9011 fixed the Most watched entry, and the same title still split this line.
  const videos = { dQw4w9WgXcQ: { secs: 900, plays: 4, title: 'first line\nsecond line' } };
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 4, firstDay: a.first, videos: a.videos, days: { [a.d0]: 1800 }, hours: { 20: 1800 } }));
  }, { videos, first: ago(0), d0: ago(0) });
  await boot();
  const txt = await p.evaluate(async () => {
    window.__txt = null;
    const orig = URL.createObjectURL;
    URL.createObjectURL = function (b) { try { const fr = new FileReader(); fr.onload = function () { window.__txt = String(fr.result); }; fr.readAsText(b); } catch (e) {} return 'blob:t'; };
    const b = document.getElementById('statsTxtBtn'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 700));
    URL.createObjectURL = orig;
    return window.__txt;
  });
  assert.ok(txt && txt.length, 'the report was written, got ' + JSON.stringify(txt));
  const lines = String(txt).split('\n');
  // Round 9012: every line the report copies from the card is one line of the report. A title with a
  // line break in it split the insights line into "… Most replayed: first line" and "second line
  // (4 plays)", so the figure sat on a line with no label and the label on a line with no figure.
  const insight = lines.filter((l) => /Most replayed/.test(l));
  assert.equal(insight.length, 1, 'the insights line appears once, got ' + JSON.stringify(insight));
  assert.match(insight[0], /Most replayed: first line second line \(4 plays\)/, 'the insights line carries its title on one line, got ' + JSON.stringify(insight[0]));
  assert.ok(!lines.some((l) => /^second line/.test(l)), 'no line begins with the title\'s second half, got ' + JSON.stringify(lines.filter((l) => /^second line/.test(l))));
  console.log('PASS 9012: a card line copied into the report stays one line, even when the title it names holds a line break');
});
