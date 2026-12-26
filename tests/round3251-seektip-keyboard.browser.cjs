// The seek tip answered only the mouse: focusing the bar and scrubbing with
// arrow keys never showed the time bubble. Focus and arrow keys now show it at
// the slider's value; it stays until the bar loses focus.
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
  await p.focus('#seek');
  await p.waitForTimeout(200);
  let st = await p.evaluate(() => ({ hidden: document.getElementById('seekTip').hidden, txt: document.getElementById('seekTip').textContent }));
  if (st.hidden) throw new Error('seek tip stayed hidden when the bar gained keyboard focus');
  if (!/^0:1[01]/.test(st.txt)) throw new Error('seek tip reads "' + st.txt + '" at the current position (expected 0:10-ish)');
  await p.evaluate(() => { document.getElementById('seek').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); });
  await p.waitForTimeout(200);
  st = await p.evaluate(() => ({ hidden: document.getElementById('seekTip').hidden }));
  if (st.hidden) throw new Error('seek tip did not stay up while arrow-key scrubbing');
  await p.evaluate(() => { document.getElementById('seek').blur(); });
  await p.waitForTimeout(100);
  st = await p.evaluate(() => ({ hidden: document.getElementById('seekTip').hidden }));
  if (!st.hidden) throw new Error('seek tip stayed up after the bar lost focus');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS seek tip follows keyboard focus and arrows, hides on blur');
});
