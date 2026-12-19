// Round 3265: a real YouTube id can be all lowercase letters (about 1 in 20,000 ids).
// Pasted as a watch?v= URL it loads and queues fine (the URL path has no case guard),
// but parseVideoIdOne refuses the same id in BARE form as a typed word - and every
// library row plays back through the link box in bare form. Auto-next then died at the
// end of the countdown with "That link does not look valid", and queue/playlist/
// favourite/history row taps failed the same way. loadVideo now trusts a bare id the
// library already knows; typed words not in the library are still refused.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], favs: [], later: [], qcur: null,
        queue: [{ id: 'abcdefghijk', title: 'First song' }, { id: 'lmnopqrstuv', title: 'Second song' }]
      }));
      var pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 3;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    } catch (e) {}
  });
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:99,duration:100}}),"*");if(++n===2)parent.postMessage(JSON.stringify({event:"onStateChange",info:0}),"*");if(n>=3)clearInterval(t);},400);</script>'
  }));
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=abcdefghijk');
  await p.click('#loadBtn');
  // the ended event arrives under a second later; the 3s countdown runs, then the next row must load
  await p.waitForFunction(() => {
    var b = document.getElementById('upnextBar');
    return b && !b.hidden;
  }, null, { timeout: 15000 });
  await p.waitForFunction(() => {
    var f = document.querySelector('#frameBox iframe');
    return f && /embed\/lmnopqrstuv/.test(f.src);
  }, null, { timeout: 10000 });
  const err = await p.evaluate(() => ({ hidden: document.getElementById('linkError').hidden, text: document.getElementById('linkError').textContent }));
  require('node:assert/strict').ok(err.hidden, 'no link error after auto-next: ' + err.text);
  console.log('round3265 lowercase queue id advances OK');
});
