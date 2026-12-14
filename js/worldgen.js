'use strict';
/* ---------- geração do mundo ----------
   Tudo vem dos JSON: biomes/*.json (biomas, rios, cavernas) e tree/*.json (árvores).
   Sem nenhum bioma carregado o mundo é uma planície infinita com colinas suaves. */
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
 return {col,climate,hash,hash2:(x,z)=>hash2(seed^0x9e3,x,z),list,cn,oreNoise}}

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
}
function growTree(g,b,ox,oz,wx,wz,h,T){
 const pick=(a,x,y)=>a[0]+Math.floor(g.hash2(wx*x+y,wz*y+x)*(a[1]-a[0]+1)),
  th=pick(T.height,3,1),tw=T.width,R=pick(T.radius,5,2),CH=pick(T.crownH,7,3),half=(tw-1)/2,lx=wx-ox,lz=wz-oz,cx=half,cz=half;
 const base=th+T.offset;
 for(let j=0;j<CH;j++){let rr;const mid=(CH-1)/2;
  switch(T.shape){
   case'oak':rr=j<Math.ceil(CH/2)?R:Math.max(1,R-1);break;
   case'cone':rr=Math.max(0,Math.round(R*(1-j/CH)));if(j===CH-1)rr=0;break;
   case'flat':rr=R;break;
   default:{const t=(j-mid)/(CH/2+.5);rr=Math.max(0,Math.round(R*Math.sqrt(Math.max(0,1-t*t))))}}
  const Y=h+base+j;
  for(let dz=-rr;dz<=rr+tw-1;dz++)for(let dx=-rr;dx<=rr+tw-1;dx++){
   const ax=Math.abs(dx-cx),az=Math.abs(dz-cz),lim=rr+half;if(ax>lim||az>lim)continue;
   if(T.trim&&rr>=2&&ax===lim&&az===lim)continue;
   if(T.density<1&&g.hash2(wx*3+dx*7+j*131,wz*5+dz*11+j*17)>T.density)continue;
   const X=lx+dx,Z=lz+dz;if(!inb(X,Y,Z))continue;const k=idx(X,Y,Z);if(b[k]===0||CROSS[b[k]]===1)b[k]=T.leaves}}
 for(let y=1;y<=th;y++)for(let dz=0;dz<tw;dz++)for(let dx=0;dx<tw;dx++){const X=lx+dx,Z=lz+dz;if(inb(X,h+y,Z))b[idx(X,h+y,Z)]=T.log}}
const TREE_MARGIN=()=>Object.values(TREEDEFS).reduce((m,T)=>Math.max(m,T.radius[1]+T.width+1),3);
let TREE_MAXCHANCE=0;

function generate(seed,flat){const b=new Uint8Array(N);generateWindow(mkGen(seed),b,0,0,flat);return b}
