// Round 9392: a large file, measured. A person opening a 450 MB video should see the player come up and the page stay
// usable; what they must not see is a black player with a spinner and no sentence, or a page that stops responding.
// Readings: time to metadata, time to a decoded frame, the longest main-thread stall during the load (a rAF ticker),
// a click round-trip while it loads, and whether the resume note arrives for a seeded place.
const fs = require('node:fs');
const path = require('node:path');
const A = process.env.VP_BIG || '/tmp/big9392.mp4';
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const st = fs.statSync(A);
  const key = path.basename(A) + '|' + st.size + '|' + Math.floor(st.mtimeMs);
  await boot();
  await p.evaluate(([k]) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ [k]: { t: 120, a: Date.now() } }));
  }, [key]);
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 }); await p.waitForTimeout(800);
  // a frame ticker: the longest gap between animation frames is the main-thread stall a person feels
  await p.evaluate(() => {
    window.__lag9392 = []; let last = performance.now();
    const tick = () => { const n = performance.now(); window.__lag9392.push(Math.round(n - last)); last = n; if (window.__lag9392.length < 4000) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    window.__notes9392 = [];
    setInterval(() => { const el = document.getElementById('vpToast'); const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : ''; if (t && window.__notes9392[window.__notes9392.length - 1] !== t) window.__notes9392.push(t); }, 100);
  });
  const t0 = Date.now();
  await p.locator('#lpFile').setInputFiles(A);
  const meta = await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 1 && isFinite(lpVideo.duration), null, { timeout: 90000 }).then(() => Date.now() - t0).catch(() => null);
  const frame = await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 90000 }).then(() => Date.now() - t0).catch(() => null);
  // a click round-trip while the file is still coming in
  const clickT0 = Date.now();
  await p.evaluate(() => { const b = document.querySelector('#lpPlay'); if (b) b.click(); });
  const clickMs = Date.now() - clickT0;
  await p.waitForTimeout(4000);
  const state = await p.evaluate(() => ({
    ready: window.lpVideo ? lpVideo.readyState : -1,
    t: window.lpVideo ? Math.round(lpVideo.currentTime) : -1,
    dur: window.lpVideo ? Math.round(lpVideo.duration || 0) : -1,
    paused: window.lpVideo ? lpVideo.paused : null,
    lag: (window.__lag9392 || []).slice().sort((a, b) => b - a).slice(0, 5),
    frames: (window.__lag9392 || []).length,
    notes: window.__notes9392 || [],
    ids: document.querySelectorAll('[id]').length
  }));
  console.log('BIG-FILE ' + JSON.stringify({ file: path.basename(A), mb: Math.round(st.size / 1048576), key: key, metaMs: meta, frameMs: frame, clickMs: clickMs, state: state }));
  process.exit(0);
}).catch(e => { console.error(e); process.exitCode = 1; });
