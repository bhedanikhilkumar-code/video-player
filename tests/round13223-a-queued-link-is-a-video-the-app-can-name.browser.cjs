// GUARD-BUDGET: 90 s - measured against a 5 s default; it opens a queued link, waits for the app's own oEmbed lookup to be
// answered, and saves a moment through the app's own control.
// Run: node tests/round13223-a-queued-link-is-a-video-the-app-can-name.browser.cjs
// Round 13223 (lane 13): the fixture that stands in for the player answered the player document and let the app's oEmbed
// lookup fall through to a network the harness blocks, so no queued link ever had a title. Without a title the app paints
// no session for a link: the lock screen's controls are never registered and every round that needed a link video to be
// current - the album position for a queue, next and previous between saved moments - could not be driven at all.
//
// The fixture answers the lookup now, the way the service answers it. This guard is the proof that a queued link is a video
// the app can name: the session carries the title the fixture gave, the session's own controls are registered, and a moment
// saved through the app's own control reads back in the app's own list.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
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

  await p.click('#plPasteBtn').catch(() => {});
  await p.evaluate(() => {
    const box = document.getElementById('plPasteBox');
    box.value = ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=9bZkp7q19f0'].join('\n');
    box.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('plPasteAdd').click();
  });
  await p.waitForFunction(() => {
    const q = document.getElementById('queueList');
    return !!(q && q.children.length === 2);
  }, null, { timeout: 20000 });
  await p.evaluate(() => document.querySelector('#queueList > li .lib-open').click());

  // The app names a link from its oEmbed lookup; the fixture answers that lookup, so the name is the fixture's own.
  await p.waitForFunction((want) => {
    const m = navigator.mediaSession.metadata;
    return !!m && m.title === want;
  }, fake.OEMBED_TITLE, { timeout: 20000 }).catch(async () => {
    const m = await p.evaluate(() => { const x = navigator.mediaSession.metadata; return x ? x.title : null; });
    assert.equal(m, fake.OEMBED_TITLE, 'the session names the queued link from the answered lookup, saw ' + JSON.stringify(m));
  });
  const artist = await p.evaluate(() => navigator.mediaSession.metadata.artist);
  assert.equal(artist, fake.OEMBED_AUTHOR, 'the session carries the channel the lookup named, saw ' + JSON.stringify(artist));

  const handlers = await p.evaluate(() => Object.keys(window.__handlers).filter((k) => typeof window.__handlers[k] === 'function'));
  assert.ok(handlers.includes('nexttrack') && handlers.includes('previoustrack'),
    'a painted session registers its next and previous controls, saw ' + JSON.stringify(handlers));

  // And the video is current enough for the app's own moment control: the moment it saves reads back in the app's list.
  await p.evaluate(() => document.getElementById('markAddBtn').click());
  await p.waitForFunction(() => {
    const d = document.getElementById('vpAskBg');
    if (!d) return false;
    try { if (d.matches(':popover-open')) return true; } catch (e) {}
    return d.hasAttribute('open') || getComputedStyle(d).display !== 'none';
  }, null, { timeout: 10000 });
  await p.fill('#vpAskBg .vp-ask-in', 'Opening');
  await p.evaluate(() => {
    const row = document.querySelector('#vpAskBg .vp-ask-row');
    const btns = row ? Array.from(row.querySelectorAll('button')) : [];
    (btns[btns.length - 1] || btns[0]).click();
  });
  await p.waitForFunction(() => /Opening/.test((document.getElementById('markList') || {}).textContent || ''), null, { timeout: 10000 })
    .catch(async () => {
      const t = await p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');
      assert.match(t, /Opening/, 'a moment saved through the app control reads back in the app list, saw ' + JSON.stringify(t.slice(0, 120)));
    });

  console.log('PASS 13223: a queued link is named from the answered lookup, its session controls register, and its moment saves');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13223: ' + e.message); process.exit(1); });
