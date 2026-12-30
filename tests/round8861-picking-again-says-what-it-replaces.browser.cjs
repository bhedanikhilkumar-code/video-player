// Round 8861: the file picker replaces the whole selection, and it used to do it silently - one press of the chip
// beside "Choose a folder" threw away a list a person had gathered, and the only sign was the rows changing. It now
// says what it did, with both numbers, and offers the list back through the same Undo the clear chip on this list uses.
//
// The undo is asserted the way round 8670 asserts the clear's: by identity and order, not by count - the same names in
// the same positions, the same row active, and the same file playing again. A list restored without the file it was
// playing is most of a list, so the playing row is the assertion that matters here.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-8861-'));
  const mk = (name, secs, freq) => { const f = path.join(D, name); cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=15', '-t', String(secs), '-f', 'lavfi', '-i', 'sine=frequency=' + freq, '-t', String(secs), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '40', '-c:a', 'aac', '-movflags', '+faststart', '-y', f]); return f; };
  const A = mk('alpha.mp4', 6, 440), B = mk('bravo.mp4', 7, 550), C = mk('charlie.mp4', 8, 660);
  await boot();
  const st = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#lpQueue li')].map(li => {
      const b = li.querySelector('button[data-file-index]'), n = b && b.querySelector('.file-name');
      return { name: n ? n.textContent.trim() : '', active: !!(b && b.classList.contains('active')) };
    });
    const v = document.getElementById('lpVideo'), t = document.getElementById('vpToast');
    return { rows, names: rows.map(r => r.name), active: rows.findIndex(r => r.active),
      note: t ? t.textContent.trim() : '', undo: !!(t && t.querySelector('.vp-undo')),
      playing: !v.paused && !v.ended, t: v.currentTime, file: v.dataset.fileName276 || '', src: v.currentSrc || v.getAttribute('src') || '' };
  });
  const undo = () => p.evaluate(() => { const b = document.querySelector('#vpToast .vp-undo'); if (b) b.click(); });

  await p.setInputFiles('#lpFile', [A, B]);
  await p.waitForTimeout(1600);
  const filled = await st();
  assert.deepEqual(filled.names, ['alpha.mp4', 'bravo.mp4'], 'an empty list is filled (' + filled.names + ')');
  assert.doesNotMatch(filled.note, /replaced/, 'and nothing is said about replacing when there was nothing to replace (' + filled.note + ')');

  // The playing row is the second one, so the undo has to restore a row that is not the first.
  await p.click('#lpQueue li:nth-child(2) button[data-file-index]');
  await p.waitForTimeout(1500);
  const playing = await st();
  assert.equal(playing.active, 1, 'the second row is the one playing (' + playing.active + ')');
  assert.equal(playing.file, 'bravo.mp4', 'and it is bravo (' + playing.file + ')');

  await p.setInputFiles('#lpFile', [C]);
  await p.waitForTimeout(1700);
  const replaced = await st();
  assert.deepEqual(replaced.names, ['charlie.mp4'], 'the pick replaces the list (' + replaced.names + ')');
  assert.equal(replaced.file, 'charlie.mp4', 'and plays the picked file (' + replaced.file + ')');
  assert.match(replaced.note, /Added 1 video \u00b7 2 files replaced/, 'the note gives both numbers (' + replaced.note + ')');
  assert.equal(replaced.undo, true, 'and offers the list back (' + replaced.note + ')');

  await undo();
  await p.waitForTimeout(1900);
  const back = await st();
  assert.deepEqual(back.names, ['alpha.mp4', 'bravo.mp4'], 'the undo restores the same files in the same order (' + back.names + ')');
  assert.equal(back.active, 1, 'with the same row active (' + back.active + ')');
  assert.equal(back.file, 'bravo.mp4', 'and the file that was playing is the one playing again (' + back.file + ')');
  assert.equal(back.playing, true, 'playback is running (' + back.playing + ')');
  assert.ok(back.t >= playing.t - 1, 'and it came back near where it was (' + playing.t + ' -> ' + back.t + ')');

  // One row replaced, in the singular, and the row that survives the pick is kept rather than lost.
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForTimeout(1700);
  const one = await st();
  assert.deepEqual(one.names, ['alpha.mp4'], 'picking a file that is already here leaves one row (' + one.names + ')');
  assert.match(one.note, /Added 1 video \u00b7 1 file replaced/, 'and the count is singular (' + one.note + ')');

  // A replace that replaced nothing is still visible: the picker is reset so the same file fires a change again.
  await p.setInputFiles('#lpFile', []);
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForTimeout(1500);
  const same = await st();
  assert.deepEqual(same.names, ['alpha.mp4'], 'the same file is still the one row (' + same.names + ')');
  assert.match(same.note, /Added 1 video \u00b7 nothing replaced/, 'and the note says nothing was replaced (' + same.note + ')');

  assert.deepEqual(errors, []);
  console.log('PASS picking again says what it replaced and the undo brings back the same rows with the same file playing');
}).catch(e => { console.error(e); process.exitCode = 1; });
