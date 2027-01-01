// Round 17396 (lane w30): a queue row with saved progress resumes where it stopped, and the queue's own total
// counts only what is left of it.
//
// The total under the queue takes the watched part off the row that is playing, so it claims about five minutes
// for a ten-minute video stopped halfway. That claim is only honest if the player really starts there. The app
// does not seek after the embed loads: it puts the position in the embed URL as `start`, ten seconds before the
// saved second, so the video opens where the person left it. Measured here: a row saved at 300 opened with
// start=290, the player reported 290, and the line read "about 5 min" both before and after play.
//
// The player below honours `start`, which a real embed does. A player that ignored it would report 0 and make the
// line look wrong, so the guard would be measuring its own fixture instead of the app.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

harness(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, histCap395: 20 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [], later: [],
      hist: [{ id: 'dQw4w9WgXcQ', title: 'half watched', ts: 3000, t: 300, dur: 600, done: false }],
      queue: [{ id: 'dQw4w9WgXcQ', title: 'half watched' }],
    }));
  });
  await boot();
  await p.waitForTimeout(900);

  const body = '<!doctype html><meta charset="utf-8"><script>'
    + 'var DUR=600,ST=0,CT=Number((location.search.match(/[?&]start=([0-9]+)/)||[])[1]||0);'
    + 'function send(o){parent.postMessage(JSON.stringify(o),"*");}'
    + 'function info(){send({event:"infoDelivery",info:{currentTime:CT,duration:DUR,playerState:ST,videoData:{video_id:"dQw4w9WgXcQ",title:"fixture"}}});}'
    + 'send({event:"onReady"});info();'
    + 'window.addEventListener("message",function(e){var d=e.data;if(typeof d==="string"){try{d=JSON.parse(d);}catch(err){return;}}if(!d)return;'
    + 'var f=d.func||d.event||"";'
    + 'if(f==="playVideo"){ST=1;setTimeout(function(){CT=CT+0.5;info();},400);}'
    + 'if(f==="pauseVideo"){ST=2;}'
    + 'if(f==="seekTo"){CT=Number((d.args&&d.args[0])||0);}'
    + 'if(f==="getDuration"||f==="getCurrentTime"||f==="playVideo"||f==="pauseVideo")info();});'
    + 'setInterval(info,250);</' + 'script>';
  await p.route('**youtube-nocookie.com/embed/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));

  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 0, null, { timeout: 15000 });
  await p.waitForTimeout(2000);

  const loaded = await p.evaluate(() => {
    const f = document.querySelector('iframe');
    const src = f ? f.src : '';
    const m = src.match(/[?&]start=([0-9]+)/);
    const line = (document.getElementById('queueTime') || {}).textContent || '';
    const mins = (line.match(/about\s+(\d+)\s*min/) || [])[1];
    return { src: src.slice(0, 160), start: m ? Number(m[1]) : null, line, mins: mins ? Number(mins) : null,
      at: Number(document.getElementById('seek').value) };
  });

  assert.strictEqual(loaded.start, 290,
    'the row saved at 300 did not open at its saved place (the app opens ten seconds before it): ' + JSON.stringify(loaded));
  assert.strictEqual(loaded.at, 290, 'the player did not open at the saved place: ' + JSON.stringify(loaded));
  assert.strictEqual(loaded.mins, 5,
    'the queue total does not count what is left of the row that is playing: ' + loaded.line);

  await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
  await p.waitForTimeout(2500);
  const played = await p.evaluate(() => {
    const line = (document.getElementById('queueTime') || {}).textContent || '';
    const mins = (line.match(/about\s+(\d+)\s*min/) || [])[1];
    return { line, mins: mins ? Number(mins) : null, at: Number(document.getElementById('seek').value) };
  });
  assert.strictEqual(played.mins, 5,
    'once the video plays the total goes back to the whole length instead of what is left: ' + JSON.stringify(played));

  console.log('GREEN a-saved-row-resumes-where-it-stopped', JSON.stringify({ start: loaded.start, before: loaded.line, after: played.line }));
});
