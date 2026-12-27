// Round 14172 (w29): the WhatsApp chip says it is opening a tab when the browser blocked it.
//
// Measured on the base at 390x780 with window.open stubbed to answer null (what a popup blocker answers): the chip wrote
// "Opening WhatsApp with this video at 0:00. Nothing is sent until you tap send there." over a tab that never opened.
// The sentence is the only thing the person gets, so it has to be true of the tab.
//
// Three phases, each with its premise asserted, read on the status line a person reads (#shareMsg) and the clipboard:
//   blocked tab    the chip says the tab was blocked and puts the same message on the clipboard
//   opened tab     the chip says it is opening WhatsApp, and the address it opened carries that same message
//   opened tab     the same chip over an opened tab keeps its old sentence, so the guard cannot pass by always saying blocked
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  const OPENING = 'Opening WhatsApp with this video at 0:00. Nothing is sent until you tap send there.';
  const BLOCKED_COPIED = 'The browser blocked the WhatsApp tab. The message is copied - paste it into WhatsApp.';

  await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  const status = () => p.evaluate(() => {
    const m = document.getElementById('shareMsg');
    return m ? (m.textContent || '').replace(/[\u200b-\u200d\ufeff]/g, '').trim().replace(/\s+/g, ' ') : '';
  });
  const clipboard = () => p.evaluate(async () => {
    try { return { text: await navigator.clipboard.readText() }; } catch (e) { return { err: String((e && e.name) || e) }; }
  });
  const writeClipboard = (t) => p.evaluate((v) => navigator.clipboard.writeText(v), t);
  // open() answers a window object when the tab opens and null when a blocker refuses; both are stubbed, and the
  // address the app asked for is recorded either way, so the message the app would send can be compared with the
  // message it copied.
  const openStub = (mode) => p.evaluate((m) => {
    window.__opened = [];
    window.open = function (url) {
      window.__opened.push(String(url));
      return m === 'blocked' ? null : { closed: false, focus: function () {}, location: { href: String(url) } };
    };
  }, mode);
  const expected = () => p.evaluate(() => {
    const title = (document.getElementById('infoTitle') || {}).textContent || 'Video';
    const link = location.origin + location.pathname + '?v=' + new URLSearchParams(location.search).get('v') + '&from=0';
    return { title, link };
  });

  // ---- 1. A tab the browser refuses to open.
  await boot();
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=r14172', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  const seen = await p.evaluate(() => {
    const b = document.getElementById('waBtn');
    if (b) b.scrollIntoView({ block: 'center' });
    return { found: !!b, visible: !!(b && (b.offsetWidth || b.offsetHeight)) };
  });
  console.log('chip ' + JSON.stringify(seen));
  assert.ok(seen.found && seen.visible, 'the WhatsApp chip is on the page and reachable, got ' + JSON.stringify(seen));

  await writeClipboard('round14172-before-the-blocked-tab');
  await openStub('blocked');
  await p.locator('#waBtn').click();
  await p.waitForTimeout(1200);
  const blocked = { status: await status(), opened: await p.evaluate(() => window.__opened.slice()), clip: await clipboard(), want: await expected() };
  console.log('blocked ' + JSON.stringify(blocked));
  assert.equal(blocked.opened.length, 1, 'the premise: the chip asked for the tab once, so this phase measured the blocked answer');
  assert.ok(blocked.opened[0].indexOf('https://wa.me/?text=') === 0, 'the premise: the address it asked for is the WhatsApp share, got ' + blocked.opened[0].slice(0, 60));
  assert.equal(blocked.status, BLOCKED_COPIED, 'a blocked tab says so on the status line instead of claiming it is opening WhatsApp');
  assert.ok(!blocked.clip.err, 'the clipboard can be read back: ' + blocked.clip.err);
  assert.notEqual(blocked.clip.text, 'round14172-before-the-blocked-tab', 'a blocked tab copies something rather than leaving the clipboard alone');

  // The message it copied is the message it would have sent: the text in the address it asked for.
  const sent = decodeURIComponent(blocked.opened[0].replace('https://wa.me/?text=', ''));
  assert.equal(blocked.clip.text, sent, 'the clipboard holds exactly the message the WhatsApp tab would have carried');

  // ---- 2. A tab that opens: the chip keeps its sentence, and the address carries the same message.
  await openStub('opened');
  await p.locator('#waBtn').click();
  await p.waitForTimeout(900);
  const opened = { status: await status(), opened: await p.evaluate(() => window.__opened.slice()) };
  console.log('opened ' + JSON.stringify(opened));
  assert.equal(opened.opened.length, 1, 'the premise: the chip asked for the tab once');
  assert.equal(opened.status, OPENING, 'an opened tab still says it is opening WhatsApp, and that nothing is sent yet');
  assert.equal(decodeURIComponent(opened.opened[0].replace('https://wa.me/?text=', '')), sent, 'the opened address carries the same message as before');

  console.log('PASS a blocked WhatsApp tab says it was blocked and copies the message, and an opened one still says it is opening');
});
