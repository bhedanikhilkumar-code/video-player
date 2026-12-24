// Round 9371: a library repaint must not register another window 'load' listener. renderLib ran a
// window.addEventListener("load", ...) inside its own body, so every repaint - a language switch, a mark-watched,
// a deleted playlist - left one more listener behind. After the load event has fired those listeners can never run
// again: they are closures held for the life of the page, and the count grew with every repaint. The measurement that
// found it is the long-session probe (round 9370's note): 1,210 window listeners at boot, and +1 for each of six
// language switches, all of them 'load'. The card the listener registers is still registered once - the second
// assertion holds the fix to that, because moving a registration out of a render path is easy and losing it is the
// risk.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.addInitScript(() => {
    window.__loadAdds9371 = 0;
    const ET = EventTarget.prototype, add = ET.addEventListener;
    ET.addEventListener = function (type, fn, opts) {
      if (this === window && type === 'load') window.__loadAdds9371 += 1;
      return add.apply(this, arguments);
    };
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  const before = await p.evaluate(() => window.__loadAdds9371);
  // The repaint is driven through the app's own window.renderLib, which it exposes for exactly this: a language
  // switch would be the person-facing way to cause one, but the language button is broken on main today (round 9370's
  // note), and a pin on this property must not inherit another lane's red.
  for (let i = 0; i < 3; i++) await p.evaluate(() => window.renderLib());
  const after = await p.evaluate(() => window.__loadAdds9371);
  assert.equal(after - before, 0, 'three repaints added ' + (after - before) + ' window load listener(s); a repaint must not register one (before=' + before + ' after=' + after + ')');
  // The registration itself waits 8.2 s after load, so it is waited for rather than assumed: the app's own order
  // check reports the names it holds, which is the registration this listener exists to make.
  await p.waitForFunction(() => (window.__vpWnewOrderCheck3285 ? window.__vpWnewOrderCheck3285().raw : []).indexOf('Mark watched up to here') >= 0, null, { timeout: 25000 });
  const raw = await p.evaluate(() => window.__vpWnewOrderCheck3285().raw);
  assert.equal(raw.filter(n => n === 'Mark watched up to here').length, 1, 'the card still names "Mark watched up to here", once (raw has ' + raw.length + ' names)');
  assert.deepEqual(errors, []);
  console.log('PASS three library repaints register no window load listener, and the card is still registered');
}).catch(e => { console.error(e); process.exitCode = 1; });
