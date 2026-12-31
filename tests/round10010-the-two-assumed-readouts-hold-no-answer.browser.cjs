// Round 10010: the two lines 9919 marked ASSUMED, driven.
//
// 9887 silenced #dataSize and #statsWeek because both are rewritten by a repaint. 9919's table could only mark them
// "assumed: read the writer, not driven", because nobody had watched them long enough to say whether either can ever
// hold a sentence a person needs - which is the question 9918 asked of #sleepLabel and answered with a defect.
//
// This drives both and answers it: every write into either line, over a local file loaded and a video playing, is a
// readout. The guard fails if an answer-shaped sentence ever appears there, so the day someone adds one to either line
// the round that adds it has to decide where it belongs instead of inheriting a silent line.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const WATCH = ['dataSize', 'statsWeek'];
// A sentence a person needs: a refusal, a confirmation, or an instruction. A size or a total never looks like this.
const ANSWER = /(Try again|could not|Could not|cannot|can't|not saved|refus|stopped|finished|failed|Load a video|Nothing saved|No saved|is full|may be lost|export a backup)/i;

require('./round538-harness.cjs')(async ({ p, c, boot, openSource, errors }) => {
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate((ids) => {
    window.__ro10010 = [];
    const seen = {};
    const liveOf = (n) => { let e = n.nodeType === 1 ? n : n.parentElement; while (e) { if (e.getAttribute && (e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert' || e.getAttribute('aria-live'))) return e; e = e.parentElement; } return null; };
    new MutationObserver((ms) => {
      for (const m of ms) {
        const node = m.type === 'characterData' ? m.target : m.addedNodes[0];
        if (!node) continue;
        const live = liveOf(node);
        if (!live || ids.indexOf(live.id) < 0) continue;
        const text = (live.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text || seen[live.id] === text) continue;
        seen[live.id] = text;
        window.__ro10010.push({ id: live.id, text: text.slice(0, 80) });
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  }, WATCH);

  const src = await openSource();
  await p.waitForTimeout(1500);
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(24000);

  const writes = await p.evaluate(() => window.__ro10010);
  const per = {};
  for (const w of writes) per[w.id] = (per[w.id] || 0) + 1;
  assert.ok((per.dataSize || 0) > 0, 'the data-size line was written while driving it (' + JSON.stringify(writes) + ')');
  assert.ok((per.statsWeek || 0) > 0, 'the week line was written while driving it (' + JSON.stringify(writes) + ')');

  const answers = writes.filter((w) => ANSWER.test(w.text));
  assert.deepEqual(answers, [], 'neither readout holds a sentence a person needs (' + JSON.stringify(answers) + ')');
  for (const w of writes) {
    // A readout either measures something or says plainly that there is nothing to measure - never a refusal.
    assert.match(w.text, /(\d|No watching)/, w.id + ' reads as a measurement or an empty state (' + JSON.stringify(w.text) + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS ' + writes.length + ' writes across the two lines (dataSize ' + per.dataSize + ', statsWeek ' + per.statsWeek + '), none answer-shaped; sample ' + JSON.stringify(writes[0].text));
}).catch((e) => { console.error(e); process.exitCode = 1; });
