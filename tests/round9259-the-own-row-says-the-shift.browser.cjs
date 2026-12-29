// Round 9259: the own-subtitle row describes the file as it is now, shift and all.
//
// After a timing nudge this row still read "Subtitles loaded: x.vtt (1 line)" while the sync row under it said the file
// had been shifted - two surfaces describing one file, one of them describing the file as it was when it loaded. The row
// carries the current shift now, read from the same entry the chips write, so the number has one owner.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9259-'));
  const cue = path.join(dir, 'own.vtt');
  fs.writeFileSync(cue, 'WEBVTT\n\n00:00:01.000 --> 00:00:20.000\none caption line\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(600);
  await p.setInputFiles('#subFile314', cue);
  await p.waitForTimeout(1400);

  const read = () => p.evaluate(() => ({
    own: (document.getElementById('subMsg314') || {}).textContent || '',
    sync: (document.getElementById('lpSubSyncMsg') || {}).textContent || '',
  }));

  const loaded = await read();
  assert.match(loaded.own, /1 line/, 'the row says what it loaded (' + JSON.stringify(loaded) + ')');
  assert.ok(!/Shifted by/i.test(loaded.own), 'and says nothing about a shift that has not happened (' + JSON.stringify(loaded) + ')');

  await p.evaluate(() => document.body.focus());
  await p.keyboard.press('F6');
  await p.waitForTimeout(700);
  const shifted = await read();
  assert.match(shifted.own, /1 line/, 'the loaded line is still there (' + JSON.stringify(shifted) + ')');
  assert.match(shifted.own, /Shifted by .?0\.5 s/, 'and the row says the file is shifted (' + JSON.stringify(shifted) + ')');
  assert.match(shifted.sync, /shifted by/i, 'the sync row still owns its own sentence (' + JSON.stringify(shifted) + ')');

  // Reset puts it back, and the row stops mentioning a shift
  await p.evaluate(() => { const b = document.getElementById('subReset314'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const reset = await read();
  assert.ok(!/Shifted by/i.test(reset.own), 'Reset clears the shift from the row (' + JSON.stringify(reset) + ')');

  // and the shift follows the page language like the rest of that line
  await p.keyboard.press('F6');
  await p.waitForTimeout(600);
  const hi = await p.evaluate(async () => {
    window.__vpSetLangOnce && window.__vpSetLangOnce('hi');
    await new Promise((r) => setTimeout(r, 700));
    return (document.getElementById('subMsg314') || {}).textContent || '';
  });
  assert.ok(!/Shifted by/.test(hi), 'the shift clause is rebuilt in Hindi (' + JSON.stringify(hi) + ')');
  assert.match(hi, /\u0916\u093f\u0938\u0915\u093e/, 'and carries the Hindi words for it (' + JSON.stringify(hi) + ')');
  assert.match(hi, /0\.5/, 'with the number filled in, not a placeholder (' + JSON.stringify(hi) + ')');
  assert.ok(!/\{s\}|\(s\)/.test(hi), 'and no raw placeholder left in the line (' + JSON.stringify(hi) + ')');

  console.log('PASS loaded=' + JSON.stringify(loaded.own) + ' shifted=' + JSON.stringify(shifted.own) + ' reset=' + JSON.stringify(reset.own) + ' hi=' + JSON.stringify(hi));
});
