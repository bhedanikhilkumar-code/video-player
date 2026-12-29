// Round 3321: muteBtn is an action button whose label names what a tap does ("Unmute" while muted), so it must not also
// carry aria-pressed: a screen reader read "Unmute, pressed" and the two said opposite things. The label alone carries the state.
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
  await p.waitForFunction(() => document.getElementById('seek').max > 1, null, { timeout: 9000 });
  await p.waitForTimeout(1500);
  const st = await p.evaluate(() => ({
    pressed: document.getElementById('muteBtn').getAttribute('aria-pressed'),
    txt: document.getElementById('muteBtn').textContent
  }));
  if (st.pressed !== null) throw new Error('muteBtn still carries aria-pressed=' + JSON.stringify(st.pressed) + ' next to its action label');
  if (!/Unmute/.test(st.txt)) throw new Error('mute button label is "' + st.txt + '" while muted (expected Unmute)');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS muteBtn keeps an action label without aria-pressed');
});
