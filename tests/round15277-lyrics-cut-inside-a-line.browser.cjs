// Round 15277 (w9-notes): a timed paste whose first line is longer than the box says the line was cut, not only that the times
// were left out.
//
// Measured on the base: one timed line of 5000 characters pasted said "Timed lyrics pasted - the box holds only the first line,
// so the times were left out." The box holds 4000 of that line's characters, so the end of the line was cut and nothing said
// so - the sentence a plain paste gets ("Pasted text was longer than the 4000-character limit - the end was cut off.") was
// replaced for timed pastes by round 15064. A paste cut between lines keeps the sentence it has.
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
    return {
      chars: v.length,
      lines: v.split(/\r?\n/).filter(x => x.trim()).length,
      toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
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
  // 1. the line itself is cut - the sentence has to say so
  const a = await paste('[00:00.00]' + 'y'.repeat(4990));
  assert.equal(a.chars, 4000, 'cut line: the box holds its limit, got ' + a.chars);
  assert.equal(a.lines, 1, 'cut line: one line, got ' + a.lines);
  assert.ok(/4000/.test(a.toast), 'cut line: the toast names the limit the line was cut at, got ' + JSON.stringify(a.toast));
  assert.ok(/cut/i.test(a.toast), 'cut line: the toast says the line was cut, got ' + JSON.stringify(a.toast));
  assert.ok(/times were left out/.test(a.toast), 'cut line: the toast still says the times were left out, got ' + JSON.stringify(a.toast));
  assert.equal(a.sync, null, 'cut line: no times are stored, got ' + JSON.stringify(a.sync && a.sync.length));
  // 2. a cut between lines keeps the sentence it has - no line was cut
  await reset();
  const b = await paste(Array.from({ length: 150 }, (_, i) => '[' + String(Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0') + '.00]LINE ' + (i + 1) + ' ' + 'x'.repeat(28)).join('\n'));
  assert.ok(b.lines > 100 && b.lines < 150, 'between lines: the box holds the first lines, got ' + b.lines);
  assert.ok(new RegExp('the box holds the first ' + b.lines + ' lines').test(b.toast), 'between lines: the counted sentence, got ' + JSON.stringify(b.toast));
  assert.ok(!/was cut/i.test(b.toast), 'between lines: no line was cut, so the toast does not say one was, got ' + JSON.stringify(b.toast));
  assert.equal(b.sync, null, 'between lines: no times are stored, got ' + JSON.stringify(b.sync && b.sync.length));
  assert.deepEqual(errors, []);
  console.log('round 15277 ok: a timed paste cut inside its line says the line was cut');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
