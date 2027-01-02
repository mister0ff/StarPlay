/* Thread de malha (mesher): monta os vértices de um chunk fora da thread principal.
   Recebe tabelas por id (uma vez) e, por chunk, uma cópia dos blocos/luz com margem de 3 células. */
let T=null;
const FACES=[
 {d:[1,0,0],s:.78,c:[[1,1,1],[1,1,0],[1,0,0],[1,0,1]]},{d:[-1,0,0],s:.78,c:[[0,1,0],[0,1,1],[0,0,1],[0,0,0]]},
 {d:[0,1,0],s:1,c:[[0,1,0],[1,1,0],[1,1,1],[0,1,1]]},{d:[0,-1,0],s:.62,c:[[0,0,1],[1,0,1],[1,0,0],[0,0,0]]} /* winding: normal pra baixo (antes +y, face de baixo sumia com cull) */,
 {d:[0,0,1],s:.88,c:[[0,1,1],[1,1,1],[1,0,1],[0,0,1]]},{d:[0,0,-1],s:.88,c:[[1,1,0],[0,1,0],[0,0,0],[1,0,0]]}];
const CORN=FACES.map(F=>{const ax=F.d.findIndex(v=>v),t=[0,1,2].filter(a=>a!==ax);return F.c.map(c=>{const a=[0,0,0],b=[0,0,0];a[t[0]]=c[t[0]]?1:-1;b[t[1]]=c[t[1]]?1:-1;return [a,b]})});
const AOFI=[1,1,3,0,2,2] /* indice do sombreamento da face p/ codificar AO */,TRI=[0,3,2,0,2,1],TRIF=[1,0,3,1,3,2];
const packL=(sky,blk)=>Math.round(Math.max(0,Math.min(1,sky))*255)*256+Math.round(Math.max(0,Math.min(1,blk))*255);
function quad(out,pts,u0,v0,u1,v1,sky,blk,sh,tp=0){const uv=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],pl=packL(sky,blk);for(let n=0;n<6;n++){const i=TRI[n];out.push(pts[i][0],pts[i][1],pts[i][2],uv[i][0],uv[i][1],pl,tp,sh)}}
onmessage=e=>{const m=e.data;if(m.t==='init'){T=m.tbl;return}
 if(m.t!=='job')return;
 try{const r=build(m);postMessage({t:'done',id:m.id,band:m.band,le:m.le,cx:m.cx,cz:m.cz,opq:r.opq,cut:r.cut,dbl:r.dbl,water:r.water,fx:r.fx,shapes:r.shapes},[r.opq.buffer,r.cut.buffer,r.dbl.buffer,r.water.buffer])}
 catch(err){postMessage({t:'fail',id:m.id,cx:m.cx,cz:m.cz,err:String(err)})}};
function build(job){
 const {RW,M,X0,Z0,blocks,sky,blk,ao,H,gI,lI,dI,pI,ymax,ymin=0,yoff=0}=job,CS=16,{OPQ,LB,EM,SHP,CTR,CALLF,COPQ,CROSS,WTR,LVL,LIT,LEAF,TWK,FT,TK,TORCH,BED,FIRE,VINE,FLM,SOL,ETR}=T;
 const opq=[],cut=[],dbl=[],water=[],fx=[],shapes=[],AIR=0; /* opq: sem discard+cull; cut: folhas/vidro discard SEM cull (face interna entre folhas so existe num sentido); dbl: cross/tocha sem cull */
 const ix=(x,y,z)=>(x-X0+M)+RW*((z-Z0+M)+RW*y);
 const get=(x,y,z)=>y<0?BED:y>=H?0:blocks[ix(x,y,z)];
 const skyRaw=(x,y,z)=>y>=H?15:y<0?0:sky[ix(x,y,z)],blkRaw=(x,y,z)=>y<0||y>=H?0:blk[ix(x,y,z)];
 const dimCell=(x,y,z)=>{if(y<0||y>=H)return false;const b=blocks[ix(x,y,z)];return LB[b]===1&&OPQ[b]!==1};
 const nbMax=(fn,x,y,z)=>{let m=0;for(let k=0;k<6;k++){const v=fn(x+(k===0)-(k===1),y+(k===2)-(k===3),z+(k===4)-(k===5));if(v>m)m=v}return m};
 const skyAt=(x,y,z)=>{const v=skyRaw(x,y,z);return v||!dimCell(x,y,z)?v:nbMax(skyRaw,x,y,z)},blkAt=(x,y,z)=>{const v=blkRaw(x,y,z);return v||!dimCell(x,y,z)?v:nbMax(blkRaw,x,y,z)};
 const tint=(id,f,x,z)=>{const c=TK[id*6+f];return c===0?0:c===1?gI[(x-X0)+16*(z-Z0)]:c===2?lI[(x-X0)+16*(z-Z0)]:c===3?(dI||gI)[(x-X0)+16*(z-Z0)]:c===4?(pI||gI)[(x-X0)+16*(z-Z0)]:(c-100)*129}; /* grade ja vem empacotada (2 biomas+mistura); tint fixo = i+i*128 */
 for(let y=ymin;y<=ymax;y++)for(let z=Z0;z<Z0+CS;z++)for(let x=X0;x<X0+CS;x++){const id=blocks[ix(x,y,z)];if(!id)continue;const rx=x-X0,rz=z-Z0,Y=y+yoff;
  if(id===TORCH){fx.push(rx+.5,Y+.68,rz+.5);FACES.forEach((f,i)=>{if(i===3)return;const pts=f.c.map(c=>[rx+7/16+c[0]*2/16,Y+c[1]*10/16,rz+7/16+c[2]*2/16]);
     quad(dbl,pts,(64+7)/128,(16+6)/128,(64+9)/128,(16+(i===2?8:16))/128,skyAt(x,y,z)/15,1,1)});continue}
  if(TWK[id]<4){const k=TWK[id],DXk=[0,1,0,-1][k],DZk=[1,0,-1,0][k],sx=DXk,sz=DZk;fx.push(rx+.5+sx*.19,Y+.88,rz+.5+sz*.19);FACES.forEach((f,i)=>{if(i===3)return;
     const pts=f.c.map(c=>{const hh=c[1]*10/16,off=.4375-.25*(hh/(10/16));return [rx+7/16+c[0]*2/16+sx*off,Y+.2+hh,rz+7/16+c[2]*2/16+sz*off]});
     quad(dbl,pts,(64+7)/128,(16+6)/128,(64+9)/128,(16+(i===2?8:16))/128,skyAt(x,y,z)/15,1,1)});continue}
  if(SHP[id]){shapes.push(x,Y,z,id);continue}
  if(id===FIRE&&FIRE){fx.push(rx+.5,Y+.45,rz+.5);
   /* 0.32 modelo do fogo igual ao engine: cima=cruzada, lateral=plano na
      parede, embaixo=pendurada (uv invertido) */
   const t=FT[id*6],u=(t%8)*16,v=(t/8|0)*16,U0=u/128,V0=v/128,U1=(u+16)/128,V1=(v+16)/128;
   const below=get(x,y-1,z),belowOk=SOL[below]||ETR[below],above=FLM[get(x,y+1,z)]===1;
   const sides=[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>FLM[get(x+a,y,z+b)]===1);
   const cross=(flip)=>{for(const q of [[[rx,Y+1,rz],[rx+1,Y+1,rz+1],[rx+1,Y,rz+1],[rx,Y,rz]],[[rx+1,Y+1,rz],[rx,Y+1,rz+1],[rx,Y,rz+1],[rx+1,Y,rz]]])
    quad(dbl,q,U0,flip?V1:V0,U1,flip?V0:V1,1,1,1)};
   if(belowOk||(!above&&!sides.length))cross(false);
   else{for(const [a,b] of sides){const o=.06;
     if(a===1)quad(dbl,[[rx+1-o,Y+1,rz],[rx+1-o,Y+1,rz+1],[rx+1-o,Y,rz+1],[rx+1-o,Y,rz]],U0,V0,U1,V1,1,1,1);
     else if(a===-1)quad(dbl,[[rx+o,Y+1,rz+1],[rx+o,Y+1,rz],[rx+o,Y,rz],[rx+o,Y,rz+1]],U0,V0,U1,V1,1,1,1);
     else if(b===1)quad(dbl,[[rx+1,Y+1,rz+1-o],[rx,Y+1,rz+1-o],[rx,Y,rz+1-o],[rx+1,Y,rz+1-o]],U0,V0,U1,V1,1,1,1);
     else quad(dbl,[[rx,Y+1,rz+o],[rx+1,Y+1,rz+o],[rx+1,Y,rz+o],[rx,Y,rz+o]],U0,V0,U1,V1,1,1,1)}
    if(above)cross(true)}
   continue}
  if(VINE&&id===VINE){const t=FT[id*6],u=(t%8)*16,v=(t/8|0)*16,sk=skyAt(x,y,z)/15,bl=blkAt(x,y,z)/15,o=.06,vt=TK[id*6+2]?tint(id,2,x,z):0; /* 0.59 vinha plana na parede/folha */
   let drew=false;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const nb=get(x+a,y,z+b);if(SOL[nb]!==1&&LEAF[nb]!==1)continue;drew=true;
    if(a===1)quad(dbl,[[rx+1-o,Y+1,rz],[rx+1-o,Y+1,rz+1],[rx+1-o,Y,rz+1],[rx+1-o,Y,rz]],u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,vt);
    else if(a===-1)quad(dbl,[[rx+o,Y+1,rz+1],[rx+o,Y+1,rz],[rx+o,Y,rz],[rx+o,Y,rz+1]],u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,vt);
    else if(b===1)quad(dbl,[[rx+1,Y+1,rz+1-o],[rx,Y+1,rz+1-o],[rx,Y,rz+1-o],[rx+1,Y,rz+1-o]],u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,vt);
    else quad(dbl,[[rx,Y+1,rz+o],[rx+1,Y+1,rz+o],[rx+1,Y,rz+o],[rx,Y,rz+o]],u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,vt)}
   if(!drew)for(const q of [[[rx,Y+1,rz],[rx+1,Y+1,rz+1],[rx+1,Y,rz+1],[rx,Y,rz]],[[rx+1,Y+1,rz],[rx,Y+1,rz+1],[rx,Y,rz+1],[rx+1,Y,rz]]])quad(dbl,q,u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,vt);
   continue}
  if(CROSS[id]===1){const t=FT[id*6],u=(t%8)*16,v=(t/8|0)*16,sk=skyAt(x,y,z)/15,bl=blkAt(x,y,z)/15,tn=tint(id,2,x,z);for(const q of [[[rx,Y+1,rz],[rx+1,Y+1,rz+1],[rx+1,Y,rz+1],[rx,Y,rz]],[[rx+1,Y+1,rz],[rx,Y+1,rz+1],[rx,Y,rz+1],[rx+1,Y,rz]]])quad(dbl,q,u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,TK[id*6+2]?tn:0);continue}
  if(LIT[id]){const k=[4,0,5,1][(id-30)%4],d=FACES[k].d;fx.push(rx+.5+d[0]*.55,Y+.25,rz+.5+d[2]*.55)}
  const w=WTR[id]===1,top=(w&&!(WTR[get(x,y+1,z)]===1))||(LVL[id]>0&&LVL[id]<8&&!w)?Math.max(.12,LVL[id]/9):1;
  for(let i=0;i<6;i++){const f=FACES[i],nx=x+f.d[0],ny=y+f.d[1],nz=z+f.d[2],nb=get(nx,ny,nz);
   if(w){if(ny<0)continue;let yb=0;const yt=top;
    if(i===2){if(WTR[nb]===1||(OPQ[nb]===1&&top>=1))continue;yb=top}else if(i===3){if(WTR[nb]===1||OPQ[nb]===1)continue}
    else{if(OPQ[nb]===1)continue;if(WTR[nb]===1){const nH=WTR[get(nx,ny+1,nz)]===1?1:Math.max(.15,LVL[nb]/9);if(nH>=top-.001)continue;yb=nH}}
    const o2=OPQ[nb]===1,lx2=o2?x:nx,ly2=o2?y:ny,lz2=o2?z:nz,side=i<2||i>3,tu=48,tv=16,
     pts=f.c.map(c=>[rx+c[0],Y+(i===2?top:i===3?0:(c[1]?yt:yb)),rz+c[2]]),
     va=side?(tv+.02+(1-yt)*15.96)/128:(tv+.02)/128,vb=side?(tv+.02+(1-yb)*15.96)/128:(tv+15.98)/128;
    quad(water,pts,(tu+.02)/128,va,(tu+15.98)/128,vb,skyAt(lx2,ly2,lz2)/15,Math.max(EM[id],blkAt(lx2,ly2,lz2))/15,f.s);continue}
   if(ny<0||OPQ[nb]===1)continue;if(w&&WTR[nb]===1)continue;if(CTR[id]&&nb===id&&!CALLF[id])continue;if(CALLF[id]&&CTR[id]&&CTR[nb]&&CALLF[nb]&&(nx<x||ny<y||nz<z))continue;
   const t=FT[id*6+i],u=(t%8)*16,v=(t/8|0)*16,own=OPQ[nb]===1,lx=own?x:nx,ly=own?y:ny,lz=own?z:nz;
   const u0=(u+.02)/128,v0=(v+.02)/128,u1=(u+15.98)/128,v1=(v+15.98)/128,e=EM[id];
   const pts=f.c.map(c=>[rx+c[0],Y+c[1]*top,rz+c[2]]),sk0=skyAt(lx,ly,lz),bl0=Math.max(e,blkAt(lx,ly,lz)),TP=TK[id*6+i]&&!w?tint(id,i,x,z):0;
   if(w){quad(water,pts,u0,v0,u1,v1,sk0/15,bl0/15,f.s);continue}
   const vs=[],oc=[],uv=i===3?[[u0,v1],[u1,v1],[u1,v0],[u0,v0]]:[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
   for(let k=0;k<4;k++){const [a,b]=CORN[i][k];let sk=sk0,bl=bl0,n=1;
    const ax=lx+a[0],ay=ly+a[1],az=lz+a[2],bx2=lx+b[0],by=ly+b[1],bz=lz+b[2],occ=(X,Y,Z)=>{const B=get(X,Y,Z);return OPQ[B]===1||!!(LEAF&&LEAF[B])},s1=occ(ax,ay,az),s2=occ(bx2,by,bz);
    const qx=ax+b[0],qy=ay+b[1],qz=az+b[2],s3=occ(qx,qy,qz);
    if(!s1){sk+=skyAt(ax,ay,az);bl+=Math.max(e,blkAt(ax,ay,az));n++}if(!s2){sk+=skyAt(bx2,by,bz);bl+=Math.max(e,blkAt(bx2,by,bz));n++}if(!s3&&!(s1&&s2)){sk+=skyAt(qx,qy,qz);bl+=Math.max(e,blkAt(qx,qy,qz));n++}
    const o=s1&&s2?3:s1+s2+s3;oc.push(o);vs.push([sk/n/15,bl/n/15,8+(COPQ[id]?4:0)+(AOFI[i]*8+(LEAF&&LEAF[id]?4:0)+(e?0:o))/16]) /* AO codificado: shader aplica so perto do jogador */}
   const out=COPQ[id]?opq:cut;for(const k of (oc[0]+oc[2]>oc[1]+oc[3]?TRIF:TRI)){const p=pts[k];out.push(p[0],p[1],p[2],uv[k][0],uv[k][1],packL(vs[k][0],vs[k][1]),TP,vs[k][2])}}}
 return {opq:new Float32Array(opq),cut:new Float32Array(cut),dbl:new Float32Array(dbl),water:new Float32Array(water),fx,shapes:new Int32Array(shapes)}}
