// Round 3268: Finish by / Finish the queue by told you "your speed already finishes" when
// a faster-than-needed speed was left on, offering only faster speeds and never the way
// back. Both cards now offer the exact slower speed that still makes the time (clamped to
// the 0.25-2 step grid, same as the Custom speed box).
require('./round445-harness.cjs')(async ({ p, c }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:2100}}),"*");'
      + 'if(++n>=4)clearInterval(t);},300);</script>'
  }));
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => document.querySelector('#seek') && Number(document.querySelector('#seek').max) >= 2000, null, { timeout: 10000 });
  // leave a faster-than-needed speed on, the way a real session would
  await p.locator('#speedChips').getByRole('button', { name: '2x', exact: true }).click();
  const ahead = await p.evaluate(() => { const d = new Date(Date.now() + 25 * 60000); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); });
  await p.fill('#finishTime269', ahead);
  await p.locator('#finishTime269').dispatchEvent('input');
  const btn = p.locator('#finishSet269');
  await p.waitForFunction(() => { const b = document.querySelector('#finishSet269'); return b && !b.hidden; }, null, { timeout: 5000 });
  const label = (await btn.textContent() || '').trim();
  require('node:assert/strict').ok(!/2x/.test(label), 'offers a slower speed, not the current 2x: ' + label);
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').speed);
  require('node:assert/strict').equal(before, 2, 'seeded speed 2 is in effect before the tap (got ' + before + ')');
  await btn.click();
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').speed < 2, null, { timeout: 5000 });
  console.log('round3268 finish-by slowdown OK');
});
