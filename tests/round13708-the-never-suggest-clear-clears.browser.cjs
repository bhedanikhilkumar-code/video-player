// Round 13708 (w11): the never-suggest clear clears.
//
// The Settings and help card's "Clear the never-suggest list" chip called vpConfirm with the callback where the OK label goes,
// so the dialog printed the function body as a button and never called it. Measured on the base: the dialog reads "Clear the
// never-suggest list?" with Cancel and a button labelled "function doClear() { prefs.never316 = []; ... }"; clicking that button
// changed no key, left the two ids in place and showed no toast. This guard holds both halves: the confirm button is a label,
// and confirming actually empties the list while Cancel leaves it alone.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      localStorage.clear();
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = 'en';
      pr.never316 = ['aaaaaaaaaaa', 'bbbbbbbbbbb'];
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1600);

    const never = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').never316 || []).length; } catch (e) { return 'unreadable'; } });
    const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    const dialog = () => p.evaluate(() => {
      const d = Array.from(document.querySelectorAll('[role="dialog"], dialog, .modal, .sheet')).find((el) => el.offsetParent !== null || el.open);
      if (!d) return null;
      return {
        message: (d.querySelector('.vp-ask-msg') || d).textContent ? ((d.querySelector('.vp-ask-msg') || d).textContent || '').replace(/\s+/g, ' ').trim() : '',
        buttons: Array.from(d.querySelectorAll('button')).map((b) => (b.textContent || '').trim()),
      };
    });
    const openChip = async () => {
      const shown = await p.evaluate(() => { const b = document.getElementById('neverClr316'); return !!(b && b.offsetParent !== null); });
      if (!shown) {
        const opened = await p.evaluate(() => {
          const help = document.getElementById('help') || document.querySelector('.help');
          if (!help) return false;
          const sum = help.querySelector('summary, [role="button"], h2, h3, button');
          if (!sum) return false;
          sum.click();
          return true;
        });
        assert.ok(opened, 'the Settings and help card could be opened the way a person opens it');
        await p.waitForTimeout(900);
      }
      const visible = await p.evaluate(() => { const b = document.getElementById('neverClr316'); return !!(b && b.offsetParent !== null); });
      assert.ok(visible, 'the Clear the never-suggest list chip is visible once its card is open');
      await p.evaluate(() => { const b = document.getElementById('neverClr316'); if (b) b.click(); });
      await p.waitForTimeout(700);
    };

    assert.equal(await never(), 2, 'the fixture starts with two never-suggest ids');

    // 1. The dialog asks a plain question and offers a plain label, not the source of the callback.
    await openChip();
    const d1 = await dialog();
    assert.ok(d1, 'clicking the chip opens a confirm dialog');
    assert.match(d1.message, /never-suggest/i, 'the dialog names what it is about to clear: ' + JSON.stringify(d1.message));
    const okLabel = d1.buttons.find((b) => !/^cancel$/i.test(b));
    assert.ok(okLabel !== undefined, 'the dialog offers a button besides Cancel: ' + JSON.stringify(d1.buttons));
    assert.doesNotMatch(okLabel, /function\s|prefs\.never316|savePrefs/, 'the confirm button is a label, not a function body: ' + JSON.stringify(okLabel));

    // 2. Cancel leaves the list alone.
    await p.evaluate(() => {
      const d = Array.from(document.querySelectorAll('[role="dialog"], dialog, .modal, .sheet')).find((el) => el.offsetParent !== null || el.open);
      const b = d && Array.from(d.querySelectorAll('button')).find((x) => /^cancel$/i.test((x.textContent || '').trim()));
      if (b) b.click();
    });
    await p.waitForTimeout(800);
    assert.equal(await never(), 2, 'Cancel leaves both never-suggest ids in place');

    // 3. Confirming empties the list and says so.
    await openChip();
    await p.evaluate(() => {
      const d = Array.from(document.querySelectorAll('[role="dialog"], dialog, .modal, .sheet')).find((el) => el.offsetParent !== null || el.open);
      if (!d) return;
      const b = Array.from(d.querySelectorAll('button')).find((x) => !/^cancel$/i.test((x.textContent || '').trim()));
      if (b) b.click();
    });
    /* Round 17140 (lane w27) repair: this read the store and the toast once, 1200 ms after the confirm, so a loaded box that
       took longer to clear and paint made the guard red on an app that was right. It now waits for the store to empty and
       then for the toast to say the line, up to 5 s and 3 s, and the assertions below are unchanged. */
    await p.waitForFunction(() => {
      try { const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); return (prefs.never316 || []).length === 0; } catch (e) { return false; }
    },null,  { timeout: 5000 }).catch(() => {});
    await p.waitForFunction(() => /Never-suggest list cleared/.test(((document.getElementById('vpToast') || {}).textContent || '')),null,  { timeout: 3000 }).catch(() => {});
    const left = await never();
    assert.equal(left, 0, 'confirming the clear empties the never-suggest list, and it held ' + JSON.stringify(left));
    assert.match(await toast(), /Never-suggest list cleared/, 'the app says the list was cleared: ' + JSON.stringify(await toast()));

    console.log('PASS never-suggest-clear: the dialog offers a plain label (' + JSON.stringify(okLabel) + '), Cancel keeps both ids, and confirming empties the list and says "Never-suggest list cleared."');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
