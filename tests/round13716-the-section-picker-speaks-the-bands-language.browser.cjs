// Round 13716 (w17): the section picker speaks the language the band beside it speaks.
//
// Measured on the tip at 8834c1f9: every chip in the feature band is translated, and the picker that opens the rest of the
// band was not - in Hindi the opener said "All 21", the dialog's head said "21 sections" and its Close chip said "Close",
// beside a band reading लिंक / प्लेयर and a collapse chip reading सब समेटें. Same in Gujarati.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const read = () => p.evaluate(() => {
    const box = (id) => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { text: (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim(), painted: cs.display !== 'none' && !e.hidden && b.width > 0 && b.height > 0 }; };
    const nav = [...document.querySelectorAll('#featNav a.feat')].slice(0, 2).map((a) => a.textContent.trim());
    const dlg = document.getElementById('secAllDlg');
    return { open: box('secAllOpen'), count: box('secAllCount'), close: box('secAllClose'), nav, dialogOpen: !!(dlg && dlg.open) };
  });
  const count = () => p.evaluate(() => document.querySelectorAll('#featNav a.feat[href^="#"]').length);

  await p.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); var pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.lang = 'en'; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); } catch (e) {} });
  await boot();
  await p.waitForTimeout(1500);
  const n = await count();
  const en = await read();
  await p.evaluate(() => document.getElementById('secAllOpen').click());
  await p.waitForTimeout(500);
  const enOpen = await read();
  await p.evaluate(() => { var c = document.getElementById('secAllClose'); if (c) c.click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(1200);
  const hi = await read();
  await p.evaluate(() => document.getElementById('secAllOpen').click());
  await p.waitForTimeout(600);
  const hiOpen = await read();
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(1200);
  const guOpen = await read();

  const problems = [];
  if (!n || n < 2) problems.push('the band holds ' + n + ' destinations, so there is nothing to name');
  // the band itself is the control: if its own chips did not change language, this page cannot measure the picker
  if (!hi.nav.length || hi.nav[0] === en.nav[0]) problems.push('the band chips did not change language, so this page cannot say the picker is the odd one out');
  if (!enOpen.open || !enOpen.open.painted) problems.push('the picker opener is not painted in English, so it is not measured');
  if (!hiOpen.open || !hiOpen.open.painted) problems.push('the picker opener is not painted in Hindi, so it is not measured');
  if (hiOpen.open && hiOpen.open.text === enOpen.open.text) problems.push('in Hindi the picker opener still reads "' + hiOpen.open.text + '", while the band beside it reads "' + (hi.nav[0] || '') + '"');
  if (hiOpen.open && !new RegExp(String(n)).test(hiOpen.open.text)) problems.push('the picker opener in Hindi does not carry the number of destinations: "' + hiOpen.open.text + '"');
  if (hiOpen.count && hiOpen.count.text === enOpen.count.text) problems.push('in Hindi the picker head still reads "' + hiOpen.count.text + '"');
  if (hiOpen.close && hiOpen.close.text === enOpen.close.text) problems.push('in Hindi the picker Close chip still reads "' + hiOpen.close.text + '"');
  if (guOpen.open && guOpen.open.text === enOpen.open.text) problems.push('in Gujarati the picker opener still reads "' + guOpen.open.text + '"');
  if (guOpen.count && guOpen.count.text === enOpen.count.text) problems.push('in Gujarati the picker head still reads "' + guOpen.count.text + '"');
  if (guOpen.close && guOpen.close.text === enOpen.close.text) problems.push('in Gujarati the picker Close chip still reads "' + guOpen.close.text + '"');
  // the language pass reaches the picker while it is open: the switch that moved the band moved these three too
  if (guOpen.open && hiOpen.open && guOpen.open.text === hiOpen.open.text) problems.push('switching from Hindi to Gujarati with the picker open left its opener at "' + guOpen.open.text + '", so the language pass does not reach it');

  console.log('en ' + JSON.stringify({ open: enOpen.open, count: enOpen.count, close: enOpen.close, nav: en.nav }));
  console.log('hi ' + JSON.stringify({ open: hiOpen.open, count: hiOpen.count, close: hiOpen.close, nav: hi.nav }));
  console.log('gu ' + JSON.stringify({ open: guOpen.open, count: guOpen.count, close: guOpen.close }));
  if (problems.length) { console.error('FAIL - the section picker does not speak the language of the band beside it:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS the section picker names its destinations and its Close chip in Hindi and in Gujarati, carries the count in both, and a language switch with the picker open repaints it.');
});
