// Round 9425: the What's new card shows a declared order, not whichever script fired last.
//
// 417 announcements run on one page load, each unshifting onto the front of the list, so the top ten was an accident
// of script layout: two loads of the same build showed different rows, and a feature announced at 6.6 s was buried by
// the hundreds that fired after it. An entry now declares the round it came from, the card sorts on that, and an entry
// that declares nothing sorts after every declared one - so the order is the same on every load and nothing reaches
// the top by being announced late.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });

  const openCard = async () => {
    await p.evaluate(() => {
      const ul = document.getElementById('whatsNewList');
      const sec = ul && ul.closest('section');
      const tog = sec && sec.querySelector('.sec-toggle');
      if (tog && sec.classList.contains('sec-collapsed')) tog.click();
    });
    await p.waitForTimeout(900);
  };
  const rows = () => p.evaluate(() => Array.from(document.getElementById('whatsNewList').children)
    .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean));

  // Let every staggered announcement fire before reading, so this is the finished card and not a snapshot mid-burst.
  await p.waitForTimeout(19000);
  await openCard();
  const first = await rows();

  await boot();
  await p.waitForTimeout(19000);
  await openCard();
  const second = await rows();

  assert.equal(first.length, 10, 'the card shows ten rows');
  assert.deepEqual(second, first, 'two loads of the same build show the same ten rows');

  const names = first.map((t) => t.replace(/^New/, '').replace(/→$/, '').trim());
  assert.match(names[0], /^Captions too small/, 'the newest declared entry is first: ' + JSON.stringify(names));
  assert.match(names[1], /^Subtitles not showing/, 'then the next one: ' + JSON.stringify(names));
  assert.match(names[2], /^Copy caption on screen/, 'then the one before it: ' + JSON.stringify(names));

  // An entry that declares nothing must not land on top by arriving late.
  await p.evaluate(() => { window.__vpWnew283('Zzz late arrival with no order', '#lpSubCopy9412'); });
  await p.waitForTimeout(600);
  const after = (await rows()).map((t) => t.replace(/^New/, '').replace(/→$/, '').trim());
  assert.notEqual(after[0], 'Zzz late arrival with no order', 'an undeclared entry does not take the top: ' + JSON.stringify(after));

  // And the fold is still there, holding what did not fit.
  const arch = await p.evaluate(() => {
    const a = document.getElementById('wnewArch475'), l = document.getElementById('wnewArchList475');
    return { hidden: a ? a.hidden : null, rows: l ? l.children.length : 0 };
  });
  assert.equal(arch.hidden, false, 'the earlier-additions fold is shown');
  assert.ok(arch.rows > 0, 'and it holds the rows that did not fit (' + arch.rows + ')');

  console.log('Round 9425: the What\'s new card shows a declared order, the same on every load');
  process.exit(0);
});
