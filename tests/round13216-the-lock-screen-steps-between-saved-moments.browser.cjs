// GUARD-BUDGET: 90 s - measured against a 5 s default; it builds a queue, saves two moments through the app's own control
// and reads the commands the app sends to the player.
// Run: node tests/round13216-the-lock-screen-steps-between-saved-moments.browser.cjs
// Round 13216 (lane 13): a video with saved moments can be navigated inside the app - the moment dots jump to them - but
// from the lock screen or a car display the next and previous buttons stepped the queue, so the moments were reachable
// only by touching the bar. Where the playing video has moments, next and previous now move between them; where it has
// none, they keep the queue meaning they have always had.
//
// The guard saves two moments through the app's own add control with the player pinned at a known time, then fires the
// session handlers the app registered and reads the commands it sent the player. It asserts the moments exist first, so a
// save that silently did nothing cannot pass as a jump.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const handlers = {};
  await p.addInitScript(() => {
    window.__handlers = {};
    try {
      const s = navigator.mediaSession;
      const orig = s.setActionHandler.bind(s);
      s.setActionHandler = function (name, fn) { window.__handlers[name] = fn; try { orig(name, fn); } catch (e) {} };
    } catch (e) {}
  });
  await fake.install(p);
  await boot();

  const IDS = ['dQw4w9WgXcQ', '9bZkp7q19f0'];
  await p.click('#plPasteBtn').catch(() => {});
  await p.evaluate((ids) => {
    const box = document.getElementById('plPasteBox');
    box.value = ids.map((i) => 'https://www.youtube.com/watch?v=' + i).join('\n');
    box.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('plPasteAdd').click();
  }, IDS);
  await p.waitForFunction(() => {
    const q = document.getElementById('queueList');
    return !!(q && q.children.length === 2);
  }, null, { timeout: 20000 });
  await p.evaluate(() => document.querySelector('#queueList > li .lib-open').click());
  await p.waitForFunction(() => !!((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]+)/), null, { timeout: 20000 });
  await p.waitForTimeout(1200);

  const playing = () => p.evaluate(() => ((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]+)/)?.[1] || null);
  // The player is a frame on its own origin, so the page cannot reach into it; the harness can, through the frame itself.
  const hold = async (page, t) => {
    for (let i = 0; i < 25; i++) {
      const fr = page.frames().find((f) => /youtube/.test(f.url()));
      if (fr) {
        await fr.evaluate((tt) => window.__fakeHold(tt), t);
        return;
      }
      await page.waitForTimeout(200);
    }
    throw new Error('premise: the player frame is present');
  };
  const at = (t) => hold(p, t);
  // A moment is saved the way a person saves one: the control, then the app's own dialog, which asks for a name.
  const saveMoment = async (t, name) => {
    await at(t);
    await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('markAddBtn').click());
    await p.waitForFunction(() => {
      const d = document.getElementById('vpAskBg');
      if (!d) return false;
      // The dialog is a popover, so it lives in the top layer: offsetParent is null and it carries no open attribute.
      try { if (d.matches(':popover-open')) return true; } catch (e) {}
      return d.hasAttribute('open') || getComputedStyle(d).display !== 'none';
    }, null, { timeout: 10000 });
    await p.fill('#vpAskBg .vp-ask-in', name);
    await p.evaluate(() => {
      const row = document.querySelector('#vpAskBg .vp-ask-row');
      const btns = row ? Array.from(row.querySelectorAll('button')) : [];
      (btns[btns.length - 1] || btns[0]).click();
    });
    await p.waitForFunction(() => {
      const d = document.getElementById('vpAskBg');
      if (!d) return true;
      try { if (d.matches(':popover-open')) return false; } catch (e) {}
      return !(d.hasAttribute('open') || getComputedStyle(d).display !== 'none');
    }, null, { timeout: 10000 });
    await p.waitForTimeout(200);
  };
  // The list is the app's own record: two saved moments read as their two names and their two times.
  const momentText = () => p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');

  const seeks = async () => {
    const cmds = await fake.commands(p);
    return cmds.filter((c) => c.func === 'seekTo').map((c) => Number(c.args && c.args[0]));
  };
  // A press is followed by whatever the app does about it, so the guard waits for the command to arrive rather than for a
  // clock: the app sends the player its seek on its own schedule.
  const fire = async (name, before) => {
    await p.waitForTimeout(350);
    await p.evaluate((n) => { const h = window.__handlers[n]; if (h) h({ action: n }); }, name);
    for (let i = 0; i < 40; i++) {
      const s2 = await seeks();
      if (s2.length > before) return s2;
      await p.waitForTimeout(150);
    }
    return await seeks();
  };
  // The app's own badge is the observation: a row shows how many moments its video has, so two saved moments read as a 2
  // on the row rather than being assumed from two clicks.
  const badge = () => p.evaluate(() => {
    const b = document.querySelector('#queueList li .moment-badge');
    return b ? b.textContent.replace(/[^0-9]/g, '') : null;
  });

  await saveMoment(30, 'First');
  await saveMoment(90, 'Second');
  const listed = await momentText();
  assert.ok(/First/.test(listed) && /Second/.test(listed) && /0:30/.test(listed) && /1:30/.test(listed),
    'premise: the app lists both saved moments, saw ' + JSON.stringify(listed.slice(0, 120)));

  const before = (await seeks()).length;
  await at(10);
  let got = await fire('nexttrack', before);
  assert.equal(await playing(), IDS[0], 'nexttrack stays on the video instead of leaving it for the next in the queue');
  assert.ok(got.length > before, 'nexttrack moves the player to a saved moment');
  assert.ok(Math.abs(got[got.length - 1] - 30) <= 1.5, 'nexttrack jumps to the first moment after the playhead, asked for ' + got[got.length - 1]);

  // The fake records the app's seeks but does not move its own clock when one is applied, so a second forward step would
  // measure the fake's bookkeeping rather than the app's arithmetic. The back direction is measured from a pinned time
  // instead, which is a real press from a known place.
  await at(45);
  got = await fire('previoustrack', got.length);
  assert.ok(Math.abs(got[got.length - 1] - 30) <= 1.5, 'previoustrack jumps back to the moment before the playhead, asked for ' + got[got.length - 1]);
  assert.equal(await playing(), IDS[0], 'previoustrack stays on the video too');

  // A video with no moments keeps the queue meaning it has always had. The moments are cleared through the app's own
  // control - the state a video has before anyone saves one - and the same press is made again on the same page.
  await p.evaluate(() => document.getElementById('markClearBtn').click());
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const d = document.getElementById('vpAskBg');
    if (!d) return;
    const row = d.querySelector('.vp-ask-row');
    const btns = row ? Array.from(row.querySelectorAll('button')) : [];
    if (btns.length && (d.matches(':popover-open') || getComputedStyle(d).display !== 'none')) (btns[btns.length - 1] || btns[0]).click();
  });
  await p.waitForFunction(() => /No moments saved/i.test((document.getElementById('markList') || {}).textContent || ''), null, { timeout: 10000 })
    .catch(async () => {
      const t = await p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');
      assert.match(t, /No moments saved/i, 'premise: the moments were cleared through the app control, saw ' + JSON.stringify(t.slice(0, 120)));
    });
  await p.evaluate(() => { const h = window.__handlers['nexttrack']; if (h) h({ action: 'nexttrack' }); });
  await p.waitForFunction((id) => (((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]+)/)?.[1]) === id, IDS[1], { timeout: 15000 })
    .catch(async () => {
      const now = await p.evaluate(() => ((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]+)/)?.[1] || null);
      assert.equal(now, IDS[1], 'a video with no moments keeps the queue step: next plays the next video, saw ' + now);
    });

  console.log('PASS 13216: next and previous step the saved moments from the session, and a video with none still steps the queue');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13216: ' + e.message); process.exit(1); });
