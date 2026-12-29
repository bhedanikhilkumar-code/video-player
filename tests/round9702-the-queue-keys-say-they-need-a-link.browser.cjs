// Round 9702 (w2): N and P are queue keys. Pressed with a file open and a queue saved, they change nothing, because
// there is no queue item playing to move from - and the sheet listed N beside M, F and R, which all work with a file
// open, and gave P no state at all. Every other queue-only row in that sheet already says "with a link open"; these
// two were the odd ones out, so the sheet promised a file-time behaviour for a queue action.
//
// The fix is the wording, in all three languages, plus the English the finder searches on (data-en5975).
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });

  const rows = async (lang) => {
    await p.evaluate((l) => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l })); }, lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(500);
    return p.evaluate(() => {
      const five = document.getElementById('sc5'), fifteen = document.getElementById('sc15');
      return {
        sc5: (five ? five.textContent : '').replace(/\s+/g, ' ').trim(),
        sc15: (fifteen ? fifteen.textContent : '').replace(/\s+/g, ' ').trim(),
        en5: five ? (five.getAttribute('data-en5975') || '') : '',
        en15: fifteen ? (fifteen.getAttribute('data-en5975') || '') : ''
      };
    });
  };

  const en = await rows('en');
  assert.match(en.sc5, /N with a link open: next in queue/, 'the N row says it needs a link (' + en.sc5 + ')');
  assert.match(en.sc15, /P with a link open: previous in queue/, 'the P row says it needs a link (' + en.sc15 + ')');
  assert.match(en.en5, /with a link open: next in queue/, 'and the finder searches the same words (' + en.en5 + ')');
  assert.match(en.en15, /with a link open: previous in queue/, 'for P as well (' + en.en15 + ')');

  const hi = await rows('hi');
  assert.match(hi.sc5, /लिंक खुला हो तो/, 'the Hindi N row says it needs a link (' + hi.sc5 + ')');
  assert.match(hi.sc15, /लिंक खुला हो तो/, 'the Hindi P row says it needs a link (' + hi.sc15 + ')');

  const gu = await rows('gu');
  assert.match(gu.sc5, /લિંક ખુલ્લી હોય તો/, 'the Gujarati N row says it needs a link (' + gu.sc5 + ')');
  assert.match(gu.sc15, /લિંક ખુલ્લી હોય તો/, 'the Gujarati P row says it needs a link (' + gu.sc15 + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the queue keys say they need a link open, in English, Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });
