'use strict';
/* ---------- 0.73: modo teste (Plugin Maker integrado) ----------
   minicraft.html?teste=1 abre direto num mundo novo normal (infinito,
   criativo, seed nova a cada carregamento/aplicacao), sem menu e sem
   login, e NUNCA salva por cima dos mundos do dono (saveWorld ignora
   world.teste; ids do teste nao sao gravados no store).
   Contrato com o pai (Maker):
     pai -> jogo {type:'minicraft-teste-config',
                  config:{blocks:[ids],items:[ids],biomes:[ids],mobs:[ids]},
                  pack:{name,files:{'blocks/x.json':'texto',...}}}
     jogo -> pai {type:'minicraft-teste-pronto'} (pode mandar a config;
                  repete ate a primeira config/mundo aplicado)
     jogo -> pai {type:'minicraft-teste-aplicado',
                  resumo:{blocks:n,items:n,biomes:n,mobs:n}}
   A config pode chegar antes do jogo carregar (fila inline no
   minicraft.html), logo depois do "pronto" (espera curta antes de abrir
   o mundo vazio) ou depois do mundo aberto (reaplica: mundo novo).
   Tambem aceita localStorage 'minicraft-teste-config' (mesmo JSON, ou
   so o objeto config) pra teste direto sem pai.
   Selecao vazia = vazio de verdade: nenhum bloco/item/bioma/mob do base
   no catalogo/inventario/spawn; so o conteudo do pack enviado entra.
   Sem nenhum bloco escolhido o terreno e void e o player fica numa
   plataforma invisivel (world.testeVoid, piso na fisica) — nao cai.
   Com bloco escolhido, o primeiro bloco solido escolhido (ou do pack)
   vira o chao do terreno. */
const TESTE_ALIAS={grass_block:'grass',snow_block:'snow',mountains:'mountains',
 montains:'mountains',oak_wood:'oak_log',crafting_table:'crafting_table'};
window.__testeMode=(()=>{try{return new URLSearchParams(location.search).get('teste')==='1'}catch{return false}})();
if(window.__testeMode){
 const normId=s=>String(s??'').trim().toLowerCase().replace(/^minecraft:/,'');
 const canon=s=>TESTE_ALIAS[normId(s)]||normId(s);
 const idList=v=>(Array.isArray(v)?v:[]).map(normId).filter(Boolean).slice(0,2000);
 let seq=0,booted=false,appliedOnce=false,graceResolve=null,prontoTimer=null;
 const postParent=msg=>{try{if(window.parent&&window.parent!==window)window.parent.postMessage(msg,'*')}catch{}};
 const announce=()=>postParent({type:'minicraft-teste-pronto'});

 /* pack em criacao: arquivos como texto, mesmos caminhos do .minipack
    (blocks/blocks.json ou blocks/<id>.json, items/, entities/, biomes/,
    tree/, structures/, dimensions/, recipes/, items_catalogue/, ui/,
    scripts/, textures/...) -> mesmo formato que Minipack.loadPacks
    devolve, pra loadData mesclar igual a um plugin instalado. */
 function parsePack(pack){
  if(!pack||typeof pack!=='object'||!pack.files||typeof pack.files!=='object')return null;
  const pk={uuid:'teste',name:String(pack.name||'Plugin em teste').slice(0,40),
   blocks:[],items:[],mobs:[],biomes:[],trees:[],structs:[],recipes:[],
   groups:[],dimensions:[],uis:[],scripts:[],files:[]};
  const asObj=t=>{if(t&&typeof t==='object')return t;
   try{return JSON.parse(String(t))}catch{return null}};
  const asList=(t,keys)=>{const j=asObj(t);if(Array.isArray(j))return j;
   for(const k of keys)if(j&&Array.isArray(j[k]))return j[k];
   return j&&typeof j==='object'?[j]:[]};
  const mime={png:'image/png',ogg:'audio/ogg',mp3:'audio/mpeg',wav:'audio/wav',
   m4a:'audio/mp4',flac:'audio/flac',opus:'audio/ogg',json:'application/json',
   bbmodel:'application/json',structures:'application/json'};
  const fileUrl=(rel,text)=>{
   const s=String(text??'');
   if(/^data:/.test(s))return s;
   const ext=(rel.match(/\.([a-z0-9]+)$/i)||[])[1]?.toLowerCase();
   try{
    if(ext&&ext!=='json'&&ext!=='bbmodel'&&ext!=='structures'&&/^[A-Za-z0-9+/=\s]+$/.test(s)&&s.length>64){
     const bin=atob(s.replace(/\s/g,'')),buf=new Uint8Array(bin.length);
     for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);
     return URL.createObjectURL(new Blob([buf],{type:mime[ext]||'application/octet-stream'}))}
    return URL.createObjectURL(new Blob([s],{type:mime[ext]||'text/plain'}));
   }catch{return null}};
  for(const path of Object.keys(pack.files).sort()){
   const rel=String(path).replace(/\\/g,'/').replace(/^\.?\//,'');
   if(!rel||rel.includes('..')||rel.startsWith('/'))continue;
   const text=pack.files[path];
   if(rel==='manifest.json'){const m=asObj(text);
    if(m&&m.header&&m.header.name)pk.name=String(m.header.name).slice(0,40);continue}
   if(rel==='pack_icon.png')continue;
   if(/^blocks\/[^/]+\.json$/i.test(rel))pk.blocks.push(...asList(text,['blocks']));
   else if(/^items\/[^/]+\.json$/i.test(rel))pk.items.push(...asList(text,['items']));
   else if(/^entities\/[^/]+\.json$/i.test(rel))pk.mobs.push(...asList(text,['mobs','entities']));
   else if(/^biomes\/[^/]+\.json$/i.test(rel)&&!/index\.json$/i.test(rel))pk.biomes.push(...asList(text,['biomes']));
   else if(/^tree\/[^/]+\.json$/i.test(rel)&&!/index\.json$/i.test(rel))pk.trees.push(...asList(text,['trees']));
   else if(/^dimensions\/[^/]+\.json$/i.test(rel)&&!/index\.json$/i.test(rel))pk.dimensions.push(...asList(text,['dimensions']));
   else if(/^recipes\/[^/]+\.json$/i.test(rel))pk.recipes.push(...asList(text,['recipes']));
   else if(/^(items_catalogue|item_catalogue)\/[^/]+\.json$/i.test(rel))pk.groups.push(...asList(text,['groups','grupos']));
   else if(/^structures\/[^/]+\.json$/i.test(rel)&&!/index\.json$/i.test(rel)){
    pk.structs.push(...asList(text,['structures']));
    const u=fileUrl(rel,text);if(u)pk.files.push([rel,u])}
   else if(/^ui\/[^/]+\.json$/i.test(rel)){const def=asObj(text);
    if(def&&typeof def==='object'&&!Array.isArray(def))pk.uis.push({name:rel.slice(3,-5),def})}
   else if(/^(scripts|ui)\/[^/]+\.js$/i.test(rel)&&pk.scripts.length<16)
    pk.scripts.push({name:rel,code:String(text??'')});
   else if(/^(textures|sounds|geometry|animations|ui)\//.test(rel)){
    const u=fileUrl(rel,text);if(u)pk.files.push([rel,u])}
  }
  return pk}

 function normalizeMsg(msg){
  const m=msg&&typeof msg==='object'?msg:{};
  const raw=(m.config&&typeof m.config==='object')?m.config:m;
  const config={blocks:idList(raw.blocks),items:idList(raw.items),
   biomes:idList(raw.biomes),mobs:idList(raw.mobs)};
  return {config,pack:m.pack||null}}

 async function apply(msg){
  const my=++seq;
  const {config,pack}=normalizeMsg(msg);
  const pk=parsePack(pack);
  const canonCfg={blocks:config.blocks.map(canon),items:config.items.map(canon),
   biomes:config.biomes.map(canon),mobs:config.mobs.map(canon)};
  await loadData([],null,{config,canon:canonCfg,pack:pk,alias:TESTE_ALIAS});
  if(my!==seq)return; /* config mais nova chegou no meio: ela manda */
  const ground=window.__testeGround||{id:0,slug:null,void:true};
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]|0;
  const w={teste:true,testeVoid:!!ground.void,slot:-1,name:'Mundo de teste',
   seed,genV:2,dim:'overworld',dimPos:{},dims:{},host:true,open:false,
   survival:false,flat:0,inf:true,ox:-32,oz:-32,time:0,days:0,
   o:{cheats:true,coords:true,days:true,cycle:true,mobs:true},
   mods:[],inv:[],arm:[],off:[null],hp:20,food:20,xp:0};
  enterWorld(w,ground.void?[0.5,128.05,0.5]:null);
  if(ground.void&&me.pos[1]<128)me.pos[1]=128.05;
  me.vel=[0,0,0];me.peak=me.pos[1];
  const catalogo=window.__testeCatalog||{blocks:[],items:[],biomes:[],mobs:[]};
  const resumo=window.__testeResumo||{blocks:catalogo.blocks.length,
   items:catalogo.items.length,biomes:catalogo.biomes.length,mobs:catalogo.mobs.length};
  window.__teste={config,catalogo,mundoNovo:true,seed,
   chao:ground.slug,void:!!ground.void,pack:pk?pk.name:null};
  appliedOnce=true;
  if(prontoTimer){clearInterval(prontoTimer);prontoTimer=null}
  postParent({type:'minicraft-teste-aplicado',resumo});
  return window.__teste}

 addEventListener('message',e=>{
  const d=e.data;
  if(!d||d.type!=='minicraft-teste-config')return;
  if(!booted){(window.__testeQueue=window.__testeQueue||[]).push(d);return}
  if(graceResolve){const r=graceResolve;graceResolve=null;r(d);return}
  apply(d).catch(err=>console.error('modo teste',err))});

 window.__testeApply=msg=>apply(msg);
 window.__testeStart=async()=>{
  booted=true;
  announce();
  prontoTimer=setInterval(()=>{if(!appliedOnce)announce()},700);
  const queued=(window.__testeQueue||[]).filter(d=>d&&d.type==='minicraft-teste-config');
  if(queued.length)return apply(queued[queued.length-1]);
  try{const raw=localStorage.getItem('minicraft-teste-config');
   if(raw)return apply(JSON.parse(raw))}catch(e){console.warn('minicraft-teste-config invalido',e)}
  if(window.parent&&window.parent!==window){
   /* pai (Maker) pode mandar a config ao receber o "pronto": espera
      curta; sem config, abre o mundo vazio mesmo assim. */
   const msg=await Promise.race([
    new Promise(r=>{graceResolve=r}),
    new Promise(r=>setTimeout(()=>r(null),1500))]);
   graceResolve=null;
   return apply(msg||{config:{blocks:[],items:[],biomes:[],mobs:[]}})}
  return apply({config:{blocks:[],items:[],biomes:[],mobs:[]}})};
}
