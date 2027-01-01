// GUARD-BUDGET: 90 s - measured against a 5 s default; it builds a three-file queue and waits on the player's own name
// for each door (about 1 s each, and the file-end door needs real playback to reach its end).
// Run: node tests/round15008-the-queue-names-the-file-it-opens.browser.cjs
// Round 15008 (w16): the local player steps from one file to the next - a pick, the dock's Next chip, the card's Next
// chip, a queue row, the end of a file - and nothing said which file was playing. The tab title stayed the page's own
// "HD Video Player", the dock's line kept the empty prompt, and the card's live line only counted files ("File 2 of 3").
// A write trace showed the dock's own name for the file was written into #infoTitle and wiped 340 ms later, because its
// gate read the shared seek bar's length as "a link has taken the dock".
//
// The dock's own Next chip is not one of these doors: #miniNext presses #nextBtn, which is the link queue's Next and
// does nothing to a local file queue (measured on this tree: the file stayed on screen and the queue toast read
// "The queue is empty."). That is its own defect, not this round's.
//
// The guard drives a real three-file queue through four doors and the close, and holds three surfaces at each step: the
// tab title names the file by its display name, the dock's own line names the full file, and the live region says it
// once. The file that was playing is gone from all three.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });
  const display = (name) => name.replace(/\.mp4$/i, '');

  const read = () => p.evaluate(() => {
    const txt = (id) => { const e = document.getElementById(id); return e ? String(e.textContent || '').trim() : null; };
    const v = document.getElementById('lpVideo');
    return { file: v && v.dataset ? v.dataset.fileName276 || '' : '', title: document.title, live: txt('lpNowName5512'), dockLine: txt('phText'), mini: txt('miniTitleTxt') };
  });
  const waitName = (name) => p.waitForFunction((x) => {
    const v = document.getElementById('lpVideo');
    return !!(v && v.dataset && v.dataset.fileName276 === x);
  }, name, { timeout: 20000 }).catch((e) => {
    throw new Error('round15008: the player never opened ' + name + ', so what the title says below is not about that file: ' + e.message);
  });
  const named = async (name, door) => {
    await waitName(name);
    await p.waitForTimeout(350);
    const r = await read();
    assert.equal(r.file, name, 'premise: ' + name + ' is the file open after ' + door + ', got "' + r.file + '"');
    assert.equal(r.title, display(name) + ' - HD Video Player', 'after ' + door + ' the tab title names ' + display(name) + ', got "' + r.title + '"');
    assert.notEqual(r.live, null, 'the local card carries the live region the announcement goes in');
    assert.equal(r.live, 'Now playing: ' + name, 'after ' + door + ' the live region says ' + name + ' is playing, got "' + r.live + '"');
    assert.equal(r.live.split(name).length - 1, 1, 'the live region names ' + name + ' once, not the queue, got "' + r.live + '"');
    assert.ok(r.dockLine && r.dockLine.indexOf(name) >= 0, 'the dock line names the full file ' + name + ' after ' + door + ', got "' + r.dockLine + '"');
    assert.equal(r.mini, name, 'the dock title names the file ' + name + ' after ' + door + ', got "' + r.mini + '"');
    return r;
  };

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('one.mp4'), mk('two.mp4'), mk('three.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });

  // 1. the pick opens the first file
  await named('one.mp4', 'the pick opens the first file');

  // 2. the card's Next chip
  await p.evaluate(() => document.getElementById('lpNext').click());
  await named('two.mp4', 'the card Next chip');

  // 3. the card's Next chip again - the file before it leaves every surface
  await p.evaluate(() => document.getElementById('lpNext').click());
  const three = await named('three.mp4', 'the card Next chip again');
  assert.ok(three.title.indexOf(display('two.mp4')) < 0, 'the file that just finished is gone from the tab title, got "' + three.title + '"');
  assert.ok(three.live.indexOf('two.mp4') < 0, 'and gone from the live region, got "' + three.live + '"');

  // 4. a queue row
  await p.evaluate(() => {
    const li = document.getElementById('lpQueue').querySelectorAll('li')[0];
    const b = li && li.querySelector('button');
    if (!b) throw new Error('the first queue row has no button to press');
    b.click();
  });
  const back = await named('one.mp4', 'a queue row');
  assert.ok(back.title.indexOf(display('three.mp4')) < 0, 'the file that just finished is gone from the tab title, got "' + back.title + '"');

  // 5. the file reaches its end: the queue moves on by itself
  const playing = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    if (v.paused) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
    v.currentTime = Math.max(0, (v.duration || 1) - 0.4);
    return !v.paused;
  });
  assert.ok(playing, 'premise: the file is playing, so it can reach its end and the queue can move on');
  await named('two.mp4', 'the file reaching its end');

  // 6. closing the files gives every surface back to what it said before any file was opened
  await p.evaluate(() => document.getElementById('lpClose').click());
  await p.waitForTimeout(500);
  const closed = await read();
  assert.equal(closed.title, 'HD Video Player', 'closing the files gives the tab its own title back, got "' + closed.title + '"');
  assert.equal(closed.live, '', 'and the live region no longer names a file, got "' + closed.live + '"');
  assert.ok((closed.dockLine || '').indexOf('two.mp4') < 0, 'and the dock line no longer names the file, got "' + closed.dockLine + '"');

  console.log('PASS round15008: every door into the local queue names the file it opens - tab title, dock line and one live-region announcement - and the old file leaves all three');
});
