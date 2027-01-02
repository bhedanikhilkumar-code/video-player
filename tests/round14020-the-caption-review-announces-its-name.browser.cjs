// The caption review panel (ccReview501) only appears after caption lines are read and selected: it is where a person
// decides whether the caption clips they picked are appended to the itinerary. A reader arriving in it has to hear what it
// is, so the panel is named by the h4 it opens with, through aria-labelledby. This guard opens a real clip, gives it
// captions, reads them through the app's own control, selects a line and builds the review, then reads the panel's name
// out of the browser's accessibility tree - the name a reader gets, not the attribute.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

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
        if (performance.now() - t0 < 2500) requestAnimationFrame(draw); else res();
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
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return !!v && v.readyState >= 1 && isFinite(v.duration) && v.duration > 0;
  }, null, { timeout: 60000 });

  // The app reads the video's own captions, so the clip gets a track. The cues have to be loaded before the app's
  // "Read primary captions" control will take them, and the app keys its caption state on the track's src.
  const track = await p.evaluate(async () => {
    const v = document.getElementById('lpVideo');
    const vtt = 'WEBVTT\n\n1\n00:00:00.000 --> 00:00:00.600\nfirst line\n\n2\n00:00:00.800 --> 00:00:01.400\nsecond line\n\n3\n00:00:01.600 --> 00:00:02.200\nthird line\n';
    const url = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
    const tr = document.createElement('track');
    tr.kind = 'captions'; tr.label = 'English'; tr.srclang = 'en'; tr.default = true; tr.src = url;
    v.appendChild(tr);
    for (let i = 0; i < 100; i++) {
      if (tr.track && tr.track.cues && tr.track.cues.length) { tr.track.mode = 'hidden'; return tr.track.cues.length; }
      await new Promise((r) => setTimeout(r, 50));
    }
    return 0;
  });
  assert.ok(track >= 3, 'the clip carries caption cues the app can read, got ' + track);

  // Both cards the caption controls live in start collapsed: the itinerary card and the caption-clips card. A reader
  // opens them to reach the controls, so the guard does the same rather than clicking a control that is not on screen.
  await p.evaluate(() => {
    document.getElementById('clipItinerary500').open = true;
    document.getElementById('captionClips501').open = true;
  });
  await p.click('#ccRead501');
  await p.waitForFunction(() => document.querySelectorAll('#ccRows501 input[type=checkbox]').length > 0, null, { timeout: 30000 });
  await p.locator('#ccRows501 input[type=checkbox]').first().check();
  await p.click('#ccBuild501');
  await p.waitForFunction(() => !document.getElementById('ccReview501').hidden, null, { timeout: 30000 });

  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Accessibility.enable');
  const ax = async () => {
    const doc = await cdp.send('DOM.getDocument', { depth: -1 });
    const node = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#ccReview501' });
    const tree = await cdp.send('Accessibility.getPartialAXTree', { nodeId: node.nodeId, fetchRelatives: false });
    const n = (tree.nodes || [])[0] || {};
    return { ignored: !!n.ignored, role: n.role && n.role.value, name: n.name && n.name.value };
  };
  const open = await ax();
  assert.equal(open.ignored, false, 'the open caption review is in the accessibility tree');
  assert.equal(open.role, 'region', 'the open caption review is a region a reader can land in, got ' + JSON.stringify(open));
  assert.ok(open.name && open.name.trim().length > 0, 'the open caption review has an accessible name, got ' + JSON.stringify(open));
  assert.ok(open.name.includes('Review 1 caption clips'), 'the name says how many clips it reviewed, got ' + JSON.stringify(open.name));
  assert.ok(open.name.includes('Existing itinerary clips will be kept'), 'the name says what happens to the itinerary, got ' + JSON.stringify(open.name));
  console.log('open: ' + JSON.stringify(open));
  console.log('PASS the caption review panel announces what it is, in the words it opens with');
});
