// Round 6113 (w2), on the ruling that the alarm is exempt from the playback ceiling: an alarm whose
// job is to wake someone must not be capped by a level set for watching videos. The wording carries
// all three facts - the ceiling hint is scoped to playback and names the exception, the alarm volume
// row says it rings above the ceiling, and when the ring volume is LOWER than the ceiling the row
// says so, because that is the case where a quiet alarm surprises someone.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html', body: `<script>
      window.__cmds=[];
      function post(o){parent.postMessage(JSON.stringify(o),'*');}
      window.addEventListener('message',function(e){try{var d=JSON.parse(e.data);
        if(d&&d.event==='command'){window.__cmds.push({func:d.func,args:d.args});}}catch(x){}});
      post({event:'onReady'});post({event:'onStateChange',info:1});
      setInterval(function(){post({event:'infoDelivery',info:{currentTime:12,duration:200}});},400);
    </script>`
  }));
  const bootWith = async (prefs) => {
    await boot();
    await p.evaluate((pr) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, pr)));
    }, prefs);
    await boot();
  };
  // a low ceiling with a loud alarm
  await bootWith({ volCeil: 50, volume: 50, alarm290: { on: true, hh: 6, mm: 30, vol: 100, days: [] } });
  const ceilHint = await p.evaluate(() => document.getElementById('volCeilRow267Hint').textContent);
  assert.match(ceilHint, /never goes above this level/, 'the ceiling still says what it caps: ' + ceilHint);
  assert.match(ceilHint, /daily alarm/, 'the ceiling hint names the alarm as the exception: ' + ceilHint);
  const volHint = await p.evaluate(() => document.getElementById('alarmVolRow295').textContent);
  assert.match(volHint, /above the playback volume ceiling/, 'the alarm row says it rings above the ceiling: ' + volHint);
  // the ring itself: this is the call the alarm makes when it fires
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=aaaaaaaaaaa');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const f = document.querySelector('#frameBox iframe'); return f && /aaaaaaaaaaa/.test(f.src); }, null, { timeout: 15000 });
  await p.waitForTimeout(1200);
  const frame = () => p.frames().find(f => /youtube-nocookie/.test(f.url()));
  const before = await frame().evaluate(() => window.__cmds.length);
  await p.evaluate(() => window.__vpAlarmVol295());
  await p.waitForTimeout(400);
  const sent = (await frame().evaluate(() => window.__cmds)).slice(before);
  const vols = sent.filter((x) => x.func === 'setVolume').map((x) => x.args[0]);
  assert.ok(vols.indexOf(100) >= 0, 'the alarm rings at its own 100% through a 50% ceiling: ' + JSON.stringify(sent));
  // and when the ring volume sits below the ceiling, the row says the alarm will be quieter
  await p.evaluate(() => { document.querySelector('#volCeilRow267Chips .chip[data-value="85"]').click(); document.querySelector('#alarmVolRow295 .chip[data-vol="60"]').click(); });
  await p.waitForTimeout(300);
  const quiet = await p.evaluate(() => document.getElementById('alarmVolRow295').textContent);
  assert.match(quiet, /quieter than that/, 'the row warns when the ring sits under the ceiling: ' + quiet);
  assert.match(quiet, /85%/, 'and names the ceiling it is under: ' + quiet);
  console.log('PASS the alarm volume is exempt from the ceiling and both rows say so');
});
