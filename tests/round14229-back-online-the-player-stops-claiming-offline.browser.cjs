// Round w27 (lane w27, library search): the player stops claiming offline when the connection returns.
//
// Measured on the base (65e7e8f): with the browser offline, tapping a row or pressing Load video answers in the player's
// error slot with "You're offline. Playing videos needs internet - everything works again when you're back online." and the
// link is saved to the "Waiting for internet" card. Bring the connection back and the app knows it: the banner leaves,
// round 470's own handler toasts "Back online - saved links are waiting." - and the player's error slot still reads
// "You're offline ... everything works again when you're back online." eleven seconds later. Two sentences on the same
// screen about the same moment, one of them false, and the false one is the one beside the player.
//
// The guard: offline, load a link (the sentence is correct there), come back online, and then nothing on the screen may
// say "You're offline". The recovery path must still work after the change - the saved link's Play still loads it.
//
// Shown able to fail: with the clearing taken out of netState the "nothing on the screen says offline" assertion reports
// playerError :: You're offline. Playing videos needs internet - everything works again when you're back online.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const OFFLINE_LINE = "You're offline. Playing videos needs internet - everything works again when you're back online.";
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [{ id: 'aaaaaaaaaaa', title: 'History row', dur: 300, ts: Date.now() - 60000, t: 30 }]
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);

  const screen = () => p.evaluate(() => {
    const vis = (n) => {
      if (!n || n.hidden) return false;
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      return n.getClientRects().length > 0;
    };
    const pe = document.getElementById('playerError');
    const banner = document.getElementById('offlineBanner');
    const shelf = document.getElementById('offLinks470');
    const saying = [];
    document.querySelectorAll('body *').forEach((n) => {
      if (n.children.length) return;
      const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
      if (!/you'?re offline/i.test(t)) return;
      if (!vis(n)) return;
      saying.push((n.id || n.className || n.tagName.toLowerCase()) + ' :: ' + t.slice(0, 100));
    });
    const fr = document.querySelector('#frameBox iframe');
    return {
      onLine: navigator.onLine,
      banner: vis(banner) ? 'shown' : 'hidden',
      playerError: vis(pe) ? (pe.textContent || '').replace(/\s+/g, ' ').trim() : '(hidden)',
      shelf: shelf && vis(shelf) ? (shelf.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90) : '(no shelf)',
      sayingOffline: saying,
      frame: fr ? (fr.getAttribute('src') || '') : ''
    };
  });

  const ctx = p.context();

  // 1. Offline, the page says so - the state the sentence belongs to.
  await ctx.setOffline(true);
  await p.waitForTimeout(700);
  const off = await screen();
  assert.equal(off.onLine, false, 'the browser reports offline');
  assert.equal(off.banner, 'shown', 'the offline banner is up: ' + JSON.stringify(off));

  // 2. Load a link while offline: the sentence, and the link kept for later.
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://youtu.be/abcdefghijk';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.click('#loadBtn');
  await p.waitForTimeout(1200);
  const tried = await screen();
  assert.equal(tried.playerError, OFFLINE_LINE, 'the player says why nothing played: ' + JSON.stringify(tried));
  assert.match(tried.shelf, /Waiting for internet \(1\)/, 'the link is kept on the waiting card: ' + JSON.stringify(tried));

  // 3. The connection comes back. The app knows it - the banner leaves - so nothing may still say offline.
  await ctx.setOffline(false);
  await p.waitForTimeout(1500);
  const back = await screen();
  assert.equal(back.onLine, true, 'the browser reports online again');
  assert.equal(back.banner, 'hidden', 'the banner has gone: ' + JSON.stringify(back));
  assert.deepEqual(back.sayingOffline, [],
    'nothing on the screen claims offline once the connection is back, and the player does not say "everything works ' +
    'again when you\'re back online" while it is back: ' + JSON.stringify(back.sayingOffline));
  assert.equal(back.playerError, '(hidden)', 'the player slot carries no offline sentence: ' + JSON.stringify(back));

  // 4. And the way out still works: the saved link plays from the waiting card.
  assert.match(back.shelf, /abcdefghijk/, 'the saved link is still on the waiting card: ' + JSON.stringify(back));
  await p.click('#offLinks470 button');
  await p.waitForTimeout(1500);
  const played = await screen();
  assert.match(played.frame, /embed\/abcdefghijk/, 'the saved link loads once the connection is back: ' + JSON.stringify(played));
  assert.equal(played.playerError, '(hidden)', 'no offline sentence is left beside a loaded video: ' + JSON.stringify(played));
  console.log('w27: offline said so, the return dropped the claim, and the saved link still plays');
}).catch((e) => { console.error('GUARD-FAIL', (e && e.message) || e); process.exit(1); });
