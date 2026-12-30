// Round 13019 (w2): the two sentences whose rows were registered by the path that says them answer cold.
//
// "Removed from the queue." (app-2, the download queue) and "This file was picked from your device, so it cannot be
// reopened after a reload. Pick {f} again to carry on." (app-3, the reload-dropped-a-device-file note) both carried their
// Hindi and Gujarati rows only inside the function that raises them, assigned immediately before the T() call - app-2's
// comment says a top-level assign there threw "TR_MSG is not defined" on load. So the dictionary held neither sentence
// until that path ran, and a cold T(key) - which is what tests/round10380 does for every literal in the page - read the
// English key back in both languages. The person was fine (each sentence has one call site, after its own registration);
// a second caller from any other path would have shown English while 10380 stayed green.
//
// The rows live in app-1's TR_MSG now, so the dictionary is complete at load. The words are written out here rather than
// read back out of the dictionary the page under test also reads.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const A = 'Removed from the queue.';
  const B = 'This file was picked from your device, so it cannot be reopened after a reload. Pick {f} again to carry on.';
  const HI = {
    A: '\u0915\u0924\u093e\u0930 \u0938\u0947 \u0939\u091f\u093e\u092f\u093e \u0917\u092f\u093e.',
    B: '\u092f\u0939 \u092b\u093c\u093e\u0907\u0932 \u0906\u092a\u0915\u0947 \u0921\u093f\u0935\u093e\u0907\u0938 \u0938\u0947 \u091a\u0941\u0928\u0940 \u0917\u0908 \u0925\u0940, \u0907\u0938\u0932\u093f\u090f \u0930\u0940\u0932\u094b\u0921 \u0915\u0947 \u092c\u093e\u0926 \u0907\u0938\u0947 \u092b\u093f\u0930 \u0928\u0939\u0940\u0902 \u0916\u094b\u0932\u093e \u091c\u093e \u0938\u0915\u0924\u093e. \u0906\u0917\u0947 \u092c\u0922\u093c\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f {f} \u092b\u093f\u0930 \u0938\u0947 \u091a\u0941\u0928\u0947\u0902.',
  };
  const GU = {
    A: '\u0a95\u0aa4\u0abe\u0ab0\u0aae\u0abe\u0a82\u0aa5\u0ac0 \u0a95\u0abe\u0aa2\u0ac0 \u0aa8\u0abe\u0a96\u0acd\u0aaf\u0ac1\u0a82.',
    B: '\u0a86 \u0aab\u0abe\u0a87\u0ab2 \u0aa4\u0aae\u0abe\u0ab0\u0abe \u0aa1\u0abf\u0ab5\u0abe\u0a87\u0ab8\u0aae\u0abe\u0a82\u0aa5\u0ac0 \u0aaa\u0ab8\u0a82\u0aa6 \u0a95\u0ab0\u0ac0 \u0ab9\u0aa4\u0ac0, \u0a8f\u0a9f\u0ab2\u0ac7 \u0ab0\u0ac0\u0ab2\u0acb\u0aa1 \u0aaa\u0a9b\u0ac0 \u0aa4\u0ac7 \u0aab\u0ab0\u0ac0 \u0a96\u0ac2\u0ab2\u0ac0 \u0ab6\u0a95\u0aa4\u0ac0 \u0aa8\u0aa5\u0ac0. \u0a86\u0a97\u0ab3 \u0ab5\u0aa7\u0abe\u0ab0\u0ab5\u0abe {f} \u0aab\u0ab0\u0ac0 \u0aaa\u0ab8\u0a82\u0aa6 \u0a95\u0ab0\u0acb.',
  };
  const SENTINEL = 'w2 sentinel - no row carries this sentence';

  const read = () => p.evaluate(({ a, b, s }) => ({
    lang: document.documentElement.lang,
    a: window.T(a),
    b: window.T(b),
    s: window.T(s),
  }), { a: A, b: B, s: SENTINEL });

  const switchTo = async (lg) => {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
  };

  const en = await read();
  assert.equal(en.s, SENTINEL, 'a sentence no row carries comes back as itself: ' + JSON.stringify(en));

  await switchTo('hi');
  const hi = await read();
  assert.equal(hi.s, SENTINEL, 'and still does in Hindi: ' + JSON.stringify(hi));
  assert.equal(hi.a, HI.A, 'the queue removal answers in Hindi before anything has raised it: ' + JSON.stringify(hi));
  assert.equal(hi.b, HI.B, 'and so does the device-file note: ' + JSON.stringify(hi));

  await switchTo('gu');
  const gu = await read();
  assert.equal(gu.a, GU.A, 'the queue removal answers in Gujarati before anything has raised it: ' + JSON.stringify(gu));
  assert.equal(gu.b, GU.B, 'and so does the device-file note: ' + JSON.stringify(gu));

  console.log('PASS both sentences answer cold in Hindi and Gujarati');
}).catch(e => { console.error('FAIL ' + e.message); process.exit(1); });
