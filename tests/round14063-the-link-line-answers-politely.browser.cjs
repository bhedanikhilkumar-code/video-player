// The link box has one message line under it. It was role="alert", so every answer it carried interrupted whatever a reader
// was hearing - including answers that are not errors at all: "Already in the queue - nothing new was added." and the plain
// instruction "Paste a YouTube link first." This guard drives both kinds through the app's own controls and reads the
// message line's role out of the accessibility tree: a no-op answers politely, a link that cannot be read still alerts.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Accessibility.enable');
  const axOf = async (selector) => {
    const doc = await cdp.send('DOM.getDocument', { depth: -1 });
    const node = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector });
    if (!node.nodeId) return null;
    const tree = await cdp.send('Accessibility.getPartialAXTree', { nodeId: node.nodeId, fetchRelatives: false });
    const n = (tree.nodes || [])[0] || {};
    return { ignored: !!n.ignored, role: n.role && n.role.value, name: n.name && n.name.value };
  };

  // A real add, then the same link again: the second is a no-op, not a failure.
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#queueBtn');
  await p.waitForFunction(() => /1 video/.test((document.getElementById('queueTime') || {}).textContent || ''), null, { timeout: 20000 });
  await p.click('#queueBtn');
  await p.waitForFunction(() => /already in the queue/i.test((document.getElementById('linkError') || {}).textContent || ''), null, { timeout: 20000 });
  const noop = await axOf('#linkError');
  const noopText = await p.evaluate(() => document.getElementById('linkError').textContent);
  assert.ok(noop && !noop.ignored, 'the no-op answer is in the accessibility tree, got ' + JSON.stringify(noop));
  assert.equal(noop.role, 'status',
    'a no-op answer is announced politely, not as an alarm: "' + noopText + '" read as role=' + JSON.stringify(noop.role));

  // A link that cannot be read is a real error and keeps the alarm.
  await p.fill('#linkInput', 'not a link at all');
  await p.click('#loadBtn');
  await p.waitForFunction(() => /does not look valid/i.test((document.getElementById('linkError') || {}).textContent || ''), null, { timeout: 20000 });
  const bad = await axOf('#linkError');
  assert.equal(bad.role, 'alert', 'a link that cannot be read is still an alarm, got ' + JSON.stringify(bad));
  console.log('noop=' + JSON.stringify(noop) + ' error=' + JSON.stringify(bad));
  console.log('PASS the link line answers a no-op politely and a real error as an alarm');
});
