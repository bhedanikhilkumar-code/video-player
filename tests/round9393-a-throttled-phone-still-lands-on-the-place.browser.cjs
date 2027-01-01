// Round 9393: the correctness half of the low-end reading. Under CDP CPU throttling the timings move a lot (see the
// lane note: boot to usable 3,355 ms at 1x, 18,011 ms at 4x, 29,715 ms at 6x), but what must not move is the outcome:
// the page comes up built, the file opens at the seeded place, and the person is told where they landed.
// The timings themselves are measured by round9393-a-low-end-phone.measure.browser.cjs and recorded in the note; this
// keeps the outcome from regressing while the boot cost is worked on.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// Round 11274 (worker 19): the fixture is built when the box does not have it. Before this, a box whose /tmp had been
// reset failed here with a TimeoutError on readyState - which read as the store never recovering, the opposite of what
// this guard proves. tests/soak-fixture.cjs says why it exists.
const A = require('./soak-fixture.cjs')();
const RATE = 4;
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
  const boot0 = Date.now();
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 180000 });
  const bootMs = Date.now() - boot0;
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__notes9393 = [];
    setInterval(() => { const el = document.getElementById('vpToast'); const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : ''; if (t && window.__notes9393[window.__notes9393.length - 1] !== t) window.__notes9393.push(t); }, 100);
  });
  const t0 = Date.now();
  await p.locator('#lpFile').setInputFiles(A);
  const frame = await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 90000 }).then(() => Date.now() - t0).catch(() => null);
  assert.ok(frame !== null, 'a decodable frame arrives at ' + RATE + 'x (' + frame + ' ms)');
  await p.waitForTimeout(2500);
  const s = await p.evaluate(() => ({
    t: window.lpVideo ? Math.round(lpVideo.currentTime) : -1,
    notes: window.__notes9393 || [],
    ids: document.querySelectorAll('[id]').length,
    oneNote: document.querySelectorAll('#vpToast').length
  }));
  assert.ok(s.ids > 4000, 'the page is fully built at ' + RATE + 'x (' + s.ids + ' ids)');
  assert.ok(s.t >= 118 && s.t <= 126, 'the seeded place is where the file opens at ' + RATE + 'x (' + s.t + ')');
  assert.ok(s.notes.some(t => /Back at/.test(t)), 'and the person is told at ' + RATE + 'x (' + JSON.stringify(s.notes) + ')');
  assert.equal(s.oneNote, 1, 'one note element at ' + RATE + 'x (' + s.oneNote + ')');
  await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log('PASS at ' + RATE + 'x throttle the page builds (' + s.ids + ' ids), the file opens at ' + s.t + ' with its note; boot to usable ' + bootMs + ' ms, frame ' + frame + ' ms');
}).catch(e => { console.error(e); process.exitCode = 1; });
