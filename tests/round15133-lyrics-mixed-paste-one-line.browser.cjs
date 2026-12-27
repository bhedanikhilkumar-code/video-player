// Round 15133 (w9-notes): the mixed-paste toast counts in the right number - one line without a time says "1 line had none".
//
// Measured on the base: pasting "[00:00.00]A / PLAIN B / [00:05.00]C" left the box right and the toast said "Timed lyrics
// pasted - 3 lines kept, times ignored because 1 lines had none." - the sentence round 15094 added, with a plural noun on a
// count of one. Two lines without a time still say "2 lines had none".
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: `<script>var T=3,D=100;function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=90)clearInterval(iv);},300);</script>` }));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang:'en', langPick360:true, lowFxHinted:true })); localStorage.setItem('vp-library.v1', JSON.stringify({ queue:[], favs:[], later:[], hist:[] })); });
  await boot(); await p.waitForTimeout(1200);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
  await p.click('#loadBtn'); await p.waitForTimeout(2200);
  const read = () => p.evaluate(() => ({
    box: (document.getElementById('lyricsBox') || {}).value || '',
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    sync: (function () { try { return JSON.parse(localStorage.getItem('vp-lyr-sync.v1') || '{}').dQw4w9WgXcQ || null; } catch (e) { return 'threw'; } })()
  }));
  const reset = async () => {
    await p.evaluate(() => {
      const b = document.getElementById('lyricsBox'); b.focus(); b.value = ''; b.dispatchEvent(new Event('input', { bubbles: true }));
      try { const m = JSON.parse(localStorage.getItem('vp-lyrics.v1') || '{}'); delete m.dQw4w9WgXcQ; localStorage.setItem('vp-lyrics.v1', JSON.stringify(m)); } catch (e) {}
      try { const s = JSON.parse(localStorage.getItem('vp-lyr-sync.v1') || '{}'); delete s.dQw4w9WgXcQ; localStorage.setItem('vp-lyr-sync.v1', JSON.stringify(s)); } catch (e) {}
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
    });
    await p.waitForTimeout(600);
  };
  const paste = async (txt) => {
    await p.evaluate((t) => {
      const b = document.getElementById('lyricsBox');
      const dt = new DataTransfer(); dt.setData('text/plain', t);
      b.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    }, txt);
    // the toast is painted on the next frame and other lines can overwrite it; wait for the paste sentence to land
    for (let i = 0; i < 12; i++) {
      await p.waitForTimeout(250);
      const st = await read();
      if (/kept/.test(st.toast)) return st;
    }
    return read();
  };
  // 1. one line without a time - singular
  const a = await paste('[00:00.00]A\nPLAIN B\n[00:05.00]C');
  assert.equal(a.box, 'A\nPLAIN B\nC', 'one untimed: every line stays, got ' + JSON.stringify(a.box));
  assert.equal(a.sync, null, 'one untimed: no times stored, got ' + JSON.stringify(a.sync));
  assert.ok(/1 line could not be timed/.test(a.toast), 'one untimed: the toast says one line could not be timed, got ' + JSON.stringify(a.toast));
  assert.ok(!/1 lines/.test(a.toast), 'one untimed: the toast does not put a plural noun on a count of one, got ' + JSON.stringify(a.toast));
  // 2. two lines without a time - still plural
  await reset();
  const b = await paste('[00:00.00]A\nP1\nP2\n[00:05.00]B');
  assert.equal(b.box, 'A\nP1\nP2\nB', 'two untimed: every line stays, got ' + JSON.stringify(b.box));
  assert.equal(b.sync, null, 'two untimed: no times stored, got ' + JSON.stringify(b.sync));
  assert.ok(/4 lines kept/.test(b.toast), 'two untimed: the toast counts the four lines kept, got ' + JSON.stringify(b.toast));
  assert.ok(/2 lines could not be timed/.test(b.toast), 'two untimed: the toast says two lines could not be timed, got ' + JSON.stringify(b.toast));
  assert.deepEqual(errors, []);
  console.log('round 15133 ok: the mixed-paste toast counts one line without a time in the singular');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
