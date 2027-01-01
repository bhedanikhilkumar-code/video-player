// Round 8722: the protection round 6070 built - a selected scope chip must not move itself or its neighbours - is
// about to outlive the code that provides it. Round 6070 reserved each chip's bold width with an inline min-width and
// a measuring pass at boot, because `.chip.active` was font-weight 700 and a bold label is 1-5px wider; worker 4 is
// replacing that bold with a text stroke, so the reservation becomes dead code and will be deleted. This test pins the
// behaviour rather than the mechanism, so it holds before and after the deletion: it reads every chip's box, selects
// one, and reads them again.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 900 });
  await boot();
  const read = () => p.evaluate(() => {
    const wrap = document.getElementById('libScope');
    if (!wrap) return null;
    return [].slice.call(wrap.querySelectorAll('button[data-scope]')).map((c) => {
      const r = c.getBoundingClientRect();
      return { txt: (c.textContent || '').trim(), left: Math.round(r.left * 100) / 100, width: Math.round(r.width * 100) / 100, active: /\bactive\b/.test(c.className) };
    });
  });

  const before = await read();
  assert.ok(before && before.length >= 5, 'the scope row is on the page with its chips, got ' + JSON.stringify(before));
  const target = before.find((c) => !c.active && c.txt === 'Playlists') || before.find((c) => !c.active);
  assert.ok(target, 'a chip that is not selected is there to select, got ' + JSON.stringify(before));

  // Select it the way a person does.
  await p.evaluate((txt) => {
    const wrap = document.getElementById('libScope');
    const chip = [].slice.call(wrap.querySelectorAll('button[data-scope]')).find((c) => (c.textContent || '').trim() === txt);
    if (chip) chip.click();
  }, target.txt);
  await p.waitForTimeout(250);

  const after = await read();
  const moved = [];
  before.forEach((b, i) => {
    const a = after[i];
    if (!a) { moved.push([b.txt, 'missing after the click']); return; }
    if (a.txt !== b.txt) { moved.push([b.txt, 'became ' + a.txt]); return; }
    if (Math.abs(a.left - b.left) > 0.5) moved.push([b.txt, 'left ' + b.left + ' -> ' + a.left]);
    if (Math.abs(a.width - b.width) > 0.5) moved.push([b.txt, 'width ' + b.width + ' -> ' + a.width]);
  });
  console.log('scope chips before: ' + JSON.stringify(before.map((c) => c.txt + ' ' + c.width + 'px @' + c.left)));
  console.log('scope chips after selecting "' + target.txt + '": ' + JSON.stringify(after.map((c) => c.txt + ' ' + c.width + 'px @' + c.left + (c.active ? ' (active)' : ''))));
  console.log('moved: ' + JSON.stringify(moved));
  assert.equal(moved.length, 0, 'selecting a chip moves neither it nor its neighbours, got ' + JSON.stringify(moved));
  const nowActive = after.find((c) => c.active);
  assert.ok(nowActive && nowActive.txt === target.txt, 'the chip that was clicked is the one that reads as selected, got ' + JSON.stringify(after));
});
