// GUARD-BUDGET: 150 s - one boot, a 30 s device file, two saved loops and a two-row circuit driven to its end; measured
// on a quiet box at 34 s on 2027-01-02, so the declaration is about four times the reading.
// Round 17682 (w12): the practice circuit owns the A-B boundary while it is running.
//
// abLoopBack() asks __vpCircuitBoundary421 first and returns early when the circuit takes the boundary. Without that, the
// plain loop wins: the file wraps back to the same row's A for ever, the routine never advances to its next row and never
// says it is done. Measured 2027-01-02 on tip a146ca09 with the hook deleted from the bundle: round15127 (practice ends
// with its own sentence) stays GREEN, so nothing in the suite held this rule.
//
// This guard claims ONE thing: the circuit ends the way it says - after the last row the player is paused and the card
// reads "Circuit complete. Playback paused." (stop(..., true) is the only thing that writes that line and pauses).
//
// It does NOT claim the boundary rule. Measured 2027-01-02 on tip ffd0ecc6: with the hook deleted from abLoopBack the
// circuit still advanced (status "Circuit loop 1 of 2, pass 1 of 1" -> "Circuit loop 2 of 2, pass 1 of 1" at 0:10, then
// "Circuit complete. Playback paused."), so the advance is driven by something other than that call and no assertion
// here can name the hook. The register records the advance as unguarded rather than guessed at.
// The answer is read from the card's own status box, polled, never from a document-wide scan.
const assert = require('node:assert/strict');
const path = require('node:path');

const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');

require('./round538-harness.cjs')(async ({ p }) => {
  const seek = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = tt; } }, t);
    await p.waitForFunction((tt) => { const v = document.getElementById('lpVideo'); return v && Math.abs(v.currentTime - tt) < 0.4; }, t, { timeout: 8000 })
      .catch((e) => { throw new Error('the file never reached the loop position within its timeout - the run this guard measures begins at that second: ' + e.message); });
  };
  const setAB = async (a, b) => {
    await seek(a); await p.locator('#lpSetA').click().catch(() => {}); await p.waitForTimeout(180);
    await seek(b); await p.locator('#lpSetB').click().catch(() => {}); await p.waitForTimeout(220);
  };
  const save = async (n) => {
    await p.evaluate((x) => { const el = document.getElementById('practiceName'); if (el) { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); } }, n);
    await p.locator('#practiceSave').click().catch(() => {});
    await p.waitForTimeout(550);
  };

  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [FILE]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = 0; } });
  await p.waitForTimeout(400);

  await setAB(2, 4); await save('L1');
  await setAB(10, 12); await save('L2');

  await p.evaluate(() => { const s = document.getElementById('circuitPick421'); s.value = s.options[1].value; s.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('circuitAdd421').click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const s = document.getElementById('circuitPick421'); s.value = s.options[2].value; s.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('circuitAdd421').click(); });
  await p.waitForTimeout(300);
  const built = await p.evaluate(() => document.querySelectorAll('#circuitRows421 .circuit-name421').length);
  assert.equal(built, 2, 'premise: the circuit does not hold the two saved loops (' + built + ')');

  await p.evaluate(() => { const d = document.getElementById('circuit421'); if (d) d.open = true; const b = document.getElementById('circuitGo421'); if (b) b.click(); });
  await p.waitForTimeout(400);

  const read = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const st = document.getElementById('circuitStatus421');
    return { t: Number((v ? v.currentTime : 0).toFixed(2)), paused: v ? v.paused : null, status: st ? (st.textContent || '').trim() : '' };
  });

  const samples = [];
  let firstRow = false, secondRow = false, completed = null;
  for (let i = 0; i < 100; i++) {
    const s = await read();
    samples.push(s);
    if (s.t >= 1.6 && s.t <= 4.4) firstRow = true;
    if (s.t >= 9.6 && s.t <= 12.6) secondRow = true;
    if (s.paused === true && /Circuit complete/i.test(s.status)) { completed = s; break; }
    await p.waitForTimeout(200);
  }
  const tail = JSON.stringify(samples.slice(-6).map((s) => [s.t, s.paused, s.status]));

  assert.ok(firstRow, 'premise: the circuit never played the first loop (0:02 - 0:04) (' + tail + ')');
  assert.ok(secondRow, 'premise: the circuit never reached its second loop (0:10 - 0:12) (' + tail + ')');
  assert.ok(completed, 'the circuit ends the way it says: paused with "Circuit complete. Playback paused." (last samples ' + tail + ')');

  console.log('PASS the circuit ends the way it says: after the two loops the file is paused and the card reads "'
    + completed.status + '"');
});
