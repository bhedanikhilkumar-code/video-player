// Round 9734 (w2): the shortcut sheet's note promised that every key stays quiet while you are typing in a text box.
// One does not: Ctrl + K opens the feature finder from anywhere, including from inside a box, and the note said
// nothing about it. The sheet names the exception now, and this pins both halves of what it says - so a future change
// that makes Ctrl + K quiet while typing (or that stops it working there) has to bring the note with it.
//
// Both directions, because a note that is only ever read is a guess: one key that does reach the page from inside a
// box, and one that does not, measured on the same focused box in the same run.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

  const out = await p.evaluate(() => {
    const box = document.getElementById('linkInput');
    box.focus();
    const focusedFirst = document.activeElement === box;
    const press = (init) => box.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, init)));

    // Ctrl + K from inside the box.
    press({ key: 'k', ctrlKey: true });
    const finderOpened = !!document.getElementById('vpPal');
    const focusLeftBox = document.activeElement !== box;
    const closeBtn = document.getElementById('vpPalClose');
    if (closeBtn) closeBtn.click();

    // A plain key from inside the same box: mute must not move.
    box.focus();
    const v = document.querySelector('video');
    if (v) v.muted = false;
    const mutedBefore = v ? v.muted : null;
    press({ key: 'm' });
    const v2 = document.querySelector('video');
    const mutedAfter = v2 ? v2.muted : null;

    const note = document.getElementById('scNote');
    return { focusedFirst, finderOpened, focusLeftBox, mutedBefore, mutedAfter,
      noteText: note ? note.textContent : '' };
  });

  assert.equal(out.focusedFirst, true, 'the URL box holds the focus before any key is sent');
  assert.equal(out.finderOpened, true, 'Ctrl + K opens the feature finder while a text box has the focus');
  assert.equal(out.focusLeftBox, true, 'the finder takes the focus out of the box, which is what the note now warns about');
  assert.equal(out.mutedBefore, false, 'the video starts unmuted for the second half');
  assert.equal(out.mutedAfter, false, 'a plain M does stay quiet while a text box has the focus');
  assert.match(out.noteText, /Ctrl \+ K/, 'the sheet note names the one key that does not stay quiet');
  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
