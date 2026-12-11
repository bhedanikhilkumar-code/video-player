/* Round 8117 (w2) - a pin, not a fix. Two documented keys write something a person can see, and
   neither was pinned: "|" loads a subtitle file and "\"" adds a chapter at the current time. Both act
   through a file dialog or a list rather than a toast, so the observable has to be the row each one
   writes - established here by clicking the button by hand first and reading the DOM, not assumed.
   Observables: a chapter is an <li> inside #lpChList (text "0:05 . Chapter 1"), and a loaded subtitle
   file is named in #lpSubMsg.

   The keys reach their buttons: a click listener on #lpChAdd and #lpSubBtn records the key's effect,
   because the file dialog itself cannot be automated. Both keys reach them on the tree as it stands,
   and both rows appear, which is why this is a pin. Proven able to fail: with the "\"" handler's
   click removed in a mutation that was not committed, the chapter assertion goes red. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8117.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8117');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    window.__keyHits = [];
    ['lpChAdd', 'lpSubBtn'].forEach((id) => { const b = document.getElementById(id); if (b) b.addEventListener('click', () => window.__keyHits.push(id)); });
  });
  const press = async (k) => {
    await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(400);
  };
  const chapters = () => p.evaluate(() => [...document.querySelectorAll('#lpChList li')].map((li) => li.textContent.trim()));

  assert.deepEqual(await chapters(), [], 'no chapters to begin with');
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.pause(); v.currentTime = 5.0; });
  await p.waitForTimeout(400);
  await press('"');
  const after = await chapters();
  assert.equal(after.length, 1, 'the " key adds one chapter: ' + JSON.stringify(after));
  assert.match(after[0], /^0:05/, 'and it is at the time the file was parked on: ' + JSON.stringify(after[0]));
  assert.deepEqual(await p.evaluate(() => window.__keyHits), ['lpChAdd'], 'the key reached the add-chapter button');

  // the chapter is reachable: tapping it moves playback to that moment
  await p.evaluate(() => { document.querySelector('#lpVideo').currentTime = 0.5; });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const li = document.querySelector('#lpChList li'); const btn = li && (li.querySelector('button') || li); if (btn) btn.click(); });
  await p.waitForTimeout(600);
  const t = await p.evaluate(() => document.querySelector('#lpVideo').currentTime);
  assert.ok(Math.abs(t - 5.0) < 0.6, 'tapping the chapter jumps playback to it: ' + t);

  // the subtitle key: it opens the picker, and the file handed to that picker is named where the row
  // names a loaded subtitle
  await press('|');
  assert.ok((await p.evaluate(() => window.__keyHits)).includes('lpSubBtn'), 'the | key reached the subtitle button');
  await p.setInputFiles('#lpSubFile', srt);
  await p.waitForTimeout(1000);
  const named = await p.evaluate(() => (document.getElementById('lpSubMsg') || {}).textContent || '');
  assert.match(named, /round8117\.srt/, 'the row names the file the picker was given: ' + JSON.stringify(named));

  console.log('Round 8117 chapter and subtitle keys: " adds a reachable chapter and | loads and names a subtitle file');
});
