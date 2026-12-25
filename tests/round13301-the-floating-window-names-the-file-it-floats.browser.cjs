// GUARD-BUDGET: 90 s - measured against a 5 s default; it adds a real file, plays it and opens the floating window, waiting
// on the window's own title by state.
// Run: node tests/round13301-the-floating-window-names-the-file-it-floats.browser.cjs
// Round 13301 (lane 13): the floating window reads its title from the picked-file list, and that list is not in the window's
// scope, so a local file that is playing and named on the app's own card was floated as "Float on top" - the float chip's
// own tooltip, shown as if it were the video's name. The app's card holds the name, so the window reads it from there when
// the picked-file list cannot answer.
//
// This guard stays on the local file on purpose: what the window shows once a link takes over from a file is round 13302's
// subject, and mixing it in here would make this round's promise depend on that one.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const NAME = 'Holiday clip.mp4';
  const cardName = () => p.evaluate(() => { const e = document.getElementById('infoTitle'); return e ? (e.textContent || '').trim() : null; });
  const pipTitle = () => p.evaluate(() => {
    const w = documentPictureInPicture.window;
    if (!w) return null;
    const t = w.document.querySelector('.t');
    return t ? (t.textContent || '').trim() : null;
  });

  const vid = fs.readFileSync('./tests/round9377-one-second-silence.mp4');
  await p.locator('#lpFile').setInputFiles({ name: NAME, mimeType: 'video/mp4', buffer: vid });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForTimeout(1200);
  assert.equal(await cardName(), NAME, 'premise: the app card names the file, saw ' + JSON.stringify(await cardName()));

  // Document Picture-in-Picture opens only from a real gesture on a focused page, so bring the page forward and click the
  // app's own float chip rather than calling click() on the element.
  await p.bringToFront();
  await p.locator('#pipFloatBtn286').click({ force: true });
  try {
    await p.waitForFunction(() => { try { return !!documentPictureInPicture.window; } catch (e) { return false; } }, null, { timeout: 20000 });
  } catch (e) {
    const seen = await p.evaluate(() => { try { return documentPictureInPicture.window ? 'open' : 'none'; } catch (err) { return 'err: ' + err.message; } });
    assert.fail('premise: the float chip opens a window, saw ' + seen);
  }

  try {
    await p.waitForFunction((w) => {
      const win = documentPictureInPicture.window;
      const t = win && win.document.querySelector('.t');
      return !!t && (t.textContent || '').trim() === w;
    }, NAME, { timeout: 20000 });
  } catch (e) {
    assert.equal(await pipTitle(), NAME, 'the floating window names the file it is floating, saw ' + JSON.stringify(await pipTitle()));
    throw e;
  }
  await p.evaluate(() => { try { documentPictureInPicture.window.close(); } catch (e) {} });

  console.log('PASS 13301: the floating window names the file it floats, not the float chip label');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13301: ' + e.message); process.exit(1); });
