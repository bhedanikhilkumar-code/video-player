// Round 9006: "Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here." is
// advice that cannot help when the reason the card is empty is a search word - it reads as an accusation
// about the person's watching. The render path already keeps it off screen while the box has text, but
// nothing pinned that: a refactor that dropped the condition would say it again, silently. This holds it:
// during a search the card's own sentence must not render, whatever the reason.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (hist) => p.evaluate((h) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: h }));
  }, hist);
  const look = () => p.evaluate(() => ({
    line: (document.getElementById('libSearchMsg') || {}).textContent.trim(),
    said: (() => {
      const e = document.getElementById('continueEmpty');
      return e ? !e.hidden && e.offsetParent !== null : false;
    })(),
    rows: [...document.querySelectorAll('#continueList > *')].filter((x) => x.offsetParent !== null).length
  }));

  // A finished video and nothing in progress: the card's own sentence is the right answer with no search.
  await seed([{ id: 'dQw4w9WgXcQ', title: 'alpha one', dur: 900, ts: Date.now() - 60000, done: true }]);
  await boot();
  let st = await look();
  assert.equal(st.said, true, 'with no search the card says there is nothing to continue');

  // Any search at all: the card must not say it, because the word is why it is empty.
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.said, false, 'a word that matches a history row is not "nothing to continue" (' + JSON.stringify(st) + ')');

  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.said, false, 'and a word that matches nothing is not either (' + JSON.stringify(st) + ')');
  assert.equal(st.line, 'Nothing matches. Try another word.', 'the line above says why (' + st.line + ')');

  // A video genuinely in progress, under a word that matches it: the card shows the row, not a sentence.
  await seed([{ id: 'dQw4w9WgXcQ', title: 'alpha one', dur: 900, ts: Date.now() - 60000, t: 120, done: false }]);
  await boot();
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.rows, 1, 'the in-progress row is on screen (' + JSON.stringify(st) + ')');
  assert.equal(st.said, false, 'so the card has nothing to explain');
  console.log('PASS the continue card never says "nothing to continue" during a search');
}).catch((e) => { console.error(e); process.exitCode = 1; });
