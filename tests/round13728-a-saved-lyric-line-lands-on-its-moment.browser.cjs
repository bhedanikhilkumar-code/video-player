// Round 13728 (w9-notes): the lyric line that lights up is the line the song is on - measured, at last.
//
// Round 13715 recorded why this was unmeasured: line sync is keyed on a saved video by design (it drives the video's
// own timeline), and the harness had the timeline without the id (a file from the device) and the id without a
// timeline (the embed fixture, whose clock never moves). Round 13715 said so in the card and left the sync itself
// unmeasured. This file closes that gap by building the state a person actually has - a saved video with an id and a
// player that reports where it is - and then measuring the two things the sync promises: the line a person stamps
// while watching lights up at that moment, and it still does after the video is loaded again.
//
// What it measures, in the person's order: they open a saved video, tap Sync lines, and tap Next line as each line
// begins (the fixture's clock is set to the moment before each tap, so the stamp is the moment). Then the same video
// plays through those moments and the line that is lit is read off the overlay. Then the page is reloaded and the
// video opened again from the store, because a sync that only lives in this tab is not a sync.
//
// What it does not cover: a real YouTube player. This fixture reports a clock the test sets; it does not decode,
// buffer or drift, so a line that is late because the real player's clock lags the audio is out of scope here. The
// tap-to-sync bar's refusals are round 9818's, and the card's sentences are 13715's.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
const LINES = ['line one', 'line two', 'line three', 'line four'];
const STAMPS = [2, 12.4, 25.6, 33];

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  // A saved video's player: a duration, and a clock the test moves. Every report goes through the same postMessage
  // path the real embed uses, so the app's own handler is what moves curTime - nothing is written into the app.
  const BODY = [
    '<!doctype html><meta charset="utf-8"><script>',
    'var DUR=100, CT=0;',
    'function send(o){ parent.postMessage(JSON.stringify(o), "*"); }',
    'function info(){ send({event:"infoDelivery", info:{currentTime:CT, duration:DUR, playerState:1, videoData:{video_id:"' + ID + '", title:"fixture"}}}); }',
    'window.__at=function(t){ CT=Number(t); info(); };',
    'send({event:"onReady"}); info(); setInterval(info, 200);',
    'window.addEventListener("message", function(e){ var d=e.data; if (typeof d==="string"){ try{ d=JSON.parse(d);}catch(err){ return; } }',
    '  if(!d) return; var f=d.func||d.event||"";',
    '  if(f==="seekTo"){ CT=Number((d.args&&d.args[0])||0); info(); }',
    '  if(f==="playVideo"||f==="pauseVideo"||f==="getDuration"||f==="getCurrentTime") info(); });',
    '</' + 'script>'
  ].join('\n');
  await c.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: BODY }));

  await p.evaluate((lines) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ dQw4w9WgXcQ: lines.join('\n') }));
    localStorage.setItem('vp-lyrics-ui.v1', JSON.stringify({ show: true, scroll: true }));
  }, LINES);
  await boot();

  const openVideo = async () => {
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').max) === 100, null, { timeout: 25000 });
    await p.waitForTimeout(1400);
  };
  // The player's clock, set the way the player reports it.
  const at = async (t) => {
    const f = p.frames().find(x => x.url().includes('youtube-nocookie'));
    assert.ok(f, 'premise: the player frame is there to move');
    await f.evaluate((tt) => window.__at(tt), t);
    await p.waitForTimeout(1000);
  };
  // What the overlay shows: which line is lit, and the moment each line claims.
  const lit = () => p.evaluate(() => {
    const ov = document.getElementById('vpLyricsOv');
    if (!ov) return { missing: true };
    const lines = Array.from(ov.querySelectorAll('.ly-line'));
    const on = lines.findIndex(l => l.classList.contains('on'));
    return {
      hidden: ov.hidden, synced: ov.classList.contains('synced'), count: lines.length,
      on, text: on >= 0 ? lines[on].textContent : null, times: lines.map(l => l.dataset.t || null),
    };
  });

  await openVideo();

  // The person's flow: Sync lines, then a tap as each line begins. The bar names the line each tap will stamp, and
  // that name is kept so the tap and the lit line can be compared afterwards.
  await p.click('#lyricsSyncBtn');
  await p.waitForSelector('#vpLyrSyncBar', { state: 'attached', timeout: 10000 });
  const named = [];
  for (const t of STAMPS) {
    await at(t);
    const next = await p.evaluate(() => {
      const el = document.querySelector('#vpLyrSyncBar .ls-next');
      return el ? el.textContent.replace(/^\u2192\s*/, '') : null;
    });
    named.push(next);
    const tapped = await p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('#vpLyrSyncBar button')).filter(x => /Next line/.test(x.textContent))[0];
      if (!b) return false;
      b.click();
      return true;
    });
    assert.ok(tapped, 'the Next line chip is there for every line: ' + JSON.stringify(named));
    await p.waitForTimeout(400);
  }
  await p.waitForTimeout(900);
  assert.deepEqual(named, LINES, 'premise: the bar names the next line each tap stamps: ' + JSON.stringify(named));

  // 1. The taps were written where the video was, to the tenth of a second.
  const stored = await p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1') || '');
  assert.deepEqual(JSON.parse(stored || '{}')[ID], STAMPS, 'the stamps are the moments the taps happened: ' + stored);

  const afterSync = await lit();
  assert.equal(afterSync.hidden, false, 'premise: the overlay is on the video: ' + JSON.stringify(afterSync));
  assert.equal(afterSync.synced, true, 'premise: the overlay is in its synced dress: ' + JSON.stringify(afterSync));
  assert.deepEqual(afterSync.times, STAMPS.map(String), 'each line carries its own moment: ' + JSON.stringify(afterSync.times));

  // 2. The line that is lit is the line the song is on, at the moments either side of every stamp.
  const expect = async (t, i, why) => {
    await at(t);
    const s = await lit();
    assert.equal(s.on, i, why + ' (at ' + t + 's: ' + JSON.stringify(s) + ')');
    assert.equal(s.text, LINES[i], why + ' names the line: ' + JSON.stringify(s.text));
  };
  await expect(3, 0, 'after the first stamp the first line is lit');
  await expect(12, 0, 'just before the second stamp it is still the first line');
  await expect(13, 1, 'a moment past the second stamp the second line is lit');
  await expect(26, 2, 'past the third stamp the third line is lit');
  await expect(40, 3, 'past the last stamp the last line is lit');

  // 3. A reload is a new page: the words, the moments and the lit line all have to come back from the device.
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);
  await openVideo();
  await expect(26, 2, 'after a reload the third line is lit at its moment');
  await expect(13, 1, 'and the second line at its own');
  const back = await p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1') || '');
  assert.deepEqual(JSON.parse(back || '{}')[ID], STAMPS, 'the stored moments survive the reload: ' + back);
}).then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });
