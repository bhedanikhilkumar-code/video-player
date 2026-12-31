/* Round 8111 (w2): two chips save the same cues at the same timing in two formats - the own-subtitle
   row writes .srt, the Subtitle sync row writes .vtt - and nothing on the panel said so, so a person
   choosing between them had to guess or save both. One line under the own row states the fact, and
   only while both chips are there: on a YouTube video the own row has no file of its own, so its chip
   is absent and the sentence would be describing a choice that does not exist.
   Measured on the tree before the fix: with a local file and a .srt loaded, both save chips were
   visible and no element said they write the same thing. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8111.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n');
  const hint = () => p.evaluate(() => {
    const h = document.getElementById('subSaveSame316');
    if (!h) return null;
    return { text: h.textContent.trim(), shown: !h.hidden && !!h.getClientRects().length };
  });

  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8111');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  const before = await hint();
  assert.ok(before, 'the hint exists before any subtitle is loaded');
  assert.equal(before.shown, false, 'and stays out of the way until there is a file: ' + JSON.stringify(before));

  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(1200);
  const after = await hint();
  assert.equal(after.shown, true, 'it appears once both save chips are there: ' + JSON.stringify(after));
  assert.match(after.text, /same cues with the same timing/, 'and says the two chips write the same thing: ' + JSON.stringify(after.text));
  assert.match(after.text, /\.srt/, 'naming this row\'s format: ' + JSON.stringify(after.text));
  assert.match(after.text, /\.vtt/, 'and the sync row\'s: ' + JSON.stringify(after.text));
  const chips = await p.evaluate(() => ['subSaveBtn316', 'lpSubSaveBtn'].map((id) => { const b = document.getElementById(id); return !!b && !b.hidden; }));
  assert.deepEqual(chips, [true, true], 'both chips it talks about are on screen: ' + JSON.stringify(chips));

  await p.evaluate(() => window.__vpSetLangOnce && window.__vpSetLangOnce('hi'));
  // A fixed 800 ms after the switch was the red: the repaint is a relang pass, and the guard read the English line and
  // called it a product defect. It now waits for the hint's own text to change (15 s cap), which is what it asserts.
  await p.waitForFunction((prev) => { const h = document.getElementById('subSaveSame316'); return !!h && (h.textContent || '').trim() !== prev; }, after.text, { timeout: 15000 });
  const hi = await hint();
  assert.notEqual(hi.text, after.text, 'the line follows the language: ' + JSON.stringify(hi.text));
  assert.match(hi.text, /\.srt/, 'and still names both formats in Hindi: ' + JSON.stringify(hi.text));
  assert.match(hi.text, /\.vtt/, 'both of them: ' + JSON.stringify(hi.text));

  console.log('Round 8111 same cues hint: one line says the two save chips write the same cues, in both languages');
});
