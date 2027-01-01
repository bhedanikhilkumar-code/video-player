/* Round 8133 (w2): six stores in the backup are reshaped by a cleaner on the way in, and a row the
   cleaner refused simply vanished - the restore line named what came back and never what did not.
   Driven store by store on this tree before any of this was written, one import per store:
   - vp-playback-cues.v1: two unreadable rows, store ends empty, and the line said only "Settings
     restored. Reloading to apply" - a person restores a backup holding cue sheets, gets none, and is
     told the settings were restored.
   - vp-hsort5654.v1 (sort orders): a bad key dropped, nothing said.
   - vp-restorepoints.v1, vp-offline-links.v1, vp-pal-pins.v1: a row dropped under a count that says
     only "one more kind of saved data restored".
   So the reporter is one function used by all of them, because six sentences would be six chances to
   word the same fact differently and six places to forget when a store is added.
   Chapters was not covered when this file was written, because its cleaned result is assigned back into
   the settings object at the source and the raw value was gone by the time the comparison ran. Round
   8134 fixed the shape rather than adding a counter - the raw value is captured before that assignment
   - so chapters now reports through the same reporter, and the sentence names it like the rest. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  await p.evaluate(() => {
    try { sessionStorage.removeItem('probe8133'); } catch (e) {}
    const box = document.getElementById('libBackupMsg');
    const grab = () => { const t = box ? box.textContent : ''; if (/Not restored from the file/.test(t)) { try { sessionStorage.setItem('probe8133', t); } catch (e) {} } };
    new MutationObserver(grab).observe(box, { childList: true, characterData: true, subtree: true });
    const backup = { app: 'hd-video-player', version: 2, settings: {
      'vp-playback-cues.v1': [{ bad: 1 }, { bad: 2 }],          // both unreadable
      'vp-hsort5654.v1': { new: 'az', 'BAD KEY!': 'new' },      // one key the cleaner refuses
      'vp-offline-links.v1': [{ id: 'short' }, { id: 'dQw4w9WgXcQ' }],  // one short id
    } };
    const input = document.getElementById('libImportFile');
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  await new Promise((r) => setTimeout(r, 4000));
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 15000 });
  const text = await p.evaluate(() => (function () { try { return sessionStorage.getItem('probe8133') || '(the line never appeared)'; } catch (e) { return '(no sessionStorage)'; } })());

  assert.match(text, /Not restored from the file:/, 'the restore says something did not come back: ' + text);
  assert.match(text, /Saved cue sheets 2/, 'it names the cue sheets it could not read: ' + text);
  assert.match(text, /Sort orders 1/, 'it names the sort order it refused: ' + text);
  assert.match(text, /Links saved while offline 1/, 'it names the offline link it refused: ' + text);
  // One reporter means one mention per store, not one per write path.
  assert.equal((text.match(/Saved cue sheets/g) || []).length, 1, 'the cue sheets are named once: ' + text);

  assert.deepEqual(errors, []);
  console.log('PASS the restore names the stores it could not take in full: "' + text.trim() + '"');
}).catch((e) => { console.error(e); process.exitCode = 1; });
