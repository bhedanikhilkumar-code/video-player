// Round 9063 (w7): a browser that refuses storage - private mode, or a locked-down phone - threw a
// SecurityError on every one of the app's 299 startup reads and on every write after that. The app
// handled it well on screen (it kept playing and said once that changes would be lost), so the cost was
// invisible: a whole session spent asking a question that had already been refused, and the same again
// on the next visit. One probe now settles it for the page load, and the answer is kept in memory only.
//
// What this test pins: the app asks once, keeps playing, and still says the same sentence once. A
// refusal still throws, so a read that cannot happen is never mistaken for a setting that was never
// made. And nothing is kept across loads: unblock storage, reload, and a setting saved then survives
// another reload - which is the only thing that proves the memo really is per load.
// Round 9063.
const assert = require('node:assert/strict');

const lineText = () => {
  const t = document.getElementById('vpToast');
  const s = t && t.querySelector('.vp-toast-text3391');
  return s ? s.textContent : '';
};

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.addInitScript(() => {
    if (/store=ok/.test(location.search)) return;
    window.__realAccess9063 = 0;
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { window.__realAccess9063++; throw new DOMException('blocked', 'SecurityError'); },
    });
    // Round 9063b: collect every toast text from the first moment, so the assertion asks what the app said rather
    // than what happens to be on screen when the test gets around to looking.
    window.__toasts9063 = [];
    (function poll() {
      const t = document.getElementById('vpToast');
      const s = t && t.querySelector('.vp-toast-text3391');
      if (s) { const x = s.textContent; if (x && window.__toasts9063[window.__toasts9063.length - 1] !== x) window.__toasts9063.push(x); }
      setTimeout(poll, 100);
    })();
  });

  // A: storage refused. The app must notice once, keep playing, and still say the sentence.
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
  const refused = await p.evaluate(() => ({ blocked: window.__vpStorageBlocked9063 === true, access: window.__realAccess9063 || 0 }));
  assert.ok(refused.blocked, 'the app noticed the refusal and kept the answer for this load');
  assert.ok(refused.access <= 2, 'it stopped asking a storage that had refused it (' + refused.access + ' real accesses, was 299)');

  // A refusal must stay a refusal: an empty read and a refused read are different things.
  const stillRefuses = await p.evaluate(() => { try { window.localStorage.getItem('vp-anything9063'); return false; } catch (e) { return true; } });
  assert.ok(stillRefuses, 'a read that cannot happen still throws instead of looking like an empty setting');

  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForTimeout(1200);
  await p.evaluate(() => { try { lpVideo.play(); } catch (e) {} });
  await p.waitForTimeout(1500);
  const played = await p.evaluate(() => { try { return { t: +lpVideo.currentTime.toFixed(2), paused: lpVideo.paused }; } catch (e) { return { err: String(e) }; } });
  assert.ok(played.t > 0.5 && played.paused === false, 'a refused storage does not stop playback (' + JSON.stringify(played) + ')');

  // Round 9063b: the sentence is shown about a second after boot and lasts six seconds. The steps above (loading a
  // file and playing it) take longer than that, so waiting for it here read a toast the Low-end hint had already
  // replaced, and the test timed out over a sentence the app had said correctly. The recorder has every toast text,
  // so this asks what the app said and that it said it once.
  const said = await p.evaluate(() => (window.__toasts9063 || []).filter(t => /Could not save: browser storage is full or blocked/.test(t)));
  const all = await p.evaluate(() => window.__toasts9063 || []);
  assert.equal(said.length, 1, 'it still says once that changes will be lost (' + JSON.stringify(all) + ')');
  assert.match(said[0] || '', /Your latest changes may be lost/, 'and it is the full sentence (' + said[0] + ')');

  // B: storage allowed again. A setting saved now must survive a reload, so nothing carried over.
  const base = p.url();
  await p.goto(base + (base.indexOf('?') >= 0 ? '&' : '?') + 'store=ok');
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForTimeout(600);
  const fresh = await p.evaluate(() => window.__vpStorageBlocked9063 === true);
  assert.equal(fresh, false, 'a new load with working storage is not marked blocked');

  const before = await p.evaluate(() => document.documentElement.lang);
  await p.click('#langBtn');
  await p.waitForFunction((was) => document.documentElement.lang !== was && document.getElementById('langBtn').getAttribute('aria-busy') !== 'true', before, { timeout: 10000 });
  const switched = await p.evaluate(() => document.documentElement.lang);
  assert.notEqual(switched, before, 'the language switched (' + before + ' -> ' + switched + ')');

  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForTimeout(800);
  const kept = await p.evaluate(() => document.documentElement.lang);
  assert.equal(kept, switched, 'a setting saved after the refusal cleared survives a reload (' + kept + ' vs ' + switched + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a refused storage is asked once, playback and the sentence survive, and a cleared refusal saves normally');
}).catch((e) => { console.error(e); process.exitCode = 1; });
