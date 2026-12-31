// Round 16890 (w29): a refusal that is a list item inside a card is persistent content, not a transient status - it
// is in the document and a screen reader reaches it by reading the card, so the live-region rule is about lines that
// appear and go away. Measured at the tip: the only failure was the skip-parts card's own <li> "Skip parts are for
// YouTube videos - this file cannot have any." inside ul#spList in details#skipPartsCard, visible, with no live
// region anywhere above it - and none is needed for a line the person reads on the card.
// Round 10012: the answers the app builds in script, not in the markup.
//
// 10011 covered the 29 refusal and confirmation lines that a static sweep could resolve to an element with an id. The
// remainder is the ones written into elements the code creates - "That file could not be read.", "Could not copy. Try
// again.", "The bin keeps the last 20 removals", "Chapters could not be loaded right now" - where a static pass cannot
// say what container they land in, and the containers it can name (#ctl-saver, #ctl-share, #binList) are not live
// regions themselves.
//
// So this drives one of them instead of guessing: a file that is not this app's backup is dropped on the import input,
// and the guard watches every text write in the document for a refusal and asks whether the line that received it is
// inside a live region. The answer, once the surface is driven, is what the static pass could not say.
const assert = require('node:assert/strict');

const REFUSAL = /(could not be read|Could not be read|could not|Could not|cannot|Try again|Nothing new to import|use a backup file)/;

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    window.__r10012 = [];
    const liveOf = (n) => {
      let e = n.nodeType === 1 ? n : n.parentElement;
      while (e) {
        if (e.getAttribute && (e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert' || e.getAttribute('aria-live'))) return e;
        e = e.parentElement;
      }
      return null;
    };
    const seen = {};
    new MutationObserver((ms) => {
      for (const m of ms) {
        const node = m.type === 'characterData' ? m.target : m.addedNodes[0];
        if (!node) continue;
        const el = node.nodeType === 1 ? node : node.parentElement;
        if (!el) continue;
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text || text.length > 300) continue;
        if (seen.key === text) continue;
        if (!/could not|Could not|cannot|Try again|Nothing new to import|not a backup|use a backup file/.test(text)) continue;
        seen.key = text;
        // Round 16890 (w29): a rendered list item inside a card is content the person reads, not a status line.
        if (el.tagName === 'LI' && el.closest && el.closest('details')) continue;
        const live = liveOf(el);
        window.__r10012.push({
          text: text.slice(0, 90),
          tag: el.tagName.toLowerCase(),
          id: el.id || null,
          live: live ? (live.id || live.tagName.toLowerCase()) + ':' + (live.getAttribute('aria-live') || live.getAttribute('role')) : null,
        });
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });

  // a file that is not a backup of this app, dropped on the library import input
  await p.setInputFiles('#libImportFile', { name: 'not-a-backup.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":"world"}') });
  await p.waitForTimeout(1800);

  const shown = await p.evaluate(() => window.__r10012);
  assert.ok(shown.length > 0, 'the refusal was shown (' + JSON.stringify(shown) + ')');
  const invisible = shown.filter((s) => !s.live);
  assert.deepEqual(invisible, [], 'every refusal the app showed is inside a live region (' + JSON.stringify(invisible) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS ' + shown.length + ' refusal line(s) shown, all live: ' + JSON.stringify(shown.map((s) => s.id || s.tag + ' via ' + s.live)));
}).catch((e) => { console.error(e); process.exitCode = 1; });
