// Round 9246: the operating system's stronger-contrast setting reaches the app's own caption bar.
//
// The OS-contrast block promises "same treatment as the in-app High contrast switch". The switch gives the app's own
// caption bar a solid black background, no shadow and a border, and the YouTube cue box a border - none of that was in
// the OS block, so a person whose device asks for more contrast got the page restyled and the captions they read left
// translucent. Round 9245 closed the same asymmetry for the browser's own captions; this closes it for ours.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9246-'));
  const own = path.join(dir, 'own.vtt');
  fs.writeFileSync(own, 'WEBVTT\n\n00:00:01.000 --> 00:00:25.000\na caption line over the glass bar\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(600);
  await p.setInputFiles('#subFile314', own);
  await p.waitForTimeout(1400);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 2; v.pause(); });
  await p.waitForTimeout(1200);

  const style = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const cs = getComputedStyle(ov);
    return {
      text: (ov.hidden ? '' : ov.textContent) || '',
      bg: cs.backgroundColor, shadow: cs.textShadow, border: cs.borderTopWidth, color: cs.color,
      media: matchMedia('(prefers-contrast: more)').matches,
    };
  });

  const plain = await style();
  assert.equal(plain.text, 'a caption line over the glass bar', 'the caption is on screen (' + JSON.stringify(plain) + ')');
  assert.match(plain.bg, /rgba\(10, 10, 18/, 'and its bar is the translucent glass by default (' + JSON.stringify(plain) + ')');
  assert.ok(plain.shadow && plain.shadow !== 'none', 'with a shadow behind the words (' + JSON.stringify(plain) + ')');

  await p.emulateMedia({ contrast: 'more' });
  await p.waitForTimeout(600);
  const strong = await style();
  assert.ok(strong.media, 'the device is asking for more contrast (' + JSON.stringify(strong) + ')');
  assert.equal(strong.bg, 'rgb(0, 0, 0)', 'the bar turns solid black (' + JSON.stringify(strong) + ')');
  assert.equal(strong.shadow, 'none', 'and drops the shadow (' + JSON.stringify(strong) + ')');
  assert.equal(strong.border, '1px', 'and takes a border (' + JSON.stringify(strong) + ')');
  assert.equal(strong.text, 'a caption line over the glass bar', 'the words are still there (' + JSON.stringify(strong) + ')');

  await p.emulateMedia({ contrast: 'no-preference' });
  await p.waitForTimeout(600);
  const back = await style();
  assert.match(back.bg, /rgba\(10, 10, 18/, 'and it goes back to the glass when the device stops asking (' + JSON.stringify(back) + ')');

  console.log('PASS plain=' + JSON.stringify(plain) + ' strong=' + JSON.stringify(strong) + ' back=' + JSON.stringify(back));
});
