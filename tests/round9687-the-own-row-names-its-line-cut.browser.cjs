// Round 9687 (w2): the own-subtitle row keeps the first 6000 cues of a file and used to drop the rest in silence. A
// subtitle file of 6500 lines loaded there read "Subtitles loaded: long.srt (6000 lines)" - 500 lines gone and nothing
// said - while the transcript reader, given the same file, said "Only the first 2000 subtitle lines were loaded."
// Two surfaces describing one file, and only one of them mentioned what it had thrown away.
//
// The file is generated here rather than kept in the repository: the point is its length, and a 500 KB fixture of
// identical cues would be noise in every checkout. It is written the way a long lecture or audiobook transcript comes:
// one cue every two seconds, numbered, with a one-line caption.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CUES = 6500;
const stamp = (sec) => String(Math.floor(sec / 3600)).padStart(2, '0') + ':' + String(Math.floor((sec % 3600) / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0') + ',000';
const blocks = [];
for (let i = 0; i < CUES; i++) blocks.push((i + 1) + '\n' + stamp(i * 2) + ' --> ' + stamp(i * 2 + 1) + '\nLine number ' + (i + 1));
const longFile = path.join(os.tmpdir(), 'round9687-long-' + CUES + '.srt');
fs.writeFileSync(longFile, blocks.join('\r\n') + '\r\n');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });

  // The reader already names its cut; that is the sentence the own row now answers to.
  await p.locator('#trFile261').setInputFiles(longFile);
  await p.waitForTimeout(2500);
  const reader = await p.evaluate(() => ((document.getElementById('trNotice261') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  assert.match(reader, /Only the first 2000 subtitle lines were loaded\./, 'the reader names its 2000-line cut (' + reader + ')');

  await p.locator('#subFile314').setInputFiles(longFile);
  await p.waitForTimeout(2500);
  const own = await p.evaluate(() => ((document.getElementById('subMsg314') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  assert.match(own, /\(6000 lines\)/, 'the own row loads its 6000 cues (' + own + ')');
  assert.match(own, /Only the first 6000 subtitle lines were loaded\./, 'and says it kept only the first 6000 of the ' + CUES + ' lines (' + own + ')');
  // The cut comes before the shape counts, so the line reads as an explanation of the number above it.
  assert.ok(own.indexOf('Only the first 6000') < own.indexOf('start after the video ends'), 'the cut is named before the counts that follow from it (' + own + ')');

  // A file under the cap says nothing about a cut: the sentence is not a permanent fixture of the row.
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9671-realistic.srt'));
  await p.waitForTimeout(1200);
  const small = await p.evaluate(() => ((document.getElementById('subMsg314') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  assert.ok(!/Only the first/.test(small), 'a short file does not claim a cut (' + small + ')');

  fs.unlinkSync(longFile);
  assert.deepEqual(errors, []);
  console.log('PASS the own-subtitle row says when it kept only the first 6000 lines of a longer file');
}).catch((e) => { console.error(e); process.exitCode = 1; });
