const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3378: an unearned achievement badge is dimmed with opacity .45, which pulled its 12px label down to
// 2.87:1 on the light theme and 3.83:1 on the dark one - the labels are text, so that is below the 4.5:1
// WCAG asks for, and these are exactly the labels a reader is scanning to see what is left to earn.
const measure=async(theme)=>{
 await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
 await p.waitForTimeout(350);
 await p.evaluate(()=>{const b=document.getElementById('badges');if(b&&b.scrollIntoView)b.scrollIntoView({block:'center'});});
 await p.waitForTimeout(400);
 return p.evaluate(()=>{
  const parse=s=>{const m=(s||'').match(/[\d.]+/g);return m?{c:m.slice(0,3).map(Number),a:m.length>3?parseFloat(m[3]):1}:null;};
  const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*r+0.7152*g+0.0722*b;};
  const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);};
  const bgOf=el=>{let n=el;while(n){const cs=getComputedStyle(n);const c=parse(cs.backgroundColor);if(c&&c.a>0.9)return c.c;n=n.parentElement;}return [255,255,255];};
  const chips=[...document.querySelectorAll('.badge-chip')].filter(e=>e.offsetParent!==null);
  let worst=99, worstText='';
  chips.forEach(e=>{
   const cs=getComputedStyle(e),bg=bgOf(e),fg=parse(cs.color)||{c:[0,0,0],a:1},op=parseFloat(cs.opacity);
   const eff=fg.c.map((v,i)=>Math.round(v*fg.a*op+bg[i]*(1-fg.a*op)));
   const r=ratio(eff,bg);
   if(r<worst){worst=r;worstText=(e.textContent||'').trim().slice(0,14);}
  });
  const earned=chips.filter(e=>e.classList.contains('on')).length;
  return {n:chips.length,worst:+worst.toFixed(2),worstText,earned};
 });
};
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(600);
const seen=[];
for(const theme of ['light','dark']){
 const g=await measure(theme);
 seen.push(theme+': '+g.n+' badges, worst '+g.worst+':1 ('+g.worstText+'), '+g.earned+' earned');
 assert.ok(g.n>3,'the badge row is on screen in the '+theme+' theme ('+g.n+' badges)');
 assert.ok(g.worst>=4.5,'every badge label reaches 4.5:1 against its pill in the '+theme+' theme (worst '+g.worst+':1 on "'+g.worstText+'")');
}
// the earned state must still look different from a locked one, or the fix would flatten the card
const states=await p.evaluate(()=>{
 const chip=[...document.querySelectorAll('.badge-chip')].filter(e=>e.offsetParent!==null)[0];
 const lockedBg=getComputedStyle(chip).backgroundImage+'|'+getComputedStyle(chip).backgroundColor;
 const lockedOp=getComputedStyle(chip).opacity;
 chip.classList.add('on');
 const earnedBg=getComputedStyle(chip).backgroundImage+'|'+getComputedStyle(chip).backgroundColor;
 const earnedOp=getComputedStyle(chip).opacity;
 chip.classList.remove('on');
 return {lockedBg,earnedBg,lockedOp,earnedOp};
});
assert.notEqual(states.earnedBg,states.lockedBg,'an earned badge still has its own background');
assert.equal(states.earnedOp,'1','an earned badge is drawn at full opacity');
await p.evaluate(()=>document.documentElement.removeAttribute('data-theme'));
assert.deepEqual(errors,[]);
console.log('PASS badge labels stay readable in both themes ('+seen.join('; ')+')');
});
