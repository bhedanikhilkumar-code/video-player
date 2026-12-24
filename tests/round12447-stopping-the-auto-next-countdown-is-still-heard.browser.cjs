// Round 12447 (w16): the up-next bar carries a Cancel button, and pressing it says "Auto-next stopped. Tap Next when
// you're ready." into #queueModeMsg - a role="status" line that lives inside the library card. The bar sits over the
// player and is reachable with that card closed, which is the ordinary case: a person who has folded the library away
// while watching. There the line is display:none, so the sentence goes into a hidden subtree and nothing is announced,
// and the bar itself disappears at the same moment - so the press looks like nothing happened at all.
//
// This measures the press with the library card closed: the sentence has to reach the person, either on screen or in
// the app's own note.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 10; pr.autoCont = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: 'aqz-KE-bpKQ', title: 'Two' }],
        favs: [], hist: [], later: [],
      }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1400);
    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');

    const f = fake.playerFrame(p);
    await f.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {} });
    await p.waitForFunction(() => { const b = document.getElementById('upnextBar'); return !!(b && !b.hidden); }, null, { timeout: 15000 });

    // The first play of a fresh profile also unlocks the one-time "First watch" badge, and its note sits in the app's
    // note element. Clear that note first so this round measures the cancel, not a badge from another feature.
    // The app's note queues behind one that is on screen, so wait for the badge note to finish rather than cutting it:
    // a note that waits its turn reads exactly like silence to a short window.
    await p.waitForFunction(() => {
      const t = document.getElementById('vpToast');
      return !!t && !t.classList.contains('show');
    }, null, { timeout: 25000 });

    // the ordinary watching state: the library folded away
    await p.evaluate(() => {
      const sec = document.getElementById('library');
      const t = sec.querySelector('.sec-toggle');
      if (t && t.getAttribute('aria-expanded') === 'true') t.click();
    });
    await p.waitForTimeout(600);
    const before = await p.evaluate(() => {
      const m = document.getElementById('queueModeMsg');
      return { rects: m.getClientRects().length, text: (m.textContent || '').trim() };
    });
    assert.equal(before.rects, 0, 'the library card is closed, so its status line is off screen: ' + JSON.stringify(before));

    await p.evaluate(() => {
      window.__spoken = [];
      const regions = [...document.querySelectorAll('[role="status"],[role="alert"],[aria-live]')];
      const toastEl = document.getElementById('vpToast');
      if (toastEl && !regions.includes(toastEl)) regions.push(toastEl);
      regions.forEach((el) => {
        new MutationObserver(() => window.__spoken.push({
          id: el.id || null,
          text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120),
          rects: el.getClientRects().length,
        })).observe(el, { childList: true, characterData: true, subtree: true });
      });
    });

    const barBefore = await p.evaluate(() => !document.getElementById('upnextBar').hidden);
    assert.equal(barBefore, true, 'the countdown bar is on screen before the press');
    await p.evaluate(() => { document.getElementById('upnextCancel').click(); });
    await p.waitForTimeout(700);

    const out = await p.evaluate(() => {
      const toast = document.getElementById('vpToast');
      const bar = document.getElementById('upnextBar');
      return {
        spoken: window.__spoken,
        barGone: !!(bar && bar.hidden),
        toast: toast ? (toast.textContent || '').replace(/\s+/g, ' ').trim() : null,
        toastRects: toast ? toast.getClientRects().length : 0,
      };
    });

    const heard = out.spoken.filter((s) => s.rects > 0 && s.text);
    const inToast = /Auto-next stopped/i.test(out.toast || '');
    const where = JSON.stringify(out);
    assert.equal(out.barGone, true, 'the press cancels the countdown and the bar goes (' + where + ')');
    assert.ok(
      heard.some((s) => /Auto-next stopped/i.test(s.text)) || inToast,
      'the person who stops the countdown is told it stopped, somewhere they can hear it (' + where + ')'
    );
  });
})();
