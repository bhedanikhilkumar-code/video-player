// Round 16725 (w31): a blocked prefs write does not stop the app from starting.
//
// Measured on the tip at 390x844 with vp-prefs.v1 refusing every write: the page threw four uncaught TypeErrors while it
// booted (Cannot read properties of undefined: reading 'first', 'unshift', 'valid') and never finished starting - the
// same refusal on vp-library.v1 boots fine. savePrefs' repair deleted every key the stored copy did not have, so the
// defaults the app boots on went with the refused write.
//
// This pins: with vp-prefs.v1 refusing writes the app still starts, the history list draws, and a setting the person
// changes is refused with a word rather than taken.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now();
function seedRows() {
  const h = [];
  for (let i = 0; i < 5; i++) h.push({ id: 'bootvid' + String(i).padStart(4, '0'), title: 'video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.setViewportSize({ width: 390, height: 844 });
    // the store the app will try to write back to: a copy that carries only the language, and a device whose prefs
    // store refuses every write - installed as an init script so it survives the reload the seed needs
    await p.context().addInitScript((rows) => {
      try {
        if (!window.__seeded) {
          window.__seeded = true;
          localStorage.clear();
          localStorage.setItem('vp-tour.v1', '1');
          localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
          localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
        }
        const real = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) { if (k === 'vp-prefs.v1') throw new Error('QuotaExceededError'); return real.call(this, k, v); };
      } catch (e) {}
    }, seedRows());
    await p.reload({ waitUntil: 'domcontentloaded' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 120)));
    let started = true;
    try { await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 45000 }); } catch (e) { started = false; }
    assert.ok(started, 'with the prefs store refusing writes the app still starts: ' + JSON.stringify(errors.slice(0, 4)));
    await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 30000 });
    const drawn = await p.evaluate(() => document.querySelectorAll('#histList li[data-vid]').length);
    assert.ok(drawn > 0, 'and the history list draws: ' + drawn);
    assert.equal(errors.length, 0, 'and nothing threw while it started: ' + JSON.stringify(errors.slice(0, 4)));

    // a setting changed on this device is refused with a word, not taken
    await p.evaluate(() => {
      window.__said = [];
      const grab = () => { const t = document.getElementById('vpToast'); const x = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; if (x && window.__said[window.__said.length - 1] !== x) window.__said.push(x); };
      window.__obs = new MutationObserver(grab); window.__obs.observe(document.body, { subtree: true, childList: true, characterData: true }); grab();
    });
    const hit = await p.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /History size:/.test(x.textContent || ''));
      if (!b) return 'no size chip';
      b.click(); return 'clicked ' + (b.textContent || '').trim();
    });
    await p.waitForTimeout(1200);
    const after = await p.evaluate(() => {
      const st = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      return { said: window.__said || [], stored: st.histCap395 || null, body: /could not save|storage is full|blocked/i.test(document.body.innerText || '') };
    });
    assert.ok(after.said.length > 0 || after.body, 'the refused setting says so: ' + JSON.stringify(after));
    assert.ok(!after.stored || after.stored === 20, 'and the store did not take the new size: ' + JSON.stringify(after.stored));
    console.log('PASS a-blocked-prefs-write-does-not-stop-the-app: the app starts, draws, and the refused setting is named (' + hit + ')');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
