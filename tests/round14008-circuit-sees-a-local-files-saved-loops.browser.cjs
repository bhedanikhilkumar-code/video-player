// w6: the Practice circuit card could not see a local file's saved loops. Its picker, its Add button and its "no circuit
// yet" line all read practiceLoops[curId], and curId is null for a local file, so the card said "Save a practice loop,
// choose it above and add it" under a card that was showing two saved loops. The same null made its "changing video or
// A-B stops the circuit" guard compare null with null, so a circuit started on one file outlived opening another.
const assert = require('node:assert/strict');
const path = require('node:path');

const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');

require('./round538-harness.cjs')(async ({ p }) => {
  const openFile = async (f) => {
    await p.setInputFiles('#lpFile', [f]);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, {timeout: 20000});
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = 0; } });
    await p.waitForTimeout(400);
  };
  const seek = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = tt; } }, t);
    await p.waitForFunction((tt) => { const v = document.getElementById('lpVideo'); return v && Math.abs(v.currentTime - tt) < 0.4; }, t, {timeout: 8000}).catch((e) => { throw new Error('round14008-circuit-sees-a-local-files-saved-loops: the file never reached the saved loop position within its timeout - the loops this guard reads next are counted from that second, so a timeout here is the finding, not a slow box: ' + e.message); });
  };
  const setAB = async (a, b) => {
    await seek(a); await p.locator('#lpSetA').click().catch(() => {}); await p.waitForTimeout(180);
    await seek(b); await p.locator('#lpSetB').click().catch(() => {}); await p.waitForTimeout(220);
  };
  const save = async (n) => {
    await p.evaluate((x) => { const el = document.getElementById('practiceName'); if (el) { el.value = x; el.dispatchEvent(new Event('input', {bubbles: true})); } }, n);
    await p.locator('#practiceSave').click().catch(() => {});
    await p.waitForTimeout(600);
  };
  const card = () => p.evaluate(() => ({
    options: Array.from(document.querySelectorAll('#circuitPick421 option')).map((o) => o.textContent),
    addDisabled: !!document.getElementById('circuitAdd421').disabled,
    rows: document.querySelectorAll('#circuitRows421 li').length,
    status: (document.getElementById('circuitStatus421') || {}).textContent || '',
    savedRows: document.querySelectorAll('#practiceList .row').length,
  }));

  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await openFile(FILE);

  // premise: two loops are saved and visible on the practice card above the circuit
  await setAB(2, 5); await save('First');
  await setAB(6, 9); await save('Second');
  const saved = await card();
  assert.equal(saved.savedRows, 2, 'premise: the practice card does not show 2 saved loops (rows ' + saved.savedRows + ')');

  // 1. the circuit's picker lists the loops the card above saved, and Add is offered
  assert.equal(saved.options.length, 3, 'the circuit picker offers ' + saved.options.length + ' option(s) over 2 saved loops: ' + JSON.stringify(saved.options));
  assert.ok(saved.options.some((t) => /First/.test(t)), 'the circuit picker does not name the first saved loop: ' + JSON.stringify(saved.options));
  assert.equal(saved.addDisabled, false, 'the circuit Add button is disabled while 2 loops are saved');

  // 2. adding both loops builds a two-loop circuit
  await p.evaluate(() => { const s = document.getElementById('circuitPick421'); s.value = s.options[1].value; s.dispatchEvent(new Event('change', {bubbles: true})); document.getElementById('circuitAdd421').click(); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const s = document.getElementById('circuitPick421'); s.value = s.options[2].value; s.dispatchEvent(new Event('change', {bubbles: true})); document.getElementById('circuitAdd421').click(); });
  await p.waitForTimeout(400);
  const built = await card();
  assert.equal(built.rows, 2, 'the circuit holds ' + built.rows + ' row(s) after adding two loops: ' + JSON.stringify(built.status));

  // Not asserted here: opening another file does not repaint the circuit card at all (measured: 2 rows still on the
  // card, status unchanged), so a stop-on-file-change check cannot be red for the right reason yet. Reported as a
  // separate finding; the fix keys the circuit's own source to the file, so the first repaint after a change stops it.
  console.log('PROBE PASS circuit on a local file: picker=' + saved.options.length + ' options over 2 saved loops, add enabled, ' + built.rows + ' rows built');
}).catch((e) => { console.error('PROBE FAIL', e && e.message); process.exit(1); });
