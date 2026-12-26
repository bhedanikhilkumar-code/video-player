// Round NNNNN (w11): the saved lyrics row plays the video it names.
//
// The Saved lyrics card lists every video with words on this device, and each row's own words promise "Tap one to play it
// with its lyrics". The row's handler called playAt(id, 0), which is not in its scope: measured on the base, tapping a row
// threw "playAt is not defined" in the page, the link box stayed empty and nothing played - the row turned Show on video on
// and then did nothing, under an accessible name that said it would play the video.
//
// The row uses the same play path every other card uses now: the link box and loadVideo, which is what the moments library,
// the global finder and the note-at-a-time card all call.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';
const C = 'zzz111yyy22';

test(async ({ p, boot }) => {
  await p.evaluate(([A, C]) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: A, title: 'Known video', at: Date.now() }] }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ [A]: 'first line\nsecond line', [C]: 'other first' }));
  }, [A, C]);
  await boot();

  const rows = await p.evaluate(() => Array.from(document.querySelectorAll('#lyricLibList377 button')).map((b) => ({ text: (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 44), label: b.getAttribute('aria-label') || '' })));
  assert.equal(rows.length, 2, 'both videos with words are listed: ' + JSON.stringify(rows));
  assert.notEqual(rows[0].label.indexOf('Play this video with its lyrics'), -1, 'and each row promises to play it: ' + JSON.stringify(rows[0]));

  await p.evaluate(() => { const b = document.querySelector('#lyricLibList377 button'); if (b) b.click(); });
  await p.waitForTimeout(2000);

  const after = await p.evaluate(() => ({
    link: document.getElementById('linkInput').value,
    show: document.getElementById('lyricsShowBtn').getAttribute('aria-pressed'),
    frame: !!document.querySelector('#frameBox iframe, iframe'),
  }));
  assert.notEqual(after.link.indexOf(A), -1, 'tapping the row puts that video in the link box: ' + JSON.stringify(after));
  assert.equal(after.show, 'true', 'and the lyrics are shown on the video, which is what the row promised: ' + JSON.stringify(after));
  assert.equal(after.frame, true, 'and a player was built for it: ' + JSON.stringify(after));

  console.log('PASS rows=' + JSON.stringify(rows.map((r) => r.text)) + ' after=' + JSON.stringify(after));
}).catch((e) => { console.error(e); process.exitCode = 1; });
