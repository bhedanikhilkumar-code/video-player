// Round 9393: the same readings on a throttled CPU, because most people using this are on mid-range Android phones.
// CDP's own CPU emulation at 4x and then 6x: boot to usable, metadata, first decodable frame, a click round-trip, the
// worst main-thread stall, and whether the resume note still arrives before a person would have started watching.
const fs = require('node:fs');
const path = require('node:path');
const A = process.env.VP_FILE || require('./soak-fixture.cjs')();
const RATE = Number(process.env.VP_RATE || 4);
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const st = fs.statSync(A);
  const key = path.basename(A) + '|' + st.size + '|' + Math.floor(st.mtimeMs);
  const client = await p.context().newCDPSession(p);
  await client.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await boot();
  await p.evaluate(([k]) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ [k]: { t: 120, a: Date.now() } }));
  }, [key]);
  // boot to usable is measured from the navigation alone, with the seed already in place
  const boot0 = Date.now();
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 180000 });
  const bootMs = Date.now() - boot0;
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__lag9393 = []; let last = performance.now();
    const tick = () => { const n = performance.now(); window.__lag9393.push(Math.round(n - last)); last = n; if (window.__lag9393.length < 4000) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    window.__notes9393 = [];
    setInterval(() => { const el = document.getElementById('vpToast'); const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : ''; if (t && window.__notes9393[window.__notes9393.length - 1] !== t) window.__notes9393.push(t); }, 100);
  });
  const t0 = Date.now();
  await p.locator('#lpFile').setInputFiles(A);
  const meta = await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 1 && isFinite(lpVideo.duration), null, { timeout: 90000 }).then(() => Date.now() - t0).catch(() => null);
  const frame = await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 90000 }).then(() => Date.now() - t0).catch(() => null);
  const noteAt = await p.evaluate(() => (window.__notes9393 || []).findIndex(t => /Back at/.test(t)));
  const clickT0 = Date.now();
  await p.evaluate(() => { const b = document.querySelector('#lpPlay'); if (b) b.click(); });
  const clickMs = Date.now() - clickT0;
  await p.waitForTimeout(4000);
  const s = await p.evaluate(() => ({
    t: window.lpVideo ? Math.round(lpVideo.currentTime) : -1,
    lag: (window.__lag9393 || []).slice().sort((a, b) => b - a).slice(0, 3),
    notes: window.__notes9393 || [],
    ids: document.querySelectorAll('[id]').length
  }));
  console.log('LOW-END ' + JSON.stringify({ rate: RATE, file: path.basename(A), mb: Math.round(st.size / 1048576), bootMs: bootMs, metaMs: meta, frameMs: frame, clickMs: clickMs, noteSeen: noteAt >= 0, resumedAt: s.t, lag: s.lag, ids: s.ids }));
  await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  process.exit(0);
}).catch(e => { console.error(e); process.exitCode = 1; });
