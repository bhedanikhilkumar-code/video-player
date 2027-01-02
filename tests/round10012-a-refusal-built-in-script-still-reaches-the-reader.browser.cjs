// Round 10012: the answers the app builds in script, not in the markup.
//
// 10011 covered the 29 refusal and confirmation lines that a static sweep could resolve to an element with an id. The
// remainder is the ones written into elements the code creates - "That file could not be read.", "Could not copy. Try
// again.", "The bin keeps the last 20 removals", "Chapters could not be loaded right now" - where a static pass cannot
// say what container they land in, and the containers it can name (#ctl-saver, #ctl-share, #binList) are not live
// regions themselves.
//
// So this drives one of them instead of guessing: a file that is not this app's backup is dropped on the import input,
// and the guard watches the boxes the app answers in and asks whether the line that received the answer is inside a
// live region.
//
// Round 17680 (w16) repair. The first shape watched every text write in the document and called any line matching
// /cannot/ a refusal. Two measured reasons that cannot work, both on the tip:
//   - the skip-parts panel writes "Skip parts are for YouTube videos - this file cannot have any." into #spList as an
//     <li class="hint"> when it renders, and that standing hint matched /cannot/, so the guard went red on a line nobody
//     was refused at while the answer it does drive for was never asserted to have been caught at all;
//   - the help text the app shows under its controls is full of ordinary "cannot" ("Find triples that cannot all remain
//     unmatched even though every pair can."), so a document-wide /cannot/ sweep reads explanations as refusals.
// The guard now reads the boxes the app answers this action in - #libBackupMsg (role="status") and #libError
// (role="alert") - and it empties its list immediately before the drop, so only writes that answer this action count.
// Measured on the tip: #libBackupMsg is empty before the drop and carries "Nothing new to import - this backup carries
// no rows." after it, and #libError stays hidden for a file that reads fine and holds no rows.
//
// One trap worth writing down: a module-level regex is NOT visible inside p.evaluate - the page is another realm, so
// reading one there throws ReferenceError inside the observer callback and every answer reads as missing.
const assert = require('node:assert/strict');

const IMPORT_REFUSAL = /(Nothing new to import|could not be read|use a backup file)/i;

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    window.__r10012 = [];
    const boxes = ['libError', 'libBackupMsg'].map((id) => document.getElementById(id)).filter(Boolean);
    const inBox = (el) => boxes.some((b) => b === el || b.contains(el));
    const liveOf = (n) => {
      let e = n.nodeType === 1 ? n : n.parentElement;
      while (e) {
        if (e.getAttribute && (e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert' || e.getAttribute('aria-live'))) return e;
        e = e.parentElement;
      }
      return null;
    };
    new MutationObserver((ms) => {
      for (const m of ms) {
        const node = m.type === 'characterData' ? m.target : m.addedNodes[0];
        if (!node) continue;
        const el = node.nodeType === 1 ? node : node.parentElement;
        if (!el) continue;
        if (!inBox(el)) continue;
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text || text.length > 300) continue;
        const live = liveOf(el);
        window.__r10012.push({
          text: text.slice(0, 90),
          tag: el.tagName.toLowerCase(),
          id: el.id || null,
          live: live ? (live.id || live.tagName.toLowerCase()) + ':' + (live.getAttribute('aria-live') || live.getAttribute('role')) : null,
        });
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });

  const before = await p.evaluate(() => {
    const m = document.getElementById('libBackupMsg');
    const e = document.getElementById('libError');
    return { msg: m ? (m.textContent || '').trim() : null, err: e ? (e.textContent || '').trim() : null };
  });
  assert.deepEqual(before, { msg: '', err: '' }, 'the answer boxes are empty before the drop (' + JSON.stringify(before) + ')');

  // the run's list holds only what answers the drop below
  await p.evaluate(() => { window.__r10012 = []; });

  // a file that is this app's kind of file but carries no rows: the app answers in script, in #libBackupMsg
  await p.setInputFiles('#libImportFile', { name: 'not-a-backup.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":"world"}') });
  await p.waitForTimeout(1800);

  const shown = await p.evaluate(() => window.__r10012);
  assert.ok(shown.length > 0, 'the answer was shown (' + JSON.stringify(shown) + ')');
  const imported = shown.filter((s) => IMPORT_REFUSAL.test(s.text));
  assert.ok(imported.length > 0, 'the import answer itself was caught (' + JSON.stringify(shown) + ')');
  const invisible = shown.filter((s) => !s.live);
  assert.deepEqual(invisible, [], 'every answer the app showed is inside a live region (' + JSON.stringify(invisible) + ')');
  assert.ok(imported.some((s) => s.live && s.live.indexOf('libBackupMsg') === 0), 'the answer is in #libBackupMsg, role="status" (' + JSON.stringify(imported) + ')');
  const hintAsRefusal = shown.filter((s) => /Skip parts are for YouTube videos/.test(s.text));
  assert.deepEqual(hintAsRefusal, [], 'the skip-parts panel hint is not read as a refusal (' + JSON.stringify(hintAsRefusal) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS ' + shown.length + ' answer line(s) shown, all live: ' + JSON.stringify(shown.map((s) => s.id || s.tag + ' via ' + s.live)));
}).catch((e) => { console.error(e); process.exitCode = 1; });
