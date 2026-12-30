/* Round 13146 (w19): GUARD-BUDGET: 240 s - measured, not chosen. This audit walks every focusable control in the
   app with every section open, and the 30 s default cut it off mid-audit - which is why a red audit on main read
   as a budget failure for hours. Timed alone, polled for the guard's own PASS line: one pass takes about 77 s, timed twice on a box under load (cpu pressure some avg10 between 30% and 70%). A full run is two passes - the harness runs the audit at 390 and then again at 320 with a coarse pointer - so the worst full run measured about 154 s, and the 240 above is that reading plus headroom. Round 13127 set round
   13097's budget the same way. */
/* Round 8304: an audit of every focusable control in the app, because round 8303 found one that had opted out of
   the focus ring and nobody would have found it by looking where they expected a defect. The subtitle search box
   set outline: none at ID specificity, so the app's 3px :focus-visible ring never reached it: a keyboard user got
   a one-pixel border tint and the soft glow, and in high contrast nothing at all.

   So this walks every focusable control - every section opened, every details expanded - focuses each one and
   reads its computed outline. Two rules:
     1. every reachable control must have a real ring: an outline that is not none and at least 2px wide;
     2. the one declared exception must still be exactly what it is declared to be. #lpSeekBar sets
        outline: none !important on purpose (index.html, round 3572): it draws its own two-tone inset ring inside
        the bar, which the same audit cannot see as an outline. If that exception ever disappears the entry goes
        stale and this fails, so nobody removes the rule by "fixing" the list.
   The same sweep runs in high contrast and in forced colours, where a control can pass at 3px and lose its ring
   when the mode thickens borders or the browser recolours the outline. */
const fx = require('./vp-fixtures.cjs');

const DECLARED = ['lpSeekBar'];   // draws its own inset two-tone ring; outline: none is deliberate

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const sweep = () => p.evaluate((declared) => {
    document.querySelectorAll('details').forEach(d => { d.open = true; });
    document.querySelectorAll('section.sec-collapsed').forEach(s => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    const sel = 'a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])';
    const all = Array.from(document.querySelectorAll(sel)).filter(e => !e.disabled && e.type !== 'hidden');
    const bare = [], seen = {};
    let checked = 0;
    for (const e of all) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (!(e.offsetParent !== null || cs.position === 'fixed')) continue;
      e.focus({ preventScroll: true });
      if (document.activeElement !== e) continue;
      checked++;
      const c = getComputedStyle(e);
      const w = parseFloat(c.outlineWidth) || 0;
      const noRing = c.outlineStyle === 'none' || w < 2;
      const id = e.id || String(e.className).slice(0, 30) || e.tagName;
      if (noRing) { bare.push(id); seen[id] = true; }
    }
    return { checked, bare, declaredStillBare: declared.filter(d => seen[d]) };
  }, DECLARED);

  const run = async (mode, theme) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.emulateMedia({ forcedColors: mode === 'forced' ? 'active' : 'none' });
    await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true, theme:t})); }, theme);
    await p.goto(origin + '?cb=audit' + mode, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(500);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1200);
    if (mode === 'hc') await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
    await p.waitForTimeout(200);
    const r = await sweep();
    return { mode, ...r };
  };

  const out = [];
  out.push(await run('light', 'light'));
  out.push(await run('dark', 'dark'));
  out.push(await run('hc', 'dark'));
  out.push(await run('forced', 'light'));

  console.log('AUDIT ' + JSON.stringify(out));
  const problems = [];
  for (const r of out) {
    if (r.checked < 1000) { problems.push(r.mode + ': only ' + r.checked + ' controls were reachable, so this measured nothing worth trusting'); continue; }
    const unexpected = r.bare.filter(id => !DECLARED.includes(id));
    if (unexpected.length) problems.push(r.mode + ': ' + unexpected.length + ' control(s) have no focus ring: ' + JSON.stringify(unexpected.slice(0, 8)));
    // the declared exception must still be bare, or the list has gone stale and nobody said so
    for (const d of DECLARED) if (!r.declaredStillBare.includes(d)) problems.push(r.mode + ': ' + d + ' is listed as a deliberate exception but now has an outline - remove it from the list in the same change that gave it one');
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 8304: every reachable control has a focus ring in light, dark, high contrast and forced colours, and the seek bar\'s declared exception is still exactly that');
});
