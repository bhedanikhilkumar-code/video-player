// The match list showed the first 12 matches, and Enter could walk past match 12. From
// there no row carried the ch-nav mark and nothing scrolled, so "14 / 30 matches" named a
// place the list never showed.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 let v='WEBVTT\n\n';
 for(let i=1;i<=30;i++){const s=String(Math.floor((i-1)/60)).padStart(2,'0')+':'+String((i-1)%60).padStart(2,'0')+':00.000',e=String(Math.floor((i-1)/60)).padStart(2,'0')+':'+String((i-1)%60).padStart(2,'0')+':01.000';v+=s+' --> '+e+'\nhit '+i+'\n\n';}
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.locator('#lpSubFile').setInputFiles({name:'many.vtt',mimeType:'text/vtt',buffer:Buffer.from(v)});
 await p.waitForTimeout(900);
 await p.evaluate(()=>{const q=document.getElementById('lpSubSearchQ');q.value='hit';q.dispatchEvent(new Event('input'));});
 await p.waitForTimeout(300);
 await p.evaluate(()=>{document.getElementById('lpSubSearchQ').focus();});
 assert.equal(await p.evaluate(()=>document.querySelectorAll('#lpSubSearchList li').length),12,'twelve rows are shown');
 for(let i=0;i<14;i++){await p.keyboard.press('Enter');await p.waitForTimeout(80);}
 const st=await p.evaluate(()=>({msg:document.getElementById('lpSubSearchMsg').textContent,rows:document.querySelectorAll('#lpSubSearchList li').length,marked:[...document.querySelectorAll('#lpSubSearchList li.ch-nav')].map(li=>li.textContent)}));
 assert.match(st.msg,/^14 \/ 30 matches/,st.msg);
 assert.equal(st.rows,12,'the list still shows twelve rows');
 assert.equal(st.marked.length,1,'the walked match is marked, got '+JSON.stringify(st.marked));
 assert.match(st.marked[0],/hit 14/,JSON.stringify(st.marked));
 assert.deepEqual(errors,[]);
 console.log('PASS the subtitle search window follows Enter past the twelfth match');
});
