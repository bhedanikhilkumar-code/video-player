// Round 12513 (w16): the up-next bar's countdown line is a role="status" region, and the bar rewrites it every second -
// "Next in 10s: Second one", then 9, then 8. A status region announces every change, so a screen-reader user hears the
// whole countdown, each sentence cutting off the one before it. The number is worth saying once, when the countdown
// starts, and once when it actually plays; the ticking is for the eye.
//
// Measured on the tip with the fake clock: ten writes into the status region during a ten-second countdown.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.clock.install();
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.upnextSecs = 10; pr.autoCont = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'dQw4w9WgXcQ', title: 'First one' }, { id: 'aqz-KE-bpKQ', title: 'Second one' }],
      favs: [], hist: [], later: [],
    }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.clock.runFor(2500);
  await fake.install(p);
  await p.evaluate(() => {
    const inp = document.querySelector('#url, #linkInput, input[type="url"]');
    inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await p.clock.runFor(1500);

  await p.evaluate(() => {
    window.__said = [];
    document.querySelectorAll('[role="status"],[aria-live]').forEach((el) => {
      new MutationObserver(() => window.__said.push({ id: el.id || null, text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) }))
        .observe(el, { childList: true, characterData: true, subtree: true });
    });
  });

  const f = fake.playerFrame(p);
  await f.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {} });
  for (let i = 0; i < 80; i++) await p.clock.runFor(150);

  const said = await p.evaluate(() => window.__said);
  const countdown = said.filter((s) => /^Next in \d+s: /.test(s.text));
  console.log('live-region writes during a ten-second countdown: ' + said.length + ', of them countdown ticks: ' + countdown.length);
  for (const s of said.slice(0, 12)) console.log('  ' + s.id + ': ' + s.text);
  assert.ok(
    countdown.length <= 2,
    'the countdown says its number once or twice, not once a second (' + countdown.length + ' countdown announcements: ' + JSON.stringify(countdown.map((c) => c.text)) + ')'
  );
});
