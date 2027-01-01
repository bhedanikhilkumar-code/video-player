// Round 3321: playBtn is an action button whose label names what a tap does ("Pause" while playing), so it must not also
// carry aria-pressed: a screen reader read "Pause, pressed" and the two said opposite things. The label alone carries the state.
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
  await p.waitForFunction(() => document.getElementById('seek').max > 1, null, { timeout: 9000 });
  await p.waitForTimeout(1500);
  const st = await p.evaluate(() => ({
    pressed: document.getElementById('playBtn').getAttribute('aria-pressed'),
    txt: document.getElementById('playBtn').textContent
  }));
  if (st.pressed !== null) throw new Error('playBtn still carries aria-pressed=' + JSON.stringify(st.pressed) + ' next to its action label');
  if (!/Pause/.test(st.txt)) throw new Error('play button label is "' + st.txt + '" while playing (expected Pause)');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS playBtn keeps an action label without aria-pressed');
});
