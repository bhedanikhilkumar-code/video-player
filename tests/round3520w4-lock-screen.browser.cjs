const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3520: the lock screen is where getting focus back wrong costs the most, and nothing pinned it. This
// holds three behaviours in place: it announces itself, Tab stays inside it, Escape does not unlock (a lock is a
// lock), and the right PIN closes it and hands focus back to the control the user was on.

const fnv = (salt, pin) => { const str = salt + ':' + pin; let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); };

await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(h => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  localStorage.setItem('vp-lock288.v1', JSON.stringify({ s: 'abcd', h: h }));
}, fnv('abcd', '1234'));
await p.goto('http://localhost:8538/?cb=r3520', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.waitForTimeout(700);

// A PIN is set, so the app may already be locked when the page opens: clear that first, then raise the lock
// deliberately from a control the user is on.
if (await p.evaluate(() => !!document.getElementById('vpLock288'))) {
  await p.evaluate(() => document.getElementById('vpLockIn288').focus());
  await p.keyboard.type('1234');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(800);
}
const before = await p.evaluate(() => {
  const o = document.getElementById('lpPickBtn');
  o.scrollIntoView({ block: 'center', behavior: 'instant' });
  o.focus();
  return { focused: document.activeElement.id, visible: o.offsetParent !== null };
});
assert.equal(before.visible, true, 'the control used as the opener is not on screen');
assert.equal(before.focused, 'lpPickBtn', 'the opener did not take focus before the lock was raised: ' + before.focused);
await p.evaluate(() => document.getElementById('lockNowBtn288').click());
await p.waitForTimeout(900);

const lock = await p.evaluate(() => {
  const d = document.getElementById('vpLock288');
  if (!d) return null;
  const a = document.activeElement;
  return { label: d.getAttribute('aria-label'), modal: d.getAttribute('aria-modal'), inside: d.contains(a), active: a ? (a.id || a.tagName) : null };
});
assert.ok(lock, 'the lock screen did not appear');
assert.equal(lock.label, 'This app is locked.', 'the lock announces "' + lock.label + '"');
assert.equal(lock.modal, 'true', 'the lock is not marked modal');
assert.equal(lock.inside, true, 'focus did not land inside the lock screen');
assert.equal(lock.active, 'vpLockIn288', 'focus landed on ' + lock.active + ' instead of the PIN field');

let left = null;
for (let i = 0; i < 10; i++) {
  await p.keyboard.press('Tab');
  await p.waitForTimeout(50);
  const s = await p.evaluate(() => { const d = document.getElementById('vpLock288'); const a = document.activeElement; return { inside: d ? d.contains(a) : false, act: a ? (a.id || a.tagName) : null }; });
  if (!s.inside) { left = (i + 1) + ' Tab: ' + s.act; break; }
}
assert.equal(left, null, 'Tab leaves the lock screen - ' + left);

await p.keyboard.press('Escape');
await p.waitForTimeout(500);
const afterEsc = await p.evaluate(() => { const d = document.getElementById('vpLock288'); const a = document.activeElement; return { open: !!d, inside: d ? d.contains(a) : false }; });
assert.equal(afterEsc.open, true, 'Escape closed the lock screen, which would leave the app open');
assert.equal(afterEsc.inside, true, 'Escape moved focus out of the lock screen');

await p.evaluate(() => document.getElementById('vpLockIn288').focus());
await p.keyboard.type('1234');
await p.keyboard.press('Enter');
await p.waitForTimeout(800);
const after = await p.evaluate(() => {
  const d = document.getElementById('vpLock288');
  const a = document.activeElement;
  return { gone: !d, id: a ? (a.id || '') : '', tag: a ? a.tagName : '', visible: !!(a && a.offsetParent !== null) };
});
assert.equal(after.gone, true, 'the right PIN did not unlock the app');
assert.equal(after.id, 'lpPickBtn', 'after unlocking, focus is on ' + after.tag + ' "' + after.id + '", not the control the user was on');
assert.equal(after.visible, true, 'the control focus came back to is not on screen');

assert.deepEqual(errors, []);
console.log('PASS: the lock screen names itself, holds Tab, refuses Escape, and hands focus back to the control the user was on once the PIN is right.');
});
