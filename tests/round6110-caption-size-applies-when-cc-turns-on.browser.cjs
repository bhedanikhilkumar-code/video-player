// Round 6110 fix (w2): the Caption size chip says a size picked while CC is off will apply to the
// captions, but turning captions on only loaded the captions module - the chosen size was never
// sent, so it showed up only after a reload or a new video. Turning CC on now applies it too.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html', body: `<script>
      var t=5; window.__cmds=[];
      function post(o){parent.postMessage(JSON.stringify(o),'*');}
      window.addEventListener('message',function(e){try{var d=JSON.parse(e.data);
        if(d&&d.event==='command'){window.__cmds.push({func:d.func,args:d.args});}}catch(x){}});
      post({event:'onReady'});post({event:'onStateChange',info:1});
      setInterval(function(){t+=1;post({event:'infoDelivery',info:{currentTime:t,duration:200}});},400);
    </script>`
  }));
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, cc: false, ccSize307: 0 }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=aaaaaaaaaaa');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const f = document.querySelector('#frameBox iframe'); return f && /aaaaaaaaaaa/.test(f.src); }, null, { timeout: 15000 });
  await p.waitForTimeout(1200);
  const frame = () => p.frames().find(f => /youtube-nocookie/.test(f.url()));
  // pick "big" while captions are off; the chip says the size applies to the captions
  await p.evaluate(() => document.getElementById('ccSizeBtn307').click());
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').ccSize307), 1, 'the size is chosen while CC is off');
  // now turn captions on through the CC button
  await p.evaluate(() => { const b = document.getElementById('ccBtn'); if (b) b.click(); });
  await p.waitForTimeout(2600);
  const cmds = await frame().evaluate(() => window.__cmds);
  const loaded = cmds.findIndex((x) => x.func === 'loadModule' && x.args && x.args[0] === 'captions');
  const sized = cmds.findIndex((x) => x.func === 'setOption' && x.args && x.args[0] === 'captions' && x.args[1] === 'fontSize');
  assert.ok(loaded >= 0, 'turning CC on loads the captions module: ' + JSON.stringify(cmds));
  assert.ok(sized > loaded, 'the chosen size is applied after the module loads: ' + JSON.stringify(cmds));
  assert.deepEqual(cmds[sized].args, ['captions', 'fontSize', 2], 'big is the captions module size 2: ' + JSON.stringify(cmds[sized]));
  console.log('PASS turning captions on applies the caption size chosen while CC was off');
});
