// Round 11760 (w2): the transcript card can say two things about subtitle lines it did not keep - that it stopped at the
// 2000-line cap, and that a line's timing or text could not be used. Those two sentences were written as an either/or,
// so a file that was both long and slightly broken reported only the cap and the broken line vanished without a word.
// This test builds such a file: 2500 numbered cues, two of them with the end time before the start.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const stamp = (sec) => String(Math.floor(sec / 3600)).padStart(2, '0') + ':' + String(Math.floor((sec % 3600) / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0') + ',000';
const build = (cues, brokenAt) => {
  const blocks = ['WEBVTT', ''];
  for (let i = 0; i < cues; i += 1) {
    const start = i * 2;
    if (brokenAt.includes(i)) { blocks.push(String(i + 1), stamp(start + 1) + ' --> ' + stamp(start), 'Broken line ' + (i + 1), ''); continue; }
    blocks.push(String(i + 1), stamp(start) + ' --> ' + stamp(start + 1), 'Line number ' + (i + 1), '');
  }
  return blocks.join('\n');
};
const long = path.join(os.tmpdir(), 'round11760-long-2500.vtt');
fs.writeFileSync(long, build(2500, [4, 899]));
const short = path.join(os.tmpdir(), 'round11760-short-1900.vtt');
fs.writeFileSync(short, build(1900, [4, 899]));

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const notice = () => p.evaluate(() => (document.getElementById('trNotice261') || {}).textContent || '');
  const load = async (file) => { await p.locator('#trFile261').setInputFiles(file); await p.waitForTimeout(900); };

  await load(long);
  const both = await notice();
  assert.match(both, /Only the first 2000 subtitle lines were loaded\./, 'the cap is still named: ' + both);
  assert.match(both, /Skipped 2 subtitle lines whose timing or text could not be used\./, 'the two unusable lines are named too: ' + both);

  await load(short);
  const only = await notice();
  assert.match(only, /Skipped 2 subtitle lines whose timing or text could not be used\./, 'under the cap the skipped line is named: ' + only);
  assert.doesNotMatch(only, /Only the first 2000/, 'no cap sentence for a file under the cap: ' + only);

  await load(long);
  assert.match(await notice(), /Skipped 2 subtitle lines/, 'loading the long file again says both things again');
});
