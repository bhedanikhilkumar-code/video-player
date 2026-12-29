// Round 9789 (w2): Ctrl+V on the page said nothing in the two cases where nothing happened.
//
// The sheet's row for Ctrl+V promises "paste a video link anywhere on the page". The page-level paste handler at
// app-1's `document.addEventListener("paste")` returns early twice and both returns are silent: when the pasted text
// holds a link the player cannot use (it plays YouTube only - `parseVideoId` accepts youtube.com, youtu.be and
// youtube-nocookie.com and nothing else), and when the link is the video already playing (`id === curId`). A person
// who pastes a Vimeo link gets the same nothing as a person who pastes a shopping list, and a person who pastes the
// link of the video in front of them gets nothing at all.
//
// The two sentences already exist in the app and are already translated - "That is not a YouTube link. The Downloader
// below can save videos from other sites." (raised as linkError by the Load button) and "That video is already
// playing." (raised by Add to queue) - so this round reuses them rather than writing new copy, and it keeps the third
// case quiet on purpose: text with no link in it is not a refusal, and pasting a paragraph must not raise a note.
const test = require('./round538-harness.cjs');

test(async ({ p, origin, boot }) => {
  const NOTES = {
    notYoutube: 'That is not a YouTube link. The Downloader below can save videos from other sites.',
    already: 'That video is already playing.',
  };
  const CUR = 'dQw4w9WgXcQ';

  // boot with the video already in the player, the way a shared link does - the handler's `id === curId` return is
  // only reachable when something is playing, and the deep link sets curId without needing YouTube to answer.
  await p.goto(origin + '/?url=https://youtu.be/' + CUR + '&cb=9789', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const noteText = () => p.evaluate(() => {
    const el = document.getElementById('vpToast');
    return el && el.classList.contains('show') ? el.textContent.trim() : '';
  });
  const dismiss = async () => {
    await p.evaluate(() => { const el = document.getElementById('vpToast'); if (el && el.classList.contains('show')) el.click(); });
    await p.waitForFunction(() => { const el = document.getElementById('vpToast'); return !el || !el.classList.contains('show'); }, null, { timeout: 8000 });
  };
  // a real paste event, not a filled input: the handler listens on the document and reads clipboardData.
  const paste = (text) => p.evaluate((txt) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', txt);
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    document.body.dispatchEvent(ev);
    return ev.defaultPrevented;
  }, text);

  const seen = [];

  // 1. a link the player cannot play: it says so, and names where that link does work.
  await dismiss();
  await paste('https://vimeo.com/76979871');
  await p.waitForFunction((want) => {
    const el = document.getElementById('vpToast');
    return !!(el && el.classList.contains('show') && el.textContent.includes(want));
  }, 'not a YouTube link', { timeout: 8000 }).catch((e) => { throw new Error('round9789: the note did not say a vimeo link is not a YouTube link, so the wording read below is not the refusal this guard measures: ' + e.message); });
  seen.push(['vimeo link', await noteText()]);

  // 2. the link of the video already on screen: it says the video is already playing.
  await dismiss();
  await paste('https://youtu.be/' + CUR);
  await p.waitForFunction((want) => {
    const el = document.getElementById('vpToast');
    return !!(el && el.classList.contains('show') && el.textContent.includes(want));
  }, 'already playing', { timeout: 8000 }).catch((e) => { throw new Error('round9789: the note did not say the video is already playing, so the wording read below is not the answer this guard measures: ' + e.message); });
  seen.push(['same link', await noteText()]);

  // 3. text with no link in it is not a refusal - pasting a paragraph must stay silent.
  await dismiss();
  await paste('this is a shopping list, not a link');
  await p.waitForTimeout(1200);
  seen.push(['plain text', await noteText()]);

  // 4. a link that carries a moment: the moment has to survive the paste. The canonical youtu.be/ID the handler used
  // to write threw ?t=90 away, so a link that said 1:30 started at 0:00 while the Load button honours the same link.
  await dismiss();
  const notes = [];
  const collect = setInterval(async () => {
    try { const t = await noteText(); if (t && notes[notes.length - 1] !== t) notes.push(t); } catch (e) {}
  }, 200);
  await paste('https://youtu.be/9bZkp7q19f0?t=90');
  await p.waitForTimeout(3000);
  clearInterval(collect);
  const keptInput = await p.evaluate(() => document.getElementById('linkInput').value);
  seen.push(['timed link', keptInput + ' | ' + notes.join(' / ')]);

  const by = Object.fromEntries(seen);
  if (process.env.VP_PASTE_REPORT) console.log('PASTE_NOTES ' + JSON.stringify(by));

  if (!by['vimeo link'].includes('not a YouTube link')) {
    throw new Error('a Vimeo link pasted on the page said nothing: expected the "not a YouTube link" note, got ' + JSON.stringify(by['vimeo link']));
  }
  if (!by['same link'].includes('already playing')) {
    throw new Error('pasting the link of the video already playing said nothing: expected "That video is already playing.", got ' + JSON.stringify(by['same link']));
  }
  if (!by['timed link'].includes('t=90')) {
    throw new Error('the moment inside a pasted link was dropped before the Load button saw it: ' + JSON.stringify(by['timed link']));
  }
  if (!/1:30/.test(by['timed link'])) {
    throw new Error('a pasted link that says 1:30 did not say it would start there: ' + JSON.stringify(by['timed link']));
  }
  if (by['plain text'] !== '') {
    throw new Error('text with no link in it raised a note: ' + JSON.stringify(by['plain text']));
  }
  console.log('PASS both silent pastes say what happened, a pasted moment survives, and plain text stays quiet');
});
