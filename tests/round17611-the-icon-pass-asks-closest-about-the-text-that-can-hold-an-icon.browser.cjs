// Round 17611 (w9-notes): the icon pass asks closest about the text that can hold an icon, not every text node.
//
// `sweep()` walked every text node in the body and asked closest('script,style,textarea,svg,.vp-ic') on each one's parent
// before it looked at the text at all. On the boot page that was the largest single JS cost in the five seconds after
// __vpMainOk (139,841 calls measured with a CDP profile). The answer is only needed for text that holds an icon character,
// so the cheap string test runs first and closest() runs only for the text that passes it.
//
// The count is taken from before boot, so it covers the full-document sweeps the page runs on its own: a per-root sweep
// after a small mutation only ever asks a handful of times, which is why counting after a single probe paragraph cannot
// tell the two orders apart.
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
    let nodes = 0;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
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
  assert.deepEqual(errors, []);
  console.log('PASS the icon pass asks closest ' + one.count + ' times over ' + one.nodes + ' text nodes, and the icon still paints');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
