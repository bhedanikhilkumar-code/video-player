// A mixed drop or system Open With must show the skipped count in the same
// notice that offers Undo. Prove that the Undo still reopens the prior file.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, bytes }) => {
  for (const door of ['drop', 'openWith']) {
    await pick([files[0]]);
    const accepted = await p.evaluate(({ data, door }) => {
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      const clip = new File([bytes], 'Replacement.mp4', {type: 'video/mp4'});
      const junk = new File(['notes'], 'notes.txt', {type: 'text/plain'});
      if (door === 'openWith') return window.vpOpenFiles([clip, junk]);
      const dt = new DataTransfer(); dt.items.add(clip); dt.items.add(junk);
      window.dispatchEvent(new DragEvent('drop', {dataTransfer: dt, bubbles: true, cancelable: true}));
      return true;
    }, { data: bytes.toString('base64'), door });
    assert.equal(accepted, true);
    assert.equal(await p.locator('#lpVideo').getAttribute('data-file-name276'), 'Replacement.mp4');
    const toast = p.locator('#vpToast');
    // Round 9376: the notice now waits for the first file's own outcome, so it arrives a moment after the drop
    // rather than inside it. Waiting for it is the difference between reading the notice and reading an empty line.
    await p.waitForFunction(() => /1 file replaced/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 10000 });
    const note = await toast.textContent();
    assert.match(note, /1 file replaced/, `${door} names the replacement`);
    assert.match(note, /Skipped files that cannot be played here: 1\./, `${door} also names what was skipped`);
    await toast.locator('.vp-undo').click();
    await p.waitForFunction(() => document.getElementById('lpVideo').dataset.fileName276 === 'Opening.mp4');
    assert.deepEqual(await p.locator('#lpQueue .file-name').allTextContents(), ['Opening.mp4']);
    await p.locator('#lpClose').click();
  }
  console.log('PASS mixed drop and Open With keep the skipped count and working Undo');
}).catch(error => { console.error(error); process.exitCode = 1; });
