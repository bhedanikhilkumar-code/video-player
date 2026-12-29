const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // A title with a line break in it, which YouTube titles really hold. The saved report is plain text
  // with one entry per line, so a title that carries its own newline splits the entry in two.
  const videos = { dQw4w9WgXcQ: { secs: 900, plays: 2, title: 'first line\nsecond line' }, aaaaaaaaaaa: { secs: 800, plays: 2, title: 'plain title' } };
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1700, plays: 4, firstDay: a.first, videos: a.videos, days: a.days, hours: { 20: 1700 } }));
  }, { videos, days: { [ago(0)]: 1700 }, first: ago(0) });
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
  assert.ok(txt && txt.length, 'the text file was written, got ' + JSON.stringify(txt));
  const lines = String(txt).split('\n');
  const at = lines.findIndex((l) => /^Most watched/.test(l));
  assert.ok(at >= 0, 'the report has a Most watched section, got ' + JSON.stringify(lines.slice(0, 6)));
  // Round 9011: the entry for a video whose title holds a line break was written as "1. first line" and
  // then "second line · 15 min · 2 plays" on the next line - the number on one line and its figures on
  // another, so a numbered list in a plain-text report read as two broken entries. The title is one
  // line in the report now, and every numbered entry carries its own figures.
  const first = lines[at + 1];
  assert.match(first, /^1\. /, 'the first entry starts with its number, got ' + JSON.stringify(first));
  assert.match(first, /\u00b7 \d+ (sec|min|hr)/, 'the first entry carries its figures on the same line, got ' + JSON.stringify(first));
  assert.ok(first.indexOf('first line second line') !== -1, 'the title is one line in the report, got ' + JSON.stringify(first));
  assert.ok(!/^second line/.test(lines[at + 2]), 'the title did not spill onto the next line, got ' + JSON.stringify(lines[at + 2]));
  const numbered = lines.filter((l) => /^\d+\. /.test(l));
  assert.equal(numbered.length, 2, 'two entries, two numbered lines, got ' + JSON.stringify(numbered));
  console.log('PASS 9011: a title with a line break stays on its entry\'s line, and every numbered entry carries its own figures');
});
