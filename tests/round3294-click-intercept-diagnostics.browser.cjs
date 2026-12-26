const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p})=>{
  await p.evaluate(()=>{
    const c=document.createElement('input');c.type='checkbox';c.id='diag3294box';c.style.cssText='position:fixed;left:40px;top:40px;width:20px;height:20px';
    const o=document.createElement('div');o.id='diag3294cover';o.style.cssText='position:fixed;left:30px;top:30px;width:60px;height:60px;z-index:99999';
    document.body.append(c,o);const g=document.createElement('div');g.id='diag3294grow';g.style.cssText='height:10px';document.body.append(g);window.__grow3294=setInterval(()=>{g.style.height=(10+Math.round(Math.random()*30))+'px'},5);
  });
  let msg='',stack='';
  try{await p.locator('#diag3294box').check({timeout:1500});}catch(e){msg=String(e.message);stack=String(e.stack);}
  assert.ok(/intercepts pointer events/.test(msg),'the covered checkbox should fail the click');
  assert.ok(/\[intercept diagnostics\].*"hit":"div#diag3294cover"/.test(msg),'the error should name the covering element: '+msg.slice(-300));
  assert.ok(/"target":"input#diag3294box"/.test(msg),'the error should name the target');
  assert.ok(/\[intercept diagnostics\].*samplesXYHScrollH/.test(stack),'the printed stack should carry the diagnostics too');
  assert.ok(/"movers":\[[^\]]*diag3294grow/.test(stack),'diagnostics should name an element whose height keeps changing: '+stack.slice(-400));
  console.log('PASS click timeouts caused by a covering element name the cover and its box');
}).catch(e=>{console.error(e);process.exitCode=1});
