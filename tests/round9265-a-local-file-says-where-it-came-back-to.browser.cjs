// Round 9265: a local file that comes back to a saved place says so.
//
// The local player saved a place for each file (vp-lp-pos.v1) and jumped to it in silence. A file that opened
// at 0:42 looked exactly like a file that began at 0:42 - the seek bar was the only clue, and it looks the same
// either way. The YouTube side already says it ("Started 10 seconds early to jog your memory", with an Undo to
// the exact spot); the local player was the one surface that moved a person without telling them.
//
// The note names the time and carries the same way back: the note takes you to the place, the Undo takes you to
// the start. A file with no saved place says nothing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  // A note lives a second or two, so the record is taken from each mutation's added node as it is painted.
  await p.evaluate(() => {
    window.__notes = [];
    new MutationObserver((recs) => {
      for (const r of recs) {
        for (const n of r.addedNodes) {
          if (!n || n.nodeType !== 1 || !n.classList || !n.classList.contains('vp-toast-text3391')) continue;
          const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
          if (t) window.__notes.push(t);
        }
      }
    }).observe(document.documentElement, { subtree: true, childList: true });
  });
  const notes = () => p.evaluate(() => window.__notes.slice());
  // A note waits its turn behind the one on screen (round 9263), and the queue's own note for the pick
  // carries an Undo, which is given ten seconds on purpose. So the note is waited for, not sampled.
  const waitForNote = (src, ms = 20000) => p.waitForFunction((src) => window.__notes.some((t) => new RegExp(src).test(t)), src, { timeout: ms });
  const clearNotes = () => p.evaluate(() => { window.__notes.length = 0; });

  // Positive control: a note fired on demand must reach the record before any silence below is trusted.
  await p.evaluate(() => { window.toast('probe note', 300); });
  await p.waitForTimeout(500);
  const control = await notes();
  assert.ok(control.includes('probe note'), 'the recorder sees a note the page paints (' + JSON.stringify(control) + ')');
  await clearNotes();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9265-'));
  const mk = (n) => { const f = path.join(dir, n); fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), f); return f; };
  const A = mk('place-a.mp4');
  const B = mk('place-b.mp4');
  const C = mk('place-c.mp4');
  const load = async (file) => {
    await p.setInputFiles('#lpFile', [file]);
    const name = path.basename(file);
    await p.waitForFunction((n) => {
      const v = document.getElementById('lpVideo');
      return v && v.readyState >= 2 && v.dataset.fileName276 === n;
    }, name, { timeout: 20000 });
    // The place is only saved when the file's length is known, and the length is learned by playing, so a file
    // gets a moment before its place is set.
    await p.waitForTimeout(1600);
  };
  // A place is written the way the app writes it: keyed by the file's name, size and last-modified time.
  // Seeding the store directly keeps this test about the note - whether the player speaks when it comes
  // back - instead of about the save path, which has its own rounds.
  const keyNow = () => p.evaluate(() => {
    const d = document.getElementById('lpVideo').dataset;
    return d.fileName276 + '|' + d.fileSize5575 + '|' + d.fileModified7544;
  });
  const givePlace = (key, sec) => p.evaluate(({ key, sec }) => {
    const m = JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}');
    m[key] = sec;
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify(m));
  }, { key, sec });
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'));

  // Each place is seeded right before the load that should read it: opening another file can clear the
  // entry for the one before, which is a separate question from whether the player speaks.
  await load(A);
  const keyA = await keyNow();
  await load(B);
  const keyB = await keyNow();

  // 1. coming back to a file with a place says so, and names the time.
  await givePlace(keyA, 12);
  await clearNotes();
  await load(A);
  await waitForNote('Back at ');
  const back = (await notes()).filter((t) => /Back at /.test(t));
  assert.equal(back.length, 1, 'coming back says so (' + JSON.stringify(await notes()) + ')');
  assert.match(back[0], /Back at 0:12/, 'and names the place (' + back[0] + ')');

  // 2. the Undo takes you back to the start.
  const undo = await p.evaluate(() => {
    const b = document.querySelector('#vpToast .vp-undo');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.equal(undo, true, 'the note offers the way back');
  await p.waitForTimeout(400);
  assert.ok(await p.evaluate(() => document.getElementById('lpVideo').currentTime) < 1, 'and it takes you to the start');

  // 3. measured, not assumed: switching between two files that both have a place speaks on every switch.
  await givePlace(keyB, 8);
  await clearNotes();
  await load(B);
  await waitForNote('Back at ');
  const switchNotes = (await notes()).filter((t) => /Back at /.test(t));
  assert.equal(switchNotes.length, 1, 'the other file says where it came back to as well (' + JSON.stringify(await notes()) + ')');
  assert.match(switchNotes[0], /Back at 0:08/, 'naming its own place (' + switchNotes[0] + ')');

  // 4. a file with no place says nothing.
  await clearNotes();
  await load(C);
  assert.equal((await notes()).filter((t) => /Back at /.test(t)).length, 0,
    'a file with no saved place stays quiet (' + JSON.stringify(await notes()) + ')');

  console.log('PASS a local file that comes back to a saved place says where it came back to, the Undo returns to the start, and a file with no place stays quiet');
});
