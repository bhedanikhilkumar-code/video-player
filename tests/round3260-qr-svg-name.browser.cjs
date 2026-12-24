// The share QR rendered as an anonymous inline SVG (the library only names the
// graphic when given its alt text), so screen readers met a nameless picture
// where the handoff dialog's QR image already said "QR code". The SVG now
// carries the same localized name through the library's alt option.
require('./round445-harness.cjs')(async ({ p, c, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=3)clearInterval(t);},300);</script>'
  }));
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => document.getElementById('seek').max > 1, null, { timeout: 9000 });
  await p.click('#qrBtn');
  await p.waitForTimeout(400);
  const st = await p.evaluate(() => {
    const box = document.getElementById('qrBox'), svg = box && box.querySelector('svg');
    return svg ? { role: svg.getAttribute('role'), desc: (svg.querySelector('description') || {}).textContent || null } : null;
  });
  if (!st) throw new Error('QR SVG did not render');
  if (st.role !== 'img') throw new Error('QR SVG role is ' + JSON.stringify(st.role) + ' (expected img)');
  if (st.desc !== 'QR code') throw new Error('QR SVG description is ' + JSON.stringify(st.desc) + ' (expected "QR code")');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS share QR SVG carries the localized name');
});
