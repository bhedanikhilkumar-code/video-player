// The main play/pause button toggled only its emoji and label; it now exposes
// aria-pressed from the player's own state reports, like the mute chip beside it.
require('./round445-harness.cjs')(async ({ p, c, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"onStateChange",info:n>1?1:2}),"*");'
      + 'if(++n>=4)clearInterval(t);},300);</script>'
  }));
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => document.getElementById('seek').max > 1, { timeout: 9000 });
  await p.waitForTimeout(1500);
  const st = await p.evaluate(() => ({
    pressed: document.getElementById('playBtn').getAttribute('aria-pressed'),
    txt: document.getElementById('playBtn').textContent
  }));
  if (st.pressed !== 'true') throw new Error('play button aria-pressed is ' + JSON.stringify(st.pressed) + ' while the player reports playing');
  if (!/Pause/.test(st.txt)) throw new Error('play button label is "' + st.txt + '" while playing (expected Pause)');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS play button exposes aria-pressed from player state');
});
