// Round 15025 (w9-notes): the lyrics card says when the saved timings run past the end of the video.
//
// Measured on the base with a 100 s video and three lines timed 0 / 30 / 300: the card said nothing, and the last line can
// never show because the video ends long before it. A .lrc for a longer edit, or a wrong song, leaves the person with
// silent lyrics and no sentence saying why.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
const stub = (dur) => `<script>var T=10,D=${dur};function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=60)clearInterval(iv);},300);</script>`;
const SENT = 'timed past the end';
require('/home/sandbox/work/video-player/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  const state = async (sync) => {
    await p.evaluate(({ ID, sync }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-lyr-sync.v1', JSON.stringify({ [ID]: sync }));
    }, { ID, sync });
    await boot();
    await p.waitForTimeout(1200);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
    await p.click('#loadBtn');
    await p.waitForTimeout(2500);
    await p.fill('#lyricsBox', 'L1\nL2\nL3');
    await p.waitForTimeout(1800);
    return p.evaluate(() => (document.getElementById('lyricsHint') || {}).textContent || '');
  };
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: stub(100) }));
  const over = await state([0, 30, 300]);
  assert.ok(over.indexOf(SENT) >= 0, 'timings past the end are named, got: ' + JSON.stringify(over.slice(-160)));
  const fits = await state([0, 30, 60]);
  assert.ok(fits.indexOf(SENT) < 0, 'timings inside the video say nothing extra, got: ' + JSON.stringify(fits.slice(-160)));
  assert.ok(fits.length > 20, 'the plain hint is still there, got: ' + JSON.stringify(fits));
  assert.deepEqual(errors, []);
  console.log('round 15025 ok: past-the-end timings named, fitting timings silent');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
