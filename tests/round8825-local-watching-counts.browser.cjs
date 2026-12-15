// Round 8825: a local file's seconds count as watching.
//
// Before: statsTick() returned unless curId && playing, the embedded player's own state, so a local file never
// added a second to the total, to today, to the hour histogram or to the goal - while the daily limit's trigger
// counted local playback as activity. A person who watched only local files could never reach their own limit,
// and the card's sentence ("You have watched 32 min today") could only ever be about YouTube time.
//
// After: one accrual writes the totals, the day, the hours and the goal for both kinds of source. The per-video
// record stays YouTube only, so no local row appears in "Most watched" (a ranking, headed and printed as top 10).
//
// The double-count proof, in one run: real local playback grows the total by about the media time it played and
// not twice that, and one second handed to the same accrual with a video id and with none lands exactly once in
// each case.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const KEY = 'vp-stats.v1';
const dk = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const seed = (p, daySecs, limit, plays) => p.evaluate(({ KEY, daySecs, limit, plays }) => {
  const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
  pr.eyeRest = 0; pr.dailyLimit = limit; pr.privateView = false;
  localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; if (daySecs > 0) days[k] = daySecs;
  localStorage.setItem(KEY, JSON.stringify({ total: daySecs, plays: plays || 0, videos: {}, days: days, hours: {} }));
}, { KEY, daySecs, limit, plays });
const read = (p) => p.evaluate(({ KEY }) => {
  const st = JSON.parse(localStorage.getItem(KEY) || '{}');
  const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  return { total: st.total || 0, today: (st.days || {})[k] || 0, videos: Object.keys(st.videos || {}),
    hours: st.hours || {}, t: +document.querySelector('#lpVideo').currentTime.toFixed(2) };
}, { KEY });
const flush = (p) => p.evaluate(() => { window.dispatchEvent(new Event('pagehide')); });

require('./round445-harness.cjs')(async ({ p, boot, pick, files, errors }) => {
  // The card's printed number and the number the limit reads come from one function.
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(src.includes('fmtWatch(dlimTodaySecs())'), 'the card prints dlimTodaySecs()');
  assert.ok(/dlimTodaySecs\(\) >= prefs\.dailyLimit \* 60/.test(src), 'and the limit check reads the same dlimTodaySecs()');

  // Local playback lands once, in the total and in today.
  await boot(); await seed(p, 0, 0, 3);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]); await p.waitForTimeout(600);
  const t0 = await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); return v.currentTime; });
  await p.waitForTimeout(4500);
  await p.evaluate(() => document.querySelector('#lpVideo').pause());
  const t1 = await p.evaluate(() => +document.querySelector('#lpVideo').currentTime.toFixed(2));
  await flush(p);
  const after = await read(p);
  const mediaDelta = t1 - t0;
  assert.ok(mediaDelta > 3, `the file played about four seconds (${mediaDelta.toFixed(2)})`);
  assert.ok(after.total > mediaDelta - 1.5 && after.total < mediaDelta + 1.5, `the total grew by the media time it played, once (${after.total.toFixed(2)} for ${mediaDelta.toFixed(2)} of playback)`);
  assert.equal(Math.round(after.today * 100) / 100, Math.round(after.total * 100) / 100, `and today grew by the same amount (${after.today})`);
  assert.deepEqual(after.videos, [], 'no per-video row was invented for a local file');
  assert.ok(Object.keys(after.hours).length === 1, 'the hour histogram took the seconds too');
  const totalLine = await p.evaluate(() => { const t = document.getElementById('statsTotal'); return t ? t.textContent : null; });
  assert.ok(/3 YouTube plays/.test(totalLine || ''), `the play count names its source where it sits beside the total (${totalLine})`);

  // One second from each kind of source lands exactly once, through the one accrual.
  const once = await p.evaluate(() => {
    const before = JSON.parse(localStorage.getItem('vp-stats.v1') || '{}');
    const b = { total: before.total, today: (before.days || {})[Object.keys(before.days || {})[0]] || 0, videos: Object.keys(before.videos || {}).length };
    window.__vpStatsAdd8825(1, null);
    const mid = JSON.parse(localStorage.getItem('vp-stats.v1') || '{}');
    window.__vpStatsAdd8825(1, 'dQw4w9WgXcQ');
    return { b, mid: { total: mid.total }, note: 'store may lag; read in memory below' };
  });
  await flush(p);
  const oneEach = await p.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('vp-stats.v1') || '{}');
    const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return { total: st.total, today: st.days[k], yt: (st.videos.dQw4w9WgXcQ || {}).secs, videos: Object.keys(st.videos) };
  });
  assert.ok(Math.abs(oneEach.total - (after.total + 2)) < 0.001, `two seconds, one from each source, landed exactly twice and no more (${after.total} -> ${oneEach.total})`);
  assert.ok(Math.abs(oneEach.yt - 1) < 0.001, `the video-id second went to that video once (${oneEach.yt})`);
  assert.deepEqual(oneEach.videos, ['dQw4w9WgXcQ'], 'and only that one row exists');

  // Nothing accrues while the card has the file paused, and scrubbing cannot bank the distance it jumped.
  await boot(); await seed(p, 600, 0);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]); await p.waitForTimeout(600);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); });
  await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('#lpVideo').pause());
  await flush(p);
  const paused0 = await read(p);
  await p.waitForTimeout(5000);
  await flush(p);
  const paused1 = await read(p);
  assert.equal(paused1.total, paused0.total, `a paused file adds nothing while it sits there (${paused0.total} -> ${paused1.total})`);

  // Ten two-second jumps forward while playing: the jumps are seeks, not watching.
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); });
  await p.waitForTimeout(1200);
  await flush(p);
  const scrub0 = await read(p);
  for (let i = 0; i < 10; i++) {
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = Math.min(v.duration - 1, v.currentTime + 2); });
    await p.waitForTimeout(150);
  }
  await flush(p);
  const scrub1 = await read(p);
  const scrubbed = 20;
  assert.ok(scrub1.total - scrub0.total < scrubbed / 2, `twenty seconds of scrubbing banked less than half of it as watching (${(scrub1.total - scrub0.total).toFixed(2)}s for ${scrubbed}s of jumps)`);
  await p.evaluate(() => document.querySelector('#lpVideo').pause());

  // A local-only viewer reaches their daily limit, which was impossible before this round.
  // The five seconds still needed come from real local playback, but the wall clock is not the test's to rely on:
  // a loaded box plays a local file slower than real time, and the limit check asks only every ten seconds, so a
  // fixed wait could end before the card's tick. The file plays at 4x and loops, which makes the media time the
  // accrual sees independent of how far behind the box is, and the card is awaited as a condition - the ten second
  // tick is still what shows it, so nothing about the app's timing is bypassed.
  await boot(); await seed(p, 1795, 30);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]); await p.waitForTimeout(600);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.loop = true; v.playbackRate = 4; v.currentTime = 5; v.play(); });
  const shown = await p.waitForFunction(() => !!document.getElementById('vpLimit'), null, { timeout: 40000 }).then(() => true, () => false);
  const card = shown ? await p.evaluate(() => {
    const c = document.getElementById('vpLimit');
    return c ? { text: (c.querySelector('p') || {}).textContent, paused: document.querySelector('#lpVideo').paused } : null;
  }) : null;
  assert.ok(card, 'the limit card appeared for a person watching only a local file');
  assert.ok(/You have watched .* today\./.test(card.text || ''), `and its sentence is about their watching, with nothing attributed to a source (${card && card.text})`);
  assert.equal(card.paused, true, 'and it paused the file it caught');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS round 8825: a local file\'s seconds land in the total, today and the hours exactly once, no per-video row is invented, and a local-only viewer can now reach their own daily limit');
});
