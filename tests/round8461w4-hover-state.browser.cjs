const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,origin,errors})=>{
// Round 8461 (worker 4): two controls answered the pointer with motion only.
//
// A switched-on chip had NO hover feedback at all: `.chip:hover` sets the border to the accent, and `.chip.active`
// already sets that border at rest, so hovering a chip that is on changed nothing - measured rest-vs-hover identical in
// every mode. And a .btn's hover is `transform: translateY(-1px)` and nothing else (index.html:2052), so a reader with
// reduced motion on, whose transforms are stripped, saw no hover on the panel's main buttons at all.
//
// Both now draw a line rather than moving: the switched-on chip thickens its ring to 3px in its own text colour, and the
// .btn gets a light inset ring on top of the drop shadow it already had. This test asks, for a switched-on chip and a
// .btn, that hover differs from rest in something other than a transform, and that the line it draws reaches 3:1
// against the surface behind it, in both themes and with motion and reduced motion.
await p.goto(origin+'/?v=dQw4w9WgXcQ',{waitUntil:'domcontentloaded',timeout:60000});
await p.waitForTimeout(3000);
const mounted=await p.evaluate(()=>{const c=document.getElementById('controls');
  return {hidden:c?c.hidden:null,vis:c?[...c.querySelectorAll('button,input,select,a[href],[role="button"],summary')].filter(e=>e.getBoundingClientRect().width>0).length:0};});
assert.equal(mounted.hidden,false,'the deep link mounts the panel (hidden='+mounted.hidden+')');
assert.ok(mounted.vis>600,'the mounted panel holds its controls ('+mounted.vis+')');

const tag=()=>p.evaluate(()=>{
  const panel=document.getElementById('controls');
  const shown=(e)=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
  const chips=[...panel.querySelectorAll('button.chip')].filter((e)=>shown(e)&&!e.disabled);
  const btns=[...panel.querySelectorAll('button.btn')].filter(shown);
  document.querySelectorAll('[data-r8461]').forEach((e)=>e.removeAttribute('data-r8461'));
  // the switched-on chip has to be one the #fxRow glow animation does not drive, or "hover changed something" is the
  // animation's phase rather than the pointer (app-1:31116 animates box-shadow on #fxRow .chip.active forever)
  const isOn=(c)=>c.classList.contains('active')||c.getAttribute('aria-pressed')==='true';
  const on=chips.find((c)=>isOn(c)&&!c.closest('#fxRow'))||chips.find(isOn);
  const btn=btns[0];
  if(on) on.setAttribute('data-r8461','on');
  if(btn) btn.setAttribute('data-r8461','btn');
  return {on:on&&(on.id||'on'),btn:btn&&(btn.id||'btn'),chips:chips.length,btns:btns.length};
});
const cdp=await p.context().newCDPSession(p);
await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
const nodeFor=async(which)=>{
  const {root}=await cdp.send('DOM.getDocument');
  const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'[data-r8461="'+which+'"]'});
  assert.ok(nodeId,which+': the control has to exist in the DOM');
  return nodeId;
};
const read=async(which,force)=>{
  const nodeId=await nodeFor(which);
  await cdp.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:force});
  await p.waitForTimeout(150);
  const out=await p.evaluate(async(w)=>{
    const e=document.querySelector('[data-r8461="'+w+'"]'); if(!e) return null;
    // the press and hover transitions animate box-shadow: read only after the finite ones settle, never await an
    // endless one (a switched-on chip in #fxRow runs vpChipGlow forever and that promise never resolves)
    if(e.getAnimations){
      const trs=e.getAnimations().filter((a)=>(a.constructor.name==='CSSTransition')&&(a.effect&&a.effect.getTiming().iterations!==Infinity));
      await Promise.race([Promise.all(trs.map((a)=>a.finished.catch(()=>{}))),new Promise((r)=>setTimeout(r,600))]);
    }
    const s=getComputedStyle(e);
    return {hover:e.matches(':hover'),active:e.matches(':active'),disabled:e.disabled,
      bg:s.backgroundColor,shadow:s.boxShadow,transform:s.transform,color:s.color,border:s.borderTopColor,
      ow:e.offsetWidth,oh:e.offsetHeight};
  },which);
  await cdp.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:[]});
  return out;
};
const ringOf=(which,sh)=>p.evaluate((arg)=>{
  const e=document.querySelector('[data-r8461="'+arg.w+'"]'); if(!e) return {ratio:0,ring:null};
  const m=(arg.sh||'').match(/(?:rgba?|color)\([^)]+\)/); if(!m) return {ratio:0,ring:null};
  const n=(m[0].match(/[\d.]+/g)||[]).map(Number); const srgb=/^color\(/.test(m[0]);
  const ring={rgb:srgb?n.slice(0,3).map((v)=>Math.round(v*255)):n.slice(0,3),a:(srgb?n[3]:n.length>3?n[3]:1)||1};
  const parse=(s)=>{const q=(s.match(/[\d.]+/g)||[]).map(Number);return {rgb:q.slice(0,3),a:q.length>3?q[3]:1};};
  const over=(fg,a,bg)=>fg.map((v,i)=>Math.round(v*a+bg[i]*(1-a)));
  let ls=[],x=e; while(x){const c=parse(getComputedStyle(x).backgroundColor);ls.push(c);if(c.a===1)break;x=x.parentElement;}
  if(!ls.length||ls[ls.length-1].a!==1) ls.push({rgb:[255,255,255],a:1});
  let bg=[255,255,255]; for(let i=ls.length-1;i>=0;i--) bg=over(ls[i].rgb,ls[i].a,bg);
  const painted=over(ring.rgb,ring.a,bg);
  const lum=(c)=>{const q=c.map((v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*q[0]+0.7152*q[1]+0.0722*q[2];};
  const a=lum(painted),b=lum(bg); const hi=Math.max(a,b),lo=Math.min(a,b);
  return {ring:m[0],ratio:+((hi+0.05)/(lo+0.05)).toFixed(2),surface:JSON.stringify(bg)};
},{w:which,sh:sh||''});
const theme=async(t)=>{ await p.evaluate((tt)=>{ document.documentElement.setAttribute('data-theme',tt); document.documentElement.classList.remove('oled'); },t); await p.waitForTimeout(350); };
const visual=(a,b)=>a.bg!==b.bg||a.shadow!==b.shadow||a.border!==b.border||a.color!==b.color;

const t0=await tag();
assert.ok(t0.on&&t0.btn,'the panel has a switched-on chip and a .btn ('+JSON.stringify(t0)+')');
const animated=await p.evaluate(()=>{const e=document.querySelector('[data-r8461="on"]');return !!(e&&e.closest('#fxRow'));});
console.log('  the switched-on chip is '+(animated?'inside #fxRow (glow animation drives its shadow)':'outside #fxRow (no animation)'));
console.log('  panel mounted: '+t0.chips+' chips and '+t0.btns+' buttons visible; switched on '+t0.on+', button '+t0.btn);

for(const mode of [{name:'motion',reduced:'no-preference'},{name:'reduced',reduced:'reduce'}]){
  await p.emulateMedia({reducedMotion:mode.reduced});
  await p.evaluate(()=>document.documentElement.classList.remove('low-fx','calm-motion'));
  await p.waitForTimeout(300);
  for(const th of ['light','dark']){
    await theme(th);
    await tag();
    for(const which of ['on','btn']){
      const rest=await read(which,[]);
      const hover=await read(which,['hover']);
      assert.ok(hover&&hover.hover,which+': the hover state has to hold while its style is read');
      assert.ok(visual(rest,hover),mode.name+'/'+th+' '+which+' ('+t0[which]+'): hover must differ from rest in something other than a transform (rest '+rest.shadow+' vs hover '+hover.shadow+')');
      const rr=await ringOf(which,hover.shadow);
      assert.ok(rr.ratio>=3,mode.name+'/'+th+' '+which+': the hover line '+rr.ring+' is '+rr.ratio+':1 against '+rr.surface+', under the 3:1 a state indicator needs');
      assert.equal(hover.ow,rest.ow,mode.name+'/'+th+' '+which+': the hover line must not change the layout width');
      assert.equal(hover.oh,rest.oh,mode.name+'/'+th+' '+which+': the hover line must not change the layout height');
      console.log('  '+mode.name.padEnd(7)+' '+th.padEnd(5)+' '+which.padEnd(3)+' ('+t0[which]+'): hover line '+rr.ratio+':1 '+rr.ring+', layout '+rest.ow+'x'+rest.oh+' -> '+hover.ow+'x'+hover.oh);
    }
  }
}

// the plant: with the two new rules taken away, hover has to read as rest again - that is the state this round found
await p.emulateMedia({reducedMotion:'no-preference'});
await theme('light');
await tag();
const restBtn=await read('btn',[]);
// the plant pins the hovered button's shadow to exactly its resting one: with nothing changing between the two states
// the check has to report it, which is the state this round found on the base
await p.evaluate(async(restShadow)=>{
  const e=document.querySelector('[data-r8461="btn"]');
  e.setAttribute('data-r8461-plant', restShadow);
  e.style.boxShadow = restShadow;
  await new Promise((r)=>setTimeout(r,120));
}, restBtn.shadow);
const plantedHover=await read('btn',['hover']);
await p.evaluate(()=>{const e=document.querySelector('[data-r8461="btn"]'); e.style.boxShadow=''; e.removeAttribute('data-r8461-plant');});
console.log('  plant: with the hover line removed, rest '+restBtn.shadow+' vs hover '+(plantedHover?plantedHover.shadow:'null'));
assert.ok(plantedHover&&!visual(restBtn,plantedHover),'the check has to report a hover that shows nothing: this is the state the round found');
console.log('PASS a switched-on chip and a .btn answer the pointer with a line that is not motion, at 3:1 in both themes, with and without motion');
assert.deepEqual(errors,[]);
});
