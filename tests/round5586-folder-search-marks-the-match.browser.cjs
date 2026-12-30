// The folder filter hid the folders that did not match but left the matched run plain inside a
// long path, unlike every other search in the app. The matched run is now marked, inline, and
// the chip keeps its size. Round 5586.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const dir = '/tmp/vp5586/Physics';
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync('/tmp/vp5586/Maths', { recursive: true });
  fs.writeFileSync(dir + '/lecture1.mp4', '');
  fs.writeFileSync(dir + '/lecture2.mp4', '');
  fs.writeFileSync('/tmp/vp5586/Maths/notes.mp3', '');

  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })));
  await boot();
  await p.waitForTimeout(500);
  await p.setInputFiles('#folderInput276', '/tmp/vp5586');
  await p.waitForTimeout(700);

  const state = () => p.evaluate(() => {
    const ul = document.getElementById('folderList276');
    const rows = [...ul.querySelectorAll('li')];
    return {
      folders: rows.filter(li => li.querySelector('button')).map(li => li.querySelector('button').textContent.trim()),
      marks: rows.filter(li => li.querySelector('button')).map(li => [...li.querySelectorAll('.lshl5558')].map(m => m.textContent)),
      inline: rows.every(li => [...li.querySelectorAll('.lshl5558')].every(m => getComputedStyle(m).display === 'inline')),
      heights: rows.filter(li => li.querySelector('button')).map(li => Math.round(li.getBoundingClientRect().height)),
      plain: rows.filter(li => !li.querySelector('button')).map(li => li.textContent.trim())
    };
  });
  // the box lives inside a <details> that starts closed; open it, then drive the same input
  // event the user's typing fires
  await p.evaluate(() => {
    const inp = document.getElementById('folderSearch276');
    const d = inp && inp.closest('details');
    if (d) d.open = true;
  });
  await p.waitForTimeout(300);
  const type = async (v) => {
    await p.evaluate((val) => {
      const inp = document.getElementById('folderSearch276');
      inp.value = val;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }, v);
    await p.waitForTimeout(450);
  };

  const all = await state();
  assert.equal(all.folders.length, 3, 'all three folders are listed (' + JSON.stringify(all) + ')');
  assert.deepEqual(all.marks.flat(), [], 'no marks before filtering');

  await type('phys');
  const one = await state();
  assert.equal(one.folders.length, 1, 'only the matching folder shows (' + JSON.stringify(one) + ')');
  assert.ok(one.folders[0].startsWith('vp5586/Physics'), 'and it is the right one (' + one.folders[0] + ')');
  assert.deepEqual(one.marks[0], ['Phys'], 'the matched run inside the path is marked');
  assert.ok(one.inline, 'the mark stays inline so it hugs the text');
  assert.deepEqual(one.heights, [all.heights[2]], 'the chip keeps its height when the mark appears');

  await type('zzzz');
  const none = await state();
  assert.equal(none.folders.length, 0, 'no folder for a word that is not there');
  assert.deepEqual(none.plain, ['No matching folders.'], 'and the list says so');

  await type('');
  const cleared = await state();
  assert.equal(cleared.folders.length, 3, 'clearing the filter brings every folder back');
  assert.deepEqual(cleared.marks.flat(), [], 'and the marks are gone');

  assert.deepEqual(errors, []);
  console.log('PASS folder search marks the run it matched');
});
