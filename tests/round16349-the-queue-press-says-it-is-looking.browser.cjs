// Round 16349 (w15): Queue links says it is looking while it looks.
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');
(async () => {
  await harness(async ({ p, origin }) => {
    // the lookup never answers: every request the downloader makes is left hanging, the way a phone with no signal leaves it
    await p.route('**/*', (route) => {
      const u = route.request().url();
      if (u.indexOf(origin) === 0) return route.continue();
      /* the free server is what hangs: everything the page itself needs still loads */
      return;
    });
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(900);
    const status = () => p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
    const before = await status();
    assert.equal(before, 'YouTube links can\'t be downloaded - play them in the player above. For other sites (for example TikTok, TED, SoundCloud, Streamable) paste the link here.', 'the card starts on its own hint: ' + JSON.stringify(before));
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://soundcloud.com/artist/track-name'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => { const b = document.getElementById('dlQAllBtn'); if (b) b.click(); });
    // the press answers inside two seconds, while the lookup is still hanging
    await p.waitForFunction(() => /^Looking up formats\.\.\.$/.test((document.getElementById('dlStatus') || {}).textContent || ''), null, { timeout: 2000 })
      .catch(async () => { throw new Error('the press said nothing for two seconds: ' + JSON.stringify(await status())); });
    assert.equal(await status(), 'Looking up formats...', 'the press says it is looking');
    // the YouTube skip keeps its own sentence, and the empty box keeps its own
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => { const b = document.getElementById('dlQAllBtn'); if (b) b.click(); });
    await p.waitForTimeout(300);
    const empty = await p.evaluate(() => (document.getElementById('dlError') || {}).textContent || '');
    assert.match(empty, /Paste one or more links first/, 'an empty box still says what it said: ' + JSON.stringify(empty));
    console.log('PASS round16349: the press says "Looking up formats..." while the lookup hangs, and the empty box keeps its own sentence');
  });
})().catch(e => { console.error(e); process.exitCode = 1; });
