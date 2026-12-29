// Round 13434 (w11): the month report counts the watching it has, instead of denying it.
//
// The Month report chip floored each day of the calendar month to whole seconds, summed them, and then refused outright:
// "No watching this month yet." So a device holding 0.4 s this month was told nothing was watched, while the panel above it
// read "Today: under a minute". Round 9606 put that rule on the panel, its chart, the calendar and the saved files, and
// rounds 13425 and 13427 gave it to the week and month cards; a surface that refuses to draw is worse than one that draws
// a zero.
//
// Measured on the base (fece2185) through the app's own path: one play (the app's own play counter) and 0.4 s of watching
// (the app's own accrual), the panel reads "Today: under a minute" and the report chip answers with the toast
// "No watching this month yet." and no file at all.
// After: the report is saved, its total reads "under a minute", the week and day rows say "under a minute" for that
// watching, and a month of whole seconds still prints its time.
// GUARD-BUDGET: 45 s - measured 20.2 s in this box's own pool on 2026-12-26, plus margin.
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
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [], favs: [], later: [], qcur: 0,
        hist: [{ id: 'bbbbbbbbbbb', title: 'Beta', done: true }, { id: 'ccccccccccc', title: 'Gamma' }],
      }));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = 'en'; pr.upnextSecs = 0;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);

    // The report is a text file: the Blob it saves is captured here, so the file can be read as words. The note the chip
    // answers with is captured too, whichever way it is raised.
    await p.evaluate(() => {
      window.__blobs = [];
      window.__toasts = [];
      const oc = URL.createObjectURL;
      URL.createObjectURL = function (b) { try { window.__blobs.push(b); } catch (e) {} return oc.apply(this, arguments); };
      const ot = window.toast;
      window.toast = function (msg) { try { window.__toasts.push(String(msg)); } catch (e) {} return ot.apply(this, arguments); };
    });

    const watch = async (secs) => {
      await p.evaluate((d) => {
        window.__vpStatsAdd8825(d, 'dQw4w9WgXcQ');
        window.dispatchEvent(new Event('pagehide'));
      }, secs);
      await p.waitForTimeout(400);
    };
    const report = async () => {
      const el = await p.$('#statsMonthReportBtn');
      assert.ok(el, 'the stats card carries its month report chip');
      await el.evaluate((n) => n.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(200);
      await p.evaluate(() => { window.__blobs = []; window.__toasts = []; const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
      await el.click();
      await p.waitForTimeout(900);
      return p.evaluate(async () => {
        const t = document.getElementById('vpToast');
        const blob = window.__blobs[0];
        return {
          text: blob ? await blob.text() : '',
          toasts: window.__toasts.slice(),
          note: t ? (t.textContent || '').trim() : '',
        };
      });
    };
    const today = () => p.evaluate(() => ((document.getElementById('statsToday') || {}).textContent || '').trim());

    // One play, and less than a second of watching: the app's own play counter and its own accrual, with the sub-second
    // delta a player's first tick carries.
    await p.evaluate(() => { window.__vpCountPlay7539('dQw4w9WgXcQ', true); });
    await watch(0.4);
    assert.match(await today(), /under a minute/,
      'the panel calls this state watching - "Today: under a minute" - and that is the fact the report has to agree with');

    const sub = await report();
    const said = (sub.toasts.join(' | ') + ' | ' + sub.note).replace(/\s+/g, ' ').trim();
    assert.ok(!/No watching this month yet/.test(said),
      'the report does not deny a month it watched - the panel above it says "Today: under a minute" about the same '
      + 'watching, and the chip answered with its own words: ' + JSON.stringify(said));
    assert.ok(sub.text, 'the report was saved at all: ' + JSON.stringify(said));
    assert.match(sub.text, /Total watched: under a minute/,
      'the saved report does not call that month "0 sec" either. It read:\n' + sub.text);
    assert.ok(!/No watching/.test(sub.text),
      'no row of the report calls the month\'s watching "No watching". It read:\n' + sub.text);

    // And the whole seconds it does have still read as seconds, not as the new phrase.
    await watch(2.6);
    const whole = await report();
    assert.match(whole.text, /Total watched: 3 sec/,
      'a month of whole seconds still prints its time:\n' + whole.text);
  });
  console.log('round13434: the month report counts the watching it has');
})().catch((e) => { console.error('round13434 FAIL: ' + (e && e.message)); process.exit(1); });
