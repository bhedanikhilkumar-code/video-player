// Round %NUM% (w14): a clamped note says it was cut, and keeps its whole sentence.
//
// Measured on the base at 320 wide on a short screen: the update note is clamped to three lines with `overflow: hidden`
// and no `text-overflow`, so the visible text stops mid-word ("...Try Reload now again in ") with nothing to say it was
// cut. The guard raises that note through the app's own toast, and pins: a clamped note ends in an ellipsis, the whole
// sentence is on the element as title and aria-label, a note that fits is untouched, and a short note is drawn as before.
// GUARD-BUDGET: 180 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const LONG = 'This page is still on the old version - the new one did not load. Try Reload now again in a minute.';
const SHORT = 'Queue cleared.';

const readNote = (p) => p.evaluate(() => {
  const t = document.querySelector('#vpToast .vp-toast-text3391');
  if (!t) return { found: false };
  const cs = getComputedStyle(t);
  return { found: true, text: (t.textContent || '').trim(), title: t.getAttribute('title') || '', aria: t.getAttribute('aria-label') || '',
           overflowY: cs.textOverflow, clamp: cs.webkitLineClamp || '', cut: t.scrollHeight > t.clientHeight + 1,
           clientHeight: t.clientHeight, scrollHeight: t.scrollHeight };
});
const raise = async (p, text) => {
  await p.evaluate((s) => { const t = document.getElementById('vpToast'); if (t) { t.classList.remove('show'); } window.toast(s, 20000); }, text);
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!(t && t.classList.contains('show') && document.querySelector('#vpToast .vp-toast-text3391')); }, null, { timeout: 15000 });
  await p.waitForTimeout(600);
};

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    // a short screen at phone width: the cap is on
    await p.setViewportSize({ width: 320, height: 568 });
    await p.waitForTimeout(600);
    await raise(p, LONG);
    const narrow = await readNote(p);
    assert.ok(narrow.found, '(a) the note is on screen: ' + JSON.stringify(narrow));
    assert.equal(narrow.text, LONG, '(a) the element holds the whole sentence: ' + JSON.stringify(narrow.text));
    if (narrow.cut) {
      assert.equal(narrow.overflowY, 'ellipsis', '(a) a clamped note ends in an ellipsis: ' + JSON.stringify(narrow));
    }
    assert.equal(narrow.title, LONG, '(a) the whole sentence is the note\'s title: ' + JSON.stringify(narrow.title));
    assert.equal(narrow.aria, LONG, '(a) and its aria-label: ' + JSON.stringify(narrow.aria));

    // a tall phone: nothing is clamped, the sentence is drawn whole
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(800);
    await raise(p, LONG);
    const tall = await readNote(p);
    assert.ok(tall.found, '(b) the note is on screen at 390: ' + JSON.stringify(tall));
    assert.equal(tall.text, LONG, '(b) the whole sentence at 390: ' + JSON.stringify(tall.text));
    assert.equal(tall.cut, false, '(b) nothing is cut at 390: ' + JSON.stringify(tall));

    // control: a short note is drawn exactly as before
    await p.setViewportSize({ width: 320, height: 568 });
    await p.waitForTimeout(500);
    await raise(p, SHORT);
    const small = await readNote(p);
    assert.ok(small.found, '(c) the short note is on screen: ' + JSON.stringify(small));
    assert.equal(small.text, SHORT, '(c) the short note is unchanged: ' + JSON.stringify(small.text));
    assert.equal(small.cut, false, '(c) and is not clamped: ' + JSON.stringify(small));

    console.log('PASS note-cut: ' + JSON.stringify({ narrow: narrow, tall: tall, small: small }));
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
