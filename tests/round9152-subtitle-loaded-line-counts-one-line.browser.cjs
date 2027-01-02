// Round 9152: a one-line subtitle file loaded as "Subtitles loaded: x.vtt (1 lines)".
//
// Three places wrote that sentence - the row's paint, its own message and the toast - and none of them
// had a singular, so the line was wrong exactly when the file was smallest. One builder now
// (loadedLine9152), so a fourth place asks for the sentence instead of copying it.
//
// The Hindi half switches the language before loading, because the line is written once per file: a
// language switch after the load leaves it in the language it was written in, which is a separate
// question from whether the singular has a translation row at all.
// Mutation check: drop the singular branch from loadedLine9152 and the first assertion reads "(1 lines)".
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  const line = () => p.evaluate(() => (document.getElementById('subMsg314') || {}).textContent || '');

  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(800);
  const one = await line();
  assert.match(one, /\(1 line\)/, 'a one-line file is one line: ' + JSON.stringify(one));
  assert.ok(!/1 lines/.test(one), 'and never "1 lines": ' + JSON.stringify(one));

  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9152-three-lines.vtt'));
  await p.waitForTimeout(800);
  const three = await line();
  assert.match(three, /\(3 lines\)/, 'a three-line file still counts three: ' + JSON.stringify(three));

  // the singular in Hindi, with the language set before the file is loaded
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(700);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(800);
  const hindi = await line();
  assert.match(hindi, /1 \u0932\u093e\u0907\u0928/, 'the singular is translated, not left in English: ' + JSON.stringify(hindi));

  assert.deepEqual(errors, []);
  console.log('PASS the loaded-subtitles line says "(1 line)" for one and "(3 lines)" for three, in both languages');
}).catch((e) => { console.error(e); process.exitCode = 1; });
