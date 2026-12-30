// Round 9335: five more link-open rows of the sheet, driven on the stubbed embed (tests/youtube-stub-9332.cjs).
//
//   sc11 "S with a link open: save this moment"
//   sc23 "I with a link open: copy the video title and link, ready to paste in a chat"
//   sc27 "O with a link open: open the playing video on YouTube at the same second"
//   sc25 "E with a link open: add the playing video to the end of the queue"
//   sc10 "T with a link open: cinema mode on / off"
//
// Two surfaces are read the way a person meets them: S opens the app's own name dialog (#vpAskBg), so the test types a
// name and presses its OK, and the moment then has to appear in the list with the moment's own time. O is read from
// the tab it asks the browser to open, E from the note that counts the queue, T from the cinema chip's pressed state.
//
// Order matters in this group: cinema mode swallows the later keys' notes, so T is last and each row is set up on its
// own rather than pressed in a run.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__opened = [];
    window.open = (u) => { window.__opened.push(String(u)); return null; };
  });
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const li = document.getElementById('linkInput');
    li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p);
  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(800);
  };
  const read = () => p.evaluate(() => ({
    marks: (document.getElementById('markList') || {}).textContent.replace(/\s+/g, ' ').trim(),
    note: (() => { const t = document.getElementById('vpToast'); return t && !t.hidden ? t.textContent.trim() : ''; })(),
    cinema: document.getElementById('cinemaBtn') ? document.getElementById('cinemaBtn').getAttribute('aria-pressed') : null,
    opened: window.__opened.slice(),
  }));

  const start = await read();
  assert.match(start.marks, /No moments saved/, 'no moments before the key: ' + start.marks);

  // sc11 "S with a link open: save this moment"
  await press('s');
  const asked = await p.evaluate(() => !!document.getElementById('vpAskBg'));
  assert.equal(asked, true, 'S asks for a name for the moment');
  const typed = await p.evaluate(() => {
    const i = document.querySelector('.vp-ask-in');
    if (!i) return false;
    i.value = 'Moment one';
    const btns = [...document.querySelectorAll('#vpAskBg button')];
    const ok = btns[btns.length - 1];
    if (ok) ok.click();
    return true;
  });
  assert.equal(typed, true, 'the name dialog has an input and an OK');
  await p.waitForTimeout(800);
  const saved = await read();
  assert.match(saved.marks, /Moment one/, 'the moment is in the list under its name: ' + saved.marks);
  assert.match(saved.marks, /0:13/, 'and carries the moment\'s own time: ' + saved.marks);
  assert.match(saved.note, /Moment saved/i, 'and says so: ' + saved.note);

  // sc27 "O with a link open: open the playing video on YouTube at the same second"
  const openedBefore = (await read()).opened.length;
  await press('o');
  const opened = await read();
  assert.equal(opened.opened.length, openedBefore + 1, 'O opened one tab');
  const url = opened.opened[opened.opened.length - 1];
  assert.match(url, /youtube\.com\/watch\?v=dQw4w9WgXcQ/, 'the tab is the playing video: ' + url);
  assert.match(url, /[?&]t=13s?\b/, 'and starts at the second the video is at: ' + url);

  // sc23 "I with a link open: copy the video title and link"
  // The note queue shows one note at a time and the queue's Undo note stays up for seconds, so the note is polled
  // until it changes rather than read once.
  await press('i');
  let copied = await read();
  for (let i = 0; i < 10 && !/title and link/i.test(copied.note); i++) {
    await p.waitForTimeout(700);
    copied = await read();
  }
  assert.match(copied.note, /title and link copied/i, 'I copies the title and the link: ' + copied.note);

  // sc25 "E with a link open: add the playing video to the end of the queue"
  await press('e');
  const queued = await read();
  assert.match(queued.note, /1 in the queue/i, 'E puts the video in the queue and counts it: ' + queued.note);

  // sc10 "T with a link open: cinema mode on / off"
  assert.equal(copied.cinema, 'false', 'cinema mode starts off');
  await press('t');
  const cinema = await read();
  assert.equal(cinema.cinema, 'true', 'T turns cinema mode on');
  await press('t');
  const cinemaOff = await read();
  assert.equal(cinemaOff.cinema, 'false', 'T turns it off again');

  console.log('Round 9335: S saved "' + saved.marks.slice(0, 22) + '", O opened ' + url + ', E said "' + queued.note.split('Undo')[0].trim() + '", I said "' + copied.note + '", T flipped cinema on and off');
  process.exit(0);
});
