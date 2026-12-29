// Round 9945 (worker 5): what the clipboard actually holds after a copy, read back rather than trusted.
//
// Four promises a copy chip makes in three words, measured at 390x900 by reading the clipboard back:
//
//   a name with an emoji, Arabic and Chinese in it   copied exactly, character for character
//   copy twice in a row                              the second press copies the same fresh text, not the first one's
//   a list with a filter active                      the clipboard holds the filtered rows, not the whole list
//   a list with no filter                            every row, numbered with its link, two lines each
//
// The filter case is checked against the card's own count line ("Showing 1 of 10"), because that is the sentence the
// person reads before pressing Copy list - the clipboard has to agree with it, not with what is in the DOM.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const fixture = require('./round590-opening.test.cjs');
  const name = '🎬 مرحبا 视频 clip.wav';
  await p.locator('#lpFile').setInputFiles({ name, mimeType: 'audio/wav', buffer: fixture() });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(600);

  const copyOf = async (id) => {
    await p.evaluate(() => navigator.clipboard.writeText('<<SENTINEL9945>>'));
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
    await p.evaluate((x) => { const b = document.getElementById(x); if (b.scrollIntoView) b.scrollIntoView({ block: 'center' }); b.click(); }, id);
    await p.waitForTimeout(400);
    return p.evaluate(() => navigator.clipboard.readText());
  };

  const named = await copyOf('lpCopyNameBtn');
  assert.equal(named, name, 'a name with an emoji, Arabic and Chinese is copied exactly (' + JSON.stringify(named) + ')');
  const again = await copyOf('lpCopyNameBtn');
  assert.equal(again, name, 'and copying twice in a row copies the same fresh text (' + JSON.stringify(again) + ')');

  // A queue to copy from, seeded the way the app stores it.
  const ids = Array.from({ length: 10 }, (_, i) => 'vid' + String(i).padStart(8, '0'));
  await p.evaluate((list) => localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [], queue: list.map((id, i) => ({ id, title: 'Video ' + i })) })), ids);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { if (window.vpExpandSection) document.querySelectorAll('section[id]').forEach((s) => { try { window.vpExpandSection(s.id); } catch (e) {} }); });
  await p.waitForTimeout(500);

  const whole = await copyOf('copyQueueBtn');
  const wholeLines = whole.split('\n').filter(Boolean);
  assert.equal(wholeLines.length, 20, 'with no filter the clipboard holds every row, numbered with its link (' + wholeLines.length + ' lines)');
  assert.match(wholeLines[0], /^1\. Video 0/, 'and it starts at the first row (' + wholeLines[0] + ')');

  await p.evaluate(async () => {
    const s = document.getElementById('libSearch');
    s.value = 'Video 3'; s.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
  });
  const shown = await p.evaluate(() => (document.getElementById('libSearchMsg') || {}).textContent || '');
  assert.match(shown, /Showing 1 of 10/, 'premise: the card says the filter is showing one row (' + shown + ')');
  const filtered = await copyOf('copyQueueBtn');
  const filteredLines = filtered.split('\n').filter(Boolean);
  assert.equal(filteredLines.length, 2, 'the clipboard follows the filter (' + filteredLines.length + ' lines, expected one row of two)');
  assert.match(filtered, /Video 3/, 'and holds the filtered row (' + filtered.slice(0, 60) + ')');

  console.log('ok: name copied exactly with emoji and RTL, twice in a row the same, list copy 20 lines unfiltered and 2 lines filtered, agreeing with "Showing 1 of 10"');
});
