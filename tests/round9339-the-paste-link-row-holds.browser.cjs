// Round 9339: sc13 "Ctrl+V: paste a video link anywhere on the page".
//
// What is driven here is the app's paste path: a paste event carrying a YouTube link on the page body. The physical
// Ctrl+V chord is not usable in this harness - Chromium does not carry the system clipboard into a synthetic keypress -
// so the event is delivered the way a real paste delivers it, with the link in its clipboardData. The app answers by
// putting the link in the box, loading that video's embed and saying "Pasted link - loading the video".
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const before = await p.evaluate(() => (document.querySelector('iframe[src*="youtube"]') || {}).src || null);
  const after = await p.evaluate(async () => {
    const dt = new DataTransfer();
    dt.setData('text/plain', 'https://www.youtube.com/watch?v=zzzzzzzzzzz');
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 1200));
    return {
      link: document.getElementById('linkInput').value,
      iframe: (document.querySelector('iframe[src*="youtube"]') || {}).src || null,
      note: (() => { const t = document.getElementById('vpToast'); return t && !t.hidden ? t.textContent.trim() : ''; })(),
    };
  });
  assert.equal(before, null, 'no video was loaded before the paste');
  assert.match(after.link, /zzzzzzzzzzz/, 'the pasted link went into the box: ' + after.link);
  assert.match(after.iframe || '', /\/embed\/zzzzzzzzzzz\b/, 'and that video was loaded: ' + after.iframe);
  assert.match(after.note, /Pasted link/i, 'and the app says so: ' + after.note);
  console.log('Round 9339: a pasted link became ' + after.link + ' and loaded ' + after.iframe.split('?')[0] + ' ("' + after.note + '")');
  process.exit(0);
});
