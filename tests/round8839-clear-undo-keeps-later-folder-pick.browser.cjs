// Candidate round 8839: Undo should restore the files Clear removed, not erase a later folder pick.
const assert = require('node:assert/strict');
const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
require('./round445-harness.cjs')(async ({ p, pick, files, bytes, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8839-'));
  try {
    writeFileSync(join(dir, 'New.mp4'), bytes);
    const row = i => p.locator(`#lpQueue button[data-file-index="${i}"]`);
    const rows = () => p.locator('#lpQueue .file-name').allTextContents();
    const active = () => p.locator('#lpQueue button[aria-current="true"] .file-name').textContent();
    const video = p.locator('#lpVideo');
    await pick([files[0], files[1]]);
    await row(1).click();
    await p.waitForFunction(() => document.getElementById('lpVideo').dataset.fileName276 === 'Middle.mp4');
    await p.locator('#lpClearSel8670').click();
    assert.deepEqual(await rows(), ['Middle.mp4'], 'Clear removes only the other file');
    await p.locator('#lpFolder').setInputFiles(dir);
    assert.deepEqual(await rows(), ['Middle.mp4', 'New.mp4'], 'folder pick appends to the existing selection');
    await row(1).click();
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v.dataset.fileName276 === 'New.mp4' && !v.paused && v.readyState >= 2;
    });
    const source = await video.getAttribute('src');
    const undo = p.locator('#vpToast .vp-undo');
    assert.match(await undo.getAttribute('aria-label'), /Cleared 1 other file/);
    await undo.click();
    assert.equal(await video.getAttribute('src'), source, 'Undo does not reopen or reload the playing file');
    assert.equal(await video.evaluate(v => v.paused), false, 'the playing file keeps playing');
    assert.deepEqual(errors, []);
    const appendedRows = await rows();
    const appendedActive = await active();

    // Leave a queue with no open source, then clear it. With no rows to replace, the new pick
    // does not create its own Undo, so it cannot accidentally hide the stale Clear offer in this test.
    await pick([files[0], files[1]]);
    await p.locator('#lpQueue button[data-file-remove="0"]').click();
    await p.locator('#lpClearSel8670').click();
    assert.deepEqual(await rows(), []);
    assert.match(await undo.getAttribute('aria-label'), /Cleared 1 files|Cleared 1 file/);
    await pick([files[2]]);
    assert.deepEqual(await rows(), ['Finale.mp4']);
    await row(0).click();
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v.dataset.fileName276 === 'Finale.mp4' && !v.paused;
    });
    const replacementUndo = await undo.count();
    assert.equal(await active(), 'Finale.mp4');
    assert.deepEqual(errors, []);
    assert.deepEqual({ rows: appendedRows, active: appendedActive, replacementUndo },
      { rows: ['Opening.mp4', 'Middle.mp4', 'New.mp4'], active: 'New.mp4', replacementUndo: 0 },
      'Clear Undo restores only its rows and is no longer offered after a replacement');
    console.log('PASS round 8839: Clear Undo preserves later folder additions and the currently playing file');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
