// Round 17220 (w3-storage): two tabs on the same file - a chapter added in one shows up in the other.
// Measured on the tip and it is right today (tab B drew "0:00 · Chapter 1" within a second), but nothing held it: the
// chapter store has no storage listener of its own in the bundle, so the repaint comes from somewhere else and a
// refactor could drop it without a guard noticing.
const assert = require('node:assert/strict');
const path = require('node:path');
const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const open = async (pg, tag) => {
    await pg.goto(new URL(p.url()).origin + '/?t=' + tag, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await pg.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await pg.waitForTimeout(600);
    await pg.setInputFiles('#lpFile', [FILE]);
    await pg.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, { timeout: 20000 });
    await pg.waitForTimeout(500);
  };
  const list = (pg) => pg.evaluate(() => (document.getElementById('lpChList') || {}).textContent ? (document.getElementById('lpChList').textContent || '').replace(/\s+/g, ' ').trim() : '');
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await open(p, 'a');
  const B = await p.context().newPage();
  B.setDefaultTimeout(30000);
  await open(B, 'b');
  assert.equal((await list(p)).trim(), '', 'premise: neither tab holds a chapter yet - ' + JSON.stringify(await list(p)));
  await p.bringToFront();
  const pressed = await p.evaluate(() => { const b = document.getElementById('lpChAdd'); if (!b) return false; b.click(); return true; });
  assert.ok(pressed, 'the add-a-chapter control was on screen to press');
  let mine = '';
  for (let i = 0; i < 20; i++) { mine = await list(p); if (/Chapter 1/.test(mine)) break; await p.waitForTimeout(150); }
  assert.match(mine, /Chapter 1/, 'the tab that added the chapter draws it: ' + JSON.stringify(mine));
  await B.bringToFront();
  let theirs = '';
  for (let i = 0; i < 20; i++) { theirs = await list(B); if (/Chapter 1/.test(theirs)) break; await B.waitForTimeout(150); }
  assert.match(theirs, /Chapter 1/, 'the other tab on the same file draws the chapter too: ' + JSON.stringify(theirs));
  assert.deepEqual(errors, []);
  console.log('PASS a chapter added in one tab shows up in the other');
}).catch((e) => { console.error(e); process.exitCode = 1; });
