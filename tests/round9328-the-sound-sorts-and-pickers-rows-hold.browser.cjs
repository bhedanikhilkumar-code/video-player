// Round 9328: the rest of the open-file rows of the shortcut sheet - the sound switches, the three sorts, the saved
// list and the subtitle picker.
//
//   sc32 "; / ' / ! / # with a file open: skip silence, loudness match, music visualizer, copy the file list"
//   sc33 "V / W / Y with a file open: mono sound, night sound, subtitles on / off"   (Y is round 9325's; V and W here)
//   sc36 "% / ^ / & with files picked: sort by name, size, date"
//   sc37 "$ with files picked: save the file list as a text file"
//   sc41 "| with a file open: load a subtitle .srt / .vtt / .ass / .ssa / .lrc file"
//
// Each switch is read from its own chip's aria-pressed, the sorts from the order the queue actually shows, the saved
// list from the download the browser starts, and the picker from the file chooser it opens.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9328-'));
  const src = path.join(__dirname, 'round9218-thirty-seconds.mp4');
  const bytes = fs.readFileSync(src);
  // Three names whose A-to-Z order, size order and date order all differ.
  const zulu = path.join(dir, 'zulu.mp4');
  const alpha = path.join(dir, 'alpha.mp4');
  const mike = path.join(dir, 'mike.mp4');
  fs.writeFileSync(zulu, bytes);
  fs.writeFileSync(alpha, Buffer.concat([bytes, Buffer.alloc(20000)]));
  fs.writeFileSync(mike, Buffer.concat([bytes, Buffer.alloc(60000)]));
  fs.utimesSync(zulu, new Date('2021-06-01'), new Date('2021-06-01'));
  fs.utimesSync(alpha, new Date('2023-06-01'), new Date('2023-06-01'));
  fs.utimesSync(mike, new Date('2022-06-01'), new Date('2022-06-01'));
  await p.setInputFiles('#lpFile', [zulu, alpha, mike]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.waitForTimeout(500);

  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(500);
  };
  const pressed = (id) => p.evaluate((id) => {
    const b = document.getElementById(id);
    return b ? b.getAttribute('aria-pressed') : null;
  }, id);
  const names = () => p.evaluate(() => [...document.querySelectorAll('#lpQueue > li, #lpQueue > *')]
    .map((e) => (e.textContent.match(/[a-z]+\.mp4/i) || [''])[0]).filter(Boolean));
  const sizes = { 'zulu.mp4': bytes.length, 'alpha.mp4': bytes.length + 20000, 'mike.mp4': bytes.length + 60000 };
  const dates = { 'zulu.mp4': '2021', 'alpha.mp4': '2023', 'mike.mp4': '2022' };
  const monotonic = (order, table) => {
    const v = order.map((n) => table[n]);
    const up = v.every((x, i) => i === 0 || v[i - 1] <= x);
    const down = v.every((x, i) => i === 0 || v[i - 1] >= x);
    return up || down;
  };

  // sc32 and sc33: four sound switches and two more, each read from its own chip.
  for (const [key, id, claim] of [
    ['Semicolon', 'lpSilBtn', 'sc32 ; skip silence'],
    ['Quote', 'lpLoudBtn', 'sc32 \' loudness match'],
    ['Shift+Digit1', 'lpVizBtn', 'sc32 ! music visualizer'],
    ['v', 'lpMonoBtn', 'sc33 V mono sound'],
    ['w', 'lpNightBtn', 'sc33 W night sound'],
  ]) {
    const before = await pressed(id);
    assert.equal(before, 'false', claim + ': starts off');
    await press(key);
    const after = await pressed(id);
    assert.equal(after, 'true', claim + ': the key turns it on (' + after + ')');
    await press(key);
    const back = await pressed(id);
    assert.equal(back, 'false', claim + ': and off again');
  }

  // sc36 "% / ^ / & with files picked: sort by name, size, date"
  await press('Shift+Digit5');
  let order = await names();
  assert.deepEqual(order, ['alpha.mp4', 'mike.mp4', 'zulu.mp4'], 'sc36: % sorts A to Z (' + order.join(', ') + ')');
  await press('Shift+Digit6');
  order = await names();
  assert.ok(order.length === 3 && monotonic(order, sizes), 'sc36: ^ sorts by size (' + order.join(', ') + ')');
  await press('Shift+Digit7');
  order = await names();
  assert.ok(order.length === 3 && monotonic(order, dates), 'sc36: & sorts by date (' + order.join(', ') + ')');

  // sc37 "$ with files picked: save the file list as a text file"
  let download = null;
  p.on('download', (d) => { download = d.suggestedFilename(); });
  await press('Shift+Digit4');
  await p.waitForTimeout(1500);
  assert.ok(download, 'sc37: $ starts a download');
  assert.match(download, /\.txt$/i, 'sc37: and it is a text file (' + download + ')');

  // sc41 "| with a file open: load a subtitle file"
  let chooser = false;
  p.on('filechooser', () => { chooser = true; });
  await press('Shift+Backslash');
  await p.waitForTimeout(900);
  assert.equal(chooser, true, 'sc41: | opens the subtitle file chooser');

  console.log('Round 9328: 5 switches, 3 sorts, the saved list (' + download + ') and the subtitle picker all do what the sheet says');
  process.exit(0);
});
