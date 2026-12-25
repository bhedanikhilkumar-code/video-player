// Round 10125: the Recommended shelf's rows carry a Play and a Hide chip, and neither named the file it acts on - a screen
// reader heard "Play, Play, Hide, Hide" down a list of files. The card's Clear chips already name their store
// ("Clear Library (lists and history) (vp-library.v1)"), and the app's convention is visible text, then " - ", then the
// description (guard rule 1), so the shelf chips say "Play - one.mp4" and "Hide - one.mp4" in whichever language is on.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (lang) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'one.mp4': { p: 3, t: 1797473000, d: 600 }, 'two.mp4': { p: 1, t: 1797472000, d: 300 } }));
  };
  const labels = async () => p.evaluate(() => Array.from(document.querySelectorAll('#lpRecsList505 .pl-item')).slice(0, 2).map(li => ({
    text: (li.querySelector('.pl-name') || {}).textContent || '',
    chips: Array.from(li.querySelectorAll('button')).map(b => ({ t: b.textContent.trim(), aria: b.getAttribute('aria-label') })),
  })));
  await p.evaluate(seed, 'en');
  await boot();
  const en = await labels();
  assert.equal(en.length, 2, 'two shelf rows');
  en.forEach(row => {
    row.chips.forEach(c => {
      assert.ok(c.aria, 'every chip has a name of its own: ' + JSON.stringify(row));
      assert.match(c.aria, new RegExp(row.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'and the name carries the file it acts on: ' + JSON.stringify(c));
      assert.ok(c.aria.indexOf(c.t) === 0, 'the visible word comes first, per rule 1: ' + JSON.stringify(c));
    });
  });
  await p.evaluate(seed, 'hi');
  await boot();
  const hi = await labels();
  hi.forEach(row => row.chips.forEach(c => {
    assert.match(c.aria, new RegExp(row.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'the Hindi label carries the file too: ' + JSON.stringify(c));
    assert.doesNotMatch(c.aria, /^(Play|Hide)/, 'and it is in Hindi, not English: ' + JSON.stringify(c));
  }));
  assert.deepEqual(errors, []);
  console.log('PASS the shelf chips name the file they act on, in both languages');
}).catch(error => { console.error(error); process.exitCode = 1; });
