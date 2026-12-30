const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot})=>{
const out={};
for(const l of ['hi','gu']){await p.evaluate(l=>{const x=JSON.parse(localStorage.getItem('vp-prefs.v1'));x.lang=l;localStorage.setItem('vp-prefs.v1',JSON.stringify(x));},l);await boot();await p.waitForTimeout(500);
 out[l]=await p.evaluate(()=>lpFullBtn.textContent.trim());
 assert.notEqual(out[l],'Full screen',l+' label translated');
 out[l+'x']=await p.evaluate(()=>{const T=window.T;return T('Exit full screen')});assert.notEqual(out[l+'x'],'Exit full screen',l+' exit label translated');}
console.log('PASS the Full screen button and its exit label are translated in Hindi and Gujarati');});
