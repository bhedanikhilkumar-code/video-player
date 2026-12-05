// Mini player progress bar (role=slider): ArrowUp/ArrowDown seek forward/back
// like Right/Left, per the ARIA slider pattern, without leaking into the global
// volume keys. Scripted embed reports currentTime 10, duration 100.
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
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, { timeout: 9000 });
  await p.waitForTimeout(1400);
  const volBefore = await p.evaluate(() => document.getElementById('vol').value);
  await p.evaluate(() => {
    document.getElementById('miniProg280').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
  });
  const afterUp = await p.evaluate(() => Number(document.getElementById('seek').value));
  if (afterUp !== 20) throw new Error('ArrowUp on the mini bar reached ' + afterUp + ' (expected one 10s step to 20)');
  const volAfter = await p.evaluate(() => document.getElementById('vol').value);
  if (volAfter !== volBefore) throw new Error('ArrowUp on the mini bar leaked to the volume keys: ' + volBefore + ' -> ' + volAfter);
  await p.evaluate(() => {
    document.getElementById('miniProg280').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  });
  const afterDown = await p.evaluate(() => Number(document.getElementById('seek').value));
  if (afterDown !== 10) throw new Error('ArrowDown on the mini bar reached ' + afterDown + ' (expected back to 10)');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS mini player bar seeks with ArrowUp/ArrowDown and keeps volume untouched');
});
