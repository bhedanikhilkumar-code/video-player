const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p})=>{
  // a checkbox whose page position changes every few ms (late layout churn above it) never becomes
  // pointer-stable; check() must still toggle it and leave a diagnostic line.
  await p.evaluate(()=>{
    const g=document.createElement('div');g.id='diag3295grow';g.style.cssText='height:10px';
    const c=document.createElement('input');c.type='checkbox';c.id='diag3295box';
    document.body.prepend(c);document.body.prepend(g);
    setInterval(()=>{g.style.height=(10+Math.round(Math.random()*40))+'px'},4);
  });
  await p.locator('#diag3295box').check({timeout:2500});
  assert.equal(await p.locator('#diag3295box').isChecked(),true);
  console.log('PASS a checkbox under churning layout still gets checked');
}).catch(e=>{console.error(e);process.exitCode=1});
