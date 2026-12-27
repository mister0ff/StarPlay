'use strict';
/* 0.62 (rollback): SO TNT e explosao, sobre a base 0.61.
   Pedido dele: "deixa so a tnt mais faz ele n andar, so cair se tiver como".
   TNT acesa NAO anda: sem velocidade horizontal, sem pulo, X/Z fixos.
   So cai com gravidade se perder o apoio, e pousa. */
const TNTS=[];
const tntId=()=>ID.tnt||0;
function primeTnt(pos,fuse){
 /* pos = centro do bloco; nasce parada, no mesmo X/Z */
 TNTS.push({pos:[pos[0],pos[1],pos[2]],vy:0,fuse:fuse??4});
 if(typeof gsnd==='function'&&!gsnd('fuse'))blip(900)}
function explodeTnt(pos,radius,dmg){
 radius=radius||3;dmg=dmg||22;
 const cx=Math.floor(pos[0]),cy=Math.floor(pos[1]),cz=Math.floor(pos[2]),R=Math.ceil(radius);
 for(let x=cx-R;x<=cx+R;x++)for(let y=cy-R;y<=cy+R;y++)for(let z=cz-R;z<=cz+R;z++){
  if(!inb(x,y,z))continue;
  const d=Math.hypot(x+.5-pos[0],y+.5-pos[1],z+.5-pos[2]);if(d>radius)continue;
  const id=get(x,y,z);if(!id||CUNBREAK[id]||isWater(id)||isLava(id)||isPortal(id))continue;
  if(id===tntId()){edit(x,y,z,AIR);primeTnt([x+.5,y+.5,z+.5],.3+Math.random()*.5);continue} /* cadeia: acende parada */
  edit(x,y,z,AIR);
  if(world.host&&Math.random()<.3){const rule=Object.hasOwn(DROPS,baseOf(id))?DROPS[baseOf(id)]:[{id:baseOf(id)}];
   for(const [did,n] of rollDrops(rule))dropItem(did,n,[x+.5,y+.5,z+.5])}}
 for(let i=0;i<70;i++){const a=Math.random()*6.28,e=Math.random()*3.14-.5,sp=3+Math.random()*9;
  addPart(pos.slice(),[Math.cos(a)*Math.cos(e)*sp,Math.sin(e)*sp+3,Math.sin(a)*Math.cos(e)*sp],.5+Math.random()*.8,tileUV(33+(i%3),true),.09,10,true)}
 if(typeof gsnd==='function'&&!gsnd('explode')){sfx('soft',1);blip(60)}
 const hurtEnt=p=>{const d=Math.hypot(p[0]-pos[0],p[1]-pos[1],p[2]-pos[2]);
  return d>radius*2.2?0:Math.max(0,Math.round(dmg*(1-d/(radius*2.2))))};
 if(surv()&&me.hp>0){const d=hurtEnt([me.pos[0],me.pos[1]+.9,me.pos[2]]);
  if(d>0){me.invT=0;hurt(d,'explosao');
   const dx=me.pos[0]-pos[0],dz=me.pos[2]-pos[2],L=Math.hypot(dx,dz)||1;
   me.vel[0]+=dx/L*9;me.vel[2]+=dz/L*9;me.vel[1]=Math.max(me.vel[1],6)}}
 for(const m of mobs){if(m.hp<=0)continue;const d=hurtEnt([m.pos[0],m.pos[1]+.5,m.pos[2]]);
  if(d>0&&damageMob(m,d,pos,2,0))loot(m.type,m.pos)}
 for(const d of drops){const dd=Math.hypot(d.pos[0]-pos[0],d.pos[1]-pos[1],d.pos[2]-pos[2]);
  if(dd<radius*1.6){const dx=d.pos[0]-pos[0],dz=d.pos[2]-pos[2],L=Math.hypot(dx,dz)||1;
   d.vel=d.vel||[0,0,0];d.vel[0]+=dx/L*7;d.vel[2]+=dz/L*7;d.vel[1]=6}}
}
function tntSupportTop(t){
 /* topo do apoio embaixo da TNT (centro t.pos, meia altura .5), ou null se nao tem apoio */
 const x=Math.floor(t.pos[0]),z=Math.floor(t.pos[2]);
 const y=Math.floor(t.pos[1]-.5-.01);
 const id=get(x,y,z);if(!id||isWater(id)||isLava(id))return null;
 const boxes=collisionBoxes(id,x,y,z);if(!boxes.length)return null;
 let top=0;for(const b of boxes)top=Math.max(top,b[4]);
 return top>0?y+top:null}
function tickTnt(dt){
 for(let i=TNTS.length;i--;){const t=TNTS[i];t.fuse-=dt;
  /* NAO anda: X/Z nunca mudam. So gravidade no Y, se perder o apoio. */
  const top=tntSupportTop(t);
  if(top===null||t.pos[1]-.5>top+.001){
   t.vy=Math.max(t.vy-22*dt,-20);
   let ny=t.pos[1]+t.vy*dt;
   const nt={pos:[t.pos[0],ny,t.pos[2]]},ntop=tntSupportTop(nt);
   if(ntop!==null&&ny-.5<=ntop){ny=ntop+.5;t.vy=0}
   t.pos[1]=ny;
  }else{t.pos[1]=top+.5;t.vy=0}
  if(Math.random()<.7)addPart([t.pos[0],t.pos[1]+.55,t.pos[2]],[0,.8,0],.4,tileUV(33,true),.05,-1,true);
  if(t.fuse<=0){TNTS.splice(i,1);explodeTnt(t.pos,3,22)}}}
function drawTnt(vp,now){
 for(const t of TNTS){
  const s=1+Math.max(0,.18*(1-t.fuse/4))*(Math.sin(now/40)>0?1:.4); /* fusivel piscando/crescendo */
  const it=itemMesh(tntId());
  gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);gl.uniform3f(U.ov,1,1,1);
  if(t.fuse<1&&Math.sin(now/30)>0)gl.uniform3f(U.tint,2,2,2);
  gl.uniformMatrix4fv(U.m,false,chain(vp,T(t.pos[0],t.pos[1]-.45,t.pos[2]),S(.95*s)));
  draw(it.m);gl.uniform3f(U.tint,1,1,1);gl.uniform3f(U.ov,0,0,0)}}
(function(){
 const _tick=tickWorld;tickWorld=function(dt){_tick(dt);try{if(world)tickTnt(dt)}catch(e){console.warn('tnt tick',e)}};
 const _draw=drawProjs;drawProjs=function(vp,now){_draw(vp,now);try{drawTnt(vp,now)}catch(e){}};
 const _place=doPlace;doPlace=function(ray,auto){
  if(world&&!screen&&!me.spec&&heldId()===ID.flint_and_steel){
   const r=ray||raycast(eye(),dirOf(me.yaw,me.pitch));
   if(r&&r.id===tntId()){if(!auto)swing();
    edit(...r.hit,AIR);primeTnt([r.hit[0]+.5,r.hit[1]+.5,r.hit[2]+.5],4);
    const hs=inv[sel];if(surv()&&hs&&DURA[hs.id])wearStack(inv,sel,1);
    return}}
  return _place(ray,auto)};
 const _enter=enterWorld;enterWorld=function(w,g){TNTS.length=0;return _enter(w,g)};
 window.TNTS=TNTS;window.primeTnt=primeTnt;window.explodeTnt=explodeTnt;
})();
