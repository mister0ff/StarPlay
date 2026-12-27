'use strict';
/* ---------- geometry/ e animations/ (Bedrock + Blockbench .bbmodel) ----------
   Formatos aceitos no campo "geometry" de bloco/item/mob:
   - Bedrock 1.12 "minecraft:geometry" e 1.8 "geometry.nome" (.json, com ou sem extensão)
   - Blockbench .bbmodel (meta.model_format bedrock/modded_entity/free/java_block):
     elements cube/mesh, outliner com grupos/pivôs/rotação/visibilidade, box UV ou
     per-face UV (uv_rotation, uv_size negativo = espelho), inflate, mirror_uv, shade,
     textura embutida (textures[].source) e animações próprias dentro do arquivo.
   Conversão .bbmodel -> convenção interna (a mesma do exportador Bedrock do Blockbench):
   - bedrock/modded_entity: eixo X espelhado (origin.x=-to.x, pivô x negado,
     rotação x/y negadas, UV de cima/baixo invertida no V);
   - free (genérico, frente +Z): gira 180° no Y pra frente ficar -Z;
   - java_block: coordenadas 0..16 viram -8..8 em x/z.
   Convenção interna: mob pés y=0 frente -Z; bloco x/z -8..8, y 0..16 (pixels).
   Ossos especiais de bloco: "connect_north|east|south|west" (braços que ligam a
   vizinhos, ex. cerca) e "collision", "collision_north|..." (colisão, não desenha).
   Limites honestos: locator/null_object e partículas/timeline de animação são
   ignorados (com aviso), molang é só o mínimo abaixo, mesh livre vira quads das
   faces (sem skinning/armature). */
const GEOC=new Map(),ANIC=new Map(),GEOPARSE=new Map(),D2R=Math.PI/180;
var ITEMGEO=typeof ITEMGEO!=='undefined'?ITEMGEO:{}; /* item com geometry 3D, por id */
var ARMORGEO=typeof ARMORGEO!=='undefined'?ARMORGEO:{}; /* 0.36: armadura com modelo .json vestida, por id */
var DYNIDS=typeof DYNIDS!=='undefined'?DYNIDS:[]; /* blocos geo dinâmicos (textura cheia/animação) */
var dynDirty=true;
const jsonPath=p=>{p=String(p||'');return /\.(json|bbmodel)$/i.test(p)?p:p+'.json'};
async function readJSONfile(p){p=String(p||'');
 const cands=/\.(json|bbmodel)$/i.test(p)?[p]:[p+'.json',p+'.bbmodel',p];
 for(const c of cands){const u=FILEMAP.get(fkey(c));if(u)return getObj(u)}
 for(const c of cands){const j=await getObj(c);if(j)return j}return null}
/* parse com cache: o mesmo arquivo serve mob/bloco/item sem reler */
function loadModelGeo(path,id){const key=path+'|'+(id||'');let p=GEOPARSE.get(key);
 if(!p){p=readJSONfile(path).then(j=>j?parseGeo(j,id):null);GEOPARSE.set(key,p)}return p}

const v3ok=a=>Array.isArray(a)&&a.length>=3&&a.slice(0,3).every(Number.isFinite);
const v3=(a,d)=>v3ok(a)?a.slice(0,3).map(Number):d.slice();

/* ---------- parse Bedrock ---------- */
function parseGeo(j,want){
 if(!j||typeof j!=='object')return null;
 if(j.meta||Array.isArray(j.elements)||Array.isArray(j.outliner))return parseBBModel(j);
 let e=null,tw=64,th=64;
 if(Array.isArray(j['minecraft:geometry'])){
  e=j['minecraft:geometry'].find(x=>want&&x&&x.description&&x.description.identifier===want)||j['minecraft:geometry'][0];
  if(!e)return null;const d=e.description||{};tw=+d.texture_width||64;th=+d.texture_height||64}
 else{let key=null;const ks=Object.keys(j).filter(k=>k.startsWith('geometry.'));
  if(want)key=ks.find(k=>k===want||k.split(':')[0]===want);key=key||ks[0];if(!key)return null;
  e=j[key];if(!e||typeof e!=='object')return null;tw=+e.texturewidth||64;th=+e.textureheight||64}
 const bones=(Array.isArray(e.bones)?e.bones:[]).filter(b=>b&&typeof b==='object'&&b.name).map(b=>({name:String(b.name),parent:b.parent?String(b.parent):null,
  pivot:v3(b.pivot,[0,0,0]),rot:v3(b.rotation,[0,0,0]),bind:v3(b.bind_pose_rotation,[0,0,0]),mirror:!!b.mirror,hide:!!(b.neverRender||b.never_render),
  cubes:(Array.isArray(b.cubes)?b.cubes:[]).filter(c=>c&&v3ok(c.origin)&&v3ok(c.size)),_b:b}));
 return {tw,th,bones,format:'bedrock'}}

/* ---------- parse .bbmodel ---------- */
/* transformações por formato: ponto, rotação e canal de animação */
const BBX={
 bedrock:{pt:p=>[-p[0],p[1],p[2]],rot:r=>[-r[0],-r[1],r[2]],pos:p=>[-p[0],p[1],p[2]],mirror:true},
 free:{pt:p=>[-p[0],p[1],-p[2]],rot:r=>[-r[0],r[1],-r[2]],pos:p=>[-p[0],p[1],-p[2]],spin:true},
 java:{pt:p=>[p[0]-8,p[1],p[2]-8],rot:r=>r.slice(),pos:p=>p.slice()}};
function bbKind(fmt){fmt=String(fmt||'').toLowerCase();
 if(fmt==='bedrock'||fmt==='bedrock_old'||fmt==='modded_entity')return 'bedrock';
 if(fmt==='java_block')return 'java';return 'free'}
function parseBBModel(j){
 const fmt=(j.meta&&j.meta.model_format)||'free',kind=bbKind(fmt),X=BBX[kind];
 const res=j.resolution||{},tw=+res.width||64,th=+res.height||64;
 const textures=(Array.isArray(j.textures)?j.textures:[]).map(t=>({name:t&&t.name||'',source:t&&typeof t.source==='string'?t.source:null,
  width:+t.width||tw,height:+t.height||th}));
 /* animações primeiro: quem é alvo de animator ganha osso próprio */
 const anims=bbAnims(j,X),targeted=new Set();
 for(const a of Array.isArray(j.animations)?j.animations:[]){const an=a&&a.animators||{};
  for(const k of Object.keys(an))targeted.add(k)}
 const els=new Map();let warned=false;
 for(const el of Array.isArray(j.elements)?j.elements:[]){if(!el||typeof el!=='object')continue;
  if(el.type&&el.type!=='cube'&&el.type!=='mesh'){if(!warned){warned=true;console.warn('bbmodel: elemento ignorado (locator/null/etc):',el.type,el.name||'')}continue}
  els.set(el.uuid||('el'+els.size),el)}
 const bones=[],usedNames=new Map();
 const uniq=n=>{n=String(n||'bone');const c=(usedNames.get(n)||0)+1;usedNames.set(n,c);return c>1?n+'#'+c:n};
 const convCube=el=>{
  if(el.type==='mesh')return convMesh(el,X);
  const from=v3(el.from,[0,0,0]),to=v3(el.to,[0,0,0]);
  const lo=[Math.min(from[0],to[0]),Math.min(from[1],to[1]),Math.min(from[2],to[2])],
        hi=[Math.max(from[0],to[0]),Math.max(from[1],to[1]),Math.max(from[2],to[2])];
  const a=X.pt(lo),b=X.pt(hi),origin=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.min(a[2],b[2])],
        size=[hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]];
  const c={origin,size,inflate:+el.inflate||0,mirror:!!el.mirror_uv,shade:el.shade!==false};
  if(v3ok(el.rotation)&&(el.rotation[0]||el.rotation[1]||el.rotation[2])){c.rotation=X.rot(v3(el.rotation,[0,0,0]));c.pivot=X.pt(v3(el.origin,[0,0,0]))}
  if(el.box_uv){const o=Array.isArray(el.uv_offset)?el.uv_offset:[0,0];c.uv=[+o[0]||0,+o[1]||0]}
  else{const uv={};const faces=el.faces&&typeof el.faces==='object'?el.faces:{};
   for(const f of ['north','south','east','west','up','down']){const q=faces[f];
    if(!q||q.texture===null||q.enabled===false||!Array.isArray(q.uv)||q.uv.length<4)continue;
    let [x1,y1,x2,y2]=q.uv.map(Number);if(![x1,y1,x2,y2].every(Number.isFinite))continue;
    let name=f,rot=((+q.rotation||0)%360+360)%360;
    if(X.mirror&&(f==='up'||f==='down'))[y1,y2]=[y2,y1]; /* exportador Bedrock inverte cima/baixo */
    if(X.spin){name={east:'west',west:'east',north:'south',south:'north'}[f]||f;if(f==='up'||f==='down')rot=(rot+180)%360}
    uv[name]={uv:[x1,y1],uv_size:[x2-x1,y2-y1],uv_rotation:rot,texture:Number.isInteger(q.texture)?q.texture:0}}
   c.uv=Object.keys(uv).length?uv:[0,0]}
  return c};
 const convMesh=(el,X)=>{
  const verts=el.vertices||{},faces=[];
  for(const fk in el.faces||{}){const f=el.faces[fk];if(!f||!Array.isArray(f.vertices)||f.vertices.length<3||f.texture===null)continue;
   let pts=f.vertices.map(k=>verts[k]).filter(v3ok).map(p=>X.pt(v3(p,[0,0,0])));
   let uvs=f.vertices.map(k=>f.uv&&Array.isArray(f.uv[k])?[+f.uv[k][0]||0,+f.uv[k][1]||0]:[0,0]);
   if(pts.length<3)continue;if(X.mirror){pts=pts.reverse();uvs=uvs.reverse()} /* espelho inverte o winding */
   faces.push({pts,uvs,tex:Number.isInteger(f.texture)?f.texture:0})}
  if(!faces.length){console.warn('bbmodel: mesh sem faces utilizáveis ignorada:',el.name||'');return null}
  const all=faces.flatMap(f=>f.pts),lo=[0,1,2].map(a=>Math.min(...all.map(p=>p[a]))),hi=[0,1,2].map(a=>Math.max(...all.map(p=>p[a])));
  const c={_mesh:faces,origin:lo,size:[hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]],shade:el.shade!==false};
  if(v3ok(el.rotation)&&(el.rotation[0]||el.rotation[1]||el.rotation[2])){c.rotation=X.rot(v3(el.rotation,[0,0,0]));c.pivot=X.pt(v3(el.origin,[0,0,0]))}
  return c};
 const placed=new Set();
 const addElement=(el,parentBone)=>{
  if(el.visibility===false||el.export===false)return;
  const cube=convCube(el);if(!cube)return;placed.add(el.uuid);
  if(parentBone&&!targeted.has(el.uuid)){parentBone.cubes.push(cube);return}
  bones.push({name:uniq(el.name||'elemento'),parent:parentBone?parentBone.name:null,
   pivot:X.pt(v3(el.origin,[0,0,0])),rot:[0,0,0],bind:[0,0,0],mirror:false,hide:false,cubes:[cube]})};
 const walkGroup=(g,parentName)=>{
  if(!g||typeof g!=='object')return;
  const bone={name:uniq(g.name||'grupo'),parent:parentName,pivot:X.pt(v3(g.origin,[0,0,0])),
   rot:X.rot(v3(g.rotation,[0,0,0])),bind:[0,0,0],mirror:!!g.mirror_uv,
   hide:g.visibility===false||g.export===false,cubes:[]};
  bones.push(bone);
  for(const ch of Array.isArray(g.children)?g.children:[]){
   if(typeof ch==='string'){const el=els.get(ch);if(el)addElement(el,bone)}
   else walkGroup(ch,bone.name)}};
 for(const o of Array.isArray(j.outliner)?j.outliner:[]){
  if(typeof o==='string'){const el=els.get(o);if(el)addElement(el,null)}
  else walkGroup(o,null)}
 for(const el of els.values())if(!placed.has(el.uuid))addElement(el,null); /* fora do outliner: osso raiz */
 return {tw,th,bones,format:fmt,animations:anims,textures}}
/* animações do .bbmodel -> clips no formato Bedrock interno */
function bbAnims(j,X){
 const list=Array.isArray(j.animations)?j.animations:[];if(!list.length)return null;
 const out={};
 for(const a of list){if(!a||typeof a!=='object')continue;
  const name=String(a.name||'animation'),clip={loop:a.loop==='loop'?true:a.loop==='hold'?'hold_on_last_frame':false,
   animation_length:+a.length||0,bones:{}};
  const animators=a.animators&&typeof a.animators==='object'?a.animators:{};
  for(const uuid of Object.keys(animators)){const an=animators[uuid];
   if(!an||an.type==='effect'||!Array.isArray(an.keyframes))continue;
   const bn=String(an.name||uuid),bone=clip.bones[bn]||(clip.bones[bn]={});
   for(const kf of an.keyframes){if(!kf||!['rotation','position','scale'].includes(kf.channel))continue;
    const dps=Array.isArray(kf.data_points)&&kf.data_points.length?kf.data_points:[{}];
    const val=dp=>['x','y','z'].map(ax=>{const v=dp?dp[ax]:0;
     return typeof v==='string'&&v.trim()!==''&&!Number.isFinite(+v)?v:(+v||0)});
    const conv=v=>kf.channel==='scale'?v.slice():kf.channel==='position'?X.pos(v.map(x=>typeof x==='number'?x:0)).map((n,i)=>typeof v[i]==='string'?negExpr(v[i],n!==v[i]):n)
     :X.rot(v.map(x=>typeof x==='number'?x:0)).map((n,i)=>typeof v[i]==='string'?negExpr(v[i],n!==v[i]):n);
    const post=conv(val(dps[dps.length-1])),pre=dps.length>1?conv(val(dps[0])):post;
    const ch=bone[kf.channel]||(bone[kf.channel]={});
    const entry={pre,post,lerp_mode:kf.interpolation||'linear'};
    const bez=(t,v)=>Array.isArray(v)?{t:Array.isArray(t)?t.map(Number):[0,0,0],
      v:conv(v.map(x=>+x||0))}:null;
    entry._bezL=bez(kf.bezier_left_time,kf.bezier_left_value);
    entry._bezR=bez(kf.bezier_right_time,kf.bezier_right_value);
    ch[String(+kf.time||0)]=entry}}
  out[name]=clip}
 return Object.keys(out).length?out:null}
const negExpr=(s,neg)=>neg?'-('+s+')':s;

/* rotação no sinal do Bedrock (x e y invertidos), graus; ordem X, Y, Z */
function rotPt(p,pv,r){let x=p[0]-pv[0],y=p[1]-pv[1],z=p[2]-pv[2];
 const ax=-r[0]*D2R,ay=-r[1]*D2R,az=r[2]*D2R;let c=Math.cos(ax),s=Math.sin(ax);[y,z]=[y*c-z*s,y*s+z*c];
 c=Math.cos(ay);s=Math.sin(ay);[x,z]=[x*c+z*s,-x*s+z*c];c=Math.cos(az);s=Math.sin(az);[x,y]=[x*c-y*s,x*s+y*c];
 return [x+pv[0],y+pv[1],z+pv[2]]}

/* faces de uma caixa. índice como FACES do motor: 0:+x(east) 1:-x(west) 2:+y(up) 3:-y(down) 4:+z(south) 5:-z(north)
   Cada face sai com uvs por canto (sup-esq, sup-dir, inf-dir, inf-esq vistos de fora),
   já com uv_rotation (giro horário da textura) e uv_size negativo (espelho) aplicados. */
const FN={east:0,west:1,up:2,down:3,south:4,north:5};
function cubeFaces(c,bone,tw,th){
 const shade=c.shade!==false;
 if(c._mesh){const out=[];
  for(const f of c._mesh){let pts=f.pts.map(p=>p.slice());
   if(Array.isArray(c.rotation)&&c.rotation.length>=3)pts=pts.map(p=>rotPt(p,c.pivot||[0,0,0],c.rotation));
   if(bone&&Array.isArray(bone.bindRot)&&(bone.bindRot[0]||bone.bindRot[1]||bone.bindRot[2]))pts=pts.map(p=>rotPt(p,bone.pivot,bone.bindRot));
   out.push({i:-1,pts,uvs:f.uvs.map(q=>[q[0]/tw,q[1]/th]),tex:f.tex||0,shade})}
  return out}
 const o=c.origin,[w,h,d]=c.size,inf=+c.inflate||0,mir=c.mirror!==undefined?!!c.mirror:!!(bone&&bone.mirror),R=new Array(6),RT=new Array(6).fill(0),RR=new Array(6).fill(0);
 if(Array.isArray(c.uv)&&c.uv.length>=2){const u=+c.uv[0],v=+c.uv[1];
  R[0]=[u,v+d,d,h];R[1]=[u+d+w,v+d,d,h];R[2]=[u+d,v,w,d];R[3]=[u+d+w,v,w,d];R[4]=[u+2*d+w,v+d,w,h];R[5]=[u+d,v+d,w,h];
  if(mir){[R[0],R[1]]=[R[1],R[0]];for(let i=0;i<6;i++)R[i]=[R[i][0]+R[i][2],R[i][1],-R[i][2],R[i][3]]}}
 else if(c.uv&&typeof c.uv==='object')for(const f in c.uv){const i=FN[f],q=c.uv[f];if(i===undefined||!q||!Array.isArray(q.uv))continue;
  const s=Array.isArray(q.uv_size)?q.uv_size:[0,0];R[i]=[+q.uv[0],+q.uv[1],+s[0],+s[1]];
  RT[i]=Number.isInteger(q.texture)?q.texture:0;RR[i]=((+q.uv_rotation||0)%360+360)%360}
 else return [];
 const out=[];
 for(let i=0;i<6;i++){const r=R[i];if(!r||!r.every(Number.isFinite)||!r[2]||!r[3])continue;
  const F=FACES[i];let pts=F.c.map(k=>[o[0]-inf+k[0]*(w+2*inf),o[1]-inf+k[1]*(h+2*inf),o[2]-inf+k[2]*(d+2*inf)]);
  if(Array.isArray(c.rotation)&&c.rotation.length>=3){const pv=Array.isArray(c.pivot)&&c.pivot.length>=3?c.pivot:[0,0,0];pts=pts.map(p=>rotPt(p,pv,c.rotation))}
  if(bone&&Array.isArray(bone.bindRot)&&(bone.bindRot[0]||bone.bindRot[1]||bone.bindRot[2]))pts=pts.map(p=>rotPt(p,bone.pivot,bone.bindRot));
  const du=r[2]>0?.02:-.02,dv=r[3]>0?.02:-.02;
  let uvs=[[(r[0]+du)/tw,(r[1]+dv)/th],[(r[0]+r[2]-du)/tw,(r[1]+dv)/th],
           [(r[0]+r[2]-du)/tw,(r[1]+r[3]-dv)/th],[(r[0]+du)/tw,(r[1]+r[3]-dv)/th]];
  const rot=RR[i];if(rot===90)uvs=[uvs[3],uvs[0],uvs[1],uvs[2]];
  else if(rot===180)uvs=[uvs[2],uvs[3],uvs[0],uvs[1]];
  else if(rot===270)uvs=[uvs[1],uvs[2],uvs[3],uvs[0]];
  out.push({i,pts,uvs,tex:RT[i],shade,
   u0:Math.min(...uvs.map(q=>q[0])),v0:Math.min(...uvs.map(q=>q[1])),
   u1:Math.max(...uvs.map(q=>q[0])),v1:Math.max(...uvs.map(q=>q[1]))})}
 return out}
/* quad/polígono com UV por canto (fan); mesma ordem de triângulos do quad() do motor */
function quadUV(out,pts,uvs,sky,blk,sh){const pl=packL(sky,blk);
 for(let i=1;i+1<pts.length;i++)for(const k of [0,i+1,i])out.push(...pts[k],uvs[k][0],uvs[k][1],pl,0,sh)}

/* rotações herdadas (bone.rotation) ao longo dos pais */
function chainRot(g,b,pts){const seen=new Set();let cur=b;
 while(cur&&!seen.has(cur.name)){seen.add(cur.name);if(cur.rot[0]||cur.rot[1]||cur.rot[2])pts=pts.map(p=>rotPt(p,cur.pivot,cur.rot));cur=cur.parent?g.bones.find(x=>x.name===cur.parent):null}
 return pts}

/* ---------- modelo de bloco ---------- */
const DIRN={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]};
function geoBlock(g){
 const G={quads:[],boxes:[],conn:null,cbox:null,ccol:null,tw:g.tw,th:g.th};
 const addBox=(list,pts)=>{let a=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const p of pts)for(let k=0;k<3;k++){a[k]=Math.min(a[k],p[k]);a[k+3]=Math.max(a[k+3],p[k])}list.push(a)};
 for(const b of g.bones){const nm=b.name.toLowerCase(),cm=nm.match(/^connect_(north|south|east|west)$/),col=nm.match(/^collision(?:_(north|south|east|west))?$/);
  b.bindRot=b.bind;const conv=p=>[(p[0]+8)/16,p[1]/16,(p[2]+8)/16],hasB=b.bind[0]||b.bind[1]||b.bind[2];
  for(const c of b.cubes){
   if(col){let pts=c._mesh?c._mesh.flatMap(f=>f.pts):[0,1,2,3,4,5].map(i=>FACES[i].c.map(k=>[c.origin[0]+k[0]*c.size[0],c.origin[1]+k[1]*c.size[1],c.origin[2]+k[2]*c.size[2]])).flat();
    if(Array.isArray(c.rotation)&&c.rotation.length>=3)pts=pts.map(p=>rotPt(p,c.pivot||[0,0,0],c.rotation));if(hasB)pts=pts.map(p=>rotPt(p,b.pivot,b.bind));
    pts=chainRot(g,b,pts).map(conv);const k=col[1];if(k){(G.ccol||(G.ccol={}));(G.ccol[k]||(G.ccol[k]=[]));addBox(G.ccol[k],pts)}else addBox(G.cbox||(G.cbox=[]),pts);continue}
   if(b.hide)continue;
   const faces=cubeFaces(c,b,g.tw,g.th).map(f=>({i:f.i,pts:chainRot(g,b,f.pts).map(conv),uvs:f.uvs,tex:f.tex,shade:f.shade}));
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
 const ni=i=>{if(flip&&i===2)return 3;if(flip&&i===3)return 2;if(i<2||i>3){const v=[i===0?1:i===1?-1:0,i===4?1:i===5?-1:0],x=v[0]*c+v[1]*s,z=-v[0]*s+v[1]*c;return x>.5?0:x<-.5?1:z>.5?4:5}return i};
 const O={quads:G.quads.map(q=>({i:ni(q.i),pts:q.pts.map(tp),uvs:q.uvs,tex:q.tex,shade:q.shade})),boxes:G.boxes.map(tb),cbox:G.cbox.map(tb),conn:null,ccol:null,tw:G.tw,th:G.th};
 if(flip)O.quads.forEach(q=>q.pts.reverse()); /* uvs ficam por índice: textura vira junto, como antes */
 return O}

/* cull por limite do bloco e sombreamento pela normal */
function geoFinish(G){
 const fin=q=>{const p=q.pts;q.cull=-1;
  /* 0.35 modelo maior que 1 bloco: cull por vizinho opaco SO quando o quad
     inteiro esta dentro da celula e a face exatamente no limite (coberta).
     Quad que sai da celula nunca some pedaco por vizinho. */
  q.big=p.some(x=>x[0]<-.001||x[0]>1.001||x[1]<-.001||x[1]>1.001||x[2]<-.001||x[2]>1.001);
  q.center=[0,1,2].map(a=>p.reduce((s,x)=>s+x[a],0)/p.length);
  if(!q.big)for(let a=0;a<3;a++){const v=p[0][a];if(p.every(x=>Math.abs(x[a]-v)<1e-4)){if(v<1e-4)q.cull=a*2+1;else if(v>1-1e-4)q.cull=a*2;}}
  if(q.cull>=0){const a=q.cull>>1,neg=q.cull&1;q.cull=a===0?(neg?1:0):a===1?(neg?3:2):(neg?5:4)}
  if(q.shade===false){q.s=1;return}
  const u=[p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]],v=[p[p.length-1][0]-p[0][0],p[p.length-1][1]-p[0][1],p[p.length-1][2]-p[0][2]];
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n)||1;n=n.map(x=>x/l);
  q.s=.66*n[0]*n[0]+.82*n[2]*n[2]+(q.i===3?.55:1)*n[1]*n[1]};
 G.quads.forEach(fin);if(G.conn)for(const k in G.conn)G.conn[k].quads.forEach(fin);
 const thick=b=>{const o=b.slice();for(let a=0;a<3;a++)if(o[a+3]-o[a]<1/16){const m=(o[a]+o[a+3])/2;o[a]=m-1/32;o[a+3]=m+1/32}return o};
 G.boxes=G.boxes.map(thick);G.cbox=G.cbox.map(thick);
 if(G.conn)for(const k in G.conn)G.conn[k].boxes=G.conn[k].boxes.map(thick);
 if(!G.boxes.length)G.boxes=[[0,0,0,1,1,1]];if(!G.cbox.length)G.cbox=G.boxes;
 /* caixa geral do modelo (pode passar de 1 bloco): luz, alcance de colisao/mira */
 G.bbox=[1e9,1e9,1e9,-1e9,-1e9,-1e9];
 for(const b of G.boxes)for(let a=0;a<3;a++){G.bbox[a]=Math.min(G.bbox[a],b[a]);G.bbox[a+3]=Math.max(G.bbox[a+3],b[a+3])}
 G.big=G.bbox.some((v,a)=>a<3?v<-.001:v>1.001);
 G.reach=Math.min(4,Math.max(0,Math.ceil(Math.max(-G.bbox[0],G.bbox[3]-1,-G.bbox[2],G.bbox[5]-1))));
 G.reachY=Math.min(4,Math.max(0,Math.ceil(Math.max(-G.bbox[1],G.bbox[4]-1))));
 return G}
function geoBlockFull(g){return geoFinish(geoBlock(g))}

/* caixas (colisão/seleção) de um bloco geo na posição x,y,z */
function geoBoxes(id,G,x,y,z,col){
 const base=col?G.cbox:G.boxes;if(!G.conn||x===undefined)return base;const out=base.slice(),dirs=['east','west','south','north'];
 for(const d of dirs){const [dx,dz]=DIRN[d],n=get(x+dx,y,z+dz);if(n!==id&&!isOpaque(n)&&!(GEO[n]&&GEO[n].group===G.group&&G.group))continue;
  const cc=G.ccol&&G.ccol[d];if(col&&cc)out.push(...cc);else if(G.conn[d])out.push(...G.conn[d].boxes)}
 return out}

/* bloco geo comum: UV do modelo mapeada num quadro 16x16 do atlas (chunk).
   Bloco com textura cheia/animação (G.dyn) NÃO entra no chunk: é desenhado
   dinâmico com a textura inteira em drawDynBlocks, sem borrão de 16px. */
function meshGeo(out,G,id,x,y,z,rx,rz){
 if(G.dyn)return;
 const C=CB[id];if(!C)return;const lt=[];
 for(let i=0;i<6;i++){const f=FACES[i],nx=x+f.d[0],ny=y+f.d[1],nz=z+f.d[2];lt[i]=[Math.max(skyAt(x,y,z),skyAt(nx,ny,nz))/15,Math.max(blkAt(x,y,z),blkAt(nx,ny,nz))/15]}
 let quads=G.quads;
 if(G.conn){quads=quads.slice();for(const d in G.conn){const [dx,dz]=DIRN[d],n=get(x+dx,y,z+dz);if(n===id||isOpaque(n)||(GEO[n]&&G.group&&GEO[n].group===G.group))quads.push(...G.conn[d].quads)}}
 for(const q of quads){if(q.cull>=0){const f=FACES[q.cull];if(isOpaque(get(x+f.d[0],y+f.d[1],z+f.d[2])))continue}
  const t=C.t[q.i<0?4:q.i],tu=(t%8)*16,tv=(t/8|0)*16;
  let L=lt[q.i<0?2:q.i];
  if(q.big){const cx=x+Math.floor(q.center[0]),cy=y+Math.floor(q.center[1]),cz=z+Math.floor(q.center[2]),
    f=FACES[q.i<0?2:q.i]; /* luz onde o pedaco grande esta, nao so na celula de origem */
   L=[Math.max(skyAt(cx,cy,cz),skyAt(cx+f.d[0],cy+f.d[1],cz+f.d[2]))/15,
      Math.max(blkAt(cx,cy,cz),blkAt(cx+f.d[0],cy+f.d[1],cz+f.d[2]))/15]}
  quadUV(out,q.pts.map(p=>[rx+p[0],y+p[1],rz+p[2]]),q.uvs.map(uv=>[(tu+uv[0]*16)/128,(tv+uv[1]*16)/128]),L[0],L[1],q.s)}}

/* ---------- Molang mínimo (só o que o Blockbench usa) ---------- */
const MOLANG={'math.sin':a=>Math.sin(a*D2R),'math.cos':a=>Math.cos(a*D2R),'math.abs':Math.abs,'math.sqrt':Math.sqrt,'math.floor':Math.floor,'math.ceil':Math.ceil,'math.round':Math.round,
 'math.min':Math.min,'math.max':Math.max,'math.pow':Math.pow,'math.mod':(a,b)=>b?a%b:0,'math.clamp':(a,b,c)=>Math.min(Math.max(a,b),c),'math.lerp':(a,b,t)=>a+(b-a)*t,'math.pi':Math.PI,'math.random':()=>Math.random(),
 'math.asin':a=>Math.asin(a)/D2R,'math.acos':a=>Math.acos(a)/D2R,'math.atan':a=>Math.atan(a)/D2R,'math.exp':Math.exp,'math.ln':Math.log,'math.trunc':Math.trunc};
const MQ=['query.anim_time','query.life_time','query.modified_distance_moved','query.ground_speed','query.is_moving','query.time_stamp','query.delta_time'];
const EXPR=new Map();
function compileExpr(src){let s=String(src).toLowerCase().trim();if(EXPR.has(s))return EXPR.get(s);let f=()=>0;
 if(s.length<300&&/^[a-z0-9_.+\-*/%(),<>=!&|?:\s]*$/.test(s)){let ok=true;
  const js=s.replace(/[a-z_][a-z0-9_.]*/g,m=>{if(m in MOLANG)return 'M["'+m+'"]';if(MQ.includes(m))return 'Q["'+m+'"]';if(/^(variable|v|temp|t|context|c|query|q)\./.test(m))return '(Q["'+m+'"]||0)';ok=false;return '0' /* 0.62 Molang com variavel no motor */});
  if(ok)try{const fn=new Function('M','Q','return ('+js+')');f=Q=>{const r=fn(MOLANG,Q);return Number.isFinite(r)?r:0}}catch{}}
 EXPR.set(s,f);return f}
const evalE=(e,Q)=>typeof e==='number'?e:typeof e==='string'?compileExpr(e)(Q):0;

/* ---------- animações: keyframes completos ----------
   Bedrock/GeckoLib: {"0.0":{pre,post,lerp_mode,easing}} ou {"0.0":[x,y,z]};
   .bbmodel convertido pra esse mesmo formato (com _bezL/_bezR).
   Interpolação do trecho: step segura o valor; catmullrom se qualquer ponta
   for catmullrom (vizinhos entram, com volta no loop); bezier aproximado
   pelos handles; easing (GeckoLib) aplicado no fator; resto linear.
   loop: true gira, false/"hold_on_last_frame" congela no fim. */
const EASE={linear:f=>f,
 easeinquad:f=>f*f,easeoutquad:f=>1-(1-f)*(1-f),easeinoutquad:f=>f<.5?2*f*f:1-Math.pow(-2*f+2,2)/2,
 easeincubic:f=>f*f*f,easeoutcubic:f=>1-Math.pow(1-f,3),easeinoutcubic:f=>f<.5?4*f*f*f:1-Math.pow(-2*f+2,3)/2,
 easeinquart:f=>f*f*f*f,easeoutquart:f=>1-Math.pow(1-f,4),easeinoutquart:f=>f<.5?8*f*f*f*f:1-Math.pow(-2*f+2,4)/2,
 easeinquint:f=>Math.pow(f,5),easeoutquint:f=>1-Math.pow(1-f,5),easeinoutquint:f=>f<.5?16*Math.pow(f,5):1-Math.pow(-2*f+2,5)/2,
 easeinsine:f=>1-Math.cos(f*Math.PI/2),easeoutsine:f=>Math.sin(f*Math.PI/2),easeinoutsine:f=>-(Math.cos(Math.PI*f)-1)/2,
 easeinexpo:f=>f?Math.pow(2,10*f-10):0,easeoutexpo:f=>f>=1?1:1-Math.pow(2,-10*f),
 easeincirc:f=>1-Math.sqrt(1-f*f),easeoutcirc:f=>Math.sqrt(1-(f-1)*(f-1)),
 easeinback:f=>2.70158*f*f*f-1.70158*f*f,easeoutback:f=>1+2.70158*Math.pow(f-1,3)+1.70158*Math.pow(f-1,2),
 easeoutbounce:f=>{const n=7.5625,d=2.75;return f<1/d?n*f*f:f<2/d?n*(f-=1.5/d)*f+.75:f<2.5/d?n*(f-=2.25/d)*f+.9375:n*(f-=2.625/d)*f+.984375},
 easeinbounce:f=>1-EASE.easeoutbounce(1-f)};
function kfVal(o,Q){if(o&&!Array.isArray(o)&&typeof o==='object'&&Array.isArray(o.vector))o=o.vector;
 if(Array.isArray(o))return [evalE(o[0],Q),evalE(o[1],Q),evalE(o[2],Q)];
 if(typeof o==='number'||typeof o==='string'){const n=evalE(o,Q);return [n,n,n]}return [0,0,0]}
function animChan(v,Q,len,loop){
 if(Array.isArray(v))return [evalE(v[0],Q),evalE(v[1],Q),evalE(v[2],Q)];
 if(typeof v==='number'||typeof v==='string'){const n=evalE(v,Q);return [n,n,n]}
 if(!v||typeof v!=='object')return [0,0,0];
 if(Array.isArray(v.vector))return [evalE(v.vector[0],Q),evalE(v.vector[1],Q),evalE(v.vector[2],Q)];
 const ent=Object.keys(v).map(k=>[Number(k),k]).filter(e=>Number.isFinite(e[0])).sort((a,b)=>a[0]-b[0]);
 if(!ent.length)return [0,0,0];
 const ks=ent.map(e=>{const o=v[e[1]]; /* "0.0" do GeckoLib nao casa com v[0]: usa a chave crua */
  if(o&&!Array.isArray(o)&&typeof o==='object'&&('pre'in o||'post'in o||'lerp_mode'in o||'easing'in o||'_bezL'in o))
   return {t:e[0],pre:kfVal(o.pre!==undefined?o.pre:o.post,Q),post:kfVal(o.post!==undefined?o.post:o.pre,Q),
    mode:String(o.lerp_mode||o.interpolation||'linear').toLowerCase(),
    easing:String(o.easing||'').toLowerCase().replace(/[^a-z]/g,''),bezL:o._bezL||null,bezR:o._bezR||null};
  const val=kfVal(o,Q);return {t:e[0],pre:val,post:val,mode:'linear',easing:'',bezL:null,bezR:null}});
 let t=Q['query.anim_time'];
 if(len>0)t=loop===true?((t%len)+len)%len:Math.max(0,Math.min(t,len));
 if(t<=ks[0].t)return ks[0].post.slice();
 if(t>=ks[ks.length-1].t)return ks[ks.length-1].post.slice();
 let i=0;while(i+1<ks.length&&ks[i+1].t<=t)i++;
 const A=ks[i],B=ks[i+1],f=(t-A.t)/Math.max(1e-9,B.t-A.t),a=A.post,b=B.pre;
 if(A.mode==='step')return a.slice();
 if(A.mode==='catmullrom'||B.mode==='catmullrom'){
  const p0=(i>0?ks[i-1].post:loop===true?ks[ks.length-1].post:a),
        p3=(i+2<ks.length?ks[i+2].pre:loop===true?ks[0].pre:b),f2=f*f,f3=f2*f;
  return a.map((x,j)=>.5*((2*x)+(-p0[j]+b[j])*f+(2*p0[j]-5*x+4*b[j]-p3[j])*f2+(-p0[j]+3*x-3*b[j]+p3[j])*f3))}
 if((A.mode==='bezier'||B.mode==='bezier')&&(A.bezR||B.bezL)){
  const rv=A.bezR?A.bezR.v:[0,0,0],lv=B.bezL?B.bezL.v:[0,0,0],u=f,w=1-u;
  return a.map((x,j)=>w*w*w*x+3*w*w*u*(x+(+rv[j]||0))+3*w*u*u*(b[j]+(+lv[j]||0))+u*u*u*b[j])}
 const ez=EASE[A.easing]||EASE[B.easing],g=ez?ez(f):f;
 return a.map((x,j)=>x+(b[j]-x)*g)}

async function loadAnim(path){if(!path)return null;const k=String(path);if(ANIC.has(k))return ANIC.get(k);
 const p=readJSONfile(k).then(j=>j&&j.animations&&typeof j.animations==='object'?j.animations:null);ANIC.set(k,p);return p}
/* escolhe clips idle/walk/attack/hurt/death/fly por nome dado ou padrão */
function pickClips(all,names){
 names=names||{};const keys=Object.keys(all||{});if(!keys.length)return null;
 const find=n=>n&&all[n]?all[n]:null;
 const walk=find(names.walk||names.andar)||all[keys.find(k=>/walk|andar/i.test(k))||keys[0]],
       idle=find(names.idle||names.parado)||(keys.find(k=>/idle|parado/i.test(k))?all[keys.find(k=>/idle|parado/i.test(k))]:null);
 const taken=new Set([walk,idle].filter(Boolean));
 const pick=(nm,re)=>{const c=find(nm)||all[keys.find(k=>re.test(k)&&!taken.has(all[k]))];if(c)taken.add(c);return c||null};
 const anims={walk:walk||null,idle:idle&&idle!==walk?idle:null,
  attack:pick(names.attack||names.ataque,/attack|physical|swing|strike/i),
  hurt:pick(names.hurt||names.dano,/hurt|damaged/i),
  death:pick(names.death||names.morte,/death|dying/i),
  fly:pick(names.fly||names.voar,/(^|[._])fly(ing)?([._]|$)|flight/i)};
 const dur={};for(const k in anims)dur[k]=anims[k]?+anims[k].animation_length||0:0;
 return {anims,dur,all}}
/* clips de um objeto do pack: animations.file manda; sem file, usa as do .bbmodel */
async function loadClips(o,g){
 let an=pv(o,'animations','animacoes','animation','animacao'),file=null,names={};
 if(typeof an==='string')file=an;else if(an&&typeof an==='object'){file=an.file||an.arquivo||null;names=an}
 if(file){const all=await loadAnim(file);if(all)return pickClips(all,names)}
 if(g&&g.animations)return pickClips(g.animations,names);
 return null}
/* pose acumulada de um clip (rotação/posição somam, escala multiplica) */
function clipPose(clip,t,once,Q,poses){
 if(!clip)return;Q['query.anim_time']=t;
 const len=+clip.animation_length||0,loop=!once&&(clip.loop===true||clip.loop==='loop');
 for(const bn in clip.bones||{}){const c=clip.bones[bn];if(!c||typeof c!=='object')continue;
  const P=poses.get(bn)||{r:[0,0,0],p:[0,0,0],s:[1,1,1]};
  if(c.rotation!==undefined){const v=animChan(c.rotation,Q,len,loop);for(let i=0;i<3;i++)P.r[i]+=v[i]}
  if(c.position!==undefined){const v=animChan(c.position,Q,len,loop);for(let i=0;i<3;i++)P.p[i]+=v[i]}
  if(c.scale!==undefined){const v=animChan(c.scale,Q,len,loop);for(let i=0;i<3;i++)P.s[i]*=v[i]}
  poses.set(bn,P)}}
const animQ=(now,extra)=>Object.assign({'query.anim_time':0,'query.life_time':now,
 'query.modified_distance_moved':0,'query.ground_speed':0,'query.is_moving':0,
 'query.time_stamp':now,'query.delta_time':.016},extra||{});

/* ---------- modelo articulado (mob, bloco dinâmico, item 3D) ---------- */
function geoMob(g,forBlock){
 const bones=g.bones.map(b=>({name:b.name,parent:null,pi:-1,pivot:b.pivot,rot:b.rot,bind:b.bind,
  hide:b.hide||!!(forBlock&&/^collision/i.test(b.name)),mesh:null,meshes:[],cubes:b.cubes,_p:b.parent}));
 const by=new Map();bones.forEach((b,i)=>{if(!by.has(b.name))by.set(b.name,i)});
 for(const b of bones)b.pi=b._p&&by.has(b._p)?by.get(b._p):-1;
 const order=[],seen=new Set(),visit=i=>{if(seen.has(i))return;seen.add(i);if(bones[i].pi>=0)visit(bones[i].pi);order.push(i)};
 bones.forEach((b,i)=>visit(i));
 const faces=[];
 for(const b of bones){if(b.hide||!b.cubes.length)continue;
  const src=g.bones.find(x=>x.name===b.name);src.bindRot=src.bind;
  const byTex=new Map();
  for(const c of b.cubes)for(const f of cubeFaces(c,src,g.tw,g.th)){
   const sh=f.shade===false?1:FACES[f.i<0?2:f.i].s;
   if(!byTex.has(f.tex||0))byTex.set(f.tex||0,[]);
   quadUV(byTex.get(f.tex||0),f.pts,f.uvs,1,0,sh);
   faces.push({pts:chainRot(g,src,f.pts),uvs:f.uvs,tex:f.tex||0,i:f.i,shade:f.shade})}
  for(const [t,data] of byTex)if(data.length)b.meshes.push({t,m:mesh(data)});
  if(b.meshes.length)b.mesh=b.meshes[0].m}
 return {bones,order,tw:g.tw,th:g.th,faces,src:g}}

function boneLocal(b,rot,pos,scl){const r=rot||[0,0,0],p=pos||[0,0,0],s=scl||[1,1,1],pv=b.pivot,tot=[b.rot[0]+r[0],b.rot[1]+r[1],b.rot[2]+r[2]];
 const S3=new Float32Array([s[0],0,0,0,0,s[1],0,0,0,0,s[2],0,0,0,0,1]);
 return chain(T(pv[0]+p[0],pv[1]+p[1],pv[2]+p[2]),RZ(tot[2]*D2R),RY(-tot[1]*D2R),RX(-tot[0]*D2R),S3,T(-pv[0],-pv[1],-pv[2]))}

/* pose procedural quando não há arquivo de animação: pernas/braços balançam pelo nome do osso */
function autoPose(name,k,sw,hostile){const n=name.toLowerCase();let a=0;
 if(/leg/.test(n)){const odd=/left/.test(n)||/[12]$/.test(n);a=sw*(odd?-1:1)}
 else if(/arm/.test(n)){if(hostile)return [-90+Math.sin(sw*3)*3,0,0];const odd=/left/.test(n)&&!/right/.test(n);a=sw*.8*(odd?1:-1)}
 return [a*40,0,0]}

/* desenha o modelo articulado: base já vem com escala/posição; texs por índice.
   Matrizes em pool reutilizado: nada de alocação por frame (0.35 sem lag). */
const _matPool=[],_matScratch=[new Float32Array(16),new Float32Array(16),new Float32Array(16),new Float32Array(16)];
function mulInto(o,a,b){for(let c=0;c<4;c++)for(let r=0;r<4;r++)
 o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function boneLocalInto(o,b,rot,pos,scl){
 const r=rot||[0,0,0],pp=pos||[0,0,0],sc=scl||[1,1,1],pv=b.pivot,
  tx=(b.rot[0]+r[0])*D2R,ty=(b.rot[1]+r[1])*D2R,tz=(b.rot[2]+r[2])*D2R;
 const m1=_matScratch[0],m2=_matScratch[1],m3=_matScratch[2];
 const setT=(m,x,y,z)=>{m.fill(0);m[0]=m[5]=m[10]=m[15]=1;m[12]=x;m[13]=y;m[14]=z;return m};
 setT(m1,pv[0]+pp[0],pv[1]+pp[1],pv[2]+pp[2]);
 let c=Math.cos(tz),sn=Math.sin(tz);m2.fill(0);m2[0]=c;m2[1]=sn;m2[4]=-sn;m2[5]=c;m2[10]=1;m2[15]=1;
 mulInto(m3,m1,m2);
 c=Math.cos(-ty);sn=Math.sin(-ty);m2.fill(0);m2[0]=c;m2[2]=sn;m2[5]=1;m2[8]=-sn;m2[10]=c;m2[15]=1;
 mulInto(m1,m3,m2);
 c=Math.cos(-tx);sn=Math.sin(-tx);m2.fill(0);m2[0]=1;m2[5]=c;m2[6]=sn;m2[9]=-sn;m2[10]=c;m2[15]=1;
 mulInto(m3,m1,m2);
 m2.fill(0);m2[0]=sc[0];m2[5]=sc[1];m2[10]=sc[2];m2[15]=1;mulInto(m1,m3,m2);
 setT(m2,-pv[0],-pv[1],-pv[2]);mulInto(o,m1,m2);return o}
function drawGeoModel(base,M,texs,poses,skip,roots){
 while(_matPool.length<M.bones.length)_matPool.push(new Float32Array(16));
 const W=_matPool,skipped=drawGeoModel._sk||(drawGeoModel._sk=new Set());skipped.clear();
 const loc=_matScratch[3];
 for(const i of M.order){const b=M.bones[i];
  if((skip&&skip(b.name))||(b.pi>=0&&skipped.has(b.pi)&&!(roots&&roots.has(i)))){skipped.add(i);continue}
  const P=poses&&poses.get(b.name);
  boneLocalInto(loc,b,P&&P.r,P&&P.p,P&&P.s);
  mulInto(W[i],roots&&roots.has(i)?roots.get(i):b.pi>=0&&!skipped.has(b.pi)?W[b.pi]:base,loc);
  for(const mm of b.meshes){gl.bindTexture(gl.TEXTURE_2D,(texs&&texs[mm.t])||(texs&&texs.find(Boolean))||atlasTex);
   gl.uniformMatrix4fv(U.m,false,W[i]);draw(mm.m)}}}

function drawGeoMob(vp,m,K,l,die){
 const M=K.geo,A=K.anims,sc=(K.scale||1)/16,
  base=chain(vp,T(...m.pos),RY(m.yaw),RZ(die),S(sc),RY(Math.PI));
 if(!K.gtex)K.gtex=texture(mkChecker(64,64));
 gl.uniform3f(U.ov,1,l[0],l[1]);
 const now=performance.now()/1000,moving=m.mv!==false,
  Q=animQ(now,{'query.modified_distance_moved':m.ph*1.5,'query.ground_speed':moving?1:0,'query.is_moving':moving?1:0,
   /* 0.62 variaveis simuladas igual a previa do Maker: hoglin anda/ataca/olha */
   'variable.tcos_right_side':moving?Math.cos(m.ph)*30:0,'variable.tcos_left_side':moving?-Math.cos(m.ph)*30:0,
   'variable.attack_head_rot':m.atkT!=null?Math.sin(Math.min(1,m.atkT/.5)*Math.PI)*28:0,
   'query.target_y_rotation':(()=>{const dx=me.pos[0]-m.pos[0],dz=me.pos[2]-m.pos[2];
     let a=(Math.atan2(dx,dz)-m.yaw)*180/Math.PI;while(a>180)a-=360;while(a<-180)a+=360;
     return Math.max(-60,Math.min(60,a))})(),
   'query.target_x_rotation':0,'query.is_on_ground':1,'query.modified_move_speed':moving?1:0});
 const poses=new Map(),use=(clip,t,once)=>clipPose(clip,t,once,Q,poses);
 if(A){const D=K.animDur||{};
  if(A.death&&(m.die>0||m.hp<=0))use(A.death,Math.min(m.die||0,D.death||m.die||0),true); /* morte: so o clip, congela no fim */
  else{if(A.idle)use(A.idle,now);
   if(K.fly&&A.fly)use(A.fly,now);else if(A.walk&&moving)use(A.walk,m.ph*1.5);
   if(A.hurt&&m.hurtT!=null&&m.hurtT<(D.hurt||.35))use(A.hurt,m.hurtT,true);
   if(A.attack&&m.atkT!=null&&m.atkT<(D.attack||.5))use(A.attack,m.atkT,true)}}
 else{for(const b of M.bones){let r=null;
   if(moving)r=autoPose(b.name,K,Math.sin(m.ph),K.hostile);
   else if(K.hostile&&/arm/i.test(b.name))r=autoPose(b.name,K,0,true);
   if(r&&(r[0]||r[1]||r[2]))poses.set(b.name,{r,p:[0,0,0],s:[1,1,1]})}}
 const texs=(K.gtexs||[]).slice();if(!texs[0])texs[0]=K.gtex;
 drawGeoModel(base,M,texs,poses)}

/* textura cheia do modelo (nearest sempre, sem borrar): caminho do pack ou data URI embutida */
function loadModelTex(src,cb){if(!src){cb&&cb(null,null);return}
 const im=new Image();im.onload=()=>{try{cb&&cb(texture(im),im)}catch{cb&&cb(null,null)}};
 im.onerror=()=>cb&&cb(null,null);
 im.src=/^data:/.test(src)?src:texSrc(src)}
/* preenche holder.texs/imgs: texture do pack manda no índice 0, embutidas completam */
function fillModelTexs(holder,g,texPath,skipZero){
 holder.texs=holder.texs||[];holder.imgs=holder.imgs||[];
 const done=()=>{for(const k in iconCache)delete iconCache[k];
  for(const k in itemMeshes)if(itemMeshes[k].geo)delete itemMeshes[k]; /* textura cheia chegou: remonta mao/drop */
  if(typeof renderHotbar==='function')renderHotbar()};
 if(texPath)loadModelTex(texPath,(t,im)=>{if(t){holder.texs[0]=t;holder.imgs[0]=im;done()}});
 for(let i=0;i<(g.textures||[]).length;i++){const src=g.textures[i]&&g.textures[i].source;
  if(!src||(i===0&&(texPath||skipZero)))continue;
  loadModelTex(src,(t,im)=>{if(t&&!holder.texs[i]){holder.texs[i]=t;holder.imgs[i]=im;done()}})}}

/* carrega a geometria e as animações de um mob (async); guarda em K */
async function loadMobGeo(K,o){
 const gp=pv(o,'geometry','geometria');if(typeof gp!=='string'||!gp){K.geo=null;K.geoPath=null;K.anims=null;K.animDur=null;return}
 K.geoPath=gp;const key=gp+'|'+(pv(o,'geometry_id')||'');
 let M=GEOC.get(key);
 if(!M){M=loadModelGeo(gp,pv(o,'geometry_id')).then(g=>g?geoMob(g):null);GEOC.set(key,M)}
 K.geo=await M;if(!K.geo){console.warn('geometry não carregou:',gp);K.geoPath=null;K.anims=null;K.animDur=null;return}
 const g=K.geo.src,texPath=pv(o,'texture','textura');
 K.gtexs=K.gtexs||[];K.gimgs=K.gimgs||[];
 /* textura do pack vem pelo caminho de entidade (applyMobTex) e manda no índice 0;
    embutida completa os outros índices (e o 0 quando não há textura no pack) */
 fillModelTexs({texs:K.gtexs,imgs:K.gimgs},g,null,typeof texPath==='string'&&!!texPath);
 const picked=await loadClips(o,g);
 K.anims=picked?picked.anims:null;K.animDur=picked?picked.dur:null}

/* imagem de textura do mob: se for o dobro da altura declarada (ex.: skin 64x64 num modelo 64x32), usa só a metade de cima */
function geoTexImg(img,K){const g=K.geo;if(g&&img.width===g.tw&&img.height===g.th*2){const c=document.createElement('canvas');c.width=g.tw;c.height=g.th;c.getContext('2d').drawImage(img,0,0);return c}return img}

/* ---------- bloco geo dinâmico (textura cheia e/ou animação idle) ----------
   Fora do chunk: desenha tipo entidade, só perto do jogador, com teto de
   quantidade. Sem nenhum bloco dinâmico no pack, custo zero (nem varre). */
const DYN_R=24,DYN_MAX=64;
var GEO_BIG_R=0; /* alcance (blocos) do maior modelo que sai da celula; 0 = nenhum */
let dynList=[],dynScanAt=0,dynScanPos=null,dynScanOrigin='';
/* varredura compartilhada: blocos dinamicos (desenho) + modelos grandes
   (colisao/mira alcancando a parte fora da celula). So roda se existir algum;
   2x/s ou ao editar/mover. Sem nenhum no pack: custo zero. */
function geoScanRefresh(){
 if(!world||(!DYNIDS.length&&!GEO_BIG_R))return;
 const now=performance.now(),origin=(world.ox||0)+','+(world.oz||0)+','+world.dim;
 if(!dynDirty&&origin===dynScanOrigin&&now-dynScanAt<=500&&
    dynScanPos&&Math.hypot(me.pos[0]-dynScanPos[0],me.pos[2]-dynScanPos[2])<=4)return;
 dynDirty=false;dynScanAt=now;dynScanOrigin=origin;dynScanPos=me.pos.slice();dynList=[];
 const x0=Math.max(0,Math.floor(me.pos[0])-DYN_R),x1=Math.min(W-1,Math.floor(me.pos[0])+DYN_R),
       z0=Math.max(0,Math.floor(me.pos[2])-DYN_R),z1=Math.min(D-1,Math.floor(me.pos[2])+DYN_R),
       y0=Math.max(0,Math.floor(me.pos[1])-20),y1=Math.min(H-1,Math.floor(me.pos[1])+20);
 for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
  const id=world.blocks[idx(x,y,z)],G=id&&GEO[id];
  if(G&&(G.dyn||G.big))dynList.push([x,y,z,id,(x+.5-me.pos[0])**2+(y-me.pos[1])**2+(z+.5-me.pos[2])**2])}
 dynList.sort((a,b)=>a[4]-b[4]);if(dynList.length>512)dynList.length=512}
const _dynPoses=new Map(),_dynQ={'query.anim_time':0,'query.life_time':0,'query.modified_distance_moved':0,'query.ground_speed':0,'query.is_moving':0},_flipM=new Float32Array([1,0,0,0,0,-1,0,0,0,0,1,0,0,0,0,1]);
function dynStaticMeshes(B){ /* modelo estatico: mesh mesclado em cache, 1 draw por textura */
 if(B.staticMeshes!==undefined)return B.staticMeshes;
 if(B.clip||B.conn||!B.model){B.staticMeshes=null;return null}
 const byTex=new Map(),g=B.model.src,tw=g.tw||64,th=g.th||64;
 for(const q of B.model.faces){let o=byTex.get(q.tex||0);if(!o){o=[];byTex.set(q.tex||0,o)}
  quadUV(o,q.pts,q.uvs.map(([u,v])=>[u/tw,v/th]),1,1,q.s)}
 B.staticMeshes=[...byTex].map(([t,o])=>({t,m:mesh(o)}));return B.staticMeshes}
function drawDynBlocks(vp){
 if(!DYNIDS.length||!world)return;
 geoScanRefresh();
 if(!dynList.length)return;
 const t=performance.now()/1000;_dynQ['query.life_time']=t;_dynQ['query.anim_time']=t;
 let drawn=0;
 for(const [x,y,z,id] of dynList){
  if(drawn>=DYN_MAX)break;
  const G=GEO[id];if(!G||!G.dyn)continue;
  if(world.blocks[idx(x,y,z)]!==id)continue; /* quebrou/colocou desde a varredura */
  drawn++;
  const dyn=G.dyn,B=dyn.base,bb=G.bbox||[0,0,0,1,1,1],
   l=lightFor([x+(bb[0]+bb[3])/2,y+(bb[1]+bb[4])/2,z+(bb[2]+bb[5])/2]); /* luz do centro do modelo */
  gl.uniform3f(U.ov,1,l[0],l[1]);
  const base=dyn.flip?chain(vp,T(x+.5,y+1,z+.5),_flipM,RY((dyn.k||0)*Math.PI/2),S(1/16))
                      :chain(vp,T(x+.5,y,z+.5),RY((dyn.k||0)*Math.PI/2),S(1/16));
  const texs=B.texs.length?B.texs:[B.atlasTex||atlasTex],sm=dynStaticMeshes(B);
  if(sm){for(const mm of sm){gl.bindTexture(gl.TEXTURE_2D,texs[mm.t]||texs.find(Boolean)||atlasTex);
    gl.uniformMatrix4fv(U.m,false,base);draw(mm.m)}continue}
  _dynPoses.clear();
  if(B.clip)clipPose(B.clip,t,false,_dynQ,_dynPoses); /* idle em loop (loop do clip manda) */
  const skip=B.conn?nm=>{const m=nm.toLowerCase().match(/^connect_(north|south|east|west)$/);
   if(!m)return false;const [dx,dz]=DIRN[m[1]],n=get(x+dx,y,z+dz);
   return !(n===id||isOpaque(n)||(GEO[n]&&GEO[id].group&&GEO[n].group===GEO[id].group))}:null;
  drawGeoModel(base,B.model,texs,_dynPoses,skip)}
 gl.uniform3f(U.ov,0,0,0)}
/* bloco animado sem textura cheia: usa o quadro do atlas como textura do modelo */
function refreshDynAtlasTex(){
 for(const id of DYNIDS){const G=GEO[id];if(!G||!G.dyn||!G.dyn.base.useAtlas)continue;
  const t=FACE_TILES(id,4);if(t===undefined)continue;
  const c=document.createElement('canvas');c.width=c.height=16;
  c.getContext('2d').drawImage(atlas,(t%8)*16,(t/8|0)*16,16,16,0,0,16,16);
  G.dyn.base.atlasTex=texture(c,G.dyn.base.atlasTex);G.dyn.base.imgs[0]=c}}

/* ---------- item com geometry 3D ---------- */
async function loadItemGeo(id,o){
 const gp=pv(o,'geometry','geometria');if(typeof gp!=='string'||!gp)return;
 const g=await loadModelGeo(gp,pv(o,'geometry_id'));
 if(!g){console.warn('geometry do item não carregou:',gp);return}
 const model=geoMob(g);
 let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
 for(const f of model.faces)for(const p of f.pts)for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],p[a]);hi[a]=Math.max(hi[a],p[a])}
 if(!model.faces.length){lo=[-8,0,-8];hi=[8,16,8]}
 const dim=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2],1);
 const picked=await loadClips(o,g);
 const holder={model,clip:picked?(picked.anims.idle||picked.anims.walk):null,
  texs:[],imgs:[],off:[-(lo[0]+hi[0])/2,-lo[1],-(lo[2]+hi[2])/2],
  sc:Math.min(1/16,1/dim)*(+pv(o,'scale','escala')||1),src:g};
 ITEMGEO[id]=holder;
 const texPath=pv(o,'texture','textura');
 fillModelTexs(holder,g,typeof texPath==='string'?texPath:null);
 delete itemMeshes[id];for(const k in iconCache)delete iconCache[k];
 if(typeof renderHotbar==='function')renderHotbar()}
/* desenha o item 3D numa matriz já posicionada (mão/drop); idle anima se tiver */
function drawItemGeo(mat,id){
 const H=ITEMGEO[id];if(!H)return false;
 const t=performance.now()/1000,poses=new Map();
 if(H.clip)clipPose(H.clip,t,false,animQ(t),poses);
 drawGeoModel(chain(mat,S(H.sc),T(...H.off)),H.model,
  H.texs.length?H.texs:[atlasTex],poses);
 return true}

/* ícone isométrico do modelo com a textura cheia (slot do inventário) */
function geoIconCanvas(model,imgs){
 if(!model||!model.faces.length||!imgs||!imgs.some(Boolean))return null;
 const P=p=>[(p[0]-p[2]),(p[0]+p[2])*.5-p[1]],faces=[];
 for(const f of model.faces){
  const u=[f.pts[1][0]-f.pts[0][0],f.pts[1][1]-f.pts[0][1],f.pts[1][2]-f.pts[0][2]],
        v=[f.pts[f.pts.length-1][0]-f.pts[0][0],f.pts[f.pts.length-1][1]-f.pts[0][1],f.pts[f.pts.length-1][2]-f.pts[0][2]];
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(n[0]+n[1]*.7+n[2]<=0)continue; /* só faces viradas pra câmera iso (+x,+y,+z) */
  const c=f.pts.reduce((a,p)=>[a[0]+p[0]/f.pts.length,a[1]+p[1]/f.pts.length,a[2]+p[2]/f.pts.length],[0,0,0]);
  faces.push({f,depth:c[0]+c[2]})}
 if(!faces.length)return null;
 faces.sort((a,b)=>a.depth-b.depth);
 let lo=[1e9,1e9],hi=[-1e9,-1e9];
 for(const {f} of faces)for(const p of f.pts){const q=P(p);
  lo=[Math.min(lo[0],q[0]),Math.min(lo[1],q[1])];hi=[Math.max(hi[0],q[0]),Math.max(hi[1],q[1])]}
 const sc=Math.min(28/Math.max(1,hi[0]-lo[0]),28/Math.max(1,hi[1]-lo[1]));
 const cv=document.createElement('canvas');cv.width=cv.height=32;
 const g=cv.getContext('2d');g.imageSmoothingEnabled=false;
 const tri=(img,s,d)=>{ /* triângulo texturizado por transformação afim */
  g.save();g.beginPath();g.moveTo(d[0][0],d[0][1]);g.lineTo(d[1][0],d[1][1]);g.lineTo(d[2][0],d[2][1]);g.closePath();g.clip();
  const den=(s[1][0]-s[0][0])*(s[2][1]-s[0][1])-(s[2][0]-s[0][0])*(s[1][1]-s[0][1]);
  if(Math.abs(den)<1e-9){g.restore();return}
  const a=((d[1][0]-d[0][0])*(s[2][1]-s[0][1])-(d[2][0]-d[0][0])*(s[1][1]-s[0][1]))/den,
        b=((d[1][1]-d[0][1])*(s[2][1]-s[0][1])-(d[2][1]-d[0][1])*(s[1][1]-s[0][1]))/den,
        c2=((d[2][0]-d[0][0])*(s[1][0]-s[0][0])-(d[1][0]-d[0][0])*(s[2][0]-s[0][0]))/den,
        d2=((d[2][1]-d[0][1])*(s[1][0]-s[0][0])-(d[1][1]-d[0][1])*(s[2][0]-s[0][0]))/den;
  g.setTransform(a,b,c2,d2,d[0][0]-a*s[0][0]-c2*s[0][1],d[0][1]-b*s[0][0]-d2*s[0][1]);
  g.drawImage(img,0,0);g.restore()};
 for(const {f} of faces){const img=imgs[f.tex]||imgs[0];if(!img)continue;
  const d=f.pts.map(p=>{const q=P(p);return [16+(q[0]-(lo[0]+hi[0])/2)*sc,16+(q[1]-(lo[1]+hi[1])/2)*sc]});
  const s=f.uvs.map(uv=>[uv[0]*img.width,uv[1]*img.height]);
  for(let i=1;i+1<f.pts.length;i++)tri(img,[s[0],s[i],s[i+1]],[d[0],d[i],d[i+1]]);
  const sh=f.shade===false?0:f.i===0?.28:f.i===4?.14:.3;
  if(sh){g.fillStyle='rgba(0,0,0,'+sh+')';g.beginPath();
   d.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fill()}}
 return cv}

/* ---------- armadura com modelo .json de verdade (0.36) ----------
   Pack: armor:{slot,defense,model:"geometry/armor/x.json",texture:"textures/..."}
   (ou geometry no item). O modelo e um humanoide em pixels (pes y=0, cabeca
   24..32, igual Blockbench/Bedrock); cada osso e preso a parte do corpo pelo
   nome (head/cabeca, torso/body/peito, right_arm/braco_direito, left_arm,
   right_leg/perna_direita, left_leg, waist/cintura) e acompanha andar,
   agachar, atacar e emote. So desenha os ossos do slot da peca (capacete=
   cabeca, peitoral=tronco+bracos, calca=pernas+cintura, botas=pernas);
   armor.bones:[...] no pack manda na lista. Sem modelo, cai pra camada
   textures/models/armor _1/_2 (fallback no engine). */
async function loadArmorGeo(id,o,A){
 const gp=(A&&A.model)||pv(o,'geometry','geometria');
 if(typeof gp!=='string'||!gp)return;
 const g=await loadModelGeo(gp,pv(o,'geometry_id')||(A&&A.modelId));
 if(!g){console.warn('modelo da armadura não carregou:',gp);return}
 const model=geoMob(g);
 const holder={model,texs:[],imgs:[],src:g,slot:A?A.s:0,bones:A&&A.bones?A.bones:null};
 ARMORGEO[id]=holder;
 const texPath=(A&&A.mtex)||pv(o,'texture','textura');
 fillModelTexs(holder,g,typeof texPath==='string'?texPath:null)}
function armorBoneRole(name){
 const n=String(name||'').toLowerCase();
 if(/head|cabeca|cabeça|helmet|elmo|capacete|hat|chapeu/.test(n))return 'head';
 if(/right.*(arm|braco|braço)|(arm|braco|braço).*right|braco_d|arm_r\b|rarm/.test(n))return 'rarm';
 if(/left.*(arm|braco|braço)|(arm|braco|braço).*left|braco_e|arm_l\b|larm/.test(n))return 'larm';
 if(/right.*(boot|bota|foot)|(boot|bota).*right|bota_d|rboot/.test(n))return 'rboot';
 if(/left.*(boot|bota|foot)|(boot|bota).*left|bota_e|lboot/.test(n))return 'lboot';
 if(/right.*(leg|perna)|(leg|perna).*right|perna_d|leg_r\b|rleg/.test(n))return 'rleg';
 if(/left.*(leg|perna)|(leg|perna).*left|perna_e|leg_l\b|lleg/.test(n))return 'lleg';
 if(/waist|hip|cintura|quadril|pelvis/.test(n))return 'waist';
 if(/torso|body|chest|peito|tronco|spine|upper/.test(n))return 'torso';
 if(/arm|braco|braço/.test(n))return 'rarm';
 if(/leg|perna/.test(n))return 'rleg';
 return null}
const ARMOR_SLOT_ROLES=[['head'],['torso','rarm','larm'],['rleg','lleg','waist'],['rboot','lboot','rleg','lleg']];
/* mats: {head,torso,rarm,larm,rleg,lleg,waist} matrizes-raiz em coords do
   modelo (pixels, pes y=0) ja com a pose do corpo; devolve false se a peca
   nao tem modelo carregado (engine cai pra camada). */
function drawArmorGeo(id,mats){
 const H=ARMORGEO[id];if(!H||!H.model)return false;
 const M=H.model,roles=M.bones.map(b=>armorBoneRole(b.name));
 /* papel herdado do pai quando o osso nao diz (ex.: elmo filho da cabeca) */
 for(const i of M.order){const b=M.bones[i];if(!roles[i]&&b.pi>=0)roles[i]=roles[b.pi]}
 let want=H.bones&&H.bones.length?null:new Set(ARMOR_SLOT_ROLES[H.slot]||[]);
 if(want&&H.slot===3&&roles.some(r=>r==='rboot'||r==='lboot'))want=new Set(['rboot','lboot']); /* bota so a bota, nao a perna inteira */
 const named=H.bones&&H.bones.length?new Set(H.bones.map(x=>String(x).toLowerCase())):null;
 const roots=new Map();
 const skip=name=>{
  const i=M.bones.findIndex(b=>b.name===name),r=roles[i];
  if(named)return !named.has(String(name).toLowerCase())&&!(M.bones[i]&&M.bones[i].pi>=0&&!skip(M.bones[M.bones[i].pi].name));
  if(!r)return false; /* osso sem papel (raiz/enfeite): desenha preso ao tronco */
  return !want.has(r)};
 for(let i=0;i<M.bones.length;i++){const b=M.bones[i],r=roles[i];
  const parentRole=b.pi>=0?roles[b.pi]:null;
  const rm=r&&(mats[r]||(r==='rboot'?mats.rleg:r==='lboot'?mats.lleg:null));
  if(r&&rm&&parentRole!==r)roots.set(i,rm);
  else if(!r&&b.pi<0&&mats.torso)roots.set(i,mats.torso)}
 drawGeoModel(mats.torso||mats.head,M,H.texs.length?H.texs:[atlasTex],null,skip,roots);
 return true}
