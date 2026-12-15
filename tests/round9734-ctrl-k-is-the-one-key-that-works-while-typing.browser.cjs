// Round 9734 (w2): the shortcut sheet's note promised that every key stays quiet while you are typing in a text box.
// One does not: Ctrl + K opens the feature finder from anywhere, including from inside a box, and the note said
// nothing about it. The sheet names the exception now, and this pins both halves of what it says - so a future change
// that makes Ctrl + K quiet while typing (or that stops it working there) has to bring the note with it.
//
// Both directions, measured with a video open. The first version of this test ran on the boot page, where a plain M has
// nothing to mute and "the key stays quiet" passed for the wrong reason: the collector could not see the thing it was
// claiming was unchanged. With the fake player loaded, the app has a mute command to send, so the quiet half is a real
// negative control - and the test reads what the app sent, not a toast.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(2500);

  const pressInBox = async (init) => {
    await p.evaluate((opts) => {
      const box = document.getElementById('linkInput');
      box.focus();
      box.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, opts)));
    }, init);
    await p.waitForTimeout(600);
  };
  const sent = async () => (await fake.commands(p)).map((c) => c.func + ':' + JSON.stringify(c.args));

  // A video is really in front of the page before anything is claimed about it.
  assert.ok((await fake.commands(p)).length > 0, 'the fake player has heard from the app, so a command can be measured');

  // Ctrl + K from inside the box: the one key the note now names.
  await pressInBox({ key: 'k', ctrlKey: true });
  const finder = await p.evaluate(() => ({
    open: !!document.getElementById('vpPal'),
    focusLeftBox: document.activeElement !== document.getElementById('linkInput')
  }));
  assert.equal(finder.open, true, 'Ctrl + K opens the feature finder while a text box has the focus');
  assert.equal(finder.focusLeftBox, true, 'the finder takes the focus out of the box, which is what the note warns about');
  await p.evaluate(() => { const c = document.getElementById('vpPalClose'); if (c) c.click(); });
  await p.waitForTimeout(400);

  // A plain key from the same focused box: nothing may reach the player. Without the app's typing guard this press
  // sends mute, so this half fails on a page that lost the guard.
  await fake.clear(p);
  await pressInBox({ key: 'm' });
  const heard = await sent();
  assert.deepEqual(heard.filter((s) => /^mute|^unMute/.test(s)), [], 'a plain M does stay quiet while a text box has the focus');

  // And the same key with nothing focused still works, so the guard is about the box and not about the key.
  await fake.clear(p);
  await p.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true, cancelable: true })));
  await p.waitForTimeout(500);
  assert.deepEqual((await sent()).filter((s) => /^mute|^unMute/.test(s)), ['mute:[]'], 'M still mutes when no text box has the focus');

  const noteText = await p.evaluate(() => { const n = document.getElementById('scNote'); return n ? n.textContent : ''; });
  assert.match(noteText, /Ctrl \+ K/, 'the sheet note names the one key that does not stay quiet');
  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
