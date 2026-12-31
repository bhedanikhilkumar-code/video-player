/* Round 8132 (w2): the reminder store is cleaned on import - rows older than a week, rows more than 30
   days ahead, and anything past the limit of five are dropped - and the restore line never said so. A
   person who backed up three reminders and restored two saw a line that named only what came back, so
   the missing one could have been lost, still waiting, or never in the file, and there was no way to
   tell which. That is the half-promise the round 7649 summary work closed for the other stores, one
   store over.
   The three reasons are not interchangeable and the line now names them separately: a reminder older
   than a week is gone for good, one more than 30 days ahead is one the app would not let you set
   either, and one past the limit of five is waiting behind the others rather than lost. A person can
   act on the first two and cannot act on the third, which is why a bare count would be worse than
   silence - it would say something was dropped without saying whether it can be recovered.
   Driven through the real import: a backup file with five rows - two usable, one ten days old, one
   forty days ahead, one with an id the app can never have stored - dropped into the import picker. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  // The import reloads the page a moment after it reports, so the line is caught by an observer that
  // copies it into sessionStorage the instant it is written - a value that survives the reload - and
  // read back afterwards. Reading it live loses the race, which is itself worth recording: the message
  // a person sees for a second is real, and a test that cannot catch it would have to weaken the claim.
  await p.evaluate(() => {
    const now = Date.now(), day = 864e5;
    const backup = {
      app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
      settings: {
        'vp-remind517.v1': [
          { id: 'dQw4w9WgXcQ', title: 'Kept one', at: now + 2 * day },
          { id: 'M7lc1UVf-VE', title: 'Kept two', at: now + 5 * day },
          { id: 'aaaaaaaaaaa', title: 'Too old', at: now - 10 * day },
          { id: 'bbbbbbbbbbb', title: 'Too far ahead', at: now + 40 * day },
          { id: 'no', title: 'Not a reminder at all', at: now + day },
        ],
      },
    };
    try { sessionStorage.removeItem('probe8132'); } catch (e) {}
    const box = document.getElementById('libBackupMsg');
    const grab = () => { const t = box ? box.textContent : ''; if (/Reminders restored/.test(t)) { try { sessionStorage.setItem('probe8132', t); } catch (e) {} } };
    new MutationObserver(grab).observe(box, { childList: true, characterData: true, subtree: true });
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  // Round 17096 (w12): the import has gone through a preview since round 243 - the change event raises #vpAskBg and
  // nothing is written until a person presses Import there. This guard drove the change event and read a line that
  // could never come, so it was red on every tip for a reason that was not the app's. Measured: with the confirm
  // step added the same backup lands and the line appears.
  await p.waitForTimeout(700);
  const preview = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg || getComputedStyle(bg).display === 'none') return null;
    const b = Array.from(bg.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Import');
    if (b) { b.click(); return 'Import'; }
    return 'no Import button';
  });
  assert.equal(preview, 'Import', 'the import preview offers Import and this guard presses it');

  // Wait out the reload the import does after writing, then read what the observer saved.
  await new Promise((r) => setTimeout(r, 4000));
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 15000 });
  const message = await p.evaluate(() => ({
    text: (function () { try { return sessionStorage.getItem('probe8132') || '(the line never appeared)'; } catch (e) { return '(no sessionStorage)'; } })(),
    stored: JSON.parse(localStorage.getItem('vp-remind517.v1') || '[]').length,
  }));

  assert.match(message.text, /Reminders restored: 2\./, 'the line names how many came back: ' + message.text);
  assert.match(message.text, /Not restored: 3/, 'the line names how many did not: ' + message.text);
  assert.match(message.text, /1 older than a week/, 'it names the first reason: ' + message.text);
  assert.match(message.text, /1 more than 30 days ahead/, 'it names the second reason: ' + message.text);
  assert.match(message.text, /1 not a usable reminder/, 'it names the third reason: ' + message.text);
  assert.equal(message.stored, 2, 'exactly the two usable reminders are in the store: ' + message.stored);

  assert.deepEqual(errors, []);
  console.log('PASS the restore names what it left behind: "' + message.text.trim() + '"');
}).catch((e) => { console.error(e); process.exitCode = 1; });
