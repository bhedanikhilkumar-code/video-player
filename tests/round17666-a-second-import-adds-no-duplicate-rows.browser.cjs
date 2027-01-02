/* Round 17666 (w3-storage): pins what a second import of the same backup does - it adds no duplicate rows and the card
   says so. Measured at 390x844 on the tip: a library holding one queued video and one favourite, backed up, cleared and
   imported twice, ended with the same one queued row and one favourite, and the second import's line read "Nothing new
   was added to your lists - this library already held every row in that file."
   The import forces a reload, so the line is polled in 200 ms steps - one read after the confirm lands in the gap. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const mk=async(lib)=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    const seeded=JSON.stringify(lib);
    await ctx.addInitScript((s)=>{if(location.hostname!=='127.0.0.1')return;
      localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
      if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',s);},seeded);
    const p=await ctx.newPage();p.setDefaultTimeout(25000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1200);
    return {ctx,p};
  };
  const tryEval=async(p,fn)=>{for(let i=0;i<8;i++){try{return await p.evaluate(fn);}catch(e){await p.waitForTimeout(900);}}return null;};
  const lineNow=(p)=>tryEval(p,()=>{const m=document.getElementById('libBackupMsg');return m?String(m.innerText||'').replace(/\s+/g,' ').trim():'';});
  const pollLine=async(p,re,ms)=>{const end=Date.now()+ms;let last='';while(Date.now()<end){const m=await lineNow(p);if(m)last=m;if(m&&re.test(m))return m;await p.waitForTimeout(200);}return last;};
  const titles=(p)=>tryEval(p,()=>{try{const l=JSON.parse(localStorage.getItem('vp-library.v1')||'{}');return {q:(l.queue||[]).map((x)=>x&&x.title),f:(l.favs||[]).map((x)=>x&&x.title)};}catch(e){return {q:['ERR'],f:[]};}});
  const imp=async(p,file)=>{await p.setInputFiles('#libImportFile',file);
    for(let i=0;i<40;i++){const c=await tryEval(p,()=>{const d=document.getElementById('vpAskBg');if(!d||!d.offsetWidth)return 0;const b=[...d.querySelectorAll('button')].find((x)=>/import/i.test(String(x.textContent)));if(b){b.click();return 1;}return 0;});
      if(c===1)return;await p.waitForTimeout(200);}
    throw new Error('the import confirm never appeared');};
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  try{
    const A=await mk({queue:[{id:'vid00000001',title:'Q1',t:1}],favs:[{id:'vid00000003',title:'F1',t:3}],later:[],hist:[],pls:[]});
    const dlP=A.p.waitForEvent('download',{timeout:15000}).catch(()=>null);
    await tryEval(A.p,()=>{const b=document.getElementById('libExport');if(b)b.click();return 1;});
    const dl=await dlP;
    if(!dl){check('the backup file was written',false,'no download event');throw new Error('no backup');}
    const backup='/tmp/gh17666-pin.json';fs.writeFileSync(backup,fs.readFileSync(await dl.path(),'utf8'));
    await A.ctx.close();
    const B=await mk({queue:[],favs:[],later:[],hist:[],pls:[]});
    await imp(B.p,backup);
    const first=await pollLine(B.p,/Imported\s+\d+\s+queued/i,8000);
    const t1=await titles(B.p);
    check('the first import brings the queued row in',JSON.stringify(t1.q)===JSON.stringify(['Q1']),JSON.stringify(t1));
    check('the first import brings the favourite in',JSON.stringify(t1.f)===JSON.stringify(['F1']),JSON.stringify(t1));
    check('the first import names what it added',/Imported\s+1\s+queued/i.test(String(first)),String(first));
    await imp(B.p,backup);
    const pollSecond=async(ms)=>{const end=Date.now()+ms;let last='';while(Date.now()<end){const m=await lineNow(B.p);if(m&&m!==first)last=m;if(m&&m!==first&&/Nothing new was added|already held every row/i.test(m))return m;await B.p.waitForTimeout(200);}return last;};
    const second=await pollSecond(12000);
    const t2=await titles(B.p);
    check('a second import of the same file adds no duplicate queued row',JSON.stringify(t2.q)===JSON.stringify(['Q1']),JSON.stringify(t2));
    check('a second import of the same file adds no duplicate favourite',JSON.stringify(t2.f)===JSON.stringify(['F1']),JSON.stringify(t2));
    check('a second import says nothing new was added',/Nothing new was added to your lists/i.test(String(second)),String(second));
    check('a second import does not claim the row was imported again',!/Imported\s+1\s+queued/i.test(String(second)),String(second));
    await B.ctx.close();
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
