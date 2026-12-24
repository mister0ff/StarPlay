'use strict';
/* ---------- geometry/ e animations/ (formato Bedrock / Blockbench) ----------
   Lê modelos .json do Blockbench (formatos 1.8 "geometry.nome" e 1.12 "minecraft:geometry"),
   com UV de caixa (Box UV) ou por face (Per-face UV), espelhamento, inflate, rotação e hierarquia de ossos.
   - blocos: unidades -8..8 (x,z) e 0..16 (y); viram caixas/quads no cubo do bloco
   - mobs: unidades em pixels, frente = -Z (north), pés em y=0
   Ossos especiais de bloco: "connect_north|east|south|west" (braços que ligam a vizinhos, ex. cerca)
   e "collision", "collision_north|..." (caixas de colisão, não desenhadas). */
const GEOC=new Map(),ANIC=new Map(),D2R=Math.PI/180;
const jsonPath=p=>{p=String(p||'');return /\.json$/i.test(p)?p:p+'.json'};
async function readJSONfile(p){p=jsonPath(p);return getObj(FILEMAP.get(fkey(p))||p)}

/* normaliza os dois formatos: {tw,th,bones:[{name,parent,pivot,rot,bind,mirror,hide,cubes}]} */
function parseGeo(j,want){
 if(!j||typeof j!=='object')return null;let e=null,tw=64,th=64;
 if(Array.isArray(j['minecraft:geometry'])){
  e=j['minecraft:geometry'].find(x=>want&&x&&x.description&&x.description.identifier===want)||j['minecraft:geometry'][0];
  if(!e)return null;const d=e.description||{};tw=+d.texture_width||64;th=+d.texture_height||64}
 else{let key=null;const ks=Object.keys(j).filter(k=>k.startsWith('geometry.'));
  if(want)key=ks.find(k=>k===want||k.split(':')[0]===want);key=key||ks[0];if(!key)return null;
  e=j[key];if(!e||typeof e!=='object')return null;tw=+e.texturewidth||64;th=+e.textureheight||64}
 const v3=(a,d)=>Array.isArray(a)&&a.length>=3&&a.slice(0,3).every(Number.isFinite)?a.slice(0,3):d;
 const bones=(Array.isArray(e.bones)?e.bones:[]).filter(b=>b&&typeof b==='object'&&b.name).map(b=>({name:String(b.name),parent:b.parent?String(b.parent):null,
  pivot:v3(b.pivot,[0,0,0]),rot:v3(b.rotation,[0,0,0]),bind:v3(b.bind_pose_rotation,[0,0,0]),mirror:!!b.mirror,hide:!!(b.neverRender||b.never_render),
  cubes:(Array.isArray(b.cubes)?b.cubes:[]).filter(c=>c&&Array.isArray(c.origin)&&Array.isArray(c.size)&&c.origin.length>=3&&c.size.length>=3&&c.origin.concat(c.size).every(Number.isFinite)),_b:b}));
 return {tw,th,bones}}

/* rotação no sinal do Bedrock (x e y invertidos), graus; ordem X, Y, Z */
function rotPt(p,pv,r){let x=p[0]-pv[0],y=p[1]-pv[1],z=p[2]-pv[2];
 const ax=-r[0]*D2R,ay=-r[1]*D2R,az=r[2]*D2R;let c=Math.cos(ax),s=Math.sin(ax);[y,z]=[y*c-z*s,y*s+z*c];
 c=Math.cos(ay);s=Math.sin(ay);[x,z]=[x*c+z*s,-x*s+z*c];c=Math.cos(az);s=Math.sin(az);[x,y]=[x*c-y*s,x*s+y*c];
 return [x+pv[0],y+pv[1],z+pv[2]]}

/* faces de uma caixa. índice como FACES do motor: 0:+x(east) 1:-x(west) 2:+y(up) 3:-y(down) 4:+z(south) 5:-z(north) */
const FN={east:0,west:1,up:2,down:3,south:4,north:5};
function cubeFaces(c,bone,tw,th){
 const o=c.origin,[w,h,d]=c.size,inf=+c.inflate||0,mir=c.mirror!==undefined?!!c.mirror:!!bone.mirror,R=new Array(6);
 if(Array.isArray(c.uv)&&c.uv.length>=2){const u=+c.uv[0],v=+c.uv[1];
  R[0]=[u,v+d,d,h];R[1]=[u+d+w,v+d,d,h];R[2]=[u+d,v,w,d];R[3]=[u+d+w,v,w,d];R[4]=[u+2*d+w,v+d,w,h];R[5]=[u+d,v+d,w,h];
  if(mir){[R[0],R[1]]=[R[1],R[0]];for(let i=0;i<6;i++)R[i]=[R[i][0]+R[i][2],R[i][1],-R[i][2],R[i][3]]}}
 else if(c.uv&&typeof c.uv==='object')for(const f in c.uv){const i=FN[f],q=c.uv[f];if(i===undefined||!q||!Array.isArray(q.uv))continue;const s=Array.isArray(q.uv_size)?q.uv_size:[0,0];R[i]=[+q.uv[0],+q.uv[1],+s[0],+s[1]]}
 else return [];
 const out=[];
 for(let i=0;i<6;i++){const r=R[i];if(!r||!r.every(Number.isFinite)||!r[2]||!r[3])continue;
  const F=FACES[i];let pts=F.c.map(k=>[o[0]-inf+k[0]*(w+2*inf),o[1]-inf+k[1]*(h+2*inf),o[2]-inf+k[2]*(d+2*inf)]);
  if(Array.isArray(c.rotation)&&c.rotation.length>=3){const pv=Array.isArray(c.pivot)&&c.pivot.length>=3?c.pivot:[0,0,0];pts=pts.map(p=>rotPt(p,pv,c.rotation))}
  if(Array.isArray(bone.bindRot)&&(bone.bindRot[0]||bone.bindRot[1]||bone.bindRot[2]))pts=pts.map(p=>rotPt(p,bone.pivot,bone.bindRot));
  const du=r[2]>0?.02:-.02,dv=r[3]>0?.02:-.02;
  out.push({i,pts,u0:(r[0]+du)/tw,v0:(r[1]+dv)/th,u1:(r[0]+r[2]-du)/tw,v1:(r[1]+r[3]-dv)/th})}
 return out}

/* rotações herdadas (bone.rotation) ao longo dos pais */
function chainRot(g,b,pts){const seen=new Set();let cur=b;
 while(cur&&!seen.has(cur.name)){seen.add(cur.name);if(cur.rot[0]||cur.rot[1]||cur.rot[2])pts=pts.map(p=>rotPt(p,cur.pivot,cur.rot));cur=cur.parent?g.bones.find(x=>x.name===cur.parent):null}
 return pts}

/* ---------- modelo de bloco ---------- */
const DIRN={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]};
function geoBlock(g){
 const G={quads:[],boxes:[],conn:null,cbox:null,ccol:null};let all=null;
 const addBox=(list,pts)=>{let a=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const p of pts)for(let k=0;k<3;k++){a[k]=Math.min(a[k],p[k]);a[k+3]=Math.max(a[k+3],p[k])}list.push(a)};
 for(const b of g.bones){const nm=b.name.toLowerCase(),cm=nm.match(/^connect_(north|south|east|west)$/),col=nm.match(/^collision(?:_(north|south|east|west))?$/);
  b.bindRot=b.bind;const conv=p=>[(p[0]+8)/16,p[1]/16,(p[2]+8)/16],hasB=b.bind[0]||b.bind[1]||b.bind[2];
  for(const c of b.cubes){
   if(col){let pts=[0,1,2,3,4,5].map(i=>FACES[i].c.map(k=>[c.origin[0]+k[0]*c.size[0],c.origin[1]+k[1]*c.size[1],c.origin[2]+k[2]*c.size[2]])).flat();
    if(Array.isArray(c.rotation)&&c.rotation.length>=3)pts=pts.map(p=>rotPt(p,c.pivot||[0,0,0],c.rotation));if(hasB)pts=pts.map(p=>rotPt(p,b.pivot,b.bind));
    pts=chainRot(g,b,pts).map(conv);const k=col[1];if(k){(G.ccol||(G.ccol={}));(G.ccol[k]||(G.ccol[k]=[]));addBox(G.ccol[k],pts)}else addBox(G.cbox||(G.cbox=[]),pts);continue}
   if(b.hide)continue;
   const faces=cubeFaces(c,b,g.tw,g.th).map(f=>({i:f.i,pts:chainRot(g,b,f.pts).map(conv),u0:f.u0,v0:f.v0,u1:f.u1,v1:f.v1}));
   if(!faces.length)continue;
   const target=cm?((G.conn||(G.conn={}))[cm[1]]||(G.conn[cm[1]]={quads:[],boxes:[]})):G;
   for(const f of faces)target.quads.push(f);addBox(target.boxes,faces.flatMap(f=>f.pts))}}
 if(!G.cbox)G.cbox=G.boxes.slice();
 return G}

/* rotaciona/espelha um modelo (variantes de direção e de metade) em torno do centro do bloco */
function geoXform(G,k,flip){
 if(!k&&!flip)return G;const th=k*Math.PI/2,c=Math.round(Math.cos(th)),s=Math.round(Math.sin(th));
 const tp=p=>{let x=p[0]-.5,y=flip?1-p[1]:p[1],z=p[2]-.5;return [x*c+z*s+.5,y,-x*s+z*c+.5]};
 const tb=b=>{const A=tp([b[0],b[1],b[2]]),B=tp([b[3],b[4],b[5]]);return [Math.min(A[0],B[0]),Math.min(A[1],B[1]),Math.min(A[2],B[2]),Math.max(A[0],B[0]),Math.max(A[1],B[1]),Math.max(A[2],B[2])]};
 /* nova direção de cada face lateral: gira o vetor normal */
 const ni=i=>{if(flip&&i===2)return 3;if(flip&&i===3)return 2;if(i<2||i>3){const v=[i===0?1:i===1?-1:0,i===4?1:i===5?-1:0],x=v[0]*c+v[1]*s,z=-v[0]*s+v[1]*c;return x>.5?0:x<-.5?1:z>.5?4:5}return i};
 const O={quads:G.quads.map(q=>({i:ni(q.i),pts:q.pts.map(tp),u0:q.u0,v0:q.v0,u1:q.u1,v1:q.v1})),boxes:G.boxes.map(tb),cbox:G.cbox.map(tb),conn:null,ccol:null};
 if(flip)O.quads.forEach(q=>q.pts.reverse());return O}

/* cull por limite do bloco e sombreamento pela normal */
function geoFinish(G){
 const fin=q=>{const p=q.pts;q.cull=-1;
  for(let a=0;a<3;a++){const v=p[0][a];if(p.every(x=>Math.abs(x[a]-v)<1e-4)){if(v<1e-4)q.cull=a*2+1;else if(v>1-1e-4)q.cull=a*2;}}
  /* ordem das faces do motor: 0:+x 1:-x 2:+y 3:-y 4:+z 5:-z -> cull usa índice do motor */
  if(q.cull>=0){const a=q.cull>>1,neg=q.cull&1;q.cull=a===0?(neg?1:0):a===1?(neg?3:2):(neg?5:4)}
  const u=[p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]],v=[p[3][0]-p[0][0],p[3][1]-p[0][1],p[3][2]-p[0][2]];
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n)||1;n=n.map(x=>x/l);
  q.s=.66*n[0]*n[0]+.82*n[2]*n[2]+(q.i===3?.55:1)*n[1]*n[1]};
 G.quads.forEach(fin);if(G.conn)for(const k in G.conn)G.conn[k].quads.forEach(fin);
 /* caixas mínimas de 1/16 de espessura para planos finos (flores etc.) */
 const thick=b=>{const o=b.slice();for(let a=0;a<3;a++)if(o[a+3]-o[a]<1/16){const m=(o[a]+o[a+3])/2;o[a]=m-1/32;o[a+3]=m+1/32}return o};
 G.boxes=G.boxes.map(thick);G.cbox=G.cbox.map(thick);
 if(G.conn)for(const k in G.conn)G.conn[k].boxes=G.conn[k].boxes.map(thick);
 if(!G.boxes.length)G.boxes=[[0,0,0,1,1,1]];if(!G.cbox.length)G.cbox=G.boxes;
 return G}
function geoBlockFull(g){return geoFinish(geoBlock(g))}

/* caixas (colisão/seleção) de um bloco geo na posição x,y,z */
function geoBoxes(id,G,x,y,z,col){
 const base=col?G.cbox:G.boxes;if(!G.conn||x===undefined)return base;const out=base.slice(),dirs=['east','west','south','north'];
 for(const d of dirs){const [dx,dz]=DIRN[d],n=get(x+dx,y,z+dz);if(n!==id&&!isOpaque(n)&&!(GEO[n]&&GEO[n].group===G.group&&G.group))continue;
  const cc=G.ccol&&G.ccol[d];if(col&&cc)out.push(...cc);else if(G.conn[d])out.push(...G.conn[d].boxes)}
 return out}

function meshGeo(out,G,id,x,y,z,rx,rz){
 const C=CB[id];if(!C)return;const lt=[];
 for(let i=0;i<6;i++){const f=FACES[i],nx=x+f.d[0],ny=y+f.d[1],nz=z+f.d[2];lt[i]=[Math.max(skyAt(x,y,z),skyAt(nx,ny,nz))/15,Math.max(blkAt(x,y,z),blkAt(nx,ny,nz))/15]}
 let quads=G.quads;
 if(G.conn){quads=quads.slice();for(const d in G.conn){const [dx,dz]=DIRN[d],n=get(x+dx,y,z+dz);if(n===id||isOpaque(n)||(GEO[n]&&G.group&&GEO[n].group===G.group))quads.push(...G.conn[d].quads)}}
 for(const q of quads){if(q.cull>=0){const f=FACES[q.cull];if(isOpaque(get(x+f.d[0],y+f.d[1],z+f.d[2])))continue}
  const t=C.t[q.i],tu=(t%8)*16,tv=(t/8|0)*16,L=lt[q.i];
  quad(out,q.pts.map(p=>[rx+p[0],y+p[1],rz+p[2]]),(tu+q.u0*16)/128,(tv+q.v0*16)/128,(tu+q.u1*16)/128,(tv+q.v1*16)/128,L[0],L[1],q.s)}}

/* ---------- Molang mínimo (só o que o Blockbench usa) ---------- */
const MOLANG={'math.sin':a=>Math.sin(a*D2R),'math.cos':a=>Math.cos(a*D2R),'math.abs':Math.abs,'math.sqrt':Math.sqrt,'math.floor':Math.floor,'math.ceil':Math.ceil,'math.round':Math.round,
 'math.min':Math.min,'math.max':Math.max,'math.pow':Math.pow,'math.mod':(a,b)=>b?a%b:0,'math.clamp':(a,b,c)=>Math.min(Math.max(a,b),c),'math.lerp':(a,b,t)=>a+(b-a)*t,'math.pi':Math.PI,'math.random':()=>Math.random(),
 'math.asin':a=>Math.asin(a)/D2R,'math.acos':a=>Math.acos(a)/D2R,'math.atan':a=>Math.atan(a)/D2R,'math.exp':Math.exp,'math.ln':Math.log,'math.trunc':Math.trunc};
const MQ=['query.anim_time','query.life_time','query.modified_distance_moved','query.ground_speed','query.is_moving','query.time_stamp','query.delta_time'];
const EXPR=new Map();
function compileExpr(src){let s=String(src).toLowerCase().trim();if(EXPR.has(s))return EXPR.get(s);let f=()=>0;
 if(s.length<300&&/^[a-z0-9_.+\-*/%(),<>=!&|?:\s]*$/.test(s)){let ok=true;
  const js=s.replace(/[a-z_][a-z0-9_.]*/g,m=>{if(m in MOLANG)return 'M["'+m+'"]';if(MQ.includes(m))return 'Q["'+m+'"]';if(/^(variable|v|temp|t|context|c)\./.test(m))return '0';ok=false;return '0'});
  if(ok)try{const fn=new Function('M','Q','return ('+js+')');f=Q=>{const r=fn(MOLANG,Q);return Number.isFinite(r)?r:0}}catch{}}
 EXPR.set(s,f);return f}
const evalE=(e,Q)=>typeof e==='number'?e:typeof e==='string'?compileExpr(e)(Q):0;

/* valor de um canal de animação: vetor, expressão ou keyframes */
function animChan(v,Q,len,loop){
 if(Array.isArray(v))return [evalE(v[0],Q),evalE(v[1],Q),evalE(v[2],Q)];
 if(typeof v==='number'||typeof v==='string'){const n=evalE(v,Q);return [n,n,n]}
 if(!v||typeof v!=='object')return [0,0,0];
 if(Array.isArray(v.vector))return [evalE(v.vector[0],Q),evalE(v.vector[1],Q),evalE(v.vector[2],Q)];
 const ent=Object.keys(v).map(k=>[Number(k),k]).filter(e=>Number.isFinite(e[0])).sort((a,b)=>a[0]-b[0]);if(!ent.length)return [0,0,0];
 const ks=ent.map(e=>e[0]),raw={};for(const e of ent)raw[e[0]]=e[1]; /* "0.0" do GeckoLib nao casa com v[0] */
 const val=k=>{let o=v[raw[k]];if(o&&!Array.isArray(o)&&typeof o==='object'){o=o.post??o.pre??o;if(o&&!Array.isArray(o)&&typeof o==='object'&&Array.isArray(o.vector))o=o.vector}return Array.isArray(o)?[evalE(o[0],Q),evalE(o[1],Q),evalE(o[2],Q)]:[0,0,0]};
 let t=Q['query.anim_time'];if(len>0)t=loop?((t%len)+len)%len:Math.min(t,len);
 if(t<=ks[0])return val(ks[0]);if(t>=ks[ks.length-1])return val(ks[ks.length-1]);
 let i=0;while(ks[i+1]<t)i++;const a=val(ks[i]),b=val(ks[i+1]),f=(t-ks[i])/(ks[i+1]-ks[i]);return a.map((x,j)=>x+(b[j]-x)*f)}

async function loadAnim(path){if(!path)return null;const k=String(path);if(ANIC.has(k))return ANIC.get(k);
 const p=readJSONfile(k).then(j=>j&&j.animations&&typeof j.animations==='object'?j.animations:null);ANIC.set(k,p);return p}

/* ---------- modelo de mob ---------- */
function geoMob(g){
 const bones=g.bones.map(b=>({name:b.name,parent:null,pi:-1,pivot:b.pivot,rot:b.rot,bind:b.bind,hide:b.hide,mesh:null,cubes:b.cubes,_p:b.parent}));
 const by=new Map(bones.map((b,i)=>[b.name,i]));
 for(const b of bones)b.pi=b._p&&by.has(b._p)?by.get(b._p):-1;
 /* ordem: pais antes dos filhos */
 const order=[],seen=new Set(),visit=i=>{if(seen.has(i))return;seen.add(i);if(bones[i].pi>=0)visit(bones[i].pi);order.push(i)};bones.forEach((b,i)=>visit(i));
 for(const b of bones){if(b.hide||!b.cubes.length)continue;const data=[],src=g.bones.find(x=>x.name===b.name);src.bindRot=src.bind;
  for(const c of b.cubes)for(const f of cubeFaces(c,src,g.tw,g.th))quad(data,f.pts,f.u0,f.v0,f.u1,f.v1,1,0,FACES[f.i].s);
  if(data.length)b.mesh=mesh(data)}
 return {bones,order,tw:g.tw,th:g.th}}

const mT=(x,y,z)=>T(x,y,z);
function boneLocal(b,rot,pos,scl){const r=rot||[0,0,0],p=pos||[0,0,0],s=scl||[1,1,1],pv=b.pivot,tot=[b.rot[0]+r[0],b.rot[1]+r[1],b.rot[2]+r[2]];
 const S3=new Float32Array([s[0],0,0,0,0,s[1],0,0,0,0,s[2],0,0,0,0,1]);
 return chain(T(pv[0]+p[0],pv[1]+p[1],pv[2]+p[2]),RZ(tot[2]*D2R),RY(-tot[1]*D2R),RX(-tot[0]*D2R),S3,T(-pv[0],-pv[1],-pv[2]))}

/* pose procedural quando não há arquivo de animação: pernas/braços balançam pelo nome do osso */
function autoPose(name,k,sw,hostile){const n=name.toLowerCase();let a=0;
 if(/leg/.test(n)){const odd=/left/.test(n)||/[12]$/.test(n);a=sw*(odd?-1:1)}
 else if(/arm/.test(n)){if(hostile)return [-90+Math.sin(sw*3)*3,0,0];const odd=/left/.test(n)&&!/right/.test(n);a=sw*.8*(odd?1:-1)}
 return [a*40,0,0]}

function drawGeoMob(vp,m,K,l,die){
 const M=K.geo,A=K.anims,tex=K.gtex||(K.gtex=texture(mkChecker(64,64))),sc=(K.scale||1)/16,
  base=chain(vp,T(...m.pos),RY(m.yaw),RZ(die),S(sc),RY(Math.PI));
 gl.uniform3f(U.ov,1,l[0],l[1]);gl.bindTexture(gl.TEXTURE_2D,tex);
 const now=performance.now()/1000,moving=m.mv!==false,Q={'query.anim_time':0,'query.life_time':now,'query.modified_distance_moved':m.ph*1.5,'query.ground_speed':moving?1:0,'query.is_moving':moving?1:0,'query.time_stamp':now,'query.delta_time':.016};
 const poses=new Map(),use=(clip,t,once)=>{if(!clip)return;Q['query.anim_time']=t;const len=+clip.animation_length||0,loop=!once&&clip.loop!==false;
  for(const bn in clip.bones||{}){const c=clip.bones[bn];if(!c||typeof c!=='object')continue;const P=poses.get(bn)||{r:[0,0,0],p:[0,0,0],s:[1,1,1]};
   if(c.rotation!==undefined){const v=animChan(c.rotation,Q,len,loop);for(let i=0;i<3;i++)P.r[i]+=v[i]}
   if(c.position!==undefined){const v=animChan(c.position,Q,len,loop);for(let i=0;i<3;i++)P.p[i]+=v[i]}
   if(c.scale!==undefined){const v=animChan(c.scale,Q,len,loop);for(let i=0;i<3;i++)P.s[i]*=v[i]}
   poses.set(bn,P)}};
 if(A){const D=K.animDur||{};
  if(A.death&&(m.die>0||m.hp<=0))use(A.death,Math.min(m.die||0,D.death||m.die||0),true); /* morte: so o clip, congela no fim */
  else{if(A.idle)use(A.idle,now);
   if(K.fly&&A.fly)use(A.fly,now);else if(A.walk&&moving)use(A.walk,m.ph*1.5);
   if(A.hurt&&m.hurtT!=null&&m.hurtT<(D.hurt||.35))use(A.hurt,m.hurtT,true);
   if(A.attack&&m.atkT!=null&&m.atkT<(D.attack||.5))use(A.attack,m.atkT,true)}}
 const W=new Array(M.bones.length);
 for(const i of M.order){const b=M.bones[i],P=poses.get(b.name);let r=P&&P.r,p=P&&P.p,s=P&&P.s;
  if(!A&&moving){const ap=autoPose(b.name,K,Math.sin(m.ph),K.hostile);if(ap[0]||ap[1]||ap[2])r=ap}
  else if(!A&&K.hostile&&/arm/i.test(b.name))r=autoPose(b.name,K,0,true);
  const loc=boneLocal(b,r,p,s);W[i]=b.pi>=0?chain(W[b.pi],loc):chain(base,loc);
  if(b.mesh){gl.uniformMatrix4fv(U.m,false,W[i]);draw(b.mesh)}}}

/* carrega a geometria e as animações de um mob (async); guarda em K */
async function loadMobGeo(K,o){
 const gp=pv(o,'geometry','geometria');if(typeof gp!=='string'||!gp){K.geo=null;K.geoPath=null;K.anims=null;K.animDur=null;return}
 K.geoPath=gp;const key=gp+'|'+(pv(o,'geometry_id')||'');
 let M=GEOC.get(key);if(!M){M=readJSONfile(gp).then(j=>{const g=parseGeo(j,pv(o,'geometry_id'));return g?geoMob(g):null});GEOC.set(key,M)}
 K.geo=await M;if(!K.geo){console.warn('geometry não carregou:',gp);K.geoPath=null;K.anims=null;K.animDur=null;return}
 let an=pv(o,'animations','animacoes','animation','animacao'),file=null,names={};
 if(typeof an==='string')file=an;else if(an&&typeof an==='object'){file=an.file||an.arquivo||null;names=an}
 if(!file){K.anims=null;K.animDur=null;return}
 const all=await loadAnim(file);if(!all){K.anims=null;K.animDur=null;return}
 const find=n=>n&&all[n]?all[n]:null,keys=Object.keys(all);
 const walk=find(names.walk||names.andar)||all[keys.find(k=>/walk|andar/i.test(k))||keys[0]],idle=find(names.idle||names.parado)||(keys.find(k=>/idle|parado/i.test(k))?all[keys.find(k=>/idle|parado/i.test(k))]:null);
 const taken=new Set([walk,idle].filter(Boolean));
 const pick=(nm,re)=>{const c=find(nm)||all[keys.find(k=>re.test(k)&&!taken.has(all[k]))];if(c)taken.add(c);return c||null};
 const attack=pick(names.attack||names.ataque,/attack|physical|swing|strike/i),
  hurt=pick(names.hurt||names.dano,/hurt|damaged/i),
  death=pick(names.death||names.morte,/death|dying/i),
  fly=pick(names.fly||names.voar,/(^|[._])fly(ing)?([._]|$)|flight/i);
 K.anims={walk:walk||null,idle:idle&&idle!==walk?idle:null,attack,hurt,death,fly};
 K.animDur={};for(const k in K.anims)K.animDur[k]=K.anims[k]?+K.anims[k].animation_length||0:0}

/* imagem de textura do mob: se for o dobro da altura declarada (ex.: skin 64x64 num modelo 64x32), usa só a metade de cima */
function geoTexImg(img,K){const g=K.geo;if(g&&img.width===g.tw&&img.height===g.th*2){const c=document.createElement('canvas');c.width=g.tw;c.height=g.th;c.getContext('2d').drawImage(img,0,0);return c}return img}
