// The main seek slider announced its raw value in seconds ("63 of 3600").
// It now speaks the same time as the visible label ("1:03 / 1:40").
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
  const vt = await p.evaluate(() => document.getElementById('seek').getAttribute('aria-valuetext'));
  if (vt !== '0:10 / 1:40') throw new Error('seek aria-valuetext is ' + JSON.stringify(vt) + ' (expected "0:10 / 1:40")');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS seek slider speaks the formatted time');
});
