// w6: Start circuit did nothing on a device file. Its apply() seeks and plays through the YouTube bridge (send("seekTo"),
// send("playVideo")), and a local file has no bridge - so the card went active and the video never moved, with no line
// saying why. Measured on base: pressing Start circuit with two rows built left the video paused at 0:12 and the status
// empty for 4 seconds.
const assert = require('node:assert/strict');
const path = require('node:path');

const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');

require('./round538-harness.cjs')(async ({ p }) => {
  const seek = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = tt; } }, t);
    await p.waitForFunction((tt) => { const v = document.getElementById('lpVideo'); return v && Math.abs(v.currentTime - tt) < 0.4; }, t, {timeout: 8000}).catch((e) => { throw new Error('round14062-start-circuit-works-on-a-local-file: the file never reached the circuit start position within its timeout - the run this guard measures begins at that second, so a timeout here is the finding, not a slow box: ' + e.message); });
  };
  const setAB = async (a, b) => {
    await seek(a); await p.locator('#lpSetA').click().catch(() => {}); await p.waitForTimeout(180);
    await seek(b); await p.locator('#lpSetB').click().catch(() => {}); await p.waitForTimeout(220);
  };
  const save = async (n) => {
    await p.evaluate((x) => { const el = document.getElementById('practiceName'); if (el) { el.value = x; el.dispatchEvent(new Event('input', {bubbles: true})); } }, n);
    await p.locator('#practiceSave').click().catch(() => {});
    await p.waitForTimeout(550);
  };
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [FILE]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, {timeout: 20000});
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = 0; } });
  await p.waitForTimeout(400);
  await setAB(2, 4); await save('L1');
  await setAB(10, 12); await save('L2');
  await p.evaluate(() => { const s = document.getElementById('circuitPick421'); s.value = s.options[1].value; s.dispatchEvent(new Event('change', {bubbles: true})); document.getElementById('circuitAdd421').click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const s = document.getElementById('circuitPick421'); s.value = s.options[2].value; s.dispatchEvent(new Event('change', {bubbles: true})); document.getElementById('circuitAdd421').click(); });
  await p.waitForTimeout(300);
  const built = await p.evaluate(() => document.querySelectorAll('#circuitRows421 .circuit-name421').length);
  assert.equal(built, 2, 'premise: the circuit does not hold 2 rows (' + built + ')');

  await p.evaluate(() => { const d = document.getElementById('circuit421'); if (d) d.open = true; const b = document.getElementById('circuitGo421'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const samples = [];
  const statuses = [];
  for (let i = 0; i < 12; i++) {
    const s = await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      return {t: Number((v ? v.currentTime : 0).toFixed(2)), paused: v ? v.paused : null, status: (document.getElementById('circuitStatus421') || {}).textContent || ''};
    });
    samples.push(s.t);
    if (s.status) statuses.push(s.status.trim());
    await p.waitForTimeout(350);
  }
  const moved = samples.some((t, i) => i > 0 && Math.abs(t - samples[i - 1]) > 0.05);
  assert.ok(moved, 'Start circuit left the device file frozen at ' + samples[0] + 's: ' + JSON.stringify(samples));
  const inFirst = samples.filter((t) => t >= 1.6 && t <= 4.4).length;
  assert.ok(inFirst >= 2, 'the circuit never played the first row (0:02 - 0:04): ' + JSON.stringify(samples));
  assert.ok(statuses.length > 0, 'the circuit started with no status line naming the loop and pass');
  assert.ok(statuses.some((t) => /1 of 2/i.test(t)), 'no status line named the first loop of two: ' + JSON.stringify(statuses));

  console.log('PROBE PASS Start circuit on a device file: samples ' + JSON.stringify(samples) + ', status ' + JSON.stringify(statuses.slice(0, 2)));
}).catch((e) => { console.error('PROBE FAIL', e && e.message); process.exit(1); });
