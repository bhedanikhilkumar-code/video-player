// Round 9570 (w2): one video is one video, in the drop toast and in the import panel.
//
// Dropping two links when one of them is already queued adds one video and said "1 videos added to queue". A history
// file with a single video in it said "1 videos found - 1 new in this range". Both counts pick the form that fits.
const assert = require('node:assert/strict');

const stamp = Math.floor(Date.now() / 1000);
const BOOKMARKS = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><A HREF="https://www.youtube.com/watch?v=dQw4w9WgXcQ" ADD_DATE="${stamp}">A video</A>
</DL><p>
`;

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    // one of the two dropped links is already in the queue, so the drop adds exactly one
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [], later: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'Already queued' }], hist: [],
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  // Drop two links, one of which is already queued.
  const dropped = await p.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData('text/uri-list', 'https://youtu.be/dQw4w9WgXcQ\nhttps://youtu.be/aaaaaaaaaaa');
    const ev = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt });
    document.body.dispatchEvent(ev);
    return true;
  });
  assert.ok(dropped);
  await p.waitForTimeout(900);
  const toast = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  assert.ok(/^1 video added to queue/.test(toast), 'one added video reads as one, got "' + toast + '"');

  // A history file with a single video in it.
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: [] })); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => document.getElementById('hxBtn').click());
  await p.waitForTimeout(300);
  await p.setInputFiles('#hxFile', { name: 'bookmarks.html', mimeType: 'text/html', buffer: Buffer.from(BOOKMARKS, 'utf8') });
  await p.waitForFunction(
    () => /video/.test((document.getElementById('hxSum') || {}).textContent || ''),
    null, { timeout: 20000 });
  const sum = await p.evaluate(() => document.getElementById('hxSum').textContent.replace(/\s+/g, ' ').trim());
  assert.ok(/^1 video found - 1 new in this range$/.test(sum), 'one found video reads as one, got "' + sum + '"');

  // Two videos in the file stay plural.
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: [] })); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => document.getElementById('hxBtn').click());
  await p.waitForTimeout(300);
  await p.setInputFiles('#hxFile', {
    name: 'bookmarks.html', mimeType: 'text/html',
    buffer: Buffer.from(BOOKMARKS.replace('</DL><p>', '<DT><A HREF="https://www.youtube.com/watch?v=aaaaaaaaaaa">Another</A>\n</DL><p>'), 'utf8'),
  });
  await p.waitForFunction(
    () => /video/.test((document.getElementById('hxSum') || {}).textContent || ''),
    null, { timeout: 20000 });
  const sum2 = await p.evaluate(() => document.getElementById('hxSum').textContent.replace(/\s+/g, ' ').trim());
  assert.ok(/^2 videos found - 2 new in this range$/.test(sum2), 'two found videos stay plural, got "' + sum2 + '"');

  assert.deepEqual(errors, []);
  console.log('PASS one video reads as one in the drop toast and in the import panel');
}).catch((e) => { console.error(e); process.exitCode = 1; });
