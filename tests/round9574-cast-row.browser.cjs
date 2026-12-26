// Round 9574 (w2): the "`" row - cast to a screen - measured as far as this harness allows.
//
// The lane notes said this row could not be measured because "the harness has neither the Remote Playback API nor a
// device, and the button stays hidden". The first half of that was wrong: this Chrome does have the API - the video
// carries a `remote` object with a `prompt` function - so the Cast button is on the page with a file open. What the
// harness lacks is a cast device, so prompt() rejects and the app says so.
//
// Measured: with no file open "`" says nothing; with a file open the Cast button is on the page, "`" presses it, and a
// browser with no device to offer gets the honest "No cast device took the video. Is the TV on the same wifi?".
// Not measured: an actual cast, which needs a TV on the same wifi. A person with one can cast; this harness cannot.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const press = (key) => p.evaluate((k) => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  }, key);
  const toast = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const clearToast = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    if (t) { t.classList.remove('show'); t.textContent = ''; }
  });

  // With no file open the key has nothing to press.
  await clearToast();
  await press('`');
  await p.waitForTimeout(400);
  assert.equal(await toast(), '', 'with no file open, the backtick says nothing');

  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9572-25fps.mp4'));
  await p.waitForTimeout(1200);

  // The API this row depends on is present, and the button it presses is on the page.
  const api = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const b = document.getElementById('lpCastBtn');
    return {
      remote: !!v.remote,
      prompt: v.remote ? typeof v.remote.prompt : 'none',
      hidden: b ? b.hidden : null,
      visible: b ? b.offsetParent !== null : null,
      text: b ? b.textContent.trim() : null,
      pressed: b ? b.getAttribute('aria-pressed') : null,
    };
  });
  assert.equal(api.remote, true, 'the video carries a remote object in this browser');
  assert.equal(api.prompt, 'function', 'and it has a prompt function');
  assert.equal(api.hidden, false, 'so the Cast button is not hidden');
  assert.ok(api.visible, 'and it is on the page');
  assert.equal(api.text, '📺 Cast', 'and it offers a cast');
  assert.equal(api.pressed, 'false', 'and says it is not casting');

  // "`" presses it; with no device to offer, the answer is the honest one.
  await clearToast();
  await press('`');
  await p.waitForTimeout(1200);
  const said = await toast();
  assert.match(said, /No cast device took the video/, 'the backtick presses Cast and the answer is honest, got "' + said + '"');

  // The row promises only "where available", which is what the browser gives.
  const row = await p.evaluate(() => (document.getElementById('sc40') || {}).textContent || '');
  assert.match(row, /cast to a screen \(where available\)/, 'the sheet row still promises only "where available": ' + row);

  assert.deepEqual(errors, []);
  console.log('PASS the backtick presses Cast, and the answer is honest where no device can be offered');
}).catch((e) => { console.error(e); process.exitCode = 1; });
