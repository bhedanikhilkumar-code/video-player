// Round 13740 (w9-notes): "just now" on the cleared-recently chip is read from the clock, not remembered from the clear.
//
// Measured on the base, with the device clock moved while the page stayed open: clear the history, and the chip reads
// "Cleared recently: Restore History (1 video · just now)". Twenty minutes later it still reads "just now"; three hours
// later it still reads "just now"; and after ten minutes with the tab hidden and brought back it still reads "just
// now". The age was painted once at the clear and had no refresh path, so the sentence a person reads exactly where
// they look after clearing is false within a minute.
//
// This file measures the two paths that make it true: the tab coming back (a visibilitychange repaint) and the minute
// tick that covers a tab that simply stays open. The tick costs one real minute here because it is a real interval;
// the clock is moved, not the interval.
//
// What it does not cover: the day-granularity family (playlist "played ...", "Last backup: ...", "Oldest parked ..."),
// which needs state this harness cannot build for the playlist rows and the review/deadline rows - that is its own
// round, and it says there what it could not drive.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  // The device clock, moved the way a page that stays open sees it move.
  await p.addInitScript(() => {
    window.__off = 0;
    const RN = Date.now.bind(Date);
    Date.now = () => RN() + window.__off;
    window.__advance = (ms) => { window.__off += ms; };
    window.__hide = (h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  const BODY = ['<!doctype html><meta charset="utf-8"><script>',
    'var DUR=300, CT=0;',
    'function send(o){ parent.postMessage(JSON.stringify(o), "*"); }',
    'function info(){ send({event:"infoDelivery", info:{currentTime:CT, duration:DUR, playerState:1, videoData:{video_id:"' + ID + '", title:"fixture"}}}); }',
    'window.__at=function(t){ CT=Number(t); info(); };',
    'send({event:"onReady"}); info(); setInterval(info, 200);',
    'window.addEventListener("message", function(e){ var d=e.data; if (typeof d==="string"){ try{ d=JSON.parse(d);}catch(err){ return; } }',
    '  if(!d) return; var f=d.func||d.event||""; if(f==="seekTo"){ CT=Number((d.args&&d.args[0])||0); info(); }',
    '  if(f==="playVideo"||f==="pauseVideo"||f==="getDuration"||f==="getCurrentTime") info(); });',
    '</' + 'script>'].join('\n');
  await c.route('**youtube-nocookie.com/embed/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: BODY }));
  await boot();

  const at = async (t) => {
    const f = p.frames().find(x => x.url().includes('youtube-nocookie'));
    if (f) await f.evaluate((tt) => window.__at(tt), t);
    await p.waitForTimeout(400);
  };
  // A video that has been played is a row to clear, which is what puts the chip on screen.
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').max) === 300, null, { timeout: 25000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
  await at(6);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
  await p.waitForTimeout(800);
  const cleared = await p.evaluate(() => {
    const b = document.getElementById('clearHistBtn');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(cleared, 'premise: the history clear control is there');
  await p.waitForTimeout(1200);

  const chip = () => p.evaluate(() => {
    const row = document.getElementById('clearRestore9378');
    if (!row || row.hidden) return { missing: true };
    const b = row.querySelector('[data-restore9378]');
    return { text: b ? (b.textContent || '').replace(/\s+/g, ' ').trim() : null, same: b ? !!b.__mark13740 : null };
  });
  const mark = () => p.evaluate(() => {
    const b = document.querySelector('#clearRestore9378 [data-restore9378]');
    if (b) b.__mark13740 = true;
    return !!b;
  });

  const first = await chip();
  assert.ok(!first.missing, 'premise: the chip is on screen after a clear: ' + JSON.stringify(first));
  assert.match(first.text, /just now/, 'premise: right after the clear it says just now: ' + JSON.stringify(first.text));
  assert.ok(await mark(), 'premise: the chip node can be marked');

  // 1. Twenty minutes on, the tab comes back: the chip is read from the clock again, in place.
  await p.evaluate(() => window.__hide(true));
  await p.evaluate(() => window.__advance(20 * 60 * 1000));
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__hide(false));
  await p.waitForTimeout(900);
  const afterHidden = await chip();
  assert.match(afterHidden.text, /20 minutes ago/, 'after twenty minutes away the chip says twenty minutes: ' + JSON.stringify(afterHidden.text));
  assert.equal(afterHidden.same, true, 'and it is the same chip, rewritten rather than rebuilt: ' + JSON.stringify(afterHidden));

  // 2. Three more hours with the tab open and nobody touching anything: the minute tick carries it.
  await p.evaluate(() => window.__advance(3 * 60 * 60 * 1000));
  await p.waitForTimeout(62000);
  const afterTick = await chip();
  assert.match(afterTick.text, /3 hours ago/, 'three hours later the tick has carried the chip to three hours: ' + JSON.stringify(afterTick.text));
  assert.equal(afterTick.same, true, 'and still the same chip: ' + JSON.stringify(afterTick));
}).then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });
