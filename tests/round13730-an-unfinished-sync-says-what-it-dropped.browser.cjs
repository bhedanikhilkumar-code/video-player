// Round 13730 (w9-notes): a half-finished lyric sync says what it dropped, and that the taps are gone.
//
// Measured on the base with the state round 13728 built (a saved video with an id and a player that reports its
// position): six of ten lines stamped, then another video opened. The bar disappeared, nothing was written to
// vp-lyr-sync.v1, and no sentence anywhere said so - the person's six taps were gone in silence.
//
// The taps really are gone: lyrSyncState.times lives only in the bar and reaches the store in one write at the last
// stamp, so a video change discards them. The sentence therefore has to say that, rather than imply they are waiting
// somewhere - the count is filled from the bar's own state at the moment of the drop, so it is true for any number.
//
// What this file does not cover: the synced playback itself (round 13728), and the refusals (round 9818).
const assert = require('node:assert/strict');
const A = 'dQw4w9WgXcQ';
const B = 'oHg5SJYRHA0';
const LINES = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const body = (id) => [
    '<!doctype html><meta charset="utf-8"><script>',
    'var DUR=100, CT=0;',
    'function send(o){ parent.postMessage(JSON.stringify(o), "*"); }',
    'function info(){ send({event:"infoDelivery", info:{currentTime:CT, duration:DUR, playerState:1, videoData:{video_id:"' + id + '", title:"fixture"}}}); }',
    'window.__at=function(t){ CT=Number(t); info(); };',
    'send({event:"onReady"}); info(); setInterval(info, 200);',
    'window.addEventListener("message", function(e){ var d=e.data; if (typeof d==="string"){ try{ d=JSON.parse(d);}catch(err){ return; } }',
    '  if(!d) return; var f=d.func||d.event||"";',
    '  if(f==="seekTo"){ CT=Number((d.args&&d.args[0])||0); info(); }',
    '  if(f==="playVideo"||f==="pauseVideo"||f==="getDuration"||f==="getCurrentTime") info(); });',
    '</' + 'script>'
  ].join('\n');
  await c.route('**youtube-nocookie.com/embed/**', r => {
    const url = r.request().url();
    return r.fulfill({ status: 200, contentType: 'text/html', body: body(url.includes(B) ? B : A) });
  });

  await p.evaluate((lines) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ dQw4w9WgXcQ: lines.join('\n'), oHg5SJYRHA0: 'other line one\nother line two' }));
    localStorage.setItem('vp-lyrics-ui.v1', JSON.stringify({ show: true, scroll: true }));
  }, LINES);
  await boot();

  const open = async (id) => {
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + id);
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').max) === 100, null, { timeout: 25000 });
    await p.waitForTimeout(1400);
  };
  const at = async (t) => {
    const f = p.frames().find(x => x.url().includes('youtube-nocookie'));
    assert.ok(f, 'premise: the player frame is there to move');
    await f.evaluate((tt) => window.__at(tt), t);
    await p.waitForTimeout(700);
  };

  await open(A);
  await p.click('#lyricsSyncBtn');
  await p.waitForSelector('#vpLyrSyncBar', { state: 'attached', timeout: 10000 });
  // Every sentence the toast carries from here on, because a video load can replace it within a second.
  await p.evaluate(() => {
    window.__said13730 = [];
    const t = document.getElementById('vpToast');
    const push = () => {
      const s = (t.textContent || '').replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim();
      if (s && window.__said13730[window.__said13730.length - 1] !== s) window.__said13730.push(s);
    };
    new MutationObserver(push).observe(t, { childList: true, subtree: true, characterData: true });
    push();
  });
  const stamped = [];
  for (const t of [2, 5, 9, 14, 18, 23]) {
    await at(t);
    const ok = await p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('#vpLyrSyncBar button')).filter(x => /Next line/.test(x.textContent))[0];
      if (!b) return false;
      b.click();
      return true;
    });
    assert.ok(ok, 'the Next line chip is there for stamp ' + t);
    stamped.push(t);
    await p.waitForTimeout(300);
  }
  const before = await p.evaluate(() => ({
    count: (document.querySelector('#vpLyrSyncBar .ls-count') || {}).textContent || '',
    store: localStorage.getItem('vp-lyr-sync.v1') || '',
  }));
  assert.match(before.count, /Line 7 of 10/, 'premise: six of ten lines are stamped: ' + JSON.stringify(before.count));
  assert.equal(before.store, '', 'premise: nothing is written to the store while the bar is open: ' + before.store);

  // The person opens another video with the bar half done.
  await open(B);
  await p.waitForTimeout(1200);
  const after = await p.evaluate(() => ({
    bar: !!document.getElementById('vpLyrSyncBar'),
    said: window.__said13730 || [],
    store: localStorage.getItem('vp-lyr-sync.v1') || '',
  }));
  assert.equal(after.bar, false, 'the bar closes when the video changes: ' + JSON.stringify(after.bar));
  const sentence = after.said.find(s => /Sync not saved/.test(s)) || '';
  assert.ok(sentence, 'a sentence says the sync was not saved: ' + JSON.stringify(after.said));
  assert.match(sentence, /6 of 10 lines were stamped/, 'and it names how many of how many: ' + JSON.stringify(sentence));
  assert.match(sentence, /gone/, 'and that the taps are gone, not waiting somewhere: ' + JSON.stringify(sentence));
  assert.match(sentence, /Sync lines to start again/, 'and what to do next: ' + JSON.stringify(sentence));
  assert.equal(after.store, '', 'and nothing was invented in the store: ' + after.store);
  // The second video's own lyrics are untouched and unsynced.
  const second = await p.evaluate(() => {
    const ov = document.getElementById('vpLyricsOv');
    return { synced: ov ? ov.classList.contains('synced') : null, lines: ov ? ov.querySelectorAll('.ly-line').length : 0 };
  });
  assert.equal(second.synced, false, 'the video that was opened is not marked synced: ' + JSON.stringify(second));
  assert.equal(second.lines, 2, 'and it shows its own two lines: ' + JSON.stringify(second));
}).then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });
