// Round 17553 (w13): the icon pass walks every text node in the body and asked closest('script,style,textarea,svg,.vp-ic')
// on each one's parent before it looked at the text - 29,127 calls for one sweep over 7,280 text nodes on the boot page, the
// largest JS cost in the five seconds after __vpMainOk. The answer is only needed for text that holds an icon character, so
// the cheap string test runs first and closest() runs only for the text that passes it.
// This guard holds both halves: an icon typed into the page still becomes an icon, and the pass no longer asks about every
// text node on the page to find out.
//
// Round 17628 (w12): the count was taken AFTER boot - the wrapper went in once the page was up, then a probe paragraph was
// added and 600 ms of counting followed. The boot page's own full-document sweeps never entered the number, so a per-root
// sweep after one small mutation (a handful of asks) looked the same as the old ask-every-node order, and the bound of 200
// only held because the count started late. It read 13382 on one tip, 6691 on the next and 1 in another lane's run, all on
// the same code. The wrapper goes in before boot now (addInitScript) so the count covers the page's own sweeps, and the bound
// is the one round 17611 measured deterministically (<= 2000 against ~270 today).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    window.__cl17553 = 0;
    const oc = Element.prototype.closest;
    Element.prototype.closest = function (s) {
      if (s === 'script,style,textarea,svg,.vp-ic') window.__cl17553++;
      return oc.call(this, s);
    };
  });
  await boot();
  await p.waitForTimeout(2500);
  const one = await p.evaluate(async () => {
    let w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), nodes = 0;
    while (w.nextNode()) nodes++;
    const para = document.createElement('p');
    para.id = 'sweep-probe';
    para.textContent = 'hello \u{1F50E} world';
    document.body.appendChild(para);
    await new Promise((r) => setTimeout(r, 800));
    return { count: window.__cl17553, nodes, icon: !!document.querySelector('#sweep-probe .vp-ic') };
  });
  assert.ok(one.nodes > 1000, 'the page has text to walk (' + one.nodes + ' text nodes)');
  assert.ok(one.icon, 'an icon typed into the page becomes an icon');
  assert.ok(one.count <= 2000, 'the icon pass asks closest about the text that can hold an icon, not every text node '
    + '(asked ' + one.count + ' times over ' + one.nodes + ' text nodes)');
  console.log('PASS the icon pass asks closest ' + one.count + ' times over ' + one.nodes + ' text nodes, and the icon still paints');
});

