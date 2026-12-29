/* Round 3571: the file player's seek bar had a 2px focus ring drawn inside an 8px bar, on top of a waveform
   that is itself teal - a ring the colour of what is behind it is not an indicator. Drawn outside the bar it
   lands on the video (measured: ring, companion and background all 251,0,0), so the bar grows and the ring
   goes inside its own background: 3px ring + 1px companion + 8px waveform + 1px companion + 3px ring = 16px,
   18px in high contrast. The waveform keeps all 8px in every mode. Measured column by column from pixels.
   Round 8443 (worker 4): the bar is 24px in every mode now, because the slider is also the target a thumb has to
   hit and 24x24 is the WCAG 2.5.8 floor, so the ring and the 8px track both live inside a 24px box with 8px
   between the ring and the track. The measured rows below follow the box, not the other way round. */
const zlib = require('zlib');
const fx = require('./vp-fixtures.cjs');
function decodePNG(buf){let pos=8,w=0,h=0,ct=6,idat=[];while(pos<buf.length){const len=buf.readUInt32BE(pos);const t=buf.toString('ascii',pos+4,pos+8);const d=buf.slice(pos+8,pos+8+len);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);ct=d[9];}else if(t==='IDAT')idat.push(d);else if(t==='IEND')break;pos+=12+len;}const raw=zlib.inflateSync(Buffer.concat(idat));const bpp=ct===6?4:3,stride=w*bpp,out=Buffer.alloc(h*stride);let p=0;for(let y=0;y<h;y++){const f=raw[p++],row=raw.slice(p,p+stride);p+=stride;const prev=y>0?out.slice((y-1)*stride,y*stride):Buffer.alloc(stride);const cur=out.slice(y*stride,(y+1)*stride);for(let x=0;x<stride;x++){const a=x>=bpp?cur[x-bpp]:0,b=prev[x],c=x>=bpp?prev[x-bpp]:0;let v=row[x];if(f===1)v=(v+a)&255;else if(f===2)v=(v+b)&255;else if(f===3)v=(v+((a+b)>>1))&255;else if(f===4){const pa=Math.abs(b-c),pb=Math.abs(a-c),pc=Math.abs(a+b-2*c);v=(v+(pa<=pb&&pa<=pc?a:(pb<=pc?b:c)))&255;}cur[x]=v;}}return {w,h,px:(x,y)=>{const i=y*stride+x*bpp;return [out[i],out[i+1],out[i+2]];}};}
const lum=(c)=>{const f=c.map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*f[0]+0.7152*f[1]+0.0722*f[2];};
const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);};
const near=(a,b,tol)=>Math.abs(a[0]-b[0])<=tol&&Math.abs(a[1]-b[1])<=tol&&Math.abs(a[2]-b[2])<=tol;
const parse=(s)=>{const m=/rgba?\(([^)]+)\)/.exec(s||'');if(!m)return null;const p=m[1].split(',').map(Number);return [p[0],p[1],p[2]];};
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const results = [];
  for (const prefs of [{ name: 'light' }, { name: 'dark', theme: 'dark' }, { name: 'high contrast', highContrast: true }, { name: 'bigger targets', bigTap: true }]) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((o) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, o))); }, prefs);
    await p.goto(origin + '?cb=ring3571' + prefs.name.length, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1800);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo({ top: 0, behavior: 'instant' }); });
    for (let i = 0; i < 80; i++) {
      const top = await p.evaluate(() => document.getElementById('lpSeekBar').getBoundingClientRect().top);
      if (top > 150 && top < 500) break;
      await p.evaluate((step) => window.scrollBy({ top: step, behavior: 'instant' }), top < 150 ? -300 : 300);
      await p.waitForTimeout(100);
    }
    await p.evaluate(() => document.getElementById('lpSeekBar').focus());
    await p.keyboard.press('Shift');
    await p.waitForTimeout(400);
    const geo = await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'); const r = b.getBoundingClientRect(); const cs = getComputedStyle(b);
      const cv = document.getElementById('lpWaveCvs287'); const cr = cv ? cv.getBoundingClientRect() : null;
      const fill = document.getElementById('lpSeekFill'); const fr = fill ? fill.getBoundingClientRect() : null;
      const wrap = document.getElementById('lpSeekWrap'); const wr = wrap ? wrap.getBoundingClientRect() : null;
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
        bg: cs.backgroundColor, shadow: cs.boxShadow, outline: cs.outlineStyle,
        cvTop: cr ? Math.round(cr.top - r.top) : null, cvH: cr ? Math.round(cr.height) : null,
        fillTop: fr ? Math.round(fr.top - r.top) : null, fillH: fr ? Math.round(fr.height) : null,
        wrapH: wr ? Math.round(wr.height) : null, color: cs.color };
    });
    const img = decodePNG(await p.screenshot());
    const track = parse(geo.bg) || [255, 255, 255];
    // find the ring's top edge in the image rather than trusting the rect: a screenshot can be a few
    // pixels out if the page shifts, and the ring is a long horizontal teal run we can locate by colour
    const isTeal = (c) => Math.abs(c[0] - 58) <= 16 && Math.abs(c[1] - 138) <= 16 && Math.abs(c[2] - 119) <= 16;
    let ringRow = -1;
    for (let y = Math.max(0, geo.y - 40); y < Math.min(img.h, geo.y + 60); y++) {
      let n = 0;
      for (let x = geo.x + 6; x < geo.x + geo.w - 6; x += 2) if (isTeal(img.px(x, y))) n++;
      if (n > (geo.w / 2) * 0.8) { ringRow = y; break; }
    }
    if (ringRow < 0) { console.log('FAIL ' + prefs.name + ': no teal ring row found across the bar'); process.exitCode = 1; return; }
    const compRow = ringRow + (prefs.name === 'high contrast' ? 4 : 3);
    const cols = [];
    for (let x = geo.x + 6; x < geo.x + geo.w - 6; x += 4) {
      const ring = img.px(x, ringRow), comp = img.px(x, compRow);
      cols.push({ x, ring, comp, r: Math.max(ratio(ring, track), ratio(comp, track)) });
    }
    // Round 8443 (worker 4): the ring is drawn on the wrapper, and the wrapper is taller than the bar - it also holds
    // the "ends at" line and the hot-region canvas. Anchored to the wrapper's bottom edge the ring landed 37px under
    // the bar, around the clock line, while every check below still passed: the rows it sampled were teal and the
    // contrast it measured was real, just measured somewhere else. The ring's own row is carried out with the results
    // so the check below can require it to sit inside the bar's box.
    const tealPx = cols.filter(c => isTeal(c.ring)).length;
    const worst = cols.reduce((m, c) => Math.min(m, c.r), 99);
    const thumb = await p.evaluate(() => { const t = document.querySelector('.lp-thumb'); if (!t) return null; const r = t.getBoundingClientRect(); const cs = getComputedStyle(t); return { hidden: t.hidden, display: cs.display, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), bottom: Math.round(r.bottom) }; });
    // the ring is an overlay, so the bubble must read whole: a pixel inside the bubble's lower band that also
    // lies within the bar's box has to be bubble content, not the bar's own track colour
    let bubbleIntact = null;
    if (thumb && !thumb.hidden && thumb.display !== 'none') { const px = img.px(thumb.x + Math.round(thumb.w / 2), geo.y + 6); bubbleIntact = !near(px, track, 6); }
    results.push({ mode: prefs.name, geo, ringRow, ringOffset: ringRow - geo.y, compRow, columns: cols.length, tealColumns: tealPx, worst: Math.round(worst * 100) / 100, track, thumb, bubbleIntact, sample: cols.slice(0, 2) });
  }
  console.log('RING ' + JSON.stringify(results));

  const problems = [];
  for (const r of results) {
    const hc = r.mode === 'high contrast';
    const wantH = 24;
    const wantInset = 8;
    if (r.geo.h !== wantH) problems.push(r.mode + ': the bar is ' + r.geo.h + 'px, expected ' + wantH);
    if (r.ringOffset < -1 || r.ringOffset > r.geo.h - 1) problems.push(r.mode + ': the ring starts at row ' + r.ringOffset + ' of a ' + r.geo.h + 'px bar - it is drawn on the wrapper, not on the slider');
    if (!hc && r.geo.cvH !== 8) problems.push(r.mode + ': the waveform is ' + r.geo.cvH + 'px, it must keep 8');
    if (!hc && r.geo.cvTop !== wantInset) problems.push(r.mode + ': the waveform starts ' + r.geo.cvTop + 'px in, the ring needs ' + wantInset);
    if (r.geo.fillH !== 8) problems.push(r.mode + ': the fill is ' + r.geo.fillH + 'px tall, it must not run under the ring');
    if (r.geo.outline !== 'none') problems.push(r.mode + ': an outline is still drawn (' + r.geo.outline + ')');
    if (!/inset/.test(r.geo.shadow)) problems.push(r.mode + ': the ring is not inset (' + r.geo.shadow + ')');
    if (r.tealColumns < r.columns * 0.9) problems.push(r.mode + ': only ' + r.tealColumns + ' of ' + r.columns + ' columns show the ring - it is covered somewhere');
    if (r.worst < 3) problems.push(r.mode + ': a column has neither line at 3:1 (worst ' + r.worst + ':1)');
    if (!r.thumb || r.thumb.hidden || r.thumb.display === 'none' || r.thumb.h < 10) problems.push(r.mode + ': the playhead preview bubble is gone while the bar is focused - it must stay visible');
    if (r.bubbleIntact === false) problems.push(r.mode + ': the bar\'s background is cutting a band out of the preview bubble');

  }
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3571: ring and companion sit inside the bar over its own background, ' + results.map(r => r.mode + ' worst ' + r.worst + ':1, row ' + r.geo.wrapH + 'px').join('; '));
});
