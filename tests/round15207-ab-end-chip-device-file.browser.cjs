// Round 15207 (w15): with a device file loaded and its length known (60 s), the "B = end" chip answered "Load a video and wait for
// its length first." - it gated on curId, which a device file never has. Measured: duration 60, A at 5 s, chip pressed, the panel
// refused and no loop started.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const FIXTURE = '/tmp/fixture60.mp4';
const label = (p) => p.evaluate(() => { const e = document.getElementById('abLabel'); return e ? (e.innerText || e.textContent || '').trim() : ''; });

harness(async ({ p, c, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));

  // Control: with nothing loaded the chip still asks for a video.
  await p.evaluate(() => { const b = document.getElementById('abBEndBtn'); if (b) b.click(); });
  await new Promise((r) => setTimeout(r, 300));
  const empty = await label(p);
  assert.ok(/load a video/i.test(empty), 'with nothing loaded the B = end chip said "' + empty + '"');

  await p.locator('#lpFile').setInputFiles(FIXTURE);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    v.currentTime = 5; await wait(700); document.getElementById('aBtn').click(); await wait(300);
    document.getElementById('abBEndBtn').click(); await wait(500);
  });
  const set = await label(p);
  assert.ok(/Repeating 0:05 to 1:00/.test(set), 'with a 60 s device file and A at 5 s, B = end left "' + set + '"');

  const out = await p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    v.currentTime = 57; await wait(300); v.play().catch(() => {});
    const tr = [];
    for (let i = 0; i < 60; i++) { await wait(100); tr.push(Number(v.currentTime.toFixed(2))); }
    v.pause();
    let wraps = 0; tr.forEach((x, i) => { if (i && x < tr[i - 1] - 1) wraps++; });
    return { wraps, peak: Math.max.apply(null, tr), last: tr[tr.length - 1] };
  });
  assert.ok(out.wraps >= 1, 'the file never came back to A: from 57 s it ran to ' + out.peak + ' s');
  console.log('PASS round15207: B = end sets the end of a device file - "' + set + '", wrapped at ' + out.peak + ' s back to A');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
