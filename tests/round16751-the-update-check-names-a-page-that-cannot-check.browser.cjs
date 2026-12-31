// Round 16751 (w14): the update check names a page that cannot check, not a page that lacks https.
//
// Measured on an http://localhost page (isSecureContext true, serviceWorker in navigator, no registration): pressing
// "Check for updates" answered "Update check needs a secure (https) page." - a reason that is false there, because the
// browser would allow the check on that page. The honest sentence for it already exists in the app.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const HTTPS_LINE = 'Update check needs a secure (https) page.';
const NOCOPY_LINE = 'Could not check - this page has no saved copy to update yet. Reload it and try again.';

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await new Promise(r => setTimeout(r, 1500));
    const page = await p.evaluate(async () => ({
      secure: window.isSecureContext,
      hasSW: 'serviceWorker' in navigator,
      reg: !!(navigator.serviceWorker && await navigator.serviceWorker.getRegistration().catch(() => null)),
    }));
    assert.equal(page.secure, true, 'this guard needs a page the browser treats as a secure context');
    assert.equal(page.hasSW, true, 'this guard needs a browser with serviceWorker');
    assert.equal(page.reg, false, 'this guard needs a page with no worker registration, so the check cannot run');
    const pressed = await p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('button, .chip')).find(x => (x.textContent || '').trim() === 'Check for updates');
      if (!b) return false;
      b.click();
      return true;
    });
    assert.equal(pressed, true, 'the Check for updates chip is on the page');
    let line = '';
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 400));
      line = await p.evaluate(() => {
        const b = Array.from(document.querySelectorAll('button, .chip')).find(x => (x.textContent || '').trim() === 'Check for updates');
        const box = b && b.parentElement;
        return box ? (box.innerText || '').replace(/\s+/g, ' ').trim() : '';
      });
      if (line.indexOf(HTTPS_LINE) >= 0 || line.indexOf(NOCOPY_LINE) >= 0) break;
    }
    assert.equal(line.indexOf(HTTPS_LINE) >= 0, false,
      'a page whose isSecureContext is true must not be told the check needs a secure (https) page: ' + JSON.stringify(line.slice(0, 200)));
    assert.equal(line.indexOf(NOCOPY_LINE) >= 0, true,
      'the page with no saved copy must hear the sentence the app already has for it: ' + JSON.stringify(line.slice(0, 200)));
  });
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
