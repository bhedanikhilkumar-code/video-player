// Round 13763 (w9-notes): the age sentences read the clock again when the tab comes back, and on a minute tick.
//
// Measured on the base with the device clock moved while the page stayed open: "Last backup: today." still said today
// after twenty-six hours, and so did "Oldest parked ... today" and a playlist row's "played today". Each of them reads
// the clock once, when it is painted, and nothing repainted them - the case a person hits by leaving the app open
// overnight, which is the ordinary way to meet a day boundary.
//
// What this file drives: the tab hidden across the day boundary and then shown (the case the round is for), plus one
// per-second countdown to show the live ones stay live - the sleep readout is read twice two seconds apart.
//
// What it does not drive, said rather than implied: the library rows' "Added ..." age (that label is built inside the
// list render, and rebuilding a list on a tick would move rows under a person's finger - it is left out of this
// mechanism on purpose), the round-12916 deadline row and "Next review in {n} days" (both need spaced-repetition
// state this harness cannot build), and a real backgrounded browser - the visibility flag and event are fired here.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
const HOUR = 60 * 60 * 1000;

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await p.addInitScript(() => {
    // The whole Date, not only Date.now: the day counts these sentences use go through `new Date()`.
    window.__off = 0;
    const RealDate = Date;
    const RealNow = RealDate.now.bind(RealDate);
    function FakeDate(a, b, c, d, e, f, g) {
      if (arguments.length === 0) return new RealDate(RealNow() + window.__off);
      return new (Function.prototype.bind.apply(RealDate, [null].concat(Array.prototype.slice.call(arguments))))();
    }
    FakeDate.now = () => RealNow() + window.__off;
    FakeDate.parse = RealDate.parse;
    FakeDate.UTC = RealDate.UTC;
    FakeDate.prototype = RealDate.prototype;
    window.Date = FakeDate;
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

  // State from yesterday: a backup twelve hours old, a playlist played twenty hours ago, two parked videos from an hour
  // ago (so the "Oldest parked" line has something to be about).
  await p.evaluate(() => {
    // A stamp earlier today by the calendar, whatever hour the guard runs at: the ages are counted in days, not hours.
    const d = new Date();
    d.setHours(0, 30, 0, 0);
    const today = d.getTime();
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-backup-last.v1', String(today));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Morning', items: ['dQw4w9WgXcQ', 'oHg5SJYRHA0'], lastPlay: today }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [
      { id: 'dQw4w9WgXcQ', title: 'fixture', ts: today },
      { id: 'oHg5SJYRHA0', title: 'other', ts: today + 60000 }
    ], hist: [] }));
  });
  await boot();

  const openAll = () => p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  const ages = () => p.evaluate(() => {
    const pl = document.querySelector('[data-plat13763]');
    return {
      backup: (document.getElementById('backupAge') || {}).textContent || '',
      parked: (document.getElementById('laterOldLine') || {}).textContent || '',
      playlist: pl ? (pl.textContent || '').trim() : '',
    };
  });
  await openAll();
  await p.waitForTimeout(1200);
  const before = await ages();
  assert.match(before.backup, /today/, 'premise: a backup from earlier today reads today: ' + JSON.stringify(before));
  assert.match(before.parked, /today/, 'premise: the parked line reads today: ' + JSON.stringify(before));
  assert.match(before.playlist, /played today/, 'premise: a playlist played earlier today reads played today: ' + JSON.stringify(before));

  // The tab is hidden across the day boundary and then shown - the case this round is for.
  await p.evaluate(() => window.__hide(true));
  await p.evaluate(() => window.__advance(26 * 60 * 60 * 1000));
  await p.waitForTimeout(800);
  await p.evaluate(() => window.__hide(false));
  await p.waitForTimeout(1200);
  const after = await ages();
  assert.match(after.backup, /yesterday/, 'the backup line says yesterday once the day has turned: ' + JSON.stringify(after.backup));
  assert.match(after.parked, /yesterday/, 'the parked line says yesterday too: ' + JSON.stringify(after.parked));
  assert.match(after.playlist, /played yesterday/, 'and the playlist row says played yesterday: ' + JSON.stringify(after.playlist));

  // A live per-second countdown stays live: the sleep readout is read twice, two seconds apart.
  await p.evaluate(() => {
    const box = document.getElementById('sleepChips');
    const b = box && Array.from(box.querySelectorAll('button')).filter(x => /30/.test(x.textContent))[0];
    if (b) b.click();
  });
  await p.waitForTimeout(1200);
  const t1 = await p.evaluate(() => (document.getElementById('sleepLabel') || {}).textContent || '');
  await p.waitForTimeout(2200);
  const t2 = await p.evaluate(() => (document.getElementById('sleepLabel') || {}).textContent || '');
  const secs = (s) => { const m = /(\d+):(\d\d)/.exec(s); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  assert.ok(secs(t1) !== null && secs(t2) !== null, 'premise: the sleep readout is a countdown: ' + JSON.stringify([t1, t2]));
  assert.ok(secs(t2) < secs(t1), 'the countdown keeps counting: ' + JSON.stringify([t1, t2]));
}).then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });
