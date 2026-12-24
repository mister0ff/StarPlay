/* ===================================================================
   commands.js — seletores, comandos, command block, structure block,
   títulos na tela e Voice Chat v2 (fontes de áudio).
   Carregado depois de engine/audio/worldgen/data/minipack.
   =================================================================== */
const rawChat=chat;let _cap=null;
chat=function(m){if(_cap){_cap.push(String(m));return}return rawChat(m)};
const G_=p=>world.inf?global_(p):p.slice(), L_=g=>world.inf?local(g):g.slice();
const CBDIRS=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],CBDIRN=['Leste (+X)','Oeste (-X)','Cima (+Y)','Baixo (-Y)','Sul (+Z)','Norte (-Z)'];
const Cmd={blk:null,q:[],acc:0,rt:{},
 canEdit(){return !!world&&(world.server?isAdmin():(world.host&&cheatsOn()))},
 /* ---------- posição de quem executa ---------- */
 ctxE:null,ctxPos:null,self(){return this.ctxE||this.ents()[0]},
 execPos(){return this.ctxPos?this.ctxPos:this.blk?[this.blk[0]+.5,this.blk[1]+.5,this.blk[2]+.5]:G_(me.pos)},
 crd(t,i){const ref=this.execPos();if(t===undefined)return NaN;if(t[0]==='~'){const o=t.length>1?+t.slice(1):0;return Number.isFinite(o)?ref[i]+o:NaN}const v=+t;return i===1&&Number.isFinite(v)?intY(v):v}, /* y absoluto vem em coordenada exibida (-64.. no Overworld) */
 /* ---------- seletores ---------- */
 ents(){const o=[{k:'me',name:profile.nick,type:'player',pos:me.pos}];for(const [id,p] of Net.players)if((p.dim||'overworld')===world.dim)o.push({k:'pl',id,name:(p.info&&p.info.name)||id,type:'player',pos:local(p.pos)});return o},
 mobsL(){return mobs.filter(m=>m.hp>0).map(m=>({k:'mob',name:m.type,type:m.type,pos:m.pos,ref:m}))},
 sel(tok){const m=/^@([aerps])(?:\[(.*)\])?$/i.exec(tok||'');if(!m)return null;const k=m[1].toLowerCase(),A={};
  if(m[2])for(const part of m[2].split(',')){const i=part.indexOf('=');if(i>0)A[part.slice(0,i).trim().toLowerCase()]=part.slice(i+1).trim()}
  const ex=this.execPos(),ex1=L_(ex);let l;
  if(k==='s')l=[this.self()];else if(k==='e')l=[...this.ents(),...this.mobsL()];else l=this.ents();
  const dist=t=>Math.hypot(t.pos[0]-ex1[0],t.pos[1]-ex1[1],t.pos[2]-ex1[2]);
  if(A.type)l=l.filter(t=>t.type===A.type.replace(/^minecraft:/,''));
  if(A.name)l=l.filter(t=>t.name===A.name);
  if(A.distance){const d=A.distance;let lo=0,hi=1e9;if(d.includes('..')){const [a,b]=d.split('..');if(a!=='')lo=+a;if(b!=='')hi=+b}else lo=hi=+d;l=l.filter(t=>{const q=dist(t);return q>=lo&&q<=hi})}
  if(k==='p'){l=l.filter(t=>t.k!=='mob'||A.type).sort((a,b)=>dist(a)-dist(b)).slice(0,1)}
  else if(k==='r'){l=l.filter(t=>t.k!=='mob'||A.type);l=l.length?[l[Math.floor(Math.random()*l.length)]]:[]}
  else if(k==='a')l=l.filter(t=>t.k!=='mob');
  if(A.limit)l=l.slice(0,Math.max(0,+A.limit||0));return l},
 blockId(tok){if(tok===undefined)return null;let n=String(tok).toLowerCase().replace(/^minecraft:/,'').replace(/[\[{].*$/,'');if(n==='air'||n==='ar')return 0;if(/^\d+$/.test(n))return +n<512?+n:null;const v=ID[n];return v===undefined?null:v},
 /* ---------- feedback ---------- */
 fb(m){chat(m)},
 /* ---------- executa um texto de comando ---------- */
 run(t,blk){t=String(t||'').trim();if(t[0]==='/')t=t.slice(1);if(!t)return 0;const a=t.split(/\s+/),c=a[0].toLowerCase(),H=this.H[c];const pb=this.blk;this.blk=blk||null;
  if(!H){this.fb('Comando desconhecido: /'+c);this.blk=pb;return 0}
  let r=0;try{r=H.call(this,a,t)|0}catch(e){console.error(e);this.fb('Erro no comando: '+(e&&e.message||e))}this.blk=pb;return r},
 /* ---------- enviar ação a um jogador remoto ---------- */
 toRemote(ids,msg){if(ids.length&&world.host)Net.broadcast(Object.assign({t:'cmd',to:ids},msg))},
 recv(d){if(!d||(Array.isArray(d.to)&&!d.to.includes(profile.code)))return;
  if(d.a==='title')this.title(d.mode,String(d.m||'').slice(0,200));
  else if(d.a==='tp'&&Array.isArray(d.g)&&d.g.every(Number.isFinite))tpTo(d.g);
  else if(d.a==='give')this.giveLocal(d.id|0,d.n|0,d.slot);
  else if(d.a==='kill'){if(me.hp>0)die()}
  else if(d.a==='clear')this.clearLocal(d.id);
  else if(d.a==='dimension'&&DIMS.includes(d.dim)){if(switchDim(d.dim))chat(d.dim==='nether'?'Você entrou no Nether':d.dim==='end'?'Você entrou no End':'Você voltou ao Overworld')}},
 /* ---------- títulos ---------- */
 tEl:null,tT:{},
 titleInit(){if(this.tEl)return;const d=document.createElement('div');d.id='ttl';d.innerHTML='<div class="tt"></div><div class="ts"></div><div class="ta"></div>';document.body.appendChild(d);this.tEl={t:d.querySelector('.tt'),s:d.querySelector('.ts'),a:d.querySelector('.ta')}},
 title(mode,m){this.titleInit();const E=this.tEl;mode=String(mode).toLowerCase();
  const show=(e,txt,key,ms)=>{mcFmt(e,txt);e.style.transition='none';e.style.opacity='0';void e.offsetWidth;e.style.transition='opacity .4s';e.style.opacity='1';clearTimeout(this.tT[key]);this.tT[key]=setTimeout(()=>{e.style.transition='opacity 1s';e.style.opacity='0'},ms)};
  if(mode==='title')show(E.t,m,'t',3600);else if(mode==='subtitle')show(E.s,m,'s',3600);else if(mode==='actionbar')show(E.a,m,'a',2800);
  else if(mode==='clear'||mode==='reset'){for(const k of ['t','s','a']){E[k].style.opacity='0'}}},
 /* ---------- itens ---------- */
 slotRef(tok){if(tok===undefined)return null;const s=String(tok).toLowerCase();const am={'armor.head':0,'armor.chest':1,'armor.legs':2,'armor.feet':3,'capacete':0,'peitoral':1,'calca':2,'botas':3};
  if(s in am)return {arr:arm,i:am[s]};if(s==='weapon.offhand'||s==='offhand'||s==='mao_esquerda')return {arr:off,i:0};
  let m=/^(?:hotbar\.|barra\.)(\d)$/.exec(s);if(m)return {arr:inv,i:+m[1]};m=/^(?:inventory\.|inventario\.)(\d+)$/.exec(s);if(m&&+m[1]<27)return {arr:inv,i:9+ +m[1]};
  if(/^\d+$/.test(s)){const n=+s;if(n<36)return {arr:inv,i:n};if(n<40)return {arr:arm,i:n-36};if(n===40)return {arr:off,i:0}}return null},
 giveLocal(id,n,slot){if(!(id>0)||!(n>0))return 0;n=Math.min(n,6400);const M=maxS(id);let left=n;const R=slot!==undefined&&slot!==null?this.slotRef(slot):null;
  if(R){const cur=R.arr[R.i];if(cur&&cur.id===id){const k=Math.min(left,M-cur.n);cur.n+=k;left-=k}else if(!cur||true){const k=Math.min(left,M);R.arr[R.i]={id,n:k};left-=k}}
  if(left>0)left=addItem(id,left);renderHotbar();try{if(typeof renderStats==='function')renderStats()}catch{}return n-left},
 clearLocal(id){let c=0;for(const arr of [inv,arm,off])arr.forEach((s,i)=>{if(s&&(!id||s.id===id)){c+=s.n;arr[i]=null}});renderHotbar();return c},
 /* ---------- estruturas ---------- */
 lib(){return world.lib||(world.lib={})},
 getStruct(name){name=String(name).toLowerCase();const j=world.lib&&world.lib[name];if(j)return decodeStruct(j);const M=STRUCTS[name];return M&&M.data||null},
 save(name,gx,gy,gz,sx,sy,sz,ents,remove){const x0=gx-(world.ox||0),z0=gz-(world.oz||0);
  if(!inb(x0,gy,z0)||!inb(x0+sx-1,gy+sy-1,z0+sz-1))return null;
  const get2=(x,y,z)=>world.blocks[idx(x0+x,gy+y,z0+z)];const el=[];
  if(ents)for(const m of mobs)if(m.hp>0&&m.pos[0]>=x0&&m.pos[0]<x0+sx&&m.pos[1]>=gy&&m.pos[1]<gy+sy&&m.pos[2]>=z0&&m.pos[2]<z0+sz)el.push({type:m.type,pos:[+(m.pos[0]-x0).toFixed(2),+(m.pos[1]-gy).toFixed(2),+(m.pos[2]-z0).toFixed(2)]});
  const j=encodeStruct(name,sx,sy,sz,get2,el);this.lib()[name]=j;
  if(remove)for(let y=0;y<sy;y++)for(let z=0;z<sz;z++)for(let x=0;x<sx;x++)setBlock(x0+x,gy+y,z0+z,0);return j},
 paste(j,gx,gy,gz,ignoreAir){const d=j&&j.d?j:decodeStruct(j);if(!d)return 0;let c=0;const x0=gx-(world.ox||0),z0=gz-(world.oz||0);
  for(let y=0;y<d.sy;y++)for(let z=0;z<d.sz;z++)for(let x=0;x<d.sx;x++){const v=d.d[x+d.sx*(z+d.sz*y)];if(!v&&ignoreAir)continue;const X=x0+x,Y=gy+y,Z=z0+z;if(!inb(X,Y,Z))continue;setBlock(X,Y,Z,v);c++}
  for(const e of d.ents||[]){if(MOBS[e.type]&&Array.isArray(e.pos))mobs.push({mid:Math.random()*1e9|0,type:e.type,pos:[x0+e.pos[0],gy+e.pos[1],z0+e.pos[2]],vel:[0,0,0],yaw:0,hp:MOBS[e.type].hp,ph:0,wt:0,dir:[0,0],cd:0,ht:0,kx:0,kz:0})}
  try{wakeWater()}catch{}return c},
 /* ---------- command blocks ---------- */
 cfg(c,create){if(!world.cmd)world.cmd={};const k=ck(c);let e=world.cmd[k];if(!e&&create){const t=CMDB[get(...c)]||0;e=world.cmd[k]={c:'',note:'',cond:0,al:t===1?1:0,ft:0,dl:0,dir:this.facing()};}return e},
 facing(){const d=dirOf(me.yaw,0),ax=Math.abs(d[0]),az=Math.abs(d[2]);return ax>az?(d[0]>0?0:1):(d[2]>0?4:5)},
 powered(x,y,z){const hot=i=>isBtn(i)&&i>=BTN0+6;for(const d of CBDIRS){const X=x+d[0],Y=y+d[1],Z=z+d[2],n=get(X,Y,Z);if(hot(n))return true;if(isSolid(n))for(const e of CBDIRS)if(hot(get(X+e[0],Y+e[1],Z+e[2])))return true}return false},
 runBlock(e,x,y,z){const gk=G_([x,y,z]);const prev=_cap;_cap=[];let ok=0;
  try{ok=this.run(e.c,gk)?1:0}catch{}e.out=_cap.join('\n').slice(0,600);_cap=prev;const r=this.rt[ck([x,y,z])]||(this.rt[ck([x,y,z])]={});r.ok=ok;r.n=(r.n||0)+1;return ok},
 condOk(e,x,y,z){if(!e.cond)return true;const d=CBDIRS[e.dir|0],px=x-d[0],py=y-d[1],pz=z-d[2];const r=this.rt[ck([px,py,pz])];return !!(r&&r.ok)},
 fire(e,x,y,z,t){const go=()=>{if(!this.condOk(e,x,y,z)){(this.rt[ck([x,y,z])]||(this.rt[ck([x,y,z])]={})).ok=0}else this.runBlock(e,x,y,z);this.next(e,x,y,z)};
  if(t!==2&&e.dl>0)this.q.push({t:e.dl,fn:go});else go()},
 next(e,x,y,z,depth){depth=depth||0;if(depth>64)return;const d=CBDIRS[e.dir|0],X=x+d[0],Y=y+d[1],Z=z+d[2];if(!inb(X,Y,Z)||CMDB[get(X,Y,Z)]!==1)return;
  const n=world.cmd&&world.cmd[ck([X,Y,Z])];if(!n)return;if(!(n.al||this.powered(X,Y,Z))){(this.rt[ck([X,Y,Z])]||(this.rt[ck([X,Y,Z])]={})).ok=0;return}
  const go=()=>{if(!this.condOk(n,X,Y,Z)){(this.rt[ck([X,Y,Z])]||(this.rt[ck([X,Y,Z])]={})).ok=0}else this.runBlock(n,X,Y,Z);this.next(n,X,Y,Z,depth+1)};
  if(n.dl>0)this.q.push({t:n.dl,fn:go});else go()},
 step(){if(!world||!world.host)return;
  for(const q of this.q)q.t--;const due=this.q.filter(q=>q.t<=0);if(due.length){this.q=this.q.filter(q=>q.t>0);for(const q of due)try{q.fn()}catch(e){console.error(e)}}
  const C=world.cmd;if(C)for(const k in C){const e=C[k],p=k.split(',');const x=+p[0]-(world.ox||0),y=+p[1],z=+p[2]-(world.oz||0);if(!inb(x,y,z))continue;
   const t=CMDB[get(x,y,z)];if(t===undefined){delete C[k];delete this.rt[ck([x,y,z])];continue}
   if(t===1||!e.c)continue;const r=this.rt[ck([x,y,z])]||(this.rt[ck([x,y,z])]={}),pw=this.powered(x,y,z),rise=pw&&!r.pw;r.pw=pw;
   if(t===0){const act=e.al?!r.init:rise;r.init=1;if(act)this.fire(e,x,y,z,0)}
   else{const active=e.al||pw;if(!active){r.t=-1;continue}if(r.t===undefined||r.t<0)r.t=e.ft?0:Math.max(1,e.dl|0);else if(r.t>0)r.t--;
    if(r.t<=0){this.fire(e,x,y,z,2);r.t=Math.max(1,e.dl|0)}}}},
 frame(dt){this.acc+=dt;let n=0;while(this.acc>=.05&&n<5){this.acc-=.05;n++;this.step()}if(this.acc>.25)this.acc=0},
 /* ---------- bloco de estrutura: ações ---------- */
 scfg(c,create){if(!world.str)world.str={};const k=ck(c);let e=world.str[k];if(!e&&create)e=world.str[k]={mode:'save',name:'',sx:5,sy:5,sz:5,ox:0,oy:1,oz:0,ent:0,rm:0,rs:1,bb:1,ia:1};return e},
 sOrigin(c,e){const g=G_(c);return [g[0]+e.ox,g[1]+e.oy,g[2]+e.oz]},
 doSave(c,e){const nm=String(e.name||'').toLowerCase().replace(/[^a-z0-9_]/g,'');if(!nm){toast('Dê um nome à estrutura');return 0}const o=this.sOrigin(c,e);
  const j=this.save(nm,o[0],o[1],o[2],e.sx,e.sy,e.sz,e.ent,e.rm);if(!j){toast('A área precisa estar toda dentro da região carregada');return 0}toast('Estrutura "'+nm+'" salva ('+e.sx+'x'+e.sy+'x'+e.sz+')');return 1},
 doLoad(c,e){const nm=String(e.name||'').toLowerCase().replace(/[^a-z0-9_]/g,''),d=nm&&this.getStruct(nm);if(!d){toast('Estrutura não encontrada: '+nm);return 0}const o=this.sOrigin(c,e);const n=this.paste(d,o[0],o[1],o[2],e.ia);toast('Estrutura "'+nm+'" colada ('+n+' blocos)');return 1},
 /* ---------- arquivos ---------- */
 async saveFile(name,text){try{const f=new File([text],name,{type:'application/json'});if(/Android|iPhone|iPad/i.test(navigator.userAgent)&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return 'share'}}catch(e){if(e&&e.name==='AbortError')return 'cancel'}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{a.remove()},800);return 'dl'}catch{}
  try{await navigator.clipboard.writeText(text);return 'clip'}catch{}return null},
 metaTpl(nm){return JSON.stringify({id:nm,file:'structures/'+nm+'.structures',rarity:0.1,spacing:64,biomes:[],adjust_to_ground:true,ignore_air:true,foundation:'dirt',clear_vegetation:true,offset:[0,0,0]},null,2)},
};
/* ============================ COMANDOS ============================ */
Cmd.H={
 say(a,t){const m=t.slice(3).trim();if(!m){this.fb('Uso: /say <mensagem>');return 0}rawChat(m);if(world.host)Net.broadcast({t:'chat',m:m.slice(0,130)});return 1},
 title(a,t){if(a.length<3||(a.length<4&&!/^(clear|reset)$/i.test(a[2]))){this.fb('Uso: /title <seletor> <title|subtitle|actionbar|clear> <texto>');return 0}const ts=this.sel(a[1]);if(!ts){this.fb('Seletor inválido: '+a[1]+' (use @a @e @r @s @p)');return 0}
  const mode=a[2].toLowerCase();if(!['title','subtitle','actionbar','clear','reset'].includes(mode)){this.fb('Modo inválido: use title, subtitle, actionbar ou clear');return 0}
  const m=t.split(/\s+/).slice(3).join(' ');const ids=[];let me_=false;for(const x of ts){if(x.k==='me')me_=true;else if(x.k==='pl')ids.push(x.id)}
  if(me_)this.title(mode,m);this.toRemote(ids,{a:'title',mode,m:m.slice(0,200)});return ts.some(x=>x.k!=='mob')?1:0},
 fill(a){if(a.length<8){this.fb('Uso: /fill x1 y1 z1 x2 y2 z2 <bloco> [replace [filtro]|keep|hollow|outline|destroy]');return 0}
  const c=[0,1,2,3,4,5].map(i=>this.crd(a[1+i],i%3));if(!c.every(Number.isFinite)){this.fb('Coordenadas inválidas');return 0}
  const id=this.blockId(a[7]);if(id===null){this.fb('Bloco desconhecido: '+a[7]);return 0}const mode=(a[8]||'replace').toLowerCase();let flt=null;
  if(mode==='replace'&&a[9]!==undefined){flt=this.blockId(a[9]);if(flt===null){this.fb('Bloco desconhecido: '+a[9]);return 0}}
  const x0=Math.floor(Math.min(c[0],c[3])),x1=Math.floor(Math.max(c[0],c[3])),y0=Math.floor(Math.min(c[1],c[4])),y1=Math.floor(Math.max(c[1],c[4])),z0=Math.floor(Math.min(c[2],c[5])),z1=Math.floor(Math.max(c[2],c[5]));
  const vol=(x1-x0+1)*(y1-y0+1)*(z1-z0+1);if(vol>65536){this.fb('Área grande demais ('+vol+'). Máximo: 65536 blocos');return 0}
  const ox=world.ox||0,oz=world.oz||0;let n=0,out=0;
  for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const X=x-ox,Z=z-oz;if(!inb(X,y,Z)){out++;continue}
   const edge=x===x0||x===x1||y===y0||y===y1||z===z0||z===z1,cur=get(X,y,Z);let v=id;
   if(mode==='hollow'){if(!edge)v=0}else if(mode==='outline'){if(!edge)continue}else if(mode==='keep'){if(cur!==0)continue}else if(mode==='replace'&&flt!==null&&cur!==flt)continue;
   if(cur===v)continue;setBlock(X,y,Z,v);n++}
  try{wakeWater()}catch{}
  if(!n){this.fb(out?'Nenhum bloco alterado ('+out+' fora da região carregada)':'Nenhum bloco foi alterado');return 0}
  this.fb(n+' bloco(s) preenchido(s)'+(out?' — '+out+' fora da região carregada, ignorados':''));return 1},
 setblock(a){if(a.length<5){this.fb('Uso: /setblock x y z <bloco> [replace|keep|destroy]');return 0}const c=[1,2,3].map(i=>this.crd(a[i],i-1));if(!c.every(Number.isFinite)){this.fb('Coordenadas inválidas');return 0}
  const id=this.blockId(a[4]);if(id===null){this.fb('Bloco desconhecido: '+a[4]);return 0}const l=L_(c.map(Math.floor));if(!inb(...l)){this.fb('Posição fora da região carregada');return 0}
  if((a[5]||'').toLowerCase()==='keep'&&get(...l)!==0){this.fb('Não foi possível colocar o bloco');return 0}
  if(get(...l)===id){this.fb('Não foi possível colocar o bloco');return 0}setBlock(...l,id);try{wakeWater()}catch{}this.fb('Bloco colocado em '+dispPos(c).map(Math.floor).join(' '));return 1},
 tp(a){if(a[1]==='spawn'&&a.length===2){tpTo(world.ws||(world.inf?spawnGlobal():findSpawn()));this.fb('Teleportado para o spawn');return 1}
  const isSel=s=>/^@[aerps]/i.test(s||'');let who,dest;
  if(a.length===2&&isSel(a[1])){who=[this.self()];const d=this.sel(a[1]);if(!d||!d.length){this.fb('Nenhum alvo encontrado');return 0}dest=G_(d[0].pos)}
  else if(a.length===4&&!isSel(a[1])){who=[this.self()];dest=[1,2,3].map(i=>this.crd(a[i],i-1))}
  else if(a.length===3&&isSel(a[1])&&isSel(a[2])){who=this.sel(a[1]);const d=this.sel(a[2]);if(!d||!d.length){this.fb('Nenhum destino encontrado');return 0}dest=G_(d[0].pos)}
  else if(a.length===5&&isSel(a[1])){who=this.sel(a[1]);dest=[2,3,4].map(i=>this.crd(a[i],i-2))}
  else{this.fb('Uso: /tp <x y z> | /tp <seletor> <x y z|seletor> | /tp spawn');return 0}
  if(!who||!who.length){this.fb('Nenhum alvo encontrado');return 0}if(!dest.every(Number.isFinite)){this.fb('Coordenadas inválidas');return 0}
  dest[1]=Math.max(1,Math.min(H-3,dest[1]));let n=0;const ids=[];
  for(const t of who){if(t.k==='me'){tpTo(dest);n++}else if(t.k==='pl'){ids.push(t.id);n++}else if(t.ref){const l=L_(dest);t.ref.pos=[l[0],l[1],l[2]];t.ref.vel=[0,0,0];n++}}
  this.toRemote(ids,{a:'tp',g:dest});this.fb('Teleportado: '+n+' alvo(s) para '+dispPos(dest).map(v=>+v.toFixed(1)).join(' '));return n?1:0},
 give(a){if(a.length<3){this.fb('Uso: /give <seletor> <item> [quantidade] [slot]');return 0}const ts=this.sel(a[1]);if(!ts){this.fb('Seletor inválido: '+a[1]);return 0}const id=this.blockId(a[2]);if(!id){this.fb('Item desconhecido: '+a[2]);return 0}
  const n=a[3]===undefined?1:parseInt(a[3],10);if(!(n>0)){this.fb('Quantidade inválida');return 0}if(a[4]!==undefined&&!this.slotRef(a[4])){this.fb('Slot inválido: '+a[4]+' (0-8 barra, 9-35 inventário, 36-39 armadura, 40 mão esquerda, armor.head|chest|legs|feet, weapon.offhand, hotbar.N, inventory.N)');return 0}
  const ids=[];let k=0,real=0;for(const t of ts){if(t.k==='me'){real+=this.giveLocal(id,n,a[4]);k++}else if(t.k==='pl'){ids.push(t.id);k++}}
  this.toRemote(ids,{a:'give',id,n,slot:a[4]});if(!k){this.fb('Nenhum jogador encontrado');return 0}this.fb('Deu '+n+' × '+(NAMES[id]||a[2])+' para '+k+' jogador(es)'+(real<n&&ids.length===0?' (inventário cheio: '+real+' entregue)':''));return 1},
 kill(a){const s=a[1]||'@s',ts=this.sel(s);if(!ts||!ts.length){this.fb('Nenhum alvo encontrado');return 0}const ids=[];let n=0;
  for(const t of ts){if(t.k==='me'){if(me.hp>0){die();n++}}else if(t.k==='pl'){ids.push(t.id);n++}else if(t.ref){t.ref.hp=0;n++}}this.toRemote(ids,{a:'kill'});this.fb('Eliminou '+n+' entidade(s)');return n?1:0},
 summon(a){const ty=String(a[1]||'').toLowerCase().replace(/^minecraft:/,'');if(!MOBS[ty]){this.fb('Mob desconhecido: '+(a[1]||'')+' (disponíveis: '+Object.keys(MOBS).join(', ')+')');return 0}
  const c=a.length>=5?[2,3,4].map(i=>this.crd(a[i],i-2)):this.execPos();if(!c.every(Number.isFinite)){this.fb('Coordenadas inválidas');return 0}const l=L_(c);if(!inb(Math.floor(l[0]),Math.floor(l[1]),Math.floor(l[2]))){this.fb('Posição fora da região carregada');return 0}
  mobs.push({mid:Math.random()*1e9|0,type:ty,pos:[l[0],l[1],l[2]],vel:[0,0,0],yaw:0,hp:MOBS[ty].hp,ph:0,wt:0,dir:[0,0],cd:0,ht:0,kx:0,kz:0});this.fb('Invocou '+ty);return 1},
 clear(a){const ts=this.sel(a[1]||'@s');if(!ts)return this.fb('Uso: /clear <seletor> [item]'),0;const id=a[2]?this.blockId(a[2]):0;if(a[2]&&!id){this.fb('Item desconhecido: '+a[2]);return 0}
  const ids=[];let n=0;for(const t of ts){if(t.k==='me')n+=this.clearLocal(id);else if(t.k==='pl')ids.push(t.id)}this.toRemote(ids,{a:'clear',id});this.fb('Removeu '+n+' item(ns)');return 1},
 enchant(a){let who='@s',i=1;if(a[1]&&a[1][0]==='@')who=a[1],i=2;const ts=this.sel(who);if(!ts||!ts.length){this.fb('Seletor inválido: '+who);return 0}
  if(!a[i]){this.fb('Uso: /enchant @s <encantamento> [nível]   (ex.: /enchant @s sharpness 5 · /enchant @s afiacao 3 · /enchant @s all)');return 0}
  if(ts.some(t=>t.k!=='me')){this.fb('/enchant só funciona no próprio jogador (@s) e no item da mão principal');return 0}
  const s=inv[sel];if(!s||!s.id){this.fb('Você não está segurando nenhum item.');return 0}
  const k0=ek(a[i]);let n=0;
  if(['all','todos','tudo','todas'].includes(k0)){for(const k in ENCH)if(fits(s.id,k)){const r=applyEnch(s,k,ENCH[k].max);if(!r)n++}s.n=1;if(!n){this.fb((NAMES[s.id]||'Item')+' não aceita encantamentos.');return 0}this.fb('Aplicou '+n+' encantamentos em '+(NAMES[s.id]||'item'))}
  else{const k=findEnch(a[i]);if(!k){this.fb('Encantamento desconhecido: '+a[i]+'. Disponíveis: '+Object.keys(ENCH).join(', '));return 0}
   const lv=a[i+1]!==undefined?parseInt(a[i+1],10):1;if(!(lv>0)){this.fb('Nível inválido: '+a[i+1]);return 0}
   const r=applyEnch(s,k,lv);if(r){this.fb(r);return 0}s.n=1;this.fb(ENCH[k].name+' '+rom(lv)+' aplicado em '+(NAMES[s.id]||'item'))}
  renderHotbar();itemName();if(screen==='inv')renderInv();return 1},
 gamemode(a){const m=(a[1]||'').toLowerCase();if(['sp','spec','spectator','espectador','3'].includes(m)){setSpec(true);this.fb('Modo de jogo: espectador');return 1}if(['c','creative','criativo','1'].includes(m)){setMode(true);this.fb('Modo de jogo: criativo');return 1}if(['s','survival','sobrevivencia','sobrevivência','0'].includes(m)){setMode(false);this.fb('Modo de jogo: sobrevivência');return 1}this.fb('Uso: /gamemode <c|s>');return 0},
 weather(a){const w={clear:0,rain:1,thunder:2}[a[1]];if(w===undefined){this.fb('Uso: /weather <clear|rain|thunder>');return 0}world.weather=w;this.fb('Clima: '+['limpo','chuva','tempestade'][w]);return 1},
 time(a){if(a[1]==='query'){this.fb('Hora do mundo: '+Math.floor(world.time)+' (dia '+world.days+')');return 1}const add=a[1]==='add',v=a[1]==='set'||add?a[2]:a[1],n={day:60,noon:102,night:330,midnight:402}[v]??(+v);if(v===undefined||!Number.isFinite(n)){this.fb('Uso: /time set <day|noon|night|midnight|número>  |  /time add <número>');return 0}
  world.time=add?(world.time+n)%600:((n%600)+600)%600;this.fb('Hora definida: '+Math.floor(world.time));return 1},
 setworldspawn(){world.ws=G_(this.blk?[this.blk[0]-(world.ox||0),this.blk[1]+1,this.blk[2]-(world.oz||0)]:me.pos);this.fb('Spawn do mundo definido');return 1},
 structure(a){const sub=(a[1]||'').toLowerCase();
  if(sub==='list'){const n=[...Object.keys(world.lib||{}),...Object.keys(STRUCTS).filter(k=>STRUCTS[k].data)];this.fb('Estruturas: '+(n.join(', ')||'(nenhuma)'));return 1}
  if(sub==='save'){if(a.length<9){this.fb('Uso: /structure save <nome> x1 y1 z1 x2 y2 z2');return 0}const nm=a[2].toLowerCase().replace(/[^a-z0-9_]/g,''),c=[3,4,5,6,7,8].map(i=>this.crd(a[i],(i-3)%3));if(!nm||!c.every(Number.isFinite)){this.fb('Nome ou coordenadas inválidos');return 0}
   const x0=Math.floor(Math.min(c[0],c[3])),y0=Math.floor(Math.min(c[1],c[4])),z0=Math.floor(Math.min(c[2],c[5])),sx=Math.floor(Math.abs(c[0]-c[3]))+1,sy=Math.floor(Math.abs(c[1]-c[4]))+1,sz=Math.floor(Math.abs(c[2]-c[5]))+1;
   if(sx>96||sy>96||sz>96){this.fb('Máx. 96 blocos por lado');return 0}const j=this.save(nm,x0,y0,z0,sx,sy,sz,0,0);if(!j){this.fb('Área fora da região carregada');return 0}this.fb('Estrutura "'+nm+'" salva ('+sx+'x'+sy+'x'+sz+')');return 1}
  if(sub==='load'){if(a.length<6){this.fb('Uso: /structure load <nome> x y z [ignorar_ar:true|false]');return 0}const d=this.getStruct(a[2]);if(!d){this.fb('Estrutura não encontrada: '+a[2]);return 0}const c=[3,4,5].map(i=>this.crd(a[i],i-3));if(!c.every(Number.isFinite)){this.fb('Coordenadas inválidas');return 0}
   const n=this.paste(d,Math.floor(c[0]),Math.floor(c[1]),Math.floor(c[2]),(a[6]||'true')!=='false');this.fb('Estrutura colada ('+n+' blocos)');return n?1:0}
  if(sub==='delete'){if(world.lib&&world.lib[(a[2]||'').toLowerCase()]){delete world.lib[a[2].toLowerCase()];this.fb('Estrutura removida');return 1}this.fb('Não encontrada');return 0}
  this.fb('Uso: /structure <save|load|list|delete> ...');return 0},
 execute(a){const toks=a.slice(1);
  const withCtx=(ctx,f)=>{const sE=this.ctxE,sP=this.ctxPos;this.ctxE=ctx.e;this.ctxPos=ctx.pos;try{return f()}finally{this.ctxE=sE;this.ctxPos=sP}};
  const go=(i,ctx,depth)=>{if(depth>16||i>=toks.length){this.fb('Uso: /execute [as <alvo>] [at <alvo>] [positioned x y z] [if|unless block x y z <bloco>] run <comando>');return 0}
   const k=toks[i].toLowerCase();
   if(k==='run')return withCtx(ctx,()=>this.run(toks.slice(i+1).join(' '),this.blk));
   if(k==='as'||k==='at'){const ts=withCtx(ctx,()=>this.sel(toks[i+1]));if(!ts){this.fb('Seletor inválido: '+toks[i+1]);return 0}let n=0;
    for(const t of ts){n+=go(i+2,k==='as'?{e:t,pos:ctx.pos}:{e:ctx.e,pos:G_(t.pos)},depth+1)?1:0}return n?1:0}
   if(k==='positioned'){const p=withCtx(ctx,()=>[1,2,3].map(j=>this.crd(toks[i+j],j-1)));if(!p.every(Number.isFinite)){this.fb('Coordenadas inválidas');return 0}return go(i+4,{e:ctx.e,pos:p},depth+1)}
   if(k==='if'||k==='unless'){const w=(toks[i+1]||'').toLowerCase();let ok;
    if(w==='block'){const p=withCtx(ctx,()=>[2,3,4].map(j=>this.crd(toks[i+j],j-2))),id=this.blockId(toks[i+5]);if(!p.every(Number.isFinite)||id===null){this.fb('Argumentos inválidos em '+k+' block');return 0}const l=L_(p.map(Math.floor));ok=inb(...l)&&get(...l)===id;if((k==='unless')===ok)return 0;return go(i+6,ctx,depth+1)}
    if(w==='entity'){const ts=withCtx(ctx,()=>this.sel(toks[i+2]));ok=!!(ts&&ts.length);if((k==='unless')===ok)return 0;return go(i+3,ctx,depth+1)}
    this.fb('Use: '+k+' block|entity ...');return 0}
   this.fb('Subcomando desconhecido: '+toks[i]);return 0};
  return go(0,{e:this.ctxE,pos:this.ctxPos},0)},
 dimension(a){const raw=(a[1]||'').toLowerCase().replace(/^minecraft:/,''),dim={nether:'nether',the_nether:'nether',overworld:'overworld',end:'end',the_end:'end'}[raw];
  if(!dim){this.fb('Uso: /dimension <nether|end|overworld> [@s|@a|@p]');return 0}
  const ts=a[2]?this.sel(a[2]):[this.self()];if(!ts||!ts.length){this.fb('Nenhum alvo encontrado');return 0}
  let n=0;const ids=[];
  for(const t of ts){if(t.k==='me'){if(dim===world.dim)this.fb('Você já está '+(dim==='nether'?'no Nether':'no Overworld'));else if(switchDim(dim)){this.fb(dim==='nether'?'Você entrou no Nether':'Você voltou ao Overworld');n++}}
   else if(t.k==='pl')ids.push(t.id)}
  this.toRemote(ids,{a:'dimension',dim});return n||ids.length?1:0},
 help(){this.fb('Comandos: /dimension /execute /say /title /fill /setblock /tp /give /kill /summon /clear /structure /enchant /gamemode /time /weather /setworldspawn');this.fb('Seletores: @a todos os jogadores, @e todas as entidades, @r jogador aleatório, @s você, @p mais próximo (aceita [type=,distance=..N,limit=,name=])');return 1}};
Cmd.H.teleport=Cmd.H.tp;Cmd.H.gm=Cmd.H.gamemode;Cmd.H.tellraw=Cmd.H.say;
/* entra no lugar do runCmd do motor */
const _runCmd0=runCmd;runCmd=function(t){if(!world)return;const c0=t.slice(1).trim().split(/\s+/)[0].toLowerCase();if(c0==='dimension'&&(world.server||cheatsOn())){Cmd.run(t,null);return}const ok=world.server?isAdmin():(world.host&&cheatsOn());if(ok){Cmd.run(t,null);return}_runCmd0(t)};
/* itens do menu de comandos */
const SELH='@s você · @a todos jogadores · @e todas entidades · @r aleatório · @p mais próximo';
CMDS0.length=0;
CMDS0.push(
 {key:'dimension',n:'Dimensão (Nether/End)',syn:'/dimension <nether|end|overworld> [@s]',sub:[['Entrar no Nether','/dimension nether @s'],['Entrar no End','/dimension end @s'],['Voltar ao Overworld','/dimension overworld @s']]},
 {key:'enchant',n:'Encantar item da mão',syn:'/enchant @s <encantamento> [nível]',sub:[['Afiação V','/enchant @s sharpness 5'],['Eficiência V','/enchant @s efficiency 5'],['Inquebrável III','/enchant @s unbreaking 3'],['Remendo','/enchant @s mending 1'],['Todos compatíveis','/enchant @s all']]},
 {key:'gamemode',n:'Modo de jogo',syn:'/gamemode <c|s>',sub:[['Criativo','/gamemode c'],['Sobrevivência','/gamemode s']]},
 {key:'setworldspawn',n:'Definir spawn do mundo',c:'/setworldspawn',syn:'/setworldspawn'},
 {key:'tp',n:'Teleportar',syn:'/tp <alvo> <x y z|alvo>   ('+SELH+')',sub:[['Para o spawn','/tp spawn'],['Subir 10 blocos','/tp ~ ~10 ~'],['Todos até mim','/tp @a @s'],['Todas as entidades até mim','/tp @e @s'],['Coordenadas...','/tp @s ~ ~ ~']]},
 {key:'give',n:'Dar item',syn:'/give <alvo> <item> [qtd] [slot]',sub:[['Terra x64 (primeiro slot livre)','/give @s dirt 64'],['Terra x64 no slot 4 da barra','/give @s dirt 64 4'],['Capacete','/give @s dirt 1 armor.head'],['Todos: pedra x16','/give @a stone 16']]},
 {key:'say',n:'Falar no chat',syn:'/say <mensagem>',sub:[['Aviso','/say [INFO] Evento hoje às 20h']]},
 {key:'title',n:'Título na tela',syn:'/title <alvo> <title|subtitle|actionbar|clear> <texto>',sub:[['Título','/title @a title Bem-vindo!'],['Subtítulo','/title @a subtitle Divirta-se'],['Barra de ação','/title @a actionbar Evento começou'],['Limpar','/title @a clear x']]},
 {key:'fill',n:'Preencher área',syn:'/fill x1 y1 z1 x2 y2 z2 <bloco> [replace [filtro]|keep|hollow|outline]',sub:[['Pedra 5x5x5 ao redor','/fill ~-2 ~ ~-2 ~2 ~4 ~2 stone'],['Cubo oco de vidro','/fill ~-3 ~ ~-3 ~3 ~5 ~3 glass hollow'],['Limpar (ar)','/fill ~-5 ~ ~-5 ~5 ~5 ~5 air']]},
 {key:'setblock',n:'Colocar bloco',syn:'/setblock x y z <bloco> [replace|keep]',sub:[['Pedra acima','/setblock ~ ~2 ~ stone']]},
 {key:'kill',n:'Eliminar',syn:'/kill <alvo>',sub:[['Todas as entidades','/kill @e'],['Mais próximo','/kill @p']]},
 {key:'summon',n:'Invocar mob',syn:'/summon <mob> [x y z]',sub:[['Aqui','/summon zombie ~ ~ ~']]},
 {key:'clear',n:'Limpar inventário',syn:'/clear <alvo> [item]',sub:[['Meu inventário','/clear @s']]},
 {key:'structure',n:'Estruturas',syn:'/structure <save|load|list|delete> ...',sub:[['Listar','/structure list'],['Colar aqui','/structure load casa ~ ~ ~']]},
 {key:'time',n:'Hora',syn:'/time set <day|noon|night|midnight|número>',sub:[['Dia','/time set day'],['Meio-dia','/time set noon'],['Noite','/time set night'],['Meia-noite','/time set midnight'],['Ver hora','/time query']]},
 {key:'weather',n:'Clima',syn:'/weather <clear|rain|thunder>',sub:[['Limpo','/weather clear'],['Chuva','/weather rain'],['Tempestade','/weather thunder']]});

/* ============================ UI helpers ============================ */
function mcEl(tag,cls,txt,par){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;if(par)par.appendChild(e);return e}
function mcScreen(id){let sc=$('#'+id);if(!sc){sc=document.createElement('div');sc.className='screen dim';sc.id=id;document.body.appendChild(sc)}sc.innerHTML='';return sc}
function mcBtn(par,txt,fn,cls){const b=mcEl('button','mcb'+(cls?' '+cls:''),txt,par);b.onclick=fn;return b}
function mcField(par,label,type,val,fn,w){const r=mcEl('label','mcf',null,par);mcEl('span','',label,r);const i=document.createElement(type==='area'?'textarea':'input');if(type!=='area')i.type=type;i.value=val;i.oninput=()=>fn(i.value);i.onkeydown=e=>e.stopPropagation();i.onkeyup=e=>e.stopPropagation();if(w)i.style.width=w;r.appendChild(i);return i}
/* ---------- tela do command block ---------- */
Cmd.openCmd=function(c){if(!this.canEdit()){toast('Só quem pode usar comandos edita este bloco');return}const e=this.cfg(c,true),pos=c.slice(),orig=JSON.stringify(e);const idOf=['command_block','chain_command_block','repeating_command_block'];
 const draw=()=>{const sc=mcScreen('cmdblk'),p=mcEl('div','panel mcp',null,sc);const hd=mcEl('div','head',null,p);mcEl('b','','Bloco de Comando',hd);const bd=mcEl('div','body mcbody',null,p);
  const L=mcEl('div','mccol',null,bd),R=mcEl('div','mccol mcwide',null,bd);const t=CMDB[get(...pos)]||0;
  mcField(L,'Nota ao passar o mouse','text',e.note||'',v=>e.note=v.slice(0,60));
  const cyc=(par,lab,txt,fn)=>{const r=mcEl('div','mcf',null,par);mcEl('span','',lab,r);mcBtn(r,txt,fn)};
  cyc(L,'Tipo do bloco',['Impulso','Cadeia','Repetidor'][t],()=>{const nt=(t+1)%3,id=ID[idOf[nt]];if(id!==undefined){setBlock(...pos,id);if(nt===1&&!e.al&&!e._chg)e.al=1;draw()}});
  cyc(L,'Condição',e.cond?'Condicional':'Incondicional',()=>{e.cond=e.cond?0:1;draw()});
  cyc(L,'Redstone',e.al?'Sempre ativo':'Precisa de botão',()=>{e.al=e.al?0:1;e._chg=1;draw()});
  cyc(L,'Executar no 1º tick',t===2?(e.ft?'Sim':'Não'):'(só repetidor)',()=>{if(t===2){e.ft=e.ft?0:1;draw()}});
  mcField(L,'Atraso (ticks)','number',e.dl|0,v=>e.dl=Math.max(0,Math.min(72000,parseInt(v,10)||0)),'90px');
  cyc(L,'Direção da cadeia',CBDIRN[e.dir|0],()=>{e.dir=((e.dir|0)+1)%6;draw()});
  const ft=mcEl('div','mcrow',null,L);mcBtn(ft,'Cancelar',()=>{Object.assign(e,JSON.parse(orig));go(null)});mcBtn(ft,'Concluído',()=>{saveWorld();go(null)},'green');
  mcEl('div','mch','Comando',R);const ta=mcField(R,'','area',e.c||'',v=>e.c=v.slice(0,500));ta.rows=4;ta.placeholder='/say Olá';ta.style.cssText='width:100%;font-family:monospace';
  mcEl('div','mchint','Seletores: @a todos os jogadores · @e todas as entidades · @r aleatório · @s você · @p mais próximo',R);
  mcEl('div','mchint','Comandos: say, title, fill, setblock, tp, give, kill, summon, clear, structure, time, weather, gamemode. Aceita ~ nas coordenadas.',R);
  mcBtn(R,'Executar agora',()=>{const prev=_cap;_cap=[];const ok=Cmd.run(e.c,G_(pos));e.out=_cap.join('\n').slice(0,600);_cap=prev;draw()});
  mcEl('div','mch','Última saída',R);mcEl('div','mcout',e.out||'—',R)};
 draw();go('cmdblk')};
/* ---------- tela do structure block ---------- */
Cmd.openStr=function(c){if(!this.canEdit()){toast('Só quem pode usar comandos edita este bloco');return}const e=this.scfg(c,true),pos=c.slice(),orig=JSON.stringify(e);
 const draw=()=>{const sc=mcScreen('strblk'),p=mcEl('div','panel mcp',null,sc);const hd=mcEl('div','head',null,p);mcEl('b','','Bloco de Estrutura',hd);const bd=mcEl('div','body mcbody',null,p);
  const L=mcEl('div','mccol',null,bd),R=mcEl('div','mccol',null,bd);
  const cyc=(par,lab,txt,fn)=>{const r=mcEl('div','mcf',null,par);mcEl('span','',lab,r);mcBtn(r,txt,fn)};
  cyc(L,'Modo',e.mode==='save'?'Salvar':'Carregar',()=>{e.mode=e.mode==='save'?'load':'save';draw()});
  mcField(L,'Nome da estrutura','text',e.name||'',v=>e.name=v.toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,40));
  const tri=(par,lab,keys,mx)=>{mcEl('div','mch',lab,par);const r=mcEl('div','mcrow',null,par);for(const [k,n] of keys){const i=document.createElement('input');i.type='number';i.value=e[k];i.title=n;i.oninput=()=>{let v=parseInt(i.value,10)||0;if(mx)v=Math.max(1,Math.min(mx,v));else v=Math.max(-96,Math.min(96,v));e[k]=v};i.onkeydown=ev=>ev.stopPropagation();i.onkeyup=ev=>ev.stopPropagation();r.appendChild(i)}};
  tri(R,'Tamanho X / Y / Z (máx. 96)',[['sx','X'],['sy','Y'],['sz','Z']],96);tri(R,'Deslocamento X / Y / Z',[['ox','X'],['oy','Y'],['oz','Z']],0);
  const yn=(par,lab,k)=>cyc(par,lab,e[k]?'Sim':'Não',()=>{e[k]=e[k]?0:1;draw()});
  if(e.mode==='save'){yn(L,'Incluir entidades','ent');yn(L,'Remover blocos ao salvar','rm');}else yn(L,'Ignorar ar ao colar','ia');
  yn(L,'Acionar por botão','rs');yn(L,'Mostrar caixa de limites','bb');
  const row=mcEl('div','mcrow',null,R);
  if(e.mode==='save')mcBtn(row,'Salvar',()=>{Cmd.doSave(pos,e);draw()},'green');else mcBtn(row,'Carregar',()=>{Cmd.doLoad(pos,e);draw()},'green');
  mcBtn(row,'Exportar .structures',async()=>{const nm=e.name;const j=Cmd.lib()[nm];if(!j){toast('Salve a estrutura antes de exportar');return}const r=await Cmd.saveFile(nm+'.structures',JSON.stringify(j));toast(r==='clip'?'Copiado para a área de transferência':r==='cancel'?'Cancelado':r?'Arquivo '+nm+'.structures pronto':'Não consegui exportar')});
  const row2=mcEl('div','mcrow',null,R);mcBtn(row2,'Exportar .json',async()=>{if(!e.name){toast('Dê um nome');return}const r=await Cmd.saveFile(e.name+'.json',Cmd.metaTpl(e.name));toast(r?'Arquivo '+e.name+'.json pronto':'Não consegui exportar')});
  mcBtn(row2,'Importar',()=>{const i=document.createElement('input');i.type='file';i.accept='.structures,.json,application/json';i.onchange=async()=>{const f=i.files[0];if(!f)return;try{const j=JSON.parse(await f.text()),d=decodeStruct(j);if(!d)throw 0;const nm=(f.name.replace(/\.[^.]*$/,'')||j.name||'importada').toLowerCase().replace(/[^a-z0-9_]/g,'');Cmd.lib()[nm]=j;e.name=nm;e.sx=d.sx;e.sy=d.sy;e.sz=d.sz;toast('Importada: '+nm);draw()}catch{toast('Arquivo .structures inválido')}};i.click()});
  mcBtn(row2,'Reiniciar',()=>{Object.assign(e,{mode:'save',name:'',sx:5,sy:5,sz:5,ox:0,oy:1,oz:0,ent:0,rm:0,rs:1,bb:1,ia:1});draw()});
  const ft=mcEl('div','mcrow',null,R);mcBtn(ft,'Cancelar',()=>{Object.assign(e,JSON.parse(orig));go(null)});mcBtn(ft,'Concluído',()=>{saveWorld();go(null)},'green');
  mcEl('div','mchint','Salve a área, vá para outro lugar, coloque outro bloco de estrutura em modo Carregar com o mesmo nome e aperte Carregar. Exporte o .structures para a pasta structures/ do projeto.',R)};
 draw();go('strblk')};
/* ---------- interação (clique direito) ---------- */
Cmd.interact=function(h,hit){if(CMDB[h]!==undefined){this.openCmd(hit);return true}if(STRB[h]){this.openStr(hit);return true}return false};
/* caixas de limites do structure block (usa o modelo de linhas do motor) */
const _drawOutline=drawOutline;drawOutline=function(vp){_drawOutline(vp);try{Cmd.boxes(vp)}catch{}};
let _boxM=null,_boxTex=null;
Cmd.boxes=function(vp){if(!world||!world.str)return;const S=world.str;let any=false;
 if(!_boxM){const cc=[[0,0,0],[1,0,0],[1,0,1],[0,0,1],[0,1,0],[1,1,0],[1,1,1],[0,1,1]],o=[];for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]])for(const k of [a,b])o.push(...cc[k],.5,.5,1,1,1);_boxM=mesh(o);
  const cv=document.createElement('canvas');cv.width=cv.height=2;const g=cv.getContext('2d');g.fillStyle='#ff9cff';g.fillRect(0,0,2,2);_boxTex=texture(cv)}
 for(const k in S){const e=S[k];if(!e.bb)continue;const p=k.split(',');const x=+p[0]-(world.ox||0),y=+p[1],z=+p[2]-(world.oz||0);if(!inb(x,y,z)||!STRB[get(x,y,z)])continue;
  if(Math.hypot(x-me.pos[0],z-me.pos[2])>110)continue;
  if(!any){any=true;gl.disable(gl.DEPTH_TEST);gl.uniform3f(U.ov,1,1,1);gl.bindTexture(gl.TEXTURE_2D,_boxTex);gl.bindBuffer(gl.ARRAY_BUFFER,_boxM.buf);gl.vertexAttribPointer(A.p,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(A.t,2,gl.FLOAT,false,32,12);gl.vertexAttribPointer(A.l,3,gl.FLOAT,false,32,20)}
  for(const w of [0,.012]){gl.uniformMatrix4fv(U.m,false,chain(vp,T(x+e.ox-w,y+e.oy-w,z+e.oz-w),new Float32Array([e.sx+2*w,0,0,0,0,e.sy+2*w,0,0,0,0,e.sz+2*w,0,0,0,0,1])));gl.drawArrays(gl.LINES,0,24)}
  /* marcador do próprio bloco */
  gl.uniformMatrix4fv(U.m,false,chain(vp,T(x-.01,y-.01,z-.01),new Float32Array([1.02,0,0,0,0,1.02,0,0,0,0,1.02,0,0,0,0,1])));gl.drawArrays(gl.LINES,0,24)}
 if(any)gl.enable(gl.DEPTH_TEST)};
/* apaga dados do bloco de comando/estrutura quando ele é quebrado ou trocado */
const _setBlock0=setBlock;setBlock=function(x,y,z,id){if(world&&inb(x,y,z)){const old=world.blocks[idx(x,y,z)];if(old!==id){const k=ck([x,y,z]),oc=CMDB[old]!==undefined,nc=CMDB[id]!==undefined;
  if(world.cmd&&((oc&&!nc)||(!oc&&nc))){delete world.cmd[k];delete Cmd.rt[k]}if(world.str&&((STRB[old]&&!STRB[id])||(!STRB[old]&&STRB[id])))delete world.str[k]}}return _setBlock0(x,y,z,id)};
/* nota ao passar o mouse sobre o command block */
setInterval(()=>{if(!world||screen)return hideNote();let r=null;try{r=raycast(eye(),dirOf(me.yaw,me.pitch))}catch{}
 if(r&&CMDB[r.id]!==undefined&&world.cmd){const e=world.cmd[ck(r.hit)];if(e&&e.note){let n=$('#cbnote');if(!n){n=mcEl('div','');n.id='cbnote';document.body.appendChild(n)}n.textContent=e.note;n.style.display='block';return}}hideNote()},250);
function hideNote(){const n=$('#cbnote');if(n)n.style.display='none'}
/* roda a lógica dos blocos junto com o mundo */
const _tickWorld0=tickWorld;tickWorld=function(dt){_tickWorld0(dt);Cmd.frame(dt)};

/* ============================ VOICE CHAT v2 ============================ */
/* captura do áudio do jogo: tudo que o jogo manda para a saída também vai para um nó "tap" */
const _conn0=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(d,...r){try{if(d&&Voice.tap&&d===this.context.destination&&this.context===Voice.ctx&&this!==Voice.tap)_conn0.call(this,Voice.tap)}catch{}return _conn0.call(this,d,...r)};
Object.assign(Voice,{src:(()=>{try{return localStorage.getItem('mc_vsrc')||'mic'}catch{return'mic'}})(),inDev:'',outDev:'',ns:true,ec:true,gate:0,ptt:false,pttKey:'KeyV',pttDown:false,prox:true,pv:{},level:0,ctx:null,tap:null,tab:'main',
 async devices(){try{const l=await navigator.mediaDevices.enumerateDevices();return {i:l.filter(d=>d.kind==='audioinput'),o:l.filter(d=>d.kind==='audiooutput')}}catch{return{i:[],o:[]}}},
 async getMic(){if(this.raw)this.raw.getTracks().forEach(t=>t.stop());const c={echoCancellation:this.ec,noiseSuppression:this.ns,autoGainControl:true};if(this.inDev)c.deviceId={exact:this.inDev};
  this.raw=await navigator.mediaDevices.getUserMedia({audio:c,video:false});return this.raw},
 build(){const ctx=this.ctx=actx();if(ctx.state==='suspended')ctx.resume();
  if(!this.out){this.out=ctx.createMediaStreamDestination();this.tap=ctx.createGain();this.gameG=ctx.createGain();this.micG=ctx.createGain();this.an=ctx.createAnalyser();this.an.fftSize=512;
   _conn0.call(this.tap,this.gameG);_conn0.call(this.gameG,this.out);_conn0.call(this.micG,this.out)}
  if(this.micSrc){try{this.micSrc.disconnect()}catch{}this.micSrc=null}
  if(this.raw&&this.src!=='game'){this.micSrc=ctx.createMediaStreamSource(this.raw);_conn0.call(this.micSrc,this.micG);_conn0.call(this.micSrc,this.an)}
  this.gameG.gain.value=this.src==='mic'?0:1;this.applyMic()},
 applyMic(){if(!this.micG)return;const useMic=this.src!=='game',talk=!this.ptt||this.pttDown,open=this.mic&&useMic&&talk&&this.gateOpen!==false;this.micG.gain.setTargetAtTime(open?1:0,this.ctx.currentTime,.02)},
 async setSource(s){this.src=s;try{localStorage.setItem('mc_vsrc',s)}catch{}if(!this.on)return;if(s!=='game'&&!this.raw){try{await this.getMic()}catch{toast('Microfone não permitido');this.src='game'}}this.build()},
 async start(){if(this.on)return true;if(!Net.peer||Net.peer.destroyed){const ok=await Net.start();if(!ok){toast('Sem conexão para o Voice Chat');return false}}
  if(this.src!=='game'){try{await this.getMic()}catch{toast('Microfone não permitido — usando só o áudio do jogo');this.src='game'}}
  this.build();this.stream=this.out.stream;this.on=true;document.body.classList.add('vcon');try{applyCfg()}catch{}this.bind();for(const id of Net.players.keys())this.callTo(id);this.lvl();toast('Voice Chat ligado');return true},
 stop(){this.on=false;document.body.classList.remove('vcon','vtalk');try{applyCfg()}catch{}Net.sendVc(0);this.lastV=0;for(const c of this.calls.values())try{c.close()}catch{}this.calls.clear();for(const e of this.els.values()){e.srcObject=null;e.remove()}this.els.clear();
  if(this.raw){this.raw.getTracks().forEach(t=>t.stop());this.raw=null}if(this.micSrc){try{this.micSrc.disconnect()}catch{}this.micSrc=null}this.stream=null;clearInterval(this.lt2);toast('Voice Chat desligado')},
 setMic(v){this.mic=v;this.applyMic()},
 lvl(){clearInterval(this.lt2);const buf=new Uint8Array(256);this.lt2=setInterval(()=>{if(!this.an||!this.on)return;this.an.getByteTimeDomainData(buf);let m=0;for(const v of buf)m=Math.max(m,Math.abs(v-128));this.level=Math.min(1,m/64);
   const th=this.gate/100*.5;if(this.gate>0){if(this.level>=th)this.hold=8;else if(this.hold>0)this.hold--;const g=this.hold>0;if(g!==this.gateOpen){this.gateOpen=g;this.applyMic()}}else if(this.gateOpen===false){this.gateOpen=true;this.applyMic()}
   const sp=this.level>.08&&this.mic&&this.src!=='game'&&(!this.ptt||this.pttDown)&&this.gateOpen!==false;this.sp=sp;document.body.classList.toggle('vtalk',sp);const b=$('#vlvl');if(b)b.style.width=Math.round(this.level*100)+'%'},70)},
 applyVol(){for(const [id,a] of this.els){const p=Net.players.get(id);let v=this.spk&&!this.muted.has(id)?this.vol*(id in this.pv?this.pv[id]:1):0;if(this.prox&&p&&world){const q=local(p.pos),d=Math.hypot(q[0]-me.pos[0],q[1]-me.pos[1],q[2]-me.pos[2]);v*=Math.max(0,Math.min(1,1.4-d/this.range))}a.volume=Math.max(0,Math.min(1,v));if(this.outDev&&a.setSinkId&&a._sink!==this.outDev){a._sink=this.outDev;a.setSinkId(this.outDev).catch(()=>{})}}},
 async changeIn(id){this.inDev=id;if(this.on&&this.src!=='game'){try{await this.getMic();this.build()}catch{toast('Não consegui usar esse microfone')}}},
 async changeFx(){if(this.on&&this.src!=='game'){try{await this.getMic();this.build()}catch{}}},
 render(){const sc=mcScreen('voice'),p=mcEl('div','panel mcp vcp',null,sc);const hd=mcEl('div','head',null,p);const bk=mcEl('button','x','‹',hd);mcEl('b','','Voice Chat',hd);const cl=mcEl('button','x','✕',hd);
  const bd=mcEl('div','body mcbody1',null,p);const tabs=mcEl('div','mcrow mctabs',null,bd);
  for(const [k,t] of [['main','Geral'],['src','Áudio'],['set','Ajustes'],['grp','Grupo']]){const b=mcBtn(tabs,t,()=>{this.tab=k;this.render()},this.tab===k?'sel':'');}
  const ic=(t,on,fn,lab)=>{const b=document.createElement('button');b.className='vic'+(on?'':' off');b.innerHTML=t;b.title=lab;b.onclick=fn;return b};
  const sel=(par,lab,opts,val,fn)=>{const r=mcEl('div','mcf',null,par);mcEl('span','',lab,r);const s=document.createElement('select');for(const [v,t] of opts){const o=document.createElement('option');o.value=v;o.textContent=t;if(v===val)o.selected=true;s.appendChild(o)}s.onchange=()=>fn(s.value);r.appendChild(s);return s};
  const chk=(par,lab,v,fn)=>{const r=mcEl('div','mcf',null,par);mcEl('span','',lab,r);mcBtn(r,v?'Ligado':'Desligado',()=>{fn(!v);this.render()},v?'green':'')};
  const rng=(par,lab,v,mn,mx,st,fn)=>{const r=mcEl('div','mcf',null,par);const s=mcEl('span','',lab+': '+v,r);const i=document.createElement('input');i.type='range';i.min=mn;i.max=mx;i.step=st;i.value=v;i.oninput=()=>{fn(+i.value);s.textContent=lab+': '+i.value};r.appendChild(i)};
  if(this.tab==='main'){mcEl('div','mchint',this.on?'Conectado ao grupo.':'Desligado. Toque no botão de ligar.',bd);
   const lv=mcEl('div','mcmeter',null,bd);const bar=mcEl('i','',null,lv);bar.id='vlvl';
   const ft=mcEl('div','mcrow',null,bd);ft.style.justifyContent='space-between';const left=mcEl('div','mcrow',null,ft);
   left.appendChild(ic(this.on&&this.mic&&this.src!=='game'?VCI.mic:VCI.off,this.on&&this.mic&&this.src!=='game',async()=>{if(!this.on)await this.start();else this.setMic(!this.mic);this.render()},'Microfone'));
   left.appendChild(ic(this.spk?VCI.spk:VCI.spkoff,this.spk,()=>{this.spk=!this.spk;this.applyVol();this.render()},'Alto-falante'));
   ft.appendChild(ic(VCI.pow,this.on,async()=>{if(this.on)this.stop();else await this.start();this.render()},'Ligar/desligar'));
   mcEl('div','mchint','Fonte atual: '+({mic:'Microfone (externo)',game:'Áudio do jogo (interno)',both:'Microfone + áudio do jogo'})[this.src],bd)}
  else if(this.tab==='src'){mcEl('div','mch','O que enviar para a chamada',bd);
   for(const [k,t,d] of [['mic','Microfone (externo)','Só a sua voz.'],['game','Áudio do jogo (interno)','Sons e música do jogo, sem a voz.'],['both','Microfone + áudio do jogo','Mistura voz e áudio do jogo.']]){const b=mcBtn(bd,t,async()=>{await this.setSource(k);this.render()},this.src===k?'green':'');b.title=d;mcEl('div','mchint',d,bd)}
   const hasMic=!!(navigator.mediaDevices&&navigator.mediaDevices.enumerateDevices);const slot=mcEl('div','',null,bd);
   if(hasMic)this.devices().then(({i,o})=>{if(this.tab!=='src')return;sel(slot,'Microfone',[['','Padrão'],...i.map((d,n)=>[d.deviceId,d.label||('Entrada '+(n+1))])],this.inDev,v=>this.changeIn(v));
    if('setSinkId' in HTMLMediaElement.prototype)sel(slot,'Saída de áudio',[['','Padrão'],...o.map((d,n)=>[d.deviceId,d.label||('Saída '+(n+1))])],this.outDev,v=>{this.outDev=v;this.applyVol()});else mcEl('div','mchint','Este aparelho não permite escolher a saída de áudio.',slot)})}
  else if(this.tab==='set'){rng(bd,'Volume geral',this.vol,0,1,.05,v=>{this.vol=v;this.applyVol()});chk(bd,'Voz por proximidade',this.prox,v=>{this.prox=v;this.applyVol()});if(this.prox)rng(bd,'Alcance (blocos)',this.range,8,128,4,v=>{this.range=v;this.applyVol()});
   chk(bd,'Supressão de ruído',this.ns,v=>{this.ns=v;this.changeFx()});chk(bd,'Cancelamento de eco',this.ec,v=>{this.ec=v;this.changeFx()});
   rng(bd,'Sensibilidade do microfone (0 = sempre aberto)',this.gate,0,100,1,v=>{this.gate=v;if(!v){this.gateOpen=true;this.applyMic()}});
   const lv=mcEl('div','mcmeter',null,bd);const bar=mcEl('i','',null,lv);bar.id='vlvl';
   chk(bd,'Apertar para falar (tecla V)',this.ptt,v=>{this.ptt=v;this.applyMic()})}
  else{const names=[[profile.code,profile.nick+' (você)']];for(const [id,pl] of Net.players)names.push([id,(pl.info&&pl.info.name)||id]);
   for(const [id,nm] of names){const row=mcEl('div','mcf',null,bd);mcEl('span','',nm,row);if(id!==profile.code){const i=document.createElement('input');i.type='range';i.min=0;i.max=1;i.step=.05;i.value=id in this.pv?this.pv[id]:1;i.oninput=()=>{this.pv[id]=+i.value;this.applyVol()};row.appendChild(i);row.appendChild(ic(this.muted.has(id)?VCI.spkoff:VCI.spk,!this.muted.has(id),()=>{this.muted.has(id)?this.muted.delete(id):this.muted.add(id);this.applyVol();this.render()},'Silenciar'))}}
   if(names.length===1)mcEl('div','mchint','Ninguém mais no mundo.',bd)}
  bk.onclick=()=>{if(this.tab!=='main'){this.tab='main';this.render()}else go(world?'settings':null)};cl.onclick=()=>{this.tab='main';go(null)}}});
addEventListener('keydown',e=>{if(e.code===Voice.pttKey&&Voice.ptt&&Voice.on&&!Voice.pttDown&&!screen){Voice.pttDown=true;Voice.applyMic()}});
addEventListener('keyup',e=>{if(e.code===Voice.pttKey&&Voice.pttDown){Voice.pttDown=false;Voice.applyMic()}});

/* ============================ PONTES / COLOCAR PELA BEIRA (estilo Bedrock) ============================
   Segurando "colocar" sobre um bloco: a direção trava para onde você anda (ou olha). O próximo bloco só é colocado
   quando a mira passa perto da posição dele; olhando para outro lado, nada é colocado. */
const Bridge={dir:null,t:0,
 reset(){this.dir=null},
 solidAt(x,y,z){const b=get(x,y,z);return b&&!isWater(b)&&!isPlant(b)},
 hitBox(o,d,b,tol){let t0=0,t1=9;for(let k=0;k<3;k++){const lo=b[k]-tol,hi=b[k+3]+tol;if(Math.abs(d[k])<1e-6){if(o[k]<lo||o[k]>hi)return false}else{let a=(lo-o[k])/d[k],c=(hi-o[k])/d[k];if(a>c)[a,c]=[c,a];t0=Math.max(t0,a);t1=Math.min(t1,c);if(t0>t1)return false}}return true},
 try(ray,auto){
  if(screen||!world)return false;const id=heldId();if(!id||isItem(id)||isShape(id)||isPlant(id)||!isSolid(id)||CTORCH[id]||id===TORCH)return false;
  const px=Math.floor(me.pos[0]),pz=Math.floor(me.pos[2]);let fy=Math.round(me.pos[1])-1;
  if(!me.ground&&!held.sneak)return false;if(!this.solidAt(px,fy,pz))return false;
  const now=performance.now();if(now-this.t>450)this.dir=null;this.t=now;
  if(!this.dir){const sp=Math.hypot(me.vel[0],me.vel[2]);let vx,vz;if(sp>.6){vx=me.vel[0];vz=me.vel[2]}else{const dd=dirOf(me.yaw,0);vx=dd[0];vz=dd[2]}
   this.dir=Math.abs(vx)>Math.abs(vz)?[Math.sign(vx),0]:[0,Math.sign(vz)||1]}
  const d=this.dir;let tx=px,tz=pz,found=false;for(let k=1;k<=5;k++){tx=px+d[0]*k;tz=pz+d[1]*k;if(!inb(tx,fy,tz))return false;if(!this.solidAt(tx,fy,tz)){found=true;break}}
  if(!found)return false;
  // só assume o controle se a mira não aponta para um bloco acima do nível do chão
  if(ray&&ray.hit&&ray.hit[1]>=fy&&Math.hypot(ray.hit[0]+.5-me.pos[0],ray.hit[2]+.5-me.pos[2])<4)return false;
  if(Math.hypot(tx+.5-me.pos[0],tz+.5-me.pos[2])>4.6)return true;
  const o=eye(),dv=dirOf(me.yaw,me.pitch);
  if(me.pitch<.12)return true; // olhando reto/para cima: não coloca
  if(!this.hitBox(o,dv,[tx,fy,tz,tx+1,fy+1,tz+1],.42))return true; // mira longe da posição: não coloca
  const cur=get(tx,fy,tz);if(cur&&!isWater(cur)&&!isPlant(cur))return true;if(occupied([tx,fy,tz]))return true;
  edit(tx,fy,tz,id);if(surv())useOne();snd(id,'place');swing();return true}};
const _doPlace0=doPlace;doPlace=function(ray,auto){ray=ray||(world&&!screen?raycast(eye(),dirOf(me.yaw,me.pitch)):null);try{if(Bridge.try(ray,auto))return}catch(e){console.error(e)}return _doPlace0(ray,auto)};
