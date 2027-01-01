/* Round (w6): the playlist card's Videos chip announced "Videos (2 - Show the videos in this playlist: Mix" - the visible
   words glued onto the chip's own label by the name pass, the bracket left open, because the chip's own label never carried
   the count it shows. The label leads with the words on screen and the count now, so the pass leaves it alone. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  const chip = () => p.evaluate(() => {
    const c = document.querySelector('#plList .plv-chip');
    return c ? { text: (c.textContent || '').trim(), label: c.getAttribute('aria-label') || '' } : null;
  });
  const first = await chip();
  assert.ok(first, 'the playlist card has a Videos chip');
  console.log('closed: ' + JSON.stringify(first));
  assert.equal(first.text, 'Videos (2)', 'the chip still shows the count on screen: ' + JSON.stringify(first));
  assert.equal(first.label, 'Videos (2): Show the videos in this playlist: Mix', 'the chip says the same thing in a sentence that stands on its own: ' + JSON.stringify(first));
  assert.ok(!/\(\d+ - /.test(first.label), 'no dangling bracket in the name: ' + JSON.stringify(first));
  const open = first.label.replace(/^Videos \(2\): /, '').split(':')[0];
  assert.equal(open, 'Show the videos in this playlist', 'and it says what the press does: ' + JSON.stringify(first));

  // Pressing it flips the sentence, not the shape of it.
  await p.evaluate(() => { const c = document.querySelector('#plList .plv-chip'); if (c) c.click(); });
  await p.waitForTimeout(700);
  const second = await chip();
  console.log('open: ' + JSON.stringify(second));
  assert.equal(second.label, 'Videos (2): Hide the videos in this playlist: Mix', 'the open chip says it hides them: ' + JSON.stringify(second));
  assert.equal(second.text, 'Videos (2)', 'and still shows the count: ' + JSON.stringify(second));
});
