'use strict';
/* ---------- plugins .minipack ----------
   Um .minipack é um .zip com manifest.json (+ pack_icon.png) e as mesmas pastas do jogo:
   blocks/ items/ entities/ biomes/ tree/ (e opcionalmente textures/ e sounds/).
   O que está no minipack vence o que tem o mesmo id no jogo base. Os plugins ficam no IndexedDB e
   cada mundo escolhe quais usar. */
const Zip={
 async read(blob){const buf=new Uint8Array(await blob.arrayBuffer()),dv=new DataView(buf.buffer);let e=-1;
  for(let i=buf.length-22;i>=Math.max(0,buf.length-66000);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw new Error('Não é um arquivo zip válido');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true),total=0;const files=new Map(),td=new TextDecoder();
  if(n>3000)throw new Error('Arquivos demais no pacote');
  for(let i=0;i<n;i++){if(dv.getUint32(p,true)!==0x02014b50)throw new Error('Zip corrompido');
   const flags=dv.getUint16(p+8,true),m=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),us=dv.getUint32(p+24,true),nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lho=dv.getUint32(p+42,true);
   if(cs===0xffffffff||us===0xffffffff||lho===0xffffffff)throw new Error('Zip64 não suportado');
   if(flags&1)throw new Error('Zip com senha não suportado');
   let name=td.decode(buf.subarray(p+46,p+46+nl)).replace(/\\/g,'/');p+=46+nl+el+cl;
   if(name.endsWith('/')||name.startsWith('__MACOSX/')||name.includes('..')||name.startsWith('/'))continue;
   total+=us;if(total>150e6)throw new Error('Pacote grande demais');files.set(name,{m,cs,us,lho})}
  const get=async name=>{const f=files.get(name);if(!f)return null;const o=f.lho+30+dv.getUint16(f.lho+26,true)+dv.getUint16(f.lho+28,true),raw=buf.subarray(o,o+f.cs);
   if(f.m===0)return raw;if(f.m!==8)throw new Error('Compressão não suportada');
   const out=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
   if(out.length>f.us+16)throw new Error('Zip inválido');return out};
  return {files,get}}};

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const okVer=v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isInteger(x)&&x>=0&&x<1e6);
/* manifest.json válido = o que faz o arquivo ser reconhecido como minipack */
function validateManifest(m){
 if(!m||typeof m!=='object'||Array.isArray(m))return 'manifest.json inválido';
 if(m.format_version!==2)return 'manifest: "format_version" precisa ser 2';
 const h=m.header;if(!h||typeof h!=='object')return 'manifest: falta "header"';
 if(typeof h.name!=='string'||!h.name.trim())return 'manifest: falta header.name';
 if(h.description!==undefined&&typeof h.description!=='string')return 'manifest: header.description precisa ser texto';
 if(typeof h.uuid!=='string'||!UUID.test(h.uuid))return 'manifest: header.uuid inválido';
 if(!okVer(h.version))return 'manifest: header.version precisa ser [1, 0, 0]';
 if(h.min_engine_version!==undefined&&!okVer(h.min_engine_version))return 'manifest: min_engine_version inválido';
 if(!Array.isArray(m.modules)||!m.modules.length)return 'manifest: falta "modules"';
 for(let i=0;i<m.modules.length;i++){const x=m.modules[i];
  if(!x||typeof x!=='object'||Array.isArray(x))return 'manifest: modules['+i+'] precisa ser objeto';
  if(!['resources','data','script'].includes(x.type))return 'manifest: modules['+i+'].type precisa ser "resources", "data" ou "script"';
  if(typeof x.uuid!=='string'||!UUID.test(x.uuid))return 'manifest: modules['+i+'].uuid inválido';
  if(!okVer(x.version))return 'manifest: modules['+i+'].version precisa ser [1, 0, 0]';
  if(x.type==='script'){
   if(x.language!==undefined&&x.language!=='javascript')return 'manifest: modules['+i+'].language precisa ser "javascript"';
   if(x.entry!==undefined&&(typeof x.entry!=='string'||!x.entry.trim()))return 'manifest: modules['+i+'].entry precisa ser o caminho do script'}}
 if(m.dependencies!==undefined){if(!Array.isArray(m.dependencies))return 'manifest: "dependencies" precisa ser lista';
  for(let i=0;i<m.dependencies.length;i++){const d=m.dependencies[i];
   if(!d||typeof d!=='object'||Array.isArray(d))return 'manifest: dependencies['+i+'] precisa ser objeto';
   if(d.module_name!==undefined){ /* dependência Bedrock: @minecraft/server etc. */
    if(typeof d.module_name!=='string'||!d.module_name.trim())return 'manifest: dependencies['+i+'].module_name inválido';
    if(typeof d.version!=='string'&&!okVer(d.version))return 'manifest: dependencies['+i+'].version inválida'}
   else if(typeof d.uuid!=='string'||!UUID.test(d.uuid))return 'manifest: dependencies['+i+'] precisa de "module_name" ou "uuid" válido';
   else if(d.version!==undefined&&!okVer(d.version))return 'manifest: dependencies['+i+'].version precisa ser [1, 0, 0]'}}
 return null}

const Minipack={
 db:null,recs:[],
 open(){return this.db||(this.db=new Promise(res=>{const t=setTimeout(()=>res(null),2500);const ok=v=>{clearTimeout(t);res(v)};try{const q=indexedDB.open('cubo-packs',1);q.onupgradeneeded=()=>q.result.createObjectStore('p',{keyPath:'uuid'});q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null);q.onblocked=()=>ok(null)}catch{ok(null)}}))},
 async refresh(){let d=null;try{d=await this.open()}catch{}if(!d){this.recs=[];return}
  this.recs=await new Promise(r=>{try{const q=d.transaction('p').objectStore('p').getAll();q.onsuccess=()=>r(q.result||[]);q.onerror=()=>r([])}catch{r([])}});
  this.recs.sort((a,b)=>a.date-b.date)},
 has(u){return this.recs.some(r=>r.uuid===u)},
 async put(rec){const d=await this.open();if(!d)throw new Error('Sem armazenamento (IndexedDB) neste navegador');
  await new Promise((res,rej)=>{const t=d.transaction('p','readwrite'),tm=setTimeout(()=>rej(new Error('Demorou demais pra salvar o plugin')),20000);t.objectStore('p').put(rec);t.oncomplete=()=>{clearTimeout(tm);res()};t.onerror=()=>{clearTimeout(tm);rej(new Error('Sem espaço para salvar o plugin'))};t.onabort=t.onerror})}, /* 0.125: salvar plugin sem timeout travava a entrada no mundo do amigo */
 async del(u){const d=await this.open();if(!d)return;await new Promise(res=>{const t=d.transaction('p','readwrite');t.objectStore('p').delete(u);t.oncomplete=res;t.onerror=res});await this.refresh()},
 /* instala um arquivo .minipack */
 async install(file){
  if(!/\.minipack$/i.test(file.name))throw new Error('O arquivo precisa ser .minipack');
  if(file.size>60e6)throw new Error('Plugin grande demais (máx. 60 MB)');
  const z=await Zip.read(file);let prefix=null;
  for(const n of z.files.keys())if(n==='manifest.json'){prefix='';break}else if(/^[^/]+\/manifest\.json$/.test(n))prefix=n.slice(0,n.indexOf('/')+1);
  if(prefix===null)throw new Error('Não é um minipack: falta o manifest.json');
  let man;try{man=JSON.parse(new TextDecoder().decode(await z.get(prefix+'manifest.json')))}catch{throw new Error('manifest.json com erro de JSON')}
  const err=validateManifest(man);if(err)throw new Error(err);
  /* 0.68: pack só com manifest.json (+ pack_icon.png) é válido: instala e
     ativa sem adicionar nada, igual criar plugin novo vazio no Maker. */
  let icon=null;const ib=await z.get(prefix+'pack_icon.png');
  if(ib&&ib.length<2e6)icon=await new Promise(r=>{const im=new Image(),u=URL.createObjectURL(new Blob([ib],{type:'image/png'}));im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(im,0,0,64,64);URL.revokeObjectURL(u);r(c.toDataURL('image/png'))};im.onerror=()=>{URL.revokeObjectURL(u);r(null)};im.src=u});
  const h=man.header,old=this.recs.find(r=>r.uuid===h.uuid);
  await this.put({uuid:h.uuid,name:h.name.trim().slice(0,40),description:String(h.description||'').slice(0,300),version:h.version,icon,date:old?old.date:Date.now(),deps:(man.dependencies||[]).map(d=>d.uuid).filter(u=>typeof u==='string'&&UUID.test(u)),zip:file.slice(0,file.size,'application/zip')});
  await this.refresh();return {name:h.name.trim(),updated:!!old,uuid:h.uuid}},
 /* lê os JSON/texturas/sons dos plugins ativos (dependências primeiro) */
 async loadPacks(list){const out=[],seen=new Set(),by=Object.fromEntries(this.recs.map(r=>[r.uuid,r]));
  const order=[],visit=u=>{if(seen.has(u)||!by[u])return;seen.add(u);for(const d of by[u].deps||[])if(list.includes(d))visit(d);order.push(u)};list.forEach(visit);
  for(const u of order){try{const rec=by[u],z=await Zip.read(rec.zip);let prefix='';if(!z.files.has('manifest.json')){for(const n of z.files.keys())if(/^[^/]+\/manifest\.json$/.test(n))prefix=n.slice(0,n.indexOf('/')+1)}
   const td=new TextDecoder(),js=async p=>{try{const b=await z.get(prefix+p);return b?JSON.parse(td.decode(b)):null}catch{toast('Erro no JSON do plugin '+rec.name+': '+p);return null}};
   const lst=(j,ks)=>Array.isArray(j)?j:ks.map(k=>j&&j[k]).find(Array.isArray)||[];
   const folder=async dir=>{let idx=lst(await js(dir+'/index.json'),['files','list',dir]);const r=[];
    if(!idx.length)idx=[...z.files.keys()].filter(n=>n.startsWith(prefix+dir+'/')&&/\.json$/i.test(n)&&!/\/index\.json$/i.test(n)&&n.slice((prefix+dir+'/').length).indexOf('/')<0).map(n=>n.slice((prefix+dir+'/').length)); /* sem index.json: lê todos os .json da pasta */
   for(const f of idx){const o=await js(dir+'/'+(/\.json$/i.test(f)?f:f+'.json'));if(o&&typeof o==='object'&&!Array.isArray(o))r.push(o)}return r};
   const pk={uuid:u,name:rec.name,blocks:lst(await js('blocks/blocks.json'),['blocks']),items:lst(await js('items/items.json'),['items']),mobs:lst(await js('entities/mobs.json'),['mobs','entities']),biomes:await folder('biomes'),trees:await folder('tree'),structs:await folder('structures'),recipes:lst(await js('recipes/recipes.json'),['recipes']),groups:[...lst(await js('items_catalogue/items_group.json'),['groups','grupos']),...(await folder('item_catalogue'))],dimensions:await folder('dimensions'),uis:[],scripts:[],files:[]}; /* 0.45 grupos; 0.67 uis/scripts abaixo */
   /* 0.67: ui/<nome>.json = tela do pack; scripts/*.js e ui/*.js = script (Worker isolado em js/ui.js) */
   for(const f of [...z.files.keys()].sort()){
    if(!f.startsWith(prefix))continue;const rel=f.slice(prefix.length);
    if(/^ui\/[^/]+\.json$/i.test(rel)){const def=await js(rel);
     if(def&&typeof def==='object'&&!Array.isArray(def))pk.uis.push({name:rel.slice(3,-5),def})}
    else if(/^(scripts|ui)\/[^/]+\.js$/i.test(rel)&&pk.scripts.length<16){
     const b=await z.get(f);
     if(b&&b.length<=262144)pk.scripts.push({name:rel,code:td.decode(b)});
     else if(b)toast('Script grande demais ignorado: '+rel)}}
   const mime={json:'application/json',bbmodel:'application/json',structures:'application/json',png:'image/png',ogg:'audio/ogg',mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',flac:'audio/flac',opus:'audio/ogg'};
   for(const f of z.files.keys()){if(!f.startsWith(prefix))continue;const rel=f.slice(prefix.length),ext=(rel.match(/\.([a-z0-9]+)$/i)||[])[1];
    if(!ext||!mime[ext.toLowerCase()]||!(rel.startsWith('textures/')||rel.startsWith('sounds/')||rel.startsWith('geometry/')||rel.startsWith('animations/')||rel.startsWith('structures/')||rel.startsWith('ui/')))continue; /* 0.67: textura ui/*.png do pack */
    const b=await z.get(f);if(b)pk.files.push([rel,URL.createObjectURL(new Blob([b],{type:mime[ext.toLowerCase()]}))])}
   out.push(pk)}catch(e){toast('Plugin com erro ignorado: '+(by[u]?by[u].name:u))}}
  return out},
 ready:null};
Minipack.ready=Minipack.refresh().catch(()=>{Minipack.recs=[]});

/* troca o conjunto de plugins carregado (recarrega os dados do jogo se mudou) */
let curMods='';
function useMods(list,forced,force){return Minipack.ready.then(()=>{list=(Array.isArray(list)?list:[]).filter(u=>typeof u==='string'&&Minipack.has(u));const key=list.join(',')+(forced?'|'+JSON.stringify(forced):'')+(force?'|f'+Date.now():'');
 dataReady=dataReady.catch(()=>{}).then(async()=>{if(key===curMods)return;curMods=key;try{await loadData(list,forced)}catch(e){console.error(e);toast('Erro ao carregar os dados: '+(e&&e.message||e))}});return dataReady})}

/* 0.38: importar = ativar. Antes o pack so instalava e cada mundo precisava
   ligar a chave em Editar Mundo > Plugins, entao "mod nao adicionou nada".
   Agora importar ativa em todos os mundos salvos, nos mundos novos e, se um
   mundo local estiver aberto, recarrega os dados na hora. */
function packWorldCount(u){let n=0;try{for(let i=0;i<5;i++){const w=store.get('world'+i);if(w&&Array.isArray(w.mods)&&w.mods.includes(u))n++}}catch{}return n}
async function activatePack(u){
 try{const auto=store.get('autoMods',[]);if(Array.isArray(auto)&&!auto.includes(u))store.set('autoMods',[...auto,u])}catch{}
 let worlds=0;try{for(let i=0;i<5;i++){const w=store.get('world'+i);if(!w)continue;w.mods=Array.isArray(w.mods)?w.mods:[];if(!w.mods.includes(u)){w.mods.push(u);if(store.set('world'+i,w))worlds++}}}catch{}
 if(typeof world!=='undefined'&&world&&!world.server){world.mods=Array.isArray(world.mods)?world.mods:[];if(!world.mods.includes(u))world.mods.push(u);
  try{saveWorld()}catch{} await useMods(world.mods,null,true);
  try{renderHotbar();if(typeof screen!=='undefined'&&screen==='inv')renderInv()}catch{}}
 return worlds}
async function deactivatePack(u){
 try{const auto=store.get('autoMods',[]);if(Array.isArray(auto))store.set('autoMods',auto.filter(x=>x!==u))}catch{}
 try{for(let i=0;i<5;i++){const w=store.get('world'+i);if(w&&Array.isArray(w.mods)&&w.mods.includes(u)){w.mods=w.mods.filter(x=>x!==u);store.set('world'+i,w)}}}catch{}
 if(typeof world!=='undefined'&&world&&!world.server&&Array.isArray(world.mods)&&world.mods.includes(u)){world.mods=world.mods.filter(x=>x!==u);try{saveWorld()}catch{}await useMods(world.mods,null,true);try{renderHotbar()}catch{}}}

/* ---------- telas ---------- */
const verStr=v=>Array.isArray(v)?v.join('.'):'';
function renderPlugins(){const l=$('#pllist');if(!l)return;l.textContent='';
 if(!Minipack.recs.length){const c=document.createElement('div');c.className='card';c.innerHTML='<small>Nenhum plugin instalado. Toque em "+ Enviar .minipack".</small>';l.appendChild(c)}
 for(const r of Minipack.recs){const c=document.createElement('div');c.className='pack';
  c.innerHTML='<img alt=""><div class="pm"><b></b><small class="pv"></small><div class="pd"></div><small class="ps"></small></div><button class="act"></button><button class="red">Apagar</button>';
  const im=c.querySelector('img');im.src=r.icon||PACK_ICON;c.querySelector('b').textContent=r.name;c.querySelector('.pv').textContent=' v'+verStr(r.version);c.querySelector('.pd').textContent=r.description;
  const nw=packWorldCount(r.uuid),act=c.querySelector('.act');c.querySelector('.ps').textContent=nw?('Ativo em '+nw+' mundo(s) — itens no inventario criativo'):'Desativado — toque em Ativar';act.textContent=nw?'Desativar':'Ativar';act.onclick=async()=>{act.disabled=true;if(nw){await deactivatePack(r.uuid);toast('Plugin desativado: '+r.name)}else{await activatePack(r.uuid);toast('Plugin ativado: '+r.name)}renderPlugins()};
  const del=c.querySelector('.red');del.onclick=async()=>{if(del.dataset.sure){await Minipack.del(r.uuid);renderPlugins()}else{del.dataset.sure=1;del.textContent='Confirmar?'}};l.appendChild(c)}}
const PACK_ICON='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" fill="#555"/><path d="M3 5l5-3 5 3v6l-5 3-5-3z" fill="#8c8" stroke="#222"/></svg>');
if($('#plup'))$('#plup').onclick=()=>$('#plfile').click();
if($('#plfile'))$('#plfile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';
 for(const f of fs){try{const r=await Minipack.install(f);await activatePack(r.uuid);toast((r.updated?'Plugin atualizado e ativado: ':'Plugin instalado e ativado: ')+r.name)}catch(er){toast(er.message||'Falha ao instalar o plugin')}}renderPlugins()};
/* lista de plugins com chaves liga/desliga; devolve função que lê a seleção */
function modPicker(box,sel){box.textContent='';const set=new Set(sel||[]);
 if(!Minipack.recs.length){const c=document.createElement('div');c.className='card';c.innerHTML='<small>Nenhum plugin instalado (Título → + Plugins).</small>';box.appendChild(c)}
 const order=[...set].filter(u=>Minipack.has(u));
 for(const r of Minipack.recs){const c=document.createElement('div');c.className='card opt';c.innerHTML='<img class="mi" alt=""><div style="flex:1"></div><button class="sw"></button>';
  c.querySelector('img').src=r.icon||PACK_ICON;c.querySelector('div').textContent=r.name+' v'+verStr(r.version);const b=c.querySelector('.sw');b.classList.toggle('on',set.has(r.uuid));
  b.onclick=()=>{b.classList.toggle('on');if(b.classList.contains('on')){if(!order.includes(r.uuid))order.push(r.uuid)}else{const i=order.indexOf(r.uuid);if(i>=0)order.splice(i,1)}};box.appendChild(c)}
 return ()=>order.filter(u=>Minipack.has(u))}

/* ---------- plugins de mundos de amigos: o dono manda, o convidado baixa ---------- */
const mbS=n=>(Math.ceil(n/104857.6)/10).toFixed(1);
const NetMods={st:null,busy:false,
 /* dono do mundo */
 offerMsg(uuids){const list=uuids.map(u=>Minipack.recs.find(r=>r.uuid===u)).filter(Boolean).map(r=>({uuid:r.uuid,name:r.name,version:r.version,size:r.zip.size}));return {t:'mods',list,ids:store.get('ids',{})}},
 async send(c,want,allowed){if(!Array.isArray(want))return;for(const u of want.slice(0,8)){if(!allowed.includes(u))continue;const r=Minipack.recs.find(x=>x.uuid===u);if(!r)continue;
   const buf=new Uint8Array(await r.zip.arrayBuffer()),n=Math.ceil(buf.length/16384)||1;
   for(let i=0;i<n;i++){if(!c.open)return;c.send({t:'modchunk',u,i,n,d:buf.slice(i*16384,(i+1)*16384).buffer});if(i%16===15)await new Promise(r=>setTimeout(r,8))}}},
 /* convidado */
 ui(title,text,pct,ask){$('#mtitle').textContent=title;$('#mtext').textContent=text;$('#mfill').style.width=Math.max(0,Math.min(100,pct))+'%';$('#myes').style.display=ask?'':'none';$('#mno').style.display='';go('modscreen')}, /* 0.125: Cancelar visivel em toda etapa (antes sumia e nao tinha como sair da tela) */
 clearTimers(st){st=st||this.st;if(st&&st.timers){st.timers.forEach(t=>{clearTimeout(t);clearInterval(t)});st.timers=[]}},
 later(st,fn,ms){const t=setTimeout(()=>{if(this.st===st&&!st.cancelled)fn()},ms);(st.timers=st.timers||[]).push(t);return t},
 async offer(c,d){this.cancel();this.busy=true;
  const list=(Array.isArray(d.list)?d.list:[]).slice(0,8).filter(x=>x&&typeof x.uuid==='string'&&UUID.test(x.uuid)&&typeof x.name==='string'&&okVer(x.version)&&Number.isFinite(x.size)&&x.size>0&&x.size<=60e6);
  const forced={};if(d.ids&&typeof d.ids==='object')for(const k of Object.keys(d.ids).slice(0,400))if(k.length<=90&&Number.isInteger(d.ids[k])&&d.ids[k]>=0&&d.ids[k]<10000)forced[k]=d.ids[k];
  await Minipack.ready;
  const missing=list.filter(x=>!Minipack.recs.some(r=>r.uuid===x.uuid&&verStr(r.version)===verStr(x.version))),total=missing.reduce((a,x)=>a+x.size,0);
  const st=this.st={c,list,missing,forced,total,got:0,parts:{},cancelled:false,timers:[],stage:'ask',lastChunk:0,retried:false};
  $('#mno').onclick=()=>{if(this.st!==st)return;this.cancel();toast('Você saiu dos plugins do mundo');Net.leave();go('worlds')};
  const finish=async()=>{if(st.finishing||st.cancelled)return;st.finishing=true;st.stage='load';this.ui('Carregando...','Carregando plugins...',100,false);
   /* 0.125: nunca eterno nesta tela. Se demorar, avisa na tela (Cancelar
      continua ali); erro vira falha visivel, nao tela parada. */
   this.later(st,()=>{if(st.stage==='load')this.ui('Carregando...','Carregando plugins...\nDemorando mais que o normal. Se não sair, toque em Cancelar e tente de novo.',100,false)},30000);
   try{await useMods(list.map(x=>x.uuid),forced)}catch(e){if(!st.cancelled)return this.fail('Erro ao carregar os plugins: '+(e&&e.message||e));return}
   if(st.cancelled)return;
   st.stage='wait';this.ui('Carregando...','Plugins prontos. Entrando no mundo...',100,false);
   /* modsok pode se perder ou o dono pode nao aceitar: reenvia algumas
      vezes e, se nao entrar, sai com aviso em vez de ficar pra sempre. */
   let tries=0;const sendOk=()=>{try{c.send({t:'modsok'})}catch{}};
   sendOk();
   const iv=setInterval(()=>{if(this.st!==st||st.cancelled||st.stage!=='wait'){clearInterval(iv);return}
    if(++tries>6){clearInterval(iv);this.fail('O amigo não respondeu depois dos plugins. Peça pra ele manter o mundo aberto e tente de novo.');return}
    sendOk()},8000);st.timers.push(iv)};
  st.finish=finish;
  if(!missing.length){await finish();return}
  $('#mname').textContent='Plugins: '+missing.map(x=>x.name).join(', ');
  this.ui('Mundo com plugins','Mundo com plugins\nBaixar '+mbS(total)+' Mb?',0,true);
  $('#myes').onclick=()=>{if(this.st!==st||st.stage!=='ask')return;st.stage='download';st.lastChunk=Date.now();
   this.ui('Carregando...','Baixando ['+mbS(0)+' Mb / '+mbS(total)+' Mb]',0,false);
   try{c.send({t:'modsneed',u:missing.map(x=>x.uuid)})}catch{}
   /* download parado: pede de novo 1x, depois falha visivel */
   const iv=setInterval(()=>{if(this.st!==st||st.cancelled||st.stage!=='download'){clearInterval(iv);return}
    if(Date.now()-st.lastChunk<25000)return;
    if(!st.retried){st.retried=true;st.lastChunk=Date.now();this.ui('Carregando...','Baixando ['+mbS(st.got)+' Mb / '+mbS(st.total)+' Mb]\nSem resposta, pedindo de novo...',st.total?st.got/st.total*100:0,false);try{c.send({t:'modsneed',u:missing.filter(m=>!(st.parts[m.uuid]&&st.parts[m.uuid].done)).map(x=>x.uuid)})}catch{}}
    else{clearInterval(iv);this.fail('O download dos plugins parou. Tente entrar de novo.')}},5000);st.timers.push(iv)};
 },
 async chunk(d){const st=this.st;if(!st||st.cancelled||typeof d.u!=='string')return;const x=st.missing.find(m=>m.uuid===d.u);if(!x||!Number.isInteger(d.i)||!Number.isInteger(d.n)||d.n<1||d.n>5000||d.i<0||d.i>=d.n)return;
  const p=st.parts[d.u]||(st.parts[d.u]={a:[],n:d.n,size:0,c:0});st.lastChunk=Date.now();if(p.a[d.i]||!d.d)return; /* 0.125: chunk repetido do reenvio tambem conta como resposta */let u8;try{u8=new Uint8Array(d.d)}catch{return}
  p.a[d.i]=u8;p.size+=u8.length;p.c++;st.got+=u8.length;st.lastChunk=Date.now();
  if(p.size>x.size+1024){return this.fail('Plugin maior que o anunciado')}
  this.ui('Carregando...','Baixando ['+mbS(st.got)+' Mb / '+mbS(st.total)+' Mb]',st.got/st.total*100,false);
  if(p.c===p.n){p.done=true;if(st.missing.every(m=>st.parts[m.uuid]&&st.parts[m.uuid].done)){
    try{for(const m of st.missing){const q=st.parts[m.uuid];await Minipack.install(new File([new Blob(q.a)],'amigo.minipack'));if(!Minipack.has(m.uuid))throw new Error('Plugin inválido')}}catch(e){return this.fail(e.message||'Plugin inválido')}
    if(st.cancelled)return;await st.finish()}}},
 fail(msg){const st=this.st;this.clearTimers(st);if(st)st.cancelled=true;this.st=null;this.busy=false;toast('Falha nos plugins: '+msg);Net.leave();go('worlds')},
 cancel(){if(this.st){this.clearTimers(this.st);this.st.cancelled=true}this.st=null;this.busy=false},
 done(){if(this.st)this.clearTimers(this.st);this.st=null;this.busy=false}};

/* ---------- 0.30: abrir um .minipack pelo Android importa no jogo ----------
   O APK registra .minipack (intent VIEW) e guarda os bytes; aqui a gente
   puxa pela ponte MinicraftNative em pedaços (packName/packSize/packChunk),
   monta o arquivo e instala pelo mesmo caminho do botão "+ Enviar .minipack".
   Já importado = atualiza (mesmo uuid), inválido = erro legível no toast. */
let packImporting=false;
async function importNativePack(){
 const N=window.MinicraftNative;if(!N||!N.packName||packImporting)return false;
 let name='';try{name=N.packName()||''}catch{}
 if(!name)return false;
 packImporting=true;
 try{
  const size=N.packSize();if(!(size>0)||size>60e6)throw new Error('Plugin grande demais (máx. 60 MB)');
  const buf=new Uint8Array(size);let off=0;
  while(off<size){const b64=N.packChunk(off);if(!b64)throw new Error('Não deu pra ler o arquivo');
   const bin=atob(b64);for(let i=0;i<bin.length&&off<size;i++)buf[off++]=bin.charCodeAt(i)}
  if(!/\.minipack$/i.test(name))name+='.minipack';
  await Minipack.ready;
  const r=await Minipack.install(new File([new Blob([buf],{type:'application/zip'})],name));
  try{N.packConsumed()}catch{}
  await activatePack(r.uuid);toast((r.updated?'Plugin atualizado e ativado: ':'Plugin instalado e ativado: ')+r.name+' — abra o mundo e o inventario criativo');
  if(typeof world==='undefined'||!world){if(typeof go==='function')go('plugins');renderPlugins()}
  else if(typeof renderPlugins==='function')renderPlugins();
  return true;
 }catch(e){try{N.packConsumed()}catch{}toast('Não deu pra importar o .minipack: '+(e.message||'arquivo inválido'));return false}
 finally{packImporting=false}}
window.__packArrived=()=>{importNativePack()};
Minipack.ready.then(()=>importNativePack());
