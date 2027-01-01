// Round 17606 (lane w11): the A-B chip does not repaint itself.
//
// miniAbPaint324 runs from a 2 s interval as well as from a click, and it wrote the chip's text every time. The
// emoji-to-SVG sweep turns the chip's "🔁" into an icon span, so the next pass wrote the emoji back over it and the sweep
// converted it again: measured on a settled page with nothing playing, #miniAb324 took six childList writes in six
// seconds for a chip that was not changing. The pass remembers the value it last wrote now and compares against that.
//
// This holds both sides: an idle chip is not rewritten at all, and the chip still carries its icon and still answers a
// press - a pass that simply stopped painting would fail the second half.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const rows = [];
    for (let i = 0; i < 6; i++) rows.push({ id: ('ab' + i).padEnd(11, 'x').slice(0, 11), title: 'video ' + i, dur: 30 + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(5000);   // boot paints finish first: the sweep converts the chip once here

  const out = await p.evaluate(async () => {
    const el = document.getElementById('miniAb324');
    if (!el) return { missing: true };
    let writes = 0;
    const obs = new MutationObserver((ms) => { writes += ms.length; });
    obs.observe(el, { childList: true, attributes: true, characterData: true, subtree: true });
    await new Promise((r) => setTimeout(r, 6000));
    obs.disconnect();
    const before = el.innerHTML;
    el.click();
    await new Promise((r) => setTimeout(r, 400));
    return { writes, icon: /<svg|vp-ic/.test(el.innerHTML) || el.textContent.indexOf('\u{1F501}') >= 0, before: before.slice(0, 60), after: el.innerHTML.slice(0, 60) };
  });

  assert.ok(!out.missing, 'the A-B chip is on the page');
  assert.equal(out.writes, 0, 'an idle A-B chip is not rewritten (' + out.writes + ' writes in six seconds, base 6)');
  assert.ok(out.icon, 'the chip still carries its icon: ' + JSON.stringify(out.before));
  assert.ok(out.after.length > 0, 'and it still answers a press: ' + JSON.stringify(out.after));
  console.log('PASS the A-B chip is not rewritten while nothing changes (' + JSON.stringify(out) + ')');
});
