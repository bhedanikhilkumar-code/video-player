// Round 9392: a big file must not give a black player and a spinner. Measured on a 429 MB video and a 14 MB one:
// metadata 499 ms / 424 ms, first decodable frame 1,151 ms / 697 ms, a click round-trip 19 ms / 20 ms while it loads,
// worst main-thread stall 428 ms / 286 ms, and the seeded place (2:00) resumed with its note in both. So the cost of a
// 30x bigger file is about 0.75 s to first frame and 0.14 s of worst stall - and most of the stall is the app's own
// boot work, not the file.
// This keeps the bound: the page must come up, resume, and stay responsive, and the stall must not become a hang.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = process.env.VP_FILE || require('./soak-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  assert.ok(fs.existsSync(A), 'the fixture exists: ' + A);
  const st = fs.statSync(A);
  const key = path.basename(A) + '|' + st.size + '|' + Math.floor(st.mtimeMs);
  await boot();
  await p.evaluate(([k]) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ [k]: { t: 120, a: Date.now() } }));
  }, [key]);
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 }); await p.waitForTimeout(800);
  await p.evaluate(() => {
    window.__lag9392 = []; let last = performance.now();
    const tick = () => { const n = performance.now(); window.__lag9392.push(Math.round(n - last)); last = n; if (window.__lag9392.length < 4000) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    window.__notes9392 = [];
    setInterval(() => { const el = document.getElementById('vpToast'); const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : ''; if (t && window.__notes9392[window.__notes9392.length - 1] !== t) window.__notes9392.push(t); }, 100);
  });
  const t0 = Date.now();
  await p.locator('#lpFile').setInputFiles(A);
  const meta = await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 1 && isFinite(lpVideo.duration), null, { timeout: 60000 }).then(() => Date.now() - t0).catch(() => null);
  const frame = await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 }).then(() => Date.now() - t0).catch(() => null);
  assert.ok(meta !== null && meta < 4000, 'the file metadata arrives without a long wait (' + meta + ' ms)');
  assert.ok(frame !== null && frame < 8000, 'and a decodable frame follows (' + frame + ' ms)');
  const clickT0 = Date.now();
  await p.evaluate(() => { const b = document.querySelector('#lpPlay'); if (b) b.click(); });
  const clickMs = Date.now() - clickT0;
  assert.ok(clickMs < 500, 'the page answers a click while the file is still coming in (' + clickMs + ' ms)');
  await p.waitForTimeout(2500);
  const s = await p.evaluate(() => ({
    t: window.lpVideo ? Math.round(lpVideo.currentTime) : -1,
    lag: (window.__lag9392 || []).slice().sort((a, b) => b - a).slice(0, 1)[0] || 0,
    notes: window.__notes9392 || [],
    ids: document.querySelectorAll('[id]').length
  }));
  assert.ok(s.t >= 118 && s.t <= 126, 'the seeded place is where the file opens (' + s.t + ')');
  assert.ok(s.notes.some(t => /Back at/.test(t)), 'and the person is told (' + JSON.stringify(s.notes) + ')');
  assert.ok(s.lag < 1500, 'the worst main-thread stall is a hitch, not a hang (' + s.lag + ' ms)');
  assert.ok(s.ids > 4000, 'the page is fully built (' + s.ids + ' ids)');
  console.log('PASS a ' + Math.round(st.size / 1048576) + ' MB file opens at ' + meta + ' ms metadata / ' + frame + ' ms frame, resumes at ' + s.t + ' with its note, worst stall ' + s.lag + ' ms, click ' + clickMs + ' ms');
}).catch(e => { console.error(e); process.exitCode = 1; });
