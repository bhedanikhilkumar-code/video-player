// Round 15185 (w9-notes): the cut-paste toast counts one kept line in the singular.
//
// Measured on the base: pasting one timed line of 5000 characters said "Timed lyrics pasted - the box holds the first 1 lines,
// so the times were left out." - round 15169's sentence with a plural noun on a count of one. Two kept lines still say "the
// first 2 lines".
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: `<script>var T=3,D=100;function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=90)clearInterval(iv);},300);</script>` }));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang:'en', langPick360:true, lowFxHinted:true })); localStorage.setItem('vp-library.v1', JSON.stringify({ queue:[], favs:[], later:[], hist:[] })); });
  await boot(); await p.waitForTimeout(1200);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
  await p.click('#loadBtn'); await p.waitForTimeout(2200);
  const read = () => p.evaluate(() => {
    const v = (document.getElementById('lyricsBox') || {}).value || '';
    return {
      chars: v.length,
      lines: v.split(/\r?\n/).filter(x => x.trim()).length,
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
  // 1. one kept line - singular
  const a = await paste('[00:00.00]' + 'y'.repeat(4990));
  assert.equal(a.lines, 1, 'one line: the box holds one line, got ' + a.lines);
  assert.ok(a.chars <= 4000, 'one line: the box holds no more than its limit, got ' + a.chars);
  // Round 15371 (w12), measured on the tip: one timed line of 4,990 characters now says "the first line was cut at the
  // 4000-character limit, so the times were left out" - round 15277 added the cut to the sentence on purpose, and this guard
  // still asked for the older, less specific one. The two-line case below still says "the box holds the first 2 lines".
  assert.ok(/the first line was cut at the 4000-character limit/.test(a.toast), 'one line: the toast names the cut and its limit, got ' + JSON.stringify(a.toast));
  assert.ok(/times were left out/.test(a.toast), 'one line: the toast still says the times were left out, got ' + JSON.stringify(a.toast));
  assert.ok(!/first 1 lines/.test(a.toast), 'one line: no plural noun on a count of one, got ' + JSON.stringify(a.toast));
  assert.equal(a.sync, null, 'one line: no times are stored, got ' + JSON.stringify(a.sync && a.sync.length));
  // 2. two kept lines - still plural
  await reset();
  const b = await paste(Array.from({ length: 3 }, (_, i) => '[00:0' + i + '.00]' + 'w'.repeat(1990)).join('\n'));
  assert.equal(b.lines, 2, 'two lines: the box holds two lines, got ' + b.lines);
  assert.ok(/the box holds the first 2 lines/.test(b.toast), 'two lines: the plural sentence, got ' + JSON.stringify(b.toast));
  assert.equal(b.sync, null, 'two lines: no times are stored, got ' + JSON.stringify(b.sync && b.sync.length));
  assert.deepEqual(errors, []);
  console.log('round 15185 ok: the cut-paste toast counts one kept line in the singular');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
