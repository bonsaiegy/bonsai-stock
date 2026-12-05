const $=id=>document.getElementById(id);
let rows=[],cat=[],db,type='نبات',st='للبيع',sz='',un='',dr='',imp='',photo=null,editing=null,area=localStorage.getItem('area')||'';
const HOOK='https://n8n.3wda.cloud/webhook/bonsai-publish';
const API='https://n8n.3wda.cloud/webhook/bonsai-stock';
const APISAVE='https://n8n.3wda.cloud/webhook/bonsai-stock-save';
const APIDEL='https://n8n.3wda.cloud/webhook/bonsai-stock-delete';
const CODEK='bscode';let code=localStorage.getItem(CODEK)||'',badCode=false;
const H=()=>code?{'x-bonsai-code':code}:{};
let syncMsg='';let askPub=null;
const slug=n=>String(n||'').replace(/[^A-Za-z0-9\u0600-\u06FF]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
const rid=v=>{v=String(v);return /^[0-9]/.test(v)?'r'+v:v;};
function toSheet(r){return {id:rid(r.id),name:r.name,area:r.area||'',type:r.type||'',kind:r.type==='ورد صناعي'?'صناعي':((r.type==='ورد طبيعي'||r.type==='نبات')?'طبيعي':''),dir:r.dr==='in'?'نبات داخلي':(r.dr==='out'?'نبات خارجي':''),imp:r.imp==='imp'?'مستورد':(r.imp==='local'?'بلدي':''),qty:r.qty||0,cost:r.cost||0,price:r.price||0,photo:/^https?:/.test(String(r.photo||''))?r.photo:'',pub:!!r.pub,status:r.st||'للبيع',photo_base64:(String(r.pd||r.photo||'').indexOf('data:')===0?String(r.pd||r.photo):'')};}
function fromSheet(x){const t=String(x.type||''),k=String(x.kind||'');const type=k==='صناعي'?'ورد صناعي':(/نبات/.test(t)?'نبات':(/ورد|بوكيه/.test(t)?'ورد طبيعي':'غيره'));return {id:rid(x.id),ts:Number(x.ts)||0,name:x.name||'',type,st:x.status||'للبيع',sz:'',un:'',qty:Number(x.qty)||0,cost:Number(x.cost)||0,price:Number(x.price)||0,area:x.area||'',dr:/داخلي/.test(String(x.dir||''))?'in':(/خارجي/.test(String(x.dir||''))?'out':''),imp:/مستورد/.test(String(x.imp||''))?'imp':(/بلدي/.test(String(x.imp||''))?'local':''),photo:/^https?:/.test(String(x.photo||''))?x.photo:null,pub:x.pub==='نعم'?1:0};}
function tmo(ms){const c=new AbortController();const t=setTimeout(()=>c.abort(),ms);return {c:c,t:t};}
async function saveSheet(r){const a=tmo(25000);try{const res=await fetch(APISAVE,{method:'POST',headers:{'content-type':'application/json',...H()},body:JSON.stringify(toSheet(r)),signal:a.c.signal});if(res.status===403){badCode=true;return null;}if(!res.ok)return null;try{return await res.json();}catch(e){return {ok:true};}}catch(e){return null;}finally{clearTimeout(a.t);}}
async function delSheet(id){const a=tmo(15000);try{const res=await fetch(APIDEL,{method:'POST',headers:{'content-type':'application/json',...H()},body:JSON.stringify({id:rid(id)}),signal:a.c.signal});if(res.status===403)badCode=true;return res.ok;}catch(e){return false;}finally{clearTimeout(a.t);}}
async function pull(){const a=tmo(8000);try{const res=await fetch(API,{cache:'no-store',headers:H(),signal:a.c.signal});if(res.status===403||res.status===401){badCode=true;throw new Error('code');}if(!res.ok)throw new Error('bad');return await res.json();}finally{clearTimeout(a.t);}}
async function sync(){
  let data;
  try{data=await pull();}catch(e){if(badCode){badCode=false;needCode('');return;}syncMsg='مش قادر أوصل للسيرفر — الشغل على الموبايل ده بس لحد ما النت يرجع';return;}
  const have={};(data.rows||[]).forEach(x=>have[rid(x.id)]=1);
  let pushed=0;
  for(const r of rows){if(!have[rid(r.id)]&&r.qty>0&&r.area){if(await saveSheet(r))pushed++;}}
  if(pushed){try{data=await pull();}catch(e){}}
  const visible=(data.rows||[]).filter(x=>(Number(x.qty)>0)||x.area);
  if(!visible.length&&rows.length){syncMsg='الشيت فاضي — البيانات اللي على الجهاز متسابت زي ما هي';return;}
  const out=visible.map(fromSheet);
  out.sort((a,b)=>a.ts-b.ts);
  await tx('readwrite',s=>{s.clear();out.forEach(r=>s.put(r));return 1;});
  rows=out;
  syncMsg=pushed?(pushed+' سطر اترفع على الشيت ✔'):'';
}
const areas=['المحل والمشتل اللي قدام','المشتل اللي ورا'];if(!areas.includes(area))area=''; // two sources for now; to split shop / front nursery later, add a name to areas
const open=()=>new Promise((res,rej)=>{const r=indexedDB.open('bonsai-stock',1);r.onupgradeneeded=()=>r.result.createObjectStore('rows',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=rej;});
const tx=(m,f)=>new Promise((res,rej)=>{const t=db.transaction('rows',m),r=f(t.objectStore('rows'));t.oncomplete=()=>res(r.result);t.onerror=rej;});
const num=v=>{v=String(v||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[،٫]/g,'.');return parseFloat(v)||0;};
const fmt=n=>Math.round(n).toLocaleString('en-US');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SALE=r=>(r.st||'للبيع')==='للبيع';
function totals(list=rows){let q=0,c=0,p=0;list.filter(SALE).forEach(r=>{q+=r.qty;c+=r.qty*r.cost;p+=r.qty*r.price;});return{q,c,p,n:new Set(list.map(r=>r.name)).size};}
function render(){const T=totals(sumFilter());$('t0').textContent=T.n;$('t1').textContent=fmt(T.q);$('t2').textContent=fmt(T.c);$('t3').textContent=fmt(T.p);const NS=rows.filter(r=>!SALE(r)).reduce((a,r)=>a+r.qty,0);const flt=[fPlace?'مكان: '+fPlace:'',fType?'نوع: '+fType:'',fDr?(fDr==='in'?'داخلي':'خارجي'):'',fImp?(fImp==='imp'?'مستورد':'بلدي'):''].filter(Boolean).join(' · ');$('ns').textContent=[NS?`+ ${fmt(NS)} قطعة مش للبيع لسه (أمهات / بتكبر) مش داخلة في الأرقام`:'',flt?'الأرقام فوق على الفلتر: '+flt:'',syncMsg].filter(Boolean).join(' · ');
  const names=[...new Set([...cat.map(c=>c.n),...rows.map(r=>r.name)])];$('names').innerHTML=names.map(n=>`<option value="${esc(n)}">`).join('');
  $('areas').innerHTML=areas.map(a=>{const t=totals(rows.filter(r=>r.area===a));return `<button data-a="${esc(a)}" class="${a===area?'on':''}">${esc(a)}<small style="display:block;font-size:12px;font-weight:400">${t.q} قطعة · ${fmt(t.c)} ج</small></button>`}).join('');
  $('areas').style.display=area&&!window.__chg?'none':'flex';$('areaBar').style.display=area&&!window.__chg?'flex':'none';if(area){$('areaName').textContent=area;const A=totals(rows.filter(r=>r.area===area));$('areaNote').textContent=`(${area}: ${A.q} قطعة، تكلفة ${fmt(A.c)})`;}else $('areaNote').textContent='';
  const f=$('q').value.trim();const L=rows.filter(r=>!f||r.name.includes(f)||(r.area||'').includes(f)).slice().reverse().slice(0,200);
  $('list').innerHTML=L.map(r=>`<div class="row" data-e="${r.id}"><div class="im" style="${r.photo?`background-image:url(${r.photo})`:''}"></div><div class="m"><b>${esc(r.name)}</b><small>${esc(r.type)}${SALE(r)?'':' · <span class=warn>'+esc(r.st)+'</span>'}${r.un?' · '+esc(r.un):''}${r.sz?' · '+esc(r.sz):''}${r.dr?' · '+(r.dr==='in'?'داخلي':'خارجي'):''}${r.imp?' · '+(r.imp==='imp'?'مستورد':'بلدي'):''} · ${esc(r.area||'-')} · ${r.qty} × ${r.cost||'؟'} ← ${r.price||'؟'}${(!r.cost||!r.price)?' <span class=warn>(ناقص سعر)</span>':''}</small></div><div class="v">${fmt(r.qty*r.cost)}<br>${fmt(r.qty*r.price)}<br>${askPub===r.id?`<button data-pubyes="${r.id}" style="font-size:11px;padding:5px;border-radius:6px;border:1px solid #373644;background:#373644;color:#fff;display:block;width:100%">انشر على الموقع</button><button data-pubno="${r.id}" style="font-size:11px;padding:5px;border-radius:6px;border:1px solid #373644;background:#fff;color:#373644;margin-top:3px;display:block;width:100%">المخزون بس</button>`:`<button data-pub="${r.id}" style="font-size:12px;padding:5px 3px;border-radius:8px;border:1.5px solid #373644;background:${r.pub?'#e8f5e9':'#373644'};color:${r.pub?'#2e7d32':'#fff'};display:block;width:100%;margin-bottom:4px">${r.pub?'✅ منشور':'⬆️ انشر'}</button>`} 🗑</div></div>`).join('')||'<small class="n">لسه مفيش حاجة اتجردت.</small>';
  summary();guide();}
let fPlace='',fType='',fDr='',fImp='';
function sumFilter(){return rows.filter(r=>(!fPlace||r.area===fPlace)&&(!fType||r.type===fType)&&(!fDr||r.dr===fDr)&&(!fImp||r.imp===fImp));}
function paintF(){document.querySelectorAll('#sumf button').forEach(b=>{const f=b.dataset.f,v=b.dataset.v;const cur=f==='place'?fPlace:f==='type'?fType:f==='dr'?fDr:fImp;b.classList.toggle('on',(cur||'')===v);});}
$('sumf').onclick=e=>{const b=e.target.closest('button');if(!b)return;const f=b.dataset.f,v=b.dataset.v;if(f==='place')fPlace=v;else if(f==='type')fType=v;else if(f==='dr')fDr=v;else fImp=v;render();};
function summary(){const _all=rows;rows=sumFilter();try{const T=totals();const PROF=rows.filter(SALE).reduce((a,r)=>a+(r.price-r.cost)*r.qty,0);const P1=totals(rows.filter(r=>r.area===areas[0])),P2=totals(rows.filter(r=>r.area===areas[1]));const PF1=rows.filter(r=>SALE(r)&&r.area===areas[0]).reduce((a,r)=>a+(r.price-r.cost)*r.qty,0);const PF2=rows.filter(r=>SALE(r)&&r.area===areas[1]).reduce((a,r)=>a+(r.price-r.cost)*r.qty,0);let h=`<div style="background:#f6f3ee;border:1px solid #e6ddd0;border-radius:12px;padding:10px;margin-bottom:10px"><div style="font-size:15px;font-weight:700">الفلتر الحالي: ${rows.length} سطر · ${fmt(T.q)} قطعة</div><table style="margin-top:6px"><tr><th></th><th>قطع</th><th>تكلفة</th><th>بيع</th><th>ربح</th></tr><tr><td><b>قدام</b></td><td>${fmt(P1.q)}</td><td>${fmt(P1.c)}</td><td>${fmt(P1.p)}</td><td><b>${fmt(PF1)}</b></td></tr><tr><td><b>ورا</b></td><td>${fmt(P2.q)}</td><td>${fmt(P2.c)}</td><td>${fmt(P2.p)}</td><td><b>${fmt(PF2)}</b></td></tr><tr><td><b>الإجمالي</b></td><td>${fmt(T.q)}</td><td>${fmt(T.c)}</td><td>${fmt(T.p)}</td><td><b>${fmt(PROF)}</b></td></tr></table><p style="font-size:15px;margin:6px 0 0">لو اتباع كله: ربح <b>${fmt(PROF)} ج</b>${T.p?` (هامش ${Math.round(PROF/Math.max(T.p,1)*100)}٪)`:''}</p></div>`;h+=`<table><tr><th></th><th>قطع</th><th>تكلفة</th><th>بيع</th></tr><tr><td><b>الإجمالي</b></td><td>${fmt(T.q)}</td><td>${fmt(T.c)}</td><td>${fmt(T.p)}</td></tr></table>
  <p style="font-size:16px">لو اتباع كله بسعر البيع هتكسب <b>${fmt(T.p-T.c)} ج</b> ${T.c?`(هامش ${Math.round((T.p-T.c)/Math.max(T.p,1)*100)}٪)`:''}</p>`;
  for(const [k,key] of [['حسب المكان','area'],['حسب النوع','type']]){const g={};if(key==='area')areas.forEach(a=>g[a]=[]);rows.forEach(r=>(g[r[key]||'-']=g[r[key]||'-']||[]).push(r));
    h+=`<h3>${k}</h3><table>`+Object.entries(g).map(([n,l])=>{const t=totals(l);return `<tr><td>${esc(n)}</td><td>${fmt(t.q)}</td><td>${fmt(t.c)}</td><td>${fmt(t.p)}</td></tr>`}).join('')+'</table>';}
  const UG={};rows.forEach(r=>{if(r.un&&SALE(r))UG[r.un]=(UG[r.un]||0)+r.qty;});if(Object.keys(UG).length)h+='<h3>حسب طريقة العرض</h3><table>'+Object.entries(UG).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${fmt(v)}</td></tr>`).join('')+'</table>';
  const NSL=rows.filter(r=>!SALE(r));if(NSL.length){const g={};NSL.forEach(r=>g[r.st]=(g[r.st]||0)+r.qty);h+='<h3>مش للبيع (مش داخل في القيمة)</h3><table>'+Object.entries(g).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${fmt(v)} قطعة</td></tr>`).join('')+'</table>';}
  h+='<h3>كل مكان: نباتات / ورد</h3><table><tr><th></th><th>قطع</th><th>تكلفة</th><th>بيع</th></tr>';
  areas.forEach(a=>{const L=rows.filter(r=>r.area===a);if(!L.length)return;const pl=L.filter(r=>r.type!=='ورد طبيعي'&&r.type!=='ورد صناعي'),fl=L.filter(r=>r.type==='ورد طبيعي');
    const row=(n,l)=>{const t=totals(l);return `<tr><td>${esc(n)}</td><td>${fmt(t.q)}</td><td>${fmt(t.c)}</td><td>${fmt(t.p)}</td></tr>`};
    h+=row(a+' (كله)',L)+row('— نباتات وغيرها',pl)+row('— ورد طبيعي (بيدبل)',fl);});h+='</table>';
  const miss=rows.filter(r=>!r.cost||!r.price).length;if(miss)h+=`<p class="warn">${miss} سطر ناقصهم سعر شراء أو بيع. الرقم فوق أقل من الحقيقي لحد ما تكملهم من «القايمة».</p>`;
  $('sum').innerHTML=h;}finally{rows=_all;}paintF();}
function guide(){const g=$('guide');let m,ok=false;const nm=$('name').value.trim(),q=num($('qty').value);
  if(!area)m='اختار المكان اللي هتجرده دلوقتي 👆 (المحل والمشتل اللي قدام، أو المشتل اللي ورا)';
  else if(!nm&&!photo)m='صوّر الصنف، أو اكتب اسمه 👇';
  else if(!nm)m='اكتب اسم الصنف';
  else if(!q)m='اكتب العدد اللي عندك';
  else if(!num($('cost').value))m='اكتب سعر الشراء (التكلفة)';
  else if(!num($('price').value))m='اكتب سعر البيع';
  else{m='تمام. اضغط «حفظ» ✔';ok=true;}
  g.textContent=editing?'بتعدّل سطر: '+m:m;g.className=ok?'ok':'';$('save').disabled=!(nm&&q&&area);
  const c=num($('cost').value),p=num($('price').value);$('line').textContent=q&&(c||p)?`السطر ده: تكلفة ${fmt(q*c)} ← بيع ${fmt(q*p)} ج`:'';}
function setSt(v){st=v;document.querySelectorAll('#sts button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));}
function setUn(v){un=v;document.querySelectorAll('#uns button').forEach(b=>b.classList.toggle('on',b.dataset.v===v&&v));}
$('uns').onclick=e=>{if(e.target.dataset.v)setUn(un===e.target.dataset.v?'':e.target.dataset.v);};
function setSz(v){sz=v;document.querySelectorAll('#szs button').forEach(b=>b.classList.toggle('on',b.dataset.v===v&&v));}
$('sts').onclick=e=>{if(e.target.dataset.v){setSt(e.target.dataset.v);render();}};
$('szs').onclick=e=>{if(e.target.dataset.v){setSz(sz===e.target.dataset.v?'':e.target.dataset.v);}};
function setType(t){type=t;document.querySelectorAll('#types button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));}
function setDr(v){dr=v;document.querySelectorAll('#drs button').forEach(b=>b.classList.toggle('on',b.dataset.d===v&&v));}
function setImp(v){imp=v;document.querySelectorAll('#imps button').forEach(b=>b.classList.toggle('on',b.dataset.i===v&&v));}
$('drs').onclick=e=>{const d=e.target.dataset.d;if(d){setDr(dr===d?'':d);guide();}};
$('imps').onclick=e=>{const i=e.target.dataset.i;if(i){setImp(imp===i?'':i);guide();}};
$('types').onclick=e=>{if(e.target.dataset.t){setType(e.target.dataset.t);guide();}};
$('areaChg').onclick=()=>{window.__chg=true;render();};
$('areas').onclick=e=>{if(e.target.closest('[data-a]')){window.__chg=false;area=e.target.closest('[data-a]').dataset.a;e.target.dataset.a;localStorage.setItem('area',area);render();}};
function lastOf(n){for(let i=rows.length-1;i>=0;i--)if(rows[i].name===n)return rows[i];}
$('name').oninput=()=>{const n=$('name').value.trim(),l=lastOf(n),c=cat.find(x=>x.n===n);
  if(l){if(!$('cost').value)$('cost').value=l.cost||'';if(!$('price').value)$('price').value=l.price||'';setType(l.type);
    $('hint').textContent='اتجرد قبل كده: '+rows.filter(r=>r.name===n).reduce((a,r)=>a+r.qty,0)+' قطعة. السعر اتملى من آخر مرة.';}
  else if(c){if(!$('price').value)$('price').value=c.p||'';const ty=/طبيعي/.test(c.n)?'ورد طبيعي':/صناعي|satin|lace/i.test(c.n)?'ورد صناعي':c.t==='نبات'?'نبات':null;if(ty)setType(ty);
    $('hint').textContent='موجود في المتجر بسعر '+c.p+' ج. سعر البيع اتملى.'+(ty?'':' اختار نوع الورد: طبيعي ولا صناعي.');}
  else $('hint').textContent='';guide();};
['qty','cost','price'].forEach(i=>{$(i).addEventListener('input',guide);$(i).addEventListener('focus',e=>setTimeout(()=>e.target.select(),0));});
$('name').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('qty').focus();}});
$('qty').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('cost').focus();}});
$('cost').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('price').focus();}});
$('price').addEventListener('keydown',e=>{if(e.key==='Enter'&&!$('save').disabled)$('save').click();});
document.querySelector('.q').onclick=e=>{const k=e.target.dataset.q;if(k){$('qty').value=num($('qty').value)+Number(k);guide();}};
let photoRaw=null,cleaned=false,cleaning=false;
$('pg').onchange=$('ph').onchange=async e=>{const f=e.target.files[0];if(!f)return;const i=new Image();i.src=URL.createObjectURL(f);await i.decode();
  const k=document.createElement('canvas'),s=Math.min(1,1000/Math.max(i.width,i.height));k.width=Math.round(i.width*s);k.height=Math.round(i.height*s);k.getContext('2d').drawImage(i,0,0,k.width,k.height);
  photoRaw=k.toDataURL('image/jpeg',.8);photo=photoRaw;cleaned=false;$('rawb').style.display='none';
  $('thumb').style.backgroundImage=`url(${photo})`;$('thumb').textContent='';e.target.value='';guide();
  if($('clean')&&$('clean').checked){cleanNow();}else{$('name').focus();}};
async function cleanNow(){
  if(!photoRaw)return;cleaning=true;const t=$('thumb');
  t.style.backgroundImage='';t.textContent='⏳ بنظّف الخلفية…';
  try{
    const r=await cleanPhoto(photoRaw);
    if(r.cov<.05||r.cov>.9){photo=photoRaw;cleaned=false;t.textContent='';t.style.backgroundImage=`url(${photo})`;syncMsg='القص مش واضح، فاتحفظت الصورة الأصلية';}
    else{photo=r.data;cleaned=true;t.style.backgroundImage=`url(${photo})`;t.textContent='';$('rawb').style.display='inline-block';syncMsg='';}
  }catch(err){photo=photoRaw;cleaned=false;t.textContent='';t.style.backgroundImage=`url(${photo})`;syncMsg='تنظيف الخلفية مش شغال هنا — اتحفظت الصورة الأصلية';}
  cleaning=false;$('name').focus();
}
$('rawb').onclick=()=>{if(photoRaw){photo=photoRaw;cleaned=false;$('thumb').style.backgroundImage=`url(${photo})`;$('rawb').style.display='none';}};
let _ort=null,_sess=null;
function loadOrt(){if(_ort)return _ort;_ort=new Promise((res,rej)=>{if(window.ort){try{ort.env.wasm.wasmPaths=new URL('photo/lib/',location.href).href;ort.env.wasm.numThreads=1;}catch(e){}return res(ort);}const sc=document.createElement('script');sc.src='photo/lib/ort.wasm.min.js';sc.onload=()=>{try{ort.env.wasm.wasmPaths=new URL('photo/lib/',location.href).href;ort.env.wasm.numThreads=1;}catch(e){}res(ort);};sc.onerror=()=>rej(new Error('ort'));document.head.appendChild(sc);});return _ort;}
async function cutMask(srcCanvas){const o=await loadOrt();if(!_sess)_sess=o.InferenceSession.create('photo/lib/u2netp.onnx',{executionProviders:['wasm']});const m=await _sess;
  const N=320,k=document.createElement('canvas');k.width=k.height=N;const kg=k.getContext('2d');kg.drawImage(srcCanvas,0,0,N,N);
  const d=kg.getImageData(0,0,N,N).data,t=new Float32Array(3*N*N);let mx=1;for(let i=0;i<d.length;i+=4)mx=Math.max(mx,d[i],d[i+1],d[i+2]);
  const mean=[.485,.456,.406],sd=[.229,.224,.225];for(let i=0;i<N*N;i++)for(let ch=0;ch<3;ch++)t[ch*N*N+i]=(d[i*4+ch]/mx-mean[ch])/sd[ch];
  const out=await m.run({[m.inputNames[0]]:new o.Tensor('float32',t,[1,3,N,N])});const od=out[m.outputNames[0]].data;let lo=1e9,hi=-1e9;for(const v of od){if(v<lo)lo=v;if(v>hi)hi=v;}
  const mk=document.createElement('canvas');mk.width=mk.height=N;const mg=mk.getContext('2d'),mi=mg.createImageData(N,N);
  for(let i=0;i<N*N;i++){let a=(od[i]-lo)/(hi-lo);a=Math.min(1,Math.max(0,(a-.15)/.7));mi.data[i*4+3]=a*255;}
  const lab=new Int32Array(N*N),areas=[0];let nl=0;
  for(let i=0;i<N*N;i++){if(lab[i]||mi.data[i*4+3]<128)continue;nl++;let a=0;const q=[i];lab[i]=nl;
    while(q.length){const j=q.pop();a++;const x=j%N,y=(j/N)|0;for(const dd of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dd[0],Y=y+dd[1];if(X<0||Y<0||X>=N||Y>=N)continue;const kk=Y*N+X;if(!lab[kk]&&mi.data[kk*4+3]>=128){lab[kk]=nl;q.push(kk);}}}areas.push(a);}
  const big=Math.max.apply(null,areas);for(let i=0;i<N*N;i++){const L=lab[i];if(!L||areas[L]<big*.12)mi.data[i*4+3]=0;}
  mg.putImageData(mi,0,0);return mk;}
async function cleanPhoto(dataUrl){
  const img=await new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=rej;im.src=dataUrl;});
  const sc=Math.min(1,1000/Math.max(img.naturalWidth,img.naturalHeight));
  const W=Math.max(2,Math.round(img.naturalWidth*sc)),H=Math.max(2,Math.round(img.naturalHeight*sc));
  const src=document.createElement('canvas');src.width=W;src.height=H;src.getContext('2d').drawImage(img,0,0,W,H);
  const mk=await cutMask(src);
  const m0=document.createElement('canvas');m0.width=W;m0.height=H;const mg0=m0.getContext('2d');mg0.imageSmoothingQuality='high';mg0.drawImage(mk,0,0,W,H);
  const id0=mg0.getImageData(0,0,W,H);for(let q=3;q<id0.data.length;q+=4){id0.data[q]=id0.data[q]>110?255:0;}mg0.putImageData(id0,0,0);
  const mask=document.createElement('canvas');mask.width=W;mask.height=H;const mg=mask.getContext('2d');mg.filter='blur(0.9px)';mg.drawImage(m0,0,0);mg.filter='none';
  const px=mg.getImageData(0,0,W,H).data;let n=0,x0=W,y0=H,x1=-1,y1=-1;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(px[(y*W+x)*4+3]>100){n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}
  const cov=n/(W*H);
  if(x1<=x0||y1<=y0)return {data:null,cov:0};
  const cut=document.createElement('canvas');cut.width=W;cut.height=H;const cg=cut.getContext('2d');cg.drawImage(src,0,0);cg.globalCompositeOperation='destination-in';cg.drawImage(mask,0,0);
  const S=1080,out=document.createElement('canvas');out.width=out.height=S;const g=out.getContext('2d');
  const grd=g.createRadialGradient(S*.5,S*.38,S*.06,S*.5,S*.5,S*.8);grd.addColorStop(0,'#f8ebd9');grd.addColorStop(1,'#e6cdb0');
  g.fillStyle=grd;g.fillRect(0,0,S,S);
  const bw=x1-x0+1,bh=y1-y0+1,f=.82,s=Math.min(S*f/bw,S*f/bh),w=bw*s,h=bh*s,x=(S-w)/2,y=(S-h)/2+S*.02;
  g.save();g.shadowColor='rgba(90,70,50,.20)';g.shadowBlur=26;g.shadowOffsetY=14;g.drawImage(cut,x0,y0,bw,bh,x,y,w,h);g.restore();
  return {data:out.toDataURL('image/jpeg',.82),cov};
}
function clearForm(){photoRaw=null;cleaned=false;$('rawb').style.display='none';['name','qty','cost','price'].forEach(i=>$(i).value='');setSt('للبيع');setSz('');setUn('');setDr('');setImp('');photo=null;editing=null;$('thumb').style.backgroundImage='';$('thumb').textContent='بدون صورة';$('hint').textContent='';}
$('save').onclick=async()=>{if(cleaning){alert('استنى لحظة، بنظّف الصورة');return;}const name=$('name').value.trim(),qty=num($('qty').value);if(!name||!qty||!area)return;
  const old=editing&&rows.find(r=>r.id===editing);
  const r={id:old?old.id:Date.now()+Math.random(),ts:old?old.ts:Date.now(),name,type,st,sz,un,qty,cost:num($('cost').value),price:num($('price').value),area,dr,imp,photo:photo||(old&&old.photo)||null};
  await tx('readwrite',s=>s.put(r));if(old)rows[rows.indexOf(old)]=r;else rows.push(r);
  clearForm();const sr=await saveSheet(r);if(sr&&sr.photo&&/^https?:/.test(sr.photo)){r.pd=String(r.pd||r.photo);r.photo=sr.photo;await tx('readwrite',x=>x.put(r));}syncMsg=sr?'':'⚠️ السطر اتحفظ على الموبايل ده بس، مش على الشيت';render();if($('auto').checked&&!old)$('ph').click();else $('name').focus();};
document.querySelector('#list').onclick=async e=>{const el=e.target.closest('[data-e]');if(!el)return;const r=rows.find(x=>String(x.id)===el.dataset.e);if(!r)return;
  if(e.target.closest('[data-pub]')){askPub=e.target.closest('[data-pub]').dataset.pub;render();return;}
  if(e.target.closest('[data-pubyes]')){askPub=null;await publish(r);return;}
  if(e.target.closest('[data-pubno]')){askPub=null;const sr=await saveSheet(r);syncMsg=sr?'اتحفظ في المخزون بس ✔':'مش قادر أوصل للشيت';render();return;}
  if(e.target.closest('.v')&&confirm('تمسح السطر ده؟')){tx('readwrite',s=>s.delete(r.id)).then(()=>{rows=rows.filter(x=>x!==r);render();});delSheet(r.id);return;}
  editing=r.id;area=r.area||area;$('name').value=r.name;$('qty').value=r.qty;$('cost').value=r.cost;$('price').value=r.price;setType(r.type);setSt(r.st||'للبيع');setSz(r.sz||'');setUn(r.un||'');setDr(r.dr||'');setImp(r.imp||'');photo=r.photo;
  $('thumb').style.backgroundImage=r.photo?`url(${r.photo})`:'';tab('count');render();window.scrollTo(0,0);};
$('q').oninput=render;
function tab(s){document.querySelectorAll('.sec').forEach(x=>x.classList.toggle('on',x.id==='s-'+s));document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.s===s));window.scrollTo(0,0);}
document.querySelector('nav').onclick=e=>{if(e.target.dataset.s)tab(e.target.dataset.s);};
function dl(n,t,m){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:m}));a.download=n;a.click();}
const day=()=>new Date().toISOString().slice(0,10);
$('csv').onclick=()=>dl('bonsai-stock-'+day()+'.csv','\ufeff'+'الصنف,النوع,المكان,العدد,التكلفة,سعر البيع,إجمالي التكلفة,إجمالي البيع\n'+rows.map(r=>[r.name,r.type,r.area,r.qty,r.cost,r.price,r.qty*r.cost,r.qty*r.price].map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n'),'text/csv');
$('bak').onclick=()=>dl('bonsai-backup-'+day()+'.json',JSON.stringify(rows),'application/json');
$('rest').onchange=async e=>{const a=JSON.parse(await e.target.files[0].text());for(const r of a)await tx('readwrite',s=>s.put(r));rows=await tx('readonly',s=>s.getAll());rows.sort((a,b)=>a.ts-b.ts);render();};
(async()=>{db=await open();rows=await tx('readonly',s=>s.getAll());rows.sort((a,b)=>a.ts-b.ts);
  try{cat=await (await fetch('catalog.json')).json();}catch(e){}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  setType('نبات');setSt('للبيع');render();window.__ready=true;
  await sync();render();})();

async function publish(r){
  if(!r.price){alert('محتاج سعر البيع الأول');return;}
  if(!r.photo){alert('محتاج صورة للصنف قبل النشر');return;}
  if(!r.dr){alert('اختار نبات داخلي ولا خارجي الأول');return;}
  const kind=(r.type==='ورد صناعي')?'artificial':((r.type==='ورد طبيعي'||r.type==='نبات')?'natural':'na');
  const cat=(r.type==='نبات')?(r.dr==='out'?'نباتات خارجية':'نباتات داخلية'):r.type;
  let pb=String(r.pd||'').indexOf('data:')===0?String(r.pd):(String(r.photo||'').indexOf('data:')===0?String(r.photo):'');
  const link=/^https?:/.test(String(r.photo||''))?String(r.photo):'';
  if(!pb&&!link){alert('محتاج صورة للصنف قبل النشر');return;}
  const it={name:r.name,price:r.price,qty:r.qty,cat,desc:r.desc||'',tags:[],kind,photo_base64:String(pb||'').replace(/^data:image\/[a-zA-Z+]+;base64,/,''),dir:r.dr||'',imp:r.imp||'',place:r.area||'',cost:r.cost||0,published:true};
  if(!pb&&link)it.photo=link;
  const body={items:[it]};
  const btn=document.querySelector('[data-pub="'+r.id+'"]');
  if(btn)btn.textContent='⏳';
  try{
    const res=await fetch(HOOK,{method:'POST',headers:{'content-type':'application/json',...H()},body:JSON.stringify(body)});
    const t=await res.text();
    if(res.status===403||res.status===401){if(btn)btn.textContent='⬆️';needCode('الكود مطلوب عشان تنشر');return;}
    if(!res.ok){if(btn)btn.textContent='⬆️';alert('الموقع رفض النشر ('+res.status+')\n'+t.slice(0,160));return;}
    let jr=null;try{jr=JSON.parse(t);}catch(e){}
    r.pub=1;
    if(jr&&jr.img){r.photo=encodeURI('https://bonsaiegy.vercel.app/'+jr.img);r.pd='';}
    else if(!jr){r.photo='https://bonsaiegy.vercel.app/img/'+slug(r.name)+'.jpg';r.pd='';}
    await tx('readwrite',x=>x.put(r));await saveSheet(r);render();
    alert((jr&&!jr.img?'اتنشر بس الصورة مش اترفعت — افتح الصنف واختار الصورة من المعرض.':'اتنشر على الموقع ✔')+'\n'+t.slice(0,120));
  }catch(err){if(btn)btn.textContent='⬆️';alert('مش عارف أوصل للسيرفر. اتأكد من النت وجرب تاني.');}
}
function needCode(msg){code='';localStorage.removeItem(CODEK);const g=$('gate');if(!g)return;g.style.display='flex';const e=$('gerr');if(e)e.textContent=msg||'';setTimeout(()=>{const i=$('gk');if(i)i.focus();},60);}
if($('gok'))$('gok').onclick=async()=>{const v=($('gk').value||'').trim();if(!v)return;code=v;localStorage.setItem(CODEK,v);$('gerr').textContent='...';badCode=false;await sync();if(!code){$('gerr').textContent='الكود غلط، جرب تاني';return;}$('gate').style.display='none';$('gk').value='';render();};
