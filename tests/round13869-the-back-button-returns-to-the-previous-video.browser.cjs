// Round 13869 (w6): "Back button returns to the previous video (with a link open)" had no guard at all - it was
// one of eleven default-off controls with nothing pressing it. The wiring lives in one closure: a vp-youtube-selected
// listener pushes a history entry carrying the video id, and a popstate listener loads the id in that entry and says
// "Back to the previous video." The guard drives that path the way the browser does - two entries, then back - and
// checks both the setting on (the app takes the Back and says so) and the setting off (it leaves the entry alone).
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const seed = async (on) => {
    await p.evaluate((want) => {
      const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      prefs.backNav = want;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    }, on);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
    await p.waitForTimeout(300);
  };
  const pushTwo = async () => p.evaluate(() => {
    history.replaceState({vpVid: 'AAAAAAAAAAA'}, '', location.href);
    history.pushState({vpVid: 'BBBBBBBBBBB'}, '', location.href);
  });
  const back = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(900); };
  const toastText = async () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? (t.textContent || '') : '';
  });

  // 1. setting off: the control is there, off, and Back is not the app's to take
  await seed(false);
  const off = await p.evaluate(() => {
    const c = document.getElementById('backNavChk');
    return c ? {checked: c.checked, disabled: c.disabled} : 'missing';
  });
  assert.notEqual(off, 'missing', 'the control #backNavChk exists');
  assert.equal(off.checked, false, 'setting off reads back off');
  await pushTwo();
  await back();
  const offToast = await toastText();
  assert.ok(!/previous video/i.test(offToast), 'setting off: the app does not claim the Back, got ' + JSON.stringify(offToast));

  // 2. setting on: the control reads on, and Back loads the previous video and says so
  await seed(true);
  const on = await p.evaluate(() => {
    const c = document.getElementById('backNavChk');
    return c ? {checked: c.checked, label: (document.getElementById('backNavT') || {}).textContent} : 'missing';
  });
  assert.equal(on.checked, true, 'setting on reads back on');
  assert.match(String(on.label), /previous video/i, 'the label still promises the previous video, got ' + JSON.stringify(on.label));
  await pushTwo();
  await back();
  const onToast = await toastText();
  assert.match(onToast, /previous video/i, 'setting on: Back returns to the previous video and says so, got ' + JSON.stringify(onToast));
  const state = await p.evaluate(() => history.state && history.state.vpVid);
  assert.equal(state, 'AAAAAAAAAAA', 'the entry the browser moved to is the previous video, got ' + JSON.stringify(state));

  assert.equal(errors.length, 0, 'no page errors: ' + errors.slice(0, 3).join(' | '));
}).catch((e) => { console.error('GUARD FAILED: ' + ((e && e.stack) || e)); process.exit(1); });
