const $=id=>document.getElementById(id), S=1080;
ort.env.wasm.wasmPaths=new URL('lib/',location.href).href; ort.env.wasm.numThreads=1;
const sessions={};let modelName='u2netp',img=null,box=null,src=null,mask=null,cut=null,bg=null,mode='E',undo=[];
const show=n=>document.querySelectorAll('.step').forEach(s=>s.classList.toggle('on',s.id==='s'+n));
const loadImg=f=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(f);});
function setModel(m){modelName=m;$('m1').classList.toggle('on',m==='u2netp');$('m2').classList.toggle('on',m==='silueta');$('mnote').textContent=m==='silueta'?'القص الأدق بينزل ملف أكبر (٤٤ ميجا) أول مرة بس.':'';}
$('m1').onclick=()=>setModel('u2netp');$('m2').onclick=()=>setModel('silueta');setModel('u2netp');
// ---- step 1/2: pick and select box
$('f').onchange=async e=>{const f=e.target.files[0];if(!f)return;img=await loadImg(f);
  const c=$('c1'),s=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight));c.width=Math.round(img.naturalWidth*s);c.height=Math.round(img.naturalHeight*s);
  box={x:c.width*.1,y:c.height*.1,w:c.width*.8,h:c.height*.8};drawSel();show(2);e.target.value='';};
function drawSel(){const c=$('c1'),g=c.getContext('2d');g.drawImage(img,0,0,c.width,c.height);g.fillStyle='rgba(0,0,0,.5)';
  g.fillRect(0,0,c.width,box.y);g.fillRect(0,box.y+box.h,c.width,c.height);g.fillRect(0,box.y,box.x,box.h);g.fillRect(box.x+box.w,box.y,c.width-box.x-box.w,box.h);
  g.strokeStyle='#fff';g.lineWidth=Math.max(3,c.width/150);g.strokeRect(box.x,box.y,box.w,box.h);
  const r=Math.max(14,c.width/28);g.fillStyle='#8b89a8';for(const [x,y] of [[box.x,box.y],[box.x+box.w,box.y],[box.x,box.y+box.h],[box.x+box.w,box.y+box.h]]){g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();}}
let drag=null;const pos=(e,c)=>{const r=c.getBoundingClientRect();return{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};};
$('c1').addEventListener('pointerdown',e=>{const c=$('c1'),p=pos(e,c),T=c.width/9;
  const cs={tl:[box.x,box.y],tr:[box.x+box.w,box.y],bl:[box.x,box.y+box.h],br:[box.x+box.w,box.y+box.h]};
  for(const k in cs)if(Math.hypot(p.x-cs[k][0],p.y-cs[k][1])<T){drag={k};c.setPointerCapture(e.pointerId);return;}
  if(p.x>box.x&&p.x<box.x+box.w&&p.y>box.y&&p.y<box.y+box.h){drag={k:'mv',dx:p.x-box.x,dy:p.y-box.y};c.setPointerCapture(e.pointerId);}});
$('c1').addEventListener('pointermove',e=>{if(!drag)return;const c=$('c1'),p=pos(e,c),m=40;let {x,y,w,h}=box;
  const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
  if(drag.k==='mv'){x=cl(p.x-drag.dx,0,c.width-w);y=cl(p.y-drag.dy,0,c.height-h);}
  else{let x2=x+w,y2=y+h;if(drag.k[1]==='l')x=cl(p.x,0,x2-m);else x2=cl(p.x,x+m,c.width);if(drag.k[0]==='t')y=cl(p.y,0,y2-m);else y2=cl(p.y,y+m,c.height);w=x2-x;h=y2-y;}
  box={x,y,w,h};drawSel();});
$('c1').addEventListener('pointerup',()=>drag=null);
$('back1').onclick=()=>{show(1);$('f').click();};$('again').onclick=()=>{show(1);$('f').click();};
// ---- model
async function model(){if(!sessions[modelName])sessions[modelName]=await ort.InferenceSession.create('lib/'+modelName+'.onnx',{executionProviders:['wasm']});return sessions[modelName];}
async function run(sc){const m=await model(),N=320,k=document.createElement('canvas');k.width=k.height=N;k.getContext('2d').drawImage(sc,0,0,N,N);
  const d=k.getContext('2d').getImageData(0,0,N,N).data,t=new Float32Array(3*N*N);let mx=1;for(let i=0;i<d.length;i+=4)mx=Math.max(mx,d[i],d[i+1],d[i+2]);
  const mean=[.485,.456,.406],sd=[.229,.224,.225];for(let i=0;i<N*N;i++)for(let ch=0;ch<3;ch++)t[ch*N*N+i]=(d[i*4+ch]/mx-mean[ch])/sd[ch];
  const out=await m.run({[m.inputNames[0]]:new ort.Tensor('float32',t,[1,3,N,N])});const o=out[m.outputNames[0]].data;let lo=1e9,hi=-1e9;for(const v of o){if(v<lo)lo=v;if(v>hi)hi=v;}
  const mk=document.createElement('canvas');mk.width=mk.height=N;const mg=mk.getContext('2d'),mi=mg.createImageData(N,N);
  for(let i=0;i<N*N;i++){let a=(o[i]-lo)/(hi-lo);a=Math.min(1,Math.max(0,(a-.15)/.7));mi.data[i*4+3]=a*255;}
  const lab=new Int32Array(N*N),areas=[0];let nl=0;
  for(let i=0;i<N*N;i++){if(lab[i]||mi.data[i*4+3]<128)continue;nl++;let a=0;const q=[i];lab[i]=nl;
    while(q.length){const j=q.pop();a++;const x=j%N,y=(j/N)|0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=N||Y>=N)continue;const kk=Y*N+X;if(!lab[kk]&&mi.data[kk*4+3]>=128){lab[kk]=nl;q.push(kk);}}}areas.push(a);}
  const big=Math.max(0,...areas);for(let i=0;i<N*N;i++){const L=lab[i];if(!L||areas[L]<big*.12)mi.data[i*4+3]=0;}
  mg.putImageData(mi,0,0);return mk;}
$('cut').onclick=async()=>{try{$('st').textContent='⏳ بقص...';
  const s=Math.min(1,1000/Math.max(box.w,box.h)*(img.naturalWidth/$('c1').width)),ix=img.naturalWidth/$('c1').width;
  const sw=box.w*ix,sh=box.h*ix,sc=Math.min(1,1000/Math.max(sw,sh));
  src=document.createElement('canvas');src.width=Math.round(sw*sc);src.height=Math.round(sh*sc);src.getContext('2d').drawImage(img,box.x*ix,box.y*ix,sw,sh,0,0,src.width,src.height);
  const mk=await run(src);mask=document.createElement('canvas');mask.width=src.width;mask.height=src.height;const g=mask.getContext('2d');g.imageSmoothingQuality='high';g.filter='blur(0.8px)';g.drawImage(mk,0,0,mask.width,mask.height);g.filter='none';
  undo=[];preview();show(3);$('st').textContent='';
  const px=g.getImageData(0,0,mask.width,mask.height).data;let n=0;for(let i=3;i<px.length;i+=4)if(px[i]>128)n++;const cov=n/(mask.width*mask.height);
  const w=$('warn');if(cov<.04){w.style.display='block';w.textContent='⚠️ القص مسك حاجة صغيرة جداً، غالباً مش النبات. حدد النبات بالمربع أوضح أو جرّب «قص أدق».';}
  else if(cov>.9){w.style.display='block';w.textContent='⚠️ القص ما شالش الخلفية تقريباً. قرّب المربع على النبات، أو جرّب «قص أدق»، أو امسح الزيادة بالفرشة.';}
  else w.style.display='none';
 }catch(err){$('st').textContent='❌ مشكلة: '+err.message;}};
function composite(){const k=document.createElement('canvas');k.width=src.width;k.height=src.height;const g=k.getContext('2d');g.drawImage(src,0,0);g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);return k;}
function preview(){const c=$('c2');c.width=src.width;c.height=src.height;const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.drawImage(composite(),0,0);}
$('bE').onclick=()=>{mode='E';$('bE').className='sm on';$('bR').className='sm alt';};$('bR').onclick=()=>{mode='R';$('bR').className='sm on';$('bE').className='sm alt';};
let paint=false;const brush=(e)=>{const c=$('c2'),p=pos(e,c),g=mask.getContext('2d'),r=$('bs').value*c.width/600;
  g.save();g.beginPath();g.arc(p.x,p.y,r,0,7);if(mode==='E'){g.globalCompositeOperation='destination-out';g.fill();}
  else{g.clip();const t=document.createElement('canvas');t.width=src.width;t.height=src.height;t.getContext('2d').fillStyle='#000';t.getContext('2d').fillRect(0,0,t.width,t.height);g.drawImage(t,0,0);}g.restore();preview();};
$('c2').addEventListener('pointerdown',e=>{paint=true;$('c2').setPointerCapture(e.pointerId);undo.push(mask.getContext('2d').getImageData(0,0,mask.width,mask.height));brush(e);});
$('c2').addEventListener('pointermove',e=>{if(paint)brush(e);});$('c2').addEventListener('pointerup',()=>paint=false);
$('bU').onclick=()=>{const u=undo.pop();if(u){mask.getContext('2d').putImageData(u,0,0);preview();}};
$('retry').onclick=()=>{show(2);drawSel();};$('back3').onclick=()=>show(3);
$('ok').onclick=()=>{const k=composite(),g=k.getContext('2d'),px=g.getImageData(0,0,k.width,k.height).data;let x0=k.width,y0=k.height,x1=0,y1=0;
  for(let y=0;y<k.height;y++)for(let x=0;x<k.width;x++)if(px[(y*k.width+x)*4+3]>100){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  if(x1<=x0){$('warn').style.display='block';$('warn').textContent='مفيش حاجة اتبقت من القص. اضغط تراجع أو جرّب تاني.';return;}
  cut=document.createElement('canvas');cut.width=x1-x0+1;cut.height=y1-y0+1;cut.getContext('2d').drawImage(k,x0,y0,cut.width,cut.height,0,0,cut.width,cut.height);draw();show(4);};
// ---- composite
const c=$('c'),ctx=c.getContext('2d');
function defaultBg(){const k=document.createElement('canvas');k.width=k.height=S;const g=k.getContext('2d');const gr=g.createLinearGradient(0,0,0,S);gr.addColorStop(0,'#f1eef5');gr.addColorStop(1,'#e8e3ee');g.fillStyle=gr;g.fillRect(0,0,S,S);return k;}
bg=defaultBg();
function draw(){ctx.clearRect(0,0,S,S);ctx.drawImage(bg,0,0,S,S);if(!cut)return;const f=$('sz').value/100,s=Math.min(S*f/cut.width,S*f/cut.height),w=cut.width*s,h=cut.height*s,x=(S-w)/2,y=(S-h)/2+S*.02,str=$('sh').value/100;
  ctx.save();if(str>0){ctx.shadowColor=`rgba(0,0,0,${.22*str})`;ctx.shadowBlur=30;ctx.shadowOffsetY=14;}ctx.drawImage(cut,x,y,w,h);ctx.restore();}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
function exportCanvas(){const nm=$('nm').value.trim(),pr=$('pr').value.trim();if(!$('cardmode').checked||!(nm||pr))return c;
  const W=1080,M=60,T=W-2*M,H=M+T+40+260+M,k=document.createElement('canvas');k.width=W;k.height=H;const g=k.getContext('2d');
  g.fillStyle='#e4dfea';g.fillRect(0,0,W,H);
  g.save();g.shadowColor='rgba(55,54,68,.22)';g.shadowBlur=40;g.shadowOffsetY=16;g.fillStyle='#f1eef5';rr(g,M,M,T,T,64);g.fill();g.restore();
  g.save();rr(g,M,M,T,T,64);g.clip();g.drawImage(c,M,M,T,T);g.restore();
  g.save();g.shadowColor='rgba(55,54,68,.15)';g.shadowBlur=30;g.shadowOffsetY=10;g.fillStyle='#faf8fc';rr(g,M,M+T+40,T,260,56);g.fill();g.restore();
  g.fillStyle='#373644';g.textAlign='center';g.direction='rtl';let fs=58;g.font=`700 ${fs}px system-ui,sans-serif`;while(g.measureText(nm).width>T-80&&fs>28){fs-=2;g.font=`700 ${fs}px system-ui,sans-serif`;}
  g.fillText(nm,W/2,M+T+40+110);g.font='700 52px system-ui,sans-serif';g.fillStyle='#6b6990';g.fillText(pr?pr+' ج.م':'',W/2,M+T+40+200);return k;}
$('bgf').onchange=async e=>{const f=e.target.files[0];if(!f)return;const i=await loadImg(f);const k=document.createElement('canvas');k.width=k.height=S;const s=Math.max(S/i.width,S/i.height);k.getContext('2d').drawImage(i,(S-i.width*s)/2,(S-i.height*s)/2,i.width*s,i.height*s);bg=k;draw();};
$('sz').oninput=$('sh').oninput=draw;
$('save').onclick=()=>exportCanvas().toBlob(async b=>{const file=new File([b],'bonsai-'+Date.now()+'.jpg',{type:'image/jpeg'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file]});return;}catch(e){}}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=file.name;a.click();},'image/jpeg',.92);
draw();window.__ready=true;
