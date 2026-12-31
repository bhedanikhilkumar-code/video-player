// Round 14064 (w17): every control whose accessible name is set by aria-label or aria-labelledby keeps the words a person
// reads on it, in every language the app ships. WCAG 2.5.3 Label in Name: a voice-control user says what they see, so the
// name has to contain the visible label.
//
// Two toggles did not: #crossPauseChk shows "Pause when another tab plays" and named itself "Pause this tab when another
// tab or the installed app starts a video."; #backNavChk shows "Back button returns to the previous video (with a link
// open)" and named itself "Back goes to the previous video you opened, instead of leaving the app.". Saying the visible
// words matched neither control.
//
// Two instrument faults had to go first, and each reported controls that were fine:
//   - an implicit <label> WRAPS its control, so the label's textContent contains the control's own text (a select's whole
//     option list, a checkbox's own words): the label's text is read with the control taken out of it, otherwise 42
//     controls read as mismatched;
//   - a select's option list and an input's value are not the control's visible label, so a control with no <label> is
//     out of scope rather than compared against its options: that kept 8 more.
// The rule is the accessible-name order: aria-labelledby > aria-label > label/alt > text content > title. Only the first
// two override visible text, so only they can break this rule; a title loses to the text content and is not a violation.
const assert = require('node:assert');
const CHECK = () => {
  const norm = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const strip = (s) => norm(s).replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const ownText = (el) => { const c = el.cloneNode(true); for (const n of c.querySelectorAll('[aria-hidden="true"],script,style')) n.remove(); return norm(c.textContent); };
  const visibleLabel = (el) => {
    if (el.labels && el.labels.length) {
      const parts = [];
      for (const l of el.labels) {
        if (!l.getClientRects().length) continue;
        const c = l.cloneNode(true);
        for (const inner of c.querySelectorAll('input,select,textarea,button,script,style,[aria-hidden="true"]')) inner.remove();
        if (norm(c.textContent)) parts.push(c.textContent);
      }
      if (norm(parts.join(' '))) return { vis: norm(parts.join(' ')), from: 'label' };
    }
    if (el.tagName === 'SELECT' || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return null;
    const t = ownText(el);
    if (t) return { vis: t, from: 'text' };
    return null;
  };
  const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"]), [role="button"], [role="link"], [role="checkbox"], [role="tab"], [role="switch"]';
  const out = [], counted = { total: 0, overridden: 0 };
  for (const el of document.querySelectorAll(sel)) {
    if (!el.getClientRects().length) continue;
    if (el.closest('[aria-hidden="true"]') || el.closest('[inert]')) continue;
    counted.total++;
    let nm = null;
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = lb.split(/\s+/).map((id) => document.getElementById(id)).filter(Boolean).map((n) => n.textContent).join(' '); if (norm(t)) nm = { name: norm(t), src: 'aria-labelledby' }; }
    if (!nm) { const al = el.getAttribute('aria-label'); if (al && norm(al)) nm = { name: norm(al), src: 'aria-label' }; }
    if (!nm) continue;
    counted.overridden++;
    const vis = visibleLabel(el);
    if (!vis) continue;
    if (strip(nm.name).includes(strip(vis.vis))) continue;
    out.push({ tag: el.tagName, id: el.id || '', cls: String(el.className).slice(0, 26), src: nm.src, name: nm.name.slice(0, 110), vis: vis.vis.slice(0, 110) });
  }
  return { out, counted, lang: document.documentElement.lang };
};
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot(); await p.waitForTimeout(2500); await p.setViewportSize({ width: 1000, height: 900 });
  await p.evaluate(() => { for (const sec of document.querySelectorAll('section.sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); } for (const d of document.querySelectorAll('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (s) s.click(); } });
  await p.waitForTimeout(1200);
  const seen = {};
  for (const lang of ['en', 'hi']) {
    if (lang !== 'en') { await p.locator('#langBtn').click(); await p.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 30000 }); await p.waitForTimeout(800); }
    const res = await p.evaluate(CHECK);
    assert.equal(res.lang, lang, 'the language the guard measures must be the one the app painted');
    seen[lang] = res;
    console.log('  ' + lang + ': ' + res.counted.total + ' controls with a box and not hidden from the tree, ' + res.counted.overridden + ' named by aria-label/labelledby, ' + res.out.length + ' whose name does not contain the visible text');
    for (const r of res.out.slice(0, 10)) console.log('    FAIL ' + r.tag.toLowerCase() + (r.id ? '#' + r.id : r.cls ? '.' + r.cls : '') + ' [' + r.src + '] vis="' + r.vis + '" name="' + r.name + '"');
    assert.equal(res.out.length, 0, lang + ' has ' + res.out.length + ' control(s) whose accessible name does not contain the visible label');
    assert.ok(res.counted.total > 1000, lang + ' measured only ' + res.counted.total + ' controls - the population did not open');
    assert.ok(res.counted.overridden > 200, lang + ' found only ' + res.counted.overridden + ' overridden names - the rule is not reaching the page');
  }
  // mutation self-check: a control whose name drops the visible words has to come out, or a green here is empty
  const mut = await p.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'w17MutLabel';
    b.textContent = 'Save changes';
    b.setAttribute('aria-label', 'Store the draft');
    document.body.appendChild(b);
    return true;
  });
  assert.equal(mut, true);
  const after = await p.evaluate(CHECK);
  const hit = after.out.filter((r) => r.id === 'w17MutLabel');
  assert.equal(hit.length, 1, 'the mutation put a control on the page whose name drops its visible words and the guard did not see it');
  console.log('  mutation self-check: an injected control showing "Save changes" named "Store the draft" -> flagged (' + hit[0].src + ')');
  assert.deepEqual(errors, []);
  console.log('PASS every aria-label/labelledby name contains the visible label in en and hi - ' + seen.en.counted.total + ' controls measured in each, ' + seen.en.counted.overridden + '/' + seen.hi.counted.overridden + ' overridden names, 0 mismatched; mutation flagged');
}).catch((e) => { console.error(e); process.exitCode = 1; });
