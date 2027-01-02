// Round 9120: a checkbox row is 44px tall by default, not only with the bigger-target setting on.
// The hit-area sweep at 360x640 and 320x568 found nine controls under the floor and every one was a checkbox whose
// label is the real target: clipAudio277, clipMerge586, rcAttach261, rvOnly261, hoTimes263, hoJoin263,
// mediaQueueAuto347 at 30px tall, smUnfinished262 at 33 and czAttach262 at 42. They were already 126 to 264px wide.
// This measures the label's own box and its right edge at both widths, and checks that growing the row pushed nothing
// out of the screen in the row it sits in.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const IDS = ['clipAudio277', 'clipMerge586', 'rcAttach261', 'rvOnly261', 'hoTimes263', 'hoJoin263', 'mediaQueueAuto347', 'smUnfinished262', 'czAttach262'];
  const rows = [];
  for (const [w, h] of [[360, 640], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(origin + '/?cb=9120', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(800);
    const out = await p.evaluate((IDS) => {
      return IDS.map((id) => {
        const el = document.getElementById(id);
        if (!el) return { id, missing: true };
        const label = (el.labels && el.labels[0]) || el.closest('label');
        if (!label) return { id, noLabel: true };
        const r = label.getBoundingClientRect();
        const parent = label.parentElement;
        const sibs = parent ? [...parent.children].filter((s) => s !== label).map((s) => { const q = s.getBoundingClientRect(); return { tag: s.tagName, left: Math.round(q.left), right: Math.round(q.right) }; }) : [];
        const outside = sibs.filter((s) => s.right > innerWidth + 0.5 || s.left < -0.5);
        return { id, h: Math.round(r.height * 10) / 10, w: Math.round(r.width * 10) / 10,
          left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10, vw: innerWidth, outside };
      });
    }, IDS);
    for (const d of out) {
      assert.ok(!d.missing, d.id + ': still on the page at ' + w + 'px');
      assert.ok(!d.noLabel, d.id + ': is still wrapped in a label at ' + w + 'px');
      assert.ok(d.h >= 44, d.id + ': its label row clears the 44px tap floor at ' + w + 'px (' + d.w + 'x' + d.h + ')');
      assert.ok(d.left >= -0.5 && d.right <= d.vw + 0.5, d.id + ': the row stays inside the ' + w + 'px screen (' + d.left + '..' + d.right + ' of ' + d.vw + ')');
      assert.deepEqual(d.outside, [], d.id + ': nothing else in its row was pushed out at ' + w + 'px (' + JSON.stringify(d.outside) + ')');
      rows.push(w + ': ' + d.id + ' ' + d.w + 'x' + d.h + ' at ' + d.left + '..' + d.right);
    }
  }
  console.log('PASS nine checkbox rows clear 44px at 360 and 320 and nothing in their rows was pushed out\n  ' + rows.join('\n  '));
}).catch((e) => { console.error(e); process.exitCode = 1; });
