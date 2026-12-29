const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files,bytes})=>{
 const fake=()=>p.evaluate(()=>{window.vpReadId3=async()=>({chapters:[{t:0,title:'Intro'},{t:5,title:'Verse'}]});});
 const apply=()=>p.evaluate(()=>document.dispatchEvent(new Event('vp-local-playing')));
 // The app keys a file's saved state by name, size and last-modified time, so the same file picked twice must carry
 // the same lastModified. Playwright's buffer uploads stamp a fresh one on every pick, which made the second pick a
 // different file as far as the app is concerned; the fixture builds the File itself with a fixed stamp instead.
 const b64=bytes.toString('base64');
 const pickSame=async()=>{await p.evaluate(async(b)=>{
   const bin=Uint8Array.from(atob(b),c=>c.charCodeAt(0));
   const f=new File([bin],'Opening.mp4',{type:'video/mp4',lastModified:1700000000000});
   const dt=new DataTransfer();dt.items.add(f);
   const input=document.getElementById('lpFile');input.files=dt.files;
   input.dispatchEvent(new Event('change',{bubbles:true}));
 },b64);await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);};
 await fake();await pickSame();await apply();
 await p.waitForFunction(()=>document.querySelectorAll('#lpChList li').length===2,'embedded chapters import on first play');
 // The user deletes both imported chapters.
 for(let i=0;i<2;i++){await p.locator('#lpChList li [aria-label^="Delete chapter"]').first().click();}
 await p.waitForFunction(()=>document.querySelectorAll('#lpChList li').length===0);
 // A later session plays the same file again: the deletion must stick.
 await p.reload();await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443);
 await fake();await pickSame();await apply();await p.waitForTimeout(1500);
 assert.equal(await p.locator('#lpChList li').count(),0,'deleted embedded chapters must not be re-imported');
 console.log('PASS embedded chapters stay deleted across sessions');
}).catch(e=>{console.error(e);process.exitCode=1});
