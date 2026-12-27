'use strict';
/* 0.62: entidades completas (auditoria Entity + rideable Bedrock)
   TNT/explosao, arco/flecha, barco, montar (minecraft:rideable), pocoes/efeitos,
   name tag, quadro/pintura/suporte, spawn so em chao valido + IA de mob.
   Desenho Bedrock (wiki.bedrock.dev): components no JSON do mob;
   minecraft:rideable {seat_count, seats[{position}], family_types,
   pull_in_entities, controlling_seat}. */
const E62={tnts:[],boats:[],decor:[],fx:{},mount:null,bowT:-1,tags:new Map(),vp:null,aiBudget:0,spawnStats:{}};
const FXDEF={speed:{name:'Velocidade',dur:90,col:'#7db4ff'},slowness:{name:'Lentidão',dur:60,col:'#5a6e8c'},
 poison:{name:'Veneno',dur:30,col:'#50a028'},regeneration:{name:'Regeneração',dur:45,col:'#ff6eb4'},
 strength:{name:'Força',dur:90,col:'#b42828'},night_vision:{name:'Visão Noturna',dur:180,col:'#283cc8'}};
const e62id=s=>ID[s]||0;
const dist3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function rideableOf(K){const r=K&&K.rideable;if(!r)return null;
 const seats=(Array.isArray(r.seats)?r.seats:[r.seats]).filter(Boolean).map(s=>({position:Array.isArray(s.position)?s.position:[0,1,0]}));
 const count=Math.max(1,Math.min(8,r.seat_count||seats.length||1));
 while(seats.length<count)seats.push({position:[0,1,-.6*seats.length]});
 return {seat_count:count,seats:seats.slice(0,count),family_types:r.family_types||['player'],
  pull_in_entities:!!r.pull_in_entities,controlling_seat:r.controlling_seat|0,requires_saddle:!!r.requires_saddle}}
/* ---------- explosao ---------- */
function explode62(pos,radius,dmg){
 radius=radius||3;dmg=dmg||22;
 const cx=Math.floor(pos[0]),cy=Math.floor(pos[1]),cz=Math.floor(pos[2]),R=Math.ceil(radius);
 for(let x=cx-R;x<=cx+R;x++)for(let y=cy-R;y<=cy+R;y++)for(let z=cz-R;z<=cz+R;z++){
  if(!inb(x,y,z))continue;const d=Math.hypot(x+.5-pos[0],y+.5-pos[1],z+.5-pos[2]);if(d>radius)continue;
  const id=get(x,y,z);if(!id||CUNBREAK[id]||isWater(id)||isLava(id)||isPortal(id))continue;
  if(id===e62id('tnt')){edit(x,y,z,AIR);primeTnt([x+.5,y+.5,z+.5],.3+Math.random()*.5);continue}
  edit(x,y,z,AIR);
  if(world.host&&Math.random()<.3){const rule=Object.hasOwn(DROPS,baseOf(id))?DROPS[baseOf(id)]:[{id:baseOf(id)}];
   for(const [did,n] of rollDrops(rule))dropItem(did,n,[x+.5,y+.5,z+.5])}}
 for(let i=0;i<70;i++){const a=Math.random()*6.28,e=Math.random()*3.14-.5,sp=3+Math.random()*9;
  addPart(pos.slice(),[Math.cos(a)*Math.cos(e)*sp,Math.sin(e)*sp+3,Math.sin(a)*Math.cos(e)*sp],.5+Math.random()*.8,tileUV(33+(i%3),true),.09,10,true)}
 if(typeof gsnd==='function'&&!gsnd('explode')){sfx('soft',1);blip(60)}
 const hurtEnt=(p,hp)=>{const d=dist3(p,pos);if(d>radius*2.2)return 0;
  return Math.max(0,Math.round(dmg*(1-d/(radius*2.2))))};
 if(surv()&&me.hp>0){const d=hurtEnt([me.pos[0],me.pos[1]+.9,me.pos[2]]);
  if(d>0){me.invT=0;hurt(d,'explosao');
   const dx=me.pos[0]-pos[0],dz=me.pos[2]-pos[2],L=Math.hypot(dx,dz)||1;
   me.vel[0]+=dx/L*9;me.vel[2]+=dz/L*9;me.vel[1]=Math.max(me.vel[1],6)}}
 for(const m of mobs){if(m.hp<=0)continue;const d=hurtEnt([m.pos[0],m.pos[1]+.5,m.pos[2]]);
  if(d>0&&damageMob(m,d,pos,2,0))loot(m.type,m.pos)}
 for(const d of drops){const dd=dist3(d.pos,pos);if(dd<radius*1.6){d.hp=(d.hp??5)-10;
  const dx=d.pos[0]-pos[0],dz=d.pos[2]-pos[2],L=Math.hypot(dx,dz)||1;
  d.vel[0]+=dx/L*7;d.vel[2]+=dz/L*7;d.vel[1]=6}}
}
function primeTnt(pos,fuse){E62.tnts.push({pos:pos.slice(),vel:[(Math.random()-.5)*.6,2.5,(Math.random()-.5)*.6],fuse:fuse??4,yaw:Math.random()*6.28});
 if(typeof gsnd==='function'&&!gsnd('fuse'))blip(900)}
/* ---------- efeitos ---------- */
function applyFx(kind,dur){const F=FXDEF[kind];if(!F)return;E62.fx[kind]=Math.max(E62.fx[kind]||0,dur||F.dur);fxHud()}
function fxHud(){let el=document.getElementById('fxhud');
 if(!el){el=document.createElement('div');el.id='fxhud';
  el.style.cssText='position:fixed;top:64px;right:8px;z-index:60;display:flex;flex-direction:column;gap:4px;pointer-events:none;font:700 12px system-ui;color:#fff;text-shadow:1px 1px 2px #000';
  document.body.appendChild(el)}
 el.innerHTML=Object.keys(E62.fx).filter(k=>E62.fx[k]>0).map(k=>
  `<div style="background:${FXDEF[k].col}cc;border:2px solid #0008;border-radius:6px;padding:3px 8px">${FXDEF[k].name} ${Math.ceil(E62.fx[k])}s</div>`).join('')}
/* ---------- montar / barco ---------- */
function seatPos(ent,seat){const r=rideableOf(ent.K||MOBS[ent.type])||ent.ride;if(!r)return ent.pos.slice();
 const s=r.seats[Math.min(seat,r.seats.length-1)].position,yaw=ent.yaw||0;
 const lx=s[0],lz=s[2];
 return [ent.pos[0]+lx*Math.cos(yaw)+lz*Math.sin(yaw),ent.pos[1]+s[1],ent.pos[2]-lx*Math.sin(yaw)+lz*Math.cos(yaw)]}
function mountEnt(ent,seat){E62.mount={ent,seat:seat||0};me.fly=false;
 toast(ent.boat?'Você entrou no barco — agache pra sair':'Você montou — agache pra descer')}
function dismount(){if(!E62.mount)return;const e=E62.mount.ent;E62.mount=null;
 me.pos=[e.pos[0]+1.2,Math.max(me.pos[1],e.pos[1]+.2),e.pos[2]];me.vel=[0,2,0];toast('Você desceu')}
function nearestRideable(){let best=null,bd=3.4;
 const consider=(ent,K)=>{const r=rideableOf(K);if(!r)return;
  if(!r.family_types.includes('player'))return;
  const d=dist3(ent.pos,me.pos);if(d<bd){bd=d;best={ent,K,r}}};
 for(const m of mobs)if(m.hp>0&&!m.die)consider(m,MOBS[m.type]);
 for(const b of E62.boats)consider(b,b.K);
 return best}
function tryInteract62(){
 if(E62.mount)return false;
 const hit=nearestRideable();if(!hit)return false;
 const {ent,K,r}=hit;
 const occupied=new Set(ent.riders||[]);
 let seat=-1;for(let i=0;i<r.seat_count;i++)if(!occupied.has(i)){seat=i;break}
 if(seat<0){toast('Sem assento livre');return true}
 if(r.requires_saddle&&!ent.saddled){
  if(heldId()===e62id('saddle')){ent.saddled=true;if(surv())useOne();toast('Sela colocada! Toque de novo pra montar');return true}
  toast('Precisa de uma sela pra montar');return true}
 ent.riders=ent.riders||[];ent.riders.push(seat);mountEnt(ent,seat);return true}
/* ---------- uso de itens novos ---------- */
function useItem62(ray){
 const id=heldId();if(!id||me.spec)return false;
 const slug=Object.keys(ID).find(k=>ID[k]===id);
 if(slug==='bow'){if(E62.bowT<0){E62.bowT=0;swing()}return true}
 if(slug&&slug.startsWith('potion_')){const kind=slug.slice(7);
  if(FXDEF[kind]){applyFx(kind);if(surv()){useOne();addItem(e62id('glass_bottle'),1)}
   blip(600);toast(FXDEF[kind].name+' por '+FXDEF[kind].dur+'s');return true}}
 if(slug==='oak_boat'){const o=eye(),d=dirOf(me.yaw,me.pitch);
  const p=[me.pos[0]+d[0]*2,me.pos[1]+.2,me.pos[2]+d[2]*2];
  const boat={boat:true,type:'boat',pos:p,vel:[0,0,0],yaw:me.yaw,hp:12,
   K:{h:.6,rideable:{seat_count:2,family_types:['player'],seats:[{position:[0,.45,.35]},{position:[0,.45,-.55]}],controlling_seat:0,pull_in_entities:true}},
   riders:[]};
  E62.boats.push(boat);if(surv())useOne();swing();toast('Barco colocado — toque nele pra entrar');return true}
 if(slug==='name_tag'){const m=mobs.filter(x=>x.hp>0).sort((a,b)=>dist3(a.pos,me.pos)-dist3(b.pos,me.pos))[0];
  if(m&&dist3(m.pos,me.pos)<4){const nm=prompt('Nome do mob:',m.customName||'');
   if(nm&&nm.trim()){m.customName=nm.trim().slice(0,24);if(surv())useOne();toast('Mob nomeado: '+m.customName)}return true}
  toast('Chegue perto de um mob pra nomear');return true}
 if((slug==='painting'||slug==='item_frame'||slug==='armor_stand')&&ray){
  const face=ray.prev,cell=ray.hit;
  const dir=[face[0]-cell[0],face[1]-cell[1],face[2]-cell[2]];
  if(slug!=='armor_stand'&&dir[1]!==0){toast('Coloque numa parede');return true}
  const p=slug==='armor_stand'?[face[0]+.5,face[1],face[2]+.5]
   :[cell[0]+.5+dir[0]*.56,cell[1]+.5,cell[2]+.5+dir[2]*.56];
  E62.decor.push({kind:slug,pos:p,dir,yaw:Math.atan2(dir[0],dir[2]),
   variant:Math.random()*4|0,item:0,armor:[0,0,0,0]});
  if(surv())useOne();swing();save62();return true}
 if(id===e62id('flint_and_steel')&&ray&&ray.id===e62id('tnt')){
  edit(...ray.hit,AIR);primeTnt([ray.hit[0]+.5,ray.hit[1]+.5,ray.hit[2]+.5],4);swing();return true}
 /* interagir com decoracao perto */
 const dec=E62.decor.filter(x=>dist3(x.pos,me.pos)<3.2).sort((a,b)=>dist3(a.pos,me.pos)-dist3(b.pos,me.pos))[0];
 if(dec&&!ray){/* sem mira em bloco: nao rouba o toque */}
 if(dec&&ray&&dist3(dec.pos,[ray.hit[0]+.5,ray.hit[1]+.5,ray.hit[2]+.5])<1.6){
  if(dec.kind==='item_frame'){if(dec.item){addItem(dec.item,1);dec.item=0}
   else if(id&&!isItem(id)||id){dec.item=id;if(surv())useOne()}swing();save62();return true}
  if(dec.kind==='armor_stand'){const A=ARMOR[id];
   if(A){if(dec.armor[A.s])addItem(dec.armor[A.s],1);dec.armor[A.s]=id;if(surv())useOne()}
   else{for(let i=0;i<4;i++)if(dec.armor[i]){addItem(dec.armor[i],1);dec.armor[i]=0}}
   swing();save62();return true}
  if(dec.kind==='painting'){dec.variant=(dec.variant+1)%4;swing();save62();return true}}
 return false}
function releaseBow(){
 if(E62.bowT<0)return;const t=E62.bowT;E62.bowT=-1;
 if(t<.12||!world||screen)return;
 const arrows=inv.findIndex(s=>s&&s.id===e62id('arrow'));
 if(surv()&&arrows<0){toast('Sem flechas');return}
 if(surv()){if(--inv[arrows].n<=0)inv[arrows]=null;renderHotbar()}
 const power=Math.min(1,.35+t/1.1),o=eye(),d=dirOf(me.yaw,me.pitch);
 projs.push({pos:[o[0]+d[0]*.6,o[1]-.1,o[2]+d[2]*.6],
  vel:d.map(v=>v*(14+34*power)),dmg:Math.round(3+7*power),life:6,src:null,
  kind:'arrow',fromPlayer:true,grav:22,stuck:0});
 if(typeof gsnd==='function'&&!gsnd('bow'))blip(500);
 if(surv()&&inv[sel]&&DURA[inv[sel].id])wearStack(inv,sel,1)}
/* ---------- spawn valido + IA ---------- */
function spawnSurfaceOk(x,y,z,K){
 /* y = bloco do chao; nasce em y+1 */
 const g=get(x,y,z);if(!g)return false;
 if(K&&K.aquatic)return isWater(get(x,y+1,z));
 if(isWater(g)||isLava(g))return false;
 if(CNOSPAWN[g]||CLEAVES[g]||CGLASS[g]||CROSS[g]||isPlant(g))return false;
 if(!isSolid(g))return false;
 const boxes=collisionBoxes(g,x,y,z);
 if(!boxes.length||Math.max(...boxes.map(b=>b[4]))<.95)return false; /* laje fina/planta nao */
 for(let dy=1;dy<=Math.ceil((K&&K.h)||1.8);dy++){
  const a=get(x,y+dy,z);if(isSolid(a)||isWater(a)||isLava(a))return false}
 return true}
function spawnLightOk(x,y,z,K){
 const sky=typeof skyAt==='function'?skyAt(x,y+1,z):15,blk=typeof blkAt==='function'?blkAt(x,y+1,z):0;
 const light=Math.max(blk,sky*(typeof dayNow==='number'?dayNow:1));
 if(K&&K.hostile)return light<=7||(typeof dayNow==='number'&&dayNow<.35&&blk<=7);
 return light>=7}
window.E62AI=function(m,K,tg,dist,dt){
 /* devolve {dir:[x,z],sp:mult} ou null pra manter o comportamento base */
 const now=performance.now()/1000;
 if(m.fleeT>0){m.fleeT-=dt;const dx=m.pos[0]-(m.fleeFrom?m.fleeFrom[0]:me.pos[0]),
   dz=m.pos[2]-(m.fleeFrom?m.fleeFrom[2]:me.pos[2]),L=Math.hypot(dx,dz)||1;
  return {dir:[dx/L,dz/L],sp:1.7}}
 /* perigo: lava/fogo logo a frente ou embaixo */
 const dangerAt=(x,z)=>{const bx=Math.floor(x),bz=Math.floor(z);
  for(let dy=0;dy>=-2;dy--){const id=get(bx,Math.floor(m.pos[1])+dy,bz);
   if(isLava(id)||id===ID.fire)return true;if(isSolid(id))return false}return false};
 if(dangerAt(m.pos[0],m.pos[2])||m.burn>0){
  let best=null,bs=-1e9;
  for(let i=0;i<8;i++){const a=i/8*6.283,x=m.pos[0]+Math.cos(a)*2,z=m.pos[2]+Math.sin(a)*2;
   if(dangerAt(x,z))continue;const s=-Math.hypot(x-me.pos[0],z-me.pos[2]);
   if(s>bs){bs=s;best=[Math.cos(a),Math.sin(a)]}}
  if(best)return {dir:best,sp:1.6}}
 const chase=K.hostile&&tg.ok&&dist<(K.follow||18);
 if(chase){
  /* perde o alvo atras de parede depois de ~4s sem ver */
  const los=(()=>{const y0=m.pos[1]+K.h*.7,steps=Math.max(1,Math.ceil(dist));
   for(let i=1;i<steps;i++){const f=i/steps;
    if(isOpaque(get(Math.floor(m.pos[0]+(tg.pos[0]-m.pos[0])*f),
     Math.floor(y0+(tg.pos[1]+1.2-y0)*f),Math.floor(m.pos[2]+(tg.pos[2]-m.pos[2])*f))))return false}
   return true})();
  m.seenT=los?now:(m.seenT||now);
  if(!los&&now-m.seenT>4)return {dir:[0,0],sp:0};
  /* contorno: se a frente esta bloqueada, desvia pro lado livre (orcamento) */
  if(E62.aiBudget>0){E62.aiBudget--;
   const dx=(tg.pos[0]-m.pos[0])/(dist||1),dz=(tg.pos[2]-m.pos[2])/(dist||1);
   const blocked=(vx,vz)=>{const p=[m.pos[0]+vx*1.1,m.pos[1],m.pos[2]+vz*1.1];
     if(collides(p,K.h,mw(K)/2)){const q=p.slice();q[1]+=1.05;return collides(q,K.h,mw(K)/2)}
     /* buraco/lava a frente */
     const bx=Math.floor(p[0]),bz=Math.floor(p[2]);let drop=0;
     for(let dy=0;dy>=-4;dy--){const id=get(bx,Math.floor(m.pos[1])+dy,bz);
      if(isLava(id))return true;if(isSolid(id)){drop=-dy;break}drop=5}
     return drop>3};
   if(m.avoidT>0&&m.avoidDir){m.avoidT-=dt;return {dir:m.avoidDir,sp:1}}
   if(blocked(dx,dz)){
    const side=m.avoidSide||(Math.random()<.5?1:-1);
    for(const s of [side,-side]){const px=-dz*s,pz=dx*s;
     if(!blocked(px,pz)){m.avoidSide=s;m.avoidDir=[px,pz];m.avoidT=1.2;return {dir:[px,pz],sp:1}}}
    return {dir:[-dx,-dz],sp:.6}}}
  return null}
 /* passivo/passeio: nao anda pra agua funda nem buraco, nao gira no lugar */
 if(m.dir&&(m.dir[0]||m.dir[1])&&E62.aiBudget>0){E62.aiBudget--;
  const [vx,vz]=m.dir,bx=Math.floor(m.pos[0]+vx*1.4),bz=Math.floor(m.pos[2]+vz*1.4);
  let bad=false,depth=0;
  for(let dy=1;dy>=-5;dy--){const id=get(bx,Math.floor(m.pos[1])+dy,bz);
   if(isLava(id)){bad=true;break}
   if(isWater(id)){depth++;if(depth>=2&&!K.aquatic){bad=true;break}continue}
   if(isSolid(id))break;if(dy===-5)bad=true}
  if(bad){const a=Math.atan2(vz,vx)+2.2;m.dir=[Math.cos(a),Math.sin(a)];m.wt=Math.max(m.wt,1.5);
   return {dir:m.dir,sp:.5}}}
 return null};
/* ---------- tick ---------- */
function tick62(dt){
 if(!world)return;
 E62.aiBudget=24;
 /* TNT acesa */
 for(let i=E62.tnts.length;i--;){const t=E62.tnts[i];t.fuse-=dt;
  t.vel[1]=Math.max(t.vel[1]-22*dt,-20);
  for(const a of [1,0,2]){const p=t.pos.slice();p[a]+=t.vel[a]*dt;
   if(!solidAt([p[0],p[1]-.45,p[2]]))t.pos=p;else t.vel[a]=0}
  if(Math.random()<.7)addPart([t.pos[0],t.pos[1]+.55,t.pos[2]],[0,.8,0],.4,tileUV(33,true),.05,-1,true);
  if(t.fuse<=0){E62.tnts.splice(i,1);explode62(t.pos,3,22)}}
 /* creeper */
 for(const m of mobs){const K=MOBS[m.type];if(!K||!K.explodes||m.hp<=0)continue;
  const d=dist3(m.pos,me.pos);
  if(surv()&&d<2.6){m.fuseT=(m.fuseT||0)+dt;if(Math.random()<.5)blip(1200);
   if(m.fuseT>=K.explodes.fuse){m.hp=0;m.die=99;explode62([m.pos[0],m.pos[1]+.8,m.pos[2]],K.explodes.radius,K.explodes.damage)}}
  else m.fuseT=Math.max(0,(m.fuseT||0)-dt*2)}
 /* barco */
 for(const b of E62.boats){
  const inW=isWater(get(Math.floor(b.pos[0]),Math.floor(b.pos[1]),Math.floor(b.pos[2])))||
            isWater(get(Math.floor(b.pos[0]),Math.floor(b.pos[1]-.5),Math.floor(b.pos[2])));
  const mounted=E62.mount&&E62.mount.ent===b;
  if(mounted){const f=(held.forward?1:0)-(held.back?1:0)-joy.y,s=(held.right?1:0)-(held.left?1:0)+joy.x;
   b.yaw+=(s*-1.6)*dt;
   const sp=f*(inW?5.2:1.2);
   b.vel[0]+= (Math.sin(b.yaw)*sp-b.vel[0])*Math.min(1,dt*2.5);
   b.vel[2]+= (Math.cos(b.yaw)*sp-b.vel[2])*Math.min(1,dt*2.5)}
  else{b.vel[0]*=1-Math.min(1,dt*.8);b.vel[2]*=1-Math.min(1,dt*.8)}
  if(inW){let surf=b.pos[1];
   for(let y=Math.floor(b.pos[1])+2;y>Math.floor(b.pos[1])-4;y--)
    if(isWater(get(Math.floor(b.pos[0]),y,Math.floor(b.pos[2])))){surf=y+.78;break}
   b.vel[1]+=(surf-b.pos[1])*dt*10;b.vel[1]*=1-Math.min(1,dt*4)}
  else b.vel[1]=Math.max(b.vel[1]-22*dt,-18);
  for(const a of [0,2,1]){const p=b.pos.slice();p[a]+=b.vel[a]*dt;
   if(!collides(p,.6,.7))b.pos=p;else b.vel[a]=0}
  if(b.hp<=0){dropItem(e62id('oak_boat'),1,b.pos);E62.boats.splice(E62.boats.indexOf(b),1);
   if(mounted)E62.mount=null}}
 /* montaria: player preso no assento, controle no assento do motorista */
 if(E62.mount){const {ent,seat}=E62.mount;
  if(ent.hp<=0||ent.die){dismount()}
  else{
   if(held.sneak&&!ent.boat){/* agachar desce (toque) */}
   const r=rideableOf(ent.K||MOBS[ent.type]);
   if(r&&seat===r.controlling_seat&&!ent.boat){
    const f=(held.forward?1:0)-(held.back?1:0)-joy.y,s=(held.right?1:0)-(held.left?1:0)+joy.x;
    if(Math.abs(f)>.05||Math.abs(s)>.05){ent.yaw=me.yaw;
     ent.dir=[Math.sin(me.yaw)*f-Math.cos(me.yaw)*s,Math.cos(me.yaw)*f+Math.sin(me.yaw)*s];
     const L=Math.hypot(ent.dir[0],ent.dir[1])||1;ent.dir=[ent.dir[0]/L,ent.dir[1]/L];
     ent.wt=1;ent.riddenSp=(MOBS[ent.type]?MOBS[ent.type].spd*1.6:4)}
    else ent.riddenSp=0}
   const sp=seatPos(ent,seat);me.pos=sp;me.vel=[0,0,0];me.ground=true;me.peak=sp[1];
   me.crouch=.55}}
 /* arco puxando */
 if(E62.bowT>=0)E62.bowT+=dt;
 /* efeitos */
 let fxChanged=false;
 for(const k in E62.fx){if(E62.fx[k]>0){E62.fx[k]-=dt;fxChanged=true;
  if(k==='poison'&&surv()&&me.hp>2){E62._pois=(E62._pois||0)+dt;
   if(E62._pois>1.2){E62._pois=0;me.invT=0;hurt(1,'veneno')}}
  if(k==='regeneration'&&surv()&&me.hp<20){E62._reg=(E62._reg||0)+dt;
   if(E62._reg>2){E62._reg=0;me.hp=Math.min(20,me.hp+1);hudSig='';renderStats()}}}}
 if(fxChanged&&(E62._fxHudT=(E62._fxHudT||0)+dt)>.5){E62._fxHudT=0;fxHud()}
 if(E62.fx.night_vision>0&&typeof gl!=='undefined'){/* brilho sobe no draw via uniform no frame */}
 /* drops com vida: fogo/lava destroi (ja existia), explosao idem */
 for(let i=drops.length;i--;)if(drops[i].hp!==undefined&&drops[i].hp<=0)drops.splice(i,1);
 /* name tags DOM */
 updateTags62();
}
function updateTags62(){
 const host=document.getElementById('tags');if(!host||!E62.vp)return;
 const seen=new Set();
 for(const m of mobs){if(!m.customName||m.hp<=0)continue;seen.add(m);
  let el=E62.tags.get(m);
  if(!el){el=document.createElement('div');el.textContent=m.customName;
   el.style.cssText='position:absolute;transform:translate(-50%,-100%);background:#0009;color:#fff;padding:1px 6px;border-radius:4px;font:700 12px system-ui;pointer-events:none;white-space:nowrap';
   host.appendChild(el);E62.tags.set(m,el)}
  const p=project62([m.pos[0],m.pos[1]+(MOBS[m.type]?MOBS[m.type].h:1)+.35,m.pos[2]]);
  if(!p||p[2]>1){el.style.display='none';continue}
  el.style.display='block';el.style.left=(p[0]*innerWidth)+'px';el.style.top=(p[1]*innerHeight)+'px'}
 for(const [m,el] of E62.tags)if(!seen.has(m)){el.remove();E62.tags.delete(m)}}
function project62(p){const m=E62.vp;if(!m)return null;
 const x=m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],y=m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],
       z=m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14],w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];
 if(w<=0)return null;return [(x/w+1)/2,(1-y/w)/2,z/w]}
/* ---------- desenho das entidades novas ---------- */
let boxMesh62=null;
function drawBox62(vp,pos,yaw,sx,sy,sz,tile,tint){
 if(!boxMesh62)boxMesh62=mesh(bx(33,-.5,0,-.5,1,1,1));
 gl.uniform3f(U.ov,1,1,1);if(tint)gl.uniform3f(U.tint,...tint);
 gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 gl.uniformMatrix4fv(U.m,false,chain(vp,T(...pos),RY(yaw||0),
  new Float32Array([sx,0,0,0,0,sy,0,0,0,0,sz,0,0,0,0,1])));
 draw(boxMesh62);gl.uniform3f(U.tint,1,1,1);gl.uniform3f(U.ov,0,0,0)}
function draw62(vp,now){
 E62.vp=vp;
 for(const t of E62.tnts){const s=1+Math.max(0,.18*(1-t.fuse/4))*(Math.sin(now/40)>0?1:.4);
  const it=itemMesh(e62id('tnt'));
  gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);gl.uniform3f(U.ov,1,1,1);
  if(t.fuse<1&&Math.sin(now/30)>0)gl.uniform3f(U.tint,2,2,2);
  gl.uniformMatrix4fv(U.m,false,chain(vp,T(t.pos[0],t.pos[1]-.45,t.pos[2]),RY(t.yaw),S(.95*s)));
  draw(it.m);gl.uniform3f(U.tint,1,1,1);gl.uniform3f(U.ov,0,0,0)}
 for(const b of E62.boats){
  drawBox62(vp,[b.pos[0],b.pos[1],b.pos[2]],b.yaw,1.4,.45,1.9,33,[.62,.42,.24]);
  drawBox62(vp,[b.pos[0],b.pos[1]+.4,b.pos[2]],b.yaw,1.15,.18,1.6,33,[.78,.55,.32])}
 for(const d of E62.decor){
  if(d.kind==='armor_stand'){
   drawBox62(vp,d.pos,d.yaw,.16,1.7,.16,33,[.55,.38,.22]);
   drawBox62(vp,[d.pos[0],d.pos[1]+1.25,d.pos[2]],d.yaw,.95,.14,.14,33,[.55,.38,.22]);
   drawBox62(vp,d.pos,d.yaw,.8,.1,.8,33,[.45,.45,.48]);
   d.armor.forEach((id,i)=>{if(!id)return;const it=itemMesh(id);
    gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);gl.uniform3f(U.ov,1,1,1);
    gl.uniformMatrix4fv(U.m,false,chain(vp,T(d.pos[0],d.pos[1]+[1.55,1.05,.55,.08][i],d.pos[2]),RY(d.yaw),S(.55)));
    draw(it.m);gl.uniform3f(U.ov,0,0,0)})}
  else{
   const cols=[[.85,.8,.7],[.5,.7,.9],[.9,.6,.5],[.55,.85,.55]];
   const c=d.kind==='painting'?cols[d.variant%4]:[.6,.42,.24];
   drawBox62(vp,[d.pos[0],d.pos[1]-.45,d.pos[2]],d.yaw,.95,.95,.08,33,c);
   if(d.kind==='item_frame'&&d.item){const it=itemMesh(d.item);
    gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);gl.uniform3f(U.ov,1,1,1);
    gl.uniformMatrix4fv(U.m,false,chain(vp,T(d.pos[0],d.pos[1]-.22,d.pos[2]),RY(d.yaw),S(.5)));
    draw(it.m);gl.uniform3f(U.ov,0,0,0)}}}
 /* sela visivel no mob selado */
 for(const m of mobs)if(m.saddled&&m.hp>0)
  drawBox62(vp,[m.pos[0],m.pos[1]+(MOBS[m.type]?MOBS[m.type].h*.78:.7),m.pos[2]],m.yaw,.7,.16,.7,33,[.5,.32,.16]);
}
/* ---------- persistencia decor/barco/nomeados ---------- */
function save62(){try{if(!world||world.slot===undefined)return;
 store.set('e62'+world.slot,{decor:E62.decor,boats:E62.boats.map(b=>({pos:b.pos,yaw:b.yaw,hp:b.hp}))})}catch{}}
function load62(){try{E62.decor=[];E62.boats=[];E62.mount=null;E62.tnts=[];
 if(!world||world.slot===undefined)return;
 const s=store.get('e62'+world.slot);if(!s)return;
 E62.decor=Array.isArray(s.decor)?s.decor:[];
 for(const b of s.boats||[])E62.boats.push({boat:true,type:'boat',pos:b.pos,vel:[0,0,0],yaw:b.yaw||0,hp:b.hp||12,
  K:{h:.6,rideable:{seat_count:2,family_types:['player'],seats:[{position:[0,.45,.35]},{position:[0,.45,-.55]}],controlling_seat:0,pull_in_entities:true}},riders:[]})}catch{}}
/* ---------- hooks ---------- */
(function(){
 const _tick=tickWorld;tickWorld=function(dt){_tick(dt);try{tick62(dt)}catch(e){console.warn('0.62 tick',e)}};
 const _draw=drawProjs;drawProjs=function(vp,now){_draw(vp,now);try{draw62(vp,now)}catch(e){}};
 const _place=doPlace;doPlace=function(ray,auto){
  if(!auto&&world&&!screen&&!me.spec){
   ray=ray||raycast(eye(),dirOf(me.yaw,me.pitch));
   try{if(useItem62(ray))return;
    if(!held.sneak&&tryInteract62())return}catch(e){console.warn('0.62 use',e)}}
  return _place(ray,auto)};
 const _press=press;press=function(b,on,touch){
  if(b==='place'&&!on)releaseBow();
  if(b==='sneak'&&on&&E62.mount){dismount();return}
  return _press(b,on,touch)};
 addEventListener('pointerup',()=>releaseBow());
 addEventListener('mouseup',e=>{if(e.button===2)releaseBow()});
 const _phys=physics;physics=function(dt){
  if(E62.mount){/* montado: quem move e a montaria; so camera/gravidade leve */
   me.vel=[0,0,0];return}
  _phys(dt);
  const sp=E62.fx.speed>0?1.35:E62.fx.slowness>0?.55:1;
  if(sp!==1&&me.ground){me.pos[0]+=me.vel[0]*dt*(sp-1);me.pos[2]+=me.vel[2]*dt*(sp-1)}};
 const _dmg=damageMob;damageMob=function(m,dmg,from,kb,fire){
  if(E62.fx.strength>0&&from===me.pos)dmg+=3;
  const dead=_dmg(m,dmg,from,kb,fire);
  const K=MOBS[m.type];if(K&&!K.hostile&&!dead){m.fleeT=3;m.fleeFrom=from.slice?from.slice():me.pos.slice()}
  return dead};
 const _save=saveWorld;saveWorld=function(){save62();return _save()};
 const _enter=enterWorld;enterWorld=function(w,g){const r=_enter(w,g);load62();return r};
 /* flecha: gravidade + crava + dano em mob (projTick base so acerta player) */
 const _proj=projTick;projTick=function(dt){
  for(const p of projs){if(p.kind==='arrow'&&!p.stuck){
   p.vel[1]-=(p.grav||22)*dt;
   p.vel[0]*=1-dt*.12;p.vel[2]*=1-dt*.12;
   if(p.fromPlayer){for(const m of mobs){if(m.hp<=0||m.die)continue;
     const K=MOBS[m.type]||{h:1};
     if(Math.hypot(p.pos[0]-m.pos[0],p.pos[2]-m.pos[2])<.55&&
        p.pos[1]>m.pos[1]-.1&&p.pos[1]<m.pos[1]+K.h+.1){
      if(damageMob(m,p.dmg,me.pos,1,0))loot(m.type,m.pos);
      p.life=0;break}}}}}
  _proj(dt)};
 /* esqueleto atira flecha de verdade */
 const _fire=fireProj;fireProj=function(m,K,tg){const n0=projs.length;_fire(m,K,tg);
  if(projs.length>n0){const p=projs[projs.length-1];p.kind='arrow';p.grav=14;
   p.vel[1]+=Math.hypot(p.vel[0],p.vel[2])*.12}};
 window.E62=E62;window.explode62=explode62;window.applyFx=applyFx;
 window.spawnSurfaceOk=spawnSurfaceOk;window.spawnLightOk=spawnLightOk;
 window.primeTnt=primeTnt;window.rideableOf=rideableOf;
})();
