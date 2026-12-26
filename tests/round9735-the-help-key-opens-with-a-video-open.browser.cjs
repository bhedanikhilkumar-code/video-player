// Round 9735 (w2): the sheet's own row said "? : show or hide this list (with no video open)", so a reader with a
// video in front had no reason to try the key. It works there: the only press the sheet stays out of is the local file
// player's, where ? moves to the next sound preset (round 5539, and its own row says so). The parenthetical is gone.
//
// Both halves, because "it opens" alone would pass on a page where nothing was loaded: the key opens the list with a
// link in front, and it still opens it with nothing loaded.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

  const pressHelp = async () => {
    await p.evaluate(() => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '?', shiftKey: true, bubbles: true, cancelable: true }));
    });
    await p.waitForTimeout(600);
    return p.evaluate(() => !!document.getElementById('scHelpOverlay'));
  };
  const closeSheet = async () => {
    await p.evaluate(() => { const c = document.getElementById('scHelpClose'); if (c) c.click(); });
    await p.waitForTimeout(400);
  };

  // nothing loaded
  assert.equal(await pressHelp(), true, 'with nothing loaded, ? opens the list');
  await closeSheet();

  // a link in front
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(2500);
  assert.equal(await pressHelp(), true, 'with a link open, ? opens the list too - which the row no longer denies');
  assert.equal(await pressHelp(), false, 'a second press closes it again');

  const row = await p.evaluate(() => {
    const li = document.getElementById('sc8');
    return li ? li.textContent : '';
  });
  assert.match(row, /show or hide this list/, 'the row still says what the key does');
  assert.doesNotMatch(row, /no video open/, 'the row no longer claims the key needs an empty player');
  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
