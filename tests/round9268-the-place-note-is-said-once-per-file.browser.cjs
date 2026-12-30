// Round 9268: the place note is said once per file per page session.
//
// Round 9265 made the local player say where it came back to, and it said it on every open - so a person
// switching between two half-watched files heard it every time. Measured in that round: three notes across two
// files. Its whole job is to show that the app remembers; after that it is the person's own habit and the note is
// noise. It is said once per file per page session now. The place itself is still applied on every open - only
// the words are once - so the test asserts both halves: no note on the second visit, and still back at 0:12.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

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
  const clearNotes = () => p.evaluate(() => { window.__notes.length = 0; });
  const waitForNote = (src, ms = 20000) => p.waitForFunction((src) => window.__notes.some((t) => new RegExp(src).test(t)), src, { timeout: ms });

  // Positive control: a note fired on demand must reach the recorder before any silence below is trusted.
  await p.evaluate(() => { window.toast('probe note', 300); });
  await p.waitForTimeout(500);
  assert.ok((await notes()).includes('probe note'), 'the recorder sees a note the page paints');
  await clearNotes();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9268-'));
  const mk = (n) => { const f = path.join(dir, n); fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), f); return f; };
  const A = mk('once-a.mp4');
  const B = mk('once-b.mp4');
  const load = async (file) => {
    await p.setInputFiles('#lpFile', [file]);
    await p.waitForFunction((n) => {
      const v = document.getElementById('lpVideo');
      return v && v.readyState >= 2 && v.dataset.fileName276 === n;
    }, path.basename(file), { timeout: 20000 });
    await p.waitForTimeout(700);
  };
  const keyNow = () => p.evaluate(() => {
    const d = document.getElementById('lpVideo').dataset;
    return d.fileName276 + '|' + d.fileSize5575 + '|' + d.fileModified7544;
  });
  const givePlace = (key, sec) => p.evaluate(({ key, sec }) => {
    const m = JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}');
    m[key] = sec;
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify(m));
  }, { key, sec });
  const at = () => p.evaluate(() => document.getElementById('lpVideo').currentTime);

  await load(A);
  const keyA = await keyNow();
  await load(B);
  const keyB = await keyNow();

  // First visit to each file: both say where they came back to.
  await givePlace(keyA, 12);
  await givePlace(keyB, 8);
  await clearNotes();
  await load(A);
  await waitForNote('Back at 0:12');
  await clearNotes();
  await load(B);
  await waitForNote('Back at 0:08');

  // Second visit to A in the same page session: no note, and the place is still applied.
  await givePlace(keyA, 12);
  await clearNotes();
  await load(A);
  await p.waitForTimeout(3000);
  const again = (await notes()).filter((t) => /Back at /.test(t));
  assert.equal(again.length, 0, 'a file that already said where it came back to stays quiet (' + JSON.stringify(await notes()) + ')');
  assert.ok(Math.abs(await at() - 12) < 1.5, 'and the place is still applied (' + (await at()) + ')');

  // And the other file is quiet too on its second visit.
  await givePlace(keyB, 8);
  await clearNotes();
  await load(B);
  await p.waitForTimeout(3000);
  assert.equal((await notes()).filter((t) => /Back at /.test(t)).length, 0,
    'and so does the other file (' + JSON.stringify(await notes()) + ')');
  assert.ok(Math.abs(await at() - 8) < 1.5, 'with its place applied as well (' + (await at()) + ')');

  console.log('PASS the place note is said once per file per page session, and the place is applied every time');
});
