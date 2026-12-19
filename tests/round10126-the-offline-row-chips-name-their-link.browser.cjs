// Round 10126: the offline links card's rows carry Play, Queue and a bare "Remove", and none of them said which link they
// act on - a screen reader read "Play, Queue, Remove" down a list of saved links, the same gap round 10125 closed on the
// Recommended shelf. The chips are 46 px tall, so the target was already right; the name was not. Measured on the base:
// Play aria=null, Queue aria=null, and the remove chip said only "Remove".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (lang) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lang, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-offline-links.v1', JSON.stringify([{ id: 'aaaaaaaaaa1' }, { id: 'aaaaaaaaaa2' }]));
  };
  const rows = async () => p.evaluate(() => Array.from(document.querySelectorAll('.ol470-row')).slice(0, 2).map(r => ({
    text: r.textContent.trim().slice(0, 40),
    chips: Array.from(r.querySelectorAll('button')).map(b => ({ t: b.textContent.trim(), aria: b.getAttribute('aria-label') })),
  })));
  await p.evaluate(seed, 'en');
  await boot();
  await p.waitForTimeout(800);
  const en = await rows();
  assert.equal(en.length, 2, 'two saved links are listed');
  en.forEach(row => {
    row.chips.forEach(c => {
      assert.ok(c.aria, 'every chip has a name of its own: ' + JSON.stringify(row));
      assert.match(c.aria, /aaaaaaaaaa\d/, 'and the name carries the link it acts on: ' + JSON.stringify(c));
      if (/^(Play|Queue)$/.test(c.t)) assert.ok(c.aria.indexOf(c.t) === 0, 'the visible word comes first, per rule 1: ' + JSON.stringify(c));
    });
  });
  await p.evaluate(seed, 'hi');
  await boot();
  await p.waitForTimeout(800);
  const hi = await rows();
  hi.forEach(row => row.chips.forEach(c => {
    assert.match(c.aria, /aaaaaaaaaa\d/, 'the Hindi label carries the link too: ' + JSON.stringify(c));
    assert.doesNotMatch(c.aria, /^(Play|Queue)/, 'and it is in Hindi, not English: ' + JSON.stringify(c));
  }));
  assert.deepEqual(errors, []);
  console.log('PASS the offline row chips name the link they act on, in both languages');
}).catch(error => { console.error(error); process.exitCode = 1; });
