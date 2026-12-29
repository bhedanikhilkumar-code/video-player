// Round 9764 (w2): batch one of the toast sweep. Two cards owned a status line and answered somewhere else:
//   - parallel262 refused an offset outside -600..600 in a toast, while its own line kept describing the pairing;
//   - handout263 sent all three answers to Save/Copy to toasts, and its own line preferred the standing "ready" sentence
//     even when a message had been set - so a save message could never appear at all.
// Both answer in the card now. The tests read the card's line, and each card is measured in both directions: the refusal
// and the good value for parallel, the standing line and the action's answer for the handout.
const assert = require('node:assert/strict');
const path = require('node:path');

const primary = path.join(__dirname, 'round9748-past-the-end.srt');
const second = path.join(__dirname, 'round9748-broken-shapes.srt');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.locator('#trFile261').setInputFiles(primary);
  await p.waitForTimeout(1200);

  // --- parallel262: the offset refusal, and the line coming back after a good value
  await p.locator('#paFile262').setInputFiles(second);
  await p.waitForTimeout(1200);
  const pairLine = () => p.evaluate(() => (document.getElementById('paMsg262') || {}).textContent.replace(/\s+/g, ' ').trim());
  const applyOffset = async (v) => {
    await p.evaluate((val) => {
      const o = document.getElementById('paOffset262');
      o.value = String(val);
      o.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('paApply262').click();
    }, v);
    await p.waitForTimeout(700);
    return pairLine();
  };
  const before = await pairLine();
  assert.match(before, /lines/, 'the card describes the pairing before any offset: ' + before);
  assert.equal(await applyOffset(900), 'Use an offset from -600 to 600 seconds.', 'an offset out of range is named in the card');
  const after = await applyOffset(5);
  assert.match(after, /lines/, 'a good offset brings the pairing line back: ' + after);
  assert.doesNotMatch(after, /-600 to 600/, 'and the refusal is gone: ' + after);

  // --- handout263: the standing line, then each action's answer in the same place
  const hoLine = () => p.evaluate(() => (document.getElementById('hoMsg263') || {}).textContent.replace(/\s+/g, ' ').trim());
  await p.evaluate(() => {
    document.getElementById('hoFirst263').value = '1';
    document.getElementById('hoLast263').value = '2';
    document.getElementById('hoPreview263').click();
  });
  await p.waitForTimeout(700);
  assert.match(await hoLine(), /Handout ready: 2 lines/, 'the preview says the handout is ready: ' + await hoLine());

  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 8000 }),
    p.evaluate(() => document.getElementById('hoSave263').click())
  ]);
  assert.ok(download, 'the save produced a file');
  await p.waitForTimeout(700);
  assert.equal(await hoLine(), 'Handout text saved.', 'saving answers in the card, over the standing line');

  await p.evaluate(() => document.getElementById('hoCopy263').click());
  await p.waitForTimeout(900);
  const copied = await hoLine();
  assert.match(copied, /^(Handout copied\.|Clipboard unavailable\. Save the text file instead\.)$/,
    'copying answers in the card, whichever way it went: ' + copied);

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
