'use strict';
/* ---------- texturas ----------
   Cada textura de bloco ocupa um quadro do atlas (8 colunas x 64 linhas = 512 quadros, 0.34).
   Quadros 0-55 são do motor/slots (fornalha, baú, porta, nuvem, rachaduras...), 56-511 são alocados dos JSON. */
const TILE={},REG_B={},REG_I={},ENT={},TINT={},CHECK=mkChecker(16,16),texKeys=new Map(),imgReq=new Set();
/* 0.41: cache de imagens decodificadas entre reloads de dados/pack. Antes,
   importar pack com mundo aberto (0.38) apagava TILE/REG e dependia de
   centenas de Image assincronas (base 404 + IndexedDB + blob do pack);
   enquanto nao chegavam, tudo vestia o quadriculado rosa/preto do print.
   prio: 1=arquivo do jogo, 2=textura enviada pelo usuario (IndexedDB),
   3=pack (vence o base). Nao limpa no resetData. */
const imgCache=new Map();
function imgCachePut(k,img,prio,srcKey){const old=imgCache.get(k);
 if(old&&old.prio>prio&&old.srcKey!==srcKey)return old;
 imgCache.set(k,{img,prio,srcKey});
 if(imgCache.size>900){for(const kk of imgCache.keys()){if(kk!==k)imgCache.delete(kk);if(imgCache.size<=850)break}}
 return imgCache.get(k)}
let nextTile=56,texDirty=0,texPendAt=0;
const isEnv=n=>/^destroy_stage_[0-9]$/.test(n);
const texSrc=p=>{p=String(p);p=/\.png$/i.test(p)?p:p+'.png';return FILEMAP.get(fkey(p))||p}, baseName=p=>String(p).split('/').pop().replace(/\.png$/i,'').toLowerCase();
/* 0.41: throttle com teto, nao debounce puro: com centenas de imagens
   chegando a cada <150ms o texFinish era adiado sem fim e o atlas na GPU
   ficava no quadriculado mesmo com o canvas ja pintado. */
const texDone=()=>{const now=performance.now();if(!texPendAt)texPendAt=now;clearTimeout(texDirty);
 texDirty=setTimeout(()=>{texPendAt=0;texFinish()},Math.max(0,Math.min(150,450-(now-texPendAt))))};
function maybeTint(img,col){const sh=Math.min(img.height,img.width),c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(img,0,0,img.width,sh,0,0,16,16);const d=g.getImageData(0,0,16,16).data;let sat=0,n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>40){sat+=Math.abs(d[i]-d[i+1])+Math.abs(d[i+1]-d[i+2]);n++}
 if(n&&sat/n<18){g.globalCompositeOperation='multiply';g.fillStyle=col;g.fillRect(0,0,16,16);g.globalCompositeOperation='destination-in';g.drawImage(img,0,0,img.width,sh,0,0,16,16)}return c}
function paintTile(t){const T=TILE[t];if(!T)return;const g=atlas.getContext('2d'),x=(t%8)*16,y=(t/8|0)*16;g.imageSmoothingEnabled=false;g.clearRect(x,y,16,16);
 if(!T.base){g.drawImage(CHECK,x,y);return}
 const c=document.createElement('canvas');c.width=c.height=16;const cg=c.getContext('2d');cg.imageSmoothingEnabled=false;
 const b=T.tint?maybeTint(T.base,T.tint):T.base;cg.drawImage(b,0,0,b.width,Math.min(b.width,b.height),0,0,16,16);
 if(T.ov){const o=maybeTint(T.ov,T.ovTint||'#79c05a');cg.drawImage(o,0,0)}
 g.globalAlpha=T.alpha||1;
 if(T.rot){g.save();g.translate(x+8,y+8);g.rotate(Math.PI/2);g.drawImage(c,-8,-8);g.restore()}else g.drawImage(c,x,y);
 g.globalAlpha=1}
function applyTile(t,role,img){const T=TILE[t]||(TILE[t]={});if(role==='ov')T.ov=img;else T.base=img;if(t===11&&!T.alpha)T.alpha=.72;paintTile(t)}
/* quadro novo (ou reaproveitado) para uma textura de bloco. o: {tint, rot, ov, ovTint} */
function makeTile(path,o={}){const k=[path,o.tint||'',o.rot?1:0,o.ov||'',o.ovTint||''].join('|');if(texKeys.has(k))return texKeys.get(k);
 while(nextTile<512&&RESERVED_TILES.has(nextTile))nextTile++;if(nextTile>511)return 3;const t=nextTile++;
 TILE[t]={tint:o.tint||null,rot:!!o.rot,ovTint:o.ovTint||null};texKeys.set(k,t);regB(baseName(path),t,'base');loadTex('b',path);
 if(o.ov){regB(baseName(o.ov),t,'ov');loadTex('b',o.ov)}paintTile(t);return t}
/* quadro fixo do motor (fornalha, baú, água...) recebendo uma textura */
function slotTile(t,path,o={}){const T=TILE[t]||(TILE[t]={});T.tint=o.tint||T.tint||null;regB(baseName(path),t,'base');loadTex('b',path);paintTile(t)}
const regB=(name,t,role)=>{(REG_B[name]||(REG_B[name]=[])).push([t,role])};
const regI=(name,id)=>{const a=REG_I[name]||(REG_I[name]=[]);if(!a.includes(id))a.push(id)};
/* carrega um arquivo (uma vez) e aplica no que estiver registrado com esse nome */
function loadTex(kind,path){const name=baseName(path),src=texSrc(path),prio=String(src).startsWith('blob:')?3:1; /* blob = arquivo de pack (FILEMAP) */
 const hit=imgCache.get(kind+'|'+name);
 if(hit&&(hit.srcKey===src||hit.prio>prio)){texApply(kind,name,hit.img);texDone();return}
 const k=kind+'|'+path;if(imgReq.has(k))return;imgReq.add(k);
 texLoadSrc(kind,name,src,texDone,{prio,srcKey:src,reqKey:k,retryPath:path})}
function texApplyItem(id,img){const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(img,0,0,img.width,Math.min(img.height,img.width),0,0,16,16);extItem[id]=c;delete itemMeshes[id]}
function texApplyEntity(name,img){const k=Object.hasOwn(ENT,name)?ENT[name]:name;if(Object.hasOwn(MOBS,k))applyMobTex(MOBS[k],img)}
function texFinish(){for(const k in iconCache)delete iconCache[k];
 try{if(typeof refreshDynAtlasTex==='function')refreshDynAtlasTex()}catch(e){console.warn('refreshDynAtlasTex',e)} /* 0.35; 0.41: erro aqui nao pode impedir o upload do atlas */
 for(const k in gmaskCache)delete gmaskCache[k];texture(atlas,atlasTex);
 for(const k in itemMeshes)if(!isItem(+k))delete itemMeshes[k];
 try{renderHotbar();if(screen==='inv')renderInv()}catch{}}
function texApply(kind,name,im){
  if(kind==='b')for(const [t,role] of REG_B[name]||[])applyTile(t,role,im);
  else if(kind==='i')for(const id of REG_I[name]||[])texApplyItem(id,im);
  else if(kind==='v'&&isEnv(name)){const g=atlas.getContext('2d'),t=40+ +name.slice(-1);g.imageSmoothingEnabled=false;g.clearRect((t%8)*16,(t/8|0)*16,16,16);g.drawImage(im,0,0,im.width,Math.min(im.width,im.height),(t%8)*16,(t/8|0)*16,16,16);{const X=(t%8)*16,Y=(t/8|0)*16,id=g.getImageData(X,Y,16,16),dd=id.data;for(let i=0;i<dd.length;i+=4){dd[i]>>=1;dd[i+1]>>=1;dd[i+2]>>=1}g.putImageData(id,X,Y)}}
  else if(kind==='e')texApplyEntity(name,im)}
function texLoadSrc(kind,name,src,done,opts={}){
 const prio=opts.prio||1,srcKey=opts.srcKey||src,ck=kind+'|'+name;
 if(!opts.force){const hit=imgCache.get(ck);
  if(hit&&(hit.srcKey===srcKey||hit.prio>prio)){texApply(kind,name,hit.img);done&&done();return Promise.resolve(true)}}
 return new Promise(res=>{const im=new Image();
  im.onload=()=>{try{const ent=imgCachePut(ck,im,prio,srcKey);texApply(kind,name,ent.img)}catch(e){console.warn('texApply',kind,name,e)}
   done&&done();res(true)};
  im.onerror=()=>{if(opts.reqKey)imgReq.delete(opts.reqKey); /* 0.41: erro nao trava pra sempre, proximo reload tenta de novo */
   if(opts.retryPath&&!opts.retried){setTimeout(()=>loadTex(kind,opts.retryPath),900)}
   res(false)};
  im.src=src})}
const idbP=new Promise(r=>{try{const q=indexedDB.open('cubo-tex',1);q.onupgradeneeded=()=>q.result.createObjectStore('f');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch{r(null)}});
async function idbPut(k,b){try{const d=await idbP;if(d)d.transaction('f','readwrite').objectStore('f').put(b,k)}catch{}}
let idbTexP=null;
function loadIdbTex(){if(idbTexP)return idbTexP;
 idbTexP=(async()=>{const d=await idbP;if(!d)return;
  try{const o=d.transaction('f').objectStore('f');
   const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
   const [ks,vs]=await Promise.all([req(o.getAllKeys()),req(o.getAll())]); /* 0.41: espera os dois (antes lia ks.result sem garantia) */
   const jobs=[];
   ks.forEach((k,i)=>{const [kind,nm]=String(k).split('/');if(!kind||!nm||!vs[i])return;
    const hit=imgCache.get(kind+'|'+nm);
    if(hit&&hit.prio>=2&&hit.srcKey==='idb|'+k){texApply(kind,nm,hit.img);return}
    jobs.push(texLoadSrc(kind,nm,URL.createObjectURL(vs[i]),texDone,{prio:2,srcKey:'idb|'+k}))});
   await Promise.all(jobs);texDone();
  }catch(e){console.warn('loadIdbTex',e)}})().finally(()=>{idbTexP=null});
 return idbTexP}
function loadEnvTex(){for(let k=0;k<10;k++)loadTex('v','textures/environment/destroy_stage_'+k)}
function texFiles(files){let n=0;for(const f of files){const nm=f.name.replace(/\.png$/i,'').toLowerCase(),p=(f.webkitRelativePath||'').toLowerCase();if(!/\.png$/i.test(f.name))continue;
  const kind=isEnv(nm)?'v':p.includes('/entity/')||p.includes('/entities/')||Object.hasOwn(ENT,nm)?'e':p.includes('/items/')?'i':p.includes('/blocks/')?'b':(Object.hasOwn(REG_B,nm)?'b':Object.hasOwn(REG_I,nm)?'i':'x');if(kind==='x')continue;
  idbPut(kind+'/'+nm,f);const url=URL.createObjectURL(f);n++;texLoadSrc(kind,nm,url,texDone,{prio:2,srcKey:'idb|'+kind+'/'+nm,force:true})}
 toast(n?'Texturas carregadas: '+n+' arquivos':'Nenhuma textura reconhecida')}

/* limpa quadros dinâmicos e volta os quadros fixos ao quadriculado (antes de recarregar os dados) */
function resetTiles(){/* 0.41: nao apaga o atlas. Quadros realocados sao repintados
   na hora (cache sincrono ou quadriculado se a textura nao existe); apagar
   tudo era o que deixava o mundo rosa/preto durante o reload do pack. */}
