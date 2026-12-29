// Round 8211: the search line said when the captions were off, but only when the search ran.
//
// Hiding the captions with the chip beside the row left "1 match - Enter jumps to the next one" sitting
// over a blank screen until the person retyped the word - a line describing a state that had changed
// under it. The chip now tells the line to rewrite itself, and the C key comes through the same chip,
// so the key gets the same answer.
// Mutation check: drop the refresh call from the chip and this pin goes red at the first "off" read.
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(1200);
  const line = () => p.evaluate(() => (document.getElementById('lpSubSearchMsg') || {}).textContent || '');
  const hidden = () => p.evaluate(() => !!(window.__vpSubHidden5957 && window.__vpSubHidden5957()));

  await p.evaluate(() => { const q = document.getElementById('lpSubSearchQ'); q.value = 'आँकड़े'; q.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(500);
  const typed = await line();
  assert.match(typed, /1 match/, 'the search counts the match: ' + JSON.stringify(typed));
  assert.ok(!/Subtitles off/.test(typed), 'captions on screen, nothing to explain: ' + JSON.stringify(typed));

  await p.evaluate(() => document.getElementById('lpSubOff').click());
  await p.waitForTimeout(500);
  assert.ok(await hidden(), 'the chip hid the captions');
  const off = await line();
  assert.match(off, /Subtitles off/, 'the line follows the captions without retyping: ' + JSON.stringify(off));
  assert.match(off, /1 match/, 'and keeps the count it already had: ' + JSON.stringify(off));

  await p.evaluate(() => document.getElementById('lpSubOff').click());
  await p.waitForTimeout(500);
  assert.ok(!(await hidden()), 'the chip brought them back');
  const on = await line();
  assert.ok(!/Subtitles off/.test(on), 'and the note goes with them: ' + JSON.stringify(on));

  assert.deepEqual(errors, []);
  console.log('PASS the subtitle search line follows the captions on and off, without retyping');
}).catch((e) => { console.error(e); process.exitCode = 1; });
