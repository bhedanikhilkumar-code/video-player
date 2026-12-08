const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p})=>{
  await p.evaluate(()=>{
    const c=document.createElement('input');c.type='checkbox';c.id='diag3294box';c.style.cssText='position:fixed;left:40px;top:40px;width:20px;height:20px';
    const o=document.createElement('div');o.id='diag3294cover';o.style.cssText='position:fixed;left:30px;top:30px;width:60px;height:60px;z-index:99999';
    document.body.append(c,o);
  });
  let msg='',stack='';
  try{await p.locator('#diag3294box').check({timeout:1500});}catch(e){msg=String(e.message);stack=String(e.stack);}
  assert.ok(/intercepts pointer events/.test(msg),'the covered checkbox should fail the click');
  assert.ok(/\[intercept diagnostics\].*"hit":"div#diag3294cover"/.test(msg),'the error should name the covering element: '+msg.slice(-300));
  assert.ok(/"target":"input#diag3294box"/.test(msg),'the error should name the target');
  assert.ok(/\[intercept diagnostics\].*samplesXYHScrollH/.test(stack),'the printed stack should carry the diagnostics too');
  console.log('PASS click timeouts caused by a covering element name the cover and its box');
}).catch(e=>{console.error(e);process.exitCode=1});
