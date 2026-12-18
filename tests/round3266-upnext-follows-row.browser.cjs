// Round 3266: the up-next bar named the row peeked when the countdown began, but queue
// edits during the countdown moved rows under that fixed index - removing the PLAYING
// row (or any row above the peeked one) left the bar naming the wrong video for the
// rest of the countdown. The countdown now re-peeks every second, so the bar keeps
// naming the row the queue will actually play next.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], favs: [], later: [], qcur: null,
        queue: [{ id: 'dQw4w9WgXcQ', title: 'Alpha' }, { id: 'oHg5SJYRHA0', title: 'Bravo' }, { id: 'kJQP7kiw5Fk', title: 'Charlie' }]
      }));
      var pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 5;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    } catch (e) {}
  });
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:99,duration:100}}),"*");if(++n===2)parent.postMessage(JSON.stringify({event:"onStateChange",info:0}),"*");if(n>=3)clearInterval(t);},400);</script>'
  }));
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  // the ended event arrives under a second later; the countdown names Bravo (queue row 2)
  await p.waitForFunction(() => {
    var b = document.getElementById('upnextBar'), t = document.getElementById('upnextT');
    return b && !b.hidden && t && /Bravo/.test(t.textContent);
  }, null, { timeout: 15000 });
  // remove the PLAYING row (Alpha): Bravo is still what plays next
  await p.locator('#queueList li').nth(0).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(1800); // at least one countdown tick
  const t1 = await p.evaluate(() => (document.getElementById('upnextT') || {}).textContent || '');
  require('node:assert/strict').ok(/Bravo/.test(t1) && !/Charlie/.test(t1), 'bar still names the true next row, got: ' + t1);
  // and when the countdown fires, Bravo is what loads
  await p.waitForFunction(() => {
    var f = document.querySelector('#frameBox iframe');
    return f && /embed\/oHg5SJYRHA0/.test(f.src);
  }, null, { timeout: 8000 });
  console.log('round3266 up-next follows row OK');
});
