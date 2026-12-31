// Round 9766 (w2): batch three of the toast sweep, and the one where the refusal also decides whether an action happens.
// The transcript reader's "local" target needs a matching file open; without one, tapping a line refused in a toast and
// returned false, so nothing was seeked. The card owns a status line - #trNotice261 - that nothing ever wrote to, so the
// sentence goes there now.
//
// Two claims per direction, as the round's rule says: the sentence AND the action. A refusal must not seek, and a seek
// that works must clear the note - otherwise a note from an earlier refusal sits under a seek that worked, which is the
// stale-surface shape this lane keeps finding.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
const path = require('node:path');

const fixture = path.join(__dirname, 'round9748-past-the-end.srt');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.locator('#trFile261').setInputFiles(fixture);
  await p.waitForTimeout(1300);

  const note = () => p.evaluate(() => {
    const n = document.getElementById('trNotice261');
    return n ? { hidden: n.hidden, text: n.textContent.trim() } : null;
  });
  const clickLine = async () => {
    const ok = await p.evaluate(() => {
      const b = document.querySelector('#transcriptCard261 [data-cue261]');
      if (!b) return false;
      b.click();
      return true;
    });
    await p.waitForTimeout(800);
    return ok;
  };
  const heard = async () => (await fake.commands(p)).map((c) => c.func);

  // 1. Local target, no local file: the card says why, and nothing is seeked.
  await p.evaluate(() => { const s = document.getElementById('trTarget261'); s.value = 'local'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await fake.clear(p);
  assert.equal(await clickLine(), true, 'the reader lists a line to tap');
  const refused = await note();
  assert.equal(refused.hidden, false, 'the refusal is shown in the card');
  assert.equal(refused.text, 'Load the matching video first.', 'and it says what is missing: ' + refused.text);
  assert.deepEqual(await heard(), [], 'and no player command was sent, because the seek did not happen');

  // 2. A link in front, target back to YouTube: the seek happens, and the earlier note is gone.
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(2400);
  await p.evaluate(() => { const s = document.getElementById('trTarget261'); s.value = 'youtube'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await fake.clear(p);
  assert.equal(await clickLine(), true, 'the reader still lists the line');
  const commands = await heard();
  assert.ok(commands.includes('seekTo'), 'the seek reached the player: ' + commands.join(','));
  assert.ok(commands.includes('playVideo'), 'and the player was told to play: ' + commands.join(','));
  const cleared = await note();
  assert.equal(cleared.hidden, true, 'the note from the refused seek is gone once a seek works');
  assert.equal(cleared.text, '', 'and it carries no text while hidden: ' + cleared.text);

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
