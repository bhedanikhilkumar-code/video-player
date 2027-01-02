// Round 15560 (w19): a floating window the browser refuses says so.
//
// #pipFloatBtn286 opens a Document Picture-in-Picture window. When the browser refuses - a policy, a second request, an
// API that answers and then fails - closePip() put the chip back to "Float on top" and the app said nothing at all: the
// person tapped "Float on top", no window opened, and no word explained it. The chip's own state was honest; the silence
// was the lie.
//
// The refusal is driven for real: documentPictureInPicture is a native getter-only accessor, so a plain assignment is
// silently ignored and a probe that assigns it proves nothing. It is redefined here with defineProperty, and the guard
// asserts the stub installed before it reads a single result.
const test = require('node:test');
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__floatCalls = [];
    Object.defineProperty(window, 'documentPictureInPicture', {
      configurable: true,
      value: {
        requestWindow: function (opts) {
          window.__floatCalls.push(opts || {});
          return Promise.reject(new Error('not allowed'));
        },
      },
    });
    window.__floatStubInstalled = !!(window.documentPictureInPicture
      && window.documentPictureInPicture.requestWindow
      && window.documentPictureInPicture.requestWindow.__isStub !== true);
  });
  await boot();

  const chip = () => p.evaluate(() => {
    const b = document.getElementById('pipFloatBtn286');
    return b ? { text: (b.textContent || '').trim(), pressed: b.getAttribute('aria-pressed'), title: b.title, hidden: !!b.hidden } : null;
  });
  const toastText = () => p.evaluate(() => (document.getElementById('vpToast')?.textContent || '').trim());

  const installed = await p.evaluate(() => !!window.__floatCalls && typeof window.documentPictureInPicture.requestWindow === 'function');
  assert.equal(installed, true, 'premise: the refusal stub is installed, so the click really asks a browser that refuses');

  const before = await chip();
  assert.ok(before, 'premise: the Float chip is in the page');
  assert.equal(before.pressed, 'false', 'premise: the chip does not claim to be floating before it is pressed');

  await p.evaluate(() => document.getElementById('pipFloatBtn286').click());
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!t && /floating window/i.test(t.textContent || '');
  }, null, { timeout: 20000 }).catch(() => {});

  const calls = await p.evaluate(() => window.__floatCalls.length);
  assert.equal(calls, 1, 'the click asked the browser for a floating window, saw ' + calls + ' request(s)');

  const said = await toastText();
  assert.match(said, /This browser would not open the floating window\./,
    'the refusal is said in a sentence a person can read, saw ' + JSON.stringify(said));

  const after = await chip();
  assert.equal(after.pressed, 'false', 'and the chip does not claim to be floating, saw ' + JSON.stringify(after));
  assert.equal(after.title, 'Float on top', 'and its title is the one for a chip that is not floating, saw ' + JSON.stringify(after));
});
