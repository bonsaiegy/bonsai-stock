const S=1080, c=document.getElementById('c'), ctx=c.getContext('2d'), st=document.getElementById('st');
const $=id=>document.getElementById(id);
let bg=null, cut=null, sess=null;
ort.env.wasm.wasmPaths=new URL('lib/',location.href).href; ort.env.wasm.numThreads=1;
function defaultBg(){const k=document.createElement('canvas');k.width=k.height=S;const g=k.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,S);gr.addColorStop(0,'#f8f4eb');gr.addColorStop(1,'#f3ede2');g.fillStyle=gr;g.fillRect(0,0,S,S);return k;}
bg=defaultBg();
async function model(){ if(!sess) sess=await ort.InferenceSession.create('lib/u2netp.onnx',{executionProviders:['wasm']}); return sess;}
function loadImg(file){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(file);});}
async function removeBg(img){
  const m=await model(), N=320, k=document.createElement('canvas');k.width=k.height=N;
  k.getContext('2d').drawImage(img,0,0,N,N);
  const d=k.getContext('2d').getImageData(0,0,N,N).data, t=new Float32Array(3*N*N);
  let mx=0;for(let i=0;i<d.length;i+=4)mx=Math.max(mx,d[i],d[i+1],d[i+2]);
  const mean=[.485,.456,.406],sd=[.229,.224,.225];
  for(let i=0;i<N*N;i++)for(let ch=0;ch<3;ch++)t[ch*N*N+i]=(d[i*4+ch]/mx-mean[ch])/sd[ch];
  const out=await m.run({[m.inputNames[0]]:new ort.Tensor('float32',t,[1,3,N,N])});
  const o=out[m.outputNames[0]].data;let lo=1e9,hi=-1e9;for(const v of o){if(v<lo)lo=v;if(v>hi)hi=v;}
  const mk=document.createElement('canvas');mk.width=mk.height=N;const mg=mk.getContext('2d'),mi=mg.createImageData(N,N);
  for(let i=0;i<N*N;i++){let a=(o[i]-lo)/(hi-lo);a=Math.min(1,Math.max(0,(a-.15)/.7));mi.data[i*4+3]=a*255;}
  // keep only the main object(s): drop stray fragments (railings, specks)
  const lab=new Int32Array(N*N),areas=[0];let nl=0;
  for(let i=0;i<N*N;i++){if(lab[i]||mi.data[i*4+3]<128)continue;nl++;let a=0;const q=[i];lab[i]=nl;
    while(q.length){const j=q.pop();a++;const x=j%N,y=(j/N)|0;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=N||Y>=N)continue;const k=Y*N+X;if(!lab[k]&&mi.data[k*4+3]>=128){lab[k]=nl;q.push(k);}}}
    areas.push(a);}
  const big=Math.max(...areas);
  for(let i=0;i<N*N;i++){const L=lab[i];if(!L||areas[L]<big*.12)mi.data[i*4+3]=0;}
  mg.putImageData(mi,0,0);
  const W=img.naturalWidth,H=img.naturalHeight,sc=Math.min(1,1600/Math.max(W,H)),w=Math.round(W*sc),h=Math.round(H*sc);
  const r=document.createElement('canvas');r.width=w;r.height=h;const rg=r.getContext('2d');
  rg.drawImage(img,0,0,w,h);rg.globalCompositeOperation='destination-in';rg.imageSmoothingQuality='high';
  rg.filter='blur(0.8px)';rg.drawImage(mk,0,0,w,h);rg.filter='none';
  // crop to bbox of opaque pixels
  const px=rg.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=0,y1=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(px[(y*w+x)*4+3]>100){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  if(x1<=x0)throw new Error('no object');
  const cw=x1-x0+1,ch=y1-y0+1,cc=document.createElement('canvas');cc.width=cw;cc.height=ch;
  cc.getContext('2d').drawImage(r,x0,y0,cw,ch,0,0,cw,ch);return cc;
}
function draw(){
  ctx.clearRect(0,0,S,S);ctx.drawImage(bg,0,0,S,S);if(!cut)return;
  const f=$('sz').value/100,s=Math.min(S*f/cut.width,S*f/cut.height),w=cut.width*s,h=cut.height*s,x=(S-w)/2,y=(S-h)/2+S*.02,str=$('sh').value/100;
  ctx.save();if(str>0){ctx.shadowColor=`rgba(0,0,0,${.22*str})`;ctx.shadowBlur=30;ctx.shadowOffsetY=14;}
  ctx.drawImage(cut,x,y,w,h);ctx.restore();}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
function exportCanvas(){
  const nm=$('nm').value.trim(),pr=$('pr').value.trim();
  if(!$('cardmode').checked||!(nm||pr))return c;
  const W=1080,M=60,T=W-2*M,H=M+T+40+260+M,k=document.createElement('canvas');k.width=W;k.height=H;const g=k.getContext('2d');
  g.fillStyle='#f4eee4';g.fillRect(0,0,W,H);
  g.save();g.shadowColor='rgba(60,40,20,.18)';g.shadowBlur=40;g.shadowOffsetY=16;g.fillStyle='#f6f1e8';rr(g,M,M,T,T,64);g.fill();g.restore();
  g.save();rr(g,M,M,T,T,64);g.clip();g.drawImage(c,M,M,T,T);g.restore();
  g.save();g.shadowColor='rgba(60,40,20,.12)';g.shadowBlur=30;g.shadowOffsetY=10;g.fillStyle='#fcf9f4';rr(g,M,M+T+40,T,260,56);g.fill();g.restore();
  g.fillStyle='#16301f';g.textAlign='center';g.direction='rtl';g.font='700 56px "IBM Plex Sans Arabic",system-ui,sans-serif';
  let fs=56;while(g.measureText(nm).width>T-80&&fs>28){fs-=2;g.font=`700 ${fs}px "IBM Plex Sans Arabic",system-ui,sans-serif`;}
  g.fillText(nm,W/2,M+T+40+110);g.font='700 52px "IBM Plex Sans Arabic",system-ui,sans-serif';g.fillText(pr?pr+' ج.م':'',W/2,M+T+40+200);return k;}
$('f').onchange=async e=>{const f=e.target.files[0];if(!f)return;
  try{st.textContent='⏳ بشيل الخلفية...';const t=performance.now();
    cut=await removeBg(await loadImg(f));draw();$('ctl').hidden=false;
    st.textContent='✅ تمام ('+((performance.now()-t)/1000).toFixed(1)+' ثانية)';window.__done=true;
  }catch(err){st.textContent='❌ مشكلة: '+err.message;window.__err=err.message;}};
$('bgf').onchange=async e=>{const f=e.target.files[0];if(!f)return;const i=await loadImg(f);
  const k=document.createElement('canvas');k.width=k.height=S;const s=Math.max(S/i.width,S/i.height);
  k.getContext('2d').drawImage(i,(S-i.width*s)/2,(S-i.height*s)/2,i.width*s,i.height*s);bg=k;draw();};
$('sz').oninput=$('sh').oninput=draw;
$('nextb').onclick=()=>{cut=null;$('ctl').hidden=true;draw();$('f').value='';$('f').click();};
$('save').onclick=()=>exportCanvas().toBlob(async b=>{const file=new File([b],'bonsai-'+Date.now()+'.jpg',{type:'image/jpeg'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file]});return;}catch(e){}}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=file.name;a.click();},'image/jpeg',.92);
draw();
