// Round 9490 (w2): the state the copy chips report is translated, not just the word "Copied".
//
// Walking the app in Hindi, six chips answered with a half-translated sentence: "कॉपी हुआ: Muted", "कॉपी हुआ:
// Paused", "कॉपी हुआ: Metadata", "कॉपी हुआ: Not seeking", "कॉपी हुआ: Empty", "कॉपी हुआ: Nothing". The lead-in was
// translated and the value beside it was a raw English word. The value goes through T() now.
//
// The check loads a file, presses each chip in Hindi and in Gujarati, and reads the toast: the whole sentence has to
// be in the language, and the state still has to be the right one (a muted video says the muted word).
const assert = require('node:assert/strict');
const path = require('node:path');

const DEV = /[\u0900-\u097F]/;
const GUJ = /[\u0A80-\u0AFF]/;

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9192-dark-frame.mp4'));
    await p.waitForFunction(() => lpVideo.readyState >= 2);
    await p.waitForTimeout(700);

    for (const id of ['lpCopyMuteBtn', 'lpCopyPlayStateBtn', 'lpCopyReadyBtn', 'lpCopyNetBtn', 'lpCopyPreloadBtn', 'lpCopySeekBtn']) {
      await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t && t.classList.contains('show')) t.click(); });
      await p.waitForTimeout(120);
      await p.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, id);
      // The copy settles asynchronously - the clipboard, then a fallback within 1.5 s - and the note follows it.
      const said = await p.waitForFunction(() => {
        const e = document.getElementById('vpToast');
        return e && e.classList.contains('show') ? e.textContent.replace(/\s+/g, ' ').trim() : false;
      }, null, { timeout: 4000 }).then((h) => h.jsonValue()).catch(() => '');
      assert.ok(said, lang + ': ' + id + ' says something');
      const script = lang === 'hi' ? DEV : GUJ;
      assert.ok(script.test(said), lang + ': ' + id + ' answers in this language (' + said + ')');
      assert.ok(!/[A-Za-z]{3,}/.test(said.replace(/\(\d+%\)/g, '')), lang + ': ' + id + ' has no English word left in it (' + said + ')');
    }

    // The value is still the right one: a muted video says the muted word, not the sound-on one.
    await p.evaluate(() => { lpVideo.muted = true; });
    const readToast = async () => {
      await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t && t.classList.contains('show')) t.click(); });
      await p.waitForTimeout(150);
      await p.evaluate(() => document.getElementById('lpCopyMuteBtn').click());
      return p.waitForFunction(() => {
        const e = document.getElementById('vpToast');
        return e && e.classList.contains('show') ? e.textContent.replace(/\s+/g, ' ').trim() : false;
      }, null, { timeout: 4000 }).then((h) => h.jsonValue()).catch(() => '');
    };
    await p.evaluate(() => { lpVideo.muted = true; });
    const muted = await readToast();
    await p.evaluate(() => { lpVideo.muted = false; lpVideo.volume = 0.5; });
    const on = await readToast();
    assert.notEqual(muted, on, lang + ': muted and sound-on read differently (' + muted + ' / ' + on + ')');
    assert.ok(/50/.test(on), lang + ': the sound-on answer still carries the volume (' + on + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the copy chips answer in Hindi and Gujarati, with the right state in them');
}).catch((e) => { console.error(e); process.exitCode = 1; });
