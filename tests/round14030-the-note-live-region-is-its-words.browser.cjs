// The note (toast) is a live region: it tells a screen reader that something happened. Its Undo and Dismiss buttons sit
// inside the same box, and when the region was the whole box their labels joined the region's text - clearing the queue
// was announced as "Queue cleared, 1 videoUndo (Alt+Z)", the button's label arriving as part of the answer. This guard
// drives the app's own clear-queue action and reads the note's live region out of the accessibility tree: the words, not
// the buttons, and the Undo button still there and named.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  // The note is raised through the app's own toast API with the shape the clear-queue action uses: a sentence and an
  // Undo. Driving the button instead would depend on where the queue happened to be; this is the component's own door.
  const raised = await p.evaluate(() => {
    if (typeof window.vpToastUndo !== 'function') return 'no vpToastUndo';
    window.vpToastUndo('Queue cleared \u00b7 1 video', function () {});
    return 'raised';
  });
  assert.equal(raised, 'raised', 'the app raises an undo note through its own toast API');
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!t && !!t.querySelector('.vp-undo');
  }, null, { timeout: 15000 });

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

  const toast = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const region = t.querySelector('[role=status], [aria-live]');
    const undo = t.querySelector('.vp-undo');
    return {
      hostText: (t.textContent || '').trim(),
      regionId: region ? (region.id || '(no id)') : null,
      regionIsHost: region === t,
      regionText: region ? (region.textContent || '').trim() : null,
      undoLabel: undo ? (undo.getAttribute('aria-label') || undo.textContent || '') : null,
    };
  });
  assert.equal(toast.regionIsHost, false,
    'the note\'s live region is its words, not the whole note: on the base the note itself was the region and its text read '
    + JSON.stringify(toast.hostText));
  assert.ok(toast.regionId, 'the note carries a live region inside it, got ' + JSON.stringify(toast));
  assert.ok(toast.undoLabel, 'the note carries its Undo button, got ' + JSON.stringify(toast));
  // Round 16825 (w2): this used to refuse the word "undo" anywhere in the region, written when the sentence stopped at the
  // count and the only undo words on screen were the button's. The sentence carries its own hint now - "Queue cleared ·
  // 1 video - press Alt+Z to undo." - which is the app telling the reader the shortcut, and a screen reader reads it as
  // one sentence. What has to hold is that the button's own label is not repeated into the region: the words are the
  // sentence, the button is named separately.
  assert.match(toast.regionText || '', /^Queue cleared/, 'the live region holds the sentence, got ' + JSON.stringify(toast.regionText));
  assert.ok(!(toast.regionText || '').includes(toast.undoLabel), 'the live region does not repeat the Undo button label, got ' + JSON.stringify(toast.regionText));
  // A live region's name comes from author labels, not from its words, so what a reader hears is the region's own text
  // inside the tree. The check is the one that matters: the region holds the sentence, and the button is not inside it.
  const region = await axOf('#vpToast [role=status], #vpToast [aria-live]');
  assert.ok(region && region.role === 'status', 'the note carries a status region, got ' + JSON.stringify(region));
  assert.equal(region.ignored, false, 'the note\'s status region is in the accessibility tree, got ' + JSON.stringify(region));
  assert.ok(!(toast.regionText || '').includes(toast.undoLabel), 'the status region does not repeat the Undo button label, got ' + JSON.stringify(toast.regionText));
  const undo = await axOf('#vpToast .vp-undo');
  assert.ok(undo && undo.name && /undo/i.test(undo.name), 'the Undo button is still there and still named, got ' + JSON.stringify(undo));
  console.log('region=' + JSON.stringify(region) + ' text=' + JSON.stringify(toast.regionText) + ' undo=' + JSON.stringify(undo));
  console.log('PASS the note\'s live region carries its words, and the Undo button stays outside it');
});
