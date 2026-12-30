// With "Include notes" on, a video found only through its note shows the note under its title with
// the matched word marked - on every library row except the Continue watching card. Those rows
// carried no data-vid, which is how the note and tag lines look up the video they explain, so a
// card row was counted in the summary ("Continue watching 1") and then said nothing about why it
// was there, while the same video's History row right below explained itself. The card's rows
// carry the id now, so the note line and the tag line reach them. Round 5629.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaaaaaaaaa1', title: 'Alpha queued', dur: 600, ts: now }],
      later: [], favs: [],
      hist: [{ id: 'gggggggggg1', title: 'Golf partial', dur: 600, ts: now, t: 200 }]
    }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({
      aaaaaaaaaa1: 'buy strings for the guitar',
      gggggggggg1: 'strings practice half done'
    }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ gggggggggg1: ['guitar-strings'] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(500);

  const notesChip = await p.evaluate(() => {
    const b = document.getElementById('libNotesBtn');
    if (!b) return 'missing';
    b.click();
    return b.textContent.trim();
  });
  assert.equal(notesChip, 'Include notes: on', 'the Include notes chip is on (' + notesChip + ')');
  await p.waitForTimeout(400);

  const row = (sel) => p.evaluate((s) => {
    const ul = document.getElementById(s);
    const li = ul && [...ul.children].find(x => x.style.display !== 'none' && !x.classList.contains('hist-day'));
    if (!li) return null;
    const note = li.querySelector('.lib-notehit5559');
    const tag = li.querySelector('.lib-taghit5560');
    return {
      text: li.textContent.trim().slice(0, 60),
      vid: li.getAttribute('data-vid'),
      note: note ? note.textContent.trim() : null,
      noteMarks: note ? [...note.querySelectorAll('.lshl5558')].map(m => m.textContent) : [],
      tag: tag ? tag.textContent.trim() : null,
      tagMarks: tag ? [...tag.querySelectorAll('.lshl5558')].map(m => m.textContent) : []
    };
  }, sel);
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());

  await p.fill('#libSearch', 'strings');
  await p.waitForTimeout(600);
  assert.match(await msg(), /Continue watching 1/, 'the search finds the half-watched video (' + await msg() + ')');
  const cont = await row('continueList');
  assert.ok(cont, 'the Continue watching card shows it');
  assert.equal(cont.note, 'Note: strings practice half done',
    'the card row says the note is why it is here (' + (cont && cont.note) + ')');
  assert.deepEqual(cont.noteMarks, ['strings'], 'with the matched word marked (' + JSON.stringify(cont && cont.noteMarks) + ')');
  const hist = await row('histList');
  assert.equal(hist && hist.note, 'Note: strings practice half done', 'the History row says the same (' + (hist && hist.note) + ')');
  const queue = await row('queueList');
  assert.equal(queue && queue.note, 'Note: buy strings for the guitar', 'and the queue row keeps its own note line (' + (queue && queue.note) + ')');

  // The tag line reads the same id, so it reaches the card too.
  await p.fill('#libSearch', 'tag:guitar-strings');
  await p.waitForTimeout(600);
  const contTag = await row('continueList');
  assert.ok(contTag, 'the tagged video is on the card');
  assert.equal(contTag.tag, 'Tag: guitar-strings', 'and the card row names the tag that matched (' + (contTag && contTag.tag) + ')');
  assert.deepEqual(contTag.tagMarks, ['guitar-strings'], 'with the tag marked (' + JSON.stringify(contTag && contTag.tagMarks) + ')');

  await p.fill('#libSearch', '');
  await p.waitForTimeout(500);
  const clean = await row('continueList');
  assert.equal(clean.note, null, 'clearing the box takes the note line away again');
  assert.equal(clean.tag, null, 'and the tag line with it');

  // The card keeps its own row attribute, so the long-press quick actions sheet (which acts on
  // .lib-item[data-vid] rows inside the library lists) is left exactly as it was for this card.
  await p.evaluate(() => {
    const li = document.querySelector('#continueList li');
    if (!li) return;
    const r = li.getBoundingClientRect();
    li.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: r.x + 10, clientY: r.y + 10 }));
  });
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => document.querySelectorAll('.lpa-sheet281').length), 0,
    'a long press on a card row opens no quick actions sheet');

  assert.deepEqual(errors, []);
  console.log('PASS the Continue watching card says why a note or tag match is there');
});
