// Round 15149 (w9-notes): the mixed-paste toast names the app's own reason - a line "could not be timed", never that the file
// "had none" - so a fully timed file whose offset pushed a line before the start is not blamed on the file.
//
// Measured on the base: pasting "[offset:+500] / [00:00.00]FIRST / [00:10.00]SECOND" - every line stamped - said "Timed
// lyrics pasted - 2 lines kept, times ignored because 1 line had none." The line had a stamp; the offset moved it before the
// start and the lyric panel drops such a line (rounds 3305 and 3304 pin that drop). The words stay either way.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
const OFFSET = '[offset:+500]\n[00:00.00]FIRST\n[00:10.00]SECOND';
const NO_STAMP = '[00:00.00]A\nPLAIN B\n[00:05.00]C';
const BOTH = '[offset:+500]\n[00:00.00]A\nPLAIN B\n[00:10.00]C';
require('/home/sandbox/work/video-player/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: `<script>var T=3,D=100;function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=90)clearInterval(iv);},300);</script>` }));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang:'en', langPick360:true, lowFxHinted:true })); localStorage.setItem('vp-library.v1', JSON.stringify({ queue:[], favs:[], later:[], hist:[] })); });
  await boot(); await p.waitForTimeout(1200);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
  await p.click('#loadBtn'); await p.waitForTimeout(2200);
  const read = () => p.evaluate(() => ({
    box: (document.getElementById('lyricsBox') || {}).value || '',
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    count: ((document.getElementById('lyricsCount') || {}).textContent || '').trim(),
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
    for (let i = 0; i < 12; i++) {
      await p.waitForTimeout(250);
      const st = await read();
      if (/kept/.test(st.toast)) return st;
    }
    return read();
  };
  // 1. only the offset - every line was stamped
  const a = await paste(OFFSET);
  assert.equal(a.box, 'FIRST\nSECOND', 'offset: every word stays, got ' + JSON.stringify(a.box));
  assert.equal(a.sync, null, 'offset: no times are stored, got ' + JSON.stringify(a.sync));
  assert.ok(/2 lines kept/.test(a.toast), 'offset: the toast counts the two lines kept, got ' + JSON.stringify(a.toast));
  assert.ok(/1 line could not be timed/.test(a.toast), 'offset: the toast says one line could not be timed, got ' + JSON.stringify(a.toast));
  assert.ok(!/had none/.test(a.toast), 'offset: the toast does not blame the file, got ' + JSON.stringify(a.toast));
  // 2. only a line with no stamp
  await reset();
  const b = await paste(NO_STAMP);
  assert.equal(b.box, 'A\nPLAIN B\nC', 'no stamp: every word stays, got ' + JSON.stringify(b.box));
  assert.equal(b.sync, null, 'no stamp: no times are stored, got ' + JSON.stringify(b.sync));
  assert.ok(/3 lines kept/.test(b.toast), 'no stamp: the toast counts the three lines kept, got ' + JSON.stringify(b.toast));
  assert.ok(/1 line could not be timed/.test(b.toast), 'no stamp: the same sentence, got ' + JSON.stringify(b.toast));
  assert.ok(!/had none/.test(b.toast), 'no stamp: the toast does not blame the file, got ' + JSON.stringify(b.toast));
  // 3. both reasons at once - plural
  await reset();
  const c = await paste(BOTH);
  assert.equal(c.box, 'A\nPLAIN B\nC', 'both: every word stays, got ' + JSON.stringify(c.box));
  assert.equal(c.sync, null, 'both: no times are stored, got ' + JSON.stringify(c.sync));
  assert.ok(/3 lines kept/.test(c.toast), 'both: the toast counts the three lines kept, got ' + JSON.stringify(c.toast));
  assert.ok(/2 lines could not be timed/.test(c.toast), 'both: the plural sentence, got ' + JSON.stringify(c.toast));
  assert.ok(!/had none/.test(c.toast), 'both: the toast does not blame the file, got ' + JSON.stringify(c.toast));
  assert.deepEqual(errors, []);
  console.log('round 15149 ok: the mixed-paste toast says a line could not be timed, whatever the reason');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
