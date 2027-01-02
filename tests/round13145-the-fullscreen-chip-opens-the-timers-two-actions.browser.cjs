// Round 13145 (worker 8): in fullscreen the sleep timer is visible in a chip (#vpSleepOv, a child of #frameBox, so
// inside the fullscreen element by construction and live - it read 14:50 and then 14:47 three seconds later), but the
// pill that owns the two actions stays outside the fullscreen element, so "+10 min" and stop cannot be reached while
// the timer runs. Measured with the timer running and #frameBox fullscreen: pill 20..340 x 572..626,
// fullscreenElement.contains(pill) false, elementFromPoint at its centre returns miniBack, its +10 min returns miniBack
// and its stop returns miniClose, while #miniTools - the subtree that did travel - reports contains true and returns
// itself at its own centre. The chip's tap already ran a handler that expands the Sleep section and scrolls the page to
// it, and in fullscreen the only painted subtree is #frameBox, so that tap did nothing the person could see.
// Asserted: tapping the chip in fullscreen opens a pair of actions under it; elementFromPoint at the centre of each
// returns that control; #miniTools still returns itself (the control that must pass) and the pill's own two buttons
// still do not (which is what makes the new pair the reachable path); +10 min really adds ten minutes; stop really ends
// the timer; and tapping the chip again dismisses the pair.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  await p.setViewportSize({ width: 360, height: 640 });
  await boot(); await p.waitForTimeout(500);
  await p.evaluate(() => { try { localStorage.removeItem('vp-mini-corner.v1'); localStorage.removeItem('vp-mini-side.v1'); } catch (e) {} });
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 30000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
  await p.waitForTimeout(1200);
  // the timer survives a reload, so start one only when none is running - a second click would switch it off
  await p.evaluate(() => { const pl = document.getElementById('sleepPill'); if (!pl.classList.contains('show')) { const b = document.getElementById('miniSleepBtn304'); if (b) b.click(); } });
  await p.waitForFunction(() => document.getElementById('sleepPill').classList.contains('show'), null, { timeout: 6000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { const b = document.getElementById('fsBtn'); if (b) b.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(400);
  await p.click('#fsBtn', { timeout: 6000 });
  await p.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 6000 });
  await p.waitForTimeout(1500);
  const state = await p.evaluate(() => {
    const fs = document.fullscreenElement;
    const box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    const hit = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); const h = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2)); return { box: box(e), hitId: h ? (h.id || h.tagName) : null, hitIsMe: !!(h && (h === e || e.contains(h))), inFs: fs ? fs.contains(e) : null }; };
    const pill = document.getElementById('sleepPill'), chip = document.getElementById('vpSleepOv');
    const lab = Array.from(pill.querySelectorAll('span')).filter((e) => /Pauses in/.test(e.textContent || ''));
    const txt = lab.length ? lab[0].textContent.trim() : '';
    const mm = /(\d+):(\d\d)/.exec(txt);
    return { fs: fs ? (fs.id || fs.tagName) : null, chipText: chip ? (chip.textContent || '').trim() : null,
      chip: hit(chip), tools: hit(document.getElementById('miniTools')),
      pillShown: pill.classList.contains('show'), pillLabel: txt, seconds: mm ? (+mm[1]) * 60 + (+mm[2]) : null,
      oldPlus: hit(document.getElementById('sleepPillPlus')), oldOff: hit(document.getElementById('sleepPillOff')),
      act: document.getElementById('vpSleepAct13145') ? hit(document.getElementById('vpSleepAct13145')) : null,
      plus: hit(document.getElementById('vpSleepPlus13145')), stop: hit(document.getElementById('vpSleepStop13145')),
      actOpen: (() => { const a = document.getElementById('vpSleepAct13145'); return a ? !a.hidden : null; })() };
  });
  assert.equal(state.fs, 'frameBox', 'the frame did not go fullscreen - fullscreenElement ' + state.fs);
  assert.ok(state.chip && state.chip.inFs && state.chip.hitIsMe, 'the sleep chip is not reachable in fullscreen - ' + JSON.stringify(state.chip));
  assert.ok(state.tools && state.tools.inFs && state.tools.hitIsMe, 'the control that should pass does not pass - #miniTools ' + JSON.stringify(state.tools));
  assert.ok(!state.actOpen, 'the actions are open before the chip was tapped - ' + JSON.stringify(state.act));
  // the tap. A chip that does nothing is the defect: the pair has to exist and each control has to answer its own centre.
  await p.click('#vpSleepOv', { timeout: 6000 });
  await p.waitForTimeout(500);
  const opened = await p.evaluate(() => {
    const fs = document.fullscreenElement;
    const box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    const hit = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); const h = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2)); return { box: box(e), hitId: h ? (h.id || h.tagName) : null, hitIsMe: !!(h && (h === e || e.contains(h))), inFs: fs ? fs.contains(e) : null }; };
    const a = document.getElementById('vpSleepAct13145');
    const lab = Array.from(document.getElementById('sleepPill').querySelectorAll('span')).filter((e) => /Pauses in/.test(e.textContent || ''));
    const txt = lab.length ? lab[0].textContent.trim() : '';
    const mm = /(\d+):(\d\d)/.exec(txt);
    return { act: a ? { hidden: a.hidden, box: box(a) } : null, plus: hit(document.getElementById('vpSleepPlus13145')), stop: hit(document.getElementById('vpSleepStop13145')),
      oldPlus: hit(document.getElementById('sleepPillPlus')), oldOff: hit(document.getElementById('sleepPillOff')), chip: hit(document.getElementById('vpSleepOv')),
      seconds: mm ? (+mm[1]) * 60 + (+mm[2]) : null };
  });
  assert.ok(opened.act && !opened.act.hidden, 'fullscreen: tapping the sleep chip opens no actions - #vpSleepAct13145 ' + JSON.stringify(opened.act));
  assert.ok(opened.plus && opened.plus.inFs, 'the +10 min control is not inside the fullscreen element - ' + JSON.stringify(opened.plus));
  assert.ok(opened.plus.hitIsMe, 'the +10 min control does not answer its own centre - it hit ' + (opened.plus && opened.plus.hitId));
  assert.ok(opened.stop && opened.stop.inFs, 'the stop control is not inside the fullscreen element - ' + JSON.stringify(opened.stop));
  assert.ok(opened.stop.hitIsMe, 'the stop control does not answer its own centre - it hit ' + (opened.stop && opened.stop.hitId));
  assert.ok(opened.oldPlus && !opened.oldPlus.hitIsMe, 'the old pill button became reachable, so this reading proves nothing - ' + JSON.stringify(opened.oldPlus));
  assert.ok(opened.oldOff && !opened.oldOff.hitIsMe, 'the old stop became reachable, so this reading proves nothing - ' + JSON.stringify(opened.oldOff));
  console.log('PASS fullscreen chip opens the pair ' + JSON.stringify(opened));
  // +10 min really adds ten minutes
  await p.click('#vpSleepPlus13145', { timeout: 6000 });
  await p.waitForTimeout(700);
  const after = await p.evaluate(() => {
    const lab = Array.from(document.getElementById('sleepPill').querySelectorAll('span')).filter((e) => /Pauses in/.test(e.textContent || ''));
    const txt = lab.length ? lab[0].textContent.trim() : '';
    const mm = /(\d+):(\d\d)/.exec(txt);
    const a = document.getElementById('vpSleepAct13145');
    return { seconds: mm ? (+mm[1]) * 60 + (+mm[2]) : null, label: txt, actHidden: a ? a.hidden : null };
  });
  assert.ok(after.seconds !== null && opened.seconds !== null, 'the timer label could not be read - ' + after.label);
  assert.ok(after.seconds - opened.seconds >= 590, '+10 min did not add ten minutes - ' + opened.seconds + 's became ' + after.seconds + 's (' + after.label + ')');
  assert.ok(after.actHidden, 'the actions stayed open after +10 min - they should close behind the tap');
  console.log('PASS plus-ten added ' + (after.seconds - opened.seconds) + 's ' + JSON.stringify(after));
  // dismiss: the pair closed behind the +10 min tap, so one tap opens it again and the second dismisses it
  const hiddenAfterPlus = await p.evaluate(() => { const a = document.getElementById('vpSleepAct13145'); return a ? a.hidden : null; });
  assert.ok(hiddenAfterPlus, 'the pair is not closed behind the +10 min tap - hidden ' + hiddenAfterPlus);
  await p.click('#vpSleepOv', { timeout: 6000 });
  await p.waitForTimeout(400);
  const reopened = await p.evaluate(() => { const a = document.getElementById('vpSleepAct13145'); return a ? a.hidden : null; });
  assert.equal(reopened, false, 'one tap on the chip did not open the actions again - hidden ' + reopened);
  await p.click('#vpSleepOv', { timeout: 6000 });
  await p.waitForTimeout(400);
  const closed = await p.evaluate(() => { const a = document.getElementById('vpSleepAct13145'); return a ? a.hidden : null; });
  assert.ok(closed, 'tapping the chip again did not dismiss the actions');
  await p.click('#vpSleepOv', { timeout: 6000 });
  await p.waitForTimeout(400);
  await p.click('#vpSleepStop13145', { timeout: 6000 });
  await p.waitForFunction(() => !document.getElementById('sleepPill').classList.contains('show'), null, { timeout: 6000 }).catch((e) => { throw new Error('round13145-the-fullscreen-chip-opens-the-timers-two-actions: the sleep pill never cleared within its timeout - the two actions this guard then reads are behind that pill, so a timeout here is the finding, not a slow box: ' + e.message); });
  const stopped = await p.evaluate(() => ({ pillShown: document.getElementById('sleepPill').classList.contains('show'), chipHidden: (() => { const ch = document.getElementById('vpSleepOv'); return ch ? ch.hidden : null; })() }));
  assert.ok(!stopped.pillShown, 'the stop control did not end the timer - the pill is still showing');
  assert.ok(stopped.chipHidden, 'the chip is still showing after the timer stopped - ' + JSON.stringify(stopped));
  console.log('PASS dismiss-and-stop ' + JSON.stringify(stopped));
});
