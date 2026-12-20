'use strict';
/* ---------- geração do mundo ----------
   Tudo vem dos JSON: biomes/*.json (biomas, rios, cavernas) e tree/*.json (árvores).
   Sem nenhum bioma carregado o mundo é uma planície infinita com colinas suaves. */
const STRUCTS={},CMDB={},STRB={},TINTB={};const DEF_GRASS=[.569,.741,.349],DEF_LEAVES=[.467,.671,.184];function hexRGB(s,def){s=String(s||'').replace('#','');if(!/^[0-9a-f]{6}$/i.test(s))return def;return [parseInt(s.slice(0,2),16)/255,parseInt(s.slice(2,4),16)/255,parseInt(s.slice(4,6),16)/255]}
const BIOMES=[],RIVERS=[],CAVES=[],TREEDEFS={},TREES_BY_BIOME={};let DEFBIOME=null;
const CELL=96;

function mkGen(seed){
 const list=BIOMES.length?BIOMES:[DEFBIOME],nh=noise(seed),hash=(x,z)=>hash2(seed,x,z);
 const tot=list.reduce((a,b)=>a+b.weight,0)||1,totR=list.reduce((a,b)=>a+b.weight*b.radius*b.radius,0)||1,maxR=Math.max(...list.map(b=>b.radius)),RG=maxR>1.4?2:1,pts=new Map(),rn=RIVERS.map((r,i)=>noise(seed^(0x7a11+i*977))),rw=RIVERS.map((r,i)=>noise(seed^(0x3b0d+i*613)));
 const cn=CAVES.map((c,i)=>[noise3(seed^(0xca7e+i*31)),noise3(seed^(0xca7f+i*57))]),oreN={};
 const oreNoise=id=>oreN[id]||(oreN[id]=noise(seed^(9999+id*7919)));
 const fn={},tn=noise(seed^0x7e3),hn=noise(seed^0x4ad),anyC=list.some(b=>b.hasClimate),CS=520;
 const climate=(x,z)=>{const f=v=>Math.max(0,Math.min(1,.5+(v-.5)*2.3));return [f(tn(x/CS,z/CS)),f(hn(x/CS+31.7,z/CS-17.3))]};
 const cellPt=(cx,cz)=>{const k=cx+','+cz;let p=pts.get(k);if(p)return p;
  const px=(cx+.15+.7*hash2(seed^0x51,cx,cz))*CELL,pz=(cz+.15+.7*hash2(seed^0x52,cx,cz))*CELL;
  let b=list[list.length-1];
  if(anyC){const [t,h]=climate(px,pz),ew=list.map(x=>x.weight*x.radius*x.radius*(x.hasClimate?Math.exp(-((t-x.temp)**2+(h-x.humid)**2)/(2*.2*.2))+.01:.45)),et=ew.reduce((a,c)=>a+c,0)||1;let r=hash2(seed^0xb10e,cx*7+1,cz*13+5)*et;for(let i=0;i<list.length;i++){if((r-=ew[i])<0){b=list[i];break}}}
  else{let r=hash2(seed^0xb10e,cx*7+1,cz*13+5)*totR;for(const x of list){if((r-=x.weight*x.radius*x.radius)<0){b=x;break}}}
  p={x:px,z:pz,b};pts.set(k,p);if(pts.size>4000)pts.clear();return p};
 const col=(wx,wz)=>{const cx=Math.floor(wx/CELL),cz=Math.floor(wz/CELL),S=CELL*.38;let best=1e18,nb=list[0],ws=0,base=0,vr=0,sc=0;const wb=new Map();
  for(let dz=-RG;dz<=RG;dz++)for(let dx=-RG;dx<=RG;dx++){const p=cellPt(cx+dx,cz+dz),d2=(wx-p.x)**2+(wz-p.z)**2,Sp=S*p.b.radius;if(d2/(p.b.radius**2)<best){best=d2/(p.b.radius**2);nb=p.b}
   const w=Math.exp(-d2/(2*Sp*Sp));ws+=w;wb.set(p.b,(wb.get(p.b)||0)+w);base+=w*p.b.base;vr+=w*p.b.variation;sc+=w*p.b.scale}
  base/=ws;vr/=ws;sc=(sc/ws)||1;
  let h=base+nh(wx/(70*sc),wz/(70*sc))*vr+nh(wx/(22*sc),wz/(22*sc))*vr/2+nh(wx/(7*sc),wz/(7*sc))*vr/7,river=false;
  for(const [bb,w] of wb){if(!bb.formations||!bb.formations.length)continue;const share=w/ws;
   bb.formations.forEach((F,fi)=>{const key=bb.id+':'+fi,nf=fn[key]||(fn[key]=[noise(seed^(0x6f1+fi*101+bb.id.length*17)),noise(seed^(0x2c9+fi*59+bb.id.length*31))]),fs=F.scale;
    const m=nf[0](wx/(150*fs),wz/(150*fs)),cut=.72-F.chance*.3,u=Math.max(0,Math.min(1,(m-cut)/.2)),mask=u*u*(3-2*u);if(mask<=0)return;
    const n=nf[1](wx/(48*fs),wz/(48*fs))*.7+nf[1](wx/(17*fs)+9,wz/(17*fs)-4)*.3,shape=Math.max(0,Math.min(1,(n-.25)/.55));
    h+=share*mask*(F.min+(F.max-F.min)*shape*shape*(3-2*shape))})}
  for(let i=0;i<RIVERS.length;i++){const R=RIVERS[i];if(R.only&&!R.only.has(nb.id))continue;if(R.exclude&&R.exclude.has(nb.id))continue;
   const v=rn[i](wx/R.scale+rw[i](wx/(R.scale*.5),wz/(R.scale*.5))*.35,wz/R.scale),d=Math.abs(v-.5);
   if(d<R.width){let t=1-d/R.width;t=t*t*(3-2*t);const bed=SEA-R.depth;if(h>bed)h=h*(1-t)+bed*t;if(t>.35)river=true}}
  h=Math.max(2,Math.min(H-8,Math.floor(h)));
  return {h,b:nb,river}};
 return {col,climate,hash,hash2:(x,z)=>hash2(seed^0x9e3,x,z),list,cn,oreNoise,seed}}

/* terreno + plantas + árvores dentro da janela W x D que começa em (ox,oz) */
function generateWindow(g,b,ox,oz,flat){const DSL=(typeof ID!=='undefined'&&ID.deepslate)||0;
 const M=Math.min(10,TREE_MARGIN()),cache=new Map(),colAt=(x,z)=>{const k=x+','+z;let c=cache.get(k);if(!c){c=g.col(x,z);cache.set(k,c)}return c};
 for(let z=0;z<D;z++)for(let x=0;x<W;x++){const wx=ox+x,wz=oz+z;
  if(flat){const B=DEFBIOME;for(let y=0;y<=18;y++)b[idx(x,y,z)]=y===0?BEDROCK:y<15?B.stone:y<18?B.filler:B.top;continue}
  const c=colAt(wx,wz),h=c.h,B=c.b,shore=h<=SEA+1||c.river,top=shore&&B.shore?B.shore:B.top,fill=shore&&B.shore?B.shore:B.filler,fd=B.fillerDepth;
  for(let y=0;y<=h;y++){let id=y===0?BEDROCK:y<h-fd?B.stone:y<h?fill:top;
   if(y>0&&y<=4&&g.hash(wx*13+y*101,wz*17+y*7)<(5-y)*.19)id=BEDROCK;else if(id===B.stone&&DSL&&y<9&&(y<4||g.hash(wx*5+y*3,wz*11+y*29)<(9-y)/5))id=DSL;
   if((id===B.stone||id===DSL)&&y>0&&id!==BEDROCK)for(const o of B.ores)if(y>=o.min&&y<=o.max&&g.oreNoise(o.id)(wx*o.scale+y*3.1,wz*o.scale+y*1.7)>o.threshold){id=o.id;break}
   b[idx(x,y,z)]=id}
  for(let y=h+1;y<=SEA;y++)b[idx(x,y,z)]=WATER;
  if(!shore&&h+1<H&&B.plants.length){const r=g.hash(wx*3+1,wz*5+2);let acc=0;
   for(const p of B.plants){acc+=p.c;if(r<acc){const id=p.ids.length>1?p.ids[((wx*7+wz*13)%p.ids.length+p.ids.length)%p.ids.length]:p.ids[0],po=PLACEON[id];if(!po||po.has(top))b[idx(x,h+1,z)]=id;break}}}
  /* cavernas: túneis onde dois campos de ruído se cruzam */
  for(let i=0;i<CAVES.length;i++){const C=CAVES[i],[n1,n2]=g.cn[i],top2=Math.min(C.maxY,h-C.gap);
   for(let y=Math.max(1,C.minY);y<=top2;y++){const k=idx(x,y,z),cur=b[k];if(!cur||CUNBREAK[cur])continue;
    if(Math.abs(n1(wx/C.scale,y/C.yscale,wz/C.scale)-.5)<C.width&&Math.abs(n2(wx/C.scale,y/C.yscale,wz/C.scale)-.5)<C.width)b[k]=0}}}
 if(flat)return;
 /* árvores: cada tipo diz em quais biomas nasce e com que chance */
 for(let wz=oz-M;wz<oz+D+M;wz++)for(let wx=ox-M;wx<ox+W+M;wx++){
  const r=g.hash(wx*7+3,wz*11+5);if(r>=TREE_MAXCHANCE)continue;const c=colAt(wx,wz),L=TREES_BY_BIOME[c.b.id];if(!L)continue;
  const top=c.h<=SEA+1||c.river?-1:c.b.top;let acc=0;
  for(const e of L){acc+=e.chance;if(r<acc){const T=e.tree;if(T.growsOn.has(top))growTree(g,b,ox,oz,wx,wz,c.h,T);break}}}
 if(typeof placeStructures==='function')placeStructures(g,b,ox,oz,colAt);
}
function* generateWindowG(g,b,ox,oz,flat){const DSL=(typeof ID!=='undefined'&&ID.deepslate)||0;
 const M=Math.min(10,TREE_MARGIN()),cache=new Map(),colAt=(x,z)=>{const k=x+','+z;let c=cache.get(k);if(!c){c=g.col(x,z);cache.set(k,c)}return c};
 for(let z=0;z<D;z++){if(z%3===0)yield;for(let x=0;x<W;x++){const wx=ox+x,wz=oz+z;
  if(flat){const B=DEFBIOME;for(let y=0;y<=18;y++)b[idx(x,y,z)]=y===0?BEDROCK:y<15?B.stone:y<18?B.filler:B.top;continue}
  const c=colAt(wx,wz),h=c.h,B=c.b,shore=h<=SEA+1||c.river,top=shore&&B.shore?B.shore:B.top,fill=shore&&B.shore?B.shore:B.filler,fd=B.fillerDepth;
  for(let y=0;y<=h;y++){let id=y===0?BEDROCK:y<h-fd?B.stone:y<h?fill:top;
   if(y>0&&y<=4&&g.hash(wx*13+y*101,wz*17+y*7)<(5-y)*.19)id=BEDROCK;else if(id===B.stone&&DSL&&y<9&&(y<4||g.hash(wx*5+y*3,wz*11+y*29)<(9-y)/5))id=DSL;
   if((id===B.stone||id===DSL)&&y>0&&id!==BEDROCK)for(const o of B.ores)if(y>=o.min&&y<=o.max&&g.oreNoise(o.id)(wx*o.scale+y*3.1,wz*o.scale+y*1.7)>o.threshold){id=o.id;break}
   b[idx(x,y,z)]=id}
  for(let y=h+1;y<=SEA;y++)b[idx(x,y,z)]=WATER;
  if(!shore&&h+1<H&&B.plants.length){const r=g.hash(wx*3+1,wz*5+2);let acc=0;
   for(const p of B.plants){acc+=p.c;if(r<acc){const id=p.ids.length>1?p.ids[((wx*7+wz*13)%p.ids.length+p.ids.length)%p.ids.length]:p.ids[0],po=PLACEON[id];if(!po||po.has(top))b[idx(x,h+1,z)]=id;break}}}
  /* cavernas: túneis onde dois campos de ruído se cruzam */
  for(let i=0;i<CAVES.length;i++){const C=CAVES[i],[n1,n2]=g.cn[i],top2=Math.min(C.maxY,h-C.gap);
   for(let y=Math.max(1,C.minY);y<=top2;y++){const k=idx(x,y,z),cur=b[k];if(!cur||CUNBREAK[cur])continue;
    if(Math.abs(n1(wx/C.scale,y/C.yscale,wz/C.scale)-.5)<C.width&&Math.abs(n2(wx/C.scale,y/C.yscale,wz/C.scale)-.5)<C.width)b[k]=0}}}}
 if(flat)return;
 /* árvores: cada tipo diz em quais biomas nasce e com que chance */
 for(let wz=oz-M;wz<oz+D+M;wz++){if(wz%4===0)yield;for(let wx=ox-M;wx<ox+W+M;wx++){
  const r=g.hash(wx*7+3,wz*11+5);if(r>=TREE_MAXCHANCE)continue;const c=colAt(wx,wz),L=TREES_BY_BIOME[c.b.id];if(!L)continue;
  const top=c.h<=SEA+1||c.river?-1:c.b.top;let acc=0;
  for(const e of L){acc+=e.chance;if(r<acc){const T=e.tree;if(T.growsOn.has(top))growTree(g,b,ox,oz,wx,wz,c.h,T);break}}}}
 if(typeof placeStructures==='function')placeStructures(g,b,ox,oz,colAt);
}
function growTree(g,b,ox,oz,wx,wz,h,T){
 const pick=(a,x,y)=>a[0]+Math.floor(g.hash2(wx*x+y,wz*y+x)*(a[1]-a[0]+1)),
  th=pick(T.height,3,1),tw=T.width,R=pick(T.radius,5,2),CH=pick(T.crownH,7,3),half=(tw-1)/2,lx=wx-ox,lz=wz-oz,cx=half,cz=half;
 const base=th+T.offset;
 for(let j=0;j<CH;j++){let rr;const mid=(CH-1)/2;
  if(T.layers)rr=T.layers[Math.min(j,T.layers.length-1)];
  else switch(T.shape){
   case'oak':rr=j<Math.ceil(CH/2)?R:Math.max(1,R-1);break;
   case'cone':rr=Math.max(0,Math.round(R*(1-j/CH)));if(j===CH-1)rr=0;break;
   case'spruce':rr=j===CH-1?0:Math.max(1,R-Math.floor(j/2));if(j%2===1)rr=Math.max(1,rr-1);break;
   case'acacia':rr=j<CH-1?Math.max(1,R-1):R;break;
   case'dark_oak':rr=j===0?R:j<CH-1?R:Math.max(1,R-1);break;
   case'cherry':rr=j===0?Math.max(1,R-1):R;break;
   case'flat':rr=R;break;
   default:{const t=(j-mid)/(CH/2+.5);rr=Math.max(0,Math.round(R*Math.sqrt(Math.max(0,1-t*t))))}}
  const Y=h+base+j;
  for(let dz=-rr;dz<=rr+tw-1;dz++)for(let dx=-rr;dx<=rr+tw-1;dx++){
   const ax=Math.abs(dx-cx),az=Math.abs(dz-cz),lim=rr+half;if(ax>lim||az>lim)continue;
   if(T.trim&&rr>=2&&ax===lim&&az===lim)continue;
   if(T.density<1&&g.hash2(wx*3+dx*7+j*131,wz*5+dz*11+j*17)>T.density)continue;
   const X=lx+dx,Z=lz+dz;if(!inb(X,Y,Z))continue;const k=idx(X,Y,Z);if(b[k]===0||CROSS[b[k]]===1)b[k]=T.leaves}}
 const leanX=T.lean&&g.hash2(wx*13,wz*17)<T.lean?(g.hash2(wx*19,wz*23)<.5?-1:1):0,leanZ=T.lean&&!leanX&&g.hash2(wx*29,wz*31)<T.lean?(g.hash2(wx*37,wz*41)<.5?-1:1):0;
 for(let y=1;y<=th;y++){const sh=y>th-2?1:0;for(let dz=0;dz<tw;dz++)for(let dx=0;dx<tw;dx++){const X=lx+dx+leanX*sh,Z=lz+dz+leanZ*sh;if(inb(X,h+y,Z))b[idx(X,h+y,Z)]=T.log}}
 if(T.roots)for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){const X=lx+dx,Z=lz+dz;if(inb(X,h+1,Z)&&!b[idx(X,h+1,Z)])b[idx(X,h+1,Z)]=T.log}
 for(let i=0;i<T.branches;i++){const dir=[[1,0],[-1,0],[0,1],[0,-1]][Math.floor(g.hash2(wx*43+i*7,wz*47+i*11)*4)],by=h+Math.max(2,th-2-Math.floor(g.hash2(wx*53+i,wz*59+i)*3)),bl=T.branchLen[0]+Math.floor(g.hash2(wx*61+i,wz*67+i)*(T.branchLen[1]-T.branchLen[0]+1));
  for(let k=1;k<=bl;k++){const X=lx+dir[0]*k,Z=lz+dir[1]*k,Y=by+(k>1?1:0);if(inb(X,Y,Z))b[idx(X,Y,Z)]=T.log;
   for(const [ex,ey,ez] of [[0,1,0],[dir[1],0,dir[0]],[-dir[1],0,-dir[0]]]){const X2=X+ex,Y2=Y+ey,Z2=Z+ez;if(inb(X2,Y2,Z2)&&!b[idx(X2,Y2,Z2)])b[idx(X2,Y2,Z2)]=T.leaves}}}}
const TREE_MARGIN=()=>Object.values(TREEDEFS).reduce((m,T)=>Math.max(m,T.radius[1]+T.width+1),3);
let TREE_MAXCHANCE=0;

function generate(seed,flat){const b=new Uint8Array(N);generateWindow(mkGen(seed),b,0,0,flat);return b}

/* ================= ESTRUTURAS (pasta structures/) ================= */
/* .structures = JSON: {format:1,name,size:[x,y,z],palette:["air","stone","#190"],blocks:[idxPaleta,qtd,idxPaleta,qtd,...]}
   ordem dos blocos: i = x + sx*(z + sz*y) (y mais lento), em runs (RLE) */
function decodeStruct(j){if(!j||!Array.isArray(j.size)||!Array.isArray(j.palette)||!Array.isArray(j.blocks))return null;
 const [sx,sy,sz]=j.size.map(v=>Math.max(1,v|0)),n=sx*sy*sz;if(n>2e6)return null;
 const pal=j.palette.map(nm=>{nm=String(nm).toLowerCase().replace(/^minecraft:/,'');if(nm==='air')return 0;if(nm[0]==='#')return Math.max(0,Math.min(255,+nm.slice(1)|0));const v=ID[nm];return v===undefined?(ID.unknown||0):v});
 const d=new Uint8Array(n);let k=0;for(let i=0;i+1<j.blocks.length&&k<n;i+=2){const v=pal[j.blocks[i]]||0,c=j.blocks[i+1]|0;if(v)d.fill(v,k,Math.min(n,k+c));k+=c}
 return {sx,sy,sz,d,ents:Array.isArray(j.entities)?j.entities:[]}}
function encodeStruct(name,sx,sy,sz,get,ents){const pal=['air'],pm={0:0},inv_={};for(const k in ID)if(inv_[ID[k]]===undefined)inv_[ID[k]]=k;
 const out=[];let last=-1,cnt=0;
 for(let y=0;y<sy;y++)for(let z=0;z<sz;z++)for(let x=0;x<sx;x++){const v=get(x,y,z)|0;let pi=pm[v];if(pi===undefined){pi=pal.length;pal.push(v===0?'air':(inv_[v]||('#'+v)));pm[v]=pi}
  if(pi===last)cnt++;else{if(cnt)out.push(last,cnt);last=pi;cnt=1}}
 if(cnt)out.push(last,cnt);return {format:1,name,size:[sx,sy,sz],palette:pal,blocks:out,entities:ents||[]}}
async function loadStructs(list){
 for(const o of list||[]){const id=norm(o.id);if(!id)continue;
  const M={id,rarity:Math.max(0,Math.min(1,+(o.rarity??o.raridade??0)||0)),spacing:Math.max(16,+(o.spacing??o.espacamento)||64),biomes:new Set((Array.isArray(o.biomes)?o.biomes:[]).map(norm)),
   adjust:(o.adjust_to_ground??o.ajustar_ao_chao)!==false,ignoreAir:(o.ignore_air??o.ignorar_ar)!==false,offset:Array.isArray(o.offset)?[+o.offset[0]||0,+o.offset[1]||0,+o.offset[2]||0]:[0,0,0],
   y:Number.isFinite(+o.y)&&o.y!==undefined&&o.y!==null?+o.y:null,foundation:o.foundation===false?false:(o.foundation?String(o.foundation):null),clearVeg:o.clear_vegetation!==false,allowWater:!!o.allow_water,
   center:o.center?norm(o.center):null,children:Array.isArray(o.children)?o.children:[],file:o.file||o.structure||null,data:null,underground:!!o.underground,yRange:Array.isArray(o.y_range)?o.y_range:null};
  if(M.file){const f=String(M.file),u=(typeof FILEMAP!=='undefined'&&FILEMAP.get(fkey(f)))||f;try{const j=await getObj(u);M.data=decodeStruct(j);if(!M.data)console.warn('Estrutura inválida:',f)}catch(e){console.warn('Estrutura não carregou',f)}}
  STRUCTS[id]=M}
 for(const M of Object.values(STRUCTS)){if(!M.data&&M.center&&STRUCTS[M.center])M.data=STRUCTS[M.center].data}}
const _sCache=new Map();
function structRng(a){let s=a|0||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return((s>>>0)%1000003)/1000003}}
function sHash(str){let h=2166136261;for(const c of str){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h|0}
function sReach(M,d=0){if(d>5)return 0;const e=M.data?Math.max(M.data.sx,M.data.sz):8;let r=e;for(const C of M.children||[]){const d1=Array.isArray(C.distance)?+C.distance[1]||0:+C.distance||0;for(const cid of C.ids||[]){const m=STRUCTS[norm(cid)];if(m)r=Math.max(r,d1+sReach(m,d+1)+(C.children?24:0))}}return Math.min(r,300)}
function structLayout(g,M,cx,cz){const key=g.seed+'|'+M.id+'|'+cx+'|'+cz;if(_sCache.has(key))return _sCache.get(key);
 const rng=structRng(Math.imul(cx,73856093)^Math.imul(cz,19349663)^sHash(M.id)^g.seed),S=M.spacing;
 let res=[];const gate=g.hash2(cx*131+sHash(M.id)%997,cz*137+7);
 if(gate<M.rarity){const x=Math.floor((cx+.1+.8*rng())*S),z=Math.floor((cz+.1+.8*rng())*S),placed=[];
  const okSpot=(m,px,pz)=>{const c=g.col(px,pz);if(!m.allowWater&&(c.h<=SEA||c.river))return false;if(m.biomes.size&&!m.biomes.has(c.b.id))return false;return true};
  const tryPut=(m,px,pz,force)=>{const d=m.data;if(!d)return null;const x0=Math.floor(px-d.sx/2),z0=Math.floor(pz-d.sz/2);
   if(!force){if(!okSpot(m,px,pz))return null;for(const p of placed)if(x0<p.x0+p.m.data.sx+2&&x0+d.sx+2>p.x0&&z0<p.z0+p.m.data.sz+2&&z0+d.sz+2>p.z0)return null}
   const P={m,x0,z0};placed.push(P);return P};
  const grow=(m,px,pz,depth)=>{for(const C of m.children||[]){if(!C||!Array.isArray(C.ids)||!C.ids.length)continue;const mn=Math.max(0,C.min|0),mx=Math.max(mn,C.max===undefined?mn:C.max|0),cnt=mn+Math.floor(rng()*(mx-mn+1)),dist=Array.isArray(C.distance)?C.distance:[+C.distance||10,+C.distance||10];
    for(let k=0;k<cnt;k++){const cid=norm(C.ids[Math.floor(rng()*C.ids.length)]),cm=STRUCTS[cid];if(!cm||!cm.data)continue;
     for(let t=0;t<14;t++){const a=rng()*Math.PI*2,r=dist[0]+rng()*Math.max(0,dist[1]-dist[0]),qx=px+Math.cos(a)*r,qz=pz+Math.sin(a)*r,P=tryPut(cm,qx,qz,false);
      if(P){if(depth<4){grow(cm,qx,qz,depth+1);for(const C2 of (C.children||[]))grow({children:[C2]},qx,qz,depth+1)}break}}}}};
  const root=tryPut(M,x,z,true);if(root||!M.data){if(!M.data)placed.push({m:M,x0:x,z0:z,none:1});grow(M,x,z,0)}
  res=placed.filter(p=>!p.none)}
 if(_sCache.size>400)_sCache.clear();_sCache.set(key,res);return res}
function placeStructures(g,b,ox,oz,colAt){const roots=Object.values(STRUCTS).filter(m=>m.rarity>0&&(m.data||m.children.length));if(!roots.length)return;
 for(const M of roots){const S=M.spacing,R=sReach(M)+8,c0=Math.floor((ox-R)/S),c1=Math.floor((ox+W+R)/S),r0=Math.floor((oz-R)/S),r1=Math.floor((oz+D+R)/S);
  for(let cz=r0;cz<=r1;cz++)for(let cx=c0;cx<=c1;cx++){for(const P of structLayout(g,M,cx,cz)){const m=P.m,d=m.data;if(P.x0+d.sx<=ox||P.x0>=ox+W||P.z0+d.sz<=oz||P.z0>=oz+D)continue;pasteStruct(g,b,ox,oz,P,colAt)}}}}
function pasteStruct(g,b,ox,oz,P,colAt){const m=P.m,d=m.data;let y0;
 if(m.adjust){let hm=0;const pts=[[.5,.5],[0,0],[1,0],[0,1],[1,1]];for(const [fx,fz] of pts)hm=Math.max(hm,colAt(Math.floor(P.x0+fx*(d.sx-1)),Math.floor(P.z0+fz*(d.sz-1))).h);y0=hm+m.offset[1]}
 else y0=(m.y!==null?m.y:(m.underground&&m.yRange?Math.floor(m.yRange[0]+g.hash2(P.x0,P.z0)*(m.yRange[1]-m.yRange[0])):20))+m.offset[1];
 if(y0<1)y0=1;const fnd=m.foundation===false?0:(m.foundation&&ID[norm(m.foundation)])||0;
 for(let z=0;z<d.sz;z++)for(let x=0;x<d.sx;x++){const lx=P.x0+x+m.offset[0]-ox,lz=P.z0+z+m.offset[2]-oz;if(lx<0||lz<0||lx>=W||lz>=D)continue;
  if(m.adjust&&m.foundation!==false&&d.d[x+d.sx*z]){const c=colAt(lx+ox,lz+oz),fb=fnd||c.b.filler||c.b.top;for(let y=y0-1;y>=Math.max(1,y0-18);y--){const k=idx(lx,y,lz),cur=b[k];if(cur&&cur!==WATER&&!CROSS[cur])break;b[k]=fb}}
  if(m.clearVeg)for(let y=0;y<d.sy;y++){const Y=y0+y;if(Y>=H)break;const k=idx(lx,Y,lz),cur=b[k];if(cur&&(CLEAVES[cur]||CROSS[cur]||(typeof LOGBASE!=='undefined'&&LOGBASE[cur])))b[k]=0}
  for(let y=0;y<d.sy;y++){const Y=y0+y;if(Y>=H||Y<1)continue;const v=d.d[x+d.sx*(z+d.sz*y)];if(!v&&m.ignoreAir)continue;const k=idx(lx,Y,lz);if(b[k]===BEDROCK&&BEDROCK)continue;b[k]=v}}}
