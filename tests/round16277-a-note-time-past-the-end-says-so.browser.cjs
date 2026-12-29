// GUARD-BUDGET: 90 s
// Round 16277: a note's time button promises to jump to that time ("Times like 1:23 in
// your note become buttons that jump there"), but a note written for a longer edit keeps
// a time this video never reaches. Measured on the base with a 100 s video and a note
// timed 9:00: the button jumped the player to the end and said nothing, so the press
// looked like it worked and landed somewhere else.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', (r) => r.fulfill({
    status: 200,
    contentType: 'text/html',
    body: `<script>var T=5,D=100;function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=200)clearInterval(iv);},300);</script>`,
  }));
  await p.evaluate((id) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [id]: '[0:10] start\n[9:00] late line\n' }));
  }, ID);
  await boot();
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(1200);

  const read = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }, sel);
  const seek = () => p.evaluate(() => Number((document.getElementById('seek') || {}).value));
  const max = await p.evaluate(() => Number((document.getElementById('seek') || {}).max));
  assert.equal(max, 100, 'the fixture video is 100 s, got: ' + max);
  assert.ok((await read('#noteTimes')).indexOf('9:00') >= 0, 'the note keeps its 9:00 button, got: ' + JSON.stringify(await read('#noteTimes')));
  const before = await seek();

  await p.evaluate(() => {
    const box = document.getElementById('noteTimes');
    const btns = Array.from(box.querySelectorAll('button, a, [data-t]'));
    const b = btns.filter((x) => (x.textContent || '').indexOf('9:00') >= 0)[0] || btns[btns.length - 1];
    b.click();
  });
  await p.waitForTimeout(1200);

  const said = ((await read('#noteStatus')) + ' ' + (await read('#vpToast'))).trim();
  assert.ok(/past the end/i.test(said), 'the press says the time is past the end, got: ' + JSON.stringify(said.slice(0, 140)));
  const after = await seek();
  assert.ok(after <= before + 1, 'and the player did not jump to the end instead, before=' + before + ' after=' + after);

  // The working case still works: a time this video reaches still jumps there.
  await p.evaluate(() => {
    const box = document.getElementById('noteTimes');
    const b = Array.from(box.querySelectorAll('button, a, [data-t]')).filter((x) => (x.textContent || '').indexOf('0:10') >= 0)[0];
    if (b) b.click();
  });
  await p.waitForTimeout(1200);
  const moved = await seek();
  assert.ok(Math.abs(moved - 10) <= 2, 'a time this video reaches still jumps there, got: ' + moved);

  assert.deepEqual(errors, []);
  console.log('PASS round 16277: a note time past the end says so, and a reachable one still jumps');
}).catch((e) => { console.error('FAIL: ' + String((e && e.message) || e)); process.exitCode = 1; });
