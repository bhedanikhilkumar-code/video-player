const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,origin,errors})=>{
// Round 8460 (worker 4): the press indicator for everyone who has motion on is invisible in the light theme.
//
// index.html:8663 gives a pressed control a halo and a drop shadow, and its only ring is a 1px white inset at 35%
// alpha. Measured on the mounted panel that ring is 1.02:1 on the light pill and 2.53:1 on the dark one, against the
// 3:1 a state indicator needs - so the default press state, the one every reader with motion on sees, had no
// distinguishable indicator in the light theme. Round 8459 fixed the two quiet branches (reduced motion, low-fx); this
// is the branch those readers are not in.
//
// The fix adds the accent ring as the innermost layer of that same box-shadow, so the halo, the drop shadow and the
// scale are untouched and the press keeps its feel - asserted here by reading the halo and the drop shadow back out of
// the computed shadow list. A switched-on chip rings in its own text colour, because the accent on its tinted pill is
// 2.72:1 in the dark theme.
await p.goto(origin+'/?v=dQw4w9WgXcQ',{waitUntil:'domcontentloaded',timeout:60000});
await p.waitForTimeout(3000);
const mounted=await p.evaluate(()=>{const c=document.getElementById('controls');
  return {hidden:c?c.hidden:null,vis:c?[...c.querySelectorAll('button,input,select,a[href],[role="button"],summary')].filter(e=>e.getBoundingClientRect().width>0).length:0};});
assert.equal(mounted.hidden,false,'the deep link mounts the panel (hidden='+mounted.hidden+')');
assert.ok(mounted.vis>600,'the mounted panel holds its controls ('+mounted.vis+')');

await p.emulateMedia({reducedMotion:'no-preference'});
await p.evaluate(()=>document.documentElement.classList.remove('low-fx','calm-motion'));
await p.waitForTimeout(300);

const tag=()=>p.evaluate(()=>{
  const panel=document.getElementById('controls');
  const shown=(e)=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
  const chips=[...panel.querySelectorAll('button.chip')].filter((e)=>shown(e)&&!e.disabled);
  document.querySelectorAll('[data-r8460]').forEach((e)=>e.removeAttribute('data-r8460'));
  const plain=chips.find((c)=>!c.classList.contains('active')&&c.getAttribute('aria-pressed')!=='true');
  const on=chips.find((c)=>c.classList.contains('active')||c.getAttribute('aria-pressed')==='true');
  if(plain) plain.setAttribute('data-r8460','plain');
  if(on) on.setAttribute('data-r8460','on');
  return {plain:plain&&(plain.id||'plain'),on:on&&(on.id||'on'),chips:chips.length};
});
const cdp=await p.context().newCDPSession(p);
await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
const nodeFor=async(which)=>{
  const {root}=await cdp.send('DOM.getDocument');
  const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'[data-r8460="'+which+'"]'});
  assert.ok(nodeId,which+': the control has to exist in the DOM');
  return nodeId;
};
const snap=(which)=>p.evaluate((w)=>{
  const e=document.querySelector('[data-r8460="'+w+'"]'); if(!e) return null;
  const s=getComputedStyle(e), r=e.getBoundingClientRect();
  return {bg:s.backgroundColor,shadow:s.boxShadow,transform:s.transform,color:s.color,border:s.borderTopColor,
          ow:e.offsetWidth,oh:e.offsetHeight,ot:e.offsetTop,ol:e.offsetLeft};
},which);
// the ring is read from the pressed shadow and composited over the surface actually painted behind the control
const ringOf=(which,sh)=>p.evaluate((arg)=>{
  const e=document.querySelector('[data-r8460="'+arg.w+'"]'); if(!e) return {ratio:0,ring:null};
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
const press=async(which)=>{
  const rest=await snap(which);
  // the state and the style are read in ONE evaluate: forcing the state and then reading it in a second round-trip
  // measured the element after something had put it back to rest, which is how a 1:1 reading of a ring that is not
  // there gets reported as a contrast defect
  let down=null, forced=false;
  for(let attempt=0;attempt<2&&!forced;attempt++){
    const nodeId=await nodeFor(which);
    await cdp.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:['hover','active']});
    await p.waitForTimeout(180);
    down=await p.evaluate(async (w)=>{
      const e=document.querySelector('[data-r8460="'+w+'"]'); if(!e) return null;
      // the press animates its box-shadow, so the style is read only after the transitions on this element have
      // finished: a read at the start of the transition returns the resting shadow and a 1:1 ring that is not there
      if(e.getAnimations){
        // only the transitions, and never an endless one: a glowing switched-on chip runs an infinite animation whose
        // finished promise never settles, which hung this read until the run was killed
        const trs=e.getAnimations().filter((a)=>(a.constructor.name==='CSSTransition')&&(a.effect&&a.effect.getTiming().iterations!==Infinity));
        await Promise.race([Promise.all(trs.map((a)=>a.finished.catch(()=>{}))),new Promise((r)=>setTimeout(r,600))]);
      }
      const s=getComputedStyle(e);
      return {active:e.matches(':active'),hover:e.matches(':hover'),disabled:e.disabled,
        bg:s.backgroundColor,shadow:s.boxShadow,transform:s.transform,color:s.color,border:s.borderTopColor,
        ow:e.offsetWidth,oh:e.offsetHeight,ot:e.offsetTop,ol:e.offsetLeft};
    },which);
    forced=!!down&&down.active&&!down.disabled;
  }
  assert.ok(forced,which+': the pressed state has to hold while its style is read');
  const nodeId=await nodeFor(which);
  await cdp.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:[]});
  await p.waitForTimeout(120);
  return {rest,down};
};
// if a reading says the ring is missing, the rules that could have drawn it are printed with the reading, so the
// failure carries its own evidence instead of sending the next run back for the rule list
const ruleList=()=>p.evaluate(()=>{
  function spec(sel){const ids=(sel.match(/#[\w-]+/g)||[]).length;const cls=(sel.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g)||[]).length;const els=(sel.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g)||[]).length;return ids+','+cls+','+els;}
  const out=[];const walk=(rs,media)=>{for(const r of rs){if(r.cssRules&&r.conditionText!==undefined){walk(r.cssRules,(media?media+' and ':'')+r.conditionText);continue;}
    if(!r.selectorText||!/chip/.test(r.selectorText)||!/active/.test(r.selectorText)||!/box-shadow/.test(r.style.cssText))continue;
    out.push('['+(media||'none')+'] '+r.selectorText.slice(0,80)+' spec='+spec(r.selectorText)+' important='+/!important/.test(r.style.cssText));}};
  for(const sh of document.styleSheets){let rs;try{rs=sh.cssRules;}catch(e){continue;}walk(rs,'');}
  return out;});
const theme=async(t)=>{ await p.evaluate((tt)=>{ document.documentElement.setAttribute('data-theme',tt); document.documentElement.classList.remove('oled'); },t); await p.waitForTimeout(350); };

const targets=await tag();
assert.ok(targets.plain&&targets.on,'the panel has a plain chip and a switched-on chip ('+JSON.stringify(targets)+')');
console.log('  panel mounted: '+targets.chips+' chips visible; plain '+targets.plain+', switched on '+targets.on);

for(const th of ['light','dark']){
  await theme(th);
  await tag();
  for(const which of ['plain','on']){
    // the premise: a disabled control cannot be pressed by a person, so its pressed ring would prove nothing
    const enabledNow=await p.evaluate((w)=>{const e=document.querySelector('[data-r8460="'+w+'"]');return e?{disabled:e.disabled}:null;},which);
    assert.ok(enabledNow&&enabledNow.disabled===false,which+': the control has to be enabled at press time, or its pressed state is one nobody can reach');
    const s=await press(which);
    const rr=await ringOf(which,s.down.shadow);
    if(rr.ratio<3){
      console.log('  pressed shadow was: '+s.down.shadow);
      // a running animation can paint a box-shadow too, and it would not appear in the rule list at all
      const anim=await p.evaluate((w)=>{const e=document.querySelector('[data-r8460="'+w+'"]');const cs=getComputedStyle(e);
        return {name:cs.animationName,duration:cs.animationDuration,state:cs.animationPlayState,
          running:(e.getAnimations?e.getAnimations().map((a)=>a.animationName||a.constructor.name):[]),
          inline:e.getAttribute('style')||''};},which);
      console.log('  animation: '+JSON.stringify(anim));
      for(const line of await ruleList()) console.log('    rule '+line);
    }
    assert.ok(rr.ratio>=3,'motion/'+th+' '+which+': the pressed ring '+rr.ring+' is '+rr.ratio+':1 against '+rr.surface+', under the 3:1 a state indicator needs');
    // the press keeps its feel: the halo and the drop shadow are still in the shadow list, untouched by this round
    assert.ok(/0px 0px 0px 4px/.test(s.down.shadow),'motion/'+th+' '+which+': the 4px halo is still part of the press ('+s.down.shadow+')');
    assert.ok(/0px 2px 10px/.test(s.down.shadow),'motion/'+th+' '+which+': the drop shadow is still part of the press ('+s.down.shadow+')');
    assert.equal(s.down.ow,s.rest.ow,'motion/'+th+' '+which+': the ring must not change the layout width');
    assert.equal(s.down.oh,s.rest.oh,'motion/'+th+' '+which+': the ring must not change the layout height');
    console.log('  motion '+th.padEnd(5)+' '+which.padEnd(5)+' ('+targets[which]+'): ring '+rr.ratio+':1 '+rr.ring+', halo and drop shadow present, layout '+s.rest.ow+'x'+s.rest.oh+' -> '+s.down.ow+'x'+s.down.oh);
  }
}

// the calm-motion dark case: a switched-on chip must still show a press when the scale is stripped
await p.evaluate(()=>{ document.documentElement.setAttribute('data-theme','dark'); document.documentElement.classList.add('calm-motion'); });
await p.waitForTimeout(350);
await tag();
const calm=await press('on');
const differs=(a,b)=>a.bg!==b.bg||a.shadow!==b.shadow||a.border!==b.border||a.color!==b.color;
assert.ok(differs(calm.rest,calm.down),'calm/dark switched-on chip: the press must differ from rest by something other than the scale (rest '+calm.rest.shadow+' vs pressed '+calm.down.shadow+')');
console.log('  calm dark on ('+targets.on+'): press differs from rest, shadow '+calm.down.shadow.slice(0,70));
await p.evaluate(()=>document.documentElement.classList.remove('calm-motion'));

// the plant: with the ring taken away again the 3:1 check has to report it
await p.evaluate(()=>document.documentElement.setAttribute('data-theme','light'));
await p.waitForTimeout(250);
await tag();
const plantNode=await nodeFor('plain');
await p.evaluate(async()=>{
  const st=document.createElement('style'); st.id='r8460Plant';
  st.textContent='html:not(.low-fx) .chip:not(:disabled):active,html:not(.low-fx) .chip.active:not(:disabled):active{box-shadow:inset 0 0 0 1px rgba(255,255,255,.35), 0 0 0 4px rgba(45,212,191,.16), 0 2px 10px rgba(45,212,191,.22)!important}';
  document.head.append(st);
  await new Promise((r)=>setTimeout(r,120));
});
await cdp.send('CSS.forcePseudoState',{nodeId:plantNode,forcedPseudoClasses:['hover','active']});
await p.waitForTimeout(160);
const planted=await snap('plain');
await cdp.send('CSS.forcePseudoState',{nodeId:plantNode,forcedPseudoClasses:[]});
await p.evaluate(()=>{const st=document.getElementById('r8460Plant'); if(st) st.remove();});
const plantedRing=await ringOf('plain',planted.shadow);
console.log('  plant: with the accent ring removed the pressed ring reads '+plantedRing.ratio+':1 ('+plantedRing.ring+')');
assert.ok(plantedRing.ratio<3,'the check has to report a press ring under 3:1 - this is what the round found');
console.log('PASS the motion branch presses at 3:1 or better in both themes on a plain chip and a switched-on chip, the halo and drop shadow are untouched, and the calm-motion dark chip still shows its press');
assert.deepEqual(errors,[]);
});
