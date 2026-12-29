// Round 8803: two surfaces called "left" answer two different questions, and neither said which one it meant.
//
// With the file at 2x, E says "Left: 0:15" - how much of your evening is left - while the copy chip hands over
// 0:30, how much of the file is left. Both numbers are right and both stay; the words were the defect, because a
// person reading two different numbers under one word cannot tell they are two questions. The chips now name the
// file, and E keeps its own word.
const assert = require('node:assert/strict');

const secs = (text) => {
  const m = String(text || '').match(/(\d+):(\d\d)$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForTimeout(300);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('lpSpeed2Btn').click());
  await p.waitForTimeout(300);
  const rate = await p.evaluate(() => document.querySelector('#lpVideo').playbackRate);
  assert.equal(rate, 2, 'the file is at 2x, where the two answers differ');

  await p.keyboard.press('e');
  await p.waitForTimeout(250);
  const leftLine = await p.evaluate(() => { const t = document.querySelector('#vpToast'); return t ? (t.textContent || '').trim() : ''; });

  const label = await p.evaluate(() => (document.getElementById('lpCopyLeftBtn').textContent || '').trim());
  const labelSec = await p.evaluate(() => (document.getElementById('lpCopyLeftSecBtn').textContent || '').trim());
  await p.evaluate(() => document.getElementById('lpCopyLeftBtn').click());
  await p.waitForTimeout(250);
  const copied = await p.evaluate(() => { const t = document.querySelector('#vpToast'); return t ? (t.textContent || '').trim() : ''; });

  const raw = await p.evaluate(() => Math.round(document.querySelector('#lpVideo').duration - document.querySelector('#lpVideo').currentTime));

  assert.match(leftLine, /^Left: /, `E still says its own word: "${leftLine}"`);
  assert.match(label, /video/i, `the chip names the file, so the two are not one word: "${label}"`);
  assert.match(labelSec, /video/i, `and so does the seconds chip: "${labelSec}"`);

  const evening = secs(leftLine.replace('Left: ', ''));
  const fileLeft = secs(copied.replace('Copied: ', ''));
  assert.ok(Math.abs(evening - raw / 2) <= 2, `E is still the evening, adjusted for 2x: ${evening}s of ${raw}s left`);
  assert.ok(Math.abs(fileLeft - raw) <= 2, `the chip is still the file, unadjusted: ${fileLeft}s of ${raw}s left`);
  assert.notEqual(evening, fileLeft, 'the two numbers differ at 2x, which is why the words had to');

  assert.deepEqual(errors, []);
  console.log('PASS round 8803: the two "left" surfaces name different things - E the evening, the chip the file');
});
