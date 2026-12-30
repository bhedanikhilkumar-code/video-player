// Round 13183 (w19): Remove played takes a finished video out of the queue - and only while the chip is on.
//
// The chip promises that a video leaves the queue once it has played. Nothing measured it. The end here is the player's
// own: the stub reports currentTime 100 of duration 100 and then sends state 0, which is how a real video ends, so the
// app's own advance is what moves the queue. With the chip off the queue must still hold the finished video; with it on
// the finished video must be gone by the time the next one has started, and back on the queue list a person sees.
// budget 60 s
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const A = 'rqcons000A1', B = 'rqcons000B1', C = 'rqcons000C1';
  const queue = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((v) => v.title));
  const playing = () => p.evaluate(() => (((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]{11})/) || [])[1] || '');
  const rows = () => p.evaluate(() => document.querySelectorAll('#queueList li').length);
  const chip = () => p.evaluate(() => ({ text: (document.getElementById('qConsumeBtn') || {}).textContent,
    pressed: document.getElementById('qConsumeBtn') ? document.getElementById('qConsumeBtn').getAttribute('aria-pressed') : null }));
  await p.route('**youtube-nocookie.com/embed/**', (r) => {
    const id = (r.request().url().match(/embed\/([A-Za-z0-9_-]{11})/) || [])[1] || '';
    const end = id === A ? 'setTimeout(function(){parent.postMessage(JSON.stringify({event:"onStateChange",info:0}),"*");},1500);' : '';
    return r.fulfill({ status: 200, contentType: 'text/html',
      body: '<script>setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
        + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:100,duration:100,playerState:1}}),"*");},500);'
        + 'setTimeout(function(){parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*");},400);' + end + '</' + 'script>' });
  });
  await p.evaluate((x) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: x.A, title: 'First' }, { id: x.B, title: 'Second' }, { id: x.C, title: 'Third' }], favs: [], later: [], hist: [], qcur: null,
    }));
  }, { A, B, C });
  await boot(); await p.waitForTimeout(700);
  const openFirst = () => p.evaluate(() => {
    const rows = [].slice.call(document.querySelectorAll('#queueList li'));
    const li = rows[0]; (li.querySelector('button.lib-open') || li.querySelector('button')).click();
  });
  const playToEnd = async () => { await openFirst(); await p.waitForTimeout(9000); };

  const start = await chip();
  assert.equal(start.text, 'Remove played: off', 'the chip starts off: ' + JSON.stringify(start));

  // 1. chip off: the finished video stays on the queue, and the next one still starts
  await playToEnd();
  const offQ = await queue();
  assert.equal(await playing(), B, 'the app advances to the next video on its own: ' + JSON.stringify(offQ));
  assert.deepEqual(offQ, ['First', 'Second', 'Third'], 'with the chip off the finished video is still in the queue: ' + JSON.stringify(offQ));

  // 2. chip on: the finished video is gone by the time the next one has started
  await p.evaluate(() => document.getElementById('qConsumeBtn').click()); await p.waitForTimeout(400);
  const on = await chip();
  assert.equal(on.text, 'Remove played: on', 'the chip says it is on: ' + JSON.stringify(on));
  await playToEnd();
  const onQ = await queue();
  assert.deepEqual(onQ, ['Second', 'Third'], 'with the chip on the finished video has left the queue: ' + JSON.stringify(onQ));
  assert.equal(await rows(), 2, 'and the queue list a person sees shows two rows: ' + JSON.stringify(onQ));

  console.log('PASS Remove played takes a finished video out of the queue, and only while the chip is on');
}).catch((e) => { console.error(e); process.exitCode = 1; });
