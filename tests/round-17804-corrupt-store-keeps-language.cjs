/* Round 17804 (worker 21): a settings store the app cannot read takes the language with it.
 *
 * The sweep in index.html/app-1 copies every vp-* store that fails its shape check to vp-corrupt-<key> and drops the key,
 * and the prefs rule fires when vp-prefs.v1 does not parse. The app then comes up on its defaults, whose lang is "en", so a
 * person who chose Hindi gets an English page - and the one sentence that would explain it ("your settings were reset")
 * is drawn in that same English, so it cannot be read by the person it is for. The corrupt copy keeps the language; the
 * app just never looks at it.
 *
 * Red before the fix: the corrupt store carries "lang":"hi", the page comes up lang="en" and T('Settings') is English.
 * Green after: the page comes up in Hindi and the corrupt copy is still kept for the report.
 */
const path = require('node:path');
const assert = require('node:assert/strict');
require(path.join(__dirname, 'round538-harness.cjs'))(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    // A prefs store that fails JSON.parse the way a half-written one does, with the language still legible in the bytes.
    localStorage.setItem('vp-prefs.v1', '{"lang":"hi","announce":true,"skipShort268":0,"BROKEN');
  });
  await boot();
  await p.waitForTimeout(1600);
  const out = await p.evaluate(() => ({
    lang: document.documentElement.getAttribute('lang'),
    settings: (typeof T === 'function') ? T('Settings') : 'no T()',
    corrupt: localStorage.getItem('vp-corrupt-vp-prefs.v1')
  }));
  assert.equal(out.lang, 'hi', 'a corrupt vp-prefs.v1 that still reads "lang":"hi" left the page in "' + out.lang + '", not hi - the app fell back to its defaults and took the language with it');
  assert.match(out.settings, /[\u0900-\u097F]/, 'the page is not speaking Hindi: T("Settings") came back as "' + out.settings + '"');
  assert.ok(out.corrupt, 'the corrupt store was not kept under vp-corrupt-vp-prefs.v1 - the person has nothing to report');
  console.log('PASS round-17804-corrupt-store-keeps-language.cjs');
});
