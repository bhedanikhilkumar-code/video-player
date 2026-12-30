// Round 13828 (w6): "Pause when headphones disconnect" is a promise about the video, and it kept it only for the
// YouTube player. The handler read `iframe && ready && playing`, so with a file from this device or a saved link
// open it did nothing at all - measured on the base with a 30 s clip playing and the setting on: two audio outputs
// dropped to one, the devicechange fired, and the video kept playing with no toast.
// The guard presses the real control's state in prefs, plays a local clip, drops an audio output device and fires
// devicechange, and asks for the two things the label promises: the video pauses, and the app says why.
const assert = require('node:assert/strict');
const path = require('node:path');
const fakeMedia = require('./fake-media-url.cjs');

const URL_ = 'https://media.example.test/clip.mp4';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  // the browser reports audio outputs; a headless one reports none, which would leave the count at zero and the
  // handler would never see a drop
  await p.addInitScript(() => {
    window.__devCount = 2;
    const md = navigator.mediaDevices;
    if (md) {
      md.enumerateDevices = () => Promise.resolve(Array.from({length: window.__devCount}, (_, i) => (
        {kind: 'audiooutput', deviceId: 'd' + i, groupId: 'g', label: 'speaker ' + i}
      )));
    }
  });
  await fakeMedia.serve(p, URL_, path.resolve(__dirname, 'round9218-thirty-seconds.mp4'));

  const seed = async (on) => {
    await p.evaluate(([url, want]) => {
      const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      prefs.pauseUnplug = want;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
      localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{url: url, name: 'clip'}]));
    }, [URL_, on]);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
    await p.evaluate((u) => { window.__lpShowUrl303(u); }, URL_);
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && v.readyState >= 1 && v.duration > 0;
    }, null, {timeout: 20000});
    await p.waitForTimeout(400);
  };
  const play = async () => {
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.play().catch(() => {}); });
    await p.waitForTimeout(1200);
  };
  const state = async () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const t = document.getElementById('vpToast');
    return {paused: v.paused, time: v.currentTime, toast: t ? (t.textContent || '') : ''};
  });
  const unplug = async () => p.evaluate(() => {
    window.__devCount = 1;
    navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
  });

  // 1. with the setting off a headphone change leaves the video alone
  await seed(false);
  await play();
  const beforeOff = await state();
  assert.equal(beforeOff.paused, false, 'the clip is playing before the device change');
  await unplug();
  await p.waitForTimeout(1400);
  const afterOff = await state();
  assert.equal(afterOff.paused, false, 'setting off: the video keeps playing when an output device goes');

  // 2. with the setting on the same change pauses the clip and says why
  await seed(true);
  await play();
  const beforeOn = await state();
  assert.equal(beforeOn.paused, false, 'the clip is playing before the device change');
  await unplug();
  await p.waitForFunction(() => document.getElementById('lpVideo').paused, null, {timeout: 5000})
    .catch(() => { throw new Error('setting on: a file from this device did not pause when the audio output went'); });
  const afterOn = await state();
  assert.ok(afterOn.paused, 'setting on: the clip pauses');
  assert.ok(/headphones/i.test(afterOn.toast), 'the app says why it paused, got ' + JSON.stringify(afterOn.toast));
  assert.ok(afterOn.time < beforeOn.time + 3, 'it paused where it was, not after playing on (' + beforeOn.time + ' then ' + afterOn.time + ')');

  assert.equal(errors.length, 0, 'no page errors: ' + errors.slice(0, 3).join(' | '));
}).catch((e) => { console.error('GUARD FAILED: ' + ((e && e.stack) || e)); process.exit(1); });
