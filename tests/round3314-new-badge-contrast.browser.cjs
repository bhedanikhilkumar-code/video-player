const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'});
const box=await p.evaluate(()=>{document.getElementById('badgeProbe3314')?.remove();
 const el=document.createElement('span');el.id='badgeProbe3314';el.className='wnew-badge';el.textContent='New';
 el.style.position='fixed';el.style.borderRadius='0';el.style.left='8px';el.style.top='8px';el.style.zIndex='99999';document.body.appendChild(el);
 const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,color:getComputedStyle(el).color};});
assert.ok(box.w>20&&box.h>8,'the New badge paints a pill ('+Math.round(box.w)+'x'+Math.round(box.h)+')');
const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*r+0.7152*g+0.0722*b};
const sample=async(x,y)=>{const buf=await p.screenshot({clip:{x:Math.round(x),y:Math.round(y),width:1,height:1}});
 const b64=buf.toString('base64');
 return p.evaluate(async b=>{const img=new Image();img.src='data:image/png;base64,'+b;await img.decode();
  const c=document.createElement('canvas');c.width=1;c.height=1;const g=c.getContext('2d');g.drawImage(img,0,0,1,1);
  const d=g.getImageData(0,0,1,1).data;return [d[0],d[1],d[2]];},b64);};
const fg=box.color.match(/[\d.]+/g).slice(0,3).map(Number);
const start=await sample(box.x+2,box.y+box.h/2),end=await sample(box.x+box.w-2,box.y+box.h/2);
for(const [name,c] of [['start',start],['end',end]]){
 const L1=lum(fg),L2=lum(c);const ratio=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
 assert.ok(ratio>=4.5,'the New badge text reads at 4.5:1 or more at the '+name+' of its gradient (rgb('+c.join(',')+') is '+ratio.toFixed(2)+':1)');}
await p.evaluate(()=>document.getElementById('badgeProbe3314')?.remove());
assert.deepEqual(errors,[]);console.log('PASS the New badge text meets 4.5:1 across its gradient, measured from painted pixels');});
