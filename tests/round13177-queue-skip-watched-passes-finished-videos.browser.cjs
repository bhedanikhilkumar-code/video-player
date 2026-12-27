// Round 13177 (w19): Skip watched passes over a video you already finished - and only while the chip is on.
//
// The chip promises "Next and auto-next pass over videos you already finished." Nothing measured it: it is one of the
// default-off settings no guard named. This guard drives Next from the first row of a three-video queue whose middle
// row is finished, with the chip off, on and off again, and reads which video the player actually loaded each time.
// A chip that never skips fails the middle reading; a chip that always skips fails the first and last. budget 60 s
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const A = 'rqskip000A1', B = 'rqskip000B1', C = 'rqskip000C1';
  const playing = () => p.evaluate(() => (((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]{11})/) || [])[1] || '');
  const chip = () => p.evaluate(() => ({ text: (document.getElementById('qSkipWBtn') || {}).textContent,
    pressed: document.getElementById('qSkipWBtn') ? document.getElementById('qSkipWBtn').getAttribute('aria-pressed') : null }));
  await p.route('**youtube-nocookie.com/embed/**', (r) => r.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100,playerState:1}}),"*");},500);'
      + 'setTimeout(function(){parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*");},400);</' + 'script>' }));
  await p.evaluate((x) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: x.A, title: 'First' }, { id: x.B, title: 'Finished' }, { id: x.C, title: 'Third' }], favs: [], later: [],
      hist: [{ id: x.B, title: 'Finished', ts: Date.now(), t: 100, dur: 100, done: true }], qcur: null,
    }));
  }, { A, B, C });
  await boot(); await p.waitForTimeout(700);
  const openFirst = () => p.evaluate(() => {
    const rows = [].slice.call(document.querySelectorAll('#queueList li'));
    const li = rows[0]; (li.querySelector('button.lib-open') || li.querySelector('button')).click();
  });
  const pressNext = () => p.evaluate(() => document.getElementById('nextBtn').click());
  const fromFirst = async () => { await openFirst(); await p.waitForTimeout(1800); await pressNext(); await p.waitForTimeout(1800); return playing(); };

  const start = await chip();
  assert.equal(start.text, 'Skip watched: off', 'the chip starts off: ' + JSON.stringify(start));

  // 1. chip off: Next plays the finished video, because nothing was asked to skip it
  assert.equal(await fromFirst(), B, 'with the chip off Next plays the next row, finished or not');

  // 2. chip on: Next passes over it
  await p.evaluate(() => document.getElementById('qSkipWBtn').click()); await p.waitForTimeout(400);
  const on = await chip();
  assert.equal(on.text, 'Skip watched: on', 'the chip says it is on: ' + JSON.stringify(on));
  assert.equal(on.pressed, 'true', 'and reports itself pressed: ' + JSON.stringify(on));
  assert.equal(await fromFirst(), C, 'with the chip on Next passes over the finished video');

  // 3. chip off again: the finished video is back in the run
  await p.evaluate(() => document.getElementById('qSkipWBtn').click()); await p.waitForTimeout(400);
  const off = await chip();
  assert.equal(off.text, 'Skip watched: off', 'the chip says it is off again: ' + JSON.stringify(off));
  assert.equal(await fromFirst(), B, 'and Next plays the finished video again, so the chip is what decided it');

  console.log('PASS Skip watched passes over a finished video on Next, and only while the chip is on');
}).catch((e) => { console.error(e); process.exitCode = 1; });
