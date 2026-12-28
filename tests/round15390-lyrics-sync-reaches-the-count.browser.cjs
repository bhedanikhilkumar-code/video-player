// Round 15390 (w9-notes): saving a line-by-line sync tells the count about it - the card's two claims agree.
//
// Measured on the base: a mixed paste keeps every line and writes no times (rounds 15094 and 15149), then "Sync lines" and
// four taps of Next line store four times and toast "Lyrics synced - lines now follow the song exactly." - while the count
// beside the box still said "9 / 4000", the plain count of a box with no timings, because the save never recounted. The
// count names the timed lines since round 15050; a sync that saves has to reach it.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
require('/home/sandbox/work/video-player/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: `<script>var T=2,D=100;function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0;iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=200)clearInterval(iv);},300);</script>` }));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang:'en', langPick360:true, lowFxHinted:true })); localStorage.setItem('vp-library.v1', JSON.stringify({ queue:[], favs:[], later:[], hist:[] })); });
  await boot(); await p.waitForTimeout(1200);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
  await p.click('#loadBtn'); await p.waitForTimeout(2200);
  const read = () => p.evaluate(() => ({
    count: ((document.getElementById('lyricsCount') || {}).textContent || '').trim(),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    sync: (function () { try { const s = JSON.parse(localStorage.getItem('vp-lyr-sync.v1') || '{}').dQw4w9WgXcQ; return Array.isArray(s) ? s.length : null; } catch (e) { return 'threw'; } })()
  }));
  // a mixed paste: four lines kept, no times written
  await p.evaluate(() => {
    const b = document.getElementById('lyricsBox');
    const dt = new DataTransfer(); dt.setData('text/plain', '[00:00.00]A\nP1\n[00:05.00]B\nP2');
    b.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await p.waitForTimeout(1500);
  const before = await read();
  assert.equal(before.sync, null, 'the mixed paste writes no times, got ' + JSON.stringify(before.sync));
  assert.ok(before.count.indexOf('timed lines') < 0, 'the mixed paste claims no timed lines, got ' + JSON.stringify(before.count));
  // tap Sync lines through the four lines
  await p.click('#lyricsSyncBtn');
  await p.waitForTimeout(1200);
  for (let i = 0; i < 4; i++) {
    await p.evaluate(() => { const b = [...document.querySelectorAll('#vpLyrSyncBar .chip')].find(x => /Next line/.test(x.textContent)); if (b) b.click(); });
    await p.waitForTimeout(700);
  }
  let after = await read();
  for (let i = 0; i < 12 && !/Lyrics synced/.test(after.toast); i++) { await p.waitForTimeout(250); after = await read(); }
  assert.equal(after.sync, 4, 'the four taps store four times, got ' + JSON.stringify(after.sync));
  assert.ok(/Lyrics synced/.test(after.toast), 'the card says the sync saved, got ' + JSON.stringify(after.toast));
  assert.ok(after.count.indexOf('timed lines: 4') >= 0, 'the count names the four timed lines the save just made, got ' + JSON.stringify(after.count));
  assert.deepEqual(errors, []);
  console.log('round 15390 ok: a saved line-by-line sync reaches the count');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
