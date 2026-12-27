// Round 15037 (w9-notes): the lyrics hint says when two lines share one time, because only the later one shows.
//
// Measured on the base with lines timed 10 and 10: "Copy this line" at 20 s copies the second one, and the first line can
// never be the current line - the card said nothing about a line that is there in the box and never shows.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
const stub = (dur) => `<script>var T=20,D=${dur};function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=60)clearInterval(iv);},300);</script>`;
const SENT = 'share the same time';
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
    await p.waitForTimeout(2200);
    await p.fill('#lyricsBox', 'FIRST\nSECOND');
    await p.waitForTimeout(1800);
    return p.evaluate(() => (document.getElementById('lyricsHint') || {}).textContent || '');
  };
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: stub(100) }));
  const dup = await state([10, 10]);
  assert.ok(dup.indexOf(SENT) >= 0, 'a shared time is named, got: ' + JSON.stringify(dup.slice(-160)));
  const apart = await state([10, 40]);
  assert.ok(apart.indexOf(SENT) < 0, 'two different times say nothing extra, got: ' + JSON.stringify(apart.slice(-160)));
  assert.ok(apart.length > 20, 'the plain hint is still there, got: ' + JSON.stringify(apart));
  assert.deepEqual(errors, []);
  console.log('round 15037 ok: a shared time is named, different times stay quiet');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
