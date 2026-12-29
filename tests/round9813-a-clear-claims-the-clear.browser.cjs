// Round 9813: a single note and a single set of lyrics say "cleared" only when the device took the clear.
//
// The Clear button on the Note card and the Clear lyrics button on the Lyrics card both emptied the box, wrote, and
// then said the thing was cleared without reading what the write answered. On a device that refused the write the
// store kept the note (measured: vp-notes.v1 still held "a note a person wrote" while the toast said "Note cleared"),
// and the lyrics stayed in the store and came straight back into the box under the words "Lyrics cleared". The
// reload after that brought the note back under a note that said it was gone. Round 9322 gave the Clear-all chip the
// same reading; these two single-item clears were left behind. A refusal now puts the words back, offers no Undo for a
// clear that did not happen, and says why in the app's one refusal sentence.
//
// The refusal is injected at the storage boundary for the key each clear writes. A store filled to its last byte
// cannot show this: clearing a note writes a smaller record, and a smaller write always fits.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  // A local file gives the app no video id, so the Note and Lyrics cards stay disabled; the embed stub round 3250
  // uses posts onReady and an infoDelivery, which is all the app needs to have a video.
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: 'a note a person wrote' }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ dQw4w9WgXcQ: 'a lyric line a person pasted' }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => {
    const n = document.getElementById('noteBox'), l = document.getElementById('lyricsBox');
    return n && l && !n.disabled && !l.disabled;
  }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9813) window.__origSet9813 = Storage.prototype.setItem;
    window.__denyKey9813 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9813 && kk === window.__denyKey9813) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9813.call(this, kk, vv);
    };
  }, key);
  const read = () => p.evaluate(() => ({
    noteBox: (document.getElementById('noteBox') || {}).value || '',
    lyricBox: (document.getElementById('lyricsBox') || {}).value || '',
    notes: localStorage.getItem('vp-notes.v1') || '',
    lyrics: localStorage.getItem('vp-lyrics.v1') || '',
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim(),
    undoOffered: !!document.querySelector('#vpToast .vp-undo'),
  }));
  // One note at a time, and the toast keeps its last words after it hides - so the wait is for the show class to go
  // off, not for the text to empty (reading the text twice reads the same stale sentence).
  const quiet = () => p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && !t.classList.contains('show'); }, null, { timeout: 25000 });

  // ---- the Note card's Clear
  await denyKey('vp-notes.v1');
  await p.click('#noteClearBtn');
  await p.waitForTimeout(1200);
  const noteRefused = await read();
  assert.doesNotMatch(noteRefused.toast, /Note cleared/, 'a refused clear is not called cleared: ' + noteRefused.toast);
  assert.match(noteRefused.toast, /Could not save/, 'and the refusal is named: ' + noteRefused.toast);
  assert.match(noteRefused.notes, /a note a person wrote/, 'the device store still has the note: ' + noteRefused.notes);
  assert.equal(noteRefused.noteBox, 'a note a person wrote', 'and the note is still on screen: ' + JSON.stringify(noteRefused.noteBox));
  assert.equal(noteRefused.undoOffered, false, 'no Undo is offered for a clear that did not happen');

  await denyKey(null);
  await quiet();
  await p.click('#noteClearBtn');
  await p.waitForTimeout(900);
  const noteDone = await read();
  assert.equal(noteDone.toast, 'Note cleared', 'a clear that landed is announced: ' + noteDone.toast);
  assert.equal(noteDone.notes, '{}', 'and the store is empty: ' + noteDone.notes);
  assert.equal(noteDone.noteBox, '', 'and the box is empty');

  // ---- the Lyrics card's Clear lyrics
  await quiet();
  await denyKey('vp-lyrics.v1');
  await p.click('#lyricsClearBtn');
  await p.waitForTimeout(1200);
  const lyrRefused = await read();
  assert.doesNotMatch(lyrRefused.toast, /Lyrics cleared/, 'a refused clear is not called cleared: ' + lyrRefused.toast);
  assert.match(lyrRefused.toast, /Could not save/, 'and the refusal is named: ' + lyrRefused.toast);
  assert.match(lyrRefused.lyrics, /a lyric line a person pasted/, 'the device store still has the lyrics: ' + lyrRefused.lyrics);
  assert.equal(lyrRefused.lyricBox, 'a lyric line a person pasted', 'and the words are still on screen: ' + JSON.stringify(lyrRefused.lyricBox));
  assert.equal(lyrRefused.undoOffered, false, 'no Undo is offered for a clear that did not happen');

  await denyKey(null);
  await quiet();
  await p.click('#lyricsClearBtn');
  await p.waitForTimeout(900);
  const lyrDone = await read();
  assert.equal(lyrDone.toast, 'Lyrics cleared', 'a clear that landed is announced: ' + lyrDone.toast);
  assert.equal(lyrDone.lyrics, '{}', 'and the store is empty: ' + lyrDone.lyrics);
  assert.equal(lyrDone.lyricBox, '', 'and the box is empty');

  assert.deepEqual(errors, []);
  console.log('PASS a single note and a single set of lyrics claim the clear only when the device took it');
}).catch(e => { console.error(e); process.exitCode = 1; });
