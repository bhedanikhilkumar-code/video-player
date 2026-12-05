// The mute button is a toggle that only signalled state through its emoji and
// label; it now exposes aria-pressed, driven by the player's own mute reports.
require('./round445-harness.cjs')(async ({ p, c, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100,muted:n>1}}),"*");'
      + 'if(++n>=4)clearInterval(t);},300);</script>'
  }));
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => document.getElementById('seek').max > 1, { timeout: 9000 });
  await p.waitForTimeout(1500);
  const st = await p.evaluate(() => ({
    pressed: document.getElementById('muteBtn').getAttribute('aria-pressed'),
    txt: document.getElementById('muteBtn').textContent
  }));
  if (st.pressed !== 'true') throw new Error('mute button aria-pressed is ' + JSON.stringify(st.pressed) + ' while the player reports muted');
  if (!/Unmute/.test(st.txt)) throw new Error('mute button label is "' + st.txt + '" while muted (expected Unmute)');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS mute button exposes aria-pressed from player reports');
});
