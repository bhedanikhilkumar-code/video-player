// Round 15050 (w9-notes): the lyrics count says how many lines carry a time.
//
// Measured on the base: the card reads "8 / 4000" for three lines whether or not their timings arrived. A file whose .lrc
// carried times and one that is plain words look the same, and the only way to find out is to tap Copy this line.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
const stub = () => `<script>var T=20,D=100;function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=60)clearInterval(iv);},300);</script>`;
const MARK = 'timed lines:';
require('/home/sandbox/work/video-player/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  const state = async (sync) => {
    await p.evaluate(({ ID, sync }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      if (sync) localStorage.setItem('vp-lyr-sync.v1', JSON.stringify({ [ID]: sync }));
    }, { ID, sync });
    await boot();
    await p.waitForTimeout(1200);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
    await p.click('#loadBtn');
    await p.waitForTimeout(2200);
    await p.fill('#lyricsBox', 'L1\nL2\nL3');
    await p.waitForTimeout(1800);
    return p.evaluate(() => (document.getElementById('lyricsCount') || {}).textContent || '');
  };
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: stub() }));
  const timed = await state([0, 30, 60]);
  assert.ok(timed.indexOf(MARK) >= 0, 'a timed file says how many lines carry a time, got: ' + JSON.stringify(timed));
  assert.ok(timed.indexOf('3') >= 0, 'the number is the count of timed lines, got: ' + JSON.stringify(timed));
  const plain = await state(null);
  assert.ok(plain.indexOf(MARK) < 0, 'a file with no timings says nothing about timed lines, got: ' + JSON.stringify(plain));
  assert.match(plain, /^8 \/ 4000/, 'the character count is still there, got: ' + JSON.stringify(plain));
  assert.deepEqual(errors, []);
  console.log('round 15050 ok: timed lines counted, plain lyrics unchanged');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
