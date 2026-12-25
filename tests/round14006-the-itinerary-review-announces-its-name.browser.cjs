// The itinerary review panel (ciReview500) only appears after an import is staged: it is where a person decides whether
// the clips the file proposed replace the itinerary they have. A reader arriving in it has to hear what it is, so the
// panel is named by the h4 it opens with, through aria-labelledby. This guard opens a real video through the app's own
// entry point, stages a validated import through the app's own hook, and reads the panel's name out of the browser's
// accessibility tree - the name a reader gets, not the attribute, because a wired attribute proves nothing about what
// is announced.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  // A clip recorded in the page, not read from a fixture: this build of Chromium carries no H.264, so an mp4 fixture
  // does not decode here, and a guard that needs a file made by hand dies on a clean box.
  const opened = await p.evaluate(async () => {
    if (!window.vpOpenFiles) return 'no vpOpenFiles';
    if (typeof MediaRecorder === 'undefined') return 'no MediaRecorder';
    const c = document.createElement('canvas');
    c.width = 160; c.height = 90;
    const g = c.getContext('2d');
    const stream = c.captureStream(25);
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    const parts = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
    const done = new Promise((res) => { rec.onstop = res; });
    rec.start();
    const t0 = performance.now();
    await new Promise((res) => {
      const draw = () => {
        g.fillStyle = (performance.now() - t0) % 400 < 200 ? '#000' : '#fff';
        g.fillRect(0, 0, 160, 90);
        if (performance.now() - t0 < 1400) requestAnimationFrame(draw); else res();
      };
      draw();
    });
    rec.stop();
    await done;
    stream.getTracks().forEach((t) => t.stop());
    const blob = new Blob(parts, { type: 'video/webm' });
    if (!blob.size) return 'recorded nothing';
    return window.vpOpenFiles([new File([blob], 'clip.webm', { type: 'video/webm' })]) ? 'opened' : 'refused';
  });
  assert.equal(opened, 'opened', 'the app opens a recorded clip through its own entry point');

  // #lpVideo is the player's own element: the page carries other video elements (a QR scanner, a reference pane) that
  // are never the file the person opened.
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return !!v && v.readyState >= 1 && isFinite(v.duration) && v.duration > 0;
  }, null, { timeout: 60000 });

  const staged = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return window.__vpSceneReview504(v.getAttribute('src') || '', {
      format: 'vp-clips', version: 1, duration: v.duration,
      clips: [{ name: 'first', start: 0, end: Math.min(1, v.duration) }],
    });
  });
  assert.equal(staged, true, 'the app stages a validated import and opens the review panel');

  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Accessibility.enable');
  const ax = async () => {
    const doc = await cdp.send('DOM.getDocument', { depth: -1 });
    const node = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#ciReview500' });
    const tree = await cdp.send('Accessibility.getPartialAXTree', { nodeId: node.nodeId, fetchRelatives: false });
    const n = (tree.nodes || [])[0] || {};
    return { ignored: !!n.ignored, role: n.role && n.role.value, name: n.name && n.name.value };
  };

  const open = await ax();
  assert.equal(open.ignored, false, 'the open review panel is in the accessibility tree');
  assert.equal(open.role, 'region', 'the open review panel is a region a reader can land in, got ' + JSON.stringify(open));
  assert.ok(open.name && open.name.trim().length > 0,
    'the open review panel has an accessible name, got ' + JSON.stringify(open));
  assert.ok(open.name.includes('Review imported clips: 1'),
    'the name says what is being reviewed, got ' + JSON.stringify(open.name));
  assert.ok(open.name.includes('Nothing has been replaced yet'),
    'the name says nothing has changed yet, got ' + JSON.stringify(open.name));

  // Cancelling hides the panel. Whatever the tree does then, it must not leave a stale name behind that a reader can
  // still land in.
  await p.click('#ciCancel500');
  const closed = await ax();
  const hidden = await p.evaluate(() => document.getElementById('ciReview500').hidden);
  assert.equal(hidden, true, 'cancelling closes the review panel');
  assert.ok(closed.ignored || !closed.name || closed.name.trim() === '',
    'a cancelled review panel leaves no name a reader can land in, got ' + JSON.stringify(closed));
  console.log('cancelled: hidden=' + hidden + ' ignored=' + closed.ignored + ' name=' + JSON.stringify(closed.name || ''));
  console.log('PASS the itinerary review panel announces what it is, in the words it opens with');
});
