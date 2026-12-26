// Round 10409: the lyrics finder's count follows the lyrics, not only the query.
//
// Measured on the tree before this fix: search "chorus" in the lyrics finder (the card says "1 of 1 matches"), then edit
// the lyrics so the word is gone. The card kept saying "1 of 1 matches" about a text with no match in it, until the person
// typed in the query box again. The notes finder already re-reads its store on a write (round 10407); this is the same
// reader question on vp-lyrics.v1, where the finder reads the box and the box is what the person edits.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ vid00000001: 'first line\nchorus line' }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  const msg = () => p.evaluate(() => (document.getElementById('lyrFindMsg') || {}).textContent);
  const search = async (q) => { await p.evaluate((query) => { const i = document.getElementById('lyrFindQ'); i.value = query; i.dispatchEvent(new Event('input')); }, q); await p.waitForTimeout(700); };
  const writeLyrics = async (text) => { await p.evaluate((t) => { const b = document.getElementById('lyricsBox'); b.value = t; b.dispatchEvent(new Event('input')); }, text); await p.waitForTimeout(1500); };

  await search('chorus');
  const found = await msg();
  assert.ok(/1 of 1/.test(found), 'the search finds the one line: ' + JSON.stringify(found));

  // the edit that removes the word: the card must stop claiming a match
  await writeLyrics('first line\nnothing to see');
  const afterEdit = await msg();
  assert.ok(!/of 1 matches|of \d+ matches/.test(afterEdit) || /No match/.test(afterEdit), 'the card stops claiming a match once the lyrics no longer hold the word: ' + JSON.stringify(afterEdit));

  // and a second edit that puts the word back: the count returns without a new query
  await writeLyrics('first line\nchorus again\nchorus twice');
  const back = await msg();
  assert.ok(/2/.test(back), 'the count comes back with the word, without a new query: ' + JSON.stringify(back));

  // the person's caret is where they left it: a recount that re-ran the finder would focus the box and select the hit.
  // The query still matches after the edit, so that difference would show.
  await search('line');
  // the caret is read BEFORE the edit event is dispatched, so what is compared is the handler's own effect on it
  const caret = await p.evaluate(() => {
    const b = document.getElementById('lyricsBox');
    b.value = 'first line\nchorus again\nchorus twice';
    b.focus();
    b.setSelectionRange(2, 7);
    return { start: b.selectionStart, end: b.selectionEnd, focused: document.activeElement === b };
  });
  await p.evaluate(() => { document.getElementById('lyricsBox').dispatchEvent(new Event('input')); });
  await p.waitForTimeout(900);
  const caretAfter = await p.evaluate(() => { const b = document.getElementById('lyricsBox'); return { start: b.selectionStart, end: b.selectionEnd, focused: document.activeElement === b }; });
  assert.deepEqual(caretAfter, caret, 'the recount leaves the caret and the focus where the person had them: ' + JSON.stringify({ caret, caretAfter }));

  assert.deepEqual(errors, []);
  console.log('PASS the lyrics finder recounts when the lyrics change');
}).catch(e => { console.error(e); process.exitCode = 1; });
