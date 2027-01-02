/* Round 17674 (w3-storage): a full device says the save did not land and keeps the store as it was, and the backup still
   comes out. Measured at 390x844 on the tip: storage filled to the brim (4 KB, then 256 B, then 16 B writes until every
   write failed), adding a favourite to the queue said "Could not save: browser storage is full or blocked. Your latest
   changes may be lost - export a backup." with the queue still empty, and Export backup then wrote a file and said
   "Backup download started (0 queued, 1 favourite, 0 playlists)." Nothing pinned either half. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});
  await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
  await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;
    localStorage.setItem('vp-tour.v1','1');
    if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
    if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[{id:'vid00000002',title:'Fav One',t:2}],later:[],hist:[],pls:[]}));});
  const p=await ctx.newPage();p.setDefaultTimeout(25000);
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.waitForTimeout(1200);
  const tryEval=async(fn)=>{for(let i=0;i<8;i++){try{return await p.evaluate(fn);}catch(e){await p.waitForTimeout(900);}}return null;};
  const toastNow=()=>tryEval(()=>{const s=document.querySelector('.vp-toast-text3391');const h=document.getElementById('vpToast');return s&&h&&(h.offsetWidth||h.offsetHeight)?String(s.textContent||'').trim():'';});
  const pollToast=async(ms)=>{const seen=[];const end=Date.now()+ms;while(Date.now()<end){const t=await toastNow();if(t&&!seen.includes(t))seen.push(t);await p.waitForTimeout(200);}return seen;};
  const queueN=()=>tryEval(()=>{try{return (JSON.parse(localStorage.getItem('vp-library.v1')||'{}').queue||[]).length;}catch(e){return -1;}});
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  try{
    const filled=await tryEval(()=>{let n=0;const put=(sz,max,tag)=>{const chunk='x'.repeat(sz);for(let i=0;i<max;i++){try{localStorage.setItem('vp-fill-'+tag+i,chunk);n++;}catch(e){return false;}}return true;};
      put(4096,4000,'a');put(256,400,'b');put(16,400,'c');
      let refused=0;for(let i=0;i<300;i++){try{localStorage.setItem('vp-fill-probe'+i,'z'.repeat(16));}catch(e){refused=1;break;}}
      return {n:n,refused:refused};});
    check('the device really is full',filled&&filled.refused===1,JSON.stringify(filled));
    const q0=await queueN();
    await tryEval(()=>{const b=document.getElementById('lhFavs');if(b)b.click();return 1;});
    await p.waitForTimeout(700);
    const clicked=await tryEval(()=>{const b=[...document.querySelectorAll('button')].find((x)=>/^Add to queue: Fav One/i.test(x.getAttribute('aria-label')||''));if(!b)return 'none';b.click();return 'clicked';});
    check('the queue button was there to press',clicked==='clicked',String(clicked));
    const toasts=await pollToast(3200);
    const said=toasts.find((t)=>/storage is full or blocked/i.test(t))||'';
    check('a full device says the save did not land',!!said,JSON.stringify(toasts));
    check('the line names the way out',/export a backup/i.test(String(said)),String(said));
    check('the store keeps what it had',(await queueN())===q0,String(await queueN())+' vs '+q0);
    const dlP=p.waitForEvent('download',{timeout:15000}).catch(()=>null);
    await tryEval(()=>{const b=document.getElementById('libExport');if(b)b.click();return 1;});
    const dl=await dlP;
    check('the backup still comes out of a full device',!!dl,'no download');
    let bytes=0;if(dl){try{bytes=fs.statSync(await dl.path()).size;}catch(e){}}
    check('the backup file carries the data',bytes>1000,String(bytes));
    let line='';
    for(const end=Date.now()+6000;Date.now()<end;){line=await tryEval(()=>String((document.getElementById('libBackupMsg')||{}).textContent||'').trim());if(/Backup download started/i.test(line))break;await p.waitForTimeout(200);}
    check('the line says the backup started',/Backup download started/i.test(String(line)),String(line));
    check('the line counts what the device actually holds',/0 queued/i.test(String(line)),String(line));
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
