// w6: the Practice circuit card kept the rows of the file that built it. Opening another file repaints the saved-loops
// card but not the circuit card, so a circuit built on file A stayed on screen under file B - its rows still named A's
// ranges, and Start circuit would apply them to a different video. Measured on base: 2 rows still on the card after a
// second file opened, status unchanged.
const assert = require('node:assert/strict');
const path = require('node:path');

const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
const FILE2 = path.resolve(__dirname, 'round9248-black-thirty-seconds.mp4');

require('./round538-harness.cjs')(async ({ p }) => {
  const openFile = async (f) => {
    await p.setInputFiles('#lpFile', [f]);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, {timeout: 20000});
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = 0; } });
    await p.waitForTimeout(450);
  };
  const seek = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = tt; } }, t);
    await p.waitForFunction((tt) => { const v = document.getElementById('lpVideo'); return v && Math.abs(v.currentTime - tt) < 0.4; }, t, {timeout: 8000}).catch((e) => { throw new Error('round14029-the-circuit-card-follows-the-open-file: the file never reached the saved loop position within its timeout - the card this guard reads next follows the file at that second, so a timeout here is the finding, not a slow box: ' + e.message); });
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
    rows: document.querySelectorAll('#circuitRows421 .circuit-name421').length,
    names: Array.from(document.querySelectorAll('#circuitRows421 .circuit-name421')).map((e) => e.textContent),
    status: (document.getElementById('circuitStatus421') || {}).textContent || '',
    options: document.querySelectorAll('#circuitPick421 option').length,
  }));

  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await openFile(FILE);

  await setAB(2, 5); await save('First');
  await setAB(6, 9); await save('Second');
  const saved = await card();
  assert.equal(saved.rows, 0, 'premise: the circuit starts with rows already on it');
  await p.evaluate(() => { const s = document.getElementById('circuitPick421'); s.value = s.options[1].value; s.dispatchEvent(new Event('change', {bubbles: true})); document.getElementById('circuitAdd421').click(); });
  await p.waitForTimeout(350);
  await p.evaluate(() => { const s = document.getElementById('circuitPick421'); s.value = s.options[2].value; s.dispatchEvent(new Event('change', {bubbles: true})); document.getElementById('circuitAdd421').click(); });
  await p.waitForTimeout(350);
  const built = await card();
  assert.equal(built.rows, 2, 'premise: the circuit holds ' + built.rows + ' row(s) after adding two loops');

  // 1. the same file repainted keeps the circuit exactly as it was
  await p.evaluate(() => { if (typeof window.__vpRenderPractice8857 === 'function') window.__vpRenderPractice8857(); });
  await p.waitForTimeout(400);
  const same = await card();
  assert.equal(same.rows, 2, 'a repaint on the same file dropped the circuit rows (' + same.rows + ')');
  assert.deepEqual(same.names, built.names, 'a repaint on the same file changed the circuit rows');

  // 2. another file opened: the card must not keep the old file's rows
  await openFile(FILE2);
  await p.waitForTimeout(600);
  const moved = await card();
  assert.equal(moved.rows, 0, 'the circuit kept ' + moved.rows + ' row(s) of the previous file: ' + JSON.stringify(moved.names));
  assert.match(moved.status, /Circuit stopped/i, 'opening another file left the circuit status at ' + JSON.stringify(moved.status));
  assert.equal(moved.options, 1, 'the picker still offers ' + moved.options + ' option(s) after the file changed');

  console.log('PROBE PASS circuit follows the open file: 2 rows kept on the same file, rows 0 with "Circuit stopped." and an empty picker after another file opened');
}).catch((e) => { console.error('PROBE FAIL', e && e.message); process.exit(1); });
