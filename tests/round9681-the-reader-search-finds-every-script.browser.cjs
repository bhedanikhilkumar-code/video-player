// Round 9681 (w2): a caption file with a Hindi cue, a Gujarati cue and an English one, searched in each of the
// three scripts. The search folds case for Latin text; the question this pins is that it does not mangle the
// other two, where a fold that strips marks would turn "नमस्ते" into something no file contains.
//
// Also checked in the same round and recorded in the lane notes rather than here: the local player's own subtitle
// row reads all five formats it offers (.srt .vtt .ass .ssa .lrc), and a UTF-16 SRT with a two-line cue reads in
// both surfaces with the break kept.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9681-hindi.vtt'));
  await p.waitForTimeout(1100);

  const search = async (q) => {
    await p.fill('#trSearch261', q);
    await p.waitForTimeout(400);
    return p.evaluate(() => [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()));
  };

  const hindi = await search('नमस्ते');
  assert.equal(hindi.length, 1, 'a Hindi word finds its cue (' + JSON.stringify(hindi) + ')');
  assert.ok(hindi[0].includes('नमस्ते दोस्त'), 'with the words intact (' + JSON.stringify(hindi[0]) + ')');
  const hindiMid = await search('दोस्त');
  assert.equal(hindiMid.length, 1, 'a Hindi word from the middle of the line finds it too (' + JSON.stringify(hindiMid) + ')');

  const gujarati = await search('હવામાન');
  assert.equal(gujarati.length, 1, 'a Gujarati word finds its cue (' + JSON.stringify(gujarati) + ')');

  const upper = await search('ENGLISH');
  assert.equal(upper.length, 1, 'and a Latin query still folds case (' + JSON.stringify(upper) + ')');

  const cleared = await search('');
  assert.equal(cleared.length, 3, 'clearing the box brings every cue back (' + cleared.length + ')');

  // A UTF-16LE SRT with a two-line cue, through the same reader: both lines survive, and the overlay keeps the
  // break between them. The file is the one the check was measured on.
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9680-utf16.srt'));
  await p.waitForTimeout(1100);
  const utf16 = await p.evaluate(() => [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()));
  assert.equal(utf16.length, 2, 'a UTF-16 subtitle file reads as its two cues (' + JSON.stringify(utf16) + ')');
  assert.ok(/First line of a two-line cue Second line under it/.test(utf16[0]), 'with both lines of the two-line cue (' + JSON.stringify(utf16[0]) + ')');
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9680-utf16.srt'));
  await p.waitForTimeout(900);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 2; v.play().catch(() => {}); });
  await p.waitForTimeout(700);
  const ov = await p.evaluate(() => (document.getElementById('subOv314').textContent || ''));
  assert.equal(ov, 'First line of a two-line cue\nSecond line under it', 'and the overlay keeps the line break (' + JSON.stringify(ov) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the reader search finds a cue in Devanagari, in Gujarati and in Latin, and a UTF-16 file keeps its lines');
}).catch((e) => { console.error(e); process.exitCode = 1; });
