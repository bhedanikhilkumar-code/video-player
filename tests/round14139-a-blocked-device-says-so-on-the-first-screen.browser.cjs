// Round 14139 (w3-storage): a blocked device says so on the first screen and in a live region, and the storage card is open.
// Measured on the base with the block in place before the scripts ran: the page does say it, twice, but the storage card's
// hint sits at 1442px and the live line at 15802px on a 720px viewport - a person who never scrolls sees a normal page.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  // The harness has already booted this page twice with a working device. That is the healthy case, and it must not show
  // a blocked line at all - the family rule: a healthy store is untouched and says nothing.
  const healthy = await p.evaluate(() => {
    const live = Array.from(document.querySelectorAll('[aria-live],[role="status"],[role="alert"]'));
    const says = live.filter((el) => /could not read this device/i.test(el.textContent || ''));
    const banner = document.getElementById('storBlockedBanner14139');
    return { liveSaysIt: says.length, bannerPresent: !!banner, bannerHidden: banner ? banner.hidden : null };
  });
  assert.equal(healthy.liveSaysIt, 0, 'a device that can be read says nothing about blocked storage: ' + JSON.stringify(healthy));
  assert.ok(healthy.bannerPresent === false || healthy.bannerHidden === true,
    'a device that can be read shows no blocked line: ' + JSON.stringify(healthy));

  // Now the same page on a browser that refuses this site its storage, with the block in place before the scripts run.
  await c.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { const e = new Error('The operation is insecure.'); e.name = 'SecurityError'; throw e; },
    });
  });
  await boot();
  await p.waitForTimeout(1200);
  const seen = await p.evaluate(() => {
    const live = Array.from(document.querySelectorAll('[aria-live],[role="status"],[role="alert"]'));
    const says = live.filter((el) => /could not read this device/i.test(el.textContent || ''));
    const boxes = says.map((el) => {
      const r = el.getBoundingClientRect();
      return { id: el.id || '', top: Math.round(r.top), h: Math.round(r.height),
        inFirstScreen: r.top >= 0 && r.top < window.innerHeight && r.height > 0 };
    });
    const card = document.getElementById('storageCard298');
    const banner = document.getElementById('storBlockedBanner14139');
    return { viewportH: window.innerHeight, liveSaysIt: says.length, boxes,
      inFirstScreen: boxes.filter((b) => b.inFirstScreen),
      cardOpen: card ? card.open : null,
      bannerText: banner ? (banner.textContent || '').slice(0, 90) : '',
      bannerHidden: banner ? banner.hidden : null };
  });
  assert.ok(seen.liveSaysIt >= 1, 'the page says the device storage cannot be read, in a live region: ' + JSON.stringify(seen));
  assert.ok(seen.inFirstScreen.length >= 1,
    'the line is in a live region and has a box inside the first screen: ' + JSON.stringify(seen));
  assert.equal(seen.cardOpen, true, 'the storage card is open so the detail is one tap away: ' + JSON.stringify(seen));
  assert.equal(seen.bannerHidden, false, 'the first-screen line is shown, not merely present: ' + JSON.stringify(seen));
  assert.match(seen.bannerText, /could not read this device/i, 'the first-screen line is the blocked-storage sentence: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('PASS a blocked device says so on the first screen and in a live region, the storage card is open, and a device that can be read says nothing');
}).catch((error) => { console.error(error); process.exitCode = 1; });
