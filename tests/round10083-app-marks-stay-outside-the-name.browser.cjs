// Round 10083 (worker 17): the desk's second hazard - a mixed-direction title whose punctuation lands at the wrong edge.
//
// The app wraps a playlist name in its own marks: "name" already has this video, Playing "name". The queue now holds its
// 3 videos, Parked in Watch later: 3 (name)., Locked: "name" - Rename... The question is whether a Hebrew or Arabic name
// drags that mark to the other edge. Measured, it does not: in a left-to-right sentence the app's quote, bracket or full
// stop is a neutral between the name's right-to-left run and the left-to-right text after it, so it resolves left to
// right and stays outside the name - the same with the name isolated and without it, to the pixel.
//
// That is worth pinning, because the answer depends on the shape and not on luck: the moment the mark moves inside the
// name's own run it goes with it. The test proves its own instrument by measuring that case too - the mark written inside
// an isolate must land to the LEFT of the name, and if it ever stops doing that the measurement is no longer measuring.
//
// Names that end in punctuation or begin with a digit are included: they are where a neutral at the name's edge is most
// likely to be pulled in.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const NAME = 'שיר ארוך בעברית';
  const out = await p.evaluate((NAME) => {
    const measure = (s, nameStr, markAt, markLen) => {
      const sp = document.createElement('span');
      sp.dir = 'ltr';
      sp.style.cssText = 'font:16px system-ui;white-space:pre;position:absolute;left:0;top:0;visibility:hidden';
      sp.textContent = s;
      document.body.appendChild(sp);
      const node = sp.firstChild;
      const rect = (a, b) => {
        const rg = document.createRange(); rg.setStart(node, a); rg.setEnd(node, b);
        const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
        if (!rs.length) return null;
        return { left: Math.min(...rs.map((r) => r.left)), right: Math.max(...rs.map((r) => r.right)) };
      };
      const at = s.indexOf(nameStr);
      const res = { name: rect(at, at + nameStr.length), mark: rect(markAt, markAt + markLen) };
      sp.remove();
      return res;
    };
    const cases = [];
    const shapes = [
      ['Playing "<name>". The queue now holds its 3 videos.', 'Playing "', '". The queue now holds its 3 videos.'],
      ['"<name>" already has this video.', '"', '" already has this video.'],
      ['Parked in Watch later: 3 (<name>).', 'Parked in Watch later: 3 (', ').'],
      ['Locked: "<name>" - Rename, Delete and removing videos need it.', 'Locked: "', '" - Rename, Delete and removing videos need it.']
    ];
    for (const [label, pre, post] of shapes) {
      const plain = measure(pre + NAME + post, NAME, pre.length + NAME.length, 1);
      const iso = measure(pre + '\u2068' + NAME + '\u2069' + post, NAME, pre.length + NAME.length + 2, 1);
      cases.push({ label, plain, iso });
    }
    const names = ['שיר ארוך.', 'שיר (remix)', '5 שירים', 'שיר ארוך:'];
    const edges = [];
    for (const nm of names) {
      const pre = 'Playing "', post = '". The queue now holds its 3 videos.';
      edges.push({ nm, r: measure(pre + nm + post, nm, pre.length + nm.length, 1) });
    }
    const control = measure('Playing "\u2068' + NAME + '"\u2069. The queue now holds its 3 videos.', NAME, 'Playing "\u2068'.length + NAME.length, 1);
    return { cases, edges, control };
  }, NAME);

  for (const c of out.cases) {
    for (const [kind, m] of [['plain', c.plain], ['isolated', c.iso]]) {
      assert.ok(m.name && m.mark, c.label + ' (' + kind + '): the browser laid out the name and the mark');
      assert.ok(m.mark.left >= m.name.right - 1, c.label + ' (' + kind + '): the app mark stays to the right of the name; name ' + JSON.stringify(m.name) + ', mark ' + JSON.stringify(m.mark));
    }
  }
  for (const e of out.edges) {
    assert.ok(e.r.name && e.r.mark, JSON.stringify(e.nm) + ': the browser laid out the name and the mark');
    assert.ok(e.r.mark.left >= e.r.name.right - 1, JSON.stringify(e.nm) + ': the mark stays to the right of a name that ends in punctuation or starts with a digit; name ' + JSON.stringify(e.r.name) + ', mark ' + JSON.stringify(e.r.mark));
  }
  assert.ok(out.control.name && out.control.mark, 'the control case laid out');
  assert.ok(out.control.mark.left < out.control.name.right, 'the measurement can see the fault it is looking for: with the mark inside the name isolate it moves left of the name; name ' + JSON.stringify(out.control.name) + ', mark ' + JSON.stringify(out.control.mark));

  console.log('PASS the app own quote, bracket and full stop stay outside a right-to-left name in every shape, and the control shows the measurement can see the fault');
}).catch((e) => { console.error(e); process.exitCode = 1; });
