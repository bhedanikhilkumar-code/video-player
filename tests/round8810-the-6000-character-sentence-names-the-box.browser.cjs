// Run: node tests/round8810-the-6000-character-sentence-names-the-box.browser.cjs
// Round 8810 (w6): picking a text file of links writes it into the paste box, and the box holds 6000 characters - including
// any links already typed there. The line that follows said "Only the first 6000 characters of that file were read", which
// is not what the code does: it keeps 6000 minus what was already typed, so a person with a box half full was told 6000 of
// the file's characters were read when fewer were. The sentence names the box now, which is true whatever is already typed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });

  const file = path.join(os.tmpdir(), 'vp-8810-long-list.txt');
  const lines = [];
  for (let i = 0; i < 400; i++) lines.push('https://www.youtube.com/watch?v=' + ('abc00000' + String(i).padStart(3, '0')).slice(-11));
  fs.writeFileSync(file, lines.join('\n'));

  // A box that already holds typed links, the state the sentence has to be true in.
  const typed = 'https://www.youtube.com/watch?v=typed000001\n'.repeat(20);
  await p.evaluate((t) => { const b = document.getElementById('plPasteBox'); if (b) b.value = t; }, typed);
  await p.setInputFiles('#queueTxtFile', file);
  await p.waitForTimeout(1500);

  const read = await p.evaluate(() => {
    const texts = Array.from(document.querySelectorAll('*')).map((e) => (e.textContent || '')).filter((t) => t.indexOf('6000') >= 0 && t.length < 400);
    return Array.from(new Set(texts));
  });
  const line = read.find((t) => /6000/.test(t) && /(characters|box|file)/.test(t));
  assert.ok(line, 'the line about the 6000-character limit is on screen: ' + JSON.stringify(read));
  assert.match(line, /fit in the box/, 'the sentence names the box, which is where the 6000 characters are: ' + line);
  assert.doesNotMatch(line, /of that file were read/, 'and it no longer claims 6000 of the file\'s characters were read: ' + line);
  fs.unlinkSync(file);
});
