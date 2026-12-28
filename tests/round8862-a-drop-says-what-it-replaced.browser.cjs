// Round 8862: two doors replace the whole selection - the file picker and the drop zone, which "Open with" also uses.
// Round 8861 gave the picker a note with both numbers and an Undo; the drop zone did the same act silently, so a
// dropped list arrived with no word and no way back. This test drops one file over a list holding one playing file
// and requires the same treatment: both numbers in the note, and an Undo that brings the dropped-over list back with
// its file still playing.
//
// The drop is a real DragEvent with a DataTransfer, the way round551 drives this door, so the test exercises the
// handler a person uses rather than calling vpOpenFiles directly.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-8862-'));
  const mk = (name, secs, freq) => { const f = path.join(D, name); cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=15', '-t', String(secs), '-f', 'lavfi', '-i', 'sine=frequency=' + freq, '-t', String(secs), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '40', '-c:a', 'aac', '-movflags', '+faststart', '-y', f]); return f; };
  const A = mk('alpha.mp4', 6, 440);
  await boot();
  const st = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#lpQueue li')].map(li => {
      const b = li.querySelector('button[data-file-index]'), n = b && b.querySelector('.file-name');
      return { name: n ? n.textContent.trim() : '', active: !!(b && b.classList.contains('active')) };
    });
    const v = document.getElementById('lpVideo'), t = document.getElementById('vpToast');
    return { names: rows.map(r => r.name), active: rows.findIndex(r => r.active),
      note: t ? t.textContent.trim() : '', undo: !!(t && t.querySelector('.vp-undo')),
      playing: !v.paused && !v.ended, file: v.dataset.fileName276 || '' };
  });

  await p.setInputFiles('#lpFile', [A]);
  await p.waitForTimeout(1400);
  // A real click on the row, so the browser treats play() as gesture-driven.
  await p.click('#lpQueue li:nth-child(1) button[data-file-index]');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return !v.paused && !v.ended; }, null, { timeout: 8000 }).catch((e) => { throw new Error('round8862-a-drop-says-what-it-replaced: the file never started playing within its timeout - the line this guard reads is the one a drop writes while it plays, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.waitForTimeout(600);
  const held = await st();
  assert.deepEqual(held.names, ['alpha.mp4'], 'one file is in the list (' + held.names + ')');
  assert.equal(held.playing, true, 'and it is playing before the drop');

  const dropped = await p.evaluate(() => {
    const f = document.getElementById('lpFile').files && document.getElementById('lpFile').files[0];
    if (!f) return null;
    const g = new File([f], 'dropped.mp4', { type: 'video/mp4', lastModified: 1700000000000 });
    const dt = new DataTransfer(); dt.items.add(g);
    window.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    return g.name;
  });
  assert.equal(dropped, 'dropped.mp4', 'the drop carried a real file (' + dropped + ')');
  await p.waitForTimeout(1700);
  const after = await st();
  assert.deepEqual(after.names, ['dropped.mp4'], 'the drop replaces the list (' + after.names + ')');
  assert.match(after.note, /Added 1 video \u00b7 1 file replaced/, 'and says what it replaced (' + after.note + ')');
  assert.equal(after.undo, true, 'with a way back (' + after.note + ')');

  await p.evaluate(() => { const b = document.querySelector('#vpToast .vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(1900);
  const back = await st();
  assert.deepEqual(back.names, ['alpha.mp4'], 'the undo brings the dropped-over list back (' + back.names + ')');
  assert.equal(back.active, 0, 'with its row active (' + back.active + ')');
  assert.equal(back.file, 'alpha.mp4', 'and the file that was playing is open again (' + back.file + ')');
  assert.equal(back.playing, true, 'and playing (' + back.playing + ')');

  // Nothing to replace: a drop into an empty list says only what arrived, exactly as a first pick does.
  await p.locator('#lpClose').click();
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const bin = new Uint8Array(2048);
    const g = new File([bin], 'fresh.mp4', { type: 'video/mp4', lastModified: 1700000000001 });
    const dt = new DataTransfer(); dt.items.add(g);
    window.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
  });
  await p.waitForTimeout(900);
  const fresh = await st();
  assert.doesNotMatch(fresh.note, /replaced/, 'a drop into an empty list says nothing about replacing (' + fresh.note + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a dropped file says what it replaced and offers the dropped-over list back with its file playing');
}).catch(e => { console.error(e); process.exitCode = 1; });
