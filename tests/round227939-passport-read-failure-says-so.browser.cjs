// Round 227939 (w6): the passport import had no error handler. Every other file import in the app says something when the
// browser cannot read the file; this one did nothing and said nothing at all, so a person who picked the passport from a
// place the browser cannot open got a silent no-op. Measured on main: no message, no toast, nothing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.addInitScript(() => {
    window.__toasts = [];
    const obs = new MutationObserver(() => {
      const t = document.getElementById('vpToast');
      if (t && t.textContent.trim()) window.__toasts.push(t.textContent.trim());
    });
    document.addEventListener('DOMContentLoaded', () => obs.observe(document.body, { subtree: true, childList: true, characterData: true }));
  });
  await p.goto(origin + '/index.html?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#passImpFile449', { state: 'attached', timeout: 40000 });
  await p.evaluate(() => {
    window.FileReader = function () { this.onload = null; this.onerror = null; };
    window.FileReader.prototype.readAsText = function () { const self = this; setTimeout(() => { if (self.onerror) self.onerror(new Event('error')); }, 0); };
    const inp = document.getElementById('passImpFile449');
    const dt = new DataTransfer();
    dt.items.add(new File(['x'], 'passport.json', { type: 'application/json' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  });
  let said = null;
  try {
    await p.waitForFunction(() => window.__toasts.length > 0, null, { timeout: 8000 });
    said = (await p.evaluate(() => window.__toasts[window.__toasts.length - 1])).trim();
  } catch (e) { said = null; }
  assert.equal(said, 'Could not read that file - pick it again.', 'a passport the browser cannot read says so instead of doing nothing: ' + said);
  console.log('Round 227939: a passport file that cannot be read says so and says to pick it again');
});
