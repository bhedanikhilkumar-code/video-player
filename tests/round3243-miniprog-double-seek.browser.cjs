// Mini player progress bar: one ArrowRight on the focused bar must seek once,
// not twice. The bar handled the key itself and let the same event bubble to the
// document playback keys, which applied their own equal seek on the YouTube side.
// The embed is route-fulfilled with a page that reports onReady and a few
// infoDelivery ticks (currentTime 10, duration 100), then stops, so the player
// state is live and stable.
require('./round445-harness.cjs')(async ({ p, c, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=4)clearInterval(t);},300);</script>'
  }));
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    document.getElementById('miniBar').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  });
  const v = await p.evaluate(() => Number(document.getElementById('seek').value));
  if (v !== 20) throw new Error('mini bar arrow seek reached ' + v + ' (20 = one 10s step, 30 = double-seek leak to the global handler)');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS mini player progress bar seeks once per arrow press');
});
