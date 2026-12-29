/* ROUNDMARK (w31): the file picker says how many copies it left out.
   Picking files replaces the local list, and a copy that repeats inside one pick is dropped before the list is built. On
   the base the count line reads the deduped number and nothing says what went: six files offered, two of them exact
   copies (same name, size and lastModified), leaves the card reading "4 files chosen" with no notice at all.

   Two measurements and a control:
     1. six offered, two exact copies -> "4 files chosen", four rows, and a notice that names the two
     2. the same pick without the copies -> "4 files chosen" and no "already here" line, so the note cannot be noise
   The copies are built in the page, because a real picker cannot hand the same file twice and lastModified has to match
   for the app's own key (name|size|lastModified) to call them the same file. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    window.__w31 = [];
    const grab = () => { const el = document.getElementById('vpToast'); const x = el ? el.textContent.trim() : ''; if (x && window.__w31.indexOf(x) < 0) window.__w31.push(x); };
    new MutationObserver(grab).observe(document.body, { subtree: true, childList: true, characterData: true });
  });

  const offer = (specs) => p.evaluate((rows) => {
    const dt = new DataTransfer();
    rows.forEach(([name, size, mtime]) => dt.items.add(new File([new Uint8Array(size).fill(1)], name, { type: 'video/mp4', lastModified: mtime })));
    const f = document.getElementById('lpFile');
    f.files = dt.files;
    f.dispatchEvent(new Event('change', { bubbles: true }));
    window.__w31.length = 0;
    return rows.length;
  }, specs);
  const state = () => p.evaluate(() => ({
    pick: (document.getElementById('lpPickName') || {}).textContent || '',
    rows: document.querySelectorAll('#lpQueueWrap li').length,
    toasts: (window.__w31 || []).slice(),
  }));
  const T = 1700000000000;

  // 1. six offered, two exact copies of two of them
  await offer([['a.mp4', 900, T], ['b.mp4', 950, T], ['c.mp4', 1000, T], ['a.mp4', 900, T], ['b.mp4', 950, T], ['d.mp4', 1100, T]]);
  await p.waitForFunction(() => /files? chosen/.test((document.getElementById('lpPickName') || {}).textContent || ''), null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  const withCopies = await state();
  assert.equal(withCopies.rows, 4, 'the pick holds four rows, not ' + withCopies.rows);
  assert.equal(withCopies.pick, '4 files chosen', 'the count line reads the deduped number: ' + JSON.stringify(withCopies.pick));
  assert.ok(withCopies.toasts.some((x) => x.indexOf('2 were already here') >= 0),
    'nothing says the two copies were left out: ' + JSON.stringify(withCopies.toasts));

  // 2. the control: the same four files without the copies. The first note may still be on the line, so wait it out
  // before the second pick rather than reading the queue with the old line in it.
  await p.waitForFunction(() => { const el = document.getElementById('vpToast'); return !el || !el.classList.contains('show'); }, null, { timeout: 15000 }).catch(() => null);
  await offer([['a.mp4', 900, T], ['b.mp4', 950, T], ['c.mp4', 1000, T], ['d.mp4', 1100, T]]);
  await p.waitForFunction(() => /files? chosen/.test((document.getElementById('lpPickName') || {}).textContent || ''), null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  const clean = await state();
  assert.equal(clean.rows, 4, 'the control holds four rows, not ' + clean.rows);
  // the line itself, not the queue: the first pick's note can still be queued behind this one
  // these copies cannot play, so the app withholds its "Added 4 videos" count (round 9376) and keeps the part that is
  // still true - "nothing replaced". Either line is the control's own; what matters is that neither names a left-out copy.
  await p.waitForFunction(() => /nothing replaced|Added 4 videos/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 20000 }).catch(() => null);
  const controlLine = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(/nothing replaced|Added 4 videos/.test(controlLine), 'the control says what it did: ' + JSON.stringify(controlLine));
  assert.ok(!/already here/.test(controlLine), 'the control is told something was left out: ' + JSON.stringify(controlLine));

  assert.deepEqual(errors, []);
  console.log('PASS the picker names the copies it left out (' + JSON.stringify(withCopies.toasts.slice(-1)) + ') and says nothing when nothing was left out');
}).catch((e) => { console.error(e); process.exitCode = 1; });
