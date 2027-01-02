// GUARD-BUDGET: 420 s
// Round 16114 (w4): the sentence the cancel leaves behind is read from #queueModeMsg, the element the app writes it into, not
// from document.body.innerText. A whole-page read carries every inline script with it, so the guard could pass on a
// sentence that only lives in code; a cancel that stops saying it still fails here.
// Round 13167 (w19): cancelling the Up-next countdown gives the pulled video back to Watch later.
//
// The countdown's pull-in happens when the bar is drawn, not when it ends: qFeedPull's Watch later branch splices the row
// out of the list and pushes it into the queue. Cancel used to stop the timer and nothing else, so the video left Watch
// later while nothing played. The guard drives a real end (the player's own state message at the end of a finished
// video), waits for the bar to name the pulled video, presses the bar's own Cancel, and then holds the whole promise:
// the row is back in Watch later at its old index, the queue no longer carries the pulled entry, the video is not
// marked watched, and the player is still on the video that ended. It also reads the library before the cancel, so a
// cancel that never pulled anything cannot pass.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const A = 'r13167qa001', L = 'r13167ql001', W = 'r13167qw001';
  const store = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return {
      queue: (lib.queue || []).map((v) => v.id),
      later: (lib.later || []).map((v) => v.id),
      hist: (lib.hist || []).filter((v) => v && v.done).map((v) => v.id),
      bar: (document.getElementById('upnextBar') || {}).hidden === false ? (document.getElementById('upnextT') || {}).textContent : null,
      playing: (((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]{11})/) || [])[1] || '',
      said: /Auto-next stopped/.test(((document.getElementById('queueModeMsg') || {}).textContent) || ''),
    };
  });
  await p.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:100,duration:100,playerState:1}}),"*");'
      + 'if(++n>=4)clearInterval(t);},300);'
      + 'setTimeout(function(){parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*");},700);'
      + 'if(location.href.indexOf("' + A + '")>=0)setTimeout(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onStateChange",info:0}),"*");},1500);</' + 'script>',
  }));
  await p.evaluate((x) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, laterFeed: true, queueConsume: false }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: x.A, title: 'A' }], favs: [],
      later: [{ id: x.W, title: 'Watched later', ts: Date.now() }, { id: x.L, title: 'Pulled later', ts: Date.now() }],
      hist: [{ id: x.W, title: 'Watched later', ts: Date.now(), done: true }], qcur: null,
    }));
  }, { A, L, W });
  await boot();
  await p.waitForTimeout(600);
  await p.locator('#queueList li').first().locator('button.lib-open').click();
  await p.waitForFunction((a) => new RegExp(a).test((document.querySelector('#frameBox iframe') || {}).src || ''), A, { timeout: 15000 });

  // 1. the countdown names the pulled video, and the pull is really in the library
  await p.waitForFunction(() => (document.getElementById('upnextBar') || {}).hidden === false, null, { timeout: 20000 });
  const before = await store();
  assert.deepEqual(before.queue, [A, L], 'the countdown pulled the next Watch later video into the queue: ' + JSON.stringify(before));
  assert.deepEqual(before.later, [W], 'and the pull took it out of Watch later, which is what makes a cancel matter: ' + JSON.stringify(before));
  assert.ok(/Pulled later/.test(before.bar || ''), 'the bar names the video it is about to play: ' + JSON.stringify(before));

  // 2. Cancel while the countdown is showing
  await p.click('#upnextCancel');
  await p.waitForTimeout(1500);
  const after = await store();
  assert.equal(after.bar, null, 'the countdown bar is gone: ' + JSON.stringify(after));
  assert.ok(after.said, 'the app says the auto-next stopped: ' + JSON.stringify(after));
  assert.deepEqual(after.later, [W, L], 'the pulled video is back in Watch later at the index it came from: ' + JSON.stringify(after));
  assert.deepEqual(after.queue, [A], 'and the queue no longer carries the pulled entry: ' + JSON.stringify(after));
  assert.ok(after.hist.indexOf(L) < 0, 'and the video is not marked watched, because it never played: ' + JSON.stringify(after));
  assert.equal(after.playing, A, 'and the player is still on the video that ended: ' + JSON.stringify(after));

  // 3. it stays given back: a few seconds later nothing has slipped back into the queue
  await p.waitForTimeout(6000);
  const later = await store();
  assert.deepEqual(later.later, [W, L], 'the row is still in Watch later six seconds later: ' + JSON.stringify(later));
  assert.deepEqual(later.queue, [A], 'and the queue is still the queue it was: ' + JSON.stringify(later));
  assert.equal(later.playing, A, 'and nothing started playing on its own: ' + JSON.stringify(later));

  console.log('PASS cancelling the Up-next countdown gives the pulled video back to Watch later at its old index, with the queue and the player where they were');
}).catch((e) => { console.error(e); process.exitCode = 1; });
