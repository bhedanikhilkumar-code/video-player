// Round 14138 (w29): the "Tell a friend" chip says nothing when the share sheet refuses.
//
// Measured on the base at 390x780, with navigator.share stubbed to reject with NotAllowedError (what a browser whose
// sheet is blocked answers): the chip called the sheet once and then did nothing at all - no note, no copy fallback,
// nothing on screen - because the rejection was swallowed by `.catch(function () {})`. A person on such a browser meets
// a control that neither works nor says it did not.
//
// Three phases, each with its premise asserted, all on the surface a person reads (#vpToast) and the clipboard itself:
//   refused sheet   the note says the link was copied, and the clipboard holds exactly what the chip says it copied
//   cancelled sheet a cancel is the person's own choice: nothing is said and the clipboard is left alone
//   no sheet        the control that already worked still works - the note, and the same text on the clipboard
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  const PITCH = 'Try this video player I use - paste YouTube links, queue them, watch your way. No ads of its own, free: ';
  const COPIED = 'App link copied - send it to a friend';
  const MARK = 'round14138-marker-before-the-cancel';

  await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  // The note is read with its zero-width spacer and its close chip taken out of the way: the words are what a person
  // reads, and the element keeps them after the note has gone, so "nothing was said" is read from `showing` as well.
  const toastText = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? (t.textContent || '').replace(/[\u200b-\u200d\ufeff]/g, '').trim().replace(/\s+/g, ' ') : '';
  });
  const toastState = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return {
      text: t ? (t.textContent || '').replace(/[\u200b-\u200d\ufeff]/g, '').trim().replace(/\s+/g, ' ') : '',
      showing: !!(t && t.classList.contains('show'))
    };
  });
  const clipboard = () => p.evaluate(async () => {
    try { return { text: await navigator.clipboard.readText() }; } catch (e) { return { err: String((e && e.name) || e) }; }
  });
  const writeClipboard = (t) => p.evaluate((v) => navigator.clipboard.writeText(v), t);
  const shareStub = (mode) => p.evaluate((m) => {
    window.__shareCalls = window.__shareCalls || [];
    window.__shareCalls.length = 0;
    if (m === 'none') { navigator.share = undefined; return; }
    navigator.share = function (d) {
      window.__shareCalls.push(d && typeof d === 'object' ? Object.keys(d).sort().join(',') : String(d));
      if (m === 'cancel') return Promise.reject(new DOMException('the person cancelled', 'AbortError'));
      return Promise.reject(new DOMException('no share target', 'NotAllowedError'));
    };
  }, mode);

  await boot();
  await p.goto(origin + '/?cb=r14138', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  // The chip lives in the "Good to know" card's head, so it is revealed the way a person reaches it.
  const revealed = await p.evaluate(() => {
    const b = document.getElementById('tellFriendBtn');
    if (!b) return { found: false };
    const d = b.closest('details');
    if (d && !d.open) d.open = true;
    b.scrollIntoView({ block: 'center' });
    return { found: true, visible: !!(b.offsetWidth || b.offsetHeight), label: (b.textContent || '').trim() };
  });
  console.log('chip ' + JSON.stringify(revealed));
  assert.ok(revealed.found && revealed.visible, 'the Tell a friend chip is on the page and reachable, got ' + JSON.stringify(revealed));
  assert.equal(revealed.label, 'Tell a friend', 'the chip is the one this guard measures');
  const EXPECTED = PITCH + await p.evaluate(() => location.origin + location.pathname);

  // ---- 1. A share sheet that refuses. The chip must fall back to its own copy path, and the clipboard must hold
  // exactly the text the chip says it copied.
  await writeClipboard('round14138-before-the-refusal');
  await shareStub('refuse');
  await p.locator('#tellFriendBtn').click();
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!(t && (t.textContent || '').trim());
  }, null, { timeout: 6000 }).catch((e) => { throw new Error('round14138: the note the refused share sheet falls back to never appeared: ' + e.message); });
  await p.waitForTimeout(400);
  const refused = { calls: await p.evaluate(() => window.__shareCalls.slice()), toast: await toastText(), state: await toastState(), clip: await clipboard() };
  console.log('refused ' + JSON.stringify(refused));
  assert.equal(refused.calls.length, 1, 'the premise: the chip asked the share sheet once, so this phase measured the refusal path');
  assert.equal(refused.toast, COPIED, 'a refused share sheet falls back to the copy path and says so, on the note the person reads');
  assert.equal(refused.state.showing, true, 'the note the person reads is up on screen, not only in the element');
  assert.ok(!refused.clip.err, 'the clipboard can be read back: ' + refused.clip.err);
  assert.equal(refused.clip.text, EXPECTED, 'the clipboard holds exactly the pitch and the app link the note says it copied');

  // ---- 2. A sheet the person cancels. That is not a failure, so nothing is said and nothing is copied.
  // The note from the refusal has to be off the screen before a silence can be measured, or a note left over from
  // the phase before reads as one this phase raised.
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !(t && t.classList.contains('show')); }, null, { timeout: 12000 });
  await writeClipboard(MARK);
  await shareStub('cancel');
  const before = await toastState();
  await p.locator('#tellFriendBtn').click();
  await p.waitForTimeout(2500);
  const cancelled = { calls: await p.evaluate(() => window.__shareCalls.slice()), state: await toastState(), before, clip: await clipboard() };
  console.log('cancelled ' + JSON.stringify(cancelled));
  assert.equal(cancelled.calls.length, 1, 'the premise: the chip asked the share sheet once before the person cancelled');
  assert.equal(cancelled.state.showing, false, 'a cancelled share is the person\'s own choice, so no note comes up');
  assert.equal(cancelled.state.text, before.text, 'and the note channel is left exactly as it was, so the person is not told a share failed');
  assert.equal(cancelled.clip.text, MARK, 'a cancelled share copies nothing - the clipboard is left as it was');

  // ---- 3. No share sheet at all: the path that already worked still works, with the same text.
  await shareStub('none');
  await writeClipboard('round14138-before-the-copy');
  await p.locator('#tellFriendBtn').click();
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!(t && (t.textContent || '').trim());
  }, null, { timeout: 6000 }).catch((e) => { throw new Error('round14138: the note the no-sheet copy path shows never appeared: ' + e.message); });
  await p.waitForTimeout(400);
  const plain = { toast: await toastText(), clip: await clipboard() };
  console.log('no-sheet ' + JSON.stringify(plain));
  assert.equal(plain.toast, COPIED, 'with no share sheet the chip copies the link and says so');
  assert.equal(plain.clip.text, EXPECTED, 'with no share sheet the clipboard holds the same text');

  console.log('PASS a refused share sheet falls back to the copy path, a cancel stays quiet, and the clipboard holds the text the chip claims');
});
