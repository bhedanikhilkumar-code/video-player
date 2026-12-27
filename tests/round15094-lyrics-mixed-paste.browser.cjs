// Round 15094 (w9-notes): a mixed lyrics paste - some lines timed, some not - keeps every line's words, and the times are
// left out with the toast saying so.
//
// Measured on the base: pasting "[00:00.00]LINE ONE / PLAIN TWO / [00:05.00]LINE THREE / PLAIN FOUR" left only the two
// timed lines in the box - the words of the untimed lines were gone - and the toast said "Timed lyrics pasted - 2 lines now
// follow the video", which never mentioned them. Round 15064's all-timed paste and a plain paste stay as they were.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
const ALL_TIMED = '[00:00.00]LINE ONE\n[00:02.00]PLAIN TWO\n[00:05.00]LINE THREE\n[00:08.00]PLAIN FOUR';
const MIXED = '[00:00.00]LINE ONE\nPLAIN TWO\n[00:05.00]LINE THREE\nPLAIN FOUR';
const PLAIN = 'LINE ONE\nPLAIN TWO\nLINE THREE\nPLAIN FOUR';
require('/home/sandbox/work/video-player/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: `<script>var T=3,D=100;function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=80)clearInterval(iv);},300);</script>` }));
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
      const box = document.getElementById('lyricsBox');
      box.focus(); box.value = ''; box.dispatchEvent(new Event('input', { bubbles: true }));
      try { const m = JSON.parse(localStorage.getItem('vp-lyrics.v1') || '{}'); delete m.dQw4w9WgXcQ; localStorage.setItem('vp-lyrics.v1', JSON.stringify(m)); } catch (e) {}
      try { const s = JSON.parse(localStorage.getItem('vp-lyr-sync.v1') || '{}'); delete s.dQw4w9WgXcQ; localStorage.setItem('vp-lyr-sync.v1', JSON.stringify(s)); } catch (e) {}
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
    });
    await p.waitForTimeout(500);
  };
  // 1. every line timed - round 15064's paste, unchanged
  await p.evaluate((txt) => {
    const box = document.getElementById('lyricsBox');
    const dt = new DataTransfer(); dt.setData('text/plain', txt);
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, ALL_TIMED);
  await p.waitForTimeout(1600);
  const a = await read();
  assert.equal(a.box, 'LINE ONE\nPLAIN TWO\nLINE THREE\nPLAIN FOUR', 'all timed: every line stays, got ' + JSON.stringify(a.box));
  assert.deepEqual(a.sync, [0, 2, 5, 8], 'all timed: the times are the sync, got ' + JSON.stringify(a.sync));
  assert.ok(a.count.indexOf('timed lines: 4') >= 0, 'all timed: the count names the four timed lines, got ' + JSON.stringify(a.count));
  assert.ok(/4/.test(a.toast), 'all timed: the toast counts the four lines, got ' + JSON.stringify(a.toast));
  // 2. mixed - the words all stay, the times are left out and the toast says why
  await reset();
  await p.evaluate((txt) => {
    const box = document.getElementById('lyricsBox');
    const dt = new DataTransfer(); dt.setData('text/plain', txt);
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, MIXED);
  await p.waitForTimeout(1600);
  const b = await read();
  assert.equal(b.box, 'LINE ONE\nPLAIN TWO\nLINE THREE\nPLAIN FOUR', 'mixed: every line keeps its words, got ' + JSON.stringify(b.box));
  assert.equal(b.sync, null, 'mixed: no times are stored when some lines have none, got ' + JSON.stringify(b.sync));
  assert.ok(b.count.indexOf('timed lines') < 0, 'mixed: the count claims no timed lines, got ' + JSON.stringify(b.count));
  assert.ok(/4 lines kept/.test(b.toast), 'mixed: the toast says four lines were kept, got ' + JSON.stringify(b.toast));
  assert.ok(/2 lines had none/.test(b.toast), 'mixed: the toast says how many lines had no time, got ' + JSON.stringify(b.toast));
  // 3. no timestamps at all - the app leaves the paste to the browser and claims nothing
  await reset();
  const plainPrevented = await p.evaluate((txt) => {
    const box = document.getElementById('lyricsBox');
    const dt = new DataTransfer(); dt.setData('text/plain', txt);
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    box.dispatchEvent(ev);
    return ev.defaultPrevented;
  }, PLAIN);
  assert.equal(plainPrevented, false, 'plain: the paste handler does not take the paste over');
  await p.fill('#lyricsBox', PLAIN);
  await p.waitForTimeout(1600);
  const c = await read();
  assert.equal(c.box, PLAIN, 'plain: every line stays, got ' + JSON.stringify(c.box));
  assert.equal(c.sync, null, 'plain: no times are stored, got ' + JSON.stringify(c.sync));
  assert.ok(c.count.indexOf('timed lines') < 0, 'plain: the count claims no timed lines, got ' + JSON.stringify(c.count));
  assert.deepEqual(errors, []);
  console.log('round 15094 ok: a mixed paste keeps every line and says the times were left out');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
