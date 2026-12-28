// Round 13256 (w9): the app calls chapters one thing in Hindi, everywhere.
//
// Hindi has two words for a chapter and the app used both: 21 rendered rows said चैप्टर and the rest of the app - the moments
// card, the shortcut sheet, the seek tooltip - already said अध्याय. A person who learns the feature on one screen then meets a
// second name for it on the next. YouTube's own Hindi interface says अध्याय, so that is the word the people watching this app
// have already seen where they learned what a chapter is; matching the platform beats matching the majority of our own rows.
//
// What this guard asserts is what a person meets: the chapters panel opened in Hindi, read off the page. It fails if चैप्टर
// comes back into anything rendered - not into a comment, a variable name or a string nobody shows, which is why it reads the
// panel's text rather than the bundle's source.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';
const WRONG = 'चैप्टर';
const RIGHT = 'अध्याय';

test(async ({ p, boot }) => {
  await p.evaluate(([A]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: A, title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [],
    }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [A]: [{ t: 5, name: 'intro' }, { t: 40, name: 'two' }] }));
  }, [A]);
  await boot();
  await p.waitForTimeout(900);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(1500);
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'hi', 'the page is in Hindi');

  // The chapters panel is where the second word lived. Open it the way a person does, scrolling the control into view first.
  await p.evaluate(() => {
    const b = document.getElementById('chapBtn306');
    if (b) { b.scrollIntoView({ block: 'center' }); b.click(); }
  });
  await p.waitForTimeout(900);

  const panel = await p.evaluate(() => {
    const panel = document.getElementById('chapPanel306') || document.getElementById('ctl-chapters') || document.body;
    return (panel.innerText || panel.textContent || '').replace(/\s+/g, ' ').trim();
  });
  assert.ok(panel.length > 0, 'the chapters panel renders something to read');
  assert.ok(panel.includes(RIGHT), 'the panel names chapters अध्याय: ' + panel.slice(0, 160));
  assert.ok(!panel.includes(WRONG), 'the panel does not name chapters a second way: ' + panel.slice(0, 160));

  // And nothing else on the page, once the chapters surfaces have been opened, uses the other word.
  // Round 15428 (w9-notes): this read the whole page. The fleet rule is to read the surfaces a person is looking at, not
  // document.body - a body read carries every inline <script>'s source, so the bundle's own string could satisfy or fail the
  // claim for the wrong reason. The scope is the app's own rendered surfaces: the main column and every open overlay.
  const strays = await p.evaluate(() => {
    const roots = [document.querySelector('main.main')].filter(Boolean);
    document.querySelectorAll('[role="dialog"], [role="alertdialog"], [role="status"], [role="alert"], .sheet, .modal, #seekTip, #vpToast, #vpLyrSyncBar')
      .forEach((el) => { if (el && el.offsetParent !== null) roots.push(el); });
    const seen = new Set(), out = [];
    roots.forEach((el) => {
      if (seen.has(el)) return; seen.add(el);
      const text = (el.innerText || '').replace(/\s+/g, ' ');
      text.split('\n').forEach((line) => { if (line.includes('चैप्टर') && out.length < 4) out.push(line.slice(0, 120)); });
    });
    return out;
  });
  assert.deepEqual(strays, [], 'no rendered sentence on the app surfaces still says चैप्टर: ' + JSON.stringify(strays));

  console.log('panel:', panel.slice(0, 200));
});
