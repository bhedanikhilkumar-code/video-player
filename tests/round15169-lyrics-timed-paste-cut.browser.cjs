// Round 15169 (w9-notes): a timed paste the 4000-character box has to cut keeps no times, and every count is the count of the
// lines the box actually holds.
//
// Measured on the base: 150 timed lines pasted (about 6000 characters) left 109 lines in the box - the last one cut in half -
// while the toast said "150 lines now follow the video" and the sync store held 150 times over 109 lines, which lyrSyncValid
// reads as no sync at all, so nothing followed. The mixed shape said "150 lines kept ... 50 lines had none" over 109 lines.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
require('/home/sandbox/work/video-player/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: `<script>var T=3,D=100;function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=90)clearInterval(iv);},300);</script>` }));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang:'en', langPick360:true, lowFxHinted:true })); localStorage.setItem('vp-library.v1', JSON.stringify({ queue:[], favs:[], later:[], hist:[] })); });
  await boot(); await p.waitForTimeout(1200);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
  await p.click('#loadBtn'); await p.waitForTimeout(2200);
  const read = () => p.evaluate(() => {
    const v = (document.getElementById('lyricsBox') || {}).value || '';
    const lines = v.split(/\r?\n/).filter(x => x.trim());
    return {
      chars: v.length,
      lines: lines.length,
      lastLine: lines.length ? lines[lines.length - 1] : '',
      toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      count: ((document.getElementById('lyricsCount') || {}).textContent || '').trim(),
      sync: (function () { try { return JSON.parse(localStorage.getItem('vp-lyr-sync.v1') || '{}').dQw4w9WgXcQ || null; } catch (e) { return 'threw'; } })()
    };
  });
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
      if (/Timed lyrics pasted/.test(st.toast)) return st;
    }
    return read();
  };
  const mk = (n, plainEvery) => Array.from({ length: n }, (_, i) => {
    const words = 'LINE ' + (i + 1) + ' ' + 'x'.repeat(28);
    if (plainEvery && i % plainEvery === 0) return words;
    const mm = String(Math.floor(i / 60)).padStart(2, '0'), ss = String(i % 60).padStart(2, '0');
    return '[' + mm + ':' + ss + '.00]' + words;
  }).join('\n');
  // 1. cut: 150 timed lines, about 6000 characters
  const a = await paste(mk(150, 0));
  assert.ok(a.chars <= 4000, 'cut: the box holds no more than its limit, got ' + a.chars);
  assert.ok(a.lines > 100 && a.lines < 150, 'cut: the box holds the first lines only, got ' + a.lines);
  assert.ok(/^LINE \d+ x+$/.test(a.lastLine), 'cut: the last line kept is a whole line, got ' + JSON.stringify(a.lastLine));
  assert.ok(new RegExp('the box holds the first ' + a.lines + ' lines').test(a.toast), 'cut: the toast names the lines the box holds, got ' + JSON.stringify(a.toast));
  assert.equal(a.sync, null, 'cut: no times are stored, got ' + JSON.stringify(a.sync && a.sync.length));
  assert.ok(a.count.indexOf('timed lines') < 0, 'cut: the count claims no timed lines, got ' + JSON.stringify(a.count));
  // 2. cut, mixed: the same sentence, not a blame count
  await reset();
  const b = await paste(mk(150, 3));
  assert.ok(b.lines > 100 && b.lines < 150, 'cut mixed: the box holds the first lines only, got ' + b.lines);
  assert.ok(new RegExp('the box holds the first ' + b.lines + ' lines').test(b.toast), 'cut mixed: the toast names the lines the box holds, got ' + JSON.stringify(b.toast));
  assert.equal(b.sync, null, 'cut mixed: no times are stored, got ' + JSON.stringify(b.sync && b.sync.length));
  // 3. not cut: 40 timed lines fit, every one of them follows
  await reset();
  const c = await paste(mk(40, 0));
  assert.equal(c.lines, 40, 'fit: every line stays, got ' + c.lines);
  assert.ok(Array.isArray(c.sync) && c.sync.length === c.lines, 'fit: the store holds one time per kept line, got ' + JSON.stringify(c.sync && c.sync.length));
  assert.ok(new RegExp('' + c.lines + ' lines now follow').test(c.toast), 'fit: the toast counts the kept lines, got ' + JSON.stringify(c.toast));
  assert.ok(c.count.indexOf('timed lines: ' + c.lines) >= 0, 'fit: the count names the timed lines, got ' + JSON.stringify(c.count));
  // 4. not cut, mixed: round 15149's sentence, count of the kept lines
  await reset();
  const d = await paste(mk(40, 4));
  assert.equal(d.lines, 40, 'fit mixed: every line stays, got ' + d.lines);
  assert.equal(d.sync, null, 'fit mixed: no times are stored, got ' + JSON.stringify(d.sync));
  assert.ok(/40 lines kept/.test(d.toast), 'fit mixed: the toast counts the kept lines, got ' + JSON.stringify(d.toast));
  assert.ok(/could not be timed/.test(d.toast), 'fit mixed: the reason sentence is unchanged, got ' + JSON.stringify(d.toast));
  assert.deepEqual(errors, []);
  console.log('round 15169 ok: a cut timed paste keeps no times and every count is the count of the box');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
