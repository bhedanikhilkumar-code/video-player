// Round 14966 (w9-notes): the sleep timer offers a 5 min chip, so a short wind-down is not forced to ten minutes.
//
// Measured on the base: #sleepChips is Off / 10 / 15 / 30 / 45 / 60 min. Someone who wants five minutes has to arm ten and
// turn it off early, or use the -10 min chip that refuses under eleven. The row starts at ten and there is nothing under it.
//
// This guard pins the chip and that it arms the timer it names: the label counts down from five, the stored end is about
// five minutes away, and Off still clears it.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
require('/home/sandbox/work/video-player/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: `<script>function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:10,duration:100,playerState:1});if(++n>=200)clearInterval(iv);},300);</script>` }));
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
  await p.click('#loadBtn');
  await p.waitForTimeout(2500);

  const chips = await p.evaluate(() => Array.from(document.querySelectorAll('#sleepChips button')).map(b => (b.textContent || '').trim()));
  assert.ok(chips.indexOf('5 min') >= 0, 'the sleep row offers a 5 min chip, got: ' + JSON.stringify(chips));

  const armedAt = Date.now();
  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#sleepChips button')).find(x => /^5 min$/.test((x.textContent || '').trim()));
    b.click();
  });
  await p.waitForTimeout(1500);
  const st = await p.evaluate(() => ({
    label: (document.getElementById('sleepLabel') || {}).textContent || '',
    end: Number(localStorage.getItem('vp-sleep-end.v1') || 0),
    toast: (document.getElementById('vpToast') || {}).textContent.replace(/\s+/g, ' ').trim()
  }));
  assert.match(st.label, /^Pauses in 4:5\d/, 'the label counts down from five minutes, got: ' + JSON.stringify(st.label));
  assert.ok(st.toast.indexOf('5 min') >= 0, 'the toast names five minutes, got: ' + JSON.stringify(st.toast));
  const mins = (st.end - armedAt) / 60000;
  assert.ok(mins > 4.5 && mins < 5.5, 'the stored end is about five minutes away, got ' + mins.toFixed(2) + ' min');

  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#sleepChips button')).find(x => /^Off$/.test((x.textContent || '').trim()));
    b.click();
  });
  await p.waitForTimeout(1200);
  const off = await p.evaluate(() => ({ label: (document.getElementById('sleepLabel') || {}).textContent || '', end: localStorage.getItem('vp-sleep-end.v1') }));
  assert.equal(off.label, 'Off', 'Off clears the label');
  assert.equal(off.end, null, 'Off clears the stored end');
  assert.deepEqual(errors, []);
  console.log('round 14966 ok: 5 min chip present, arms five minutes, Off clears it');
}).catch(e => { console.error(String(e && e.message || e)); process.exitCode = 1; });
