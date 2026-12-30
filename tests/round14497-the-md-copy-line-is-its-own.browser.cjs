// Round NUM (w29): the copy line under the chips belonged to whichever chip spoke last, so the Markdown chip showed the
// speed chip's tip. Measured on the base at 390x780 with the YouTube stub: tap "Share at this speed" (the line reads
// "Copied. Tip: set a speed like 1.5x first, then this chip shares it."), then tap "Copy as Markdown link" - the clipboard
// holds "[Stub video (0:12)](https://youtu.be/dQw4w9WgXcQ?t=12)" and the line still talks about speed. A person reads a
// statement about the wrong thing, next to the chip they just tapped.
//
// Two phases, read on the line the chips write (#shareMsg):
//   after the speed chip   the speed tip is still what it was (this round does not change that chip)
//   after the Markdown chip the line names a Markdown link and says nothing about speed
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');
require('./round538-harness.cjs')(async ({ c, boot, origin }) => {
  const c2 = await c.browser().newContext({ serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  // the catch-all goes FIRST: playwright matches routes in reverse registration order
  await c2.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  await c2.route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: stub.HTML }));
  await c2.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: stub.HTML }));
  const p = await c2.newPage();
  await p.goto(origin + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(3500);
  const read = () => p.evaluate(async () => {
    let clip = '';
    try { clip = await navigator.clipboard.readText(); } catch (e) { clip = 'READ-FAIL'; }
    return { line: (document.getElementById('shareMsg') || {}).textContent || '', clip };
  });

  await p.click('#speedLink409');
  await p.waitForTimeout(400);
  const speed = await read();
  console.log('speed  ' + JSON.stringify(speed));
  assert.ok(/speed/i.test(speed.line), 'the premise: the speed chip says something about speed, got "' + speed.line + '"');

  await p.click('#mdLinkBtn');
  await p.waitForTimeout(400);
  const md = await read();
  console.log('md     ' + JSON.stringify(md));
  assert.ok(/^\[/.test(md.clip), 'the premise: the Markdown chip copied a Markdown link, got "' + md.clip + '"');
  assert.ok(!/speed/i.test(md.line), 'after the Markdown copy the line says nothing about speed, got "' + md.line + '"');
  assert.ok(/markdown/i.test(md.line), 'the line names what was copied - a Markdown link, got "' + md.line + '"');

  await c2.close();
  console.log('PASS the Markdown chip writes its own copy line instead of leaving the speed chip\'s tip in place');
});
