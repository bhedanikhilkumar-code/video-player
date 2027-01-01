// Round 10057: a library that promises every video and cuts at forty says so.
//
// Four cards under the notes and lyrics panels say "Every video with ... on this device" and draw at most forty rows
// (saved words, a voice note, a typed note, a photo note). With more than forty in the store the sentence promised
// everything while the rest sat unlisted and nothing said so - the same false promise round 10055 fixed on the moments
// card. The card names the cut now, and a list that fits still says nothing about a cap.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (n) => p.evaluate((count) => {
    const notes = {}, lyrics = {}, photos = {}, voices = {};
    for (let i = 0; i < count; i++) {
      const id = 'vid' + String(i).padStart(8, '0');
      notes[id] = 'note ' + i;
      lyrics[id] = 'line one ' + i + '\nline two';
      photos[id] = { d: 'data:image/png;base64,iVBORw0KGgo=', t: 1700000000000 + i };
      voices[id] = { d: 'data:audio/webm;base64,AAAA', s: 12, t: 1700000000000 + i };
    }
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify(notes));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify(lyrics));
    localStorage.setItem('vp-vphotos.v1', JSON.stringify(photos));
    localStorage.setItem('vp-vnotes.v1', JSON.stringify(voices));
  }, n);
  const CARDS = [['lyricLibList377', 'saved words'], ['vnoteLibList380', 'voice note'], ['noteLibList381', 'note'], ['vphotoLibList381', 'photo note']];
  const read = () => p.evaluate((cards) => cards.map(([id, what]) => {
    const el = document.getElementById(id);
    return { what, text: el ? el.textContent.replace(/\s+/g, ' ').trim() : 'missing', rows: el ? el.children.length : -1 };
  }), CARDS);

  await seed(5);
  await boot();
  await p.waitForTimeout(1400);
  const small = await read();
  for (const c of small) {
    assert.ok(c.rows > 0, 'the ' + c.what + ' library card is on the page: ' + JSON.stringify(c));
    assert.ok(c.text.indexOf('Showing ') < 0, 'a ' + c.what + ' list that fits says nothing about a cap: ' + JSON.stringify(c.text.slice(0, 160)));
  }

  await seed(45);
  await boot();
  await p.waitForTimeout(1400);
  const big = await read();
  for (const c of big) {
    assert.ok(c.text.indexOf('Showing 40 of 45') >= 0, 'the ' + c.what + ' list cut at forty says so: ' + JSON.stringify(c.text.slice(0, 200)));
  }

  assert.deepEqual(errors, []);
  console.log('PASS a library that promises every video names the cut at forty');
}).catch(e => { console.error(e); process.exitCode = 1; });
