/* Round 17660 (w3-storage): importing a file that carried no rows changed nothing, and the card still kept the import's
   undo record - the line read "Nothing new to import - this backup carries no rows. Press Alt+Z to undo it." and the
   Undo chip sat on screen over lists that had not moved. Measured at 390x844: importing {} left the chip up and Alt+Z
   only cleared the line. A no-op import now drops the record, so the chip hides and the line stops naming the key. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const mk=async(lib)=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    const seeded=JSON.stringify(lib);
    await ctx.addInitScript((s)=>{if(location.hostname!=='127.0.0.1')return;
      localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
      if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',s);},seeded);
    const p=await ctx.newPage();p.setDefaultTimeout(20000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1200);
    return {ctx,p};
  };
  const tryEval=async(p,fn)=>{for(let i=0;i<8;i++){try{return await p.evaluate(fn);}catch(e){await p.waitForTimeout(900);}}return null;};
  const msg=(p)=>tryEval(p,()=>{const m=document.getElementById('libBackupMsg');return m?String(m.innerText||'').replace(/\s+/g,' ').trim():'';});
  const undoUp=(p)=>tryEval(p,()=>{const b=document.getElementById('libUndoImport');return !!b&&!b.hidden&&!!(b.offsetWidth||b.offsetHeight);});
  const queue=(p)=>tryEval(p,()=>{try{const l=JSON.parse(localStorage.getItem('vp-library.v1')||'{}');return (l.queue||[]).map((x)=>x&&x.title).join(',');}catch(e){return 'ERR';}});
  /* w31 repair (round 17728): the import note was read after a fixed 2600 ms sleep. A loaded box answers later than
     that, and the guard then read "no note" as "the app said nothing" - the exact false result this lane keeps finding.
     The dialog step keeps its wait (it is the app's own dialog, not the assertion's subject); the note the assertions
     read is now polled, 200 ms steps, until it is the thing the assertion is about. */
  const pollNote=async(p,expect)=>{for(let i=0;i<75;i++){const v=await msg(p);if(v&&expect(String(v)))return v;await p.waitForTimeout(200);}return '';};
  const imp=async(p,file,expect)=>{await p.setInputFiles('#libImportFile',file);await p.waitForTimeout(2200);
    await tryEval(p,()=>{const d=document.getElementById('vpAskBg');if(!d)return 0;const b=[...d.querySelectorAll('button')].find((x)=>/^\s*Import\s*$/.test(x.textContent));if(b)b.click();return 1;});
    await pollNote(p,expect);};
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  try{
    const A=await mk({queue:[{id:'vid00000001',title:'Real Row',t:1}],favs:[],later:[],hist:[],pls:[]});
    await tryEval(A.p,()=>{const b=document.getElementById('libCopyBackup');if(b)b.click();return 1;});
    await A.p.waitForTimeout(1500);
    const clip=await tryEval(A.p,async()=>await navigator.clipboard.readText());
    fs.writeFileSync('/tmp/gh17660-real.json',clip||'');
    await A.ctx.close();
    fs.writeFileSync('/tmp/gh17660-empty.json','{}');
    const B=await mk({queue:[],favs:[],later:[],hist:[],pls:[]});
    await imp(B.p,'/tmp/gh17660-empty.json',(v)=>/carries no rows/i.test(v));
    const m0=await msg(B.p), u0=await undoUp(B.p), q0=await queue(B.p);
    check('a an empty backup says it carries no rows',/carries no rows/i.test(String(m0)),String(m0));
    check('a an empty backup does not name the undo key',!/Alt\+Z/i.test(String(m0)),String(m0));
    check('a an empty backup leaves no undo chip on screen',u0===false,String(u0));
    check('a an empty backup leaves the lists as they were',String(q0)==='',String(q0));
    await imp(B.p,'/tmp/gh17660-real.json',(v)=>/Alt\+Z/i.test(v));
    const m1=await msg(B.p), u1=await undoUp(B.p), q1=await queue(B.p);
    check('b a real import names the undo key',/Alt\+Z/i.test(String(m1)),String(m1));
    check('b a real import shows the undo chip',u1===true,String(u1));
    check('b a real import brings the row in',/Real Row/.test(String(q1)),String(q1));
    await B.p.keyboard.press('Alt+z');
    await B.p.waitForTimeout(1400);
    try{await B.p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:20000});}catch(e){}
    await B.p.waitForTimeout(1400);
    const q2=await queue(B.p), u2=await undoUp(B.p);
    check('b undo puts the lists back',String(q2)==='',String(q2));
    check('c no undo chip survives the undo',u2===false,String(u2));
    await B.ctx.close();
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});

