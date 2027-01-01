// Round 16334 (w19): a link chip that copied nothing said nothing.
//
// Two chips copy a link and keep it in the clipboard alone: the loop library's link chip (round 406) and the Saved
// moments card's "Copy moments link". Both were written as `if (ok) toast(...)` with no else, so when the browser
// refused the clipboard - a policy, an unfocused document, a page without the permission - the tap produced no
// clipboard entry and no word at all. That is the shape round 15560 fixed for the Float chip: the control's state was
// honest and the silence was the lie.
//
// The refusal is driven for real: navigator.clipboard.writeText rejects AND document.execCommand("copy") returns
// false, so vpCopySafe's own fallback cannot succeed either. The guard proves the refusal is detectable before it
// reads a single result from the click.
const test = require('node:test');
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const VIDEO = 'r13167qa001';
  await p.addInitScript(({ VIDEO }) => {
    try {
      if (localStorage.getItem('vp-16334-seeded') !== '1') {
        localStorage.setItem('vp-16334-seeded', '1');
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
        localStorage.setItem('vp-practice-loops.v1', JSON.stringify({ [VIDEO]: [{ name: 'drill', a: 1, b: 3 }] }));
      }
    } catch (e) {}
    window.__copyRefused = 0;
    try {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: function () { window.__copyRefused++; return Promise.reject(new Error('blocked')); } },
      });
    } catch (e) {}
    try {
      const realExec = document.execCommand.bind(document);
      document.execCommand = function (cmd) {
        if (String(cmd) === 'copy') { window.__copyRefused++; return false; }
        return realExec.apply(document, arguments);
      };
    } catch (e) {}
  }, { VIDEO });

  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(800);

  // premise 1: the stub really is the browser this run talks to
  const stub = await p.evaluate(() => {
    const c = navigator.clipboard && navigator.clipboard.writeText;
    if (typeof c !== 'function') return false;
    return c('x').then(() => false, () => true);
  });
  assert.equal(stub, true, 'premise: the clipboard stub is installed and rejects');

  // premise 2: the app\'s own copy helper reports the refusal, so a refusal is detectable from inside the page
  const helperOk = await p.evaluate(() => new Promise((res) => {
    let seen = null;
    const done = (ok) => { if (seen === null) { seen = ok; res(seen); } };
    if (typeof window.vpCopySafe === 'function') window.vpCopySafe('probe', done);
    else res('no-helper');
    setTimeout(() => { if (seen === null) res('timeout'); }, 4000);
  }));
  assert.equal(helperOk, false, 'premise: vpCopySafe reports ok=false when the clipboard refuses, saw ' + JSON.stringify(helperOk));

  // the loop library row is on the page, with its link chip
  const rows = await p.evaluate(() => {
    const box = document.getElementById('loopLibList296');
    if (!box) return null;
    return [...box.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || '').trim());
  });
  assert.ok(rows && rows.some((l) => /Copy a link to this loop/i.test(l)),
    'premise: the saved loop row carries its link chip, saw ' + JSON.stringify(rows));

  await p.evaluate(() => {
    const box = document.getElementById('loopLibList296');
    const b = [...box.querySelectorAll('button')].find((x) => /Copy a link to this loop/i.test(x.getAttribute('aria-label') || ''));
    b.click();
  });
  // the toast is a queue on this page (the low-end note is already in it), so the sentence is waited for rather than
  // read after a fixed pause; the dialog below is the part that is immediate
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!t && /Could not copy - select the text and copy it by hand\./.test(t.textContent || '');
  }, null, { timeout: 25000 }).catch(() => {});

  const after = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const texts = [...document.querySelectorAll('input, textarea')].map((el) => el.value || '');
    return {
      toast: ((t && t.textContent) || '').replace(/\s+/g, ' ').trim(),
      onScreen: texts.some((v) => /loop=1-3/.test(v)) || /loop=1-3/.test(document.body.innerText || ''),
    };
  });
  assert.match(after.toast, /Could not copy - select the text and copy it by hand\./,
    'a copy the browser refused is said in a sentence a person can read, saw ' + JSON.stringify(after));
  assert.equal(after.onScreen, true,
    'and the refusal points at text that is on screen: the link itself, saw ' + JSON.stringify(after));
  console.log('round16334: ' + JSON.stringify(after));
}).catch((e) => { console.error(e); process.exitCode = 1; });
