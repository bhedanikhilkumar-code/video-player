// Round 15064 (w9-notes): a timed .lrc pasted into the lyrics box keeps the words and takes the timings.
//
// Measured on the base: pasting "[00:00.00]LINE ONE / [00:03.50]LINE TWO" stored the brackets as words, so the lyrics pane
// showed "[00:00.00]LINE ONE" on the video and the times in the file were ignored - the person had to retype the words and
// then tap Sync lines through the whole song.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
const LRC = '[ar:Rick Astley]\n[ti:Never Gonna Give You Up]\n[00:00.00]LINE ONE\n[00:03.50]LINE TWO';
require('/home/sandbox/work/video-player/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: `<script>var T=5,D=100;function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=60)clearInterval(iv);},300);</script>` }));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang:'en', langPick360:true, lowFxHinted:true })); localStorage.setItem('vp-library.v1', JSON.stringify({ queue:[], favs:[], later:[], hist:[] })); });
  await boot(); await p.waitForTimeout(1200);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
  await p.click('#loadBtn'); await p.waitForTimeout(2200);
  await p.evaluate((lrc) => {
    const box = document.getElementById('lyricsBox');
    box.focus(); box.value = '';
    const dt = new DataTransfer(); dt.setData('text/plain', lrc);
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, LRC);
  await p.waitForTimeout(2000);
  const st = await p.evaluate(() => ({
    box: (document.getElementById('lyricsBox') || {}).value || '',
    toast: (document.getElementById('vpToast') || {}).textContent.replace(/\s+/g, ' ').trim(),
    sync: (function () { try { return JSON.parse(localStorage.getItem('vp-lyr-sync.v1') || '{}').dQw4w9WgXcQ || null; } catch (e) { return 'threw'; } })(),
    count: (document.getElementById('lyricsCount') || {}).textContent || ''
  }));
  assert.equal(st.box, 'LINE ONE\nLINE TWO', 'the box keeps the words, not the timing codes, got: ' + JSON.stringify(st.box));
  assert.deepEqual(st.sync, [0, 3.5], 'the times from the file are the sync, got: ' + JSON.stringify(st.sync));
  assert.ok(/2/.test(st.toast) && /line/i.test(st.toast), 'the toast says how many lines came with their times, got: ' + JSON.stringify(st.toast));
  assert.ok(st.count.indexOf('timed lines: 2') >= 0, 'the count names the two timed lines, got: ' + JSON.stringify(st.count));
  assert.deepEqual(errors, []);
  console.log('round 15064 ok: a timed .lrc paste keeps the words and takes its times');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
