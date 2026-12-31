/* Round (w6): the app's name pass strips trailing punctuation from a button's visible words, so a count in brackets lost its
   closing bracket and the accessible name read "Videos (2 - Show the videos in this playlist: Mix". A bracket that closes
   one the words open is part of the words. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'One' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);

  // Three buttons the pass has never seen: a count in brackets, a bracketed word, and plain words.
  await p.evaluate(() => {
    const host = document.createElement('div');
    host.id = 'parenW6Host';
    const mk = (id, text, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = id;
      b.textContent = text;
      b.setAttribute('aria-label', label);
      host.appendChild(b);
    };
    mk('parenW6Count', 'Videos (2)', 'Show the videos in this playlist: Mix');
    mk('parenW6Word', 'Save (draft)', 'Store it for later');
    mk('parenW6Plain', 'Clear queue', 'Empty every waiting video');
    document.body.appendChild(host);
  });
  await p.waitForTimeout(900);

  const labels = await p.evaluate(() => ({
    count: document.getElementById('parenW6Count').getAttribute('aria-label'),
    word: document.getElementById('parenW6Word').getAttribute('aria-label'),
    plain: document.getElementById('parenW6Plain').getAttribute('aria-label'),
  }));
  console.log('labels: ' + JSON.stringify(labels));
  assert.equal(labels.count, 'Videos (2) - Show the videos in this playlist: Mix',
    'a count in brackets keeps its closing bracket in the name: ' + JSON.stringify(labels.count));
  assert.equal(labels.word, 'Save (draft) - Store it for later',
    'a bracketed word keeps its bracket, and the pair gains no extra one: ' + JSON.stringify(labels.word));
  assert.equal(labels.plain, 'Clear queue - Empty every waiting video',
    'plain words are still put in front of the label: ' + JSON.stringify(labels.plain));

  // The playlist card's own chip keeps the shape round 16820 gave it.
  const chip = await p.evaluate(() => {
    const c = document.querySelector('#plList .plv-chip');
    return c ? c.getAttribute('aria-label') : '';
  });
  console.log('chip: ' + JSON.stringify(chip));
  assert.ok(!/\(\d+ - /.test(chip), 'the Videos chip has no dangling bracket: ' + JSON.stringify(chip));
});
