// Round 13711 (w6): the tab title time works when a YouTube video is open and does nothing for a device file or a
// saved link, which has no curId. Measured: with curId set the title goes from the page title to
// "▶ 0:54 left - ... - HD Video Player", so the control is not dead. On a saved link, where window.curId is null
// (measured on the page this guard boots), the gate `prefs.tabTime === true && curId && ...` refused before it read a
// duration, so a 30 s clip played and paused with the setting on left the title as "HD Video Player" throughout.
// Same family as rounds 11253 and 11262, which each fixed a feature gated on !!curId that did nothing for a local file.
// The controls.hidden clause is left alone: the curId-set case shows time while the video plays, so that clause does
// not break it, and this round fixes only what was measured broken.
const assert = require('node:assert/strict');
const path = require('node:path');
const fakeMedia = require('./fake-media-url.cjs');

const URL_ = 'https://media.example.test/clip.mp4';
const FIXTURE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
const MARKED = /^[\u25B6\u23F8] \d+:\d+ .+ - /;

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await fakeMedia.serve(p, URL_, FIXTURE);
  await p.evaluate(([url]) => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.tabTime = false;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{url: url, name: 'clip'}]));
  }, [URL_]);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
  await p.evaluate((u) => { window.__lpShowUrl303(u); }, URL_);
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v && v.readyState >= 1 && v.duration > 0;
  }, null, {timeout: 20000});
  await p.waitForTimeout(400);

  const noCurId = await p.evaluate(() => window.curId === null || window.curId === undefined);
  assert.ok(noCurId, 'this guard is about the file with no curId, and this page has one');

  const press = async (want) => {
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    const state = await p.evaluate((w) => {
      const chk = document.getElementById('tabTimeChk');
      if (!chk) return 'missing';
      if (chk.checked !== w) chk.click();
      return chk.checked;
    }, want);
    assert.equal(state, want, 'the real #tabTimeChk reads back ' + state + ' after pressing it for ' + want);
  };
  // the controls are up while the file is paused, which is the state the title clock reads in
  const pausedAt = async (t) => p.evaluate((at) => {
    const v = document.getElementById('lpVideo');
    v.pause();
    v.currentTime = at;
    return {d: v.duration, paused: v.paused};
  }, t);

  // 1. setting off: the title stays plain
  await pausedAt(10);
  await p.waitForTimeout(1500);
  const off = await p.evaluate(() => document.title);
  assert.ok(!MARKED.test(off), 'setting off: no time marker, got ' + JSON.stringify(off));

  // 2. press the real control: a file with no curId now carries a left time, and it matches the playhead
  await press(true);
  await p.waitForTimeout(1600);
  const on = await p.evaluate(() => document.title);
  assert.ok(MARKED.test(on), 'setting on: a file with no curId carries a left time, got ' + JSON.stringify(on));
  const m = /^[\u25B6\u23F8] (\d+):(\d+) /.exec(on);
  const left = Number(m[1]) * 60 + Number(m[2]);
  assert.ok(Math.abs(left - 20) <= 2, 'ten seconds into a 30 s clip the title says about 20 s left, got ' + left);

  // 3. press it off again: plain again
  await press(false);
  await p.waitForTimeout(1600);
  const back = await p.evaluate(() => document.title);
  assert.ok(!MARKED.test(back), 'setting off again: plain, got ' + JSON.stringify(back));

  assert.equal(errors.length, 0, 'no page errors: ' + errors.slice(0, 3).join(' | '));
}).catch((e) => { console.error('GUARD FAILED: ' + ((e && e.stack) || e)); process.exit(1); });
