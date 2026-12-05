// Round 3275: a natural finish ignored the qAfter removal pointer. Remove the
// playing row from the queue and the pointer remembers the row that took its
// place - the Up next strips name it (round 292) and the Next button plays it -
// but when the video ENDED on its own, upnextBegin's qPos < 0 branch jumped to
// the queue's first row instead, going backward to a video nobody promised.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], favs: [], later: [], qcur: null,
        queue: [
          { id: 'dQw4w9WgXcQ', title: 'Alpha' },
          { id: 'oHg5SJYRHA0', title: 'Bravo' },
          { id: 'kJQP7kiw5Fk', title: 'Charlie' },
          { id: 'LXb3EKWsInQ', title: 'Delta' }
        ]
      }));
    } catch (e) {}
  });
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=4)clearInterval(t);},300);'
      + 'if(location.href.indexOf("kJQP7kiw5Fk")>=0)setTimeout(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*");parent.postMessage(JSON.stringify({event:"onStateChange",info:0}),"*");'
      + '},2200);</script>'
  }));
  await boot();
  // play Charlie from the queue, then remove its row: qAfter remembers Delta at 2
  await p.locator('#queueList li').nth(2).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/kJQP7kiw5Fk/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  await p.locator('#queueList li').nth(2).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(300);
  // Charlie's embed reports a natural finish ~2.2s in: auto-advance must play the
  // remembered Delta, not jump back to Alpha at the top of the queue
  await p.waitForFunction(() => /embed\/LXb3EKWsInQ/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 8000 });
  console.log('round3275 auto-next honours the qAfter pointer OK');
});
