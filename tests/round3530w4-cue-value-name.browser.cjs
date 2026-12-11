/* Round 3530: the two custom cue-value fields are each wrapped in a <label> that
   already owns a <select>, so the label associates with the select and the input
   is left with no accessible name. Screen readers announce an unnamed edit field. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=cue3530', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const nameOf = (id) => p.evaluate((id) => {
    const e = document.getElementById(id);
    if (!e) return null;
    const aria = (e.getAttribute('aria-label') || '').trim();
    const by = e.getAttribute('aria-labelledby');
    const byText = by ? (document.getElementById(by) || {}).textContent || '' : '';
    const lab = e.labels && e.labels.length ? (e.labels[0].textContent || '').trim() : '';
    return { name: aria || byText.trim() || lab, labels: e.labels ? e.labels.length : 0, hidden: e.hidden };
  }, id);
  const yc = await nameOf('ycSeekVal514');
  const pc = await nameOf('pcSeekVal509');
  const unnamed = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('input,select,textarea').forEach((e) => {
      if (e.type === 'hidden' || e.type === 'file') return;
      const aria = (e.getAttribute('aria-label') || '').trim();
      const by = e.getAttribute('aria-labelledby');
      const byText = by ? (document.getElementById(by) || {}).textContent || '' : '';
      const lab = e.labels && e.labels.length ? (e.labels[0].textContent || '').trim() : '';
      if (!(aria || byText.trim() || lab)) out.push(e.id || e.tagName);
    });
    return out;
  });
  console.log('MEASURED ' + JSON.stringify({ yc, pc, unnamed }));
  const problems = [];
  if (!yc) problems.push('the YouTube cue value field is not in the page');
  if (!pc) problems.push('the playback cue value field is not in the page');
  if (yc && !yc.name) problems.push('the YouTube cue value field has no accessible name');
  if (pc && !pc.name) problems.push('the playback cue value field has no accessible name');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3530: both custom cue value fields carry an accessible name');
});
