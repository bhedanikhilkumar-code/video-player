// Round 14287 (w4): the local seek bar keeps a focus ring in forced-colors mode.
// Run with: node tests/round14287-the-seek-bar-keeps-a-focus-ring-in-forced-colors.browser.cjs
// GUARD-BUDGET 90
//
// The app draws the seek bar's focus ring as a box-shadow on the wrapper (#lpSeekWrap::after, round 3572) and takes the
// bar's own outline away with `#lpSeekBar:focus-visible { outline: none !important }`. Windows High Contrast
// (forced-colors: active) forces every box-shadow to none, and the app's forced-colors focus rule - a plain
// `:focus-visible { outline: 3px solid Highlight }` - loses to that ID-specific !important. Measured on 7624e2e with the
// bar focused and :focus-visible matching: outline "none 3px" and the wrapper's ::after box-shadow "none", so the one
// control a keyboard user lands on to seek had no indicator at all in that mode.
//
// Two cases, and both matter: the normal-mode case proves the ring is still the two-tone shadow it was (the fix must not
// replace a ring that works), and the forced-colors case proves an edge is painted there. The guard fails when neither a
// shadow nor a border is drawn, which is the state the app was in.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  function wav(name, seconds) {
    const rate = 16000, frames = rate * seconds, data = Buffer.alloc(44 + frames * 4);
    data.write('RIFF'); data.writeUInt32LE(data.length - 8, 4); data.write('WAVEfmt ', 8);
    data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22);
    data.writeUInt32LE(rate, 24); data.writeUInt32LE(rate * 4, 28); data.writeUInt16LE(4, 32);
    data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(frames * 4, 40);
    for (let i = 0; i < frames; i++) {
      data.writeInt16LE(Math.round(3200 * Math.sin(2 * Math.PI * 440 * i / rate)), 44 + i * 4);
      data.writeInt16LE(Math.round(3200 * Math.sin(2 * Math.PI * 880 * i / rate)), 46 + i * 4);
    }
    const file = path.join(os.tmpdir(), name);
    fs.writeFileSync(file, data);
    return file;
  }

  const read = () => p.evaluate(() => {
    const bar = document.getElementById('lpSeekBar');
    const wrap = document.getElementById('lpSeekWrap');
    if (!bar || !wrap) return { exists: false };
    const cs = getComputedStyle(bar);
    const af = getComputedStyle(wrap, '::after');
    const r = wrap.getBoundingClientRect();
    return {
      exists: true,
      wrapShown: !wrap.hasAttribute('hidden') && getComputedStyle(wrap).display !== 'none' && r.width > 0 && r.height > 0,
      focused: document.activeElement === bar,
      focusVisible: bar.matches(':focus-visible'),
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      afterContent: af.content,
      afterShadow: af.boxShadow,
      afterBorderStyle: af.borderTopStyle,
      afterBorderWidth: af.borderTopWidth,
      afterBoxSizing: af.boxSizing,
      afterHeight: Math.round(af.height === 'auto' ? NaN : parseFloat(af.height)),
      wrapRect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      forced: matchMedia('(forced-colors: active)').matches,
    };
  });

  // Reach the bar the way a keyboard does. Tab first so the page's focus modality is the keyboard, then focus the bar:
  // the ring under test is :focus-visible, and a guard that reads it while :focus-visible does not match is blind.
  const reachBar = async () => {
    await p.keyboard.press('Tab');
    await p.locator('#lpSeekBar').focus();
    await p.waitForTimeout(200);
  };

  await p.locator('#lpFile').setInputFiles(wav('vp-fcring-14287.wav', 40));
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v && v.readyState >= 2 && Number.isFinite(v.duration) && v.duration > 1;
  }, null, { timeout: 20000 });
  await p.evaluate(() => { try { document.getElementById('lpVideo').pause(); } catch (e) {} });
  await p.waitForTimeout(300);

  await reachBar();
  const normal = await read();
  assert.equal(normal.exists, true, 'the local player has a seek bar and a wrapper');
  assert.equal(normal.wrapShown, true, 'the seek wrapper is on screen once a file is open: ' + JSON.stringify(normal.wrapRect));
  assert.equal(normal.focusVisible, true, 'the bar has keyboard focus, so :focus-visible is the state being measured');
  assert.notEqual(normal.afterContent, 'none', 'the wrapper draws the ring element: ' + normal.afterContent);
  assert.notEqual(normal.afterShadow, 'none',
    'normal mode still paints the two-tone shadow ring the app has always used: ' + normal.afterShadow);

  await p.emulateMedia({ forcedColors: 'active' });
  await p.waitForTimeout(300);
  await reachBar();
  const forced = await read();
  assert.equal(forced.forced, true, 'the page is in forced-colors mode for this case');
  assert.equal(forced.focusVisible, true, 'the bar still has keyboard focus in forced-colors mode');
  assert.notEqual(forced.afterContent, 'none', 'the wrapper still draws the ring element there: ' + forced.afterContent);

  const borderWidth = parseFloat(forced.afterBorderWidth) || 0;
  const painted = forced.afterShadow !== 'none' || (forced.afterBorderStyle !== 'none' && borderWidth >= 2);
  assert.ok(painted,
    'the focused seek bar shows an edge in forced-colors mode: the browser forces box-shadow to none, so the ring has to ' +
    'be a border there. Measured: outline ' + forced.outlineStyle + ' ' + forced.outlineWidth +
    ', wrapper ::after box-shadow ' + forced.afterShadow +
    ', border ' + forced.afterBorderStyle + ' ' + forced.afterBorderWidth);
  assert.equal(forced.afterBoxSizing, 'border-box',
    'the forced-colors frame is inset by its own box-sizing, so it does not grow past the 24px band: ' + forced.afterBoxSizing);
  assert.equal(forced.afterHeight, 24,
    'the frame keeps the height the shadow ring had: ' + forced.afterHeight);

  assert.deepEqual(errors, []);
  console.log('PASS the seek bar keeps a focus ring in forced-colors mode (normal: shadow ' + normal.afterShadow +
    '; forced: border ' + forced.afterBorderStyle + ' ' + forced.afterBorderWidth + ')');
});
