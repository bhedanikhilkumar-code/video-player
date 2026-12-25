// Round 9694 (w2): the same rule as round 9692, one row down. A file picked while the person's own subtitles were off
// turned them back on - the chip said "Own subtitles: on" and the overlay started drawing again. The off choice is
// theirs, and the row now says the file arrived with the line still off and names the chip that turns it back on.
//
// Both halves are pinned: the chip stays off and the overlay stays hidden, the row carries the sentence, and pressing
// the chip shows the NEW file's line (not the one from the file it replaced).
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });

  const st = () => p.evaluate(() => ({
    chip: ((document.getElementById('subOff314') || {}).textContent || '').trim(),
    ov: ((document.getElementById('subOv314') || {}).textContent || '').slice(0, 40),
    ovHidden: (document.getElementById('subOv314') || {}).hidden,
    row: ((document.getElementById('subMsg314') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  }));

  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9671-realistic.srt'));
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 2; v.play().catch(() => {}); });
  await p.waitForTimeout(900);
  const playing = await st();
  assert.equal(playing.chip, 'Own subtitles: on', 'the first file draws its line (' + JSON.stringify(playing) + ')');
  assert.equal(playing.ovHidden, false, 'with the overlay showing (' + JSON.stringify(playing) + ')');

  await p.evaluate(() => { const b = document.getElementById('subOff314'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const off = await st();
  assert.equal(off.chip, 'Own subtitles: off', 'turning the line off says so on the chip (' + JSON.stringify(off) + ')');
  assert.equal(off.ovHidden, true, 'and hides the overlay (' + JSON.stringify(off) + ')');

  // The file is replaced while the line is off.
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9681-hindi.vtt'));
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 2; });
  await p.waitForTimeout(600);
  const after = await st();
  assert.equal(after.chip, 'Own subtitles: off', 'the new file arrives with the line still off (' + JSON.stringify(after) + ')');
  assert.equal(after.ovHidden, true, 'and the overlay still hidden (' + JSON.stringify(after) + ')');
  assert.match(after.row, /Subtitles loaded: round9681-hindi\.vtt \(3 lines\)/, 'the row says the file arrived (' + after.row + ')');
  assert.match(after.row, /Your own subtitles are off\. The Own subtitles chip turns them back on\./, 'and that the line is off, naming the chip (' + after.row + ')');

  // The chip it names shows the line again, from the file that is open now.
  await p.evaluate(() => { const b = document.getElementById('subOff314'); if (b) b.click(); });
  await p.waitForTimeout(800);
  const on = await st();
  assert.equal(on.chip, 'Own subtitles: on', 'the chip turns the line back on (' + JSON.stringify(on) + ')');
  assert.equal(on.ovHidden, false, 'and the overlay comes back (' + JSON.stringify(on) + ')');
  assert.match(on.ov, /नमस्ते दोस्त/, 'drawing the new file line, not the one it replaced (' + JSON.stringify(on.ov) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a file picked while the own subtitles are off keeps them off, says so, and the chip shows the new line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
