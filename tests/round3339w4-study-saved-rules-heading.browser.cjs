const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const path3339=require('node:path'),fs3339=require('node:fs');
const AXEPATH3339=path3339.join(__dirname,'vendor','axe.min.js');
if(!fs3339.existsSync(AXEPATH3339)){console.log('SKIP axe is not vendored at '+AXEPATH3339+' - run the test where tests/vendor/axe.min.js exists');process.exit(0);}
const axe=require(AXEPATH3339);
await p.evaluate(()=>{const c=document.getElementById('transcriptCard261');if(c)c.open=true;});
await p.waitForTimeout(400);
const r=await p.evaluate(()=>{
 const h=document.getElementById('smSavedT262');
 const cs=getComputedStyle(h);
 // a reference h4 with the same text, inside the same card, tells us what the old heading looked like
 const ref=document.createElement('h4');ref.textContent=h.textContent;ref.id='__refH4';
 h.parentNode.insertBefore(ref,h.nextSibling);
 const rc=getComputedStyle(ref);
 const out={tag:h.tagName,size:cs.fontSize,weight:cs.fontWeight,margin:cs.margin,
  refSize:rc.fontSize,refWeight:rc.fontWeight,refMargin:rc.margin};
 ref.remove();
 const hs=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(x=>x.getClientRects().length);
 let prev=0,jumps=[];
 hs.forEach(x=>{const lv=+x.tagName[1];if(lv>prev+1)jumps.push(x.tagName+'#'+x.id+' after h'+prev);prev=lv;});
 out.jumps=jumps;out.headings=hs.length;
 return out;
});
assert.equal(r.tag,'H3','the saved-rules sub-heading inside the study card is an h3 ('+r.tag+')');
assert.deepEqual(r.jumps,[],'no visible heading skips a level ('+JSON.stringify(r.jumps)+')');
assert.equal(r.size,r.refSize,'it keeps the old h4 font size ('+r.size+' vs '+r.refSize+')');
assert.equal(r.weight,r.refWeight,'and the old weight ('+r.weight+' vs '+r.refWeight+')');
assert.equal(r.margin,r.refMargin,'and the old margins ('+r.margin+' vs '+r.refMargin+')');
const res=await p.evaluate(async()=>{
  const out=await window.axe.run(document,{runOnly:{type:'rule',values:['heading-order']}});
  return out.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length,targets:v.nodes.slice(0,4).map(n=>n.target.join(' '))}));
}).catch(async()=>{
  await p.addScriptTag({path:AXEPATH3339});
  return p.evaluate(async()=>{const out=await window.axe.run(document,{runOnly:{type:'rule',values:['heading-order']}});
   return out.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length,targets:v.nodes.slice(0,4).map(n=>n.target.join(' '))}));});
});
assert.deepEqual(res,[],'axe heading-order is clean ('+JSON.stringify(res)+')');
assert.deepEqual(errors,[]);
console.log('PASS the study card heading no longer skips a level and looks unchanged');
});
