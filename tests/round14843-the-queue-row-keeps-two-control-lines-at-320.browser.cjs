// Guard: the queue row at 320 wide keeps two control lines, leaves no chip alone, and keeps its age label on the row.
// Round 14843 pins the layout round 14833 landed, so the next change to the row cannot quietly undo it.
// Run with: node tests/round14843-the-queue-row-keeps-two-control-lines-at-320.browser.cjs
// GUARD-BUDGET 150
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const A = 'pppppppppp1';
  const lib = { favs: [], queue: [{ id: A, title: 'A rather long video title that keeps going for a while' }], hist: [], later: [], playlists: [] };
  const read = (id) => p.evaluate((vid) => {
    const li = document.querySelector('#queueList li.lib-item[data-vid="' + vid + '"]');
    if (!li) return null;
    const row = li.getBoundingClientRect();
    const parts = [...li.children].filter((c) => c.getBoundingClientRect().height > 0);
    const byTop = {};
    parts.forEach((c) => {
      const top = Math.round(c.getBoundingClientRect().top);
      (byTop[top] = byTop[top] || []).push({ cls: (c.className || '').toString().split(' ')[0], w: Math.round(c.getBoundingClientRect().width) });
    });
    const tops = Object.keys(byTop).map(Number).sort((a, b) => a - b);
    const age = li.querySelector('.later-age');
    const ageBox = age ? age.getBoundingClientRect() : null;
    return {
      lines: tops.map((t) => byTop[t].map((c) => c.cls)),
      header: byTop[tops[0]].map((c) => c.cls),
      ageText: age ? age.textContent.trim() : null,
      ageVisible: !!(ageBox && ageBox.width > 0 && ageBox.height > 0),
      ageInsideRow: !!(ageBox && ageBox.right <= row.right + 0.5 && ageBox.left >= row.left - 0.5),
    };
  }, id);

  await p.setViewportSize({ width: 390, height: 900 });
  await p.goto(origin + '/?cb=pp1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 })); localStorage.removeItem('vp-resume.v1'); }, lib);
  await p.goto(origin + '/?cb=pp2', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1600);

  await p.setViewportSize({ width: 320, height: 900 });
  await p.waitForTimeout(350);
  const narrow = await read(A);
  assert.ok(narrow, 'the queue row is on the page at 320px');
  assert.deepEqual(narrow.header, ['lib-open'], 'the row opens with its title line: ' + JSON.stringify(narrow.lines));
  const control = narrow.lines.slice(1).filter((l) => !(l.length === 1 && l[0] === 'later-age'));
  assert.equal(control.length, 2, 'at 320px the controls take two lines, not ' + control.length + ': ' + JSON.stringify(narrow.lines));
  const lonely = control.filter((l) => l.length === 1 && l[0] === 'chip');
  assert.equal(lonely.length, 0, 'at 320px no control line holds a single chip: ' + JSON.stringify(narrow.lines));
  assert.ok(narrow.ageVisible, 'the age label is visible at 320px: ' + JSON.stringify(narrow.ageText));
  assert.ok(narrow.ageInsideRow, 'the age label sits inside the row at 320px');
  assert.ok(/^\D*\d/.test(narrow.ageText || ''), 'the age label carries a time: ' + JSON.stringify(narrow.ageText));

  await p.setViewportSize({ width: 390, height: 900 });
  await p.waitForTimeout(350);
  const wide = await read(A);
  const chipLine = wide.lines.find((l) => l.filter((c) => c === 'chip').length >= 4);
  assert.ok(chipLine, 'at 390px the five chips still share one line: ' + JSON.stringify(wide.lines));

  console.log('ok - the 320px row: ' + JSON.stringify({ narrow: narrow.lines, age: narrow.ageText, wide: wide.lines }));
});
