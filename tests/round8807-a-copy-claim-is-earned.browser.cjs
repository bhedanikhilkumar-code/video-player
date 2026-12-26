// Run: node tests/round8807-a-copy-claim-is-earned.browser.cjs
// Round 8807 (w6): "Copy backup to the clipboard" says "Backup copied - paste it anywhere to keep it safe." That sentence
// is a claim about the person's clipboard, and a false one costs them the only backup they thought they had. This pins
// both halves: when the clipboard API refuses but the select-and-copy fallback copies, the sentence is earned by the
// fallback's own result; when the fallback refuses too, no claim is made and the backup text is put on screen to copy by
// hand. Instrumented, not reasoned: the fallback's execCommand return value and the copy event are read, not assumed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'M7lc1UVf-VE', title: 'Queued one', t: 0, dur: 300 }], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });

  // Force the clipboard API to refuse, and let execCommand answer with the value this run wants.
  const arm = (execAnswer) => p.evaluate((answer) => {
    window.__log = { writeText: 0, exec: [], copyEvent: 0, textareas: 0 };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: function () { window.__log.writeText++; return Promise.reject(new Error('denied by test')); }
    } });
    window.__realExec = window.__realExec || document.execCommand.bind(document);
    const realExec = window.__realExec;
    document.execCommand = function (cmd) {
      const real = realExec(cmd);
      window.__log.exec.push({ cmd: cmd, real: real, answered: answer });
      return answer;
    };
    const realCreate = document.createElement.bind(document);
    document.createElement = function (tag) {
      const el = realCreate(tag);
      if (String(tag).toLowerCase() === 'textarea') window.__log.textareas++;
      return el;
    };
    document.addEventListener('copy', function () { window.__log.copyEvent = true; }, true);
  }, execAnswer);

  const state = () => p.evaluate(() => {
    const msg = document.getElementById('libBackupMsg');
    const dlg = document.getElementById('vpAskBg');
    const input = dlg ? dlg.querySelector('.vp-ask-in') : null;
    return { log: window.__log, msg: msg ? msg.textContent : null,
      dialog: dlg ? { msg: (document.getElementById('vpAskMessage') || {}).textContent, inputLength: input ? input.value.length : 0,
        readOnly: input ? input.readOnly : null, buttons: Array.from(dlg.querySelectorAll('button')).map((b) => b.textContent) } : null };
  });
  const closeDialog = async () => {
    await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); if (bg) { const b = bg.querySelectorAll('button'); if (b[0]) b[0].click(); } });
    await p.waitForTimeout(250);
  };

  // Half 1: the clipboard refuses, the fallback copies. The sentence must be earned by the fallback's own true.
  await arm(true);
  await p.click('#libCopyBackup');
  await p.waitForTimeout(1600);
  const copied = await state();
  assert.ok(copied.log.writeText >= 1, 'the clipboard API was asked first');
  assert.ok(copied.log.exec.length >= 1, 'the fallback ran execCommand copy: ' + JSON.stringify(copied.log.exec));
  assert.ok(copied.log.exec.every((e) => e.cmd === 'copy'), 'and it asked for copy: ' + JSON.stringify(copied.log.exec));
  assert.ok(copied.log.exec.some((e) => e.real === true), 'the browser really copied (execCommand returned true), which is what the sentence claims: ' + JSON.stringify(copied.log.exec));
  assert.ok(copied.log.copyEvent >= 1, 'a real copy event reached the document');
  assert.equal(copied.msg, 'Backup copied - paste it anywhere to keep it safe.', 'so the sentence is earned, not guessed');
  assert.equal(copied.dialog, null, 'and no fallback dialog is opened over a copy that worked');

  // Half 2: the fallback refuses too. No claim, and the text goes on screen to copy by hand.
  await arm(false);
  // Clear the line the first half wrote, so a fresh claim would have to be written again.
  await p.evaluate(() => { const m = document.getElementById('libBackupMsg'); if (m) m.textContent = ''; });
  await p.click('#libCopyBackup');
  await p.waitForTimeout(1600);
  const refused = await state();
  assert.ok(refused.log.exec.length >= 1, 'the fallback ran again and its answer was false: ' + JSON.stringify(refused.log.exec));
  assert.ok(refused.log.exec.every((e) => e.answered === false), 'and every attempt was answered false: ' + JSON.stringify(refused.log.exec));
  assert.notEqual(refused.msg, 'Backup copied - paste it anywhere to keep it safe.', 'a refused copy never says the backup was copied');
  assert.ok(refused.dialog, 'a refused copy puts the backup text on screen instead');
  assert.equal(refused.dialog.msg, 'Copy this backup', 'in a dialog that says what it is');
  assert.ok(refused.dialog.inputLength > 100, 'holding the backup itself, not an empty box: ' + refused.dialog.inputLength + ' characters');
  assert.equal(refused.dialog.readOnly, true, 'read-only, so a stray key cannot edit the backup');
  await closeDialog();
});
