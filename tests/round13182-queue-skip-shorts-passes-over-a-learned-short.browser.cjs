// Round 13182 (w19): Skip Shorts passes over a video the app has learned is under a minute - and only while the chip is on.
//
// The chip promises that Next and auto-next pass over Shorts. Nothing measured it. The app learns a video's length from
// the player's own duration message, so this guard plays the middle row once at 30 s (the app records the length, and at
// 10 of 30 the video is not marked finished), then drives Next from the first row with the chip off, on and off again.
// A chip that never skips fails the middle reading; a chip that always skips fails the first and last. budget 60 s
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const A = 'rqshrt000A1', B = 'rqshrt000B1', C = 'rqshrt000C1';
  const playing = () => p.evaluate(() => (((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]{11})/) || [])[1] || '');
  const chip = () => p.evaluate(() => ({ text: (document.getElementById('qSkipShortsBtn') || {}).textContent,
    pressed: document.getElementById('qSkipShortsBtn') ? document.getElementById('qSkipShortsBtn').getAttribute('aria-pressed') : null }));
  await p.route('**youtube-nocookie.com/embed/**', (r) => {
    const id = (r.request().url().match(/embed\/([A-Za-z0-9_-]{11})/) || [])[1] || '';
    const dur = id === B ? 30 : 100;
    return r.fulfill({ status: 200, contentType: 'text/html',
      body: '<script>var dur=' + dur + ';setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
        + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:dur,playerState:1}}),"*");},500);'
        + 'setTimeout(function(){parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*");},400);</' + 'script>' });
  });
  await p.evaluate((x) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: x.A, title: 'First' }, { id: x.B, title: 'Short one' }, { id: x.C, title: 'Third' }], favs: [], later: [], hist: [], qcur: null,
    }));
  }, { A, B, C });
  await boot(); await p.waitForTimeout(700);
  const openRow = (n) => p.evaluate((i) => {
    const rows = [].slice.call(document.querySelectorAll('#queueList li'));
    const li = rows[i]; (li.querySelector('button.lib-open') || li.querySelector('button')).click();
  }, n);
  const pressNext = () => p.evaluate(() => document.getElementById('nextBtn').click());
  const fromFirst = async () => { await openRow(0); await p.waitForTimeout(1800); await pressNext(); await p.waitForTimeout(1800); return playing(); };

  // the app learns the middle row is 30 s: play it once, from the queue
  await openRow(1); await p.waitForTimeout(2200);
  assert.equal(await playing(), B, 'the middle row is the one whose length the app learns');

  const start = await chip();
  assert.equal(start.text, 'Skip Shorts: off', 'the chip starts off: ' + JSON.stringify(start));

  // 1. chip off: Next plays the short
  assert.equal(await fromFirst(), B, 'with the chip off Next plays the Short it just learned the length of');

  // 2. chip on: Next passes over it
  await p.evaluate(() => document.getElementById('qSkipShortsBtn').click()); await p.waitForTimeout(400);
  const on = await chip();
  assert.equal(on.text, 'Skip Shorts: on', 'the chip says it is on: ' + JSON.stringify(on));
  assert.equal(on.pressed, 'true', 'and reports itself pressed: ' + JSON.stringify(on));
  assert.equal(await fromFirst(), C, 'with the chip on Next passes over the Short');

  // 3. chip off again: the Short is back in the run
  await p.evaluate(() => document.getElementById('qSkipShortsBtn').click()); await p.waitForTimeout(400);
  assert.equal(await fromFirst(), B, 'and with the chip off again Next plays the Short, so the chip is what decided it');

  console.log('PASS Skip Shorts passes over a video the app has learned is under a minute, and only while the chip is on');
}).catch((e) => { console.error(e); process.exitCode = 1; });
