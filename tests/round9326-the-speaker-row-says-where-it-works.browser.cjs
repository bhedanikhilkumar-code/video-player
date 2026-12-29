// Round 9326: the speaker row of the shortcut sheet says it only works where the browser offers a speaker chooser.
//
// The sheet's cast row already reads "(where available)", but the row beside it - "@ with a file open: choose the
// speaker" - said it plainly. The speaker button is only shown when AudioContext.setSinkId exists (round 276), so on
// a browser without it the button stays hidden and @ does nothing at all: the sheet named a key that was silent, with
// no hint why. A qualifier is the fix here, the same one the cast row carries.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  // A browser without the API the button needs.
  await p.addInitScript(() => {
    try { delete AudioContext.prototype.setSinkId; } catch (e) { AudioContext.prototype.setSinkId = undefined; }
  });
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9326-'));
  const A = path.join(dir, 'a.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.waitForTimeout(400);

  const facts = await p.evaluate(() => ({
    hasSink: typeof AudioContext.prototype.setSinkId,
    buttonHidden: document.getElementById('lpSinkBtn').hidden,
    row: document.getElementById('sc34').textContent.replace(/\s+/g, ' ').trim(),
  }));
  assert.equal(facts.hasSink, 'undefined', 'this run is a browser without AudioContext.setSinkId');
  assert.equal(facts.buttonHidden, true, 'so the speaker button has nothing to press and stays hidden');

  // Press the key the row names and prove it is silent.
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.keyboard.press('Shift+Digit2');
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => ({
    active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : 'none',
    note: (() => { const t = document.getElementById('vpToast'); return t && !t.hidden ? t.textContent.trim() : ''; })(),
  }));
  assert.equal(after.active, 'BODY', '@ moved nothing (' + after.active + ')');
  assert.equal(after.note, '', '@ said nothing (' + after.note + ')');

  // So the row has to say so, the way the cast row does.
  assert.match(facts.row, /@/, 'the row still names the key: ' + facts.row);
  assert.match(facts.row, /speaker/i, 'the row still names the speaker: ' + facts.row);
  assert.match(facts.row, /where available/i, 'the row says it only works where the browser offers it: ' + facts.row);

  console.log('Round 9326: the speaker row carries its qualifier - "' + facts.row + '" - and @ is silent without the API, as the row now says');
  process.exit(0);
});
