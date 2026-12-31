// Round 9332: the lyrics status says "Lyrics saved" only when the note is in the device store.
//
// lyricsSave() returns true whatever happened, because it hands the write to the round-467 merge helper, which
// catches a refusal and returns the value the store holds (round 9324). The status line under the lyrics box trusted
// that true, so on a device that refused the write it said "Lyrics saved" over lyrics that were nowhere - and the
// person closed the tab on that word. The status now asks the store: it holds either the note this tab just wrote or
// the one it had before, and the line says which.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  // The lyrics box is tied to a video the app knows by id, and a local file does not give it one - measured: with a
  // file loaded the box stays disabled and says "Load a video first, then add lyrics." So the source is the embed
  // stub round 3250 uses: the frame posts onReady and an infoDelivery, which is all the app needs to have a video.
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
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const b = document.getElementById('lyricsBox'); return b && !b.disabled; }, null, { timeout: 20000 });

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9332) window.__origSet9332 = Storage.prototype.setItem;
    window.__denyKey9332 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9332 && kk === window.__denyKey9332) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9332.call(this, kk, vv);
    };
  }, key);
  const type = (text) => p.evaluate(async (t) => {
    const b = document.getElementById('lyricsBox');
    b.value = t;
    b.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 900));
    return { status: (document.getElementById('lyricsStatus') || {}).textContent || '', stored: localStorage.getItem('vp-lyrics.v1') || '' };
  }, text);

  await denyKey('vp-lyrics.v1');
  const refused = await type('first line of the song');
  assert.match(refused.status, /Not saved/, 'a refused write is not called saved: ' + JSON.stringify(refused.status));
  assert.ok(!/first line of the song/.test(refused.stored), 'and the device store has no such lyrics: ' + JSON.stringify(refused.stored));

  // Room again: the same typing is saved and says so.
  await denyKey(null);
  const done = await type('second line of the song');
  assert.match(done.status, /Lyrics saved/, 'a write that landed is called saved: ' + JSON.stringify(done.status));
  assert.match(done.stored, /second line of the song/, 'and the device store has them: ' + JSON.stringify(done.stored));

  assert.deepEqual(errors, []);
  console.log('PASS the lyrics status asks the store before it says saved');
}).catch(e => { console.error(e); process.exitCode = 1; });
