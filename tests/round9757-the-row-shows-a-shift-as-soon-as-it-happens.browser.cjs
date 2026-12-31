// Round 9757 (w2): paint() only rewrites this row's line when the sentence is missing or belongs to another video, so
// the half-second nudge chips left the row describing the file as it was before the shift - "Subtitles loaded: x.srt
// (3 lines)" with no shift on it - until the reader reselected the video. The reset chip already cleared that cache;
// the two nudge chips do now.
//
// Three moments in one run: no shift before, the shift named immediately after two nudges with no video switch, and the
// note gone after reset. The overlay at 1.2 s is the second half of the claim - a note that appeared while the cues did
// not move would be a label with nothing behind it.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
const path = require('node:path');

const fixture = path.join(__dirname, 'round9748-past-the-end.srt');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(2500);
  await p.locator('#subFile314').setInputFiles(fixture);
  await p.waitForTimeout(1000);

  const frame = fake.playerFrame(p);
  const at = async (t) => {
    await frame.evaluate((tt) => window.parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { currentTime: tt, duration: 600, playerState: 1 } }), '*'), t);
    await p.waitForTimeout(600);
    return p.evaluate(() => {
      const o = document.getElementById('subOv314');
      return o ? (o.hidden ? '' : o.textContent.replace(/\s+/g, ' ').trim()) : '';
    });
  };
  const row = () => p.evaluate(() => (document.getElementById('subMsg314') || {}).textContent.replace(/\s+/g, ' ').trim());
  const click = async (id) => {
    await p.evaluate((i) => document.getElementById(i).click(), id);
    await p.waitForTimeout(500);
  };

  // Before any shift: no note, and the 1 s cue is on screen at 1.2 s.
  const before = await row();
  assert.doesNotMatch(before, /Shifted by/, 'a file with no shift carries no shift note: ' + before);
  assert.equal(await at(1.2), 'Inside the video', 'the cue shows at 1.2 s before the shift');

  // Two half-second nudges: the row names the shift straight away, with no video switch.
  await click('subFwd314');
  await click('subFwd314');
  const after = await row();
  assert.match(after, /Shifted by \+1\.0 s/, 'the row names the shift as soon as it happens: ' + after);
  assert.match(after, /Subtitles loaded/, 'and still describes the loaded file: ' + after);
  assert.equal(await at(1.2), '', 'and the cues moved with it: nothing is on screen at 1.2 s after +1.0 s');

  // Reset takes the note away again, still with no video switch.
  await click('subReset314');
  const reset = await row();
  assert.doesNotMatch(reset, /Shifted by/, 'reset takes the note away: ' + reset);
  assert.equal(await at(1.2), 'Inside the video', 'and the cue is back at 1.2 s');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
