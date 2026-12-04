const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
 const fake=()=>p.evaluate(()=>{window.vpReadId3=async()=>({chapters:[{t:0,title:'Intro'},{t:5,title:'Verse'}]});});
 const apply=()=>p.evaluate(()=>document.dispatchEvent(new Event('vp-local-playing')));
 await fake();await pick(files.slice(0,1));await apply();
 await p.waitForFunction(()=>document.querySelectorAll('#lpChList li').length===2,'embedded chapters import on first play');
 // The user deletes both imported chapters.
 for(let i=0;i<2;i++){await p.locator('#lpChList li [aria-label^="Delete chapter"]').first().click();}
 await p.waitForFunction(()=>document.querySelectorAll('#lpChList li').length===0);
 // A later session plays the same file again: the deletion must stick.
 await p.reload();await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443);
 await fake();await pick(files.slice(0,1));await apply();await p.waitForTimeout(1500);
 assert.equal(await p.locator('#lpChList li').count(),0,'deleted embedded chapters must not be re-imported');
 console.log('PASS embedded chapters stay deleted across sessions');
}).catch(e=>{console.error(e);process.exitCode=1});
