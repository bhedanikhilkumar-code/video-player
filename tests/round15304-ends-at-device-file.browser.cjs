// Round 15304 (w15): with a 60 s device file playing, the "Ends at" clock never appeared - paintEndsAt gated on curId, which a
// device file never has. Measured: #endsAt hidden with empty text while playing, and still hidden at 2x.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const FIXTURE = '/tmp/fixture60.mp4';
const read = (p) => p.evaluate(() => { const e = document.getElementById('endsAt'); return e ? { hidden: e.hidden, text: (e.innerText || '').trim() } : null; });

harness(async ({ p, c, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  const empty = await read(p);
  assert.ok(!empty || empty.hidden, 'with nothing loaded the Ends at clock was showing "' + (empty && empty.text) + '"');

  await p.locator('#lpFile').setInputFiles(FIXTURE);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  const one = await p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    v.currentTime = 10; v.play().catch(() => {}); await wait(2500);
    const e = document.getElementById('endsAt');
    v.pause();
    return { hidden: e.hidden, text: (e.innerText || '').trim(), pos: v.currentTime, dur: v.duration, rate: v.playbackRate };
  });
  assert.ok(!one.hidden && /^Ends at/.test(one.text), 'a playing device file showed no Ends at clock: ' + JSON.stringify(one));

  const two = await p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    const chips = document.getElementById('speedChips');
    const c2 = chips && Array.prototype.find.call(chips.children, (c) => (c.textContent || '').trim() === '2x');
    if (c2) c2.click();
    v.currentTime = 10; v.play().catch(() => {}); await wait(2000);
    const e = document.getElementById('endsAt');
    v.pause();
    return { hidden: e.hidden, text: (e.innerText || '').trim(), rate: v.playbackRate, pos: v.currentTime, dur: v.duration };
  });
  assert.ok(!two.hidden && /^Ends at/.test(two.text), 'at 2x the Ends at clock disappeared: ' + JSON.stringify(two));
  // the clock must move with the speed: the 2x finish lands about half the remaining time away
  const mins = (txt) => { const m = /(\d{1,2}):(\d{2})\s*([ap]m)?/i.exec(txt); return m ? (Number(m[1]) % 12) * 60 + Number(m[2]) + (/pm/i.test(m[3] || '') ? 720 : 0) : null; };
  const a = mins(one.text), b = mins(two.text);
  const now = new Date(); const nowMin = now.getHours() * 60 + now.getMinutes();
  const norm = (x) => (x == null ? null : (x - nowMin + 1440) % 1440);
  const rem1 = norm(a), rem2 = norm(b);
  assert.ok(rem1 != null && rem1 < 120, 'the 1x clock did not name a finish within two hours: "' + one.text + '"');
  // The clock has minute granularity, so a 60 s fixture cannot show a speed change; what must hold is that 2x never names a
  // later finish than 1x, and that the clock is still there.
  assert.ok(rem2 != null && rem2 <= rem1, 'at 2x the clock named a later finish than 1x (' + rem2 + ' vs ' + rem1 + ' minutes away): "' + two.text + '"');
  console.log('PASS round15304: a device file names its finish - "' + one.text + '" at 1x, "' + two.text + '" at 2x');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
