// Run: node tests/round12430-the-two-add-chips-say-which-way-they-go.browser.cjs
//
// Round 12430 (playlists lane): the playlist card carried two chips one word apart whose actions are opposite. The row's
// "Add to queue" puts the playlist's videos into the queue; the More menu's "Add queue" put the queue's videos into the
// playlist. The app uses "Add to queue" everywhere it means the queue, so "Add queue" read as its short form and did the
// reverse - and only the chip's own refusal sentence said which way it went. The More chip names both ends now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [{ id: 'aaaaaaaaaaa', title: 'In the playlist' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'bbbbbbbbbbb', title: 'In the queue' }], favs: [], later: [], hist: [] }));
  });
  const store = () => p.evaluate(() => ({
    queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.map(x => x.id),
    playlist: JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0].items.map(x => x.id)
  }));
  const pressMore = (want) => p.evaluate(async (label) => {
    const li = document.querySelector('#plList .pl-item');
    let chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    if (!chips.some(b => (b.textContent || '').trim() === label)) {
      const more = chips.filter(b => /^More/.test((b.textContent || '').trim()))[0];
      if (more) { more.click(); await new Promise(r => setTimeout(r, 300)); }
      chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    }
    const hit = chips.filter(b => (b.textContent || '').trim() === label)[0];
    if (!hit) return 'no chip: ' + chips.map(b => (b.textContent || '').trim()).filter(Boolean).join(' | ');
    hit.click(); await new Promise(r => setTimeout(r, 600));
    return 'clicked';
  }, want);

  // 1. the row chip adds the playlist to the queue
  await seed();
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.equal(await pressMore('Add to queue'), 'clicked', 'the row chip is called Add to queue');
  await p.waitForTimeout(600);
  let s = await store();
  assert.deepEqual(s.queue, ['bbbbbbbbbbb', 'aaaaaaaaaaa'], 'the row chip puts the playlist video in the queue: ' + JSON.stringify(s));
  assert.deepEqual(s.playlist, ['aaaaaaaaaaa'], 'and leaves the playlist alone');

  // 2. the More chip adds the queue to the playlist, and says so
  await seed();
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);
  const label = 'Add the queue to this playlist';
  const got = await pressMore(label);
  assert.equal(got, 'clicked', 'the More chip names both ends now: ' + got);
  await p.waitForTimeout(600);
  s = await store();
  assert.deepEqual(s.playlist, ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'it puts the queue video in the playlist: ' + JSON.stringify(s));
  assert.deepEqual(s.queue, ['bbbbbbbbbbb'], 'and leaves the queue alone');

  // 3. the chip that read as the short form of the other one is gone from the menu
  const labels = await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item .pl-acts button')).map(b => (b.textContent || '').trim()));
  assert.equal(labels.indexOf('Add queue'), -1, 'no chip is called "Add queue" any more: ' + JSON.stringify(labels));

  assert.deepEqual(errors, []);
  console.log('PASS the two add chips say which way they go');
}).catch(e => { console.error(e); process.exitCode = 1; });
