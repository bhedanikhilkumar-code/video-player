// Round 13203 (w19): the Watch later feed pulls the next saved video in when the queue runs out - and only while the chip is on.
//
// The chip promises that when the queue runs out the next Watch later video keeps playing. Nothing measured it. The end
// here is the player's own: the stub reports 100 of 100 and then sends state 0, and the app's own countdown and advance
// are what move the player. With the chip off the queue stays as it is and the player stays on the video that ended;
// with it on the next saved video is pulled in, named by the countdown bar, and playing once the countdown has run out.
// budget 90 s
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const A = 'rqfeed000A1', L = 'rqfeed000L1', W = 'rqfeed000W1';
  const playing = () => p.evaluate(() => (((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]{11})/) || [])[1] || '');
  const store = () => p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { queue: (l.queue || []).map((v) => v.title), later: (l.later || []).map((v) => v.title),
             bar: (document.getElementById('upnextBar') || {}).hidden === false ? (document.getElementById('upnextT') || {}).textContent : null }; });
  const chip = () => p.evaluate(() => ({ text: (document.getElementById('qFeedBtn') || {}).textContent,
    pressed: document.getElementById('qFeedBtn') ? document.getElementById('qFeedBtn').getAttribute('aria-pressed') : null }));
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
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, queueConsume: false }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: x.A, title: 'Only queued' }], favs: [],
      later: [{ id: x.W, title: 'Watched later', ts: Date.now() }, { id: x.L, title: 'Pulled later', ts: Date.now() }],
      hist: [{ id: x.W, title: 'Watched later', ts: Date.now(), t: 100, dur: 100, done: true }], qcur: null,
    }));
  }, { A, L, W });
  await boot(); await p.waitForTimeout(700);
  const openIt = () => p.evaluate(() => { const li = document.querySelector('#queueList li'); (li.querySelector('button.lib-open') || li.querySelector('button')).click(); });
  const runToEnd = async () => { await openIt(); await p.waitForTimeout(10000); return store(); };

  const start = await chip();
  assert.equal(start.text, 'Watch later feed: off', 'the chip starts off: ' + JSON.stringify(start));

  // 1. chip off: the queue runs out and nothing is pulled in
  const off = await runToEnd();
  assert.deepEqual(off.queue, ['Only queued'], 'with the chip off the queue is left as it was: ' + JSON.stringify(off));
  assert.deepEqual(off.later, ['Watched later', 'Pulled later'], 'and Watch later still holds both videos: ' + JSON.stringify(off));
  assert.equal(await playing(), A, 'and the player stays on the video that ended: ' + JSON.stringify(off));

  // 2. chip on: the next saved video is pulled in, named by the bar, and plays
  await p.evaluate(() => document.getElementById('qFeedBtn').click()); await p.waitForTimeout(400);
  const on = await chip();
  assert.equal(on.text, 'Watch later feed: on', 'the chip says it is on: ' + JSON.stringify(on));
  assert.equal(on.pressed, 'true', 'and reports itself pressed: ' + JSON.stringify(on));
  await openIt(); await p.waitForTimeout(2500);
  const mid = await store();
  assert.deepEqual(mid.queue, ['Only queued', 'Pulled later'], 'with the chip on the next saved video is pulled into the queue: ' + JSON.stringify(mid));
  assert.ok(/Pulled later/.test(mid.bar || ''), 'and the countdown bar names it: ' + JSON.stringify(mid));
  await p.waitForTimeout(9000);
  const after = await store();
  assert.equal(await playing(), L, 'and once the countdown has run out it is the video that plays: ' + JSON.stringify(after));
  assert.deepEqual(after.later, ['Watched later'], 'and it has left Watch later because it is the queue now: ' + JSON.stringify(after));

  console.log('PASS the Watch later feed pulls the next saved video in when the queue runs out, and only while the chip is on');
}).catch((e) => { console.error(e); process.exitCode = 1; });
