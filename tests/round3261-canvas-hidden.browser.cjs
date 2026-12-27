// The visualizer bars and the seek-preview thumbnail canvases sat in the
// accessibility tree with no name and no meaning (every other canvas in the
// app is either aria-hidden or a labelled role=img). Both are visual-only:
// the toggle button announces the visualizer state and the preview's time
// lives in the text span beside the thumbnail, so both are now aria-hidden.
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const st = await p.evaluate(() => ({
    viz: document.getElementById('lpVizCv').getAttribute('aria-hidden'),
    thumb: document.getElementById('lpThumbCv').getAttribute('aria-hidden')
  }));
  if (st.viz !== 'true') throw new Error('visualizer canvas aria-hidden is ' + JSON.stringify(st.viz));
  if (st.thumb !== 'true') throw new Error('seek-preview canvas aria-hidden is ' + JSON.stringify(st.thumb));
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS decorative canvases are hidden from the accessibility tree');
});
