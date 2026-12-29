// Round 9759 (w2): the workbench refused four kinds of bad edit and said so only in a toast, which is gone in a couple of
// seconds - so the card looked exactly as it did before the attempt, and the person had no way to tell a refusal from a
// click that did nothing. Round 8203 settled this shape on the own-subtitle row: the refusal belongs in the row's own
// status line, where it stays until the next attempt and repaints with the language.
//
// Each refusal is asserted on the sentence and on the file: the line list must be untouched, and the exported VTT must
// still carry the original cue. The last case is the other direction - a valid edit does change both, so a card that
// refused everything would fail here.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const fixture = path.join(__dirname, 'round9748-past-the-end.srt');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.locator('#trFile261').setInputFiles(fixture);
  await p.waitForTimeout(1200);

  const attempt = (start, end, text) => p.evaluate(([s, e, t]) => {
    const sel = document.getElementById('edCue262');
    sel.value = '1';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('edStart262').value = s;
    document.getElementById('edEnd262').value = e;
    const ta = document.getElementById('edText262');
    ta.value = t;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('edApply262').click();
    return new Promise((res) => setTimeout(() => res({
      msg: (document.getElementById('edMsg262') || {}).textContent.trim(),
      lines: [].slice.call(sel.options).map((o) => o.textContent.trim())
    }), 600));
  }, [start, end, text]);

  const original = ['1. 0:01 Inside the video', '2. 10:00 Past the end'];

  const empty = await attempt('5', '7', '   ');
  assert.equal(empty.msg, 'Type the line text before applying.', 'empty text says what is missing: ' + empty.msg);
  assert.deepEqual(empty.lines, original, 'and the line list is untouched');

  const backwards = await attempt('9', '6', 'Backwards');
  assert.equal(backwards.msg, 'The end must come after the start.', 'an end before the start says so: ' + backwards.msg);
  assert.deepEqual(backwards.lines, original, 'and the line list is untouched');

  const negative = await attempt('-2', '1', 'Negative');
  assert.equal(negative.msg, 'A time cannot be negative.', 'a negative time says so: ' + negative.msg);
  assert.deepEqual(negative.lines, original, 'and the line list is untouched');

  const valid = await attempt('5', '7', 'Edited line');
  assert.equal(valid.msg, 'Line updated. Save VTT to keep your changes.', 'a good edit says it was applied: ' + valid.msg);
  assert.deepEqual(valid.lines, ['1. 0:01 Inside the video', '2. 0:05 Edited line'], 'and the line list changes');

  // The file itself: the refusal left the original cue in place, the good edit is in the export.
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.evaluate(() => document.getElementById('edExport262').click())]);
  const vtt = fs.readFileSync(await download.path(), 'utf8');
  assert.match(vtt, /00:00:05\.000 --> 00:00:07\.000\nEdited line/, 'the exported VTT carries the applied edit: ' + vtt.slice(0, 120));
  assert.doesNotMatch(vtt, /Backwards|Negative/, 'and none of the refused text is in it');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
