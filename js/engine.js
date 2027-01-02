'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
/* tela sempre deitada: em retrato o CSS gira o jogo 90deg; aqui as medidas/coordenadas acompanham */
const LAND=()=>innerHeight>innerWidth, VW=()=>LAND()?innerHeight:innerWidth, VH=()=>LAND()?innerWidth:innerHeight;
const evXY=e=>LAND()?[e.clientY,innerWidth-e.clientX]:[e.clientX,e.clientY];
const rectApp=r=>LAND()?{left:r.top,top:innerWidth-r.right,right:r.bottom,bottom:innerWidth-r.left,width:r.height,height:r.width}:r;
const store={get(k,d){try{const v=localStorage.getItem('cubo.'+k);return v?JSON.parse(v):d}catch{return d}},set(k,v){try{localStorage.setItem('cubo.'+k,JSON.stringify(v));return true}catch{return false}}};
let toastT;function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(toastT);toastT=setTimeout(()=>t.style.display='none',3200)}
const rand6=()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return [...crypto.getRandomValues(new Uint8Array(6))].map(b=>A[b%32]).join('')};

const cleanNick=v=>String(v||'').replace(/[^A-Za-z0-9]/g,'').slice(0,10);
const profile=Object.assign({code:rand6(),nick:'Jogador',skin:null,skinId:null,cape:null,capeId:null,uid:null,slim:false,friends:[]},store.get('profile',{}));profile.nick=cleanNick(profile.nick)||'Jogador';if(!profile.capeId)profile.cape=null; /* nenhuma capa fixa no jogo: só capa do Firebase (capeId) */
const saveProfile=()=>{if(!store.set('profile',profile))toast('Sem espaço para salvar')};saveProfile();
const DEF={gon:true,gsp:1,gstr:.8,bob:true,dyncam:true,clouds:true,cloudMode:'detalhadas',particles:true,aoR:1,eagle:false,full:true,chat:true,skins:true,res:1,sens:1,fov:75,dist:4,bright:0.1,vol:0.5,music:100,entVol:100,invert:false,autojump:true,time:'ciclo',info:true,fps:false,dev:false,assist:false,autorun:false,topsize:1,assistCfg:{aSide:'F3',aDown:'F1',bSide:'F5',bDown:'F6'},move:'joystick',scale:{},touch:'auto',tmode:'toque',bsize:1,bopac:0.8,hud:1,lefty:false,
 keys:{drop:'KeyQ',forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',sneak:'ShiftLeft',sprint:'ControlLeft',inventory:'KeyE',camera:'KeyV',chat:'KeyT',fly:'KeyH',offhand:'KeyF',offuse:'KeyX',voice:'KeyG'},layout:{}};
const _cfgRaw=store.get('cfg',{});const cfg=Object.assign(structuredClone(DEF),_cfgRaw);if(_cfgRaw.aoR===undefined&&_cfgRaw.ao===false)cfg.aoR=0;if(![0,1,2,3,99].includes(cfg.aoR))cfg.aoR=1;if(!['detalhadas','rapidas','nao'].includes(cfg.cloudMode))cfg.cloudMode=cfg.clouds===false?'nao':'detalhadas';cfg.clouds=cfg.cloudMode!=='nao'; /* sombras nos cantos: raio em chunks (0=off,1=3x3,2=5x5,3=7x7,99=tudo) */cfg.keys=Object.assign({},DEF.keys,cfg.keys);cfg.assistCfg=Object.assign({},DEF.assistCfg,cfg.assistCfg);if(cfg.keys.fly==='KeyF')cfg.keys.fly='KeyH';
cfg.music=Math.max(0,Math.min(100,+cfg.music||0));if(_cfgRaw.music===undefined)cfg.music=100;cfg.entVol=Math.max(0,Math.min(100,+cfg.entVol||0));if(_cfgRaw.entVol===undefined)cfg.entVol=100;
const saveCfg=()=>store.set('cfg',cfg);
/* ---------- config externa: shaders/shadows.json + chunks/chunks.json ----------
   Padrao embutido = comportamento da 0.12. O jogo le os JSON na abertura; erro,
   ausencia ou campo invalido cai pro padrao sem travar. APK usa o embutido na
   versao instalada; site usa o do repositorio. Configuracoes do jogador
   (sombras nos cantos, distancia, resolucao) mandam por cima do JSON. */
const SH_DEF={ao:{raioPadraoChunks:1,fadeChunks:1,niveisBloco:[1,.82,.66,.5],niveisFolha:[1,.85,.7,.55]},faces:{topo:1,ladosX:.78,ladosZ:.88,baixo:.62},luz:{curvaCeu:1.45,curvaBloco:1.3,piso:.1,raioPropagacao:16,orcamentoMsPorFrame:5,celulasPorFatia:6000},sombraRedonda:{opacidade:.3,raioMin:.15,raioMax:.8,alturaMax:6,buscaChao:8},nevoa:{alphaAguaNaNevoa:.9},nuvens:{alturaY:191}};
const CH_DEF={threads:{maximo:8,bonusDirecaoMovimento:10},upload:{bytesPorFrame:262144,chunksPorFrame:2,enviosPorFrame:4,chunksPorFrameCarregando:10,enviosPorFrameCarregando:8},faixaVertical:{abaixoDosPesSuperficie:28,abaixoSubterraneo:24,acimaSubterraneo:32,abaixoNether:24,acimaNether:32},janela:{distanciaPadraoChunks:4,margemRebase:28,anelAntigoChunks:1},streaming:{orcamentoMsPorFrame:5,orcamentoMsCarregando:14},resolucaoDinamica:{degraus:[1,.9,.8,.7,.6],frameLentoMs:19.5,segundosPraDescer:.7,frameBomMs:17.8,segundosPraSubir:8,esperaAposDescerSeg:4,esperaAposSubirSeg:5,tetoPixels:3e6}};
const _clamp=(v,lo,hi,d)=>{v=+v;return Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d};
const _arr4=(v,d)=>Array.isArray(v)&&v.length===4?v.map((x,i)=>_clamp(x,0,1,d[i])):d.slice();
function sanitizeShadows(j){const d=structuredClone(SH_DEF);if(!j||typeof j!=='object')return d;const a=j.ao||{},f=j.faces||{},l=j.luz||{},b=j.sombraRedonda||{},n=j.nevoa||{},nv=j.nuvens||{};
 d.ao.raioPadraoChunks=[0,1,2,3,99].includes(+a.raioPadraoChunks)?+a.raioPadraoChunks:d.ao.raioPadraoChunks;d.ao.fadeChunks=_clamp(a.fadeChunks,.25,4,d.ao.fadeChunks);d.ao.niveisBloco=_arr4(a.niveisBloco,d.ao.niveisBloco);d.ao.niveisFolha=_arr4(a.niveisFolha,d.ao.niveisFolha);
 for(const k of['topo','ladosX','ladosZ','baixo'])d.faces[k]=_clamp(f[k],0,1.5,d.faces[k]);
 d.luz.curvaCeu=_clamp(l.curvaCeu,.2,4,d.luz.curvaCeu);d.luz.curvaBloco=_clamp(l.curvaBloco,.2,4,d.luz.curvaBloco);d.luz.piso=_clamp(l.piso,0,.5,d.luz.piso);d.luz.raioPropagacao=Math.round(_clamp(l.raioPropagacao,15,24,d.luz.raioPropagacao));d.luz.orcamentoMsPorFrame=_clamp(l.orcamentoMsPorFrame,1,20,d.luz.orcamentoMsPorFrame);d.luz.celulasPorFatia=Math.round(_clamp(l.celulasPorFatia,500,60000,d.luz.celulasPorFatia));
 d.sombraRedonda.opacidade=_clamp(b.opacidade,0,1,d.sombraRedonda.opacidade);d.sombraRedonda.raioMin=_clamp(b.raioMin,.01,2,d.sombraRedonda.raioMin);d.sombraRedonda.raioMax=Math.max(d.sombraRedonda.raioMin,_clamp(b.raioMax,.05,3,d.sombraRedonda.raioMax));d.sombraRedonda.alturaMax=_clamp(b.alturaMax,.5,32,d.sombraRedonda.alturaMax);d.sombraRedonda.buscaChao=Math.round(_clamp(b.buscaChao,1,32,d.sombraRedonda.buscaChao));
 d.nevoa.alphaAguaNaNevoa=_clamp(n.alphaAguaNaNevoa,0,1,d.nevoa.alphaAguaNaNevoa);
 d.nuvens.alturaY=Math.round(_clamp(nv.alturaY,-64,220,d.nuvens.alturaY));return d}
function sanitizeChunks(j){const d=structuredClone(CH_DEF);if(!j||typeof j!=='object')return d;const t=j.threads||{},u=j.upload||{},v=j.faixaVertical||{},w=j.janela||{},st=j.streaming||{},r=j.resolucaoDinamica||{};
 d.threads.maximo=Math.round(_clamp(t.maximo,1,16,d.threads.maximo));d.threads.bonusDirecaoMovimento=_clamp(t.bonusDirecaoMovimento,0,64,d.threads.bonusDirecaoMovimento);
 d.upload.bytesPorFrame=Math.round(_clamp(u.bytesPorFrame,16384,4194304,d.upload.bytesPorFrame));d.upload.chunksPorFrame=Math.round(_clamp(u.chunksPorFrame,1,10,d.upload.chunksPorFrame));d.upload.enviosPorFrame=Math.round(_clamp(u.enviosPorFrame,1,16,d.upload.enviosPorFrame));d.upload.chunksPorFrameCarregando=Math.round(_clamp(u.chunksPorFrameCarregando,1,25,d.upload.chunksPorFrameCarregando));d.upload.enviosPorFrameCarregando=Math.round(_clamp(u.enviosPorFrameCarregando,1,25,d.upload.enviosPorFrameCarregando));
 for(const k of['abaixoDosPesSuperficie','abaixoSubterraneo','acimaSubterraneo','abaixoNether','acimaNether'])d.faixaVertical[k]=Math.round(_clamp(v[k],8,96,d.faixaVertical[k]));
 d.janela.distanciaPadraoChunks=Math.round(_clamp(w.distanciaPadraoChunks,2,6,d.janela.distanciaPadraoChunks));d.janela.margemRebase=_clamp(w.margemRebase,16,38,d.janela.margemRebase);d.janela.anelAntigoChunks=Math.round(_clamp(w.anelAntigoChunks,0,2,d.janela.anelAntigoChunks));
 d.streaming.orcamentoMsPorFrame=_clamp(st.orcamentoMsPorFrame,1,20,d.streaming.orcamentoMsPorFrame);d.streaming.orcamentoMsCarregando=_clamp(st.orcamentoMsCarregando,2,40,d.streaming.orcamentoMsCarregando);
 if(Array.isArray(r.degraus)&&r.degraus.length>=1&&r.degraus.length<=8){const g=r.degraus.map(x=>_clamp(x,.3,1,NaN)).filter(Number.isFinite).sort((a,b)=>b-a);if(g.length&&g[0]===1)d.resolucaoDinamica.degraus=g}
 d.resolucaoDinamica.frameLentoMs=_clamp(r.frameLentoMs,10,50,d.resolucaoDinamica.frameLentoMs);d.resolucaoDinamica.segundosPraDescer=_clamp(r.segundosPraDescer,.1,10,d.resolucaoDinamica.segundosPraDescer);d.resolucaoDinamica.frameBomMs=_clamp(r.frameBomMs,5,40,d.resolucaoDinamica.frameBomMs);d.resolucaoDinamica.segundosPraSubir=_clamp(r.segundosPraSubir,.5,60,d.resolucaoDinamica.segundosPraSubir);d.resolucaoDinamica.esperaAposDescerSeg=_clamp(r.esperaAposDescerSeg,0,30,d.resolucaoDinamica.esperaAposDescerSeg);d.resolucaoDinamica.esperaAposSubirSeg=_clamp(r.esperaAposSubirSeg,0,30,d.resolucaoDinamica.esperaAposSubirSeg);d.resolucaoDinamica.tetoPixels=Math.round(_clamp(r.tetoPixels,2e5,2e7,d.resolucaoDinamica.tetoPixels));return d}
/* colormap de bioma (shaders/colormap.json): cor de grama/folhagem por bioma,
   estilo wiki (pagina Cor). GRAMA = cor FINAL media que aparece no jogo: a textura
   da grama ja e verde escura (media medida #4e772a), entao o motor divide a cor
   final por essa media pra achar o multiplicador do vertice (pode passar de 1).
   Planicie/floresta final #307700 = exatamente a cor de sempre (multiplicador
   #9dff00, como antes). Hex da wiki (savana #bfb755, selva #59c93c, taiga
   #86b783) e TINT sobre textura cinza (~0.62), nao cor final: tratar como
   final clareava 1.6x (taiga menta palido). Guardado = final percebido =
   tint x 0.62 (savana #767135, selva #377d25, taiga #537151). FOLHAGEM = tint da wiki multiplicando a folha cinza, como antes. */
const GRASS_REF=[78.02/255,118.51/255,42.25/255];
const DRY_REF=[74.6/255,113.3/255,39.7/255]; /* media medida da textura da grama alta (tallgrass) */
const PLANT_REF=[140*.6157/255,140/255,140*.2/255]; /* textura cinza da planta (media ~140) pre-tingida #9dff33 no atlas */
/* cor da planta (grama/samambaia curta e alta): na floresta/planicie e EXATAMENTE
   a de sempre (multiplicador antigo final/GRASS_REF, dono aprovou). Nos biomas
   secos/amarelados (savana, deserto, badlands, outono: vermelho >= verde) ela
   saia clara demais porque a textura cinza clara recebia o multiplicador do
   bloco; ai o multiplicador passa a mirar a cor FINAL do bloco de grama
   (final/PLANT_REF = media da planta igual a media do topo do bloco).
   A transicao entre os dois jeitos e suave pelo quanto o bioma e amarelado. */
function plantTint(g){const t=Math.max(0,Math.min(1,((g[0]-g[1])*255+8)/13));
 return g.map((v,i)=>(v/GRASS_REF[i])*(1-t)+(v/PLANT_REF[i])*t)}
const CM_DEF={raio:8,biomas:{plains:['#307700','#9dff00','#307700'],forest:['#307700','#9dff00','#307700'],birch_forest:['#547440','#a4e86e','#547440'],jungle:['#377d25','#30bb0b','#377d25'],savanna:['#767135','#aea42a','#654f2b'],desert:['#767135','#c9bd4a','#654f2b'],badlands:['#595030','#9e814d','#654f2b'],taiga:['#537151','#619961','#537151'],snowy:['#4f705e','#7fc49e','#4f705e'],swamp:['#424523','#6a7039','#424523'],autumn_forest:['#7d753a','#e07b24','#7d753a'],mountains:['#567155','#6fbf5a','#567155'],beach:['#5a7537','#9dff00','#5a7537'],ocean:['#587346','#6fce6a','#587346'],deep_ocean:['#587346','#5fbf6a','#587346'],river:['#307700','#9dff00','#307700'],caves:['#307700','#9dff00','#307700']}};
function sanitizeColormap(j){const d=structuredClone(CM_DEF);if(!j||typeof j!=='object')return d;
 const ok=s=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s)?s.toLowerCase():null;
 d.raio=Math.round(_clamp(j.transicao&&j.transicao.raio,0,8,d.raio));
 const bs=j.biomas&&typeof j.biomas==='object'?j.biomas:{};
 for(const id in d.biomas){const b=bs[id];if(!b||typeof b!=='object')continue;
  const g=ok(b.grama??b.grass),f=ok(b.folhagem??b.leaves??b.foliage),dr=ok(b.seca??b.dry??b.folhagem_seca);
  if(g)d.biomas[id][0]=g;if(f)d.biomas[id][1]=f;if(dr)d.biomas[id][2]=dr}
 for(const id in bs){if(d.biomas[id])continue;const b=bs[id];if(!b||typeof b!=='object')continue;
  const g=ok(b.grama??b.grass),f=ok(b.folhagem??b.leaves??b.foliage),dr=ok(b.seca??b.dry??b.folhagem_seca);
  if(g||f||dr)d.biomas[id]=[g||'#307700',f||'#9dff00',dr||g||'#307700']}
 return d}
let SH=structuredClone(SH_DEF),CH=structuredClone(CH_DEF),CM=structuredClone(CM_DEF),CFG_SRC={shadows:'padrao',chunks:'padrao',colormap:'padrao'};
async function loadExtCfg(){const get=async(u)=>{const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw 0;return r.json()};
 try{SH=sanitizeShadows(await get('shaders/shadows.json'));CFG_SRC.shadows='arquivo';if(_cfgRaw.aoR===undefined&&_cfgRaw.ao!==false)cfg.aoR=SH.ao.raioPadraoChunks;if(typeof applyShadowUniforms==='function')applyShadowUniforms()}catch{}
 try{CH=sanitizeChunks(await get('chunks/chunks.json'));CFG_SRC.chunks='arquivo';if(_cfgRaw.dist===undefined)cfg.dist=CH.janela.distanciaPadraoChunks}catch{}
 try{CM=sanitizeColormap(await get('shaders/colormap.json'));CFG_SRC.colormap='arquivo';_cmCache.clear();_cmVer++;_tgCache.clear();_cmColCache.clear();if(typeof dirty!=='undefined')for(let cx=0;cx<W/CS;cx++)for(let cz=0;cz<D/CS;cz++)dirty.add(cx+','+cz)}catch{}}
loadExtCfg();

function noise(seed){const h=(x,z)=>{let n=Math.imul(x,374761393)^Math.imul(z,668265263)^seed;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
 const s=t=>t*t*(3-2*t);return (x,z)=>{const xi=Math.floor(x),zi=Math.floor(z),fx=s(x-xi),fz=s(z-zi);const a=h(xi,zi),b=h(xi+1,zi),c=h(xi,zi+1),d=h(xi+1,zi+1);return a+(b-a)*fx+(c-a)*fz+(a-b-c+d)*fx*fz}}
function noise3(seed){const h=(x,y,z)=>{let n=Math.imul(x,374761393)^Math.imul(y,1103515245)^Math.imul(z,668265263)^seed;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
 const s=t=>t*t*(3-2*t),l=(a,b,t)=>a+(b-a)*t;
 return (x,y,z)=>{const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),fx=s(x-xi),fy=s(y-yi),fz=s(z-zi);
  return l(l(l(h(xi,yi,zi),h(xi+1,yi,zi),fx),l(h(xi,yi+1,zi),h(xi+1,yi+1,zi),fx),fy),l(l(h(xi,yi,zi+1),h(xi+1,yi,zi+1),fx),l(h(xi,yi+1,zi+1),h(xi+1,yi+1,zi+1),fx),fy),fz)}}
const hash2=(seed,x,z)=>{let n=Math.imul(x,374761393)^Math.imul(z,668265263)^seed;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};

/* ---------- blocos ----------
   O motor não tem blocos nem itens próprios: tudo vem de blocks/blocks.json e items/items.json.
   Ele só conhece "modelos" (Block, Plants, Log, Torch, Furnace, Chest, Door...). Os modelos com estados
   (porta, escada, fornalha...) usam números fixos abaixo; os blocos simples ganham um número livre. */
const AIR=0,TORCH=10,WATER=20,FURN=30,LIT=34,CHEST=43,OFENCE=44,OSLAB=45,OSTAIR=46,OTRAP=48,OBUTTON=49,ODOORI=125;
const TORW=134,OSLABT=138,STAIR0=144,DOOR0=152,TRAP0=168,BTN0=184,SEND=196;
const SLOTS={torch:TORCH,liquid:WATER,water:WATER,furnace:FURN,chest:CHEST,fence:OFENCE,slab:OSLAB,stairs:OSTAIR,trapdoor:OTRAP,button:OBUTTON,door:ODOORI};
const SLOT_TILES={[TORCH]:{all:12},[WATER]:{all:11},[FURN]:{front:13,front_on:14,sides:15,up:18,down:18},[CHEST]:{front:29,sides:50},[OFENCE]:{all:8},[OSLAB]:{all:8},[OSTAIR]:{all:8},[OBUTTON]:{all:8},[OTRAP]:{all:55,edge:55},[ODOORI]:{lower:53,upper:54,edge:8}};
const RESERVED_TILES=new Set([8,11,12,13,14,15,18,29,30,31,32,33,34,35,40,41,42,43,44,45,46,47,48,49,50,53,54,55]);
let BEDROCK=0,BOUND={}; // BEDROCK: bloco "durability":-1 usado abaixo do mundo
const FLAG=()=>new Uint8Array(1024);
const COPQ=FLAG(),CALLF=FLAG(),GEO={},GEOV={},CB={},CROSS=FLAG(),CTORCH=FLAG(),CTRANS=FLAG(),CGLASS=FLAG(),CCHEST=FLAG(),CLIGHT=FLAG(),CLEAVES=FLAG(),CFALL=FLAG(),CUNBREAK=FLAG(),CCRAFT=FLAG();
const LOGBASE=new Int16Array(1024),LOGROT={},STRIP={},PLACEON={},BSND={},MSND={},SELBOX={},COLBOX={}; /* selection_box/collision_box dos blocos (ver data.js) */
const DBL={},DBLTOP={}; /* planta grande de 2 blocos: DBL[baixo]=cima, DBLTOP[cima]=baixo */
const NAMES={},HARD={},KIND={},FOOD={},SMELT={},FUEL={},STACK={},CAT={},DMG={},TOOLS={},REQ={},MINT={},BMINE={},ITAGS={},TAGSETS=new Map(),DROPS={},XPB={},SOUND={},SHIELD={},SPAWN_MOB={},HEAL={},FIREPROOF={}; /* 0.39: FIREPROOF declarado (faltava, quebrava loadData) */ /* 0.34: ovo de spawn / cura por id de item */
const RECIPES=[],PLACEABLE=[],ALL=[];let SLABFULL=0;const SLABFULLS={}; /* 0.44: laje dupla generica (base+pack) */const CNOSPAWN=FLAG(),CTALL=FLAG(),VALID=FLAG();
const isItem=id=>id>=100&&!CB[id];
const isPlant=i=>CROSS[i]===1;
const isWater=i=>i>=20&&i<=27, level=i=>i===20?8:isWater(i)?28-i:0;
const isFurn=i=>i>=30&&i<=37, isLit=i=>i>=34&&i<=37;
const DX=[0,1,0,-1],DZ=[1,0,-1,0]; // k: 0:+z 1:+x 2:-z 3:-x (direção do olhar)
const kOf=yaw=>((Math.round(yaw/(Math.PI/2))%4)+4)%4, kVec=(dx,dz)=>dx>0?1:dx<0?3:dz>0?0:2;
const isChest=i=>i===CHEST||(i>=130&&i<=132), isTorchW=i=>i>=TORW&&i<TORW+4;
const isSlab=i=>i===OSLAB||i===OSLABT, isStair=i=>i>=STAIR0&&i<STAIR0+8, isDoor=i=>i>=DOOR0&&i<DOOR0+16, isTrap=i=>i>=TRAP0&&i<TRAP0+16, isBtn=i=>i>=BTN0&&i<BTN0+12;
const isShape=i=>isChest(i)||i===OFENCE||i===OSLAB||i===OSLABT||(i>=STAIR0&&i<SEND)||GEO[i]!==undefined;
const doorUp=i=>((i-DOOR0)>>3)&1, dOpen=i=>((i-DOOR0)>>2)&1, tOpen=i=>((i-TRAP0)>>2)&1;
const baseOf=i=>LOGBASE[i]||(i>=130&&i<=132?CHEST:isTorchW(i)?TORCH:i===OSLABT?OSLAB:isStair(i)?OSTAIR:isDoor(i)?ODOORI:isTrap(i)?OTRAP:isBtn(i)?OBUTTON:i);
const bs=i=>isFurn(i)?FURN:baseOf(i);
let LAVA=0;const lavaLevel=i=>i===LAVA?8:i===900?7:i===901?5:i===902?3:i===903?1:0,isLava=i=>lavaLevel(i)>0,lavaId=l=>l>=8?LAVA:l>=7?900:l>=5?901:l>=3?902:l>=1?903:0;
/* 0.53 anti-congelamento: a 0.52 montava a chave do cache de portais a CADA
   chamada (DIMS.join + Object.keys(ID) com 242 chaves) e isPortal e chamado
   via isSolid/isOpaque milhares de vezes ao remontar o chunk ao quebrar/
   colocar bloco -> tela congelava a cada acao. Agora: tabela Uint8Array
   reconstruida SO quando dimensoes/ids mudam (invalidacao explicita em
   registerDimensions/resetDimensions/fim do loadData), isPortal = 1 leitura. */
let _portalIds=new Set(),_portalFrameIds=new Set(),_portalAxis={},_portalTab=new Uint8Array(1024),_portalDirty=true;
function portalIdsInvalidate(){_portalDirty=true}
const portalIdSet=()=>{if(_portalDirty){_portalDirty=false;_portalIds=new Set();_portalFrameIds=new Set();_portalAxis={};_portalTab.fill(0);
  for(const d of DIMS)for(const q of (typeof DIMDEF!=='undefined'&&DIMDEF[d]||{}).portals||[]){
   if(ID[q.frameBlock])_portalFrameIds.add(ID[q.frameBlock]);
   if(ID[q.portalBlock]){_portalIds.add(ID[q.portalBlock]);_portalTab[ID[q.portalBlock]]=1;_portalAxis[ID[q.portalBlock]]=[1,0]}
   if(ID[q.portalBlock+'_z']){_portalIds.add(ID[q.portalBlock+'_z']);_portalTab[ID[q.portalBlock+'_z']]=1;_portalAxis[ID[q.portalBlock+'_z']]=[0,1]}}
  if(ID.nether_portal)_portalTab[ID.nether_portal]=1;
  if(ID.nether_portal_z)_portalTab[ID.nether_portal_z]=1}
 return _portalIds}; /* bloco de portal de qualquer dimensao atravessa */
const isPortal=i=>{if(!i)return false;if(_portalDirty)portalIdSet();return i<1024&&_portalTab[i]===1},isFire=i=>!!i&&i===ID.fire;
const isSolid=i=>i!==AIR&&i!==TORCH&&!isTorchW(i)&&!isBtn(i)&&!isWater(i)&&!isPlant(i)&&!isLava(i)&&!isPortal(i)&&!isFire(i);
const isOpaque=i=>isSolid(i)&&!isShape(i)&&!CTRANS[i];
const lightBlock=i=>isOpaque(i)||isSlab(i)||isStair(i)||isDoor(i)||(isTrap(i)&&!tOpen(i));
const emit=i=>i===TORCH||isTorchW(i)?14:isLit(i)?13:CLIGHT[i];
const nameOf=id=>NAMES[bs(id)]||'';

const atlas=document.createElement('canvas');atlas.width=128;atlas.height=1024; // 8 colunas x 64 linhas = 512 quadros (0.34); UV v continua pixel/128, quem escala e o vs do shader
function mkChecker(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),q=8;for(let y=0;y<h;y+=q)for(let x=0;x<w;x+=q){g.fillStyle=((x+y)/q)%2?'#000':'#f800f8';g.fillRect(x,y,q,q)}return c}
/* quadros do motor: nuvem/sol/lua/fogo/fumaça/estrela (30-35) e rachaduras (40-49) até chegar textures/environment */
(function(){const g=atlas.getContext('2d');let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
 const px=(t,x,y,c,a=1)=>{g.globalAlpha=a;g.fillStyle=c;g.fillRect((t%8)*16+x,(t/8|0)*16+y,1,1);g.globalAlpha=1};
 const fill=(t,[h,sa,l],v=7,a=1)=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++)px(t,x,y,`hsl(${h} ${sa}% ${l+(r()-.5)*v*2}%)`,a)};
 for(let s=0;s<10;s++)for(let k=0;k<(s+1)*10;k++){const x=r()*15|0,y=r()*16|0;px(40+s,x,y,'#000',.75);px(40+s,x+1,y,'#000',.75)}
 fill(30,[0,0,98],1,.82);fill(31,[52,100,74],8);fill(32,[215,18,82],6);fill(33,[32,100,55],14);fill(34,[0,0,36],10);fill(35,[0,0,96],2);
 const ck=mkChecker(16,16);for(const t of [8,11,12,13,14,15,18,29,50,53,54,55])g.drawImage(ck,(t%8)*16,(t/8|0)*16)})();
const FACE_TILES=(id,f)=>{ // f: 0+x 1-x 2+y 3-y 4+z 5-z
 if(GEO[id]!==undefined){const c=CB[id];return c?c.t[f]:8}
 const c=CB[id];if(c)return c.t[f];
 if(isWater(id))return 11;
 if(isFurn(id)){if(f===2||f===3)return 18;const front=[4,0,5,1][(id-30)%4];return f===front?(isLit(id)?14:13):15}
 if(isChest(id))return f===[4,0,5,1][id===CHEST?0:id-129]?29:50;
 if(id===TORCH||isTorchW(id))return 12;
 if(isDoor(id))return doorUp(id)?54:53;if(isTrap(id))return 55;if(isShape(id)||id===OTRAP||id===OBUTTON||id===OSTAIR)return 8};
const SHAPEICON=new Set([OFENCE,OSLAB,OSTAIR,OTRAP,OBUTTON]);
function iconShape(id){const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d'),T=(t,sx,sy,w,h,dx,dy)=>g.drawImage(atlas,(t%8)*16+sx,(t/8|0)*16+sy,w,h,dx,dy,w,h);
 if(id===OSLAB)T(8,0,8,16,8,0,8);else if(id===OSTAIR){T(8,0,8,16,8,0,8);T(8,8,0,8,8,8,0)}else if(id===OFENCE){T(8,2,0,3,16,2,0);T(8,11,0,3,16,11,0);T(8,5,3,6,3,5,3);T(8,5,9,6,3,5,9)}else if(id===OTRAP)T(55,0,0,16,16,0,0);else T(8,5,6,6,4,5,6);return c}
function isoIcon(id){const T0=FACE_TILES(id,2),TL=FACE_TILES(id,isFurn(id)||id===CHEST||CB[id]?4:4),TR=FACE_TILES(id,0);if(T0===undefined||TL===undefined)return null;
 const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
 const face=(t,m,poly,sh)=>{g.save();g.beginPath();poly.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.clip();g.setTransform(...m);g.drawImage(atlas,(t%8)*16,(t/8|0)*16,16,16,0,0,16.6,16.6);g.setTransform(1,0,0,1,0,0);if(sh){g.fillStyle='rgba(0,0,0,'+sh+')';g.fill()}g.restore()};
 face(T0,[14/16,7/16,-14/16,7/16,16,2],[[16,2],[30,9],[16,16],[2,9]],0);
 face(TL,[14/16,7/16,0,14/16,2,9],[[2,9],[16,16],[16,30],[2,23]],.22);
 face(TR===undefined?TL:TR,[14/16,-7/16,0,14/16,16,16],[[16,16],[30,9],[30,23],[16,30]],.38);return c}
function isoBoxIcon(id){const bx=(GEO[id]!==undefined&&GEO[id].boxes&&GEO[id].boxes.length?GEO[id].boxes:itemBoxes(id));if(!bx||!bx.length)return null;
 const t0=FACE_TILES(id,2),tl=FACE_TILES(id,4),tr=FACE_TILES(id,0);if(t0===undefined)return null;
 const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
 const P=(x,y,z)=>[16+14*(x-z),2+7*(x+z)+14*(1-y)];
 const face=(t,m,sx,sy,sw,sh,poly,sh2)=>{if(sw<=0||sh<=0)return;g.save();g.beginPath();poly.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.clip();g.setTransform(...m);g.drawImage(atlas,(t%8)*16+sx,(t/8|0)*16+sy,sw,sh,0,0,sw,sh);g.setTransform(1,0,0,1,0,0);if(sh2){g.fillStyle='rgba(0,0,0,'+sh2+')';g.fill()}g.restore()};
 const L=[...bx].sort((a,b)=>a[1]-b[1]||(a[0]+a[2])-(b[0]+b[2]));
 for(const [x0,y0,z0,x1,y1,z1] of L){const w=(x1-x0)*16,d=(z1-z0)*16,h=(y1-y0)*16;
  let o=P(x0,y1,z0);face(t0,[14/16,7/16,-14/16,7/16,o[0],o[1]],x0*16,z0*16,w,d,[P(x0,y1,z0),P(x1,y1,z0),P(x1,y1,z1),P(x0,y1,z1)],0);
  o=P(x0,y1,z1);face(tl,[14/16,7/16,0,14/16,o[0],o[1]],x0*16,(1-y1)*16,w,h,[P(x0,y1,z1),P(x1,y1,z1),P(x1,y0,z1),P(x0,y0,z1)],.22);
  o=P(x1,y1,z1);face(tr===undefined?tl:tr,[14/16,-7/16,0,14/16,o[0],o[1]],(1-z1)*16,(1-y1)*16,d,h,[P(x1,y1,z1),P(x1,y1,z0),P(x1,y0,z0),P(x1,y0,z1)],.38)}
 return c}
var extItem={}; /* textura de item por id (bloco com icon tambem) */
const iconCache={};function iconRaw(id){
 if(typeof ITEMGEO!=='undefined'&&ITEMGEO[id]){try{const q=geoIconCanvas(ITEMGEO[id].model,ITEMGEO[id].imgs);if(q)return q}catch(e){}} /* 0.35: item 3D isometrico */
 if(GEO[id]&&GEO[id].dyn){try{const q=geoIconCanvas(GEO[id].dyn.base.model,GEO[id].dyn.base.imgs);if(q)return q}catch(e){}} /* 0.35: bloco dinamico isometrico */
 if(extItem[id])return itemIcon(id); /* 0.33: bloco com icon/item_texture usa a textura de item no slot (antes de iso/shape/planta) */
if(DBL[id]){/* planta alta no slot: so a textura da metade de cima (top) */
  const c=document.createElement('canvas');c.width=c.height=16;const tt=FACE_TILES(DBL[id],0);
  if(tt!==undefined)c.getContext('2d').drawImage(atlas,(tt%8)*16,(tt/8|0)*16,16,16,0,0,16,16);return c}
if((SHAPEICON.has(id)||GEO[id]!==undefined)&&!isDoor(id)){try{const q=isoBoxIcon(id);if(q)return q}catch(e){}}if(SHAPEICON.has(id))return iconShape(id);if(!isSpr(id)&&!isShape(id)&&!isWater(id)&&id!==AIR&&!isDoor(id)&&!isTrap(id)){try{const q=isoIcon(id);if(q)return q}catch(e){}}const c=document.createElement('canvas');c.width=c.height=16;const t=FACE_TILES(id,isFurn(id)||id===CHEST||CB[id]?4:0);if(t!==undefined)c.getContext('2d').drawImage(atlas,(t%8)*16,(t/8|0)*16,16,16,0,0,16,16);return c}
/* icone de bloco em cache: reconstruir a hotbar nao refaz o desenho iso (limpo em texFinish) */
function icon(id){if(isItem(id))return itemIcon(id);const c0=iconCache[id]||(iconCache[id]=iconRaw(id));const c=document.createElement('canvas');c.width=c0.width;c.height=c0.height;c.getContext('2d').drawImage(c0,0,0);return c}

/* ---------- WebGL ---------- */
const _DESKTOP=/Electron|Windows NT|Macintosh|X11.*Linux/.test(navigator.userAgent||''); /* 0.124: no PC/Electron desynchronized rasga/pisca no compositor do Windows (DWM); no celular segue ligado */
const cv=$('#c'), gl=cv.getContext('webgl',{antialias:false,alpha:false,stencil:false,depth:true,powerPreference:'high-performance',desynchronized:!_DESKTOP}); /* alpha:false = compositor nao mistura a tela toda com a pagina (fill-rate no WebView) */
if(!gl)document.body.textContent='Seu navegador não tem WebGL.';
function shader(t,src){const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(s);return s}
/* dois programas: opaco SEM discard (early-Z/HSR das GPUs tile-based funciona)
   e cutout COM discard (folhas/vidro/plantas). So o passe de chunks opacos usa o opaco. */
function mkProg(cutout){const prog=gl.createProgram();
gl.attachShader(prog,shader(gl.VERTEX_SHADER,`attribute vec3 p;attribute vec2 t;attribute vec3 l;uniform mat4 m;uniform vec3 ov;uniform float day,br,vs;uniform vec3 tp[128];uniform vec2 aoRad,coff,camXZ;uniform vec4 aoBlk,aoLeaf,faceSh;uniform vec3 lightCfg;varying vec2 vt;varying vec3 col;varying float d,opq;
void main(){gl_Position=m*vec4(p,1.);vt=t;d=gl_Position.w;vt.y*=vs;float s=ov.x>.5?ov.y:floor(l.x/256.+.001)/255.;float b=ov.x>.5?ov.z:mod(l.x,256.)/255.;
float sl=pow(s,lightCfg.x)*day;float bl=pow(b,lightCfg.y);vec3 c=max(vec3(sl),vec3(1.15,.92,.66)*bl);float af=floor(l.z/8.+.001);float lz0=l.z-af*8.;float oq=floor(lz0/4.+.001);opq=oq;float sh=lz0-oq*4.;float ti1=mod(l.y,128.);float ti2=mod(floor(l.y/128.+.001),128.);float mx=floor(l.y/16384.+.001)/31.;if(af>.5){float cd=floor(sh*16.+.5);float oo=mod(cd,4.);float lf=floor(mod(cd,8.)/4.);float fi=floor(cd/8.);float fs=fi<.5?faceSh.x:fi<1.5?faceSh.y:fi<2.5?faceSh.z:faceSh.w;float ao=lf>.5?(oo<.5?aoLeaf.x:oo<1.5?aoLeaf.y:oo<2.5?aoLeaf.z:aoLeaf.w):(oo<.5?aoBlk.x:oo<1.5?aoBlk.y:oo<2.5?aoBlk.z:aoBlk.w);float dd=max(abs(p.x+coff.x-camXZ.x),abs(p.z+coff.y-camXZ.y));float f=aoRad.y<=0.?0.:1.-smoothstep(aoRad.x,aoRad.y,dd);sh=fs*mix(1.,ao,f);}col=min(vec3(1.),c+br*(1.-c)*.6*(.15+.85*day)+lightCfg.z*(.1+.9*day))*sh; /* 0.118 piso/brilho caem junto com a noite */if(ti1>.5)col*=mix(tp[int(ti1)],tp[int(ti2)],mx);}`));
gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec2 vt;varying vec3 col;varying float d,opq;uniform sampler2D s,gt;uniform vec3 fog,tint;uniform float far,al,gk,fogA;uniform vec4 gv;
void main(){vec4 c=texture2D(s,vt);${cutout?'if(opq<.5&&c.a<.1)discard;':''}float f=clamp((d-far*.65)/(far*.35),0.,1.);vec3 o=mix(c.rgb*col*tint,fog,f);if(gv.x>.5){vec2 gu=vt*gv.yz+vec2(gv.w,gv.w*.4);o+=texture2D(gt,gu).rgb*gk*c.a*(1.-f);}gl_FragColor=vec4(o,(opq>.5?1.:c.a*(1.-f*fogA))*al);}`));
gl.linkProgram(prog);
const A={p:gl.getAttribLocation(prog,'p'),t:gl.getAttribLocation(prog,'t'),l:gl.getAttribLocation(prog,'l')};
const U={};for(const n of ['m','ov','day','br','fog','far','s','tint','vs','tp','al','gt','gv','gk','aoRad','coff','camXZ','aoBlk','aoLeaf','faceSh','lightCfg','fogA'])U[n]=gl.getUniformLocation(prog,n);
return {prog,A,U}}
const PROG=mkProg(true),PROG_OPQ=mkProg(false);
const A={...PROG.A},U={...PROG.U};
function useOpq(on){const P=on?PROG_OPQ:PROG;gl.useProgram(P.prog);Object.assign(A,P.A);Object.assign(U,P.U);
 for(const a in A)gl.enableVertexAttribArray(A[a]);
 gl.uniform1i(U.s,0);gl.uniform1i(U.gt,1);gl.uniform4f(U.gv,0,0,0,0);gl.uniform1f(U.gk,.8);gl.uniform1f(U.al,1);gl.uniform1f(U.vs,.125);gl.uniform2f(U.aoRad,0,0);gl.uniform2f(U.coff,0,0);gl.uniform2f(U.camXZ,0,0);applyShadowUniforms()}
function applyShadowUniforms(){gl.uniform4f(U.aoBlk,...SH.ao.niveisBloco);gl.uniform4f(U.aoLeaf,...SH.ao.niveisFolha);gl.uniform4f(U.faceSh,SH.faces.baixo,SH.faces.ladosX,SH.faces.ladosZ,SH.faces.topo);gl.uniform3f(U.lightCfg,SH.luz.curvaCeu,SH.luz.curvaBloco,SH.luz.piso);gl.uniform1f(U.fogA,SH.nevoa.alphaAguaNaNevoa)}
useOpq(false);gl.uniform3f(U.tint,1,1,1);
const aoRadFor=r=>r>=99?[1e4,10016]:r<=0?[0,0]:[(r+1)*16,(r+1+SH.ao.fadeChunks)*16]; /* dentro: AO cheio; fade de 1 chunk; fora: sem AO (sem remesh) */
function texture(img,tex){tex=tex||gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return tex}
const atlasTex=texture(atlas);
let bgTex=null,bgStarTex=null;{const im=new Image();im.onload=()=>{bgTex=texture(im)};im.src='img/background.png';const im2=new Image();im2.onload=()=>{bgStarTex=texture(im2)};im2.src='textures/ui/starblock/background.png'} /* 0.80: fundo STAR BLOCK = background.png do pack dele, so na tela inicial */
const bgQuad=mesh(new Float32Array([-1,1,0,0,0,1,0,129,-1,-1,0,0,1,1,0,129,1,-1,0,1,1,1,0,129,-1,1,0,0,0,1,0,129,1,-1,0,1,1,1,0,129,1,1,0,1,0,1,0,129]));
/* warm-up: compila/link os 2 programas e sobe o atlas AGORA (loading), nao no primeiro frame do mundo */
try{gl.viewport(0,0,1,1);for(const on of [true,false]){useOpq(on);gl.uniformMatrix4fv(U.m,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));gl.uniform3f(U.ov,1,1,0);gl.bindTexture(gl.TEXTURE_2D,atlasTex);draw(bgQuad)}useOpq(false)}catch{}
function drawBg(tex){gl.disable(gl.DEPTH_TEST);gl.uniformMatrix4fv(U.m,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
 gl.uniform3f(U.ov,1,1,0);gl.uniform1f(U.day,1);gl.uniform1f(U.br,0);gl.uniform1f(U.far,1e4);gl.uniform3f(U.fog,0,0,0);gl.uniform3f(U.tint,1,1,1);
 const bt=tex||bgTex;if(bt){gl.bindTexture(gl.TEXTURE_2D,bt);draw(bgQuad)}gl.enable(gl.DEPTH_TEST)}
{const bt=gl.bindTexture.bind(gl);gl.bindTexture=(a,t)=>{bt(a,t);gl.uniform1f(U.vs,t===atlasTex?.125:1)}}
function mesh(data,old){const m=old||{buf:gl.createBuffer()};gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);gl.bufferData(gl.ARRAY_BUFFER,data instanceof Float32Array?data:new Float32Array(data),gl.STATIC_DRAW);m.n=data.length/8;return m}

/* ---------- glint (brilho de item encantado) ---------- */
const gtex=gl.createTexture();let G_ON=false,GLINT_CV=null;
function glintDefault(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),im=g.createImageData(64,64);let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;
 const nz=[];for(let i=0;i<64*64;i++)nz.push(r());
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){const a=(x+y*.6)/64*Math.PI*2*3,v=Math.pow(.5+.5*Math.sin(a+nz[(y*64+x)]*1.2),3)*(.55+.45*nz[((y*7)%64)*64+((x*5)%64)]);const i=(y*64+x)*4;im.data[i]=Math.min(255,60+v*150);im.data[i+1]=Math.min(255,15+v*60);im.data[i+2]=Math.min(255,90+v*200);im.data[i+3]=255}
 g.putImageData(im,0,0);return c}
function setGlintImg(src){const p2=n=>Math.max(16,Math.min(256,1<<Math.round(Math.log2(Math.max(1,n)))));const c=document.createElement('canvas');c.width=p2(src.width);c.height=p2(src.height);const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(src,0,0,c.width,c.height);GLINT_CV=c;
 const P=WebGLRenderingContext.prototype.bindTexture;gl.activeTexture(gl.TEXTURE1);P.call(gl,gl.TEXTURE_2D,gtex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.activeTexture(gl.TEXTURE0);
 try{document.documentElement.style.setProperty('--gimg','url('+c.toDataURL()+')')}catch{}}
setGlintImg(glintDefault());
(async()=>{for(const f of ['textures/misc/enchanted_item_glint.png','textures/misc/enchanted_glint_item.png','textures/enchanted_item_glint.png','textures/enchanted_glint_item.png','textures/items/enchanted_item_glint.png']){try{setGlintImg(await loadImg(f));return}catch{}}})();
function applyGlint(){const R=document.documentElement.style;R.setProperty('--gs',String(Math.max(0,Math.min(1,cfg.gstr??.8))));const sp=Math.max(0,cfg.gsp??1);R.setProperty('--gd',(sp>0?3/sp:3)+'s');R.setProperty('--gp',sp>0?'running':'paused');document.body.classList.toggle('noglint',cfg.gon===false)}
function gOn(on,tex){if(!on||cfg.gon===false){if(G_ON){gl.uniform4f(U.gv,0,0,0,0);G_ON=false}return}const a=!tex||tex===atlasTex;gl.uniform4f(U.gv,1,a?4:.5,a?16:.5,(performance.now()/3000*(cfg.gsp??1))%1);gl.uniform1f(U.gk,cfg.gstr??.8);G_ON=true}
function gdraw(m,on,tex){gOn(on,tex);draw(m);if(G_ON)gOn(false)}
function draw(m){if(!m||!m.n)return;gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);gl.vertexAttribPointer(A.p,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(A.t,2,gl.FLOAT,false,32,12);gl.vertexAttribPointer(A.l,3,gl.FLOAT,false,32,20);gl.drawArrays(gl.TRIANGLES,0,m.n)}
const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const T=(x,y,z)=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]), S=s=>new Float32Array([s,0,0,0,0,s,0,0,0,0,s,0,0,0,0,1]);
const RX=a=>{const c=Math.cos(a),s=Math.sin(a);return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1])};
const RY=a=>{const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1])};
const persp=(fov,asp,n,f)=>{const t=1/Math.tan(fov/2);return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])};
const chain=(...m)=>m.reduce(mul);
const RZ=a=>{const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1])};

/* geometria de uma face: cantos em ordem (sup-esq, sup-dir, inf-dir, inf-esq) vistos de fora */
const FACES=[
 {d:[1,0,0],s:.78,c:[[1,1,1],[1,1,0],[1,0,0],[1,0,1]]},{d:[-1,0,0],s:.78,c:[[0,1,0],[0,1,1],[0,0,1],[0,0,0]]},
 {d:[0,1,0],s:1,c:[[0,1,0],[1,1,0],[1,1,1],[0,1,1]]},{d:[0,-1,0],s:.62,c:[[0,0,1],[1,0,1],[1,0,0],[0,0,0]]} /* winding: normal pra baixo (antes +y, face de baixo sumia com cull) */,
 {d:[0,0,1],s:.88,c:[[0,1,1],[1,1,1],[1,0,1],[0,0,1]]},{d:[0,0,-1],s:.88,c:[[1,1,0],[0,1,0],[0,0,0],[1,0,0]]}];
/* EagleGL: teste de frustum por chunk (AABB contra os 6 planos da câmera) */
function inFrustum(vp,x,z){const mg=typeof GEO_BIG_R!=='undefined'?GEO_BIG_R:0;x-=mg;z-=mg;const x1=x+CS+2*mg,z1=z+CS+2*mg; /* margem pro modelo que sai do chunk */for(let p=0;p<6;p++){const s=p>>1?-1:1,r=p>>1===0?0:p>>1===1?1:2,sg=p&1?-1:1;let out=true;for(let i=0;i<8;i++){const X=i&1?x1:x,Y=i&2?H:0,Z=i&4?z1:z,w=vp[3]*X+vp[7]*Y+vp[11]*Z+vp[15],c=vp[r]*X+vp[4+r]*Y+vp[8+r]*Z+vp[12+r];if(sg*c>=-w){out=false;break}}if(out)return false}return true}
const packL=(sky,blk)=>Math.round(Math.max(0,Math.min(1,sky))*255)*256+Math.round(Math.max(0,Math.min(1,blk))*255); /* luz do ceu+bloco num float so (1/255, invisivel), libera l.y pro tint de 2 biomas */
function quad(out,pts,u0,v0,u1,v1,sky,blk,sh,tp=0){const uv=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],pl=packL(sky,blk);for(const i of [0,3,2,0,2,1])out.push(...pts[i],...uv[i],pl,tp,sh)}

/* ---------- boneco (formato de skin 64x64) ---------- */
function defaultSkin(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
 const box=(u,v,w,h,d,col)=>{g.fillStyle=col;g.fillRect(u+d,v,w*2,d);g.fillRect(u,v+d,2*(w+d),h)};
 box(0,0,8,8,8,'#e0ac7e');g.fillStyle='#7a2e1d';g.fillRect(8,0,8,8);g.fillRect(0,8,32,2);g.fillRect(24,8,8,7);
 g.fillStyle='#fff';g.fillRect(9,12,2,1);g.fillRect(13,12,2,1);g.fillStyle='#2f7d46';g.fillRect(10,12,1,1);g.fillRect(13,12,1,1);g.fillStyle='#9a5a45';g.fillRect(11,14,2,1);
 box(16,16,8,12,4,'#e08a1e');for(const [u,v] of [[40,16],[32,48]]){box(u,v,4,12,4,'#e08a1e');g.fillStyle='#e0ac7e';g.fillRect(u,v+12,16,4)}
 for(const [u,v] of [[0,16],[16,48]]){box(u,v,4,12,4,'#35424f');g.fillStyle='#222';g.fillRect(u,v+13,16,3)}return c}
const loadImg=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
function normalizeSkin(img){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.drawImage(img,0,0);
 if(img.height===32){const copy=(sx,sy,w,h,dx,dy)=>{g.save();g.translate(dx+w,dy);g.scale(-1,1);g.drawImage(img,sx,sy,w,h,0,0,w,h);g.restore()};
  for(const [sx,dx] of [[0,16],[40,32]]){copy(sx+4,16,4,4,dx+4,48);copy(sx+8,16,4,4,dx+8,48);copy(sx,20,4,12,dx+8,52);copy(sx+4,20,4,12,dx+4,52);copy(sx+8,20,4,12,dx,52);copy(sx+12,20,4,12,dx+12,52)}}
 return c}
function skinBox(u,v,w,h,d,ox,oy,oz,g=0,tw=64,th=64){ // origem = canto mínimo em pixels
 const W=w+2*g,H=h+2*g,D=d+2*g,out=[];
 const R=[[u+d+w,v+d,d,h],[u,v+d,d,h],[u+d,v,w,d],[u+d+w,v,w,d],[u+d,v+d,w,h],[u+2*d+w,v+d,w,h]];
 FACES.forEach((f,i)=>{const [x,y,rw,rh]=R[i];quad(out,f.c.map(c=>[ox-g+c[0]*W,oy-g+c[1]*H,oz-g+c[2]*D]),(x+.02)/tw,(y+.02)/th,(x+rw-.02)/tw,(y+rh-.02)/th,1,0,f.s)});return out}
const modelCache={};
function model(slim){const k=slim?'s':'w';if(modelCache[k])return modelCache[k];const a=slim?3:4;
 const part=(px,py,u,v,ou,ov,w,h,d,ox,oy,oz,g)=>({px,py,mesh:mesh([...skinBox(u,v,w,h,d,ox,oy,oz),...skinBox(ou,ov,w,h,d,ox,oy,oz,g)])});
 return modelCache[k]={head:part(0,24,0,0,32,0,8,8,8,-4,0,-4,.5),body:part(0,24,16,16,16,32,8,12,4,-4,-12,-2,.25),
  rarm:part(-5,22,40,16,40,32,a,12,4,1-a,-10,-2,.25),larm:part(5,22,32,48,48,48,a,12,4,-1,-10,-2,.25),
  rleg:part(-2,12,0,16,0,32,4,12,4,-2,-12,-2,.25),lleg:part(2,12,16,48,0,48,4,12,4,-2,-12,-2,.25),
  cape:mesh(skinBox(0,0,10,16,1,-5,-16,0,0,64,32))}}
/* 0.49 elitra fiel ao skinview3d (ElytraObject do html dele): caixa
   12x22x4 com UV de caixa 10x20x2 em (22,0) da textura 64x32 (inflate 1
   no skinBox = geometria 12x22x4, UV intacto), mesh centrada em
   (-5,-10,-1) dentro do grupo da asa; direita espelhada no X com
   winding invertido (espelhar com escala viraria o cull). Dobrada, as
   duas asas se sobrepoem nas costas (grupos em x=+-5); a 0.48 punha as
   asas pra fora do corpo e viravam placas gigantes abertas parado. */
const elytraWingGeo=skinBox(22,0,10,20,2,-10,-20,-2,1,64,32); /* 0.115 elitra EXATA skinview3d 3.4.2 (ElytraObject rodado de verdade): BoxGeometry(12,22,4) setCapeUVs(22,0,10,20,2), mesh esquerda pos(-5,-10,-1) => caixa x-11..1 y-21..1 z-3..1 no grupo da asa (skinBox inflate 1 = 12x22x4, UV intacto); direita espelhada = scale.x=-1 pos(5,-10,-1) */
const mirrorXGeo=geo=>{const o=[];for(let i=0;i<geo.length;i+=24){const v=[geo.slice(i,i+8),geo.slice(i+8,i+16),geo.slice(i+16,i+24)];for(const q of [v[0],v[2],v[1]]){q[0]=-q[0];o.push(...q)}}return o};
const elytraWingL=mesh(elytraWingGeo),elytraWingR=mesh(mirrorXGeo(elytraWingGeo));
let elytraTex=null,elytraTexTry=false;
function getElytraTex(){if(elytraTex||elytraTexTry)return elytraTex;elytraTexTry=true;
 loadImg(texSrc('textures/models/armor/elytra')).then(img=>{elytraTex=texture(img)}).catch(()=>{});return null} /* 0.108: UV exato skinview3d, face vazia fica vazia/transparente, sem preencher */
const isElytraId=id=>typeof ID!=='undefined'&&id&&(id===ID.elytra||id===ID.broken_elytra);
/* 0.50 escudo real: placa 12x22x1 + cabo 2x6x6, UV entity shield_base 64x64 */
const shieldMesh=mesh([...skinBox(0,0,12,22,1,-6,-11,-2,0,64,64),...skinBox(24,0,2,6,6,-1,-3,-7,0,64,64)]);
let shieldTex=null,shieldTexTry=false;
function shieldFallbackTex(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
 g.fillStyle='#6b4a2b';g.fillRect(0,0,64,64);
 const plate=(x,y,w,h)=>{g.fillStyle='#8a8b8d';g.fillRect(x,y,w,h);g.fillStyle='#7a5a33';g.fillRect(x+1,y+1,w-2,h-2);
  g.fillStyle='#8a6538';for(let i=2;i<w-2;i+=3)g.fillRect(x+i,y+1,1,h-2);
  g.fillStyle='#5d4023';for(let i=3;i<w-2;i+=3)g.fillRect(x+i,y+1,1,h-2);
  g.fillStyle='#9a9b9d';for(const ry of [3,9,15]){g.fillRect(x+2,y+ry,1,1);g.fillRect(x+w-3,y+ry,1,1)}};
 plate(1,1,12,22);plate(14,1,12,22);plate(1,24,1,22);plate(27,24,12,22);
 g.fillStyle='#4a4a4d';g.fillRect(24,0,16,12);g.fillStyle='#6b4a2b';g.fillRect(26,2,12,8);
 return c}
function getShieldTex(){if(shieldTex||shieldTexTry)return shieldTex;shieldTexTry=true;
 loadImg(texSrc('textures/entity/shield_base_nopattern')) /* madeira+borda ferro igual Bedrock/prints; shield_base Java e branco pra estandarte */.then(img=>{shieldTex=texture(img)}).catch(()=>{shieldTex=texture(shieldFallbackTex())});return null}
const isShieldId=id=>typeof ID!=='undefined'&&id&&id===ID.shield;
/* ---------- armadura vestida (0.37: modelo identico ao player) ----------
   Mesmo modelo do boneco (cabeca/tronco/bracos/pernas, UV de skin.png
   64x64 ou 64x32), so com inflate maior que a layer do player, igual ao
   Minecraft de verdade (HumanoidArmor): capacete 1, peitoral 1.01,
   bracos 1, cinto da calca 0.51, pernas da calca 0.5, botas 1. A layer
   da skin e 0.5 na cabeca e 0.25 no resto, entao a armadura passa por
   cima sem z-fight e o transparente mostra a skin.
   Pecas separadas: capacete=cabeca+chapeu, peitoral=tronco+bracos,
   calca=cinto (tronco) + pernas, botas=pernas. Quem decide onde a peca
   cobre e a transparencia da textura (igual vanilla: calca e bota sao a
   perna inteira, a bota inflate 1 cobre o pe por cima da calca 0.5).
   Textura da peca: armor.skin (skin.png da peca/conjunto) OU camadas
   _1/_2 64x32 de textures/models/armor/<material> convertidas pra layout
   skin (braco/perna esquerdos espelhados). Modelo .json so veste se o
   pack pedir armor.layout:"model" ou nao tiver textura nenhuma. */
const armorModelCache={};
function armorModel(slim){const k=slim?'s':'w';if(armorModelCache[k])return armorModelCache[k];
 const a=slim?3:4,part=(u,v,w,h,d,ox,oy,oz,g)=>mesh(skinBox(u,v,w,h,d,ox,oy,oz,g));
 return armorModelCache[k]={
  head:part(0,0,8,8,8,-4,0,-4,1),hat:part(32,0,8,8,8,-4,0,-4,1), /* 0.58: capacete sobe 2px de volta (pedido dele, desfaz a 0.57) */
  body:part(16,16,8,12,4,-4,-12,-2,1.01),
  rarm:part(40,16,a,12,4,1-a,-10,-2,1),larm:part(32,48,a,12,4,-1,-10,-2,1),
  belt:part(16,16,8,12,4,-4,-12,-2,.51),
  rleg:part(0,16,4,12,4,-2,-12,-2,.5),lleg:part(16,48,4,12,4,-2,-12,-2,.5),
  rboot:part(0,16,4,12,4,-2,-12,-2,1),lboot:part(16,48,4,12,4,-2,-12,-2,1)}}
const armorTexCache={};
function armorLayerPath(id){const A=ARMOR[id];if(!A)return null;
 const layer=A.s===2?'_2':'_1';
 if(A.tex){let t=A.tex.replace(/\.png$/i,'');if(/_[12]$/.test(t))t=t.slice(0,-2);return t+layer}
 if(A.mat)return 'textures/models/armor/'+A.mat+layer;
 return null}
/* camada _1/_2 (64x32) -> canvas skin 64x64 da peca: copia as regioes da
   peca e espelha braco/perna direitos pros esquerdos (layout moderno). */
function armorLayerToSkin(img,slot){
 const lay=document.createElement('canvas');lay.width=64;lay.height=32;
 const lg=lay.getContext('2d');lg.imageSmoothingEnabled=false;
 const sh=img.width>=img.height*1.5?img.height:img.height/2; /* quadrada: metade de cima */
 lg.drawImage(img,0,0,img.width,sh,0,0,64,32);
 const c=document.createElement('canvas');c.width=c.height=64;
 const g=c.getContext('2d');g.imageSmoothingEnabled=false;
 const cp=(sx,sy,w,h,dx,dy)=>g.drawImage(lay,sx,sy,w,h,dx,dy,w,h);
 const mirror=(sx,sy,w,h,d,dx,dy)=>{ /* caixa direita -> esquerda espelhada */
  const seg=(ox,oy,sw,sh2,tx,ty)=>{g.save();g.translate(tx+sw,ty);g.scale(-1,1);
   g.drawImage(lay,sx+ox,sy+oy,sw,sh2,0,0,sw,sh2);g.restore()};
  seg(d,0,w,d,dx+d,dy);seg(d+w,0,w,d,dx+d+w,dy);
  seg(0,d,d,h,dx+w+d,dy+d);seg(d,d,w,h,dx+d,dy+d);
  seg(d+w,d,d,h,dx,dy+d);seg(2*d+w,d,w,h,dx+2*d+w,dy+d)};
 if(slot===0)cp(0,0,32,16,0,0); /* capacete: cabeca */
 else if(slot===1){cp(16,16,24,16,16,16);cp(40,16,16,16,40,16);mirror(40,16,4,12,4,32,48)}
 else if(slot===2){cp(16,16,24,16,16,16);cp(0,16,16,16,0,16);mirror(0,16,4,12,4,16,48)}
 else{cp(0,16,16,16,0,16);mirror(0,16,4,12,4,16,48)} /* botas: pernas */
 return c}
function armorTex(id){ /* textura GL skin 64x64 da peca; null enquanto carrega */
 if(armorTexCache[id]!==undefined)return armorTexCache[id];
 armorTexCache[id]=null;
 const A=ARMOR[id];if(!A)return null;
 const fallback=()=>{ /* sem textura: icone do item tingindo as partes, opaco */
  const c=document.createElement('canvas');c.width=c.height=64;
  const g=c.getContext('2d');g.imageSmoothingEnabled=false;
  const src=extItem[id];
  if(src){try{const t=document.createElement('canvas');t.width=t.height=1;const tg=t.getContext('2d');
    tg.drawImage(src,0,0,1,1);const d=tg.getImageData(0,0,1,1).data;
    g.fillStyle=`rgb(${d[0]},${d[1]},${d[2]})`}catch{g.fillStyle='#8a8f96'}
   g.fillRect(0,0,64,64);
   for(let y=0;y<64;y+=16)for(let x=0;x<64;x+=16)g.drawImage(src,x,y,16,16);
   g.fillStyle='rgba(0,0,0,.18)';g.fillRect(0,44,64,20)}
  else{g.fillStyle='#8a8f96';g.fillRect(0,0,64,64)}
  armorTexCache[id]=texture(c)};
 if(A.skin){loadImg(texSrc(A.skin.replace(/\.png$/i,''))).then(img=>{
   if(img.width>=32&&img.height>=16){
    const c=document.createElement('canvas');c.width=c.height=64;
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;
    g.drawImage(img,0,0,img.width,img.height,0,0,64,img.height>=img.width?64:32);
    armorTexCache[id]=texture(normalizeSkin(c))}
   else fallback()}).catch(fallback);return null}
 const path=armorLayerPath(id);
 if(!path){fallback();return armorTexCache[id]}
 loadImg(texSrc(path)).then(img=>{
  if(img.width>=32&&img.height>=16)armorTexCache[id]=texture(armorLayerToSkin(img,A.s));
  else fallback()}).catch(fallback);
 return null}
function drawArmorParts(an,m,upper,legs,rrot,lrot,headMat){
 const ids=an.armor;if(!ids||!ids.some(Boolean))return;
 const AM=armorModel(m===model(true));
 const put=(mat,mesh_)=>{gl.uniformMatrix4fv(U.m,false,mat);draw(mesh_)};
 /* modelo .json preso as partes (0.36): so quando o pack pede layout
    "model" ou a peca nao tem textura skin/camada nenhuma */
 const around=(from,px,py,rot)=>chain(from,T(px,py,0),...rot,T(-px,-py,0));
 const mats={head:chain(headMat,T(0,-24,0)),torso:upper,waist:upper, /* 0.58: capacete geo tambem sobe 2px de volta */
  rarm:around(upper,m.rarm.px,m.rarm.py,rrot),larm:around(upper,m.larm.px,m.larm.py,lrot),
  rleg:around(legs,m.rleg.px,m.rleg.py,an._legR||[]),lleg:around(legs,m.lleg.px,m.lleg.py,an._legL||[])};
 const geo=id=>{const A=ARMOR[id];
  if(!A||A.layout==='skin')return false;
  if(A.layout!=='model'&&(A.skin||A.mat||A.tex))return false;
  return typeof drawArmorGeo==='function'&&drawArmorGeo(id,mats)};
 /* capacete: cabeca + chapeu (segunda camada da skin) */
 if(ids[0]&&!geo(ids[0])){const t=armorTex(ids[0]);
  if(t){gl.bindTexture(gl.TEXTURE_2D,t);put(headMat,AM.head);put(headMat,AM.hat)}}
 /* peitoral: tronco + bracos */
 if(ids[1]&&!isElytraId(ids[1])&&!geo(ids[1])){const t=armorTex(ids[1]);
  if(t){gl.bindTexture(gl.TEXTURE_2D,t);
   put(chain(upper,T(0,24,0)),AM.body);
   put(chain(upper,T(m.rarm.px,m.rarm.py,0),...rrot),AM.rarm);
   put(chain(upper,T(m.larm.px,m.larm.py,0),...lrot),AM.larm)}}
 /* calca: cinto + pernas (inflate 0.5, por baixo da bota) */
 if(ids[2]&&!geo(ids[2])){const t=armorTex(ids[2]);
  if(t){gl.bindTexture(gl.TEXTURE_2D,t);
   put(chain(upper,T(0,24,0)),AM.belt);
   put(chain(legs,T(m.rleg.px,m.rleg.py,0),...an._legR),AM.rleg);
   put(chain(legs,T(m.lleg.px,m.lleg.py,0),...an._legL),AM.lleg)}}
 /* botas: pernas inflate 1, cobrem o pe por cima da calca */
 if(ids[3]&&!geo(ids[3])){const t=armorTex(ids[3]);
  if(t){gl.bindTexture(gl.TEXTURE_2D,t);
   put(chain(legs,T(m.rleg.px,m.rleg.py,0),...an._legR),AM.rboot);
   put(chain(legs,T(m.lleg.px,m.lleg.py,0),...an._legL),AM.lboot)}}}
const defSkinCanvas=defaultSkin();
function makeLook(){return {tex:texture(defSkinCanvas),cape:null,slim:false}}
const validPng=s=>typeof s==='string'&&s.startsWith('data:image/png;base64,')&&s.length<150000;
let myAv=null;const faceURL=src=>{try{const c=document.createElement('canvas');c.width=c.height=36;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(src,8,8,8,8,2,2,32,32);g.drawImage(src,40,8,8,8,0,0,36,36);return c.toDataURL('image/png')}catch{return ''}}; /* 0.89: avatar pega a LAYER (camada externa 40,8) um pouco maior que o rosto, igual a cabeca no jogo (inflate) */
const myAvatar=()=>myAv||(myAv=faceURL(myLook.src||defSkinCanvas));
async function setLook(look,skin,cape,slim){look.slim=!!slim;
 let src=defSkinCanvas;if(validPng(skin))try{const i=await loadImg(skin);
  if(i.width>=64&&i.width%64===0&&(i.height===i.width||i.height===i.width/2)){ /* 0.98: skin HD/multiplo nao some mais: reduz pra 64 */
   if(i.width===64)src=normalizeSkin(i);else{const c=document.createElement('canvas');c.width=64;c.height=i.height===i.width?64:32;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(i,0,0,64,c.height);src=normalizeSkin(c)}} }catch{}
 texture(src,look.tex);look.src=src;if(look===myLook){myAv=null;if(typeof updateProfileCard==='function')updateProfileCard()}
 let ci=null;if(validPng(cape))try{const i=await loadImg(cape);
  if(i.width>=22&&i.height>=17){if(i.width===64&&i.height===32)ci=i;else{const c=document.createElement('canvas');c.width=64;c.height=32;const g2=c.getContext('2d');g2.imageSmoothingEnabled=false;g2.drawImage(i,0,0,64,32);ci=c}}}catch{} /* 1.0: capa HD ou fora de 64x32 normaliza, nao some (textura da capa dele na elitra) */
 look.cape=ci?texture(ci):null;look.capeElytra=null; /* 0.112: capa so na capa; elitra so a skin dela */
}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
/* cabeca e tronco como uma peca so: cabeca no maximo ~60 graus do tronco,
   tronco gira junto suave (exponencial, igual em qualquer FPS) olhando pro lado */
const HEAD_LIM=1.05;
function bodyTurn(e,headYaw,moving,dt,vx,vz){if(e.body===undefined)e.body=headYaw;
 /* 0.95 movimentacao do video (Bedrock): o tronco NAO pula pra direcao nova.
    Andando/de lado ele persegue a direcao do movimento com atraso (cabeca
    fica na mira, tronco vem atras virando), parado so vira quando a cabeca
    passa do limite, e tambem com atraso. turnRate alimenta a inclinacao
    nas curvas e o balanco lateral da capa. */
 let target=null;
 if(moving&&vx!==undefined&&Math.hypot(vx,vz)>.1){let rel=wrap(Math.atan2(vx,vz)-headYaw);if(Math.abs(rel)>Math.PI/2)rel=wrap(rel+Math.PI);
  target=headYaw+rel*.62;e.turning=false}
 else{const d=wrap(headYaw-e.body);if(Math.abs(d)>=HEAD_LIM-.01)e.turning=true;
  if(e.turning){target=headYaw;if(Math.abs(d)<.12)e.turning=false}}
 const prev=e.body;
 if(target!==null){const d=wrap(target-e.body),k=1-Math.exp(-Math.max(dt,0)*(moving?5.5:4.5));
  let step=d*k;const maxStep=4.5*Math.max(dt,0); /* teto de giro: virada brusca leva ~0.2s, igual Bedrock */
  if(Math.abs(step)>maxStep)step=Math.sign(step)*maxStep;e.body=wrap(e.body+step)}
 const rate=dt>0?wrap(e.body-prev)/dt:0;
 e.turnRate=(e.turnRate||0)+(rate-(e.turnRate||0))*(1-Math.exp(-Math.max(dt,0)*10))}
const SWING=.38; // duração do golpe em segundos
const swingAmount=e=>e.swingT<SWING?Math.sin(e.swingT/SWING*Math.PI):0; /* 0.87: golpe linear, sem easing */
/* movimento: lado/tras metade da velocidade (sem voo); voo 50% mais lento */
const moveScale=(f,s,fly)=>fly?[f,s]:[f<0?f*.5:f,s*.5];
const FLY_SPEED=5.395,FLY_RUN=10.79; /* metade do voo de antes */
const ampForSpeed=sp=>Math.min(.95,Math.max(0,sp)/3.9*.8); /* passos proporcionais: lado/tras 1.95->.4, andar 3.9->.8, correr 5->.95 */
/* 0.87: animacao seca igual Minecraft (ele: tirar as suaves, deixar pular,
   andar, correr e ir pros lados): frente/lado e amp direto da velocidade,
   sem suavizar; no ar (pulo) as pernas param, fase congela */
function animStep(e,vx,vz,yaw,dt,cap,fly,air,vy){const sy=Math.sin(yaw),cy=Math.cos(yaw),f=vx*sy+vz*cy,s=-vx*cy+vz*sy;
 /* 0.95: frente/lado e amplitude acompanham com atraso curto (arranca e para
    igual Bedrock, sem seco nem borracha); no ar guarda a pose de pulo */
 const k=1-Math.exp(-Math.max(dt,0)*14);
 e.mvF=(e.mvF||0)+(f-(e.mvF||0))*k;e.mvS=(e.mvS||0)+(s-(e.mvS||0))*k;
 const sp=Math.min(Math.hypot(vx,vz),cap===undefined?1e9:cap),ampT=sp>.1?(fly?.8:ampForSpeed(sp)):0;
 e.amp=(e.amp||0)+(ampT-(e.amp||0))*(1-Math.exp(-Math.max(dt,0)*(ampT>(e.amp||0)?10:7)));
 if(e.amp<.004&&ampT===0)e.amp=0;
 e.airA=(e.airA||0)+(((air&&!fly)?1:0)-(e.airA||0))*(1-Math.exp(-Math.max(dt,0)*9));
 /* 0.96 pulo vivo igual Bedrock/video (ele: pulando duro): subida, topo,
    queda e pouso amortecendo sao poses diferentes guiadas pela velocidade
    vertical real, nao uma pose binaria congelada no ar. Pouso vira mola
    curta (amassa e volta com leve overshoot), forca pelo impacto. */
 const inAir=!!(air&&!fly);
 if(inAir){e.airT=(e.airT||0)+dt;e.vyS=(e.vyS||0)+((vy||0)-(e.vyS||0))*(1-Math.exp(-Math.max(dt,0)*12));e.vyPrev=e.vyS;e.landA=0;e.landP=0}
 else{if(e._wasAir&&(e.airT||0)>.16){e.landA=Math.max(.3,Math.min(1,-(e.vyPrev||0)/13));e.landT=0}
  e.airT=0;e.vyS=0;
  if(e.landA>0){e.landT=(e.landT||0)+dt;e.landP=e.landA*Math.exp(-e.landT*6.5)*Math.cos(e.landT*13);if(e.landT>.65){e.landA=0;e.landP=0}}}
 e._wasAir=inAir;
 const riseT=inAir?Math.max(0,Math.min(1,(e.vyS||0)/8.6)):0,fallT=inAir?Math.max(0,Math.min(1,-(e.vyS||0)/11)):0;
 e.rise=(e.rise||0)+(riseT-(e.rise||0))*(1-Math.exp(-Math.max(dt,0)*10));
 e.fall=(e.fall||0)+(fallT-(e.fall||0))*(1-Math.exp(-Math.max(dt,0)*8));
 if(!air)e.phase=(e.phase||0)+dt*Math.min(sp,5.2)*1.9*(e.amp>.02?1:0);return{f,s,sp,ampT}}
/* capa: angulo guardado por player, sobe rapido e desce devagar ao parar (sem fisica nova) */
const capeAng=new Map();
const capeStep=(cur,target,dt)=>cur+(target-cur)*(1-Math.exp(-dt*(target>cur?8:2.8)));
function capeAngle(key,amp,run,dt,lat,turn,air,phase){ /* 0.99 capa EXATA skinview3d: grupo (0,24,-2), rotY pi, rotX das animacoes dele — idle/walk pi*0.06 (10.8 graus) com oscilacao sin*0.06 andando, run pi*0.3; sem rz/ry inventado */
 const a=Math.min(amp,.8),base=Math.PI*.06;
 const target=base+Math.sin((phase||0)*1.33)*.06*Math.min(1,a*1.4)+(run||0)*Math.min(1,a*1.4)*(Math.PI*.3-base);
 let st=capeAng.get(key);if(!st){if(capeAng.size>64)capeAng.clear();st={a:base,rz:0,ry:0};capeAng.set(key,st)}
 const d=dt>0?Math.min(dt,.1):1/60;
 st.a=capeStep(st.a,target,d);st.rz=0;st.ry=0;
 return st}
/* 0.97: abertura da elitra suave por player (agachar abre, planando abre tudo) */
const elyOpenSt=new Map();
function elyOpen(key,target,dt){let v=elyOpenSt.get(key);if(v===undefined){if(elyOpenSt.size>64)elyOpenSt.clear();v=target}
 const d=dt>0?Math.min(dt,.1):1/60;v+=(target-v)*(1-Math.exp(-d*7));if(Math.abs(target-v)<.002)v=target;elyOpenSt.set(key,v);return v}
/* ---------- emotes ---------- */
/* [id, nome (sem emoji), frase do chat]; NENHUM vem liberado: so por codigo redeem/admin na conta */
const EMOTES=[
 ['dancar','Dançar','Está dançando!'],['acenar','Acenar','Está dando tchau!'],['pular','Pular','Está pulando!'],['girar','Girar','Está girando!'],
 ['aplaudir','Aplaudir','Está aplaudindo!'],['coracao','Coração','Está fazendo coração!'],['soco','Soco','Está dando socos!'],['chute','Chute','Está dando chutes!'],
 ['correr','Correr','Está correndo!'],['agachar','Agachar','Está agachando!'],['deitar','Deitar','Está deitado!'], /* 0.117: Sentar fora dos botoes de emotes (fica so agachar olhando pra baixo) */
 ['flexao','Flexão','Está fazendo flexão!'],['rir','Rir','Está rindo!'],['chorar','Chorar','Está chorando!'],['zumbi','Zumbi','Está imitando um zumbi!'],
 ['robo','Robô','Está dançando como um robô!'],['dab','Dab','Está fazendo dab!'],['headspin','Headspin','Está girando de cabeça pra baixo!'],['vitoria','Vitória','Está comemorando a vitória!'],
 ['abraco','Abraço','Está dando um abraço!'],['magica','Mágica','Está fazendo mágica!'],['bateria','Bateria','Está tocando bateria!'],['guitarra','Guitarra','Está tocando guitarra!'],
 ['bananeira','Bananeira','Está fazendo bananeira!'],['nadar','Nadar','Está nadando!'],['voar','Voar','Está voando!'],['trend-hum-hum','Trend Hum Hum','Está fazendo hum hum!']];
const emoteIdx=id=>EMOTES.findIndex(e=>e[0]===id);
/* emotes da conta (users/{uid}/emotes no Firebase, via js/online.js); nenhum vem liberado.
   Cache local por uid pra nao piscar bloqueado ao abrir; sem conta, nenhum utilizavel. */
let ownedEmotes=new Set();
try{const c=store.get('emotesCache',null);if(c&&profile.uid&&c.uid===profile.uid&&Array.isArray(c.ids))ownedEmotes=new Set(c.ids)}catch(e){}
const emoteUnlocked=e=>!!(e&&ownedEmotes.has(e[0]));
function setOwnedEmotes(ids,uid){ownedEmotes=new Set(ids||[]);try{if(uid)store.set('emotesCache',{uid,ids:[...ownedEmotes]});else store.set('emotesCache',null)}catch(e){}
 if(typeof renderWardEmotes==='function')renderWardEmotes();if(typeof renderEmotePanel==='function')renderEmotePanel()}
/* poses portadas do html de emotes (mais animadas/fluidas): fn(t,p) escreve na pose alvo,
   unidades do modelo (32 = altura do player), rotacoes iguais as do html.
   Suavizacao: pose atual persegue o alvo com k=1-exp(-dt*16), igual ao html. */
const EP0=()=>({rootX:0,rootY:0,rootZ:0,rootRX:0,rootRY:0,rootRZ:0,scaleY:1,
 torsoRX:0,torsoRY:0,torsoRZ:0,headRX:0,headRY:0,headRZ:0,
 armLRX:0,armLRY:0,armLRZ:.06,armRRX:0,armRRY:0,armRRZ:-.06,
 legLRX:0,legLRZ:.02,legRRX:0,legRRZ:-.02});
const eS=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)},eL=(a,b,k)=>a+(b-a)*k;
const EMOTE_FN={
 dancar:(t,p)=>{var b=Math.sin(t*6);
   p.rootY=Math.abs(Math.sin(t*6))*2.4; p.torsoRZ=Math.sin(t*3)*0.16; p.torsoRY=Math.sin(t*3)*0.35;
   p.armLRZ=2.3+Math.sin(t*6)*0.7; p.armRRZ=-2.3+Math.sin(t*6+Math.PI)*0.7;
   p.armLRX=Math.sin(t*3)*0.5; p.armRRX=-Math.sin(t*3)*0.5;
   p.legLRX=Math.sin(t*6)*0.55; p.legRRX=-Math.sin(t*6)*0.55; p.headRZ=Math.sin(t*3)*0.22; p.headRY=Math.sin(t*1.5)*0.4;},
 acenar:(t,p)=>{p.armRRZ=-2.95+Math.sin(t*10)*0.38; p.armRRX=-0.15;
   p.armLRZ=0.15+Math.sin(t*2)*0.08; p.headRZ=-0.18; p.headRY=Math.sin(t*2)*0.15;
   p.rootY=Math.abs(Math.sin(t*5))*0.7; p.torsoRZ=Math.sin(t*5)*0.04;},
 pular:(t,p)=>{var air=Math.abs(Math.sin(t*4.2));
   p.rootY=air*8; p.scaleY=1-(1-air)*0.10;
   p.armLRZ=0.2+air*2.5; p.armRRZ=-0.2-air*2.5;
   p.legLRX=air*0.5; p.legRRX=-air*0.5; p.headRX=-air*0.25;},
 girar:(t,p)=>{p.rootRY=t*5.2; p.rootY=Math.abs(Math.sin(t*7))*1.6;
   p.armLRZ=1.45; p.armRRZ=-1.45; p.headRX=-0.15;
   p.legLRZ=0.18; p.legRRZ=-0.18;},
 aplaudir:(t,p)=>{var cl=Math.sin(t*11);
   p.armLRX=-1.35; p.armRRX=-1.35;
   p.armLRZ=-0.62-cl*0.34; p.armRRZ=0.62+cl*0.34;
   p.rootY=Math.abs(Math.sin(t*5.5))*1.1; p.headRZ=Math.sin(t*5.5)*0.12; p.torsoRX=0.12;},
 coracao:(t,p)=>{p.armLRZ=2.72+Math.sin(t*4)*0.1; p.armRRZ=-2.72-Math.sin(t*4)*0.1;
   p.armLRX=-0.25; p.armRRX=-0.25;
   p.rootY=Math.abs(Math.sin(t*4))*1.8; p.headRZ=Math.sin(t*2)*0.16; p.torsoRZ=Math.sin(t*2)*0.07;},
 soco:(t,p)=>{var a=Math.pow(Math.max(0,Math.sin(t*5)),0.6), b=Math.pow(Math.max(0,-Math.sin(t*5)),0.6);
   p.armRRX=-0.4-a*1.25; p.armLRX=-0.4-b*1.25;
   p.armRRZ=-0.25+a*0.2; p.armLRZ=0.25-b*0.2;
   p.torsoRY=(a-b)*0.55; p.torsoRX=0.22; p.headRY=(a-b)*0.3;
   p.legLRX=0.35; p.legRRX=-0.35; p.rootY=Math.abs(Math.sin(t*10))*0.5; p.rootZ=(a+b)*0.8;},
 chute:(t,p)=>{var a=Math.pow(Math.max(0,Math.sin(t*3.4)),0.7), b=Math.pow(Math.max(0,-Math.sin(t*3.4)),0.7);
   p.legRRX=-a*1.95; p.legLRX=-b*1.95;
   p.torsoRX=-0.28*(a+b); p.torsoRY=(a-b)*0.4;
   p.armLRX=a*0.9-b*0.4; p.armRRX=b*0.9-a*0.4;
   p.armLRZ=0.7; p.armRRZ=-0.7; p.rootY=(a+b)*1.6;},
 correr:(t,p)=>{var s=Math.sin(t*10);
   p.legLRX=s*1.05; p.legRRX=-s*1.05;
   p.armLRX=-s*1.0-0.3; p.armRRX=s*1.0-0.3;
   p.armLRZ=0.25; p.armRRZ=-0.25;
   p.torsoRX=0.38; p.headRX=-0.3; p.rootY=Math.abs(Math.cos(t*10))*1.7;},
 agachar:(t,p)=>{var d=(Math.sin(t*7)*0.5+0.5);
   p.rootY=-1.2-d*3.2; p.torsoRX=0.35+d*0.3; p.headRX=-0.35;
   p.armLRX=0.55; p.armRRX=0.55; p.legLRX=0.25; p.legRRX=0.25;
   },
 sentar:(t,p)=>{ /* MESMA animacao do espaco Emotes (ts-spaces/emotes, id sentar): keyframes verbatim, sem inventar */
   var KEYS=[
     [0.00, 0,     0,     0,     0,    0.02, 0,     0,     0,    0,     0,     0.02, 0.07,  0.02,-0.07,  0,     0.02,  0,    -0.02, 16,   1   ],
     [0.50, 0,     0,     0,     0,    0.02, 0,     0,     0,    0,     0,     0.02, 0.07,  0.02,-0.07,  0,     0.02,  0,    -0.02, 16,   1   ],
     [1.05,-0.45, -0.15, -0.35,  0.03, 0.07,-0.30,  0.06,  0.38,-0.85,  0.10,  0.18, 0.16,  0.34,-0.20, -0.10,  0.05,  0.22, -0.06, 15.7, 1   ],
     [1.30,-0.45, -0.20, -0.38,  0.03, 0.08,-0.32,  0.06,  0.46,-0.88,  0.10,  0.20, 0.16,  0.36,-0.20, -0.10,  0.05,  0.22, -0.06, 15.6, 1   ],
     [1.95, 0,    -4.40, -1.90,  0,    0.44,-0.06,  0,     0.18,-0.15,  0,    -0.70, 0.30, -0.58,-0.24, -0.88,  0.10, -0.90, -0.10, 14.6, 0.99],
     [2.15, 0,    -4.55, -2.00,  0,    0.46,-0.06,  0,     0.22,-0.12,  0,    -0.76, 0.32, -0.64,-0.26, -0.90,  0.10, -0.92, -0.10, 14.4, 0.99],
     [2.85,-0.70, -7.30, -3.20,  0.06,-0.22,-0.32,  0.40,  0.42,-0.55,  0.18, -0.85, 0.55,  0.49,-0.52, -1.26,  0.14, -1.16, -0.12, 12.8, 0.98],
     [3.20,-0.72, -7.35, -3.22,  0.06,-0.23,-0.32,  0.41,  0.50,-0.58,  0.18, -0.80, 0.50,  0.55,-0.57, -1.28,  0.14, -1.18, -0.12, 12.6, 0.98],
     [4.05, 0,    -9.85, -3.92,  0,   -0.60, 0,     0,     0.38, 0.50, -0.06,  0.75, 0.40,  0.75,-0.40, -1.53,  0.13, -1.53, -0.13, 11.0, 0.98],
     [4.35, 0,    -9.95, -3.94,  0,   -0.60, 0,     0,     0.25, 0.10,  0,     0.76, 0.41,  0.76,-0.41, -1.55,  0.13, -1.55, -0.13, 10.8, 0.98],
     [5.25, 0,   -10.80, -4.00,  0,   -0.62, 0,     0,     0.42, 0,     0,     0.80, 0.44,  0.80,-0.44, -1.64,  0.13, -1.64, -0.13, 10.5, 0.97],
     [5.55, 0,   -10.80, -4.00,  0,   -0.62, 0,     0,     0.38, 0,     0,     0.80, 0.44,  0.80,-0.44, -1.64,  0.13, -1.64, -0.13, 10.5, 1   ]
   ];
   var ph=Math.min(t,KEYS[KEYS.length-1][0]), a=KEYS[0], b=KEYS[KEYS.length-1];
   for(var i=0;i<KEYS.length-1;i++){
     if(ph>=KEYS[i][0]&&ph<=KEYS[i+1][0]){ a=KEYS[i]; b=KEYS[i+1]; break; }
   }
   var u=(ph-a[0])/Math.max(0.001,b[0]-a[0]);
   u=u*u*(3-2*u);
   function K(n){ return a[n]+(b[n]-a[n])*u; }
   p.rootX=K(1); p.rootY=K(2); p.rootZ=K(3); p.rootRZ=K(4);
   p.torsoRX=K(5); p.torsoRY=K(6); p.torsoRZ=K(7);
   p.headRX=K(8); p.headRY=K(9); p.headRZ=K(10);
   p.armLRX=K(11); p.armLRZ=K(12); p.armRRX=K(13); p.armRRZ=K(14);
   p.legLRX=K(15); p.legLRZ=K(16); p.legRRX=K(17); p.legRRZ=K(18);
   p.camY=K(19); p.scaleY=K(20);
   var seated=eS((t-5.45)/0.4);
   if(seated>0){
     var wig=Math.sin((t-5.55)*3.2)*0.045*seated;
     p.legLRX+=wig; p.legRRX-=wig;
     p.headRY+=Math.sin((t-5.55)*1.1)*0.38*seated;
     p.headRZ+=Math.sin((t-5.55)*2.2)*0.07*seated;
   }
   var stand=1-eS((t-0.40)/0.35);
   if(stand>0){
     p.armLRX+=Math.sin(t*1.8)*0.05*stand; p.armRRX-=Math.sin(t*1.8)*0.05*stand;
     p.headRY+=Math.sin(t*0.55)*0.15*stand;
     p.rootY+=Math.sin(t*1.8)*0.08*stand;
   }
 },
 deitar:(t,p)=>{p.rootRX=-Math.PI/2+0.04; p.rootY=2.6; p.rootZ=13; p.armLRZ=0.5; p.armRRZ=-0.5; p.armLRX=Math.sin(t*1.4)*0.08; p.armRRX=-Math.sin(t*1.4)*0.08;
   p.legLRZ=0.1; p.legRRZ=-0.1; p.headRZ=0.22;
   p.torsoRX=Math.sin(t*1.4)*0.03;},
 flexao:(t,p)=>{var d=Math.sin(t*3.6)*0.5+0.5;
   p.rootRX=1.22; p.rootZ=-13; p.rootY=3.4-d*2.6; p.armLRX=-1.22+d*0.55; p.armRRX=-1.22+d*0.55;
   p.armLRZ=0.38; p.armRRZ=-0.38;
   p.headRX=-0.5; p.legLRZ=0.06; p.legRRZ=-0.06;},
 rir:(t,p)=>{p.torsoRX=0.55+Math.sin(t*13)*0.09; p.headRX=-0.35+Math.sin(t*13)*0.06;
   p.armLRX=-0.75; p.armRRX=-0.75; p.armLRZ=-0.35; p.armRRZ=0.35;
   p.rootY=Math.abs(Math.sin(t*6.5))*1.0; p.legLRX=0.18; p.legRRX=0.18;},
 chorar:(t,p)=>{p.headRX=0.6; p.torsoRX=0.32+Math.sin(t*15)*0.03;
   p.armLRX=-2.25+Math.sin(t*9)*0.16; p.armRRX=-2.25-Math.sin(t*9)*0.16;
   p.armLRZ=-0.3; p.armRRZ=0.3; p.rootY=-0.8;},
 zumbi:(t,p)=>{p.armLRX=-1.5+Math.sin(t*2.2)*0.12; p.armRRX=-1.5-Math.sin(t*2.2)*0.12;
   p.armLRZ=0.22; p.armRRZ=-0.22;
   p.torsoRX=0.26; p.torsoRZ=Math.sin(t*1.6)*0.1;
   p.headRZ=0.38; p.headRY=Math.sin(t*0.8)*0.3;
   p.rootX=Math.sin(t*1.6)*2.2; p.legLRX=Math.sin(t*3.2)*0.4; p.legRRX=-Math.sin(t*3.2)*0.4;
   p.rootY=Math.abs(Math.sin(t*3.2))*0.6;},
 robo:(t,p)=>{function q(v){ return Math.round(v*2)/2; }
   var s=q(Math.sin(t*3.4)), s2=q(Math.cos(t*3.4));
   p.armLRX=s*1.5; p.armRRX=-s*1.5;
   p.armLRZ=0.3+Math.abs(s2)*1.2; p.armRRZ=-0.3-Math.abs(s)*1.2;
   p.headRY=q(Math.sin(t*1.7))*0.7; p.torsoRY=q(Math.sin(t*3.4))*0.3;
   p.legLRX=s2*0.4; p.legRRX=-s2*0.4; p.rootY=Math.abs(q(Math.sin(t*6.8)))*0.8;},
 dab:(t,p)=>{var b=Math.abs(Math.sin(t*4.5));
   p.armRRZ=-2.5; p.armRRX=-0.4;
   p.armLRX=-1.9; p.armLRZ=-0.9;
   p.headRX=0.55; p.headRZ=0.45; p.torsoRY=0.45; p.torsoRX=0.2;
   p.rootY=b*1.6; p.legLRX=0.3; p.legRRX=-0.2;},
 headspin:(t,p)=>{p.rootRZ=Math.PI; p.rootY=33.5; p.rootRY=t*6.5; p.legLRZ=0.75+Math.sin(t*6.5)*0.25; p.legRRZ=-0.75+Math.cos(t*6.5)*0.25;
   p.legLRX=Math.sin(t*13)*0.5; p.legRRX=-Math.sin(t*13)*0.5;
   p.armLRZ=0.9; p.armRRZ=-0.9; p.armLRX=2.6; p.armRRX=2.6;},
 vitoria:(t,p)=>{var b=Math.abs(Math.sin(t*5));
   p.armLRZ=2.55+Math.sin(t*10)*0.14; p.armRRZ=-2.55-Math.sin(t*10)*0.14;
   p.rootY=b*3.2; p.headRX=-0.3; p.torsoRZ=Math.sin(t*5)*0.08;
   p.legLRX=b*0.4; p.legRRX=-b*0.4;},
 abraco:(t,p)=>{var c=t%2.6,k=eS((c-0.7)/0.5)-eS((c-2.0)/0.5);
   p.armLRX=eL(-1.32,-1.05,k); p.armRRX=p.armLRX;
   p.armLRZ=eL(1.28,-0.62,k); p.armRRZ=eL(-1.28,0.62,k);
   p.torsoRZ=Math.sin(t*3)*0.08*k; p.torsoRX=0.14*k; p.headRZ=Math.sin(t*3)*0.16*k; p.headRX=0.12*k;
   p.rootY=Math.abs(Math.sin(t*4))*0.7*(1-k)+Math.sin(t*3)*0.35*k;},
 magica:(t,p)=>{var c=t%2.8,f=eS((c-2.05)/0.35)-eS((c-2.55)/0.25);
   p.armRRX=eL(-1.9+Math.sin(t*7)*0.45,-0.35,f); p.armRRZ=eL(-0.55+Math.cos(t*7)*0.45,-2.45,f);
   p.armLRX=eL(-1.15+Math.cos(t*7)*0.3,-0.35,f); p.armLRZ=eL(0.45+Math.sin(t*7)*0.3,2.45,f);
   p.torsoRY=Math.sin(t*3.5)*0.3*(1-f); p.headRY=Math.sin(t*7)*0.3*(1-f); p.headRX=-0.2*f;
   p.rootY=Math.abs(Math.sin(t*7))*0.5+f*2.2; p.legLRX=f*0.35; p.legRRX=-f*0.35;},
 bateria:(t,p)=>{var c=t%2.4,cr=eS((c-1.95)/0.18)-eS((c-2.25)/0.15),a=Math.sin(t*9);
   p.rootY=-7.5+Math.abs(Math.cos(t*9))*0.5; p.legLRX=-1.28; p.legRRX=-1.28; p.legLRZ=0.38; p.legRRZ=-0.38;
   p.armLRX=-0.8-Math.max(0,a)*0.85; p.armLRZ=0.58;
   p.armRRX=eL(-0.8-Math.max(0,-a)*0.85,-2.7,cr); p.armRRZ=eL(-0.58,-2.5,cr);
   p.torsoRX=0.24+Math.sin(t*18)*0.045; p.torsoRY=a*0.14; p.headRX=0.16+Math.sin(t*18)*0.08; p.headRZ=a*0.09;},
 guitarra:(t,p)=>{var b=Math.sin(t*5.5);
   p.armLRX=-1.08; p.armLRZ=0.98; p.armRRX=-0.88+Math.sin(t*11)*0.52; p.armRRZ=-0.38;
   p.torsoRY=-0.36; p.torsoRZ=b*0.11; p.torsoRX=0.16+b*0.07;
   p.headRX=0.28+b*0.2; p.headRZ=b*0.1;
   p.rootY=-1.7+Math.abs(b)*1.5; p.legLRZ=0.24; p.legRRZ=-0.24; p.legLRX=0.2+b*0.14; p.legRRX=-0.12-b*0.14;},
 bananeira:(t,p)=>{p.rootRZ=Math.PI+Math.sin(t*2.2)*0.055; p.rootY=34+Math.sin(t*4.4)*0.35;
   p.armLRZ=2.95; p.armRRZ=-2.95; p.armLRX=Math.sin(t*2.2)*0.08; p.armRRX=-Math.sin(t*2.2)*0.08;
   p.legLRZ=0.74+Math.sin(t*2.2)*0.15; p.legRRZ=-0.74+Math.cos(t*2.2)*0.15;
   p.legLRX=Math.sin(t*3.1)*0.24; p.legRRX=-Math.sin(t*3.1)*0.24; p.headRX=-0.28;},
 nadar:(t,p)=>{var a=Math.sin(t*5);
   p.rootRX=1.38+a*0.05; p.rootY=9+Math.sin(t*5+1)*0.8; p.rootZ=-15;
   p.armLRX=-1.5+a*1.35; p.armRRX=-1.5-a*1.35;
   p.armLRZ=0.38+Math.cos(t*5)*0.26; p.armRRZ=-0.38+Math.cos(t*5)*0.26;
   p.legLRX=Math.sin(t*10)*0.4; p.legRRX=-Math.sin(t*10)*0.4; p.legLRZ=0.08; p.legRRZ=-0.08;
   p.headRX=-0.55; p.torsoRZ=a*0.1;},
 voar:(t,p)=>{var b=Math.sin(t*2.4);
   p.rootRX=1.22+b*0.05; p.rootY=13.5+b*1.3; p.rootZ=-11;
   p.armRRX=2.95; p.armRRZ=-0.08; p.armLRX=0.28; p.armLRZ=0.2;
   p.legLRZ=0.05; p.legRRZ=-0.05; p.legLRX=b*0.07; p.legRRX=-b*0.07;
   p.headRX=-1.05; p.torsoRZ=b*0.045;},
 'trend-hum-hum':(t,p)=>{var c=t%1.8,rep=Math.floor(t/1.8),side=rep%2?-1:1;
   var k=eS((c-0.35)/0.3)-eS((c-1.25)/0.3);
   p.armLRX=eL(-0.98,0.3,k); p.armRRX=p.armLRX;
   p.armLRZ=eL(-0.62,0.9,k); p.armRRZ=eL(0.62,-0.9,k);
   var s=Math.max(0,Math.min(1,(c-0.45)/0.4)),lift=s<0.5?eS(s*2):1-eS((s-0.5)*2);
   if(rep%2)p.legLRX=-0.92*lift;else p.legRRX=-0.92*lift;
   var hit=Math.exp(-Math.pow(c-0.85,2)/0.0025);
   p.headRY=side*(0.84*k+0.13*hit); p.headRZ=side*0.09*k; p.torsoRY=side*0.13*k;
   p.rootY=-0.38*hit;}};
function emotePose(id,t){const p=EP0(),f=EMOTE_FN[id];if(f)f(t,p);return p}
/* estado da pose suavizada por player (me/remoto/vestiario); sem emote e sem estado = custo zero.
   Ao parar, a pose volta pro neutro suavizando e o estado e apagado. */
const epState=new Map();
function emoteSmooth(key,id,t){
 if(!key)return id?emotePose(id,t):null;
 let st=epState.get(key);
 if(!id&&!st)return null;
 const now=performance.now();
 if(!st){st={pose:EP0(),last:now,id:null};epState.set(key,st)}
 const dt=Math.min(.05,Math.max(0,(now-st.last)/1000));st.last=now;
 if(id!==st.id&&(id==='girar'||id==='headspin'))st.pose.rootRY=0;
 if(id!==st.id&&id==='trend-hum-hum')st.pose=emotePose(id,t);
 st.id=id;
 const target=id?emotePose(id,t):EP0(),k=1-Math.exp(-dt*16);
 for(const key2 in target){
  if(key2==='rootRY'&&(id==='girar'||id==='headspin')){st.pose.rootRY=target.rootRY;continue}
  if(key2==='rootRY'&&!id)continue;
  st.pose[key2]+=(target[key2]-st.pose[key2])*k;
 }
 if(!id){st.pose.rootRY*=Math.exp(-dt*6);
  if(Math.abs(st.pose.rootRY)<.02)st.pose.rootRY=Math.round(st.pose.rootRY/(Math.PI*2))*Math.PI*2;
  let mx=0;for(const key2 in target)mx=Math.max(mx,Math.abs(st.pose[key2]-target[key2]));
  if(mx<.01&&Math.abs(st.pose.rootRY-Math.round(st.pose.rootRY/(Math.PI*2))*Math.PI*2)<.01){epState.delete(key);return null}}
 return st.pose}
let myEmote=null,wardEmote=null,wardEmoteT0=0;
function stopEmote(){myEmote=null}
/* aviso do emote vai SO pro chat: <nick> \u00a7a<frase> (o chat ja interpreta \u00a7 via mcFmt).
   Gerado localmente por quem ve (local e remoto), nunca vai pela rede. */
const emoteMsgAt=new Map();
function emoteChatMsg(key,nick,id){const e=EMOTES[emoteIdx(id)];if(!e)return false;
 const now=performance.now();if(now-(emoteMsgAt.get(key)||-1e9)<7000)return false;
 emoteMsgAt.set(key,now);
 const name=String(nick||'Jogador').replace(/[\u00a7&][0-9a-fk-or]/gi,'').replace(/[\u00a7<>]/g,'')||'Jogador';
 chat('<'+name+'> \u00a7a'+e[2]);return true}
function playEmote(id){const e=EMOTES[emoteIdx(id)];if(!e)return;
 if(!emoteUnlocked(e)){toast('Bloqueado — resgate um código no Vestiário > Emotes');return}
 if(myEmote&&myEmote.id===id){stopEmote();return}
 myEmote={id,t0:performance.now()};if(world&&!me.cam)me.cam=1;emoteChatMsg('me',profile.nick,id)}
const myEmoteAn=()=>({key:'me',id:myEmote?myEmote.id:null,t:myEmote?(performance.now()-myEmote.t0)/1000:0});
/* 0.112 sentar no chao = MESMA animacao do espaco Emotes: agachar olhando
   100% pra baixo por 3s dispara o emote Sentar inteiro (5.55s: respira,
   olha pra tras, agacha, mao direita planta, esquerda planta, pausa,
   bunda encosta) e fica sentado com o loop de pes/cabeca dele; soltar o
   agachar ou mover levanta tocando a mesma animacao ao contrario. */
const SIT_DOWN=5.55; /* duracao exata da animacao do espaco Emotes */
function sitPose(t){return emotePose('sentar',t)}
let sitHold=0,sitProg=0,sitDir=0,sitIdle=0; /* dir: 1 descendo/sentado, -1 levantando, 0 em pe */
const sitActive=()=>sitDir!==0;
const sitAn=()=>sitDir?{t:sitProg+sitIdle}:null;
function sitTick(dt){const move=held.forward||held.back||held.left||held.right||Math.hypot(joy.x,joy.y)>.35;
 if(sitDir>0){ /* descendo ou sentado: soltar agachar/mover/pular levanta */
  if(!held.sneak||move||held.jump||!me.ground||me.fly||me.glide){sitDir=-1;sitIdle=0} /* 0.117: abrir menu nao levanta (agachado persiste) */
  else if(sitProg<SIT_DOWN)sitProg=Math.min(SIT_DOWN,sitProg+dt);
  else sitIdle+=dt}
 else if(sitDir<0){sitProg-=dt*2;if(sitProg<=0){sitProg=0;sitDir=0;sitHold=0}}
 else{const ok=world&&!screen&&held.sneak&&!move&&!held.jump&&me.ground&&!me.fly&&!me.glide&&!me.swim&&!me.crawl&&!me.spec&&me.hp>0&&!myEmote&&me.pitch>=1.42; /* pitch max 1.55 = 100% pra baixo */
  sitHold=ok?sitHold+dt:0;
  if(sitHold>=3){sitDir=1;sitProg=0;sitIdle=0;sitHold=0;stopEmote();if(!me.cam)me.cam=1}}
 me.sitK=sitDir?Math.max(0,Math.min(1,sitProg/SIT_DOWN)):0}

function drawPlayer(vp,look,pos,yaw,pitch,phase,amp,sk,bk,an={}){const m=model(look.slim),ep=an.sit?sitPose(an.sit.t):an.emote?emoteSmooth(an.emote.key,an.emote.id,an.emote.t):null,u=1.8/32,
 base0=ep?chain(vp,T(pos[0],pos[1],pos[2]),RY(yaw),T(ep.rootX*u,ep.rootY*u,ep.rootZ*u),RY(ep.rootRY),RX(ep.rootRX),RZ(ep.rootRZ),S(u),new Float32Array([1,0,0,0,0,ep.scaleY,0,0,0,0,1,0,0,0,0,1]))
        :chain(vp,T(pos[0],pos[1],pos[2]),RY(yaw),RZ(an.die||0),S(u)),
 sa=an.swim||0,ga=an.glideA||0,ca=an.crawl||0,la=1-(1-sa)*(1-ca),ay=(1-ga)*(sa*12*(1-ca)+ca*6),base=(ga>.02||la>.02)?chain(base0,T(0,ay,0),RX(ga*(an.glidePitch??Math.PI/2)+(1-ga)*Math.max(sa*1.3,ca*1.52)),T(0,-ay,0)):base0; /* 0.50: pe e a ancora do planeio; 0.83: crawl forcado horizontal rente ao chao (nadar mantem 1.3) */
 const mvF=an.mvF||0,mvS=an.mvS||0,mvSp=Math.hypot(mvF,mvS),fwdF=mvSp>.05?mvF/mvSp:1,latF=mvSp>.05?mvS/mvSp:0;
 const airA=(an.air||0)*(1-ga)*(1-la),rise=(an.rise||0)*(1-ga)*(1-la),fall=(an.fall||0)*(1-ga)*(1-la),land=(an.land||0)*(1-ga)*(1-la),landP=Math.max(0,land),sw=Math.sin(phase)*amp*fwdF*(1-ga)*(1-airA*.55),latSw=Math.sin(phase)*amp*Math.abs(latF)*Math.sign(latF||1)*(1-ga)*(1-airA*.55),cr=an.sit?Math.max(0,1-an.sit.t/.5):(an.crouch||0),sitAim=an.sit?Math.max(0,1-an.sit.t/.5):1,hit=an.hit||0,head=Math.max(-HEAD_LIM,Math.min(HEAD_LIM,an.head||0)),tm=performance.now()/1000; /* cabeca nunca alem de ~60 graus do tronco */
 const rz=.05,ix=0,hold=an.item?-.3:0; /* bracos levemente abertos igual Bedrock, sem balanco parado */
 /* 0.95 movimentacao do video: tronco pende pro lado do strafe/curva,
    inclina pra frente andando/correndo, torce com o passo e sobe/desce
    no ritmo dos pes; no pulo o tronco inclina e os membros abrem */
 const leanZ=Math.max(-.34,Math.min(.34,-latF*Math.min(1,amp+.15)*.30-(an.turn||0)*.035))*(1-ga)*(1-la),
       leanX=(Math.max(0,fwdF)*amp*.10+(an.run||0)*amp*.10+rise*.17+fall*.10+landP*.40)*(1-ga)*(1-la),
       twist=Math.sin(phase)*amp*.13*fwdF*(1-ga)*(1-airA),
       bob=((1-Math.cos(2*phase))*.55*amp*(1-airA)+rise*.35-land*1.7)*(1-ga)*(1-la); /* 0.96: pouso amassa o corpo pra baixo e volta (land negativo = overshoot leve) */
 const upper=ep?chain(base,T(0,12-cr,-4*cr),RX(.5*cr+ep.torsoRX),RY(ep.torsoRY),RZ(ep.torsoRZ),T(0,-12,0))
               :chain(base,T(0,bob,0),T(0,12-cr,-4*cr),RZ(leanZ),RX(.5*cr+leanX),RY(twist),T(0,-12,0)),
       legs=ep?chain(base,T(0,0,-4*cr)):chain(base,T(0,bob*.45,0),T(0,0,-4*cr),RZ(leanZ*.45));
 gl.uniform3f(U.ov,1,sk,bk);gl.bindTexture(gl.TEXTURE_2D,look.tex);
 const p=(from,part,...rot)=>{gl.uniformMatrix4fv(U.m,false,chain(from,T(part.px,part.py,0),...rot));draw(part.mesh)};
 /* cabeca nasce do tronco (upper): herda inclinacao de andar/agachar, pivo no topo
    do torso (0,24,0) = pescoco conectado, sem flutuar nem ficar pra tras */
 const headMat=ep?chain(upper,T(0,24,0),RZ(-ep.torsoRZ),RY(-ep.torsoRY),RX(-(.5*cr+ep.torsoRX)),RY(head*sitAim+ep.headRY),RX(pitch*sitAim+ep.headRX))
                                  :chain(upper,T(0,24,0),RY(-twist),RX(-(.5*cr+leanX)),RZ(-leanZ),RY(head),RX(pitch-Math.max(ga,ca)*Math.PI/4)); /* 0.98: cabeca NAO acompanha o body: cancela agachar/inclinacao/torcao/Z do tronco no pescoco, cabeca reta so no Y/X da mira, sem olhar pro chao ao agachar */
 gl.uniformMatrix4fv(U.m,false,headMat);
 if(an.ghost){const wb=gl.isEnabled(gl.BLEND);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1f(U.al,.3);draw(m.head.mesh);gl.uniform1f(U.al,1);if(!wb)gl.disable(gl.BLEND);return}draw(m.head.mesh);p(upper,m.body,RY(hit*.25));
 const zm=an.zom,rrot=ep?[RX(ep.armRRX),RY(ep.armRRY),RZ(ep.armRRZ)]:an.eat?[RY(-.35),RZ(0),RX(-1.55+Math.sin(tm*20)*.1)]:[RY(hit*.4),RZ(-rz+(zm?0:latSw*.7)-ga*Math.PI/4-airA*(.34+fall*.42+landP*.18)),RX(zm?-1.5+ix*.3:sw*(1-hit)-hit*1.7+hold+ix+rise*.55-fall*.48-landP*.75)] /* 0.96: subindo bracos vao pra tras/cima, caindo abrem pra frente equilibrando, pouso joga pra frente */; /* FlyingAnimation: bracos abrem +-pi/4; 0.95: no pulo bracos abrem pra tras/lado igual video */
 const ho=an.hitO||0,blk=an.block||0,lrot=ep?[RX(ep.armLRX),RY(ep.armLRY),RZ(ep.armLRZ)]:[RY(-ho*.4),RZ((rz-(zm?0:latSw*.7)+ga*Math.PI/4+airA*(.34+fall*.42+landP*.18))*(1-blk)+blk*.12),RX((zm?-1.5-ix*.3:-sw-ix-ho*1.7+rise*.42-fall*.38-landP*.65)*(1-blk)+blk*-1.42)]; /* escudo levantado: braco esquerdo na frente */
 p(upper,m.rarm,...rrot);p(upper,m.larm,...lrot);
 const legR=ep?[RX(ep.legRRX),RZ(ep.legRRZ)]:[RX(-sw-rise*.95-fall*.42-landP*.55),RZ(-latSw-airA*.10-fall*.14-landP*.20)],
       legL=ep?[RX(ep.legLRX),RZ(ep.legLRZ)]:[RX(sw+rise*.62+fall*.28+landP*.48),RZ(latSw+airA*.10+fall*.14+landP*.20)]; /* 0.96: subindo perna da frente sobe e a de tras arrasta, caindo separa preparando, pouso abre e amortece */
 p(legs,m.rleg,...legR);p(legs,m.lleg,...legL);
 an._legR=legR;an._legL=legL;drawArmorParts(an,m,upper,legs,rrot,lrot,headMat);
 const ely=an.armor&&isElytraId(an.armor[1]);
 if(ely){const et=getElytraTex();if(et){ /* 0.112: elitra usa SO a skin dela (elytra.png do zip), sem capa/desenho de capa por cima */gl.bindTexture(gl.TEXTURE_2D,et);
  /* 0.93: grupo em (+-5,24,0.2) e dobrada quase reta (rotX 0.035/rotZ 0.025):
     asa encostada nas costas, sem o vao da 0.92 (grupo z-2 + cone 0.14/0.12
     afastava a ponta). Planando abre rotZ ate pi/2 e rotX ate 0.34906584
     igual FlyingAnimation, glideA suave ida e volta, raiz presa no torso. */
  /* 0.99 elitra EXATA skinview3d (ElytraObject+animacoes dele): grupo
     (0,24,-2), asas em x=+-5, caixa 12x22x4 UV (22,0) 10x20x2 64x32,
     repouso rotX 0.2617994 rotY +-0.01 rotZ +-0.2617994; agachar
     (CrouchAnimation dele) rotZ ate 0.72; planando (FlyingAnimation)
     rotX 0.34906584 rotZ pi/2. Nada de angulo nosso: era o wz .885
     agachado + grupo z-0.55 que cruzava a asa gigante no print dele. */
  const cro=elyOpen((an.capeKey||'preview')+'c',cr,an.dt); /* 0.107 skinview3d LITERAL, sem angulo nosso: repouso leftWing rotX .2617994 rotY .01 rotZ .2617994 (resetJoints); CrouchAnimation rotZ .72 rotY .3; FlyingAnimation rotX .34906584 rotZ pi/2; grupo elytra (0,24,-2), asas x=+-5, direita espelhada (updateRightWing) */
  const wx=.2617994+ga*(.34906584-.2617994),wy=.01+cro*.29,wz=.2617994+Math.max(cro*(.72-.2617994),ga*(Math.PI/2-.2617994)); /* 0.114 repouso skinview3d literal: asas em x=+-5, rotX/rotZ .2617994 rotY .01 = juntas cobrindo as costas sem vao, pontas pra baixo; agachar rotZ .72, planando pi/2 */
  gl.uniformMatrix4fv(U.m,false,chain(upper,T(5,24,-2),RX(wx),RY(wy),RZ(wz)));draw(elytraWingL); /* 0.115 leftWing pos x=5 rot(.2617994,.01,.2617994) repouso; elytra pos y=8 z=-2 skinview = (24,-2) no jogo */
  gl.uniformMatrix4fv(U.m,false,chain(upper,T(-5,24,-2),RX(wx),RY(-wy),RZ(-wz)));draw(elytraWingR)}} /* 0.115 rightWing updateRightWing: x=-5 rotY/rotZ negados */
 if(look.cape&&!ely){gl.bindTexture(gl.TEXTURE_2D,look.cape);const cp=capeAngle(an.capeKey||'preview',amp,an.run,an.dt,mvS,an.turn,0,phase);gl.uniformMatrix4fv(U.m,false,chain(upper,T(0,24,-2),RX(cp.a),RY(Math.PI)));draw(m.cape) /* 0.99: pivo/rotacao do CapeObject skinview3d */} /* 0.93 capa MAIS nas costas: pivo (0,24,-1.4), face de fora a 0.15px da layer do torso (-2.25), caixa 10x16x1, rotY pi, sem vao parado; 0.95: rz/ry = capa fluindo de lado/curva igual video */
 const drawHeld=(id,armPart,rot,side)=>{if(!id)return;
  if(isShieldId(id)){const st=getShieldTex();if(st){gl.bindTexture(gl.TEXTURE_2D,st);
   const b=side<0?blk:0; /* defendendo, placa na frente do tronco; parado, ao lado do braco */
   gl.uniformMatrix4fv(U.m,false,chain(upper,T(armPart.px,armPart.py,0),...rot,T(side*(2+b*3),-10+b*2,3+b*3),RY(side*.18*(1-b))));draw(shieldMesh)}return}
  const it=itemMesh(id),VMt=VM[vmKey(id,true)];gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);
  const mm=chain(upper,T(armPart.px,armPart.py,0),...rot,T(side<0?-VMt.px:VMt.px,VMt.py,VMt.pz),vmMat(VMt,Math.PI/180));
  if(it.geo&&!it.dyn)drawItemGeo(mm,id);else{gl.uniformMatrix4fv(U.m,false,mm);draw(it.m)}};
 drawHeld(an.item,m.rarm,rrot,1);drawHeld(an.item2,m.larm,lrot,-1)}
const myLook=makeLook();setLook(myLook,profile.skin,profile.cape,profile.slim);

/* ---------- mundo ---------- */
const W=80,H=160,D=80,CS=16,N=W*H*D,SEA=81,YOFF=64; /* y interno 0..159; exibido Overworld = interno-64 (-64..95), Nether = interno (0..127) */
const dimOf=()=>world&&DIMS.includes(world.dim)?world.dim:'overworld',inNether=()=>dimOf()==='nether',inEnd=()=>dimOf()==='end';
const dispY=y=>dimDef().template==='overworld'?y-YOFF:y,intY=y=>dimDef().template==='overworld'?y+YOFF:y /* 0.52: template overworld exibe y-64 igual Overworld */,dispPos=p=>[p[0],dispY(p[1]),p[2]];
const idx=(x,y,z)=>x+W*(z+D*y), inb=(x,y,z)=>x>=0&&x<W&&y>=0&&y<H&&z>=0&&z<D;
let world=null,saveDirty=true; // {slot,name,blocks,time,host}
const get=(x,y,z)=>y<0?BEDROCK:inb(x,y,z)?world.blocks[idx(x,y,z)]:AIR;
const sky=new Uint8Array(N),blkL=new Uint8Array(N),queue=new Int32Array(N*4),QSTAMP=new Int32Array(N);let QGEN=0;
const chunks=new Map(),dirty=new Set(),urgent=new Set(),lightRemesh=new Set(); /* chunks montados com luz ainda recalculando: remontam quando a luz fecha */
let lightDirty=false,lightTime=0,LIGHT_EPOCH=0;const LIGHT_CH=new Map(); /* epoch da ultima mudanca de luz por chunk: edit longe nao descarta job de mesh */
const lightStaleFor=(cx,cz,le)=>le!==undefined&&(LIGHT_CH.get(cx+','+cz)||0)>le;const sandQ=new Set(),waterQ=new Set(),lavaQ=new Set();let lavaAcc=0;let netBatch=[];
function findSpawn(){const dd=dimDef(),yTop=Math.min(H-3,dd.heightLimit+(dd.template==='overworld'?YOFF:0));
 if(dd.bedrockTop){ /* 0.57: com teto (Nether y127) nunca nasce em cima da bedrock: chao com 2 de ar, abaixo do teto */
  const yMax=Math.min(112,(dd.ceilingHeight||127)-8);
  for(let r=0;r<40;r++)for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++){const x=40+dx,z=40+dz;if(!inb(x,0,z))continue;
   for(let y=yMax;y>2;y--){const id=get(x,y,z);if(isSolid(id)&&!CNOSPAWN[id]&&!isSolid(get(x,y+1,z))&&!isSolid(get(x,y+2,z))&&!isLava(get(x,y+1,z)))return [x+.5,y+1.01,z+.5]}}
  return [40.5,64.01,40.5]}
 for(let r=0;r<40;r++)for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++){const x=40+dx,z=40+dz;if(!inb(x,0,z))continue;
  for(let y=yTop;y>0;y--){const id=get(x,y,z);if(id===AIR)continue;if(isPlant(id))continue;if(isSolid(id)&&!CNOSPAWN[id]&&!isWater(id)&&!isLava(get(x,y+1,z)))return [x+.5,y+1.01,z+.5];break}}return [40.5,yTop,40.5]}
function spawnNear(p){for(const [a,b] of [[2,0],[-2,0],[0,2],[0,-2],[2,2],[-2,-2]])for(const dy of [0,1,2,-1]){const q=[p[0]+a,Math.floor(p[1])+dy+.01,p[2]+b];if(!collides(q)&&isSolid(get(Math.floor(q[0]),Math.floor(q[1])-1,Math.floor(q[2])))&&!isLava(get(Math.floor(q[0]),Math.floor(q[1]),Math.floor(q[2]))))return q}return findSpawn()}
function spread(L,LIM){let head=0,tail=0;const b=world.blocks,WD=W*D;LIM=LIM||N;
 for(let i=0;i<LIM;i++){const v=L[i];if(v<2)continue;const x=i%W,z=(i/W|0)%D,m=v-1;
  if((x>0&&L[i-1]<m&&!lightBlock(b[i-1]))||(x<W-1&&L[i+1]<m&&!lightBlock(b[i+1]))||(z>0&&L[i-W]<m&&!lightBlock(b[i-W]))||(z<D-1&&L[i+W]<m&&!lightBlock(b[i+W]))||(i>=WD&&L[i-WD]<m&&!lightBlock(b[i-WD]))||(i<LIM-WD&&L[i+WD]<m&&!lightBlock(b[i+WD])))queue[tail++]=i}
 while(head<tail){const i=queue[head++],v=L[i],x=i%W,z=(i/W|0)%D,y=i/WD|0;
  const nb=[x>0?i-1:-1,x<W-1?i+1:-1,z>0?i-W:-1,z<D-1?i+W:-1,y>0?i-WD:-1,y<H-1?i+WD:-1];
  for(const j of nb){if(j<0)continue;const id=b[j];if(lightBlock(id))continue;const nv=v-(CLEAVES[id]||isWater(id)?2:1);if(nv>L[j]){L[j]=nv;if(nv>1&&tail<queue.length)queue[tail++]=j}}}}
function computeLight(){LIGHT_EPOCH++;for(let cx=0;cx<W/CS;cx++)for(let cz=0;cz<D/CS;cz++)LIGHT_CH.set(cx+','+cz,LIGHT_EPOCH);sky.fill(dimDef().sky.ambientLight);blkL.fill(0);const b=world.blocks,WD=W*D;let hm=0;const ys=world.mY?Math.min(H-1,world.mY+3):H-1;if(ys<H-1&&dimDef().sky.sun)sky.fill(15,(ys+1)*WD);
 const topBlock=id=>id!==AIR&&!CGLASS[id]&&id!==TORCH&&!CROSS[id]&&!isTorchW(id)&&id!==OFENCE&&!isBtn(id);
 for(let z=0;z<D;z++)for(let x=0;x<W;x++)for(let y=ys;y>=0;y--){const i=idx(x,y,z),id=b[i];if(topBlock(id)){if(y>hm)hm=y;
   /* mY velho abaixo do terreno: a varredura nasceu dentro da montanha — acha o topo real
      dessa coluna pra mY/faixa de mesh não cortarem a montanha (parede preta) */
   if(y===ys&&ys<H-1)for(let y2=H-1;y2>ys;y2--)if(topBlock(b[idx(x,y2,z)])){if(y2>hm)hm=y2;for(let y3=ys+1;y3<=y2;y3++)sky[idx(x,y3,z)]=0;break} /* 0.27: sky=15 dentro da montanha vazava pra caverna */
   break}if(dimDef().sky.sun)sky[i]=15}
 const YT=Math.min(H,Math.max(hm,world.mY||0)+3),LIM=YT*WD;world.mY=Math.max(world.mY||0,hm);
 for(let i=0;i<LIM;i++){const e=emit(b[i]);if(e)blkL[i]=e}
 if(dimDef().sky.sun)spread(sky,LIM);spread(blkL,LIM);lightDirty=false;LBS=[];_ljSnap=null;lightRemesh.clear();if(world.mY!==undefined)markAll()}
/* luz incremental: só recalcula a região afetada (±15 blocos) em vez do mundo inteiro */
let LBS=[];
/* 0.28 piscada: a 0.27 montava o chunk urgente no meio do recalculo da regiao
   (ceu zerado/parcial assado no mesh) e remontava depois com a luz final:
   escuro->claro a cada quebrar/interagir. Agora o edit comum resolve a luz na
   hora, so nas celulas que mudam (BFS diminuir/aumentar, mesmo ponto fixo da
   regiao/computeLight): nenhum frame ve luz intermediaria, o bloco some na
   hora (sem fantasma) ja com a luz final, e vizinho remonta direto da luz
   antiga pra final. Edit que nao muda a luz (porta, botao, planta, vidro,
   cerca, farmland molha/seca, tronco descascado) nao recalcula nada.
   Regiao assincrona continua pro rebase/edit com luz pendente; nesse caso o
   mesh/entidade le o snapshot da luz antiga (_ljSnap) ate a regiao fechar. */
const lightTop=id=>id!==AIR&&!CGLASS[id]&&id!==TORCH&&!CROSS[id]&&!isTorchW(id)&&id!==OFENCE&&!isBtn(id);
const lightAtt=id=>CLEAVES[id]||isWater(id)?2:1;
const lightSig=id=>(lightBlock(id)?1:0)|(lightTop(id)?2:0)|(lightAtt(id)<<2)|(emit(id)<<4);
const LQ=new Int32Array(N);let _ljSnap=null;
let _ltT=null,_ltK=-1;function lightTables(){const k=typeof ALL!=='undefined'?ALL.length:0;
 if(_ltT&&_ltK===k)return _ltT;_ltK=k;const LB=new Uint8Array(1024),AT=new Uint8Array(1024),EM=new Uint8Array(1024);
 for(let id=0;id<1024;id++){LB[id]=lightBlock(id)?1:0;AT[id]=lightAtt(id);EM[id]=emit(id)}
 return _ltT={LB,AT,EM}}
function lightEdit(x,y,z,old,id){
 if(lightSig(old)===lightSig(id))return;
 if(lightDirty||LJ||LBS.length){lightMark(x,z,y,lightBlock(old)!==lightBlock(id));return}
 const b=world.blocks,WD=W*D,e=idx(x,y,z),{LB,AT,EM}=lightTables();
 const changed=new Set();
 const touch=(cx,cz)=>{const ax=cx>>4,az=cz>>4;
  const xs=(cx&15)===0&&ax>0?[ax-1,ax]:(cx&15)===15&&ax<W/CS-1?[ax,ax+1]:[ax];
  const zs=(cz&15)===0&&az>0?[az-1,az]:(cz&15)===15&&az<D/CS-1?[az,az+1]:[az];
  for(const px of xs)for(const pz of zs)changed.add(px+','+pz)};
 const openAbove=()=>{for(let yy=y+1;yy<H;yy++)if(lightTop(b[idx(x,yy,z)]))return false;return true};
 for(let ch=0;ch<2;ch++){const isSky=ch===0;if(isSky&&!dimDef().sky.sun)continue;const L=isSky?sky:blkL;
  const qg=++QGEN;let iHead=0,iTail=0;
  const seedInc=i=>{if(L[i]>0&&QSTAMP[i]!==qg){QSTAMP[i]=qg;LQ[iTail++]=i}};
  let dHead=0,dTail=0;const pushDec=(i,v)=>{queue[dTail++]=i*16+v};
  /* celula editada: valor novo e a fonte (emissor/coluna de ceu) ou 0; o resto
     volta pela fase de aumentar a partir dos vizinhos que ficaram */
  const baseE=lightBlock(id)?(isSky?0:emit(id)):isSky?(lightTop(id)?0:openAbove()?15:0):emit(id);
  if(L[e]>0)pushDec(e,L[e]);if(L[e]!==baseE){L[e]=baseE;touch(x,z)}seedInc(e);
  if(x>0)seedInc(e-1);if(x<W-1)seedInc(e+1);if(z>0)seedInc(e-W);if(z<D-1)seedInc(e+W);
  if(y>0)seedInc(e-WD);if(y<H-1)seedInc(e+WD);
  /* coluna de ceu abriu/fechou: celulas abaixo ate o proximo topo */
  if(isSky&&lightTop(old)!==lightTop(id)&&openAbove()){
   if(lightTop(id)){for(let yy=y-1;yy>=0;yy--){const i=idx(x,yy,z);if(lightTop(b[i]))break;
     if(L[i]>0){pushDec(i,L[i]);L[i]=0;touch(x,z)}}}
   else for(let yy=y-1;yy>=0;yy--){const i=idx(x,yy,z);if(lightTop(b[i]))break;
     if(L[i]!==15){L[i]=15;touch(x,z)}seedInc(i)}}
  /* diminuir: tira o apoio da luz velha; quem tinha outra fonte fica e vira
     semente do aumentar */
  while(dHead<dTail){const p=queue[dHead++],i=p>>4,v=p&15,cx=i%W,cz=(i/W|0)%D,cy=i/WD|0;
   for(let k=0;k<6;k++){const nx=cx+(k===0)-(k===1),ny=cy+(k===2)-(k===3),nz=cz+(k===4)-(k===5);
    if(nx<0||nx>=W||ny<0||ny>=H||nz<0||nz>=D)continue;const j=i+(k===0?1:k===1?-1:k===2?WD:k===3?-WD:k===4?W:-W),idb=b[j];
    if(LB[idb]){seedInc(j);continue}
    const base=isSky?0:EM[idb];
    if(L[j]>base&&L[j]<=v-AT[idb]){pushDec(j,L[j]);L[j]=base;touch(nx,nz);seedInc(j)}
    else seedInc(j)}}
  /* aumentar: propaga das fontes/vizinhos retidos ate o ponto fixo final */
  while(iHead<iTail){const i=LQ[iHead++];QSTAMP[i]=0;const v=L[i];if(v<=1)continue;
   const cx=i%W,cz=(i/W|0)%D,cy=i/WD|0;
   for(let k=0;k<6;k++){const nx=cx+(k===0)-(k===1),ny=cy+(k===2)-(k===3),nz=cz+(k===4)-(k===5);
    if(nx<0||nx>=W||ny<0||ny>=H||nz<0||nz>=D)continue;const j=i+(k===0?1:k===1?-1:k===2?WD:k===3?-WD:k===4?W:-W),idb=b[j];
    if(LB[idb])continue;const nv=v-AT[idb];
    if(nv>L[j]){L[j]=nv;touch(nx,nz);if(nv>1)seedInc(j)}}}}
 LIGHT_EPOCH++;DIRTYV++;
 for(const k of changed){dirty.add(k);LIGHT_CH.set(k,LIGHT_EPOCH)}}
function lightMark(x,z,y,full){const R=SH.luz.raioPropagacao,a=x-R,b=x+R,c=z-R,d=z+R,y0=(y===undefined||full?0:y-R-1),y1=(y===undefined?H-1:y+R+1); /* full: abriu/fechou coluna de ceu, luz muda ate o fundo */lightDirty=true;
 for(const B of LBS){if(a<=B[1]+4&&b>=B[0]-4&&c<=B[3]+4&&d>=B[2]-4&&y0<=B[5]+4&&y1>=B[4]-4){B[0]=Math.min(B[0],a);B[1]=Math.max(B[1],b);B[2]=Math.min(B[2],c);B[3]=Math.max(B[3],d);B[4]=Math.min(B[4],y0);B[5]=Math.max(B[5],y1);return}}
 LBS.push([a,b,c,d,y0,y1])}
let _lbT=null,_lbK=-1;function lightBlockTable(){const k=typeof ALL!=='undefined'?ALL.length:0;
 if(_lbT&&_lbK===k)return _lbT;_lbK=k;_lbT=new Uint8Array(1024);
 for(let id=0;id<1024;id++)_lbT[id]=lightBlock(id)?1:0;return _lbT}
/* spread resumivel: yield a cada ~6000 celulas pra o deadline do frame parar
   no meio sem perder estado (regiao inteira, sem fatiar em tiras que quebram
   remocao de emissor). */
function* spreadRegionG(L,x0,x1,z0,z1,YT,YB=0){const b=world.blocks,WD=W*D;let head=0,tail=0;const qg=++QGEN;
 const qpush=i=>{if(QSTAMP[i]!==qg&&tail<queue.length){QSTAMP[i]=qg;queue[tail++]=i}};
 /* seed enxuta: casca da regiao, topo, emissores e fronteira */
 for(let y=Math.max(0,YB-1);y<=Math.min(H-1,YT);y++){if(y%8===0)yield;
  for(let z=Math.max(0,z0-1);z<=Math.min(D-1,z1+1);z++){let i=idx(Math.max(0,x0-1),y,z);for(let x=Math.max(0,x0-1);x<=Math.min(W-1,x1+1);x++,i++){const v=L[i];if(v<=1)continue;
   if(x<=x0||x>=x1||z<=z0||z>=z1||y<=YB||y>=YT-1||emit(b[i])>=v){qpush(i);continue}
   const m=v-1;if((x>0&&L[i-1]<m&&!lightBlock(b[i-1]))||(x<W-1&&L[i+1]<m&&!lightBlock(b[i+1]))||(z>0&&L[i-W]<m&&!lightBlock(b[i-W]))||(z<D-1&&L[i+W]<m&&!lightBlock(b[i+W]))||(y>0&&L[i-WD]<m&&!lightBlock(b[i-WD]))||(y<H-1&&L[i+WD]<m&&!lightBlock(b[i+WD])))qpush(i)}}}
 const LB=lightBlockTable();let pops=0;
 while(head<tail){if(++pops>=SH.luz.celulasPorFatia){pops=0;yield}
  const i=queue[head++];QSTAMP[i]=0;const v=L[i];if(v<=1)continue;const x=i%W,z=(i/W|0)%D,y=i/WD|0;
  if(x>x0){const j=i-1,id=b[j];if(!LB[id]){const nv=v-(CLEAVES[id]||(id>=20&&id<=27)?2:1);if(nv>L[j]){L[j]=nv;if(nv>1)qpush(j)}}}
  if(x<x1){const j=i+1,id=b[j];if(!LB[id]){const nv=v-(CLEAVES[id]||(id>=20&&id<=27)?2:1);if(nv>L[j]){L[j]=nv;if(nv>1)qpush(j)}}}
  if(z>z0){const j=i-W,id=b[j];if(!LB[id]){const nv=v-(CLEAVES[id]||(id>=20&&id<=27)?2:1);if(nv>L[j]){L[j]=nv;if(nv>1)qpush(j)}}}
  if(z<z1){const j=i+W,id=b[j];if(!LB[id]){const nv=v-(CLEAVES[id]||(id>=20&&id<=27)?2:1);if(nv>L[j]){L[j]=nv;if(nv>1)qpush(j)}}}
  if(y>YB){const j=i-WD,id=b[j];if(!LB[id]){const nv=v-(CLEAVES[id]||(id>=20&&id<=27)?2:1);if(nv>L[j]){L[j]=nv;if(nv>1)qpush(j)}}}
  if(y<YT-1){const j=i+WD,id=b[j];if(!LB[id]){const nv=v-(CLEAVES[id]||(id>=20&&id<=27)?2:1);if(nv>L[j]){L[j]=nv;if(nv>1)qpush(j)}}}}}
function spreadRegion(L,x0,x1,z0,z1,YT,YB){for(const _ of spreadRegionG(L,x0,x1,z0,z1,YT,YB)){}}
let lightDoneCbs=[],LJ=null,LJ_B=null; /* LJ_B: regiao em andamento (sobrevive a troca de janela) */
function lightUpdate(){if(!world.mY){LBS=[];LJ=null;LJ_B=null;lightDirty=false;computeLight();const cbs=lightDoneCbs;lightDoneCbs=[];for(const f of cbs)f();return}
 const dl=Math.min(typeof STREAM_DL!=='undefined'&&STREAM_DL?STREAM_DL:Infinity,performance.now()+(typeof screen!=='undefined'&&screen==='loadscr'?CH.streaming.orcamentoMsCarregando:SH.luz.orcamentoMsPorFrame));
 while(LJ||LBS.length){if(!LJ){LJ_B=LBS.shift();LJ=lightRegionG(LJ_B)}
  let r;do{r=LJ.next()}while(!r.done&&performance.now()<dl); /* para no deadline, continua no proximo frame */
  if(!r.done)break;LJ=null;LJ_B=null;if(r.value){LBS=[];break}
  if(performance.now()>=dl)break}
 lightDirty=!!LJ||LBS.length>0;if(!lightDirty){if(lightRemesh.size){for(const k of lightRemesh)dirty.add(k);lightRemesh.clear();DIRTYV++}if(lightDoneCbs.length){const cbs=lightDoneCbs;lightDoneCbs=[];for(const f of cbs)f()}}}
function* lightRegionG(B){LIGHT_EPOCH++;{const cx0=Math.max(0,(B[0]-1)>>4),cx1=Math.min(W/CS-1,(B[1]+1)>>4),cz0=Math.max(0,(B[2]-1)>>4),cz1=Math.min(D/CS-1,(B[3]+1)>>4);for(let cx=cx0;cx<=cx1;cx++)for(let cz=cz0;cz<=cz1;cz++)LIGHT_CH.set(cx+','+cz,LIGHT_EPOCH)} /* 0.27 sombra: job de mesh empacotado durante o recalculo (sky zerado) e descartado mesmo se a luz final voltar igual a antiga */
 const x0=Math.max(0,B[0]),x1=Math.min(W-1,B[1]),z0=Math.max(0,B[2]),z1=Math.min(D-1,B[3]);
 if((x1-x0+1)*(z1-z0+1)>W*D*.85){computeLight();return true}
 const b=world.blocks,WD=W*D,YB=Math.max(0,B[4]||0),YT=Math.min(H,Math.max((world.mY||0)+5,(B[5]||0)+1),(B[5]===undefined?H:B[5]+1));let hm=0;
 for(let y=YB;y<YT;y++){if(y%8===0)yield;for(let z=z0;z<=z1;z++){const i0=idx(x0,y,z),i1=i0+(x1-x0)+1;OLDS.set(sky.subarray(i0,i1),i0);OLDB.set(blkL.subarray(i0,i1),i0)}}
 _ljSnap={x0,x1,z0,z1,yb:YB,yt:YT}; /* daqui pra frente sky/blkL zeram: quem desenha le OLDS/OLDB (luz antiga) */
 {const _amb=dimDef().sky.ambientLight,_sun=dimDef().sky.sun; /* 0.53: fora do loop por celula */
 for(let z=z0;z<=z1;z++){if(z%4===0)yield;for(let x=x0;x<=x1;x++){let open=true,v=YT>=H||YT>(world.mY||0)?15:sky[idx(x,YT,z)];for(let y=YT-1;y>=YB;y--){const i=x+W*z+WD*y,id=b[i];blkL[i]=0;sky[i]=_amb;
   if(open){if(id!==AIR&&!CGLASS[id]&&id!==TORCH&&!CROSS[id]&&!isTorchW(id)&&id!==OFENCE&&!isBtn(id)){open=false;if(y>hm)hm=y}else if(_sun){sky[i]=v;if(v<15&&v>0)v--}}}}}} /* ceu da borda preservado */
 for(let y=YB;y<YT;y++){if(y%8===0)yield;for(let z=z0;z<=z1;z++){let i=idx(x0,y,z);for(let x=x0;x<=x1;x++,i++){const e=emit(b[i]);if(e)blkL[i]=e}}}
 if(dimDef().sky.sun)yield* spreadRegionG(sky,x0,x1,z0,z1,YT,YB);
 yield* spreadRegionG(blkL,x0,x1,z0,z1,YT,YB);
 if(hm>(world.mY||0))world.mY=hm;const NC=W/CS;
 for(let y=YB;y<YT;y++){if(y%8===0)yield;for(let z=z0;z<=z1;z++){let i=idx(x0,y,z);for(let x=x0;x<=x1;x++,i++)if(OLDS[i]!==sky[i]||OLDB[i]!==blkL[i]){const ca=Math.max(0,(x-1)>>4),cb=Math.min(NC-1,(x+1)>>4),da=Math.max(0,(z-1)>>4),db=Math.min(D/CS-1,(z+1)>>4);for(let cx=ca;cx<=cb;cx++)for(let cz=da;cz<=db;cz++){dirty.add(cx+','+cz);LIGHT_CH.set(cx+','+cz,LIGHT_EPOCH);DIRTYV++}}}}
 _ljSnap=null;return false}
function lightRegion(B){let r;const g=lightRegionG(B);do{r=g.next()}while(!r.done);return r.value}
const OLDS=new Uint8Array(N),OLDB=new Uint8Array(N);
/* troca de janela: a luz dos blocos reaproveitados anda junto com eles (mesmo deslocamento).
   Sem isto sky/blkL ficavam nas coordenadas da janela velha e, ao remontar, a superfície
   onde antes tinha montanha nascia com céu 0 — a parede preta de sombra. copyWithin trata
   a sobreposição como cópia com snapshot, linha a linha. */
function shiftLight(dx,dz){const x0=Math.max(0,-dx),x1=Math.min(W,W-dx),z0=Math.max(0,-dz),z1=Math.min(D,D-dz);if(x1<=x0||z1<=z0)return;
 const off=dx+W*dz,len=x1-x0;
 for(const L of [sky,blkL])for(let y=0;y<H;y++){if(dz<0){for(let z=z1-1;z>=z0;z--){const d=idx(x0,y,z);L.copyWithin(d,d+off,d+off+len)}}else for(let z=z0;z<z1;z++){const d=idx(x0,y,z);L.copyWithin(d,d+off,d+off+len)}}} /* 0.27 sombra: dz<0 em ordem crescente duplicava faixas de luz (cascata) */
const inSnap=(x,y,z)=>_ljSnap&&x>=_ljSnap.x0&&x<=_ljSnap.x1&&z>=_ljSnap.z0&&z<=_ljSnap.z1&&y>=_ljSnap.yb&&y<_ljSnap.yt;
const skyRaw=(x,y,z)=>y>=H||x<0||z<0||x>=W||z>=D?15:y<0?0:inSnap(x,y,z)?OLDS[idx(x,y,z)]:sky[idx(x,y,z)], blkRaw=(x,y,z)=>inb(x,y,z)?(inSnap(x,y,z)?OLDB[idx(x,y,z)]:blkL[idx(x,y,z)]):0;
const dimCell=(x,y,z)=>{if(!inb(x,y,z))return false;const b=world.blocks[idx(x,y,z)];return lightBlock(b)&&!isOpaque(b)};
function nbMax(fn,x,y,z){let m=0;for(let k=0;k<6;k++){const v=fn(x+(k===0)-(k===1),y+(k===2)-(k===3),z+(k===4)-(k===5));if(v>m)m=v}return m}
const skyAt=(x,y,z)=>{const v=skyRaw(x,y,z);return v||!dimCell(x,y,z)?v:nbMax(skyRaw,x,y,z)}, blkAt=(x,y,z)=>{const v=blkRaw(x,y,z);return v||!dimCell(x,y,z)?v:nbMax(blkRaw,x,y,z)};
const CORN=FACES.map(F=>{const ax=F.d.findIndex(v=>v),t=[0,1,2].filter(a=>a!==ax);return F.c.map(c=>{const a=[0,0,0],b=[0,0,0];a[t[0]]=c[t[0]]?1:-1;b[t[1]]=c[t[1]]?1:-1;return [a,b]})});
const AOFI=[1,1,3,0,2,2] /* indice do sombreamento da face p/ codificar AO */,TRI=[0,3,2,0,2,1],TRIF=[1,0,3,1,3,2];

const edgeBox=(e,t)=>{const dx=DX[e],dz=DZ[e];return dx>0?[1-t,0,0,1,1,1]:dx<0?[0,0,0,t,1,1]:dz>0?[0,0,1-t,1,1,1]:[0,0,0,1,1,t]};
const isSmall=i=>i===TORCH||isTorchW(i)||isPlant(i);
const smallBoxes=id=>id===TORCH?[[7/16,0,7/16,9/16,10/16,9/16]]:isTorchW(id)?(()=>{const k=id-TORW,cx=.5+DX[k]*.31,cz=.5+DZ[k]*.31;return [[cx-.1,.2,cz-.1,cx+.1,.85,cz+.1]]})():CTALL[id]?[[.1,0,.1,.9,.8,.9]]:[[.3,0,.3,.7,.6,.7]];
const dNb=(id,x,y,z,d)=>{const n=get(x+DX[d&3],y,z+DZ[d&3]);return isDoor(n)&&((n-DOOR0)&3)===((id-DOOR0)&3)};
function hingeOf(id,x,y,z){if(x===undefined)return 1;const k=(id-DOOR0)&3;if(dNb(id,x,y,z,k+1))return 3;return 1}
const stHb=(d,b)=>{b=b.slice();if(d===0)b[2]=Math.max(b[2],.5);else if(d===1)b[0]=Math.max(b[0],.5);else if(d===2)b[5]=Math.min(b[5],.5);else b[3]=Math.min(b[3],.5);return b};
/* st(d): direção da escada vizinha (mesma metade) ou -1. Devolve as caixas com quina, ou null se for escada reta (cornerOnly) */
function stairCorner(k,top,st,ok,cornerOnly){const hb=stHb,y0=top?0:.5,y1=top?.5:1,base=top?[0,.5,0,1,1,1]:[0,0,0,1,.5,1],full=[0,y0,0,1,y1,1],res=[base];
 if(ok){const take=d=>st(d)!==k;
  const f=st(k);if(f>=0&&(f&1)!==(k&1)&&take((f+2)&3)){res.push(hb(f,hb(k,full)));return res}
  const bk=st((k+2)&3);if(bk>=0&&(bk&1)!==(k&1)&&take(bk)){res.push(hb(k,full));res.push(hb(bk,hb((k+2)&3,full)));return res}}
 if(cornerOnly)return null;res.push(hb(k,full));return res}
const geoStairBoxes=(id,x,y,z)=>{const G=GEO[id];if(!G||!G.stair||x===undefined)return null;const top=G.stair.top;
 return stairCorner(G.stair.k,top,d=>{const n=get(x+DX[d],y,z+DZ[d]),g=GEO[n];return g&&g.stair&&g.stair.top===top?g.stair.k:-1},true,true)};
function shapeBoxes(id,x,y,z,col){
 if(GEO[id]!==undefined){const G=GEO[id];if(col&&G.nocol)return [];const sb=geoStairBoxes(id,x,y,z);return sb||geoBoxes(id,G,x,y,z,col)}
 if(isChest(id))return [[.0625,0,.0625,.9375,.875,.9375]];
 if(id===OFENCE){const B=[[6/16,0,6/16,10/16,col?1.5:1,10/16]],w0=col?6/16:7/16,w1=col?10/16:9/16;
  for(let k=0;k<4;k++){const n=get(x+DX[k],y,z+DZ[k]);if(n!==OFENCE&&!isOpaque(n))continue;const dx=DX[k],pos=dx>0||DZ[k]>0,a0=pos?10/16:0,a1=pos?1:6/16;
   for(const [y0,y1] of col?[[0,1.5]]:[[6/16,9/16],[12/16,15/16]])B.push(dx?[a0,y0,w0,a1,y1,w1]:[w0,y0,a0,w1,y1,a1])}
  return B}
 if(isSlab(id))return [id===OSLAB?[0,0,0,1,.5,1]:[0,.5,0,1,1,1]];
 if(isStair(id)){const o=id-STAIR0,k=o>>1,top=o&1,y0=top?0:.5,y1=top?.5:1;
  const r=stairCorner(k,top,(d)=>{const n=get(x+DX[d],y,z+DZ[d]);return isStair(n)&&((n-STAIR0)&1)===top?(n-STAIR0)>>1:-1},x!==undefined);if(r)return r;
  return null}
 if(isDoor(id)){const o=id-DOOR0,k=o&3;return [edgeBox((o>>2)&1?(k+hingeOf(id,x,y,z))&3:(k+2)&3,3/16)]}
 if(isTrap(id)){const o=id-TRAP0,k=o&3;if((o>>2)&1)return [edgeBox(k,3/16)];return [o>>3?[0,13/16,0,1,1,1]:[0,0,0,1,3/16,1]]}
 if(isBtn(id)){const o=id-BTN0,f=o%6,d=o>=6?1/16:2/16;
  if(f===0)return [[5/16,0,6/16,11/16,d,10/16]];if(f===1)return [[5/16,1-d,6/16,11/16,1,10/16]];
  const k=f-2,dx=DX[k];return [dx>0?[1-d,6/16,5/16,1,10/16,11/16]:dx<0?[0,6/16,5/16,d,10/16,11/16]:DZ[k]>0?[5/16,6/16,1-d,11/16,10/16,1]:[5/16,6/16,0,11/16,10/16,d]]}
 return []}
/* ---------- selection_box / collision_box ----------
   selection_box: onde a mira bate, interage e desenha o outline.
   collision_box: onde o jogador/mob colide (0,0,0 = atravessa).
   Sem o campo no JSON, deriva do modelo: escada/laje/cerca/porta/alçapão/
   botão/baú e geometry já devolvem as caixas quebradas de shapeBoxes;
   planta/tocha usam smallBoxes; bloco comum é o cubo cheio.
   Campo presente no JSON sempre manda (inclusive [] / [0,0,0] = sem caixa). */
const FULLBOX=[[0,0,0,1,1,1]];
function selectionBoxes(id,x,y,z){const e=SELBOX[id];if(e)return e;
 if(isSmall(id))return smallBoxes(id);
 if(isShape(id))return shapeBoxes(id,x,y,z,false);
 const b=SELBOX[bs(id)];if(b)return b;
 return isWater(id)?[]:FULLBOX}
function collisionBoxes(id,x,y,z){const e=COLBOX[id];if(e)return e;
 if(isBtn(id))return [];
 if(isShape(id))return shapeBoxes(id,x,y,z,true);
 const b=COLBOX[bs(id)];if(b)return b;
 return isSolid(id)?FULLBOX:[]}
const itemBoxes=id=>GEO[id]!==undefined?GEO[id].boxes:id===OFENCE?[[6/16,0,6/16,10/16,1,10/16],[7/16,6/16,0,9/16,9/16,1],[7/16,12/16,0,9/16,15/16,1]]:id===OSLAB?[[0,0,0,1,.5,1]]:id===OSTAIR?[[0,0,0,1,.5,1],[0,.5,.5,1,1,1]]:id===OTRAP?[[0,0,0,1,3/16,1]]:id===OBUTTON?[[5/16,6/16,0,11/16,10/16,2/16]]:null;
/* uma caixa: textura cortada pelas coordenadas, sem esticar */
function boxQuads(out,b,ox,oy,oz,tile,faceOk,light){
 for(let i=0;i<6;i++){if(!faceOk(i))continue;const F=FACES[i],t=tile(i),tu=(t%8)*16,tv=(t/8|0)*16,L=light(i);
  for(const k of TRI){const c=F.c[k],px=c[0]?b[3]:b[0],py=c[1]?b[4]:b[1],pz=c[2]?b[5]:b[2];let u,v;
   if(i===0){u=1-pz;v=1-py}else if(i===1){u=pz;v=1-py}else if(i<4){u=px;v=pz}else if(i===4){u=px;v=1-py}else{u=1-px;v=1-py}
   out.push(ox+px,oy+py,oz+pz,(tu+.02+u*15.96)/128,(tv+.02+v*15.96)/128,packL(L[0],L[1]),0,F.s) /* 0.29: bau/shape escuro era luz crua no lugar do packL */}}}
function meshShape(out,id,x,y,z,rx,rz){
 if(GEO[id]!==undefined&&GEO[id].dyn)return; /* 0.35: textura cheia/animacao desenha dinamico, fora do chunk */
 if(GEO[id]!==undefined){const sb=geoStairBoxes(id,x,y,z);if(!sb){meshGeo(out,GEO[id],id,x,y,z,rx,rz);return}
  for(const b of sb)boxQuads(out,b,rx,y,rz,i=>FACE_TILES(id,i)??8,i=>{const a=i>>1,sg=i&1?-1:1,cd=sg>0?b[a+3]:b[a];if(sg>0?cd<.999:cd>.001)return true;const f=FACES[i];return !isOpaque(get(x+f.d[0],y+f.d[1],z+f.d[2]))},i=>{const f=FACES[i],nx=x+f.d[0],ny=y+f.d[1],nz=z+f.d[2];return [Math.max(skyAt(x,y,z),skyAt(nx,ny,nz))/15,Math.max(blkAt(x,y,z),blkAt(nx,ny,nz))/15]});return}
 for(const b0 of shapeBoxes(id,x,y,z,false)){let b=b0;
  if(isChest(id)||CCHEST[id]){const p=chestPartner([x,y,z]);if(p){b=b0.slice();const dx=p[0]-x,dz=p[2]-z;
   if(dx>0)b[3]=1;else if(dx<0)b[0]=0;if(dz>0)b[5]=1;else if(dz<0)b[2]=0}} /* 0.29: bau duplo conectado no visual */
  boxQuads(out,b,rx,y,rz,
  i=>{const big=[b[3]-b[0],b[4]-b[1],b[5]-b[2]][i>>1]<.3;return isChest(id)?FACE_TILES(id,i):isDoor(id)?(big?(doorUp(id)?54:53):8):isTrap(id)&&big?55:8},
  i=>{const a=i>>1,sg=i&1?-1:1,cd=sg>0?b[a+3]:b[a];if(sg>0?cd<.999:cd>.001)return true;const f=FACES[i];return !isOpaque(get(x+f.d[0],y+f.d[1],z+f.d[2]))},
  i=>{const f=FACES[i],nx=x+f.d[0],ny=y+f.d[1],nz=z+f.d[2];return [Math.max(skyAt(x,y,z),skyAt(nx,ny,nz))/15,Math.max(blkAt(x,y,z),blkAt(nx,ny,nz))/15]})}}
function rayBoxes(o,d,c,boxes,max){let best=null;
 for(const b of boxes){let t0=0,t1=max,ax=-1,sg=0,ok=true;
  for(let a=0;a<3&&ok;a++){const lo=c[a]+b[a],hi=c[a]+b[a+3];
   if(Math.abs(d[a])<1e-9){if(o[a]<lo||o[a]>hi)ok=false;continue}
   let ta=(lo-o[a])/d[a],tb=(hi-o[a])/d[a],q=-1;if(ta>tb){[ta,tb]=[tb,ta];q=1}
   if(ta>t0){t0=ta;ax=a;sg=q}if(tb<t1)t1=tb;if(t0>t1)ok=false}
  if(ok&&ax>=0&&(!best||t0<best.t))best={t:t0,ax,sg}}
 return best}
const TPAL=new Float32Array(128*3).fill(1),TPM=new Map();let TPN=1;gl.uniform3fv(U.tp,TPAL);
let _pureTints=false;
function tintPal(rgb){
 /* COR PURA NUNCA VIRA "MAIS PROXIMA": a paleta tem 128 vagas (0.21: era 64,
    46 puras + so 17 de mistura = fronteira quadriculada) e as misturas de
    transicao entre biomas enchiam tudo; quando a savana pura chegava depois,
    ela caia na cor mais proxima ja registrada e a grama saia verde de outro
    bioma. Agora as cores puras de todos os biomas (grama/folhagem/seca) e os
    tints fixos entram primeiro; mistura de transicao usa o que sobrar. */
 if(!_pureTints){_pureTints=true;
  for(const id in CM.biomas){const m=CM.biomas[id];
   tintPal(hexRGB(m[0],DEF_GRASS).map((v,i)=>v/GRASS_REF[i]));
   tintPal(hexRGB(m[1],DEF_LEAVES));
   tintPal(hexRGB(m[2]||m[0],DEF_GRASS).map((v,i)=>v/DRY_REF[i]));
   tintPal(plantTint(hexRGB(m[0],DEF_GRASS)))}
  for(const hx of ['#30bb0b','#59ae30','#619961','#77ab2f','#80a755','#aea42a','#e07b24','#3f76e4'])tintPal(hexRGB(hx,[1,1,1]))}
 let c=rgb.map(v=>Math.max(0,Math.min(3.5,v))); /* teto 3.5: multiplicador da grama compensa textura escura */const mx=Math.max(...c);if(mx<.12)c=mx>0?c.map(v=>v*.12/mx):[.12,.12,.12]; /* anti-preto sem tocar cor normal */const k=c.map(v=>Math.round(v*31)).join(',');let i=TPM.get(k);if(i)return i;
 if(TPN>=127){let bi=1,bd=1e9;for(let j=1;j<TPN;j++){const d=(TPAL[j*3]-c[0])**2+(TPAL[j*3+1]-c[1])**2+(TPAL[j*3+2]-c[2])**2;if(d<bd){bd=d;bi=j}}TPM.set(k,bi);return bi} /* paleta cheia: cor mais proxima, nunca preto */
 i=TPN++;TPM.set(k,i);TPAL.set(c,i*3);gl.uniform3fv(U.tp,TPAL);return i}
let _tm=null,_tmK='';
function biomeAtCol(x,z){if(world&&world.flat&&world.dim==='overworld')return{id:'plains',name:'Planície'};if(!world||!world.gen)return null;const k=world.dim+'|'+(world.ox||0)+','+(world.oz||0)+','+world.gen.seed+','+(world.genV||1);if(_tmK!==k||!_tm){_tmK=k;_tm=new Array(W*D)}const i=x+W*z;let b=_tm[i];if(b===undefined){try{const def=typeof dimDef==='function'?dimDef():null;b=def&&def.biomes&&def.biomes.length&&typeof dimBiomeAt==='function'?dimBiomeAt(def,world.gen,(world.ox||0)+x,(world.oz||0)+z):world.gen.col((world.ox||0)+x,(world.oz||0)+z).b}catch{b=null}_tm[i]=b}return b} /* 0.54: bioma da dimensao custom (cache por janela/dimensao) */
const _cmCache=new Map(),_cmColCache=new Map(),_tgCache=new Map();let _cmVer=0;
function biomeColSafe(x,z){if(world&&world.flat&&world.dim==='overworld')return{id:'plains',name:'Planície'};if(x>=0&&x<W&&z>=0&&z<D)return biomeAtCol(x,z);
 try{if(!world||!world.gen)return null;const ax=(world.ox||0)+x,az=(world.oz||0)+z,k=world.gen.seed+'|'+(world.genV||1)+'|'+ax+','+az;
  let b=_cmColCache.get(k);if(b===undefined){b=world.gen.col(ax,az).b;if(_cmColCache.size>8192)_cmColCache.clear();_cmColCache.set(k,b)}return b}catch{return null}}
/* 0.120 fog color de cada bioma (biomes/*.json fog_color): mistura suave
   amostrando os biomas num raio de 12 blocos ao redor (peso gaussiano), entao
   atravessar a fronteira funde a cor em vez de trocar de uma vez. */
function biomeFogAt(x,z){let r=0,g=0,b=0,ws=0;
 for(const dz of[-12,-6,0,6,12])for(const dx of[-12,-6,0,6,12]){
  const bm=biomeColSafe(Math.floor(x)+dx,Math.floor(z)+dz),c=bm&&(bm.fogC||(typeof DEFBIOME!=='undefined'&&DEFBIOME&&DEFBIOME.fogC));
  if(!c)continue;const w=Math.exp(-(dx*dx+dz*dz)/72);r+=c[0]*w;g+=c[1]*w;b+=c[2]*w;ws+=w}
 return ws?[r/ws,g/ws,b/ws]:null}
function biomeTint(b,kind){const id=b&&b.id;let c=_cmCache.get(id);
 if(!c){const m=(id&&CM.biomas[id])||CM.biomas.plains;const g=hexRGB(m[0],DEF_GRASS),dr=hexRGB(m[2]||m[0],DEF_GRASS);
  c=[g.map((v,i)=>v/GRASS_REF[i]),hexRGB(m[1],DEF_LEAVES),dr.map((v,i)=>v/DRY_REF[i]),plantTint(g)];_cmCache.set(id,c)}
 return kind==='grass'?c[0]:kind==='dry'?c[2]:kind==='plant'?c[3]:c[1]}
/* cor da coluna = degradacao suave entre biomas: janela Hann de raio CM.raio
   (8 = funde por ate 8 blocos de cada lado da fronteira, savana degradando ate
   virar selva, sem degrau de um bloco so, sem faixa de cor estranha no meio e
   sem xadrez; longe da fronteira, cor pura do bioma). O vertice guarda os DOIS
   biomas dominantes + mistura 0..31 e o shader interpola: a paleta so tem cor
   pura (nunca enche de mistura nem cai na "mais proxima" errada, que era o que
   quadriculava a fronteira). Resultado em cache por chunk, sem remesh ao andar. */
function tintGrid(X0,Z0){const ck=(typeof world!=='undefined'&&world&&world.gen?world.dim+'|'+world.gen.seed+'|'+(world.genV||1)+'|'+(world.ox||0)+','+(world.oz||0):'')+'|'+_cmVer+'|'+X0+','+Z0;
 const hit=_tgCache.get(ck);if(hit)return hit;
 const R=CM.raio,gI=new Uint32Array(256),lI=new Uint32Array(256),dI=new Uint32Array(256),pI=new Uint32Array(256);
 const pure=b=>[tintPal(biomeTint(b,'grass')),tintPal(biomeTint(b,'leaves')),tintPal(biomeTint(b,'dry')),tintPal(biomeTint(b,'plant'))];
 const pack3=(pA,pB,mx,o)=>{gI[o]=pA[0]+(mx?pB[0]:pA[0])*128+mx*16384;lI[o]=pA[1]+(mx?pB[1]:pA[1])*128+mx*16384;dI[o]=pA[2]+(mx?pB[2]:pA[2])*128+mx*16384;pI[o]=pA[3]+(mx?pB[3]:pA[3])*128+mx*16384};
 if(!R){const cache=new Map();for(let z=0;z<CS;z++)for(let x=0;x<CS;x++){const b=biomeColSafe(X0+x,Z0+z),k=b&&b.id;let p=cache.get(k);if(!p){p=pure(b);cache.set(k,p)}pack3(p,p,0,x+16*z)}return{gI,lI,dI,pI}}
 const S=CS+2*R,ids=[],idxOf=new Map(),bi=new Int16Array(S*S);
 for(let z=0;z<S;z++)for(let x=0;x<S;x++){const b=biomeColSafe(X0-R+x,Z0-R+z),k=b&&b.id;let i=idxOf.get(k);
  if(i===undefined){i=ids.length;idxOf.set(k,i);ids.push(b)}bi[x+S*z]=i}
 const pures=ids.map(pure),n=ids.length;
 if(n===1){const p=pures[0];
  gI.fill(p[0]*129);lI.fill(p[1]*129);dI.fill(p[2]*129);pI.fill(p[3]*129);
  const out={gI,lI,dI,pI};if(_tgCache.size>128)_tgCache.clear();_tgCache.set(ck,out);return out} /* chunk dentro de um bioma so: cor pura */
 const W1=[];for(let d=-R;d<=R;d++)W1.push(.5+.5*Math.cos(Math.PI*d/(R+1))); /* Hann: peso some na ponta do raio */
 const tmp=new Float32Array(S*CS*n); /* passagem horizontal dos pesos por bioma (separavel = barato) */
 for(let z=0;z<S;z++)for(let x=0;x<CS;x++){const o=(z*CS+x)*n,row=z*S+x+R;
  for(let dx=-R;dx<=R;dx++)tmp[o+bi[row+dx]]+=W1[dx+R]}
 const wts=new Float32Array(n);
 for(let z=0;z<CS;z++)for(let x=0;x<CS;x++){wts.fill(0);
  for(let dz=-R;dz<=R;dz++){const wz=W1[dz+R],o=((z+R+dz)*CS+x)*n;
   for(let i=0;i<n;i++)wts[i]+=tmp[o+i]*wz}
  let i1=0,i2=-1;for(let i=1;i<n;i++){if(wts[i]>wts[i1]){i2=i1;i1=i}else if(i2<0||wts[i]>wts[i2])i2=i}
  const mx=i2<0?0:Math.round(wts[i2]/(wts[i1]+wts[i2])*31);
  pack3(pures[i1],i2<0?pures[i1]:pures[i2],mx,x+16*z)}
 const out={gI,lI,dI,pI};if(_tgCache.size>128)_tgCache.clear();_tgCache.set(ck,out);return out}
let _tg=null; /* grade de cor do chunk em montagem (buildChunk local) */
const TSEL=(id,face)=>{const s=TINTB[id];if(!s)return null;return face===2?(s.up??s.all):face===3?(s.down??s.all):(s.side??s.all)};
function tintIdx(id,face,x,z){const k=TSEL(id,face);if(!k)return 0;if(k[0]==='#'){const i=tintPal(hexRGB(k,[1,1,1]));return i+i*128}
 if(_tg&&x>=_tg.X0&&x<_tg.X0+CS&&z>=_tg.Z0&&z<_tg.Z0+CS)return (k==='grass'?_tg.gI:k==='dry'?_tg.dI:k==='plant'?_tg.pI:_tg.lI)[(x-_tg.X0)+16*(z-_tg.Z0)];
 {const i=tintPal(biomeTint(biomeColSafe(x,z),k));return i+i*128}}
/* Faixa vertical de mesh: NÃO monta caverna profunda invisível.
   Superfície/voo: só ~28 blocos abaixo dos pés (ravina/entrada de caverna sem buraco),
   topo no terreno/construção. Embaixo da terra: faixa centrada no jogador (-24/+36).
   Histerese quantizada em 8: só remonta quando o jogador sai da zona confortável da faixa. */
const bandFor=(cy,sky,mY,nether)=>{const top=Math.min(H-1,(mY||cy)+3);let lo,hi;
 const FV=CH.faixaVertical;
 if(nether){lo=cy-FV.abaixoNether;hi=Math.min(127,cy+FV.acimaNether)}
 else if(sky>=10){lo=Math.min(cy-FV.abaixoDosPesSuperficie,top-24);hi=top}
 else{lo=cy-FV.abaixoSubterraneo;hi=Math.min(top,cy+FV.acimaSubterraneo)}
 lo=Math.max(0,Math.floor(lo/8)*8);hi=Math.min(H-1,hi);
 return [lo,hi]};
let BAND=null,BAND_EPOCH=0;
function meshBand(){if(!world)return [0,H-1];if(lightDirty&&BAND)return BAND; /* 0.27: sky zerado no recalculo virava a faixa e remontava 25 chunks 2x (lag+sombra) */const cy=Math.floor(me.pos[1]);
 const sky=!dimDef().sky.sun?0:skyAt(Math.floor(me.pos[0]),Math.min(H-1,cy+1),Math.floor(me.pos[2]));
 const d=bandFor(cy,sky,world.mY,dimDef().template!=='overworld');
 if(!BAND)BAND=d;
 else if(cy<BAND[0]+14||cy>BAND[1]-14||d[0]<BAND[0]-8||d[0]>BAND[0]+24||d[1]>BAND[1]+8||d[1]<BAND[1]-24){
  if(d[0]!==BAND[0]||d[1]!==BAND[1]){BAND=d;BAND_EPOCH++;DIRTYV++;
   for(let cx=0;cx<W/CS;cx++)for(let cz=0;cz<D/CS;cz++)dirty.add(cx+','+cz)}}
 return BAND}
function chunkBand(cx,cz){const [ymin,ymax]=meshBand(),X0=cx*CS,Z0=cz*CS,B=world.blocks;
 for(let y=ymax;y>=ymin;y--)for(let z=Z0;z<Z0+CS;z++){let i=idx(X0,y,z);for(let x=0;x<CS;x++,i++)if(B[i])return [ymin,Math.min(ymax,y+3)]}
 return [ymin,ymin-1]}
/* 0.32 modelo do fogo: em cima de bloco = chama cruzada normal; grudado na
   lateral = chama plana encostada na parede subindo; embaixo de bloco =
   chama pendurada (textura invertida), igual os GIFs dele. */
function fireModel(dbl,x,y,z,rx,rz){const t=FACE_TILES(ID.fire,0),u=(t%8)*16,v=(t/8|0)*16;
 const U0=u/128,V0=v/128,U1=(u+16)/128,V1=(v+16)/128,c=fireConn(x,y,z);
 const cross=(flip)=>{for(const q of [[[rx,y+1,rz],[rx+1,y+1,rz+1],[rx+1,y,rz+1],[rx,y,rz]],[[rx+1,y+1,rz],[rx,y+1,rz+1],[rx,y,rz+1],[rx+1,y,rz]]])
  quad(dbl,q,U0,flip?V1:V0,U1,flip?V0:V1,1,1,1)};
 if(c.below||(!c.above&&!c.sides.length)){cross(false);return}
 for(const [a,b] of c.sides){const o=.06; /* plano encostado na face da parede */
  if(a===1)quad(dbl,[[rx+1-o,y+1,rz],[rx+1-o,y+1,rz+1],[rx+1-o,y,rz+1],[rx+1-o,y,rz]],U0,V0,U1,V1,1,1,1);
  else if(a===-1)quad(dbl,[[rx+o,y+1,rz+1],[rx+o,y+1,rz],[rx+o,y,rz],[rx+o,y,rz+1]],U0,V0,U1,V1,1,1,1);
  else if(b===1)quad(dbl,[[rx+1,y+1,rz+1-o],[rx,y+1,rz+1-o],[rx,y,rz+1-o],[rx+1,y,rz+1-o]],U0,V0,U1,V1,1,1,1);
  else quad(dbl,[[rx,y+1,rz+o],[rx+1,y+1,rz+o],[rx+1,y,rz+o],[rx,y,rz+o]],U0,V0,U1,V1,1,1,1)}
 if(c.above)cross(true)} /* pendurado no teto */
/* 0.32 modelo do fogo: em cima de bloco = chama cruzada normal; grudado na
   lateral = chama plana encostada na parede subindo; embaixo de bloco =
   chama pendurada (textura invertida), igual os GIFs dele. */
function fireModel(dbl,x,y,z,rx,rz){const t=FACE_TILES(ID.fire,0),u=(t%8)*16,v=(t/8|0)*16;
 const U0=u/128,V0=v/128,U1=(u+16)/128,V1=(v+16)/128,c=fireConn(x,y,z);
 const cross=(flip)=>{for(const q of [[[rx,y+1,rz],[rx+1,y+1,rz+1],[rx+1,y,rz+1],[rx,y,rz]],[[rx+1,y+1,rz],[rx,y+1,rz+1],[rx,y,rz+1],[rx+1,y,rz]]])
  quad(dbl,q,U0,flip?V1:V0,U1,flip?V0:V1,1,1,1)};
 if(c.below||(!c.above&&!c.sides.length)){cross(false);return}
 for(const [a,b] of c.sides){const o=.06; /* plano encostado na face da parede */
  if(a===1)quad(dbl,[[rx+1-o,y+1,rz],[rx+1-o,y+1,rz+1],[rx+1-o,y,rz+1],[rx+1-o,y,rz]],U0,V0,U1,V1,1,1,1);
  else if(a===-1)quad(dbl,[[rx+o,y+1,rz+1],[rx+o,y+1,rz],[rx+o,y,rz],[rx+o,y,rz+1]],U0,V0,U1,V1,1,1,1);
  else if(b===1)quad(dbl,[[rx+1,y+1,rz+1-o],[rx,y+1,rz+1-o],[rx,y,rz+1-o],[rx+1,y,rz+1-o]],U0,V0,U1,V1,1,1,1);
  else quad(dbl,[[rx,y+1,rz+o],[rx+1,y+1,rz+o],[rx+1,y,rz+o],[rx,y,rz+o]],U0,V0,U1,V1,1,1,1)}
 if(c.above)cross(true)} /* pendurado no teto */
function buildChunk(cx,cz){const opq=[],cut=[],dbl=[],water=[],fx=[],X0=cx*CS,Z0=cz*CS,[ymin,ymax]=chunkBand(cx,cz);_tg=Object.keys(TINTB).length?{X0,Z0,...tintGrid(X0,Z0)}:null;
 for(let y=ymin;y<=ymax;y++)for(let z=Z0;z<Z0+CS;z++)for(let x=X0;x<X0+CS;x++){const id=world.blocks[idx(x,y,z)];if(!id)continue;const rx=x-X0,rz=z-Z0;
  if(id===TORCH){fx.push([rx+.5,y+.68,rz+.5]);FACES.forEach((f,i)=>{if(i===3)return;const pts=f.c.map(c=>[rx+7/16+c[0]*2/16,y+c[1]*10/16,rz+7/16+c[2]*2/16]);
     quad(dbl,pts,(64+7)/128,(16+6)/128,(64+9)/128,(16+(i===2?8:16))/128,skyAt(x,y,z)/15,1,1)});continue}
  if(isTorchW(id)){const k=id-TORW,sx=DX[k],sz=DZ[k];fx.push([rx+.5+sx*.19,y+.88,rz+.5+sz*.19]);FACES.forEach((f,i)=>{if(i===3)return;
     const pts=f.c.map(c=>{const hh=c[1]*10/16,off=.4375-.25*(hh/(10/16));return [rx+7/16+c[0]*2/16+sx*off,y+.2+hh,rz+7/16+c[2]*2/16+sz*off]});
     quad(dbl,pts,(64+7)/128,(16+6)/128,(64+9)/128,(16+(i===2?8:16))/128,skyAt(x,y,z)/15,1,1)});continue}
  if(isShape(id)){meshShape(dbl,id,x,y,z,rx,rz);continue}
  if(isFire(id)){fx.push([rx+.5,y+.45,rz+.5]);fireModel(dbl,x,y,z,rx,rz);continue}
  if(id===ID.vine){const t=FACE_TILES(id,0),u=(t%8)*16,v=(t/8|0)*16,sk=skyAt(x,y,z)/15,bl=blkAt(x,y,z)/15,o=.06,vt=TINTB[id]?tintIdx(id,2,x,z):0; /* 0.59 vinha plana na parede/folha */
   let drew=false;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const nb=get(x+a,y,z+b);if(!isSolid(nb)&&!CLEAVES[nb])continue;drew=true;
    if(a===1)quad(dbl,[[rx+1-o,y+1,rz],[rx+1-o,y+1,rz+1],[rx+1-o,y,rz+1],[rx+1-o,y,rz]],u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,vt); else if(a===-1)quad(dbl,[[rx+o,y+1,rz+1],[rx+o,y+1,rz],[rx+o,y,rz],[rx+o,y,rz+1]],u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,vt);
    else if(b===1)quad(dbl,[[rx+1,y+1,rz+1-o],[rx,y+1,rz+1-o],[rx,y,rz+1-o],[rx+1,y,rz+1-o]],u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,vt);
    else quad(dbl,[[rx,y+1,rz+o],[rx+1,y+1,rz+o],[rx+1,y,rz+o],[rx,y,rz+o]],u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,vt)}
   if(!drew)for(const q of [[[rx,y+1,rz],[rx+1,y+1,rz+1],[rx+1,y,rz+1],[rx,y,rz]],[[rx+1,y+1,rz],[rx,y+1,rz+1],[rx,y,rz+1],[rx+1,y,rz]]])quad(dbl,q,u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,vt);
   continue}
  if(isPlant(id)){const t=FACE_TILES(id,0),u=(t%8)*16,v=(t/8|0)*16,sk=skyAt(x,y,z)/15,bl=blkAt(x,y,z)/15;for(const q of [[[rx,y+1,rz],[rx+1,y+1,rz+1],[rx+1,y,rz+1],[rx,y,rz]],[[rx+1,y+1,rz],[rx,y+1,rz+1],[rx,y,rz+1],[rx+1,y,rz]]])quad(dbl,q,u/128,v/128,(u+16)/128,(v+16)/128,sk,bl,1,TINTB[id]?tintIdx(id,2,x,z):0);continue}
  if(isLit(id)){const d=FACES[[4,0,5,1][(id-30)%4]].d;fx.push([rx+.5+d[0]*.55,y+.25,rz+.5+d[2]*.55])}
  const w=isWater(id),top=w&&!isWater(get(x,y+1,z))?Math.max(.15,level(id)/9):isLava(id)&&!isLava(get(x,y+1,z))?Math.max(.12,lavaLevel(id)/9):1;
  for(let i=0;i<6;i++){const f=FACES[i],nx=x+f.d[0],ny=y+f.d[1],nz=z+f.d[2],nb=get(nx,ny,nz);
   if(w){if(ny<0)continue;let yb=0;const yt=top;
    if(i===2){if(isWater(nb)||(isOpaque(nb)&&top>=1))continue;yb=top}else if(i===3){if(isWater(nb)||isOpaque(nb))continue}
    else{if(isOpaque(nb))continue;if(isWater(nb)){const nH=isWater(get(nx,ny+1,nz))?1:Math.max(.15,level(nb)/9);if(nH>=top-.001)continue;yb=nH}}
    const o2=isOpaque(nb),lx2=o2?x:nx,ly2=o2?y:ny,lz2=o2?z:nz,side=i<2||i>3,tu=48,tv=16,
     pts=f.c.map(c=>[rx+c[0],y+(i===2?top:i===3?0:(c[1]?yt:yb)),rz+c[2]]),
     va=side?(tv+.02+(1-yt)*15.96)/128:(tv+.02)/128,vb=side?(tv+.02+(1-yb)*15.96)/128:(tv+15.98)/128;
    quad(water,pts,(tu+.02)/128,va,(tu+15.98)/128,vb,skyAt(lx2,ly2,lz2)/15,Math.max(emit(id),blkAt(lx2,ly2,lz2))/15,f.s);continue}
   if(ny<0||isOpaque(nb))continue;if(w&&isWater(nb))continue;if(CTRANS[id]&&nb===id&&!CALLF[id])continue;if(CALLF[id]&&CTRANS[id]&&CTRANS[nb]&&CALLF[nb]&&(nx<x||ny<y||nz<z))continue;
   const t=FACE_TILES(id,i),u=(t%8)*16,v=(t/8|0)*16,own=isOpaque(nb),lx=own?x:nx,ly=own?y:ny,lz=own?z:nz;
   const u0=(u+.02)/128,v0=(v+.02)/128,u1=(u+15.98)/128,v1=(v+15.98)/128,e=emit(id);
   const pts=f.c.map(c=>[rx+c[0],y+c[1]*top,rz+c[2]]),sk0=skyAt(lx,ly,lz),bl0=Math.max(e,blkAt(lx,ly,lz)),TP=TINTB[id]&&!w?tintIdx(id,i,x,z):0;
   if(w){quad(water,pts,u0,v0,u1,v1,sk0/15,bl0/15,f.s);continue}
   const vs=[],oc=[],uv=i===3?[[u0,v1],[u1,v1],[u1,v0],[u0,v0]]:[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
   for(let k=0;k<4;k++){const [a,b]=CORN[i][k];let sk=sk0,bl=bl0,n=1;
    const ax=lx+a[0],ay=ly+a[1],az=lz+a[2],bx2=lx+b[0],by=ly+b[1],bz=lz+b[2],occ=(X,Y,Z)=>{const B=get(X,Y,Z);return isOpaque(B)||!!CLEAVES[B]},s1=occ(ax,ay,az),s2=occ(bx2,by,bz);
    const qx=ax+b[0],qy=ay+b[1],qz=az+b[2],s3=occ(qx,qy,qz);
    if(!s1){sk+=skyAt(ax,ay,az);bl+=Math.max(e,blkAt(ax,ay,az));n++}if(!s2){sk+=skyAt(bx2,by,bz);bl+=Math.max(e,blkAt(bx2,by,bz));n++}if(!s3&&!(s1&&s2)){sk+=skyAt(qx,qy,qz);bl+=Math.max(e,blkAt(qx,qy,qz));n++}
    const o=s1&&s2?3:s1+s2+s3;oc.push(o);vs.push([sk/n/15,bl/n/15,8+(COPQ[id]?4:0)+(AOFI[i]*8+(CLEAVES[id]?4:0)+(e?0:o))/16]) /* AO codificado: shader aplica so perto do jogador */}
   const out=COPQ[id]?opq:cut;for(const k of (oc[0]+oc[2]>oc[1]+oc[3]?TRIF:TRI)){const p=pts[k];out.push(p[0],p[1],p[2],uv[k][0],uv[k][1],packL(vs[k][0],vs[k][1]),TP,vs[k][2])}}}
 _tg=null;_lastData={opq,cut,dbl,water,fx};commitChunk(cx,cz,opq,cut,dbl,water,fx)}
/* ---------- threads de malha: chunks montados em Web Workers ---------- */
let MEPOCH=0;function dirtyClear(){dirty.clear();urgent.clear();lightRemesh.clear();lightDirty=false;_ljSnap=null;LBS=[];LJ=null;LJ_B=null;lightDoneCbs=[];MEPOCH++;if(typeof MP!=='undefined')MP.reset()} /* LJ=null: regiao de luz da janela velha nao continua na nova */
const ENGINE_SRC=(document.currentScript&&document.currentScript.src)||'';
const workerCount=hc=>Math.max(1,Math.min(CH.threads.maximo,hc||4)); /* 8 threads só pra chunks (ou o que o aparelho tiver) */
const chunkScore=(cx,cz,px,pz,vx,vz)=>{const dx=cx*CS+8-px,dz=cz*CS+8-pz,d=Math.hypot(dx,dz),sp=Math.hypot(vx,vz);
 return d-(sp>.5&&d>1?(dx*vx+dz*vz)/(d*sp)*CH.threads.bonusDirecaoMovimento:0)}; /* perto primeiro; na direção do movimento ganha bônus */
const MP={ws:[],ok:false,tried:false,inflight:new Map(),q:[],stale:true,jid:0,rr:0,
 start(){if(this.tried)return this.ok;this.tried=true;
  try{if(typeof Worker==='undefined'||cfg.threads===false)return false;const url=ENGINE_SRC?ENGINE_SRC.replace(/engine\.js/,'mesher.js'):'js/mesher.js?v=1798839600';
   const n=workerCount(navigator.hardwareConcurrency);
   for(let i=0;i<n;i++){const w=new Worker(url);w.onmessage=e=>this.msg(e.data);w.onerror=()=>this.fail('erro no worker');this.ws.push(w)}
   this.ok=true}catch(err){this.fail(String(err))}return this.ok},
 fail(why){if(!this.ok&&this.tried&&!this.ws.length)return;console.warn('threads de malha desligadas:',why);this.ok=false;this.ws.forEach(w=>w.terminate());this.ws=[];this.inflight.forEach((v,k)=>dirty.add(k));this.inflight.clear();this.q.length=0},
 tables(){const n=1024,mk=()=>new Uint8Array(n),OPQ=mk(),LB=mk(),EM=mk(),SHP=mk(),CTR=mk(),CALLF_=mk(),COPQ_=mk(),CR=mk(),WT=mk(),LV=mk(),LI=mk(),LEAF=mk(),FLM=mk(),SOL=mk(),ETR=mk(),TW=new Uint8Array(n).fill(255),FT=new Int16Array(n*6),TK=new Uint8Array(n*6);
  for(let id=0;id<n;id++){OPQ[id]=isOpaque(id)?1:0;LB[id]=lightBlock(id)?1:0;EM[id]=emit(id)|0;SHP[id]=isShape(id)?1:0;CTR[id]=CTRANS[id]?1:0;CALLF_[id]=CALLF[id];COPQ_[id]=COPQ[id];CR[id]=CROSS[id];WT[id]=isWater(id)?1:0;LV[id]=isLava(id)?lavaLevel(id):level(id);LI[id]=isLit(id)?1:0;LEAF[id]=CLEAVES[id]?1:0;if(isTorchW(id))TW[id]=id-TORW;FLM[id]=flammable(id)?1:0;SOL[id]=isSolid(id)?1:0;ETR[id]=(id===ID.netherrack||id===ID.magma_block)?1:0;
   for(let f=0;f<6;f++){let t=8;try{t=FACE_TILES(id,f)??8}catch{}FT[id*6+f]=t;const k=TINTB[id]?TSEL(id,f):null;TK[id*6+f]=!k?0:k[0]==='#'?100+tintPal(hexRGB(k,[1,1,1])):k==='grass'?1:k==='dry'?3:k==='plant'?4:2}}
  return {OPQ,LB,EM,SHP,CTR,CALLF:CALLF_,COPQ:COPQ_,CROSS:CR,WTR:WT,LVL:LV,LIT:LI,LEAF,TWK:TW,FT,TK,TORCH,BED:BEDROCK,FIRE:ID.fire||0,VINE:ID.vine||0,FLM,SOL,ETR}},
 pack(cx,cz){const M=3,RW=CS+2*M,X0=cx*CS,Z0=cz*CS,[ymin,ymax]=chunkBand(cx,cz),y0=Math.max(0,ymin-3),yc=Math.min(H-1,ymax+3),sz=RW*RW*(yc-y0+1),
   blocks=new Uint16Array(sz),skyA=new Uint8Array(sz).fill(15),blkA=new Uint8Array(sz),xa=Math.max(0,X0-M),xb=Math.min(W-1,X0+CS+M-1),B=world.blocks;
  for(let y=y0;y<=yc;y++)for(let zr=0;zr<RW;zr++){const z=Z0-M+zr;const o=RW*(zr+RW*(y-y0));if(z<0||z>=D){skyA.fill(15,o,o+RW);continue}
   const i0=idx(xa,y,z),i1=idx(xb,y,z)+1,d=o+(xa-X0+M);blocks.set(B.subarray(i0,i1),d);skyA.set(sky.subarray(i0,i1),d);blkA.set(blkL.subarray(i0,i1),d)}
  let gI=null,lI=null,dI=null,pI=null;if(Object.keys(TINTB).length){const tg=tintGrid(X0,Z0);gI=tg.gI;lI=tg.lI;dI=tg.dI;pI=tg.pI}
  return {t:'job',cx,cz,band:BAND_EPOCH,RW,M,X0,Z0,blocks,sky:skyA,blk:blkA,ao:true,H:yc-y0+1,gI:gI||new Uint32Array(256),lI:lI||new Uint32Array(256),dI:dI||new Uint32Array(256),pI:pI||new Uint32Array(256),ymin:ymin-y0,ymax:ymax-y0,yoff:y0}},
 pump(){if(!this.start())return false;
  if(this.stale){this.stale=false;const tb=this.tables();this.ws.forEach(w=>w.postMessage({t:'init',tbl:tb}))}
  const cap=this.ws.length;if(this.inflight.size>=cap)return true;
  const list=dirtySorted(),t0=performance.now(),maxSend=screen==='loadscr'?CH.upload.enviosPorFrameCarregando:CH.upload.enviosPorFrame,packBudget=screen==='loadscr'?8:Math.max(.5,STREAM_DL-t0);let sent=0;
  for(const [,k,a,b] of list){if(this.inflight.size>=cap||sent>=maxSend)break;if(sent&&performance.now()-t0>packBudget)break;
   if(this.inflight.has(k)||urgent.has(k))continue;dirty.delete(k);sent++;
   const j=this.pack(a,b);j.id=++this.jid;j.le=LIGHT_EPOCH;j.epoch=MEPOCH;const w=this.ws[this.rr++%this.ws.length];w.postMessage(j,[j.blocks.buffer,j.sky.buffer,j.blk.buffer]);this.inflight.set(k,j.id)}
  return true},
 msg(m){const k=m.cx+','+m.cz;if(m.t==='fail'){this.inflight.delete(k);this.fail(m.err);return}
  if((m.band!==undefined&&m.band!==BAND_EPOCH)||lightStaleFor(m.cx,m.cz,m.le)){if(this.inflight.get(k)===m.id)this.inflight.delete(k);dirty.add(k);DIRTYV++;return} /* job com luz/faixa velha: descarta e reenfileira (sem chunk preto) */ /* job de faixa velha: descarta e reenfileira */if((this.invalid.get(k)||0)>=m.id){if(this.inflight.get(k)===m.id)this.inflight.delete(k);return}
  if(this.inflight.get(k)===m.id)this.inflight.delete(k);this.q.push(m)},
 apply(){const t0=performance.now(),budget=screen==='loadscr'?10:Math.max(1,STREAM_DL-t0),maxUp=screen==='loadscr'?CH.upload.chunksPorFrameCarregando:CH.upload.chunksPorFrame;let up=0,bytesUp=0;
  if(this.q.length>2)this.q.sort((a,b)=>chunkScore(a.cx,a.cz,me.pos[0],me.pos[2],me.vel[0],me.vel[2])-chunkScore(b.cx,b.cz,me.pos[0],me.pos[2],me.vel[0],me.vel[2]));
  while(this.q.length&&up<maxUp&&performance.now()-t0<budget){const m=this.q[0],mb=(m.opq.byteLength+m.cut.byteLength+m.dbl.byteLength+m.water.byteLength);
   if(screen!=='loadscr'&&up&&bytesUp+mb>CH.upload.bytesPorFrame)break; /* teto de upload GPU por frame; o resto espera o proximo */
   this.q.shift();if(!world||m.id<this.minId||(this.invalid.get(m.cx+','+m.cz)||0)>=m.id)continue;
   if((m.band!==undefined&&m.band!==BAND_EPOCH)||lightStaleFor(m.cx,m.cz,m.le)){dirty.add(m.cx+','+m.cz);DIRTYV++;continue} /* luz mudou depois que o job chegou: nao commita mesh velho */
   up++;bytesUp+=mb;
   const X0=m.cx*CS,Z0=m.cz*CS;let dbl=m.dbl;
   if(m.shapes.length){const ex=[];for(let i=0;i<m.shapes.length;i+=4){const x=m.shapes[i],y=m.shapes[i+1],z=m.shapes[i+2];meshShape(ex,m.shapes[i+3],x,y,z,x-X0,z-Z0)}
    if(ex.length){const a=new Float32Array(dbl.length+ex.length);a.set(dbl);a.set(ex,dbl.length);dbl=a}}
   const fx=[];for(let i=0;i<m.fx.length;i+=3)fx.push([m.fx[i],m.fx[i+1],m.fx[i+2]]);
   commitChunk(m.cx,m.cz,m.opq,m.cut,dbl,m.water,fx)}},
 minId:0,invalid:new Map(),
 reset(){this.minId=this.jid+1;this.q.length=0;this.inflight.clear();this.stale=true}};

let _lastData=null,STREAM_DL=0; /* deadline global do trabalho adiavel do frame (luz/chunks/upload) */
function commitChunk(cx,cz,opq,cut,dbl,water,fx){const gx=(world.ox||0)/CS+cx,gz=(world.oz||0)/CS+cz,key=gx+','+gz,old=chunks.get(key)||{};chunks.set(key,{gx,gz,fx,band:BAND_EPOCH,stale:false,o:mesh(opq,old.o),c:mesh(cut,old.c),x:mesh(dbl,old.x),w:mesh(water,old.w)})}
const freeChunk=(c,k)=>{for(const q of [c.o,c.c,c.x,c.w])if(q)gl.deleteBuffer(q.buf);chunks.delete(k)};
let _dsCache=null,_dsKey='',DIRTYV=0;function dirtySorted(){const key=DIRTYV+'|'+dirty.size+'|'+(me.pos[0]>>4)+'|'+(me.pos[2]>>4)+'|'+Math.round(me.vel[0])+'|'+Math.round(me.vel[2])+'|'+MEPOCH;if(_dsCache&&key===_dsKey)return _dsCache;_dsKey=key;return _dsCache=[...dirty].map(k=>{const [a,b]=k.split(',').map(Number);return [chunkScore(a,b,me.pos[0],me.pos[2],me.vel[0],me.vel[2]),k,a,b]}).sort((x,y)=>x[0]-y[0])}
const markAll=()=>{for(let cx=0;cx<W/CS;cx++)for(let cz=0;cz<D/CS;cz++)dirty.add(cx+','+cz)};
function markAround(x,z,r){DIRTYV++;for(let cx=Math.max(0,(x-r)/CS|0);cx<=Math.min(W/CS-1,(x+r)/CS|0);cx++)for(let cz=Math.max(0,(z-r)/CS|0);cz<=Math.min(D/CS-1,(z+r)/CS|0);cz++)dirty.add(cx+','+cz)}
/* chunk editado perto do jogador: remonta na thread principal no proximo quadro,
   antes de desenhar. Sem bloco fantasma/invisivel esperando a fila dos workers,
   e varios edits no mesmo chunk viram uma remontagem so (sem perda de FPS). */
let _urgentEdit='';function markUrgent(x,z){_urgentEdit=(x>>4)+','+(z>>4);const cxs=[x>>4],czs=[z>>4];if((x&15)===0)cxs.push((x>>4)-1);if((x&15)===15)cxs.push((x>>4)+1);if((z&15)===0)czs.push((z>>4)-1);if((z&15)===15)czs.push((z>>4)+1);
 for(const cx of cxs)for(const cz of czs)if(cx>=0&&cz>=0&&cx<W/CS&&cz<D/CS)urgent.add(cx+','+cz)}
function flushUrgent(){if(!urgent.size)return 0;let built=0; /* 0.27 fantasma: monta JA (bloco quebrado some na hora) mesmo com luz recalculando; o chunk entra em lightRemesh e remonta com a luz final, sem assar sombra */const list=[...urgent].map(k=>{const [a,b]=k.split(',').map(Number);return [(k===_urgentEdit?0:1e4)+Math.hypot(a*CS+8-me.pos[0],b*CS+8-me.pos[2]),k,a,b]}).sort((x,y)=>x[0]-y[0]); /* chunk do edit primeiro: bloco some no 1o frame mesmo na fronteira */
 const t0=performance.now();for(const [,k,a,b] of list){if(t0&&performance.now()>Math.max(STREAM_DL,t0+2)&&performance.now()-t0>2)break;urgent.delete(k);if(lightDirty)lightRemesh.add(k);MP.invalid.set(k,MP.jid);if(MP.q.length)MP.q=MP.q.filter(m=>m.cx+','+m.cz!==k);buildChunk(a,b);built++;dirty.delete(k);
  if(screen!=='loadscr')break; /* 1 chunk urgente por frame: build local e caro no mobile */
  if(performance.now()-t0>6||performance.now()>STREAM_DL)break}DIRTYV++;return built}
function wake(x,y,z){for(const [a,b,c] of [[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])if(inb(x+a,y+b,z+c)){const i=idx(x+a,y+b,z+c);sandQ.add(i);waterQ.add(i);lavaQ.add(i)}
 for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(inb(x+a,y+1,z+b)&&isPlant(get(x+a,y+1,z+b)))sandQ.add(idx(x+a,y+1,z+b))}
const isFlow=i=>i>=21&&i<=27;
function recordTo(st,gx,y,gz,id,old){const k=gx+','+y+','+gz;if(isFlow(id)){st.flow.set(k,id);if(st.edits.has(k))st.edits.set(k,AIR);return}st.flow.delete(k);if(!(isFlow(old)&&id===AIR))st.edits.set(k,id)}
function record(gx,y,gz,id,old){recordTo(world,gx,y,gz,id,old)}
let NO_SUPPORT=0; /* 0.60: Cmd.paste liga durante a colagem */
function setBlock(x,y,z,id){if(!inb(x,y,z))return;if(id&&y>(world.mY||0))world.mY=y;const i=idx(x,y,z),old=world.blocks[i];if(old===id)return;saveDirty=true;if(world.host&&((isDoor(old)&&isDoor(id)&&dOpen(old)&&!dOpen(id))||(isTrap(old)&&isTrap(id)&&tOpen(old)&&!tOpen(id)))&&hitsPlayer(x,y,z,id))return;world.blocks[i]=id;if((GEO[id]&&(GEO[id].dyn||GEO[id].big))||(GEO[old]&&(GEO[old].dyn||GEO[old].big)))dynDirty=true;if(world.host&&ID.fire){if(id===ID.fire)fireSet.set(fireKey(x,y,z),0);else if(old===ID.fire)fireSet.delete(fireKey(x,y,z))}lightEdit(x,y,z,old,id);const gx=x+(world.ox||0),gz=z+(world.oz||0);if(world.inf)record(gx,y,gz,id,old);
 markAround(x,z,1);if(Math.hypot(x-me.pos[0],z-me.pos[2])<48)markUrgent(x,z);if(isStair(id)||isStair(old)||(GEO[id]&&GEO[id].stair)||(GEO[old]&&GEO[old].stair)||isDoor(id)||isDoor(old)){for(let d=0;d<4;d++)markAround(x+DX[d],z+DZ[d],1)}if(world.host){wake(x,y,z);netBatch.push(gx,y,gz,id);if(isBtn(id)&&id>=BTN0+6&&!(isBtn(old)&&old>=BTN0+6))powerOn(x,y,z);if(id===AIR)portalFrameBroken(x,y,z,old,setBlock);if(!NO_SUPPORT)supportBreak(x,y,z)}} /* 0.60: colar estrutura nao derruba dependente no meio */ /* 0.58: moldura quebrada apaga portal conectado (sincroniza) */
/* 0.28 apoio: bloco dependente (flor, planta grande, cana, cogumelo, tocha,
   botao, porta...) que perde o apoio quebra na hora com particulas da textura
   dele e drop do item, em cascata (cana/planta grande sobem quebrando).
   So o host decide e dropa; os edits vao no netBatch e o convidado ve a
   particula de cada segmento no applyNet, sem duplicar drop. Metade de cima
   da planta grande e da porta nao dropa (o drop e da metade de baixo). */
function supportBreak(x,y,z){
 for(const [a,b,c] of [[0,1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0],[1,1,0],[-1,1,0],[0,1,1],[0,1,-1]]){
  const nx=x+a,ny=y+b,nz=z+c;if(!inb(nx,ny,nz))continue;const id=get(nx,ny,nz);
  if(!id||supported(id,nx,ny,nz))continue;
  burst([nx,ny,nz],id);
  if(!isPortal(id)&&!DBLTOP[id]&&!(isDoor(id)&&doorUp(id))){const bb=baseOf(id); /* 0.58: portal apagando nao dropa */
   for(const [did,n] of rollDrops(Object.hasOwn(DROPS,bb)?DROPS[bb]:[{id:bb}]))dropItem(did,n,[nx+.5,ny+.4,nz+.5])}
  setBlock(nx,ny,nz,AIR)}}
/* 0.58: quebrar bloco da moldura conectado a portal apaga o portal inteiro
   (flood nos blocos de portal conectados), igual Minecraft. Vale qualquer
   portal (Nether/Teste/pack): moldura = obsidiana ou frameBlock do JSON.
   setter=setBlock no host (sincroniza no netBatch), dimSet na predicao do
   convidado. Portal nao dropa item ao apagar. */
function portalEraseConnected(sx,sy,sz,setter){
 const seen=new Set(),stack=[[sx,sy,sz]],cells=[];
 while(stack.length&&cells.length<4096){const [x,y,z]=stack.pop(),k=x+','+y+','+z;
  if(seen.has(k)||!inb(x,y,z)||!isPortal(get(x,y,z)))continue;seen.add(k);cells.push([x,y,z]);
  for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])stack.push([x+a,y+b,z+c])}
 for(const [x,y,z] of cells){burst([x,y,z],get(x,y,z),3);setter(x,y,z,AIR)}
 return cells.length}
function portalFrameBroken(x,y,z,oldId,setter){
 portalIdSet();
 if(oldId!==ID.obsidian&&!_portalFrameIds.has(oldId))return 0;
 let n=0;
 for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])
  if(isPortal(get(x+a,y+b,z+c)))n+=portalEraseConnected(x+a,y+b,z+c,setter);
 return n}
const validId=id=>Number.isInteger(id)&&(id===AIR||VALID[id]===1||isFurn(id)||isWater(id)||isLava(id)||(id>=128&&id<SEND));
/* mudança que veio da rede: pode estar fora da minha janela */
function applyNet(gx,y,gz,id){if(![gx,y,gz].every(Number.isInteger)||y<0||y>=H||!validId(id))return;const x=gx-(world.ox||0),z=gz-(world.oz||0);
 if(inb(x,y,z)){const old=get(x,y,z);if(!world.host&&Math.hypot(x-me.pos[0],z-me.pos[2])>48){world.blocks[idx(x,y,z)]=id;if(id&&y>(world.mY||0))world.mY=y;if(world.inf)record(gx,y,gz,id,old);lightEdit(x,y,z,old,id);markAround(x,z,1);return} /* 0.27: edit longe tambem suja mesh/luz, senao fantasma ao aproximar */if(!world.host&&id===AIR&&CFALL[old])fall.push({id:old,gx:gx+.5,y,gz:gz+.5,vy:0,vis:1});if(!world.host&&CFALL[id]&&old!==id){let bi=-1,bd=1e9;for(let i=0;i<fall.length;i++){const f=fall[i];if(f.vis&&Math.floor(f.gx)===gx&&Math.floor(f.gz)===gz&&Math.abs(f.y-y)<bd){bd=Math.abs(f.y-y);bi=i}}if(bi>=0)fall.splice(bi,1)}if(old!==id&&Math.hypot(x-me.pos[0],z-me.pos[2])<40){if(id===AIR&&old!==AIR&&!isWater(old)&&!CFALL[old]){burst([x,y,z],old,7);snd(old,'break',.8)}else if(old===AIR&&id!==AIR&&!isWater(id)&&!isFlow(id)&&!CFALL[id])snd(id,'place',.8)}setBlock(x,y,z,id)}else if(world.inf){record(gx,y,gz,id,AIR);if(world.host)netBatch.push(gx,y,gz,id)}}
function wakeWater(x0,x1,z0,z1){x0=x0===undefined?0:Math.max(0,x0);x1=x1===undefined?W-1:Math.min(W-1,x1);z0=z0===undefined?0:Math.max(0,z0);z1=z1===undefined?D-1:Math.min(D-1,z1);
 for(let y=0;y<H;y++)for(let z=z0;z<=z1;z++){let i=idx(x0,y,z);for(let x=x0;x<=x1;x++,i++)if(isFlow(world.blocks[i]))waterQ.add(i)}if(world.inf)for(const [k,id] of world.edits){if(id!==WATER)continue;const p=k.split(',');const x=p[0]-world.ox,z=p[2]-world.oz;if(inb(x,+p[1],z))wake(x,+p[1],z)}}
const xyz=i=>[i%W,i/(W*D)|0,(i/W|0)%D];
const solidCube=n=>isSolid(n)&&!isShape(n);
/* cana: apoio terra/grama/areia com agua do lado do apoio (mesma altura), ou outra cana embaixo */
function caneOk(x,y,z){const u=get(x,y-1,z);if(u===ID.sugar_cane)return true;
 if(u!==ID.grass&&u!==ID.dirt&&u!==ID.sand)return false;
 for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(isWater(get(x+a,y-1,z+b)))return true;return false}
function supported(id,x,y,z){
 if(isFire(id))return fireConnected(x,y,z); /* 0.32: fogo so conectado a bloco */
 if(isPortal(id)){portalIdSet();const ax=_portalAxis[id]||[1,0],
   ok=(dx,dy,dz)=>{const n=get(x+dx,y+dy,z+dz);return n===ID.obsidian||_portalFrameIds.has(n)||isPortal(n)};
  return ok(ax[0],0,ax[1])||ok(-ax[0],0,-ax[1])||ok(0,-1,0)} /* 0.52: moldura do JSON segura o portal */
 if(CTORCH[id])return isSolid(get(x,y-1,z));
 if(id===TORCH)return isSolid(get(x,y-1,z));
 if(DBLTOP[id])return get(x,y-1,z)===DBLTOP[id];
 if(id===ID.sugar_cane)return caneOk(x,y,z);
 if(id===ID.vine)return get(x,y+1,z)===ID.vine||[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>{const n=get(x+a,y,z+b);return isSolid(n)||CLEAVES[n]}); /* 0.59 vinha gruda na lateral ou pendura de outra vinha */
 if(id===ID.pale_hanging_moss){const u=get(x,y+1,z);return u===ID.pale_hanging_moss||u===ID.pale_oak_leaves||u===ID.pale_moss_block||isSolid(u)}
 if(id===ID.mangrove_propagule){const u=get(x,y-1,z),po=PLACEON[id];if(po&&po.has(u))return true; /* plantado */
  return get(x,y+1,z)===ID.mangrove_leaves} /* ou pendurado na folha do mangue */
 if(isPlant(id)){const u=get(x,y-1,z),po=PLACEON[id];return po?po.has(u):isSolid(u)}
 if(isTorchW(id)){const k=id-TORW;return solidCube(get(x+DX[k],y,z+DZ[k]))}
 if(isBtn(id)){const f=(id-BTN0)%6;if(f===0)return solidCube(get(x,y-1,z));if(f===1)return solidCube(get(x,y+1,z));const k=f-2;return solidCube(get(x+DX[k],y,z+DZ[k]))}
 if(isDoor(id)){if(doorUp(id)){const l=get(x,y-1,z);return isDoor(l)&&!doorUp(l)}return isSolid(get(x,y-1,z))&&isDoor(get(x,y+1,z))}
 return true}
/* botão de madeira: liga por 1,5 s e abre portas e alçapões por perto */
function hitsPlayer(x,y,z,id){const ps=[me.pos,...[...Net.players.values()].filter(p=>(p.dim||'overworld')===world.dim).map(p=>local(p.pos))];
 for(const b of collisionBoxes(id,x,y,z)){const y0=isDoor(id)?y-doorUp(id):y+b[1],y1=isDoor(id)?y-doorUp(id)+2:y+b[4];
  for(const p of ps)if(p[0]+.3>x+b[0]&&p[0]-.3<x+b[3]&&p[1]+1.8>y0&&p[1]<y1&&p[2]+.3>z+b[2]&&p[2]-.3<z+b[5])return true}return false}
function powerOn(x,y,z){world.pw=world.pw||[];const ox=world.ox||0,oz=world.oz||0,rec={k:[x+ox,y,z+oz],t:1.5,op:[]};
 for(let dx=-3;dx<=3;dx++)for(let dy=-2;dy<=2;dy++)for(let dz=-3;dz<=3;dz++){const a=x+dx,b=y+dy,c=z+dz,id=get(a,b,c);
  if(isDoor(id)&&!doorUp(id)&&!dOpen(id)){const up=get(a,b+1,c);if(isDoor(up)){setBlock(a,b,c,id+4);setBlock(a,b+1,c,up+4);rec.op.push([a+ox,b,c+oz])}}
  else if(isTrap(id)&&!tOpen(id)){setBlock(a,b,c,id+4);rec.op.push([a+ox,b,c+oz])}}
 world.pw.push(rec)}
function pwTick(dt){const L=world.pw;if(!L||!L.length)return;const ox=world.ox||0,oz=world.oz||0;
 for(let i=L.length;i--;){const r=L[i];r.t-=dt;if(r.t>0)continue;L.splice(i,1);const bx=r.k[0]-ox,bz=r.k[2]-oz,b=get(bx,r.k[1],bz);if(isBtn(b)&&b>=BTN0+6)setBlock(bx,r.k[1],bz,b-6);
  const left=[];
  for(const q of r.op){const [gx,y,gz]=q,a=gx-ox,c=gz-oz,id=get(a,y,c);
   if(isDoor(id)&&dOpen(id)&&!doorUp(id)){const up=get(a,y+1,c);setBlock(a,y,c,id-4);if(isDoor(up))setBlock(a,y+1,c,up-4);if(dOpen(get(a,y,c)))left.push(q)}
   else if(isTrap(id)&&tOpen(id)){setBlock(a,y,c,id-4);if(tOpen(get(a,y,c)))left.push(q)}}
  if(left.length)L.push({k:r.k,t:.4,op:left})}}
/* 0.65: entidade pertence ao chunk onde esta. Chunk descarregado (fora da
   distancia de chunks de qualquer jogador da dimensao, ou fora da janela)
   = entidade CONGELADA: sem tick, sem movimento, sem fusivel/idade contar,
   sem interacao, sem despawn e sem teleporte pro chunk do jogador.
   Chunk recarregou = descongela e continua de onde parou. */
function chunkLoadedPos(p){if(!world||!p||!p.every(Number.isFinite))return true;
 if(p[0]<0||p[2]<0||p[0]>=W||p[2]>=D)return false;
 const R=Math.max(2,cfg.dist|0||4),cx=Math.floor(p[0]/16),cz=Math.floor(p[2]/16);
 const near=q=>Math.abs(Math.floor(q[0]/16)-cx)<=R&&Math.abs(Math.floor(q[2]/16)-cz)<=R;
 if(near(me.pos))return true;
 for(const o of Net.players.values()){if((o.dim||'overworld')!==world.dim)continue;if(near(local(o.goal||o.pos)))return true}
 return false}
const entFrozen=p=>!chunkLoadedPos(p);
function shiftEnts(dx,dz){if(!dx&&!dz)return;
 for(const e of [...mobs,...drops,...orbs,...parts,...projs,...(typeof TNTS!=='undefined'?TNTS:[])]){e.pos[0]-=dx;e.pos[2]-=dz;if(e.goal){e.goal[0]-=dx;e.goal[2]-=dz}}}
function sandTick(){const list=[...sandQ];sandQ.clear();list.sort((a,b)=>a-b);if(list.length>400){for(const i of list.splice(400))sandQ.add(i)}for(const i of list){const id=world.blocks[i],[x,y,z]=xyz(i);if(entFrozen([x+.5,y,z+.5])){sandQ.add(i);continue} /* 0.65: areia em chunk descarregado nao vira entidade */
  if(id&&!supported(id,x,y,z)){burst([x,y,z],id);setBlock(x,y,z,AIR);if(world.host&&!(isDoor(id)&&doorUp(id))&&!DBLTOP[id]){const b=baseOf(id);for(const [did,n] of rollDrops(Object.hasOwn(DROPS,b)?DROPS[b]:[{id:b}]))dropItem(did,n,[x+.5,y+.4,z+.5])}continue}
  if(!CFALL[id]||y===0)continue;const u=get(x,y-1,z);if(!isSolid(u)){setBlock(x,y,z,AIR);fall.push({id,gx:x+(world.ox||0)+.5,y:y,gz:z+(world.oz||0)+.5,vy:0})}}}
const fall=[];
function fallTick(dt){for(let i=fall.length;i--;){const f=fall[i],x=Math.floor(f.gx-(world.ox||0)),z=Math.floor(f.gz-(world.oz||0));if(entFrozen([f.gx-(world.ox||0),f.y,f.gz-(world.oz||0)]))continue; /* 0.65: bloco caindo congelado no chunk dele */f.vy=Math.max(f.vy-26*dt,-30);let ny=f.y+f.vy*dt;const fy=Math.floor(ny-.001);
   const u=fy<0?BEDROCK:get(x,fy,z);if(fy<0||isSolid(u)||isShape(u)){const ly=Math.max(1,fy+1);fall.splice(i,1);if(f.vis)continue;if(inb(x,ly,z)){const c=get(x,ly,z);if(!isSolid(c))setBlock(x,ly,z,f.id);else if(inb(x,ly+1,z))setBlock(x,ly+1,z,f.id)}sandQ.add(idx(x,Math.min(H-1,ly+1),z));continue}
   f.y=ny;if(isWater(u))f.vy*=.9}}
function settleFall(){for(let i=fall.length;i--;){const f=fall[i];if(entFrozen([f.gx-(world.ox||0),f.y,f.gz-(world.oz||0)]))continue; /* 0.65: congelado fica no ar, guardado no save */fall.splice(i,1);if(f.vis)continue;const x=Math.floor(f.gx-(world.ox||0)),z=Math.floor(f.gz-(world.oz||0));let y=Math.max(1,Math.floor(f.y));while(y>1&&!isSolid(get(x,y-1,z)))y--;if(inb(x,y,z)&&!isSolid(get(x,y,z)))setBlock(x,y,z,f.id)}}
function drawFall(vp,f){const it=itemMesh(f.id),p=[f.gx-(world.ox||0),f.y,f.gz-(world.oz||0)],l=lightFor(p);gl.uniform3f(U.ov,1,l[0],l[1]);gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);gl.uniformMatrix4fv(U.m,false,chain(vp,T(p[0],p[1],p[2]),S(.98)));draw(it.m);gl.uniform3f(U.ov,0,0,0)}
const SIDES=[[1,0],[-1,0],[0,1],[0,-1]];
/* terra arada: molha em tempo aleatorio com agua ate 4 blocos (mesma altura ou
   1 acima) ou chuva; sem agua seca; seca sem planta em cima volta a terra.
   Amostragem aleatoria perto do jogador (host), custo fixo pequeno. */
/* 0.31 fogo: espalha por inflamaveis, apaga com agua/chuva, queima um tempo
   aleatorio e apaga sem inflamavel do lado (netherrack/magma mantem). Tick
   amostrado com teto: conjunto de fogos conhecidos (cap 64/tick) + amostras
   aleatorias perto do jogador pra lava inflamar e fogo de save acordar. */
const fireSet=new Map(); /* chave dim,x,y,z (global) -> idade em ticks */
const WOODP=/^(oak|spruce|birch|jungle|acacia)_/;
let _slugOf=null;
function slugOf(id){const b=baseOf(id);if(_slugOf&&_slugOf[b]!==undefined)return _slugOf[b];_slugOf={};for(const k in ID)_slugOf[ID[k]]=k;return _slugOf[b]||''} /* 0.79: cache montado no meio do reload de dados nao prende slug vazio */
function flammable(id){if(!id||isFire(id)||isPortal(id))return 0;const s=slugOf(id);
 if(CLEAVES[id])return 60;if(isPlant(id))return 100;
 if(WOODP.test(s)||s==='crafting_table'||s==='chest'||s==='mushroom_stem'||s.endsWith('_mushroom_block'))return 20;
 return 0}
/* 0.32: fogo nao flutua. Conectado = em cima de bloco solido (inflamavel,
   netherrack/magma eternos ou qualquer solido) ou grudado na lateral/embaixo
   de bloco inflamavel. Quebrar o apoio apaga via supportBreak; fogo antigo
   flutuando apaga no tick. */
function fireConn(x,y,z){const below=get(x,y-1,z),above=get(x,y+1,z);
 const sides=[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>flammable(get(x+a,y,z+b)));
 return {below:isSolid(below)||below===ID.netherrack||below===ID.magma_block,
  eternal:below===ID.netherrack||below===ID.magma_block,
  above:!!flammable(above),sides}}
function fireConnected(x,y,z){const c=fireConn(x,y,z);return c.below||c.above||c.sides.length>0}
/* 0.32: fogo nao flutua. Conectado = em cima de bloco solido (inflamavel,
   netherrack/magma eternos ou qualquer solido) ou grudado na lateral/embaixo
   de bloco inflamavel. Quebrar o apoio apaga via supportBreak; fogo antigo
   flutuando apaga no tick. */
function fireConn(x,y,z){const below=get(x,y-1,z),above=get(x,y+1,z);
 const sides=[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>flammable(get(x+a,y,z+b)));
 return {below:isSolid(below)||below===ID.netherrack||below===ID.magma_block,
  eternal:below===ID.netherrack||below===ID.magma_block,
  above:!!flammable(above),sides}}
function fireConnected(x,y,z){const c=fireConn(x,y,z);return c.below||c.above||c.sides.length>0}
const fireKey=(x,y,z)=>world.dim+','+(x+(world.ox||0))+','+y+','+(z+(world.oz||0));
let fireAcc=0;
function fireTick(dt){if(!world||!world.host||!ID.fire)return;fireAcc+=dt;if(fireAcc<.25)return;fireAcc=0;
 const near=(x,y,z)=>{for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])
   if(flammable(get(x+dx,y+dy,z+dz)))return true;return false};
 const process=(x,y,z)=>{if(!inb(x,y,z)||get(x,y,z)!==ID.fire){fireSet.delete(fireKey(x,y,z));return}
  const k=fireKey(x,y,z),age=(fireSet.get(k)||0)+1;fireSet.set(k,age);
  const conn=fireConn(x,y,z),eternal=conn.eternal;
  if(!conn.below&&!conn.above&&!conn.sides.length){edit(x,y,z,AIR);fireSet.delete(k);return} /* flutuando: apaga na hora */
  for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]])
   if(isWater(get(x+dx,y+dy,z+dz))){edit(x,y,z,AIR);fireSet.delete(k);return}
  if(precipAt(x,z,y)===1&&skyAt(x,y+1,z)>=14&&Math.random()<.5){edit(x,y,z,AIR);fireSet.delete(k);return}
  /* queima o inflamavel do lado (vira fogo) */
  for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]]){
   const n=get(x+dx,y+dy,z+dz),fl=flammable(n);
   if(n===ID.tnt&&typeof igniteTntBlock==='function')igniteTntBlock(x+dx,y+dy,z+dz); /* 0.65: fogo encostado acende TNT em uns segundos */
   if(fl&&Math.random()<fl/2400){/* fogo nasce na superficie do inflamavel (celula de ar conectada a ele);
     sem ar ao redor, consome o bloco e vira fogo no lugar dele */
    const bx=x+dx,by=y+dy,bz=z+dz;let placed=false;
    for(const [ax,ay,az] of [[0,1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0]]){
     const nx=bx+ax,ny=by+ay,nz=bz+az;
     if(inb(nx,ny,nz)&&get(nx,ny,nz)===AIR&&fireConnected(nx,ny,nz)){burst([bx,by,bz],n,5);edit(nx,ny,nz,ID.fire);placed=true;break}}
    if(!placed){burst([bx,by,bz],n,5);edit(bx,by,bz,ID.fire)}}}
  /* espalha pra ar encostado em inflamavel (ate 1 lado, 2 acima) */
  for(let t=0;t<1;t++){const dx=(Math.random()*3|0)-1,dz=(Math.random()*3|0)-1,dy=(Math.random()*3|0)-1;
   const nx=x+dx,ny=y+dy,nz=z+dz;
   if(inb(nx,ny,nz)&&get(nx,ny,nz)===AIR&&fireConnected(nx,ny,nz)&&Math.random()<.03)edit(nx,ny,nz,ID.fire)}
  if(!eternal&&!near(x,y,z)&&age>1+Math.random()*3){edit(x,y,z,AIR);fireSet.delete(k)}};
 let n=0;for(const k of [...fireSet.keys()]){if(n++>=64)break;
  const [dm,gx,y,gz]=k.split(',');if(dm!==world.dim)continue;
  process(+gx-(world.ox||0),+y,+gz-(world.oz||0))}
 for(let t=0;t<96;t++){const x=Math.floor(me.pos[0])+(Math.random()*65|0)-32,
   z=Math.floor(me.pos[2])+(Math.random()*65|0)-32,y=Math.floor(me.pos[1])+(Math.random()*25|0)-12;
  if(!inb(x,y,z))continue;const id=get(x,y,z);
  if(id===ID.fire)process(x,y,z);
  else if(isLava(id)){for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])
    if(get(x+dx,y+dy,z+dz)===ID.tnt&&typeof igniteTntBlock==='function')igniteTntBlock(x+dx,y+dy,z+dz); /* 0.65: lava encostada acende TNT */
   if(Math.random()<.04){ /* lava inflama inflamavel perto */
   const dx=(Math.random()*3|0)-1,dz=(Math.random()*3|0)-1,dy=Math.random()<.5?1:2;
   if(inb(x+dx,y+dy,z+dz)&&get(x+dx,y+dy,z+dz)===AIR&&fireConnected(x+dx,y+dy,z+dz))edit(x+dx,y+dy,z+dz,ID.fire)}}}}
function farmTick(){if(!ID.farmland||dimOf()!=='overworld')return;
 for(let n=0;n<96;n++){const x=Math.floor(me.pos[0])+(Math.random()*65|0)-32,z=Math.floor(me.pos[2])+(Math.random()*65|0)-32,y=Math.floor(me.pos[1])+(Math.random()*17|0)-8;
  if(!inb(x,y,z))continue;const id=get(x,y,z);if(id!==ID.farmland&&id!==ID.farmland_wet)continue;
  let wet=precipAt(x,z,y)===1;
  if(!wet)outer:for(let dx=-4;dx<=4;dx++)for(let dz=-4;dz<=4;dz++)for(const dy of [0,1])if(isWater(get(x+dx,y+dy,z+dz))){wet=true;break outer}
  if(wet&&id===ID.farmland)setBlock(x,y,z,ID.farmland_wet);
  else if(!wet&&id===ID.farmland_wet)setBlock(x,y,z,ID.farmland);
  else if(!wet&&id===ID.farmland&&!isPlant(get(x,y+1,z))&&Math.random()<.25)setBlock(x,y,z,ID.dirt)}}
function liquidReact(x,y,z){const id=get(x,y,z);if(!isWater(id)&&!isLava(id))return false;
 for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const nx=x+a,ny=y+b,nz=z+c,n=get(nx,ny,nz);
  if(isWater(id)&&isLava(n)){setBlock(nx,ny,nz,lavaLevel(n)>=8?ID.obsidian:ID.cobblestone);snd(n,'interact',.7);return true}
  if(isLava(id)&&isWater(n)){setBlock(x,y,z,lavaLevel(id)>=8?ID.obsidian:ID.cobblestone);snd(id,'interact',.7);return true}}return false}
function lavaTick(){const list=[...lavaQ];lavaQ.clear();if(list.length>300){for(const i of list.splice(300))lavaQ.add(i)}const changes=[];
 for(const i of list){const id=world.blocks[i];if(!isLava(id))continue;const [x,y,z]=xyz(i);if(liquidReact(x,y,z))continue;const l=lavaLevel(id),under=get(x,y-1,z),step=world.dim==='nether'?1:2;
  if(l<8){let best=0;for(const [a,b] of SIDES)best=Math.max(best,lavaLevel(get(x+a,y,z+b))-step);const want=isLava(get(x,y+1,z))?7:best;
   if(want!==l){changes.push([x,y,z,want<=0?AIR:lavaId(want)]);continue}}
  if(under===AIR||under===TORCH||isPlant(under)||(isLava(under)&&lavaLevel(under)<7))changes.push([x,y-1,z,900]);
  else if(isWater(under))changes.push([x,y,z,l>=8?ID.obsidian:ID.cobblestone]);
  else if(isSolid(under)||isLava(under))for(const [a,b] of SIDES){const n=get(x+a,y,z+b),nl=l-step;
   if(nl>0&&inb(x+a,y,z+b)&&(n===AIR||n===TORCH||isPlant(n)||(isLava(n)&&lavaLevel(n)<nl)))changes.push([x+a,y,z+b,lavaId(nl)])}}
 for(const [x,y,z,id] of changes){const cur=get(x,y,z);if(cur===AIR||isLava(cur)||isPlant(cur)||cur===TORCH)setBlock(x,y,z,id)}}
function waterTick(){const list=[...waterQ];waterQ.clear();if(list.length>400){for(const i of list.splice(400))waterQ.add(i)}const changes=[];
 if(!dimDef().water.enabled){for(const i of list)if(isWater(world.blocks[i])){const [x,y,z]=xyz(i);setBlock(x,y,z,AIR)}return} /* 0.52: agua desligada na dimensao evapora */
 for(const i of list){const id=world.blocks[i];if(!isWater(id))continue;const [x,y,z]=xyz(i);if(liquidReact(x,y,z))continue;let l=level(id);const under=get(x,y-1,z);
  if(l<8){let best=0,src=0;for(const [a,b] of SIDES){const n=get(x+a,y,z+b);best=Math.max(best,level(n)-1);if(n===WATER)src++}
   let want=isWater(get(x,y+1,z))?7:best;if(src>=2&&(isSolid(under)||under===WATER))want=8;
   if(want!==l){changes.push([x,y,z,want<=0?AIR:want===8?WATER:28-want]);continue}}
  if(under===AIR||under===TORCH||(isWater(under)&&level(under)<7))changes.push([x,y-1,z,21]);
  else if(isSolid(under)||under===WATER)for(const [a,b] of SIDES){const n=get(x+a,y,z+b),nl=l-1;if(nl>0&&inb(x+a,y,z+b)&&(n===AIR||n===TORCH||(isWater(n)&&level(n)<nl)))changes.push([x+a,y,z+b,28-nl])}}
 for(const [x,y,z,id] of changes)setBlock(x,y,z,id)}

/* RLE + base64 */
/* pack do mundo: v1 = [id u8][count u16]; v2 (prefixo U2:) = [id u16][count u16],
   so quando existe bloco com id>255 (0.27). Mundo antigo abre igual. */
function pack(b){let big=false;for(let i=0;i<b.length;i++)if(b[i]>255){big=true;break}
 const o=new Uint8Array(b.length*(big?4:3));let p=0;for(let i=0;i<b.length;){const v=b[i];let n=1;while(i+n<b.length&&b[i+n]===v&&n<65535)n++;if(big){o[p++]=v&255;o[p++]=v>>8}else o[p++]=v;o[p++]=n&255;o[p++]=n>>8;i+=n}
 let s='';for(let i=0;i<p;i+=32768)s+=String.fromCharCode.apply(null,o.subarray(i,Math.min(p,i+32768)));return (big?'U2:':'')+btoa(s)}
function unpack(str){const big=String(str).startsWith('U2:'),s=atob(big?String(str).slice(3):str),b=new Uint16Array(N),st=big?4:3;let p=0;
 for(let i=0;i+st-1<s.length&&p<N;i+=st){const v=big?s.charCodeAt(i)|s.charCodeAt(i+1)<<8:s.charCodeAt(i),n=s.charCodeAt(i+st-2)|s.charCodeAt(i+st-1)<<8;b.fill(v,p,p+n);p+=n}return b}

/* ---------- jogador ---------- */
const me={pos:[40,30,40],vel:[0,0,0],yaw:0,pitch:0,ground:false,fly:false,phase:0,amp:0,cam:0,body:0,turning:false,crouch:0,swingT:9,swings:0,swingO:9,swingsO:0};
const swing=()=>{stopEmote();if(OFFSWAP){if(me.swingO===0)return; /* 0.29 ajuste: offhand nao duplica swing no mesmo toque (inicio do doPlace + ramo de interacao); mao principal igual */me.swingO=0;me.swingsO=(me.swingsO||0)+1}else{me.swingT=0;me.swings++}};
let hotbar=store.get('hotbar',[]),sel=0;
const held={};const joy={x:0,y:0};
function collideTop(p,h=1.8,hw=.3){let top=-Infinity;const x0=Math.floor(p[0]-hw),x1=Math.floor(p[0]+hw),y0=Math.floor(p[1]),y1=Math.floor(p[1]+h-.001),z0=Math.floor(p[2]-hw),z1=Math.floor(p[2]+hw);
 for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){if(x<0||z<0||x>=W||z>=D)return y0+1;
  for(let y=y0-1;y<=y1;y++){const id=get(x,y,z);if(!id)continue;
   for(const b of collisionBoxes(id,x,y,z))if(p[0]+hw>x+b[0]&&p[0]-hw<x+b[3]&&p[1]+h>y+b[1]&&p[1]<y+b[4]&&p[2]+hw>z+b[2]&&p[2]-hw<z+b[5])top=Math.max(top,y+b[4])}}
 /* 0.35 modelo maior que 1 bloco: a origem pode estar fora das celulas do
    corpo; testa as caixas dos modelos grandes perto (lista da varredura) */
 if(typeof GEO_BIG_R!=='undefined'&&GEO_BIG_R&&typeof geoScanRefresh==='function'){
  geoScanRefresh();
  for(const [x,y,z,id] of dynList){const G=GEO[id];if(!G||!G.big)continue;
   if(Math.abs(x+.5-p[0])>GEO_BIG_R+2||Math.abs(z+.5-p[2])>GEO_BIG_R+2||y>p[1]+h||y+1+GEO_BIG_R<p[1])continue;
   if(get(x,y,z)!==id)continue;
   for(const b of collisionBoxes(id,x,y,z))if(p[0]+hw>x+b[0]&&p[0]-hw<x+b[3]&&p[1]+h>y+b[1]&&p[1]<y+b[4]&&p[2]+hw>z+b[2]&&p[2]-hw<z+b[5])top=Math.max(top,y+b[4])}}
 return top}
const collides=(p,h,hw)=>collideTop(p,h,hw)>-1e8;
/* 0.82: hitbox do player deitado (voando de elitra ou nadando) fica de
   1 bloco: altura 0,6 igual Minecraft (em pe 1,8), olho na barriga.
   lowH segura a altura baixa ate ter espaco pra levantar (tunel de
   1 bloco nao prende nem sufoca ao parar de nadar/planar). */
const playerH=()=>me.lowH?.6:1.8;
const pCollides=p=>collides(p,playerH());
const mw=K=>K.w??(K.model==='humanoid'?.6:.9);
function rayBox(o,d,mn,mx){let t0=0,t1=1e9;for(let i=0;i<3;i++){if(Math.abs(d[i])<1e-9){if(o[i]<mn[i]||o[i]>mx[i])return null}else{let a=(mn[i]-o[i])/d[i],b=(mx[i]-o[i])/d[i];if(a>b){const t=a;a=b;b=t}t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)return null}}return t0}
const suffoc=p=>{const id=get(Math.floor(p[0]),Math.floor(p[1]),Math.floor(p[2]));const cb=COLBOX[id]??COLBOX[bs(id)];if(cb&&!cb.length)return false;return !!id&&isSolid(id)&&!isShape(id)&&!isDoor(id)&&!isTrap(id)&&!CLEAVES[id]&&!CGLASS[id]&&!isWater(id)};
const flowVec=(x,y,z)=>{const c=get(x,y,z);if(!isWater(c))return null;const L=level(c);let fx=0,fz=0;for(let d=0;d<4;d++){const n=get(x+DX[d],y,z+DZ[d]);const nl=isWater(n)?level(n):(n===AIR||!isSolid(n)?0:L);if(nl<L){fx+=DX[d]*(L-nl);fz+=DZ[d]*(L-nl)}}if(isFlow(get(x,y+1,z))||isFlow(c)&&isWater(get(x,y-1,z))&&L<8){}return [fx,fz]};
const inWater=dy=>isWater(get(Math.floor(me.pos[0]),Math.floor(me.pos[1]+dy),Math.floor(me.pos[2])));
/* 0.48 elitra + foguete */
const elytraOn=()=>arm[1]&&arm[1].id===ID.elytra&&(arm[1].d|0)<432;
function stopGlide(){if(!me.glide)return;me.glide=false;me.boostT=0;me.glideLiftT=0;me.glideSp=null;if(typeof stopLoopSnd==='function')stopLoopSnd('elytra')}
function cancelGlide(){if(!me.glide)return false;stopGlide();me.glideRearm=2;me.glideArmT=performance.now();return true} /* 0.50: pular no voo fecha; voar de novo pede dois pulos */
function tryStartGlide(){if(!world||screen||me.glide||me.fly||me.spec||me.ground||me.hp<=0)return false;
 if(!elytraOn()||inWater(.4)||isLava(get(Math.floor(me.pos[0]),Math.floor(me.pos[1]+.4),Math.floor(me.pos[2]))))return false;
 me.glide=true;me.glideRearm=0;me.glideWearT=0;me.peak=me.pos[1];me.glideSp=Math.hypot(me.vel[0],me.vel[1],me.vel[2]);stopEmote();
 /* 0.49 dois pulos: segundo pulo logo apos sair do chao decola — sobe ate
    ~1,5 bloco acima de onde pulou e ai plana caindo pelo olhar. Abrir
    caindo de lugar alto (sem pulo recente) nao ganha lift. */
 const recentJump=me.jumpT&&performance.now()-me.jumpT<1100&&me.jumpY!==undefined;
 me.glideLiftY=recentJump?me.jumpY+1.5:me.pos[1];
 me.glideLiftT=recentJump&&me.pos[1]<me.glideLiftY-.05?.9:0;
 if(typeof startLoopSnd==='function')startLoopSnd('elytra','sounds/items/elytra_loop.ogg',.35);return true}
let fireworkCd=0;const rocketFx=[];
function useFirework(){if(!world||screen||me.spec||heldId()!==ID.firework_rocket)return false;
 const now=performance.now();if(now<fireworkCd)return true;fireworkCd=now+350;
 if(me.glide){me.boostT=Math.min(2.5,(me.boostT||0)+1); /* impulso ~1s por foguete, soma com o atual */
  const d=dirOf(me.yaw,me.pitch);
  for(let i=0;i<14;i++)addPart([me.pos[0]-d[0]*.6+(Math.random()-.5)*.4,me.pos[1]+1-d[1]*.6+(Math.random()-.5)*.4,me.pos[2]-d[2]*.6+(Math.random()-.5)*.4],[-d[0]*3+(Math.random()-.5)*2,-d[1]*3+(Math.random()-.5)*2,-d[2]*3+(Math.random()-.5)*2],.45+Math.random()*.3,tileUV(33+(i%3),true),.04,2,true)}
 else rocketFx.push({pos:[me.pos[0],me.pos[1]+1.2,me.pos[2]],vel:[(Math.random()-.5)*1.5,13,(Math.random()-.5)*1.5],t:0}); /* visual, sem dano */
 if(!gsnd('firework')){sfx('soft',.9);blip(320)}
 mcA('itemUse',{itemId:ID.firework_rocket,itemCount:1});if(surv())useOne();return true}
function physics(dt){ /* 0.116: trava anti-NaN — posicao/velocidade/joy tortos voltam pro ultimo ponto bom, mundo nunca some */
 if(!Number.isFinite(joy.x))joy.x=0;if(!Number.isFinite(joy.y))joy.y=0;
 if(!me.pos.every(Number.isFinite)||!me.vel.every(Number.isFinite)){me.pos=(me._good&&me._good.every(Number.isFinite))?me._good.slice():findSpawn();me.vel=[0,0,0];me.glideSp=null}
 else me._good=me.pos.slice();
 if(!Number.isFinite(me.yaw))me.yaw=me.yawT=0;if(!Number.isFinite(me.pitch))me.pitch=me.pitchT=0;
 if(me.ride){ridePhysics(dt);return} /* 0.66: montado, quem anda e o mob */shieldTick(dt);if(surv()&&me.fly)me.fly=false;
 if(me.glide&&(me.fly||me.spec||me.hp<=0||!elytraOn()||inWater(.4)))stopGlide();
 let f=(held.forward?1:0)-(held.back?1:0)-joy.y, s=(held.right?1:0)-(held.left?1:0)+joy.x;const len0=Math.hypot(f,s);if(len0>1){f/=len0;s/=len0}
 const lav=isLava(get(Math.floor(me.pos[0]),Math.floor(me.pos[1]+.4),Math.floor(me.pos[2]))),wat=inWater(.4)||lav,swim=wat&&!lav&&!me.fly&&held.sprint&&f>0&&inWater(.9),speed=me.fly?(held.sprint?FLY_RUN:FLY_SPEED):swim?4.6:lav?1.3:wat?2.6:held.sneak?1.295:held.sprint?5.0:3.9; /* andar 3.9, correr 5.0, agachar 1.295; lado/tras metade; voar 5.395, voar correndo 10.79 (50% mais lento) */
 [f,s]=moveScale(f,s,me.fly);const len=Math.hypot(f,s);
 const sy=Math.sin(me.yaw),cy=Math.cos(me.yaw);
 if(me.glide){ /* 0.64 fisica elitra igual Minecraft (numeros dele): planeio minimo
   7,2 m/s na subida forte (~30 graus), cruzeiro horizontal com foguete
   33,5 blocos/s, mergulho acelera ate o teto de 78,4 blocos/s.
   Velocidade tende ao equilibrio do angulo: mergulhar ganha, subir perde
   ate o minimo (sem cair seco: no minimo o sink come a subida), reto
   perde devagar. Foguete impulsiona na direcao do olhar ate o cruzeiro
   33,5, nunca infinito; mergulhando com foguete passa disso pelo angulo. */
  const d=dirOf(me.yaw,me.pitch);let sp=me.glideSp!=null?me.glideSp:Math.hypot(me.vel[0],me.vel[1],me.vel[2]); /* escalar persistente: vel interpola atras e nao pode resetar o momento */
  const boosting=me.boostT>0;
  if(boosting){me.boostT-=dt;
   for(let i=0;i<2;i++)addPart([me.pos[0]-d[0]*.7+(Math.random()-.5)*.35,me.pos[1]+1-d[1]*.7+(Math.random()-.5)*.35,me.pos[2]-d[2]*.7+(Math.random()-.5)*.35],[-d[0]*2.5,-d[1]*2.5,-d[2]*2.5],.4,tileUV(33+(Math.random()*3|0),true),.038,2,true)}
  const eq=d[1]>=0?Math.max(7.2,16-17.6*d[1]):16+62.4*Math.pow(-d[1],1.5); /* equilibrio: subida 30 graus=7,2, reto=16, mergulho reto=78,4 */
  const alvo=boosting?Math.max(eq,33.5):eq;
  const kk=boosting&&sp<alvo?3:sp<alvo?.55:.8; /* foguete chega no cruzeiro em ~1s; mergulho acelera; subida sangra momento */
  sp+=(alvo-sp)*(1-Math.exp(-dt*kk));
  if(me.glideLiftT>0)sp=Math.max(sp,7.2);
  sp=Math.max(0,Math.min(78.4,sp)); /* teto do mergulho, colisao em passos continua */
  const stallK=boosting?0:Math.max(0,Math.min(1,(10-sp)/2.8)); /* perto do minimo subindo: sink come a subida, nao sobe infinito nem cai seco */
  let ty=d[1]*sp-(boosting?0:1.15*(d[1]<0?1+d[1]:1))-Math.max(0,d[1])*sp*stallK*.95;me.glideSp=sp;
  if(me.glideLiftT>0){me.glideLiftT-=dt;
   if(me.pos[1]>=me.glideLiftY-.03)me.glideLiftT=0;
   else ty=Math.max(ty,Math.min(4.5,(me.glideLiftY-me.pos[1])*4))} /* decolagem: sobe ate 1,5 bloco sem passar muito */
  const cosP=Math.hypot(d[0],d[2])||1e-4,vh=sp*(cosP*(1-stallK)+.99*stallK),tx=d[0]/cosP*vh,tz=d[2]/cosP*vh,k=1-Math.exp(-dt*(boosting?5:3.2)); /* no stall a velocidade vai quase toda horizontal: total fica 7,2 igual Minecraft */
  me.vel[0]+=(tx-me.vel[0])*k;me.vel[1]+=(ty-me.vel[1])*(me.glideLiftT>0?1-Math.exp(-dt*14):k);me.vel[2]+=(tz-me.vel[2])*k;
  me.glideWearT=(me.glideWearT||0)+dt;if(me.glideWearT>=1){me.glideWearT-=1;if(surv())wearStack(arm,1,1)}}
 else{const tx=(sy*f-cy*s)*speed,tz=(cy*f+sy*s)*speed,k=1-Math.exp(-dt*(me.fly?10.9:wat?6.3:me.ground?15.9:2.55));me.vel[0]+=(tx-me.vel[0])*k;me.vel[2]+=(tz-me.vel[2])*k}
 if(wat&&!me.fly){const fv=flowVec(Math.floor(me.pos[0]),Math.floor(me.pos[1]+.4),Math.floor(me.pos[2]));if(fv){me.vel[0]+=fv[0]*dt*9;me.vel[2]+=fv[1]*dt*9}}
 if(me.glide){}
 else if(me.fly)me.vel[1]=((held.jump?1:0)-(held.sneak?1:0))*(held.sprint?FLY_RUN:FLY_SPEED)*.8;
 else if(ID.vine&&(get(Math.floor(me.pos[0]),Math.floor(me.pos[1]+.4),Math.floor(me.pos[2]))===ID.vine||get(Math.floor(me.pos[0]),Math.floor(me.pos[1]+1.4),Math.floor(me.pos[2]))===ID.vine)){
  me.vel[1]=held.jump?3.2:held.sneak?0:-2.2;me.peak=me.pos[1]} /* 0.59 escalar vinha igual escada: pular sobe, agachar segura, solto desce devagar sem dano de queda */
 else if(wat){if(swim){const dd=dirOf(me.yaw,me.pitch);me.vel[1]+=(dd[1]*4.6*f-me.vel[1])*Math.min(1,dt*6);if(held.jump)me.vel[1]=Math.max(me.vel[1],3.2)}else{me.vel[1]=Math.max(me.vel[1]-(lav?5:9)*dt,lav?-1.2:-2.5);if(held.sneak)me.vel[1]=lav?-1.5:-3;if(held.jump)me.vel[1]=lav?2.2:3.2}}
 else{me.vel[1]=Math.max(me.vel[1]-28*dt,-77.71); /* queda terminal */if(held.jump&&me.ground&&!(me.lowH&&!me.glide)){me.vel[1]=8.6; /* 0.83: deitado em 1 bloco nao pula */me.jumpY=me.pos[1];me.jumpT=performance.now()}}
 me.swim=swim;
 if(me.glide||me.swim)me.lowH=true;else if(me.lowH&&!collides(me.pos,1.8))me.lowH=false; /* 0.82: levanta so com espaco */
 me.crawl=!!(me.lowH&&!me.glide&&!me.swim&&!me.spec); /* 0.83: teto de 1 bloco = deitado forcado (modelo/camera/hitbox), so levanta com 2 blocos livres */
 me.crawlA=(me.crawlA||0)+((me.crawl?1:0)-(me.crawlA||0))*Math.min(1,dt*14);
 me.swimA=(me.swimA||0)+((swim?1:0)-(me.swimA||0))*Math.min(1,dt*8);
 if(me.spec){for(let a=0;a<3;a++)me.pos[a]+=me.vel[a]*dt;me.ground=false;me.peak=me.pos[1];me.swim=false;me.amp=0;me.mvF=me.mvS=0;return}
 const stuck=pCollides(me.pos),wasGround=me.ground;me.ground=false;
 const vh0=me.glide?Math.hypot(me.vel[0],me.vel[2]):0;let hitWall=false,hitGroundVy=0; /* 0.64 dano cinetico: velocidade horizontal antes da batida */
 for(const a of [1,0,2]){const steps=Math.ceil(Math.abs(me.vel[a]*dt)/.4)||1,d=me.vel[a]*dt/steps;
  for(let k=0;k<steps;k++){const p=me.pos.slice();p[a]+=d;
   if(!pCollides(p)){
    if(a!==1&&held.sneak&&wasGround&&!me.fly&&!(world&&world.testeVoid&&p[1]<=128.7)&&!pCollides([p[0],p[1]-.6,p[2]]))break; // agachado não cai da beirada (0.73: piso invisivel do teste nao tem beirada)
    me.pos=p;continue}
   if(a===1){if(d<0){me.ground=true;if(me.glide)hitGroundVy=me.vel[1];if(!stuck){const tp=collideTop(p,playerH());me.pos[1]=(tp>-1e8?tp:Math.floor(p[1])+1)+.001}}me.vel[1]=0}
   else if(wasGround&&!wat&&len>.05&&(()=>{for(let L=.0625;L<=.61;L+=.0625){const q=p.slice();q[1]+=L;if(!pCollides(q)){me.pos=q;me.ground=true;return true}}return false})()){continue}
   else if(wat&&(held.jump||len>.2)){const q=p.slice();q[1]+=1.05;if(!pCollides(q))me.vel[1]=5}
   else if(cfg.autojump&&!held.sneak&&wasGround&&len>.2){const q=p.slice();q[1]+=1.05;if(!pCollides(q))me.vel[1]=8.6}
   else if(me.glide){hitWall=true;me.vel[a]=0} /* bateu voando: perde a velocidade daquele eixo */
   break}}
 if(me.glide&&(hitWall||hitGroundVy<0)){ /* 0.64 dano de impacto elitra: 10 x (variacao da velocidade horizontal) - 3, velocidade em blocos/tick igual ao Minecraft (b/s dividido por 20); armadura protege via hurt */
  if(hitGroundVy<0&&!hitWall){const spT=Math.hypot(vh0,hitGroundVy)||1,keep=Math.max(0,Math.min(1,1-Math.abs(hitGroundVy)/spT));me.vel[0]*=keep;me.vel[2]*=keep} /* pouso raso desliza sem dano, mergulho no chao mata a velocidade horizontal */
  const dvh=vh0-Math.hypot(me.vel[0],me.vel[2]),dmg=Math.floor(10*(dvh/20)-3);
  me.lastKinetic={dvh:+dvh.toFixed(2),dmg:Math.max(0,dmg)};me.glideSp=Math.hypot(me.vel[0],me.vel[1],me.vel[2]);
  if(dmg>0)hurt(dmg,'kinetic')}
 if(world&&world.testeVoid&&me.pos[1]<=128.001&&me.vel[1]<=0){me.pos[1]=128.001;me.vel[1]=0;me.ground=true;me.peak=me.pos[1]} /* 0.73: plataforma invisivel do mundo de teste vazio (void seguro) */
 if(me.pos[1]<-10)me.pos=findSpawn();
 if(me.glide&&!me.ground){me.peak=Math.max(me.peak??me.pos[1],me.pos[1])}else if(me.fly||wat||me.ground){if(me.ground&&me.glide)stopGlide();else if(me.ground&&!wasGround&&me.peak-me.pos[1]>3.2)hurt(Math.floor(me.peak-me.pos[1]-3),'fall'); /* pouso de elitra sem dano de queda; peak do planeio conta pro smash da maca */if(me.ground&&!wasGround&&me.peak-me.pos[1]>1.2&&ID.farmland){const bx=Math.floor(me.pos[0]),by=Math.floor(me.pos[1]-.5),bz=Math.floor(me.pos[2]),fb=get(bx,by,bz);if(fb===ID.farmland||fb===ID.farmland_wet)edit(bx,by,bz,ID.dirt)}me.peak=me.pos[1]}else me.peak=Math.max(me.peak??me.pos[1],me.pos[1]);
 const real=me._pp?Math.hypot(me.pos[0]-me._pp[0],me.pos[2]-me._pp[1])/Math.max(dt,1e-3):0;me._pp=[me.pos[0],me.pos[2]];me.rs=(me.rs||0)+(Math.min(real,12)-(me.rs||0))*Math.min(1,dt*12);
 me.glideA=(me.glideA||0)+((me.glide?1:0)-(me.glideA||0))*(1-Math.exp(-dt*5)); /* 0.92: asa abre/fecha suave igual Minecraft, sem instantaneo */
 animStep(me,me.vel[0],me.vel[2],me.body,dt,me.glide?0:me.rs<.15?0:me.rs,me.fly||me.glide,!me.ground&&!me.fly&&!me.glide&&!wat,me.vel[1])} /* 0.96: vy real alimenta subida/queda/pouso */
const dirOf=(yaw,pitch)=>[Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
const eye=()=>[me.pos[0],(me.sy??me.pos[1])+(me.eyeH??(1.62-.27*(me.cc===undefined?me.crouch:me.cc))),me.pos[2]];
/* 0.51 camera dinamica (toggle em Video > Animacao de camera dinamica):
   altura do olho acompanha suave (agachar, subir/descer bloco, pousar,
   decolar/planar com o corpo deitando, nadar) e FOV +25 correndo/voando
   por cima do FOV configurado, entrando/saindo suave. Desligado: altura
   seca e FOV fixo no base, sem efeito. cfg.fov salvo nunca e alterado. */
const fovNow=()=>cfg.fov+(cfg.dyncam?25*(me.fovK||0)+(typeof portalWarpK==='function'?10*portalWarpK():0):0); /* 0.52: +25 (era +15) + warp do portal */
function camDynStep(dt){const py=me.pos[1];
 if(!cfg.dyncam){me.sy=py;me.cc=me.crouch;me.eyeH=1.62-.27*me.crouch-.45*(me.sitK||0)-(me.glide||me.crawl?1.22:me.swim?.72:0);me.fovK=0;return} /* 0.82/0.83: olho na barriga deitado (elitra/crawl) mesmo sem camera dinamica */
 if(me.sy===undefined||Math.abs(py-me.sy)>2.5)me.sy=py; /* teleporte/respawn: sem arrastar a camera */
 else me.sy+=(py-me.sy)*(1-Math.exp(-dt*(me.ground&&!me.fly&&!me.glide?16:30))); /* degrau/pouso suave, voo/queda acompanha perto */
 me.cc=me.crouch; /* 0.87: agachar seco */
 const ga=Math.max(me.glideA||0,me.crawlA||0),sw=me.swimA||0,target=1.62-.27*(me.cc||0)-.45*(me.sitK||0)-1.22*ga-.72*sw*(1-ga); /* planando/nadando/crawl o olho desce com o corpo deitado (0.83) */
 me.eyeH=me.eyeH===undefined?target:me.eyeH+(target-me.eyeH)*(1-Math.exp(-dt*10));
 const spH=Math.hypot(me.vel[0],me.vel[2]),spT=Math.hypot(spH,me.vel[1]);
 const want=(held.sprint&&spH>4.5&&!me.fly&&!me.glide)||me.glide||(me.fly&&spT>1)?1:0;
 me.fovK=(me.fovK||0)+(want-(me.fovK||0))*(1-Math.exp(-dt*6));if(Math.abs(want-me.fovK)<.001)me.fovK=want}
function raycastCell(o,d,max=surv()?6:12){let c=o.map(Math.floor),prev=c.slice();const step=d.map(Math.sign),del=d.map(v=>v?Math.abs(1/v):1e9),t=o.map((v,i)=>(d[i]>0?c[i]+1-v:v-c[i])*del[i]);let te=0;
 for(let n=0;n<40;n++){const id=get(...c);
  if(c[1]>=0&&id&&!isWater(id)&&inb(...c)){
   const bx=selectionBoxes(id,c[0],c[1],c[2]);
   if(bx.length){const hb=rayBoxes(o,d,c,bx,max);
    if(hb){const pv=c.slice();pv[hb.ax]+=hb.sg;return {hit:c.slice(),prev:pv,id,p:o.map((v,i)=>v+d[i]*hb.t)}}
    if(bx.some(b=>o[0]>=c[0]+b[0]&&o[0]<=c[0]+b[3]&&o[1]>=c[1]+b[1]&&o[1]<=c[1]+b[4]&&o[2]>=c[2]+b[2]&&o[2]<=c[2]+b[5]))
     return {hit:c.slice(),prev,id,p:o.slice()}}}
  const a=t[0]<t[1]?(t[0]<t[2]?0:2):(t[1]<t[2]?1:2);if(t[a]>max)break;prev=c.slice();c[a]+=step[a];te=t[a];t[a]+=del[a]}return null}
/* mira: DDA por celula + modelos grandes cuja parte fora da celula o raio
   atravessa sem passar pela origem (ex.: braco da estatua). Vale o mais perto. */
function raycast(o,d,max=surv()?6:12){
 const hit=raycastCell(o,d,max);
 if(typeof GEO_BIG_R==='undefined'||!GEO_BIG_R||typeof geoScanRefresh!=='function')return hit;
 geoScanRefresh();let best=hit,bd=hit?Math.hypot(hit.p[0]-o[0],hit.p[1]-o[1],hit.p[2]-o[2]):max;
 for(const [x,y,z,id] of dynList){const G=GEO[id];if(!G||!G.big)continue;
  if(Math.hypot(x+.5-o[0],y+.5-o[1],z+.5-o[2])>max+GEO_BIG_R+2)continue;
  if(get(x,y,z)!==id)continue;
  const hb=rayBoxes(o,d,[x,y,z],selectionBoxes(id,x,y,z),bd);
  if(hb&&hb.t<bd){bd=hb.t;const pv=[x,y,z];pv[hb.ax]+=hb.sg;
   best={hit:[x,y,z],prev:pv,id,p:o.map((v,i)=>v+d[i]*hb.t)}}}
 return best}
function edit(x,y,z,id){if(world.host)setBlock(x,y,z,id);else dimSet(x,y,z,id)} /* 0.27 fantasma multiplayer: convidado aplica local na hora (predicao) e manda pro host; se o host recusar, ele devolve o valor certo em 'sets' */
const startRep=(fn,ms,set)=>setInterval(fn,surv()?ms:170);
function doBreak(ray){if(me.spec||me.adv)return;if(!OFFSWAP)mine.off=false;swing();if(hitMob())return;ray=ray||raycast(eye(),dirOf(me.yaw,me.pitch));if(!ray||(surv()&&isPortal(ray.id))||(surv()||ray.id!==BEDROCK)&&(ray.id===BEDROCK||(CUNBREAK[ray.id]&&isPortal(ray.id)?surv():CUNBREAK[ray.id]))){if(surv()){mine.c=null;mine.p=0}return} /* 0.58: bloco de portal so quebra no criativo */
 if(surv()){mine.at=performance.now();if(!mine.c||mine.c.join()!==ray.hit.join()){mine.c=ray.hit;mine.p=0}return}
 if(mcB('playerBreakBlock',{blockCell:ray.hit,blockId:ray.id,itemStack:mcHeld()}))return; /* 0.79: script barrou */
 burst(ray.hit,ray.id);snd(ray.id,'break');
 if((isChest(ray.id)||CCHEST[ray.id])&&world.chests){const k=ck(ray.hit);delete world.chests[k];Net.sendChest(k,null)}
 edit(...ray.hit,AIR);
 if(DBL[ray.id]&&get(ray.hit[0],ray.hit[1]+1,ray.hit[2])===DBL[ray.id])edit(ray.hit[0],ray.hit[1]+1,ray.hit[2],AIR);
 if(DBLTOP[ray.id]&&get(ray.hit[0],ray.hit[1]-1,ray.hit[2])===DBLTOP[ray.id])edit(ray.hit[0],ray.hit[1]-1,ray.hit[2],AIR);
 mcA('playerBreakBlock',{blockCell:ray.hit,blockId:ray.id,itemStack:mcHeld()})}
function occupied(c,id){const bx=id?collisionBoxes(id,c[0],c[1],c[2]):FULLBOX;if(!bx.length)return false;const hit=(p,h)=>bx.some(b=>p[0]+.3>c[0]+b[0]&&p[0]-.3<c[0]+b[3]&&p[1]+h>c[1]+b[1]&&p[1]<c[1]+b[4]&&p[2]+.3>c[2]+b[2]&&p[2]-.3<c[2]+b[5]);return hit(me.pos,playerH())||[...Net.players.values()].some(p=>(p.dim||'overworld')===world.dim&&hit(local(p.pos),(p.flags&162)?.6:1.8) /* 0.83: crawl remoto tambem ocupa so 1 bloco */)}
function toggleDoor(c){const id=get(...c);if(!isDoor(id))return;const low=doorUp(id)?[c[0],c[1]-1,c[2]]:c,up=[low[0],low[1]+1,low[2]],a=get(...low),b=get(...up);if(!isDoor(a)||!isDoor(b))return;const d=dOpen(a)?-4:4;edit(...low,a+d);edit(...up,b+d);snd(a,'interact',.8);
 const k=(a-DOOR0)&3;for(const sd of [k+1,k+3]){const q=[low[0]+DX[sd&3],low[1],low[2]+DZ[sd&3]],qa=get(...q),qb=get(q[0],q[1]+1,q[2]);if(isDoor(qa)&&isDoor(qb)&&!doorUp(qa)&&((qa-DOOR0)&3)===k&&dOpen(qa)===dOpen(a)){edit(...q,qa+d);edit(q[0],q[1]+1,q[2],qb+d)}}}
function stateFor(id,ray,c){const n=[c[0]-ray.hit[0],c[1]-ray.hit[1],c[2]-ray.hit[2]],py=ray.p?ray.p[1]-ray.hit[1]:.5,k=kOf(me.yaw),top=n[1]===0?py>.5:n[1]<0; /* 0.46: metade de baixo/cima pela face atingida (laje/escada) */
 if(LOGROT[id])return n[0]?LOGROT[id][0]:n[2]?LOGROT[id][1]:id;
 if(GEOV[id]){const V=GEOV[id];return V.ids[V.flip&&top?1:0][V.rot?k:0]}
 if(id===CHEST)return [CHEST,130,131,132][(k+2)%4];
 if(id===OSLAB)return top?OSLABT:OSLAB;
 if(id===OSTAIR)return STAIR0+k*2+(top?1:0);
 if(id===OTRAP)return TRAP0+(top?8:0)+(n[1]===0?kVec(-n[0],-n[2]):k);
 if(id===OBUTTON)return BTN0+(n[1]>0?0:n[1]<0?1:2+kVec(-n[0],-n[2]));
 if(isFurn(id))return id+(k+2)%4;
 return id}
/* pa (k=3) em grama/terra/podzol/micelio/terra grossa/enraizada vira caminho de
   terra; enxada (k=4) vira terra arada. Com qualquer bloco/planta/flor em cima
   nao interage (0.28: tem que tirar o que esta em cima primeiro), sem aviso.
   Gasta durabilidade no sobrevivencia. */
function toolUseBlock(k,ray,src){const h=ray.id,[x,y,z]=ray.hit,up=get(x,y+1,z);
 if(up)return false;
 const soil=h===ID.grass||h===ID.dirt||h===ID.podzol||h===ID.mycelium||h===ID.coarse_dirt||h===ID.rooted_dirt;
 if(!soil)return false;
 const to=k===3?ID.dirt_path:ID.farmland;if(!to)return false;
 edit(x,y,z,to);snd(to,'interact',.9);
 if(src==='off'){const hs=off[0];if(hs&&DURA[hs.id])wearStack(off,0,1)}else{const hs=inv[sel];if(hs&&DURA[hs.id])wearStack(inv,sel,1)}
 return true}
const placeBlocked=(cur,id)=>!!cur&&(!isWater(cur)||id===ID.sugar_cane||(isPlant(id)&&id!==ID.mangrove_propagule)); /* 0.59 propagulo planta na agua rasa */

/* 0.31 portal do Nether original: moldura de obsidiana (interior min 2x3,
   cantos opcionais) acesa com pederneira; entrar teleporta /8 ou x8 e cria
   portal de retorno do outro lado se nao houver um perto. */
const PORTAL_OFFS=[];for(let ox=-1;ox<=1;ox++)for(let oy=-1;oy<=1;oy++)for(let oz=-1;oz<=1;oz++)PORTAL_OFFS.push([ox,oy,oz]); /* 0.61: diagonal inclusa — clicar na face da frente da moldura tambem acende */
function tryLightPortal(ray){
 const starts=[ray.prev,ray.hit];
 for(const axis of [0,1]){ /* 0=plano XY (portal_x), 1=plano ZY (portal_z) */
  for(const st of starts){
   for(const [ox,oy,oz] of PORTAL_OFFS){
    const sx=st[0]+ox,sy=st[1]+oy,sz=st[2]+oz;
    const cell=(a,y)=>axis===0?get(a,y,sz):get(sx,y,a);
    const s0=axis===0?sx:sz;
    if(!(cell(s0,sy)===AIR||isPortal(cell(s0,sy))))continue;
    /* flood-fill do interior no plano, teto 12x12 */
    const seen=new Set(),q=[[s0,sy]];let mnA=1e9,mxA=-1e9,mnY=1e9,mxY=-1e9,ok=true;
    while(q.length){const [a,y]=q.pop(),k=a+','+y;if(seen.has(k))continue;seen.add(k);
     if(seen.size>144){ok=false;break}
     mnA=Math.min(mnA,a);mxA=Math.max(mxA,a);mnY=Math.min(mnY,y);mxY=Math.max(mxY,y);
     for(const [da,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const na=a+da,ny=y+dy,c=cell(na,ny);
      if(c===AIR||isPortal(c))q.push([na,ny])}}
    if(!ok)continue;
    const w=mxA-mnA+1,h=mxY-mnY+1;
    if(w<2||h<3||w>10||h>10||seen.size!==w*h)continue;
    /* borda toda de obsidiana (cantos opcionais) */
    let frame=true;
    for(let a=mnA;a<=mxA&&frame;a++)if(cell(a,mnY-1)!==ID.obsidian||cell(a,mxY+1)!==ID.obsidian)frame=false;
    for(let y=mnY;y<=mxY&&frame;y++)if(cell(mnA-1,y)!==ID.obsidian||cell(mxA+1,y)!==ID.obsidian)frame=false;
    if(!frame)continue;
    const pid=axis===0?ID.nether_portal:ID.nether_portal_z;
    for(const k of seen){const [a,y]=k.split(',').map(Number);
     if(axis===0)edit(a,y,sz,pid);else edit(sx,y,a,pid)}
    sfx('glass',.8);return true}}}
 return false}
function useFlint(ray){if(!ray||!ID.fire)return false;
 if(tryLightPortal(ray))return true;
 if(tryLightCustomPortal(ray))return true; /* 0.52: portal estrutura do JSON da dimensao */
 const c=ray.prev;if(!inb(...c)||get(...c)!==AIR||!fireConnected(...c))return false; /* 0.32: so acende conectado */
 edit(...c,ID.fire);sfx('soft',.7);return true}
let portalT=0,portalCd=0,portalTrans=null;
const PORTAL_COOLDOWN=7; /* 0.52: evento tecnico acabou-de-atravessar-portal, delay invisivel de 7s */
let portalEvent=null;
const portalWarpK=()=>portalTrans&&cfg.dyncam?Math.sin(Math.min(1,portalTrans.t/portalTrans.dur)*Math.PI):0;
function portalBlockIds(def){return [ID[def.portalBlock],ID[def.portalBlock+'_z']].filter(Boolean)}
function findPortalDef(blockId){ /* portal da dimensao atual, ou de volta pelo dono da definicao */
 for(const def of dimDef().portals)if(portalBlockIds(def).includes(blockId))return {def,target:def.targetDimension,back:false};
 for(const owner of DIMS)for(const def of (DIMDEF[owner]||{}).portals||[])
  if(def.targetDimension===dimOf()&&portalBlockIds(def).includes(blockId))return {def,target:owner,back:true};
 return null}
function tryLightCustomPortal(ray){ /* 0.52: moldura do JSON (frameBlock/size/portalBlock), acende com pederneira; 0.61: vale portal de ida (dono=dimensao atual) e de volta (destino=atual), de qualquer pack */
 const _defs=[],_seen=new Set();
 for(const owner of DIMS)for(const def of (DIMDEF[owner]||{}).portals||[]){
  if(owner!==dimOf()&&def.targetDimension!==dimOf())continue;
  const k=def.portalBlock+'|'+def.frameBlock+'|'+def.targetDimension;if(_seen.has(k))continue;_seen.add(k);_defs.push(def)}
 for(const def of _defs){
  if(def.portalBlock==='nether_portal')continue; /* Nether: caminho original acima */
  const frameId=ID[def.frameBlock];if(!frameId)continue;
  const pids=portalBlockIds(def);if(!pids.length)continue;
  for(const axis of [0,1])for(const st of [ray.prev,ray.hit])
   for(const [ox,oy,oz] of PORTAL_OFFS){
    const sx=st[0]+ox,sy=st[1]+oy,sz=st[2]+oz,cell=(a,y)=>axis===0?get(a,y,sz):get(sx,y,a),s0=axis===0?sx:sz;
    if(!(cell(s0,sy)===AIR||pids.includes(cell(s0,sy))))continue;
    const seen=new Set(),q=[[s0,sy]];let mnA=1e9,mxA=-1e9,mnY=1e9,mxY=-1e9,ok=true;
    while(q.length){const [a,y]=q.pop(),k=a+','+y;if(seen.has(k))continue;seen.add(k);
     if(seen.size>144){ok=false;break}
     mnA=Math.min(mnA,a);mxA=Math.max(mxA,a);mnY=Math.min(mnY,y);mxY=Math.max(mxY,y);
     for(const [da,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const na=a+da,ny=y+dy,c=cell(na,ny);
      if(c===AIR||pids.includes(c))q.push([na,ny])}}
    if(!ok)continue;
    const w=mxA-mnA+1,h=mxY-mnY+1;
    if(def.size){if(w!==def.size[0]-2||h!==def.size[1]-2)continue} /* 5x5x1 = moldura 5x5, interior 3x3 */
    else if(w<2||h<3||w>10||h>10)continue;
    if(seen.size!==w*h)continue;
    let frame=true;
    for(let a=mnA;a<=mxA&&frame;a++)if(cell(a,mnY-1)!==frameId||cell(a,mxY+1)!==frameId)frame=false;
    for(let y=mnY;y<=mxY&&frame;y++)if(cell(mnA-1,y)!==frameId||cell(mxA+1,y)!==frameId)frame=false;
    if(!frame)continue;
    const pid=axis===0?pids[0]:(pids[1]||pids[0]);
    for(const k of seen){const [a,y]=k.split(',').map(Number);
     if(axis===0)edit(a,y,sz,pid);else edit(sx,y,a,pid)}
    sfx('glass',.8);return true}}
 return false}
function portalOverlay(){let el=document.getElementById('portalwarp');
 if(!el){el=document.createElement('div');el.id='portalwarp';
  el.style.cssText='position:fixed;inset:0;z-index:60;pointer-events:none;opacity:0';
  document.body.appendChild(el)}return el}
function startPortalTransition(def,target,targetPos){
 if(portalTrans)return true;
 portalTrans={t:0,t0:performance.now(),dur:cfg.dyncam?4:.4,opacity:0,def,target,targetPos,from:dimOf()}; /* 0.56: 4s reais de distorcao + fundo transparente->opaco */
 const el=portalOverlay(),src=typeof texSrc==='function'?texSrc(def.loadingBackground||('textures/blocks/'+def.portalBlock)):def.loadingBackground;
 el.style.background=`url("${src}") center/96px repeat`;el.style.opacity='0';el.style.display='block';
 return true}
function portalTransTick(dt){if(!portalTrans)return;
 portalTrans.t=(performance.now()-portalTrans.t0)/1000; /* tempo real: dt capado em FPS baixo nao estica nem para a transicao */
 const el=portalOverlay(),k=Math.min(1,portalTrans.t/portalTrans.dur);
 portalTrans.opacity=k;el.style.opacity=String(k); /* fade-in continuo 0->1, sem voltar a transparente nem parar no fim */
 if(k<1)return;
 const pt=portalTrans;portalTrans=null;
 portalCd=PORTAL_COOLDOWN;portalT=0;
 portalEvent={type:'acabou-de-atravessar-portal',from:pt.from,to:pt.target,cooldown:PORTAL_COOLDOWN,at:performance.now()};
 try{dispatchEvent(new CustomEvent('minicraft:portal-crossed',{detail:portalEvent}))}catch{}
 /* no tick em que fica opaco, o loading (mesma textura) assume a tela;
    teleporta logo apos ele pintar, sem a transicao parar/congelar no fim
    nem a geracao da dimensao travar o fade ainda transparente. */
 el.style.opacity='1';el.style.display='block';
 try{$('#ltitle').textContent='Carregando o mundo';$('#ltip').textContent='Entrando: '+dimName(pt.target)+'...';
  setPortalLoadingBg(pt.def.loadingBackground);$('#lfill').style.width='0%';$('#lpct').textContent='0%';go('loadscr')}catch{}
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(world&&dimOf()===pt.from)switchDim(pt.target,{target:pt.targetPos,portal:true,portalDef:pt.def,loadingBackground:pt.def.loadingBackground,insidePortal:true,forceLoad:true});
  el.style.opacity='0';el.style.display='none'}))}
function portalTick(dt){if(!world||me.spec)return;
 if(portalCd>0)portalCd-=dt;
 if(portalTrans){portalTransTick(dt);return}
 const b0=get(Math.floor(me.pos[0]),Math.floor(me.pos[1]+.4),Math.floor(me.pos[2])),
       b1=get(Math.floor(me.pos[0]),Math.floor(me.pos[1]+1.4),Math.floor(me.pos[2]));
 const found=(isPortal(b0)&&findPortalDef(b0))||(isPortal(b1)&&findPortalDef(b1))||null; /* 0.53: sem varrer dimensoes todo frame fora do portal */
 if(!found){portalT=0;if(portalCd<0)portalCd=0;return}
 if(portalCd>0)return; /* nasceu dentro do portal: nao redispara no delay */
 portalT+=dt;if(portalT<(surv()?.7:.1))return;portalT=0;
 const {def,target,back}=found;if(!DIMS.includes(target)||target===dimOf())return;
 const g=global_(me.pos),sc=def.scale||1,f=back?sc:1/sc;
 const fromOff=dimDef().template==='overworld'?YOFF:0,toOff=dimDef(target).template==='overworld'?YOFF:0;
 let ty=g[1]-fromOff+toOff;if(target==='nether')ty=Math.max(36,Math.min(96,ty));
 startPortalTransition(def,target,[g[0]*f,ty,g[2]*f])}
function ensureReturnPortal(def){ /* depois do switchDim: nasce DENTRO do portal, ida e volta */
 def=def||dimDef().portals[0]||{frameBlock:'obsidian',portalBlock:'nether_portal',size:null};
 const pids=portalBlockIds(def);if(!pids.length)pids.push(ID.nether_portal,ID.nether_portal_z);
 const cx=Math.floor(me.pos[0]),cy=Math.floor(me.pos[1]),cz=Math.floor(me.pos[2]);
 let best=null,bd=1e9;
 for(let dx=-16;dx<=16;dx++)for(let dz=-16;dz<=16;dz++)for(let dy=-8;dy<=8;dy++){
  if(!pids.includes(get(cx+dx,cy+dy,cz+dz)))continue;
  if(pids.includes(get(cx+dx,cy+dy-1,cz+dz)))continue; /* celula mais baixa do portal */
  const d=dx*dx+dz*dz+dy*dy;if(d<bd){bd=d;best=[cx+dx,cy+dy,cz+dz]}}
 if(best){me.pos=[best[0]+.5,best[1]+.01,best[2]+.5];me.vel=[0,0,0];me.peak=me.pos[1];me.sy=me.pos[1];return}
 const frameId=ID[def.frameBlock]||ID.obsidian,pid=pids[0];
 const iw=def.size?def.size[0]-2:2,ih=def.size?def.size[1]-2:3;
 const x=Math.max(3,Math.min(W-4-iw,cx-Math.floor(iw/2))),z=Math.max(3,Math.min(D-4,cz));
 let y=Math.max(4,Math.min(H-4-ih,cy));
 for(let dx=-1;dx<=iw;dx++)for(let dz=-1;dz<=1;dz++)edit(x+dx,y-1,z+dz,frameId); /* chao da moldura */
 for(let dx=-1;dx<=iw;dx++){edit(x+dx,y-1,z,frameId);edit(x+dx,y+ih,z,frameId)}
 for(let dy=0;dy<ih;dy++){edit(x-1,y+dy,z,frameId);edit(x+iw,y+dy,z,frameId);
  for(let dx=0;dx<iw;dx++){edit(x+dx,y+dy,z,pid);edit(x+dx,y+dy,z+1,AIR);edit(x+dx,y+dy,z-1,AIR)}}
 me.pos=[x+iw/2,y+.01,z+.5];me.vel=[0,0,0];me.peak=me.pos[1];me.sy=me.pos[1]}

/* 0.59 mudas + farinha de osso: muda vira a arvore do tree/ (2x2 = mega/
   carvalho escuro/palido plantando 4 mudas), farinha cresce muda/cogumelo
   na hora e floresce a grama ao redor, igual Minecraft. */
const SAPLING_TREE={oak_sapling:'oak_tree',spruce_sapling:'spruce_tree',birch_sapling:'birch_tree',
 jungle_sapling:'jungle_tree',acacia_sapling:'acacia_tree',
 autumn_sapling:'autumn_tree',
 /* 0.123 mangue/alamo/azaleia/carvalho escuro/cerejeira/palido removidos */
 brown_mushroom:'huge_brown_mushroom',red_mushroom:'huge_red_mushroom'};
const SAPLING_MEGA={spruce_sapling:'mega_spruce_tree',jungle_sapling:'mega_jungle_tree'};
function greenFx(x,y,z,n=14){for(let i=0;i<n;i++)addPart([x+Math.random(),y+Math.random()*1.2,z+Math.random()],
 [(Math.random()-.5)*.8,Math.random()*.9+.3,(Math.random()-.5)*.8],.6+Math.random()*.4,tileUV(33+(i%3),true),.055,1,true)}
function growSaplingAt(x,y,z){
 const id=get(x,y,z),slug=slugOf(id),treeId=SAPLING_TREE[slug];if(!treeId)return false;
 if(id===ID.mangrove_propagule&&get(x,y+1,z)===ID.mangrove_leaves&&!(PLACEON[id]&&PLACEON[id].has(get(x,y-1,z))))return false; /* pendurado nao cresce */
 let corner=null;
 for(const [dx,dz] of [[0,0],[-1,0],[0,-1],[-1,-1]]){const cx=x+dx,cz=z+dz;
  if(get(cx,y,cz)===id&&get(cx+1,y,cz)===id&&get(cx,y,cz+1)===id&&get(cx+1,y,cz+1)===id){corner=[cx,cz];break}}
 const need2=slug==='dark_oak_sapling'||slug==='pale_oak_sapling';
 if(need2&&!corner)return false;
 const T=TREEDEFS[(corner&&SAPLING_MEGA[slug])||treeId];if(!T)return false;
 const gx=corner?corner[0]:x,gz=corner?corner[1]:z,tw=T.width;
 for(let dy=1;dy<=T.height[1]+3;dy++)for(let dx=0;dx<tw;dx++)for(let dz=0;dz<tw;dz++){
  const c=get(gx+dx,y+dy,gz+dz);if(c&&!isPlant(c)&&!CLEAVES[c]&&!isWater(c))return false} /* sem espaco nao cresce */
 const R=9,Y1=Math.min(H-1,y+36),snap=new Map();
 for(let yy=y-1;yy<=Y1;yy++)for(let xx=gx-R;xx<=gx+R+1;xx++)for(let zz=gz-R;zz<=gz+R+1;zz++)
  if(inb(xx,yy,zz))snap.set(xx+','+yy+','+zz,get(xx,yy,zz));
 growTree({hash2:()=>Math.random()},world.blocks,world.ox||0,world.oz||0,gx+(world.ox||0),gz+(world.oz||0),y-1,T);
 const changes=[];
 for(const [k,old] of snap){const [xx,yy,zz]=k.split(',').map(Number),nv=get(xx,yy,zz);
  if(nv!==old)changes.push([xx,yy,zz,nv,old])}
 for(const [xx,yy,zz,,old] of changes)world.blocks[idx(xx,yy,zz)]=old; /* restaura e aplica via edit (luz/rede/save) */
 for(const [xx,yy,zz,nv] of changes)edit(xx,yy,zz,nv);
 greenFx(x,y,z,18);snd(T.leaves,'place',.9);return true}
function useBoneMeal(ray){if(!ray||!ID.bone_meal)return false;const [x,y,z]=ray.hit,id=ray.id;
 if(SAPLING_TREE[slugOf(id)]){greenFx(x,y,z);if(Math.random()<.45)growSaplingAt(x,y,z);return true} /* 45% por uso, igual wiki */
 if(id===ID.grass){greenFx(x,y+1,z,18);const fl=['poppy','dandelion','cornflower','azure_bluet','oxeye_daisy','orange_tulip','pink_tulip','red_tulip','white_tulip','allium','blue_orchid','lily_of_the_valley'].map(s=>ID[s]).filter(Boolean);
  for(let i=0;i<28;i++){const dx=Math.floor((Math.random()+Math.random()-1)*4),dz=Math.floor((Math.random()+Math.random()-1)*4);
   for(let dy=2;dy>=-2;dy--){const bx=x+dx,by=y+dy,bz=z+dz;
    if(get(bx,by,bz)===ID.grass&&get(bx,by+1,bz)===AIR){const r=Math.random();
     edit(bx,by+1,bz,r<.62?ID.short_grass:r<.72&&ID.tall_grass?ID.tall_grass:fl[Math.random()*fl.length|0]);
     if(get(bx,by+1,bz)===ID.tall_grass&&DBL[ID.tall_grass]&&get(bx,by+2,bz)===AIR)edit(bx,by+2,bz,DBL[ID.tall_grass]);
     break}}}
  snd(id,'interact',.8);return true}
 return false}
function saplingTick(){if(!world||!world.host)return; /* muda cresce sozinha com o tempo (amostra perto do jogador) */
 for(let n=0;n<128;n++){const x=Math.floor(me.pos[0])+(Math.random()*49|0)-24,
  z=Math.floor(me.pos[2])+(Math.random()*49|0)-24,y=Math.floor(me.pos[1])+(Math.random()*17|0)-8;
  if(!inb(x,y,z))continue;const slug=slugOf(get(x,y,z));
  if(SAPLING_TREE[slug]&&slug!=='brown_mushroom'&&slug!=='red_mushroom'&&Math.random()<.05)growSaplingAt(x,y,z)}}

function bucketSwap(newId){const st=inv[sel];if(!st)return;if(!surv()){if(st.id!==newId)inv[sel]={id:newId,n:1};renderHotbar();return}
 if(st.n>1){st.n--;if(addItem(newId,1))dropItem(newId,1,[me.pos[0],me.pos[1]+1,me.pos[2]])}else inv[sel]={id:newId,n:1};renderHotbar()}
function useBucket(ray){const hid=heldId();if(hid!==ID.bucket&&hid!==ID.water_bucket&&hid!==ID.lava_bucket)return false;
 const o=eye(),d=dirOf(me.yaw,me.pitch),max=surv()?6:12;
 if(hid===ID.bucket){let prev=null;for(let t=.1;t<max;t+=.05){const c=[Math.floor(o[0]+d[0]*t),Math.floor(o[1]+d[1]*t),Math.floor(o[2]+d[2]*t)];if(prev&&c.join()===prev.join())continue;prev=c;if(!inb(...c))continue;const id=get(...c);
   if(id===WATER||id===LAVA){edit(...c,AIR);bucketSwap(id===WATER?ID.water_bucket:ID.lava_bucket);snd(id,'interact',.8);return true}
   if(isSolid(id))break}return false}
 const liquid=hid===ID.water_bucket?WATER:LAVA;
 if(liquid===WATER&&!dimDef().water.enabled){toast('A água evaporou aqui');bucketSwap(ID.bucket);return true}
 let cell=null;if(ray){const cur=get(...ray.prev);cell=(cur===AIR||isWater(cur)||isLava(cur)||isPlant(cur))?ray.prev:null}
 if(!cell){for(let t=1;t<max;t+=.1){const c=[Math.floor(o[0]+d[0]*t),Math.floor(o[1]+d[1]*t),Math.floor(o[2]+d[2]*t)];if(inb(...c)&&(get(...c)===AIR||isPlant(get(...c)))){cell=c;break}if(isSolid(get(...c)))break}}
 if(!cell||!inb(...cell))return false;edit(...cell,liquid);bucketSwap(ID.bucket);snd(liquid,'place',.8);return true}
function useLeadFence(ray){if(!ray)return false;const slug=slugOf(ray.id);if(!/(^|_)fence$/.test(slug))return false;
 const key='fence:'+(ray.hit[0]+(world.ox||0))+','+ray.hit[1]+','+(ray.hit[2]+(world.oz||0));
 const mine=mobs.filter(m=>m.leashed&&m.leashBy===profile.code),tied=mobs.filter(m=>m.leashed&&m.leashBy===key);
 if(mine.length){mine.forEach(m=>m.leashBy=key);snd(ray.id,'interact',.8);return true}
 if(tied.length){tied.forEach(m=>m.leashBy=held.sneak?null:profile.code);if(held.sneak)tied.forEach(m=>{m.leashed=false;if(ID.lead)dropItem(ID.lead,1,[m.pos[0],m.pos[1]+.5,m.pos[2]])});snd(ray.id,'interact',.8);return true}
 return false}
function doPlace(ray,auto){if(me.spec)return;if(!OFFSWAP&&off[0]&&off[0].id&&!auto){const ok=i=>i&&(FOOD[i]!=null||SPAWN_MOB[i]||HEAL[i]||i===ID.firework_rocket||i===ID.bone_meal||!isItem(i)),hi=heldId();if(!ok(hi)&&ok(off[0].id)){ /* item da mao principal (ex. marcador) recebe itemUse ANTES da troca pra offhand, senao o script nunca ve o clique quando a offhand tem bloco/comida */
   if(hi&&isItem(hi)){swing();ray=ray||raycast(eye(),dirOf(me.yaw,me.pitch));
    if(mcB('itemUse',{itemStack:mcHeld(),blockCell:ray?ray.hit:undefined,blockId:ray?ray.id:undefined}))return}
   return withOff(()=>doPlace(ray,auto))}}if(!auto)swing();ray=ray||raycast(eye(),dirOf(me.yaw,me.pitch));if(auto){const hi=heldId(),h0=ray&&ray.id;const tl=tool(hi);if(tl&&tl.k===2&&ray&&STRIP[h0]){swing();edit(...ray.hit,STRIP[h0]);snd(h0,'interact',.9);return}if(tl&&(tl.k===3||tl.k===4)&&ray&&toolUseBlock(tl.k,ray)){swing();return}if(hi&&hi===ID.flint_and_steel&&ray){swing();if(useFlint(ray)){const hs=inv[sel];if(surv()&&hs&&DURA[hs.id])wearStack(inv,sel,1)}return}if(hi&&hi===ID.firework_rocket){swing();useFirework();return}if(hi&&hi===ID.bone_meal&&ray){swing();if(useBoneMeal(ray)&&surv())useOne();return}if(!hi||isItem(hi)||!ray||CCRAFT[h0]||isChest(h0)||CCHEST[h0]||isFurn(h0)||isDoor(h0)||isTrap(h0)||isBtn(h0)||CMDB[h0]!==undefined||STRB[h0])return;swing()}if(!auto&&mobInteractAim())return; /* 0.66: clique direito no mob antes de comer/colocar bloco */
 if(!auto){const hi=heldId(); /* 0.79: itemUse cancelavel (comida, cura, ovo, pederneira, farinha, foguete, item) */
  if(hi&&(isItem(hi)||FOOD[hi]!=null||HEAL[hi]||SPAWN_MOB[hi]||hi===ID.flint_and_steel||hi===ID.bone_meal||hi===ID.firework_rocket)
   &&mcB('itemUse',{itemStack:mcHeld(),blockCell:ray?ray.hit:undefined,blockId:ray?ray.id:undefined}))return}
 if(!auto&&useBucket(ray))return;if(!auto&&useLeadFence(ray))return;if(useWindCharge())return;if(useFirework())return;if(eat(ray))return;if(useHeal())return;if(!ray)return;
 const h=ray.id;
 if(!auto&&!held.sneak){ /* 0.79: interagir cancelavel, antes de bau/porta/UI do bloco */
  if(mcB('playerInteractWithBlock',{blockCell:ray.hit,blockId:h,itemStack:mcHeld()}))return;
  mcA('playerInteractWithBlock',{blockCell:ray.hit,blockId:h,itemStack:mcHeld()})}
 if(!held.sneak){
  {const tl=tool(heldId());if(tl&&tl.k===2&&STRIP[h]){swing();edit(...ray.hit,STRIP[h]);snd(h,'interact',.9);return}
   if(tl&&(tl.k===3||tl.k===4)&&toolUseBlock(tl.k,ray)){swing();return}} /* 0.29: swing ao interagir (enxada/pa/machado) */
  if(CMDB[h]!==undefined||STRB[h]){if(Cmd.interact(h,ray.hit))return}
  if(typeof MCUI!=='undefined'&&MCUI.blockUse(h,ray.hit)){swing();return} /* 0.67: UI propria do bloco/script consome o clique */
  if(CCRAFT[h]){if(mcB('containerOpen',{blockCell:ray.hit,blockId:h,containerType:'crafting'}))return;
   swing();csize=3;go('inv');if(typeof MCUI!=='undefined')MCUI.uiOpened('crafting');return}
  if(isChest(h)||CCHEST[h]){swing();openChest(ray.hit);return}
  if(isFurn(h)){swing();openFurn(ray.hit);return}
  if(isDoor(h)){swing();toggleDoor(ray.hit);return}
  if(isTrap(h)){swing();edit(...ray.hit,h+(tOpen(h)?-4:4));snd(h,'interact',.8);return}
  if(isBtn(h)){if(h<BTN0+6){swing();edit(...ray.hit,h+6);snd(h,'interact',.6);blip(650)}return}}
 if(useSpawnEgg(ray))return; /* 0.34: ovo de spawn nasce em cima do bloco clicado */
 const placeCheck=(cell,pid)=>{if(me.adv||me.spec)return false; /* 0.79: aventura nao coloca; script pode barrar */
  return !mcB('playerPlaceBlock',{blockCell:cell,blockId:pid,itemStack:mcHeld(),
   against:typeof MCUI!=='undefined'?MCUI.blockObj(ray.hit,h):undefined})};
 const placed=(cell,pid)=>mcA('playerPlaceBlock',{blockCell:cell,blockId:pid,itemStack:mcHeld()});
 if(heldId()&&heldId()===ID.bone_meal){if(useBoneMeal(ray)&&surv())useOne();return} /* 0.59 farinha de osso */
 let id=heldId();if(id&&(GEOV[baseOf(id)]||id===OSLABT))id=baseOf(id); /* 0.46: variante de cima na mao nao trava a laje em cima */
 if(id&&id===ID.flint_and_steel){if(useFlint(ray)){const hs=inv[sel];if(surv()&&hs&&DURA[hs.id])wearStack(inv,sel,1)}return}
 if(!id||(isItem(id)&&id!==ODOORI))return;const c=ray.prev;
 if(!inb(...c)||c[1]>=H-1)return;
 {const sf=SLABFULLS[id]||(id===OSLAB?SLABFULL:0),V=GEOV[id],bot=id===OSLAB?OSLAB:V&&V.ids[0][0],top=id===OSLAB?OSLABT:V&&V.ids[1][0];
  if(sf&&baseOf(h)===id&&c[0]===ray.hit[0]&&c[2]===ray.hit[2]&&c[1]>=ray.hit[1]&&((h===bot&&c[1]>ray.hit[1])||(h===top&&c[1]===ray.hit[1]))&&!occupied(ray.hit,sf)){if(!placeCheck(ray.hit,sf))return;edit(...ray.hit,sf);placed(ray.hit,sf);if(surv())useOne();snd(id,'place');achPlace();return}} /* 0.44: laje+laje = bloco cheio; 0.45: por baixo nao funde, coloca a laje na celula de baixo (pedido dele) */
 const cur=get(...c);if(placeBlocked(cur,id))return;
 if(isChest(id)||CCHEST[id]){for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const q=[c[0]+dx,c[1],c[2]+dz],n=get(q[0],q[1],q[2]);
  if((isChest(n)||CCHEST[n])&&chestPartner(q))return}} /* 0.29: sem bau triplo */ /* 0.28: planta/flor/cana nao e substituida; cana/planta nao vai dentro da agua; bloco comum na agua continua */
 const n=[c[0]-ray.hit[0],c[1]-ray.hit[1],c[2]-ray.hit[2]];
 if(id===ODOORI){const up=[c[0],c[1]+1,c[2]],uc=get(...up);if(!isSolid(get(c[0],c[1]-1,c[2]))||(uc&&!isWater(uc))||c[1]>=H-2)return
  if(occupied(c)||occupied(up))return;if(!placeCheck(c,ODOORI))return;const k=kOf(me.yaw);edit(...c,DOOR0+k);edit(...up,DOOR0+8+k);placed(c,ODOORI);if(surv())useOne();snd(ODOORI,'place');achPlace();return}
 if(id===TORCH){if(n[1]===1){if(!isSolid(get(c[0],c[1]-1,c[2])))return}
  else if(n[1]===0&&solidCube(h))id=TORW+kVec(-n[0],-n[2]);else return}
 else if(id===OBUTTON&&!solidCube(h))return
 else if(occupied(c,id))return; /* collision_box vazia (planta etc.) pode colocar dentro do jogador */
 /* colocacao invalida nao coloca e nao avisa (pedido 0.23: sem texto na tela) */
 if(id===ID.sugar_cane&&!caneOk(c[0],c[1],c[2]))return
 if(id===ID.vine&&!(n[1]===0&&(isSolid(h)||CLEAVES[h])))return; /* 0.59 vinha so na lateral de bloco/folha */
 if(id===ID.pale_hanging_moss&&!(isSolid(get(c[0],c[1]+1,c[2]))||get(c[0],c[1]+1,c[2])===ID.pale_oak_leaves||get(c[0],c[1]+1,c[2])===ID.pale_moss_block||get(c[0],c[1]+1,c[2])===ID.pale_hanging_moss))return;
 if(isPlant(id)&&!CTORCH[id]&&id!==ID.vine&&id!==ID.pale_hanging_moss){
  if(!(id===ID.mangrove_propagule&&get(c[0],c[1]+1,c[2])===ID.mangrove_leaves)){
   const u=get(c[0],c[1]-1,c[2]),po=PLACEON[id];if(po?!po.has(u):!isSolid(u))return}}
 if(DBL[id]){const up=[c[0],c[1]+1,c[2]],uc=get(...up);
  if(c[1]>=H-2||(uc&&!isWater(uc)))return /* metade de cima tambem nao substitui planta */
  if(!placeCheck(c,id))return;edit(...c,id);edit(...up,DBL[id]);placed(c,id);if(surv())useOne();snd(id,'place');achPlace();return}
 id=stateFor(id,ray,c);
 if(!dimDef().water.enabled&&isWater(id)){toast('A água evaporou aqui');if(surv())useOne();snd(id,'place');return}
 if(!placeCheck(c,id))return;edit(...c,id);placed(c,id);if(surv())useOne();snd(id,'place');achPlace()}

/* ---------- sobrevivência ---------- */
Object.assign(me,{hp:20,food:20,sat:5,xp:0,exh:0,hungT:0,invT:0,peak:30});
let inv=Array(36).fill(null),carry=null,carrySrc=null,csize=2,spT=0,hudSig='',crackKey='',crackM=null,curVP=null;const cg=Array(9).fill(null),mine={c:null,p:0,at:0},mobs=[],drops=[];
const surv=()=>world&&world.survival&&!me.cr&&!me.spec, heldId=()=>me.spec?0:inv[sel]?inv[sel].id:0;
/* 0.79 Script V2: before cancela de verdade (event.cancel=true), after avisa.
   Sem script com handler, mcB/mcA retornam na hora (sem custo no FPS). */
const mcB=(t,d)=>typeof MCUI!=='undefined'&&MCUI.before(t,d);
const mcA=(t,d)=>{if(typeof MCUI!=='undefined')MCUI.after(t,d)};
const mcHeld=()=>typeof MCUI!=='undefined'?MCUI.heldStack():undefined;
const mcStack=(id,n)=>typeof MCUI!=='undefined'?MCUI.stackObj(id,n):undefined;
const mcPlayerOf=code=>typeof MCUI==='undefined'?undefined
 :(code===profile.code?MCUI.playerLocal():MCUI.playerRemote(code));
const mcAtt=att=>{ /* atacante -> Player/Entity pro damageSource do script */
 if(!att)return null;
 if(att.kind==='player'&&att.code)return mcPlayerOf(att.code);
 if(att.kind==='mob'&&att.mid!=null){const m=mobs.find(x=>x.mid===att.mid);
  return m&&typeof MCUI!=='undefined'?MCUI.entityObj(m):null}
 if(att.type&&att.pos&&typeof MCUI!=='undefined')return MCUI.entityObj(att);
 return null};
const wo=k=>{const o=world&&world.o;return o&&k in o?!!o[k]:k==='cheats'?!(world&&world.survival):true};
const isAdmin=()=>profile.nick.replace(/\s/g,'').toLowerCase()==='xeduhhx';
const cheatsOn=()=>world&&(world.server?!!me.cr:wo('cheats'));
function updMode(){document.body.classList.toggle('spec',!!me.spec);const sv=!!surv();$('#stats').style.display=sv?'flex':'none';$('#xp').style.display=sv?'block':'none';if(sv)me.fly=false;hudSig='';renderStats();renderHotbar();applyCfg()}
function setSpec(on){me.spec=!!on;if(on)me.adv=false;if(on){me.fly=true;eatS=null;mine.c=null;if(screen==='inv')go(null)}else{me.fly=!(world.server?!me.cr:world.survival)&&false||me.fly&&!surv()}updMode();toast(on?'Modo de jogo: espectador':'Modo de jogo: normal')}
function setMode(creative){me.spec=false;me.adv=false;if(world.server)me.cr=creative;else{world.survival=!creative;if(creative)world.o=Object.assign({},world.o,{cheats:true})}
 updMode()} /* 0.141 criativo novo nasce hotbar vazia */
/* 0.79 aventura: nao quebra nem coloca, so interage (baú, porta, botão);
   dano normal igual sobrevivência. Sem mudança visual: só o motor. */
function setAdv(on){me.adv=!!on;if(on){me.spec=false;me.cr=false;me.fly=false;
  if(world&&!world.server)world.survival=true;
  eatS=null;mine.c=null;if(screen==='inv')go(null)}
 updMode();toast(on?'Modo de jogo: aventura':'Modo de jogo: normal')}
/* ---------- encantamentos, durabilidade, grupos de itens ---------- */
const ek=s=>String(s??'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/^minecraft:/,'').replace(/[\s\-]+/g,'_');
const DURA={},ARMOR={},ECATS={},ENCH={},ENCA={},GROUPS=[],GROUPOF={};
const TLS=['pickaxe','axe','shovel','hoe'],ARS=['helmet','chestplate','leggings','boots'];
const CEXP={tool:TLS,tools:TLS,ferramenta:TLS,ferramentas:TLS,weapon:['sword','axe'],weapons:['sword','axe'],arma:['sword','axe'],armas:['sword','axe'],armor:ARS,armour:ARS,armadura:ARS,armaduras:ARS,all:['all'],tudo:['all'],todos:['all'],todas:['all'],
 espada:['sword'],picareta:['pickaxe'],machado:['axe'],pa:['shovel'],enxada:['hoe'],capacete:['helmet'],peitoral:['chestplate'],calca:['leggings'],calcas:['leggings'],botas:['boots'],arco:['bow']};
function expCats(v){const o=new Set();for(const x of (Array.isArray(v)?v:[v]))for(const y of String(x??'').split(/[,;|]/)){const k=ek(y);if(!k)continue;(CEXP[k]||[k]).forEach(c=>o.add(c))}return o}
const ENCH0=[['protection','Proteção',4,'armor','prot'],['fire_protection','Proteção contra Fogo',4,'armor','prot'],['blast_protection','Proteção contra Explosões',4,'armor','prot'],['projectile_protection','Proteção contra Projéteis',4,'armor','prot'],
 ['feather_falling','Peso Pena',4,'boots'],['thorns','Espinhos',3,'armor'],['respiration','Respiração',3,'helmet'],['aqua_affinity','Afinidade Aquática',1,'helmet'],['depth_strider','Passos Profundos',3,'boots'],
 ['sharpness','Afiação',5,'sword,axe','dmg'],['smite','Julgamento',5,'sword,axe,mace','dmg'],['bane_of_arthropods','Ruína dos Artrópodes',5,'sword,axe,mace','dmg'],['density','Densidade',5,'mace','dmg'],['breach','Ruptura',4,'mace','dmg'],['wind_burst','Rajada de Vento',3,'mace'],['knockback','Repulsão',2,'sword'],['fire_aspect','Aspecto Flamejante',2,'sword,mace'],['looting','Pilhagem',3,'sword'],['sweeping_edge','Corte Varredor',3,'sword'],
 ['efficiency','Eficiência',5,'pickaxe,axe,shovel,hoe'],['silk_touch','Toque Suave',1,'pickaxe,axe,shovel,hoe','fort'],['fortune','Fortuna',3,'pickaxe,axe,shovel,hoe','fort'],
 ['unbreaking','Inquebrável',3,'all'],['mending','Remendo',1,'all']];
function buildEnch(extra){for(const k in ENCH)delete ENCH[k];for(const k in ENCA)delete ENCA[k];
 const add=(id,name,max,cats,ex)=>{id=ek(id);ENCH[id]={id,name,max:Math.max(1,max|0)||1,cats:expCats(cats),ex:ex?ek(ex):''};ENCA[id]=id;ENCA[ek(name)]=id};
 for(const r of ENCH0)add(r[0],r[1],r[2],r[3],r[4]);
 for(const o of extra||[]){if(!o||typeof o!=='object'||!o.id)continue;const id=ek(o.id),b=ENCH[id];add(id,String(o.name??o.nome??(b&&b.name)??id).slice(0,40),+(o.max??o.max_level??o.nivel_maximo)||(b&&b.max)||1,o.applies??o.aplica??o.enchants??(b?[...b.cats]:['all']),o.exclusive??o.exclusivo??(b&&b.ex))}
 Object.assign(ENCA,{prot:'protection',fireprot:'fire_protection',blastprot:'blast_protection',projprot:'projectile_protection',ff:'feather_falling',unb:'unbreaking',eff:'efficiency',sharp:'sharpness',fa:'fire_aspect',silk:'silk_touch',sweeping:'sweeping_edge',lure:'looting',repulsao:'knockback',densidade:'density',ruptura:'breach',rajada_de_vento:'wind_burst',rajada:'wind_burst',inquebravel:'unbreaking',protecao:'protection',eficiencia:'efficiency',afiacao:'sharpness',pilhagem:'looting',fortuna:'fortune',remendo:'mending'})}
buildEnch();
function findEnch(s){const k=ek(s);if(!k)return null;if(ENCA[k])return ENCA[k];const c=[...new Set(Object.keys(ENCA).filter(x=>x.startsWith(k)).map(x=>ENCA[x]))];return c.length===1?c[0]:null}
const eLv=(s,k)=>((s&&s.e&&s.e[k])|0);
const isEnch=s=>!!(s&&s.e&&Object.keys(s.e).length);
const xOf=s=>s&&(isEnch(s)||s.d>0)?{e:s.e&&isEnch(s)?{...s.e}:undefined,d:s.d>0?s.d|0:undefined}:null;
const ROM=['','I','II','III','IV','V','VI','VII','VIII','IX','X'],rom=n=>ROM[n]||String(n);
function fits(id,k){const E=ENCH[k],C=ECATS[id];if(!E||!C||!C.size)return false;if(C.has('all')||E.cats.has('all'))return true;for(const c of E.cats)if(C.has(c))return true;return false}
function applyEnch(s,k,lv){const E=ENCH[k];if(!s||!s.id)return 'Você não está segurando nenhum item.';if(!E)return 'Encantamento desconhecido.';const nm=NAMES[s.id]||'Esse item';
 if(!fits(s.id,k))return nm+' não aceita '+E.name+'.';if(maxS(s.id)>1)return 'Só itens que não empilham podem ser encantados.';
 lv=Math.max(1,lv|0);if(lv>E.max)return 'Nível máximo de '+E.name+' é '+E.max+' ('+rom(E.max)+').';
 if(s.e)for(const o in s.e)if(o!==k&&E.ex&&ENCH[o]&&ENCH[o].ex===E.ex)return E.name+' é incompatível com '+ENCH[o].name+'.';
 s.e=s.e||{};s.e[k]=lv;return ''}
/* dano base e velocidade de ataque (tooltip e golpe) */
const TDMG=[0,1,2,3,0,4],ATKS=[1.6,1.2,.9,1,1];
function baseDmg(id){const t=TOOLS[id],hd=DMG[id];return hd!=null?Math.max(1,hd):t?[4,2,3,2,1][t.k]+(TDMG[t.t]??0)*(t.k===0?1:.5)+(t.k===2?2:0):1}
const atkSpd=id=>id===ID.mace?.6:(TOOLS[id]?ATKS[TOOLS[id].k]:4); /* 0.140 maca: 0.6/s (wiki) */
/* desgaste */
function wearStack(arr,i,amt=1,armor){const s=arr[i];if(!s||!surv()||!DURA[s.id])return;const L=eLv(s,'unbreaking');let a=0;for(let k=0;k<amt;k++)if(armor?Math.random()<.6+.4/(L+1):Math.random()<1/(L+1))a++;if(!a)return;
 s.d=(s.d|0)+a;if(s.d>=DURA[s.id]){if(s.id===ID.elytra){arr[i]={id:ID.broken_elytra,n:1,e:s.e};blip(180);toast('Élitra quebrou! Repara com membrana de phantom');stopGlide()}else{arr[i]=null;blip(180);toast((NAMES[s.id]||'Item')+' quebrou!')}if(arr===arm)renderStats()}renderHotbar();if(screen==='inv')renderInv()}
function xpGain(v){v=Math.max(0,v);const c=[];if(inv[sel])c.push([inv,sel]);if(off[0])c.push([off,0]);arm.forEach((s,i)=>{if(s)c.push([arm,i])});
 const m=c.filter(([a,i])=>eLv(a[i],'mending')&&a[i].d>0);if(m.length){const [a,i]=m[Math.random()*m.length|0],s=a[i],r=Math.min(s.d,v*2);s.d-=r;v-=Math.ceil(r/2);renderHotbar()}me.xp+=v}
/* armadura: defesa, dureza e EPF */
const eLvArm=k=>{let m=0;for(const s of arm)m=Math.max(m,eLv(s,k));return m};
function armorCalc(src){let d=0,t=0,epf=0;for(const s of arm){const A=s&&ARMOR[s.id];if(!A)continue;d+=A.d;t+=A.t;
  epf+=eLv(s,'protection');if(src==='fire')epf+=2*eLv(s,'fire_protection');if(src==='blast')epf+=2*eLv(s,'blast_protection');if(src==='proj')epf+=2*eLv(s,'projectile_protection');if(src==='fall')epf+=3*eLv(s,'feather_falling')}return {d,t,epf:Math.min(20,epf)}}
const armorTotal=()=>arm.reduce((v,s)=>v+((s&&ARMOR[s.id])?ARMOR[s.id].d:0),0);
/* 0.35 protecao estilo Minecraft (formula do Java):
   pontos efetivos = min(20, max(d/5, d - 4*dano/(toughness+8)))
   dano *= 1 - efetivos/25   (20 pontos = -80%)
   depois encantamentos (EPF, teto 20): dano *= 1 - epf/25
   Reduz: melee (mob/jogador), proj (flecha), blast, fire (fogo/lava/magma).
   NAO reduz: fall (queda; so Peso Pena via EPF), drown, starve, wall
   (sufocamento), void. Escudo na offhand corta melee pela metade ANTES da
   armadura; resultado minimo 1 (nunca zera). */
function armorReduce(n,src,A){A=A||armorCalc(src);
 if(src==='melee'||src==='proj'||src==='fire'||src==='blast')
  n=n*(1-Math.min(20,Math.max(A.d/5,A.d-4*n/(A.t+8)))/25);
 return n*(1-A.epf/25)}
const UNDEAD=/zombie|zumbi|skeleton|esqueleto|husk|drowned|wither|phantom|stray|undead/i,ARTHRO=/spider|aranha|silverfish|traca|traça|endermite|bee|abelha/i;
/* grupos de itens (catálogo) */
function groupOfId(id){return GROUPOF[id]||null}
const tool=id=>TOOLS[id]||null;
/* extItem declarado junto do iconCache (0.33) */
function itemIcon(id){if(extItem[id]){const c=document.createElement('canvas');c.width=c.height=16;c.getContext('2d').drawImage(extItem[id],0,0);return c}return mkChecker(16,16)}
const gmaskCache={};function gmask(cv,id){if(id&&gmaskCache[id])return gmaskCache[id];const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(cv,0,0,64,64);const u='url('+c.toDataURL()+')';if(id)gmaskCache[id]=u;return u}
function slotEl(id,n,st){const s=document.createElement('div');s.className='slot';if(id){s._id=id;const ic=icon(id);s.appendChild(ic);if(n>1){const b=document.createElement('b');b.className='cnt';b.textContent=n;s.appendChild(b)}
  if(st&&typeof st==='object'){s._st=st;if(isEnch(st)){s.classList.add('ench');try{s.style.setProperty('--gm',gmask(ic,id))}catch{}}
   const mx=DURA[id];if(mx&&st.d>0){const f=Math.max(0,1-st.d/mx),b=document.createElement('div');b.className='dbar';const i=document.createElement('i');i.style.width=f*100+'%';i.style.background=`hsl(${Math.round(f*120)} 90% 45%)`;b.appendChild(i);s.appendChild(b)}}}return s}
var maxS=id=>STACK[id]??64;
function takeItem(id,n,x){const o=off[0];if(!x&&o&&!o.e&&!o.d&&o.id===id&&o.n<maxS(id)){const m=Math.min(n,maxS(id)-o.n);o.n+=m;n-=m;renderHotbar();if(m>0)achItem(id);if(n<=0)return 0}return addItem(id,n,x)}
function addItem(id,n=1,x){const M=maxS(id),n0=n;if(x&&(x.e||x.d)){for(let i=0;i<36;i++)if(!inv[i]){inv[i]={id,n:1,...x};renderHotbar();achItem(id);return n-1}return n}for(const s of inv)if(s&&s.id===id&&s.n<M&&!s.e&&!s.d){const k=Math.min(n,M-s.n);s.n+=k;n-=k;if(!n)break}
 for(let i=0;i<36&&n>0;i++)if(!inv[i]){const k=Math.min(n,M);inv[i]={id,n:k};n-=k}renderHotbar();if(n<n0)achItem(id);return n}
function useOne(){const s=inv[sel];if(!s)return;if(--s.n<=0)inv[sel]=null;renderHotbar()}
function cleanStack(s){const o={id:s.id|0,n:Math.min(64,s.n|0||1)};if(s.e&&typeof s.e==='object'){const e={};for(const k in s.e)if(ENCH[k]&&fits(o.id,k)){const v=s.e[k]|0;if(v>0)e[k]=Math.min(v,ENCH[k].max)}if(Object.keys(e).length)o.e=e}if(s.d>0&&DURA[o.id])o.d=Math.min(s.d|0,DURA[o.id]-1);return o}
function initSurv(w){if(Array.isArray(w.dr)&&w.dr.length)drops.length=0; /* 0.65: entidade do save (applyDim) nao e apagada */for(const r of Array.isArray(w.dr)?w.dr.slice(0,150):[]){if(!r||!ALL.includes(r.id)||!Array.isArray(r.p)||!r.p.every(Number.isFinite))continue;const x=r.x&&typeof r.x==='object'?xOf(cleanStack({id:r.id,n:1,e:r.x.e,d:r.x.d})):undefined;drops.push({did:EID++,id:r.id,n:Math.max(1,Math.min(9999,r.n|0)),pos:local(r.p),vel:[0,0,0],age:Math.max(.5,+r.a||0),x:x||undefined})}me.cr=false;me.spec=false;me.adv=false;document.body.classList.remove('spec');if(w.survival)me.fly=false;curChest=null;eatS=null;arm.fill(null);(w.arm||[]).forEach((x,i)=>{if(i<4)arm[i]=x&&x.id?cleanStack(x):null});off[0]=w.off&&w.off[0]&&w.off[0].id?cleanStack(w.off[0]):null;bossHide(); /* 0.65: mobs/orbes/projeteis vem do estado da dimensao/save */mine.c=null;carry=null;cg.fill(null);inv=Array.isArray(w.inv)?w.inv.map(s=>s&&s.id?cleanStack(s):null):[];while(inv.length<36)inv.push(null);inv.length=36;
 /* 0.141 sem itens gratis ao criar/entrar criativo */Object.assign(me,{hp:w.hp>0?w.hp:20,food:w.food??20,sat:5,xp:w.xp||0,exh:0,hungT:0,invT:0,air:15,drT:0,peak:me.pos[1]});$('#stats').style.display=w.survival?'flex':'none';$('#xp').style.display=w.survival?'block':'none';hudSig='';renderStats()}
function renderStats(){let h='',f='';
 {const at=Math.min(20,armorTotal());let a=''; /* escudinhos: 1 por 2 pontos, meio se impar */
  if(at>0){for(let i=0;i<10;i++){const v=at-i*2;a+=`<i class="ic" style="background-image:url(${v>=2?AS.f:v===1?AS.h:AS.e})"></i>`}}
  const el=$('#armorbar');if(el)el.innerHTML=a}for(let i=0;i<10;i++){const a=me.hp-i*2,b=me.food-i*2;h+=`<i class="ic" style="background-image:url(${a>=2?HS.f:a===1?HS.h:HS.e})"></i>`;f+=`<i class="ic" style="background-image:url(${b>=2?FS.f:b===1?FS.h:FS.e})"></i>`}
 {let a='';if(me.air<14.9)for(let i=0;i<Math.ceil(me.air/1.5);i++)a+='<i class="bb"></i>';$('#air').innerHTML=a}$('#hearts').innerHTML=h;$('#food').innerHTML=f;let l=0,x=me.xp;while(x>=5+l*2){x-=5+l*2;l++}$('#xp i').style.width=x/(5+l*2)*100+'%';$('#xp b').textContent=l||''}
/* 0.50 escudo Bedrock: offhand (ou mao principal) + agachar levanta; so
   bloqueia apos 0,25s, hemisfério frontal 180 graus, dano zerado, desgaste
   ceil(dano) se dano>=3, machado desativa por 5s. */
const shieldStack=()=>off[0]&&SHIELD[off[0].id]?[off,0]:inv[sel]&&SHIELD[inv[sel].id]?[inv,sel]:null;
const shieldRaised=()=>!!(world&&!screen&&shieldStack()&&(held.sneak||me.blockHeld)&&!me.glide&&performance.now()>(me.shieldOffT||0));
function shieldBlockA(){return me.blockA||0}
function shieldActive(){return shieldRaised()&&me.blockSince&&performance.now()-me.blockSince>=250}
function shieldTick(dt){const up=shieldRaised();
 if(up&&!me.blockSince)me.blockSince=performance.now();if(!up)me.blockSince=0;
 me.blockA=(me.blockA||0)+((up?1:0)-(me.blockA||0))*Math.min(1,dt*10)}
function hurt(n,src,att){if(!surv()||me.invT>0||me.hp<=0)return false;
 if(mcB('entityHurt',{entity:typeof MCUI!=='undefined'?MCUI.playerLocal():undefined,
   damage:n,damageSource:{cause:src||'script',damagingEntity:mcAtt(att)}}))return true; /* 0.79: script barrou o dano (sem knockback) */
 if((src==='melee'||src==='proj'||src==='blast')&&shieldActive()){
  const ap=att&&(att.pos||att);
  if(ap){const dx=ap[0]-me.pos[0],dz=ap[2]-me.pos[2],L=Math.hypot(dx,dz)||1,fx=Math.sin(me.yaw),fz=Math.cos(me.yaw);
   if((dx*fx+dz*fz)/L>0){ /* frente: bloqueia tudo, sem knockback */
    const ss=shieldStack();if(ss&&n>=3)wearStack(ss[0],ss[1],Math.ceil(n));
    if(att&&att.axe)me.shieldOffT=performance.now()+5000; /* machado desativa 5s */
    sfx('wood',.8); /* sem arquivo shield_block no repo: fallback madeira, sem 404 */me.invT=.5;return true}}}
 if(src&&src!=='void'&&src!=='starve'&&src!=='drown'&&src!=='wall'){const n0=n;
  {const A=armorCalc(src),br=att&&att.breach?Math.max(0,1-.15*Math.min(4,att.breach)):1;if(br<1){A.d*=br;A.t*=br}n=Math.max(1,Math.round(armorReduce(n,src,A)))} /* 0.140 Ruptura */
  if(src==='melee'||src==='proj'||src==='fire'||src==='blast'||src==='kinetic')
   arm.forEach((s,i)=>{if(s&&ARMOR[s.id])wearStack(arm,i,Math.max(1,Math.floor(n0/4)),true)});
  if(src==='melee'&&att&&att.hp>0)arm.forEach(s=>{const L=eLv(s,'thorns');if(L&&Math.random()<.15*L){if(damageMob(att,1+(Math.random()*4|0),me.pos,0,0,{kind:'player',code:profile.code,pos:me.pos.slice()})){achKill(att.type);loot(att.type,att.pos,0,false,att)}}})}
if(att&&att.mid!=null&&(src==='melee'||src==='proj'))for(const o of mobs)if(o.owner===profile.code&&o.hp>0&&!o.sitting&&o!==att)o.targetMid=att.mid; /* 0.66: domado defende o dono */
 me.hp=Math.max(0,me.hp-n);me.invT=.5;const e=$('#hurt');e.style.opacity=.5;setTimeout(()=>e.style.opacity=0,180);blip(110);
 mcA('entityHurt',{entity:typeof MCUI!=='undefined'?MCUI.playerLocal():undefined,
  damage:n,damageSource:{cause:src||'script',damagingEntity:mcAtt(att)}});
 if(me.hp<=0)die();return false}
function die(){if(me._deadEv)return;me._deadEv=true;me.ride=null;if(screen==='inv')go(null);const at=[me.pos[0],me.pos[1]+.8,me.pos[2]];for(const arr of [inv,arm,off])arr.forEach((x,i)=>{if(x){dropItem(x.id,x.n,at,null,-2,xOf(x));arr[i]=null}});
 me.hp=0;me.vel=[0,0,0];eatS=null;mine.c=null;renderHotbar();renderStats();go('death');
 mcA('entityDie',{entity:typeof MCUI!=='undefined'?MCUI.playerLocal():undefined});
 mcA('playerDie',{})}
function respawn(){me._deadEv=false;Object.assign(me,{hp:20,food:20,sat:5,xp:0,vel:[0,0,0],invT:1,air:15,drT:0});if(world&&dimOf()!=='overworld')switchDim('overworld',{quiet:true});
 if(world.inf){const g=world.ws||spawnGlobal();shiftWindow(Math.floor(g[0]/16)*16-32,Math.floor(g[2]/16)*16-32);placeAt([g[0]-world.ox,g[1],g[2]-world.oz])}else me.pos=world.ws?world.ws.slice():findSpawn();me.peak=me.pos[1];hudSig='';
 mcA('playerRespawn',{});mcA('playerSpawn',{})}
$('#respawn').onclick=()=>{respawn();go(null)};$('#deathquit').onclick=()=>{respawn();quitWorld()};
function survTick(dt){eatTick(dt);const m=Math.hypot(me.vel[0],me.vel[2]);me.exh+=dt*(held.sprint&&m>1?.1:m>.1?.012:0);if(me.exh>.5){me.exh=0;if(me.sat>0)me.sat=Math.max(0,me.sat-1);else me.food=Math.max(0,me.food-1)}
 me.hungT+=dt;if(me.hungT>4){me.hungT=0;if(me.food>=18&&me.hp<20)me.hp++;else if(me.food<=0&&me.hp>1)hurt(1,'starve')}me.invT-=dt;
 {if(inWater(1.62)){me.air-=dt/(1+eLvArm('respiration'));if(me.air<=0){me.air=0;me.drT+=dt;if(me.drT>=1){me.drT=0;me.invT=0;hurt(2,'drown')}}}else{me.air=Math.min(15,me.air+dt*6);me.drT=0}}
 {const fx=Math.floor(me.pos[0]),fz=Math.floor(me.pos[2]);
  if(isFire(get(fx,Math.floor(me.pos[1]+.4),fz))||isFire(get(fx,Math.floor(me.pos[1]+1.4),fz)))me.burnT=5;
  if(inWater(1)||precipAt(me.pos[0],me.pos[2],me.pos[1])===1)me.burnT=0;
  if(me.burnT>0){me.burnT-=dt;me.fbT=(me.fbT||0)+dt;if(me.fbT>=1){me.fbT=0;me.invT=0;hurt(2,'fire')}}
  if(isLava(get(fx,Math.floor(me.pos[1]+.4),fz))||isLava(get(fx,Math.floor(me.pos[1]+1.4),fz))){me.lvT=(me.lvT||0)+dt;if(me.lvT>=.5){me.lvT=0;me.invT=0;hurt(4,'fire')}}else me.lvT=0;
 if(ID.magma_block&&get(fx,Math.floor(me.pos[1]-.5),fz)===ID.magma_block&&me.ground&&!held.sneak){me.mgT=(me.mgT||0)+dt;if(me.mgT>=.7){me.mgT=0;me.invT=0;hurt(1,'fire')}}else me.mgT=0}
 {const ey=eye();if(suffoc(ey)){me.sfT=(me.sfT||0)+dt;if(me.sfT>=.5){me.sfT=0;me.invT=0;hurt(1,'wall')}}else me.sfT=0}
 const sig=me.hp+','+me.food+','+me.xp+','+Math.ceil(me.air/1.5)+','+armorTotal();if(sig!==hudSig){hudSig=sig;renderStats()}}
/* offhand */
let OFFSWAP=false,hbTap={i:-1,t:0},hbDirty=false,invDirty=false;
/* durante o swap da offhand, renderHotbar/renderInv sao adiados: sem reconstruir a
   hotbar todo quadro minerando, e sem mostrar as maos trocadas quando a ferramenta
   desgasta/quebra ou o bloco e colocado (renderiza 1x, ja destrocado) */
function withOff(fn){if(OFFSWAP)return fn();const A=inv[sel],B=off[0];inv[sel]=B;off[0]=A;OFFSWAP=true;let r;try{r=fn()}finally{OFFSWAP=false;const t=inv[sel];inv[sel]=off[0];off[0]=t;if(hbDirty){hbDirty=false;renderHotbar()}if(invDirty){invDirty=false;renderInv()}}return r}
function swapHand(i=sel){if(me.spec||screen||!world)return;const a=inv[i],b=off[0];if(!a&&!b)return;inv[i]=b;off[0]=a;me.eqOId=off[0]?off[0].id:0;me.eqO=1;renderHotbar();itemName()}
function offUse(auto){if(me.spec||screen||!world||!off[0])return;const id=off[0].id;if(SHIELD[id])return; /* escudo defende agachando/segurando OFF, nao usa como item */
 const tl=tool(id),ray=raycast(eye(),dirOf(me.yaw,me.pitch));if(tl&&ray&&(tl.k===3||tl.k===4)&&toolUseBlock(tl.k,ray,'off')){stopEmote();me.swingO=0;me.swingsO=(me.swingsO||0)+1} /* 0.29: offhand balanca ao arar/fazer caminho (so offhand; principal ja balancava) */else if(tl&&tl.k===2&&ray&&STRIP[ray.id])withOff(()=>doPlace(ray,!!auto));else if(tool(id)){withOff(()=>doBreak());mine.off=!!mine.c}else withOff(()=>doPlace(null,!!auto))}
function drawShieldFP(hproj,l,side){const st=getShieldTex();if(!st)return;const b=side<0?shieldBlockA():0;
 gl.uniform3f(U.ov,1,l[0],l[1]);gl.bindTexture(gl.TEXTURE_2D,st);
 gl.uniformMatrix4fv(U.m,false,chain(hproj,T(side*(.44-b*.14),-.66+b*.3,-.95),RY(side*.22*(1-b)),S(.038)));draw(shieldMesh)}
function drawOffHand(hproj,l,bob,dt=0){const o=off[0];if(!o||!o.id)return;const id=o.id;if(isShieldId(id))return drawShieldFP(hproj,l,-1);if(id!==me.eqOId){me.eqOId=id;me.eqO=0}me.eqO=Math.min(1,(me.eqO??1)+dt*5);const dropO=(1-me.eqO)*.45,it=itemMesh(id),P=VM[vmKey(id,false)],D=Math.PI/180,p=me.swingO<SWING?me.swingO/SWING:0,sp=Math.sqrt(p),g=Math.sin(sp*Math.PI);gl.uniform3f(U.ov,1,l[0],l[1]);gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);
 const mm=chain(hproj,T(.4*g-Math.sin(me.phase)*me.amp*.025,.2*Math.sin(sp*2*Math.PI)+bob-dropO,-.2*Math.sin(p*Math.PI)),T(-P.px,P.py-.05*me.crouch,P.pz),RY(-(45+Math.sin(p*p*Math.PI)*-20)*D),RZ(g*20*D),RX(g*-80*D),RY(45*D),vmMat(P,D));if(it.geo&&!it.dyn)drawItemGeo(mm,id);else{gl.uniformMatrix4fv(U.m,false,mm);gdraw(it.m,isEnch(o),it.tex||atlasTex)}}
function eat(ray){if(!surv())return false;const id=heldId();
 const f=FOOD[id];if(!f)return false;if(me.food<20&&!eatS)eatS={t:0,id,b:0,off:OFFSWAP};return true}
const NOTAGS=new Set();
function mineEntry(base){const L=BMINE[base];if(!L)return null;const ht=ITAGS[heldId()]||NOTAGS;let best=null;for(const e of L){if(e.t.every(t=>ht.has(t))&&(!best||e.t.length>best.t.length||e.t.length===best.t.length&&e.time<best.time))best=e}return best}
function mineTime(b){const base=bs(b),h=HARD[base];if(h===undefined)return 1;{const e=mineEntry(base);if(e)return e.time}
 const t=tool(heldId()),kind=KIND[base],ok=!!(t&&t.k===kind),need=MINT[base]||0,tier=t?(t.t===4?0:t.t===5?3:t.t):0,harvest=!REQ[base]||(ok&&tier>=need),
  sp=ok?[2,4,6,8,12,9][t.t]??2:1;const hs=inv[sel];let bn=0;if(ok&&sp>1&&eLv(hs,'efficiency')){const L=eLv(hs,'efficiency');bn=L*L+1}let s=sp+bn;if(inWater(1.6)&&!eLvArm('aqua_affinity'))s/=5;if(!me.ground&&!me.fly)s/=5;
 return Math.max(.04,h*(harvest?1.5:5)/s)}
function canHarvest(b){const base=bs(b);if(!REQ[base])return true;if(BMINE[base]){const e=mineEntry(base);return!!(e&&e.t.length)}const t=tool(heldId());return!!(t&&t.k===KIND[base]&&(t.t===4?0:t.t)>=(MINT[base]||0))}
function breakSurv(c,id){if(me.adv||me.spec)return false;
 if(mcB('playerBreakBlock',{blockCell:c,blockId:id,itemStack:mcHeld()}))return false; /* 0.79: script barrou, bloco fica */
 const hs=inv[sel],tt=tool(heldId());breakSurv0(c,id);
 mcA('playerBreakBlock',{blockCell:c,blockId:id,itemStack:mcHeld()});
 if(hs&&DURA[hs.id]&&inv[sel]===hs&&HARD[bs(id)]>0)wearStack(inv,sel,tt&&tt.k===0?2:1);
 return true}
function breakSurv0(c,id){if(isPortal(id))return; /* 0.58: portal so no criativo */if(isFurn(id)&&world.furn){const k=ck(c),f=world.furn[k];if(f){for(const x of f.s)if(x)dropItem(x.id,x.n,[c[0]+.5,c[1]+.5,c[2]+.5],null,0,xOf(x));delete world.furn[k]}}if((isChest(id)||CCHEST[id])&&world.chests){const k=ck(c),a=world.chests[k];if(a){for(const x of a)if(x)dropItem(x.id,x.n,[c[0]+.5,c[1]+.5,c[2]+.5],null,0,xOf(x));delete world.chests[k];Net.sendChest(k,null)}}burst(c,id);edit(...c,AIR);
 if(DBL[id]&&get(c[0],c[1]+1,c[2])===DBL[id])edit(c[0],c[1]+1,c[2],AIR);
 if(DBLTOP[id]&&get(c[0],c[1]-1,c[2])===DBLTOP[id])edit(c[0],c[1]-1,c[2],AIR);
 const b=bs(id),t=tool(heldId());if(!canHarvest(b))return
 const H0=inv[sel],silk=eLv(H0,'silk_touch'),fort=eLv(H0,'fortune'),rule=Object.hasOwn(DROPS,b)?DROPS[b]:[{id:b}];
 if(silk&&rule.some(x=>x.id!==b)&&b!==AIR){dropItem(b,1,[c[0]+.5,c[1]+.35,c[2]+.5]);return}
 for(const [did,n0] of rollDrops(rule)){let n=n0;if(fort&&did!==b&&rule.some(x=>x.id===did&&x.c==null)){const r=Math.floor(Math.random()*(fort+2))-1;if(r>0)n*=1+r}dropItem(did,n,[c[0]+.5,c[1]+.35,c[2]+.5])}spawnOrb([c[0]+.5,c[1]+.5,c[2]+.5],XPB[b]??0)}
/* drops: entradas sem chance sempre caem; com chance, um sorteio só escolhe no máximo uma delas */
const rcr=new Map();
function remoteCrack(id,a){if(!world||a.length<4)return;if(a[3]<0){rcr.delete(id);return}const l=local([a[0],a[1],a[2]]);rcr.set(id,{c:l,st:Math.max(0,Math.min(9,a[3]|0)),t:performance.now(),m:null,k:''})}
function drawRemoteCracks(){if(!rcr.size)return;const now=performance.now();for(const [id,r] of rcr){if(now-r.t>450){rcr.delete(id);continue}const [cx,cy,cz]=r.c,cid=get(cx,cy,cz);if(!cid||isWater(cid))continue;const k=r.st+','+cid;if(r.k!==k){r.k=k;const o=[];const bx=selectionBoxes(cid,cx,cy,cz);for(const b of bx)boxQuads(o,b.map((v,i)=>v+(i<3?-.003:.003)),cx,cy,cz,()=>40+r.st,()=>true,()=>[1,0]);r.m=mesh(o,r.m)}
 gl.uniform3f(U.ov,1,1,0);gl.bindTexture(gl.TEXTURE_2D,atlasTex);gl.uniformMatrix4fv(U.m,false,curVP);draw(r.m)}}
function rollDrops(rule){const out=[],r=Math.random();let acc=0,done=false;for(const x of rule||[]){if(x.c!=null){if(done)continue;acc+=x.c;if(r>=acc)continue;done=true}const a=x.min??1,b=x.max??a,n=a+(Math.random()*(b-a+1)|0);if(n>0)out.push([x.id,n])}return out}
function mineTick(dt){if(!mine.c){if(mine.lc){mine.lc=null;mine.ls=-1;if(world&&(world.server||Net.conns.size||Net.host))Net.sendCrk([0,0,0],-1)}return}if(performance.now()-mine.at>420){mine.c=null;return}const id=get(...mine.c);if(!id||isWater(id)||isPortal(id)){mine.c=null;mine.p=0;return} /* 0.58: portal nao minera no sobrevivencia */
 mine.p+=dt/mineTime(id);{const st=Math.min(9,Math.floor(mine.p*10));if((world.server||Net.conns.size||Net.host)&&(st!==mine.ls||mine.lc!==mine.c.join()||performance.now()-(mine.lt||0)>400)){mine.lt=performance.now();mine.ls=st;mine.lc=mine.c.join();Net.sendCrk(global_(mine.c),st)}}mine.s=(mine.s||0)+dt;if(mine.s>.42){mine.s=0;swing();snd(id,'hit',.5);burst(mine.c,id,2)}if(mine.p>=1){if(breakSurv(mine.c,id))snd(id,'break');mine.c=null}}
function drawCrack(){if(!surv()||!mine.c||mine.p<=0)return;const st=Math.min(9,Math.floor(mine.p*10)),key=mine.c.join()+st;
 if(crackKey!==key){crackKey=key;const t=40+st,o=[],[cx,cy,cz]=mine.c,cid=get(cx,cy,cz);const bx=selectionBoxes(cid,cx,cy,cz);for(const b of bx)boxQuads(o,b.map((v,i)=>v+(i<3?-.003:.003)),cx,cy,cz,()=>t,()=>true,()=>[1,0]);crackM=mesh(o,crackM)}
 {const [cx,cy,cz]=mine.c;let s=0,b=0;for(const d of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){s=Math.max(s,skyRaw(cx+d[0],cy+d[1],cz+d[2]));b=Math.max(b,blkRaw(cx+d[0],cy+d[1],cz+d[2]))}b=Math.max(b,blkRaw(cx,cy,cz));gl.uniform3f(U.ov,1,s/15,b/15)}
 gl.bindTexture(gl.TEXTURE_2D,atlasTex);gl.uniformMatrix4fv(U.m,false,curVP);draw(crackM)}
/* inventário */
function clickSlot(arr,i,right){const s=arr[i];if(arr.isF&&i===2&&carry)return;
 if(arr===arm&&carry&&!(ARMOR[carry.id]&&ARMOR[carry.id].s===i))return; /* so a peca do slot */
 if(!carry){if(s){carrySrc=[arr,i];if(right&&s.n>1){const h=Math.ceil(s.n/2);carry={id:s.id,n:h};s.n-=h}else{carry=s;arr[i]=null}}}
 else if(!s){if(right){arr[i]={id:carry.id,n:1};if(--carry.n<=0)carry=null}else{arr[i]=carry;carry=null}}
 else if(s.id===carry.id&&maxS(s.id)-s.n>0){const k=Math.min(right?1:carry.n,maxS(s.id)-s.n);s.n+=k;carry.n-=k;if(carry.n<=0)carry=null}
 else[arr[i],carry]=[carry,s];renderInv();renderHotbar();if(arr===arm){renderStats();saveDirty=true;if(isElytraId(arm[1]&&arm[1].id))gsnd('equip')}if(arr===curChest)Net.syncChest()}
function recipe(){const g=[];for(let r=0;r<csize;r++){g.push([]);for(let c=0;c<csize;c++){const s=cg[r*3+c];g[r].push(s?s.id:0)}}
 let r0=9,r1=-1,c0=9,c1=-1;g.forEach((row,r)=>row.forEach((v,c)=>{if(v){r0=Math.min(r0,r);r1=Math.max(r1,r);c0=Math.min(c0,c);c1=Math.max(c1,c)}}));if(r1<0)return null;
 const p=g.slice(r0,r1+1).map(row=>row.slice(c0,c1+1)),flat=p.flat().filter(Boolean),cm=(c,v)=>c<0?TAGCELL[-c-1].has(v):c===v;
 const slm=(cs,its)=>{if(cs.length!==its.length)return false;const used=new Array(its.length).fill(false),go=i=>{if(i===cs.length)return true;for(let k=0;k<its.length;k++)if(!used[k]&&cm(cs[i],its[k])){used[k]=true;if(go(i+1))return true;used[k]=false}return false};return go(0)};
 return RECIPES.find(R=>R.sl?slm(R.sl,flat):(R[0].length===p.length&&R[0][0].length===p[0].length&&R[0].every((row,r)=>row.every((v,c)=>v?cm(v,p[r][c]):!p[r][c]))))||null}
function takeResult(){const R=recipe();if(!R)return;const [,id,n]=R;const M=maxS(id);let room=0;for(const x of inv){if(!x)room+=M;else if(x.id===id)room+=M-x.n}
 if(room>=n)addItem(id,n);else{if(carry&&(carry.id!==id||carry.n+n>M))return;if(carry)carry.n+=n;else carry={id,n}}achItem(id);for(let i=0;i<9;i++)if(cg[i]&&--cg[i].n<=0)cg[i]=null;renderInv()}
let hold=null,holdT=0,suppress=false;const holdtag=document.createElement('div');holdtag.id='holdtag';document.body.appendChild(holdtag);
let lastTap=null;
function quickMove(arr,i){const s=arr[i];if(!s)return;
 if(arr===inv&&ARMOR[s.id]){const si=ARMOR[s.id].s,old=arm[si];arm[si]=s;arr[i]=old; /* troca direta peca por peca */
  if(isElytraId(s.id))gsnd('equip');renderInv();renderHotbar();renderStats();saveDirty=true;return}
 if(arr===arm){const j=inv.findIndex(x=>!x);if(j<0)return;inv[j]=s;arr[i]=null;
  renderInv();renderHotbar();renderStats();saveDirty=true;return}if(arr===inv&&SHIELD[s.id]&&!off[0]){off[0]=s;arr[i]=null;renderInv();renderHotbar();return}const dst=curChest&&arr!==curChest?curChest:arr===inv?(i<9?inv.slice(9):inv):inv;const range=dst===inv&&arr===inv?(i<9?[9,36]:[0,9]):[0,dst.length];
 for(let j=range[0];j<range[1]&&s.n>0;j++){const x=dst[j];if(x&&x.id===s.id&&!x.e&&!s.e){const k=Math.min(maxS(s.id)-x.n,s.n);x.n+=k;s.n-=k}}
 for(let j=range[0];j<range[1]&&s.n>0;j++)if(!dst[j]){dst[j]={id:s.id,n:s.n,e:s.e,d:s.d};s.n=0}
 if(s.n<=0)arr[i]=null;renderInv();renderHotbar();if(curChest)Net.syncChest()}
function gatherSame(arr,i){const s=arr[i];if(!s||carry)return;const M=maxS(s.id);if(s.n>=M)return;for(const src of [inv,curChest].filter(Boolean)){for(let j=0;j<src.length&&s.n<M;j++){const x=src[j];if(!x||x.id!==s.id||(src===arr&&j===i))continue;const k=Math.min(M-s.n,x.n);s.n+=k;x.n-=k;if(x.n<=0)src[j]=null}}renderInv();renderHotbar();if(curChest)Net.syncChest()}
function slotBtn(arr,i,ghost){const s=arr[i],ps=carry&&carrySrc&&carrySrc[0]===arr&&carrySrc[1]===i&&(!s||s.id===carry.id),e=ps?slotEl(carry.id,(s?s.n:0)+carry.n,carry):slotEl(s&&s.id,s&&s.n,s);if(ps)e.classList.add('picked');if(ghost&&!(s&&s.id)&&!ps){const t=document.createElement('span');t.innerHTML=ghost;e.appendChild(t)}e._s=[arr,i];
 e.onpointerdown=ev=>{if(ev.button>0)return;if(carry){hold={dist:true,first:[arr,i],last:[arr,i],moved:false};return}
  if(s&&s.n>1&&!(arr.isF&&i===2)){hold={arr,i,id:s.id,total:s.n,n:1,t0:performance.now(),x:evXY(ev)[0],y:evXY(ev)[1],el:e,committed:false};clearInterval(holdT);holdT=setInterval(holdTick,40)}};
 e.onclick=ev=>{if(suppress)return;if(ev.shiftKey&&arr[i]&&!carry){quickMove(arr,i);return}const now=performance.now(),dbl=lastTap&&lastTap.a===arr&&lastTap.i===i&&now-lastTap.t<420;lastTap={a:arr,i,t:now};clickSlot(arr,i,splitMode);if(dbl){lastTap=null;if(carry)gatherSame(arr,i);else quickMove(arr,i)}};e.oncontextmenu=ev=>{ev.preventDefault();clickSlot(arr,i,true)};return e}
function holdTick(){const h=hold;if(!h||h.dist||h.committed){clearInterval(holdT);return}const dt=performance.now()-h.t0;if(dt<250)return;
 h.n=Math.min(h.total,1+Math.floor((dt-250)/1400*h.total));let bar=h.el.querySelector('.dur');if(!bar){bar=document.createElement('div');bar.className='dur';bar.innerHTML='<i></i>';h.el.appendChild(bar)}
 bar.firstChild.style.width=h.n/h.total*100+'%';holdtag.style.display='block';holdtag.textContent='Pegou '+h.n;const r=rectApp(h.el.getBoundingClientRect());holdtag.style.left=r.left+'px';holdtag.style.top=Math.max(0,r.top-26)+'px'}
function holdCommit(){const h=hold;if(!h||h.committed||h.dist||performance.now()-h.t0<250)return false;const s=h.arr[h.i];if(!s||s.id!==h.id||carry)return false;
 const n=Math.min(h.n,s.n);carry={id:h.id,n};carrySrc=[h.arr,h.i];s.n-=n;if(s.n<=0)h.arr[h.i]=null;holdtag.style.display='none';hold={dist:true,first:null,last:[h.arr,h.i],moved:true};
 suppress=true;setTimeout(()=>suppress=false,200);renderInv();renderHotbar();if(h.arr===curChest)Net.syncChest();return true}
function dropOne(a,i){if(!carry||(a.isF&&i===2))return;
 if(a===arm&&!(ARMOR[carry.id]&&ARMOR[carry.id].s===i))return;const s=a[i];if(!s)a[i]={id:carry.id,n:1};else if(s.id===carry.id&&s.n<maxS(s.id))s.n++;else return;if(--carry.n<=0)carry=null;renderInv();renderHotbar();if(a===curChest)Net.syncChest()}
addEventListener('pointermove',e=>{if(!hold)return;
 if(!hold.dist){if(!hold.committed&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>10&&!holdCommit()){hold=null;clearInterval(holdT);holdtag.style.display='none'}return}
 if(!carry||screen!=='inv')return;const el=document.elementFromPoint(e.clientX,e.clientY),sl=el&&el.closest&&el.closest('.slot');if(!sl||!sl._s)return;const [a,i]=sl._s;
 if(hold.last&&hold.last[0]===a&&hold.last[1]===i)return;if(!hold.moved){hold.moved=true;if(hold.first)dropOne(...hold.first)}hold.last=[a,i];dropOne(a,i);suppress=true;setTimeout(()=>suppress=false,200)});
const holdEnd=()=>{const h=hold;if(!h)return;if(!h.dist&&!h.committed)holdCommit();clearInterval(holdT);holdtag.style.display='none';hold=null};
addEventListener('pointerup',holdEnd);addEventListener('pointercancel',holdEnd);
function fitInv(){const p=$('#invwrap');if(!p||screen!=='inv')return;p.style.zoom=1;const need=p.scrollHeight,av=VH()-6,needW=p.scrollWidth,avW=VW()-6;const z=Math.min(need>av?av/need:1,needW>avW?avW/needW:1);p.style.zoom=Math.max(.35,z)} /* 0.72: encolhe o conjunto (abas+paineis+hotbar) pra caber sem cortar */
addEventListener('resize',fitInv);
function renderInv(){if(OFFSWAP){invDirty=true;return}renderInv0();fitInv()}
const openGrps=new Set(); /* 0.45: grupos abertos no criativo (+ vira -) */
function groupCells(list,tab){const seen=new Set(),out=[];
 for(const id of list){const gs=(GROUPOF[id]||[]).filter(x=>tab===4||x.cat===tab);
  for(const G0 of gs)if(!seen.has(G0.key)){seen.add(G0.key);out.push({id:G0.icon,grp:G0});
   if(openGrps.has(G0.key))for(const it of G0.items)if(ALL.includes(it))out.push({id:it,inGrp:G0})}
  if(!gs.length)out.push({id})}return out}
let rtab=1,invView=null,invHelp=false; /* 0.72: visual igual ao original: abas Construcao/Equipamento/Itens/Natureza/busca no topo, barra direita livro(so criativo)/inventario/personagem/?/X */
const catOf=id=>CAT[bs(id)]??CAT[id]??(isItem(id)?3:1),catIcon=c=>ALL.find(id=>catOf(id)===c)||0;
const INVCATS=[[1,'Construção','icon_recipe_construction'],[2,'Equipamento','icon_recipe_equipment'],[3,'Itens','icon_recipe_item'],[0,'Natureza','icon_recipe_nature'],[4,'Todos os itens',null]]; /* icones reais icon_recipe_* do zip ui dele */
const invMode=()=>curFurn?2:curChest?1:0;
function invViewNow(){const mode=invMode();if(mode)return'char';if(invView)return invView;return surv()?'char':'cat'} /* criativo abre na categoria, sobrevivencia no personagem */
const leftIsRecipes=()=>{const v=invViewNow();return v==='book'||(surv()&&v==='inv')};
function renderInvTabs(){const tb=$('#rtabs'),v=invViewNow(),mode=invMode();tb.textContent='';
 const showTabs=!mode&&v!=='char';tb.style.display=showTabs?'flex':'none';
 if(showTabs)for(const [c,name,slug] of INVCATS){const btn=document.createElement('button');btn.title=name;btn.dataset.cat=c;
  {const im=document.createElement('img');im.src='ui/'+(slug||'magnifyingGlass')+'.png';im.alt='';btn.appendChild(im)}
  const active=(v==='cat'&&rtab===c)||(v==='search'&&c===4)||((v==='inv'||v==='book')&&rtab===c);
  btn.className='invtab'+(c===4?' search':'')+(active?' sel':'');
  btn.onclick=()=>{if(!surv()&&(v==='cat'||v==='search'||v==='char')){invView=c===4?'search':'cat';rtab=c===4?4:c}
   else{rtab=c;if(v==='char')invView=surv()?'inv':'book'}
   if(c!==4&&v!=='inv')cq='';renderInv()};
  tb.appendChild(btn)}
 const bar=$('#invbar');bar.textContent='';bar.style.display=mode?'none':'flex';
 if(mode)return;
 const mk=(key,title,content,active,fn)=>{const btn=document.createElement('button');btn.className='invbarbtn'+(active?' sel':'');btn.title=title;btn.dataset.view=key;
  if(typeof content==='string')btn.innerHTML=content;else if(content)btn.appendChild(content);
  btn.onclick=fn;bar.appendChild(btn);return btn};
 const ico=f=>{const im=document.createElement('img');im.className='invico';im.src='ui/'+f+'.png';im.alt='';return im};
 if(!surv())mk('book','Livro de receitas',ico('creative_icon'),v==='book',()=>{invView='book';if(rtab===4)rtab=1;renderInv()}); /* livro SO no criativo (pedido dele); icone real creative_icon do zip */
 mk('inv','Inventário',ico('recipe_book_icon'),v==='inv',()=>{invView='inv';renderInv()});
 mk('char','Personagem',ico('inventory_icon'),v==='char',()=>{invView='char';renderInv()});
 mk('help','Ajuda','<span class="invq">?</span>',invHelp,()=>{invHelp=!invHelp;renderInv()});
 mk('close','Fechar',ico('close_X_button'),false,()=>go(null));
 const hp=$('#invhelp');hp.style.display=invHelp?'block':'none';
 if(invHelp)hp.textContent=surv()?'Toque num item pra pegar e soltar. Toque duas vezes move rápido. Botão do inventário abre as receitas; toque numa receita pra preencher a fabricação.':'Abas no topo trocam a categoria. Toque num item pra pegar, toque num slot pra guardar. + abre o grupo. Lupa busca em todos os itens.'}
function renderLeft(){renderInvTabs();const v=invViewNow(),rp=$('#rpanel');rp.textContent='';
 const recipes=leftIsRecipes(),searching=v==='search'||(v==='inv'&&!surv())||rtab===4;
 const cs=$('#csearch');cs.style.display=searching?'block':'none';if(cs.value!==cq)cs.value=cq;
 $('#lefttitle').textContent=searching?'Todos os itens':(INVCATS.find(x=>x[0]===rtab)||[])[1]||'Itens';
 rp.className='grid '+(v==='cat'||v==='search'?'cols16':'cols7');
 if(recipes){const q=cq.toLowerCase();
  for(const R2 of [...RB].sort((a,b)=>(canCraft(b)?1:0)-(canCraft(a)?1:0))){
   if(rtab!==4&&catOf(R2[1])!==rtab)continue;
   if(q&&!(NAMES[R2[1]]||'').toLowerCase().includes(q))continue;
   const e=slotEl(R2[1],R2[2]);e.title=NAMES[R2[1]]||'';e.style.opacity=canCraft(R2)?1:.4;e.onclick=()=>{fillRecipe(R2)};rp.appendChild(e)}}
 else{const q=cq.toLowerCase();
  let list=ALL.filter(id=>searching?( !q||(NAMES[id]||'').toLowerCase().includes(q)||(GROUPOF[id]||[]).some(g=>g.name.toLowerCase().includes(q))):catOf(id)===rtab);
  const cells=q?list.map(id=>({id})):groupCells(list,searching?4:rtab);
  for(const c of cells){const id=c.id,e=slotEl(id);
   if(c.grp){e.title=c.grp.name;e.classList.add('grp');const bd=document.createElement('b');bd.className='grpbadge';
    bd.textContent=openGrps.has(c.grp.key)?'\u2212':'+';e.appendChild(bd);
    e.onclick=()=>{openGrps.has(c.grp.key)?openGrps.delete(c.grp.key):openGrps.add(c.grp.key);renderInv()};rp.appendChild(e);continue}
   e.title=NAMES[id]||'';if(c.inGrp)e.classList.add('grpin');
   if(carry&&carrySrc&&carrySrc[0]==='cat'&&carrySrc[1]===id)e.classList.add('picked');e.onclick=()=>{if(carry&&carrySrc&&carrySrc[0]==='cat'&&carrySrc[1]===id){carry=null;carrySrc=null;renderInv();return}carry={id,n:maxS(id)};carrySrc=['cat',id];renderInv()} /* 0.29 ajuste (pedido dele): no criativo, clicar na lista com item no cursor apaga o item de proposito (jeito dele de deletar); fechar a tela continua devolvendo via returnCarry/flushInv */;rp.appendChild(e)}}}
function fixTools(){for(let i=0;i<inv.length;i++){const s=inv[i];if(s&&s.n>maxS(s.id)){let ex=s.n-maxS(s.id);s.n=maxS(s.id);for(let j=0;j<inv.length&&ex>0;j++)if(!inv[j]){inv[j]={id:s.id,n:1};ex--}}}}
function returnCarry(){if(!carry)return true;if(carrySrc&&carrySrc[0]==='cat'){carry=null;carrySrc=null;return true}
 let left=carry.n;const x=xOf(carry);
 if(carrySrc){const [a,j]=carrySrc,t=a[j];if(!t){a[j]=carry;left=0}else if(t.id===carry.id&&!t.e&&!t.d&&!carry.e&&!carry.d){const k=Math.min(left,maxS(t.id)-t.n);t.n+=k;left-=k}}
 if(left>0)left=addItem(carry.id,left,x);
 if(left>0){carry={id:carry.id,n:left,...(x||{})};carrySrc=null;return false} /* 0.29: item selecionado nunca some */
 carry=null;carrySrc=null;return true}
function renderInv0(){chestSyncLocal();if(!carry)carrySrc=null;fixTools();$('#sinv').style.display='flex';
 const mode=invMode(),v=invViewNow();
 $('#invtitle').textContent=typeof MCUI!=='undefined'?MCUI.titleFor(curFurn?'furnace':curChest?(curChest.length>27?'large_chest':'chest'):csize===3?'crafting':'inventory'):(curFurn?'Fornalha':curChest?(curChest.length>27?'Baú grande':'Baú'):csize===3?'Mesa de trabalho':'Inventário'); /* 0.67: titulo vem de ui/*_screen.json */
 /* 0.72: cabecalho do painel principal so no bau/fornalha/mesa; no inventario quem manda e a barra de cima igual ao original */
 $('#mainhead').style.display=(mode||csize===3)?'flex':'none';
 const showLeft=!mode&&v!=='char',showMain=!!mode||v!=='cat'&&v!=='search';
 $('#rside').style.display=showLeft?'flex':'none';
 $('#smain').style.display=showMain?'flex':'none';
 $('#invhot').style.display=(!mode&&(v==='cat'||v==='search'))?'flex':'none';
 $('#invwrap').dataset.view=mode?'container':v;$('#invwrap').dataset.mode=surv()?'surv':'creative'; /* 0.72: CSS da sobra embaixo distingue sobrevivencia lado a lado */
 const sg=$('#sgrid');sg.textContent='';for(let i=9;i<36;i++)sg.appendChild(slotBtn(inv,i));const sep=document.createElement('div');sep.style.cssText='grid-column:1/-1;height:6px';sg.appendChild(sep);for(let i=0;i<9;i++)sg.appendChild(slotBtn(inv,i));
 $('#invlabel').style.display=mode?'':'none';$('#chesttitle').style.display=mode===1?'':'none';$('#furnbox').style.display=mode===2?'flex':'none';$('#toprow').style.display=mode?'none':'';
 if(mode===1){const g=$('#chestgrid');g.textContent='';$('#chestlabel').textContent=curChest.length>27?'Baú grande':'Baú';for(let i=0;i<curChest.length;i++)g.appendChild(slotBtn(curChest,i))}
 if(mode===2)renderFurn();
 if(!mode){const ar=$('#armor');ar.textContent='';['empty_armor_slot_helmet','empty_armor_slot_chestplate','empty_armor_slot_leggings','empty_armor_slot_boots'].forEach((g,i)=>ar.appendChild(slotBtn(arm,i,'<img src="ui/'+g+'.png" alt="">')));const of=$('#offh');of.textContent='';of.appendChild(slotBtn(off,0,'<img src="ui/empty_armor_slot_shield.png" alt="">')); /* 0.67: empty_armor_slot_* reais do ui.zip */
  const cd=$('#cgrid');cd.textContent='';cd.style.gridTemplateColumns=`repeat(${csize},var(--invslot))`;for(let r=0;r<csize;r++)for(let c=0;c<csize;c++)cd.appendChild(slotBtn(cg,r*3+c));
  $('#ctitle').textContent=csize===3?'Mesa de trabalho':'Fabricação';const R=recipe(),cr=$('#cres');cr.textContent='';const re=slotEl(R&&R[1],R&&R[2]);re.onclick=takeResult;cr.appendChild(re)}
 if(showLeft||!mode)renderLeft();else renderInvTabs();
 if(!mode&&(v==='cat'||v==='search')){const h=$('#chot');h.textContent='';for(let i=0;i<9;i++){const e=slotBtn(inv,i);if(i===sel)e.classList.add('sel');h.appendChild(e)}}
 cf.textContent='';const fl=carry&&!carrySrc&&screen==='inv';if(fl){cf.appendChild(slotEl(carry.id,carry.n,carry));cf.style.left='calc(50% - 22px)';cf.style.top='6px'}cf.style.display=fl?'block':'none'}
function flushInv(){chestSyncLocal();curChest=null;curChestKeys=null;curChestHalves=null;curFurn=null;hold=null;clearInterval(holdT);holdtag.style.display='none';const lost=[];if(!surv()&&carry&&!returnCarry())lost.push([carry.id,carry.n,xOf(carry)]);for(const s of [...cg,surv()?carry:null])if(s){const r=addItem(s.id,s.n,xOf(s));if(r>0)lost.push([s.id,r,xOf(s)])}for(const [id,n,x] of lost)dropItem(id,n,[me.pos[0],me.pos[1]+1.2,me.pos[2]],null,-2,x);cg.fill(null);carry=null;carrySrc=null;cf.style.display='none';invView=null;invHelp=false;cq='';renderHotbar()} /* 0.72: fechar volta pra tela inicial do inventario */
const ip=$('#invplayer'),ipc=ip.getContext('2d');
function drawInvPlayer(now,cw,ch){const r=rectApp(ip.getBoundingClientRect()),dp=cw/VW(),x=Math.round(r.left*dp),w=Math.round(r.width*dp),h=Math.round(r.height*dp),y=Math.round(ch-r.bottom*dp);if(w<4||h<4)return;
 gl.enable(gl.SCISSOR_TEST);gl.viewport(x,y,w,h);gl.scissor(x,y,w,h);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1f(U.day,1);gl.uniform1f(U.br,.2);gl.uniform1f(U.far,100);gl.uniform3f(U.fog,0,0,0);
 drawPlayer(chain(persp(.7,w/h,.1,50),T(0,-.95,-2.95)),myLook,[0,0,0],UIP.inv.yaw,UIP.inv.pitch,0,0,1,0,{armor:uiArmor(),item:heldId(),item2:off[0]?off[0].id:0,capeKey:'ui-inv',block:shieldBlockA()});gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,cw,ch);ipc.drawImage(cv,x,ch-y-h,w,h,0,0,ip.width,ip.height)}
let pauseVeilTex=null;{const im=new Image();im.onload=()=>{pauseVeilTex=texture(im)};im.src='textures/ui/starblock/hud_cube.png'} /* 0.84: veu da pause = hud_cube.png dele (preto alpha 200/255, ~80%), nao cor desenhada */
function drawPausePlayer(cw,ch){const st=$('#pausestage');if(!st)return;const r=rectApp(st.getBoundingClientRect()),dp=cw/VW(),X=Math.round(r.left*dp),Wd=Math.round(r.width*dp),Ht=Math.round(r.height*dp),Y=Math.round(ch-r.bottom*dp);if(Wd<4||Ht<4)return; /* 0.84: pause igual referencia, mundo atras do veu */
 gl.viewport(0,0,cw,ch);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthFunc(gl.ALWAYS);if(pauseVeilTex)drawBg(pauseVeilTex);gl.depthFunc(gl.LESS);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT); /* veu sempre por cima do fundo/mundo */
 gl.enable(gl.SCISSOR_TEST);gl.viewport(X,Y,Wd,Ht);gl.scissor(X,Y,Wd,Ht);gl.uniform1f(U.day,1);gl.uniform1f(U.br,.2);gl.uniform1f(U.far,100);gl.uniform3f(U.fog,0,0,0);
 drawPlayer(chain(persp(.7,Wd/Ht,.1,50),T(0,-.95,-3.4)),myLook,[0,0,0],UIP.pause.yaw,UIP.pause.pitch,0,0,1,0,{armor:[0,0,0,0],item:heldId(),item2:off[0]?off[0].id:0,capeKey:'ui-pause' /* 0.100: pause SO capa/cosmeticos, elitra NAO aparece na pause nem no title; elitra so no jogo e vestiario */,block:shieldBlockA()});gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,cw,ch)}
function drawShopPlayer(now,cw,ch){const st=$(screen==='loja'?'#lojastage':'#wardstage');if(!st)return;const r=rectApp(st.getBoundingClientRect()),dp=cw/VW(),X=Math.round(r.left*dp),Wd=Math.round(r.width*dp),Ht=Math.round(r.height*dp),Y=Math.round(ch-r.bottom*dp);if(Wd<4||Ht<4)return; /* 0.84: personagem a esquerda igual referencia da loja */
 const ui=UIP[screen];if(!ui.drag&&Math.abs(ui.vel)>.02){ui.yaw+=ui.vel/60;ui.vel*=Math.exp(-2.2/60)}
 gl.viewport(0,0,cw,ch);drawBg(bgStarTex);gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.SCISSOR_TEST);gl.viewport(X,Y,Wd,Ht);gl.scissor(X,Y,Wd,Ht);gl.uniform1f(U.day,1);gl.uniform1f(U.br,.2);gl.uniform1f(U.far,100);gl.uniform3f(U.fog,0,0,0);
 const z=screen==='wardrobe'?ui.zoom:1;
 drawPlayer(chain(persp(.7,Wd/Ht,.1,50),T(0,-.95,-4.6/z)),myLook,[0,0,0],ui.yaw,ui.pitch,now/180,0,1,0,{armor:screen==='loja'?[0,0,0,0]:uiArmorUI(),capeKey:'ui-'+screen,emote:{key:'ui-wardrobe',id:screen==='wardrobe'?wardEmote:null,t:wardEmote?(now-wardEmoteT0)/1000:0}});
 gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,cw,ch)}
/* mobs */
function bx(t,x,y,z,w,h,d){const o=[],u=(t%8)/8+.01,v=(t/8|0)/8+.01;FACES.forEach(F=>quad(o,F.c.map(c=>[x+c[0]*w,y+c[1]*h,z+c[2]*d]),u,v,u+.1,v+.1,1,0,F.s));return o}
/* os mobs vêm de entities/mobs.json */
const MOBS={};
const mobList=()=>Object.keys(MOBS);
function mobLook(K){return K.look||(K.look={tex:texture(mkChecker(64,64)),cape:null,slim:false})}
function buildQuad(img,old){const th=img.height,om=old&&old.m||{},P=(u,v,w,h,d,ox,oy,oz,o)=>mesh(skinBox(u,v,w,h,d,ox,oy,oz,0,64,th),o);
 return {tex:texture(img,old&&old.tex||undefined),m:{body:P(28,8,10,16,8,-5,-8,-4,om.body),head:P(0,0,8,8,8,-4,-4,-4,om.head),snout:P(16,16,4,3,1,-2,-2,4,om.snout),leg:P(0,16,4,6,4,-2,-6,-2,om.leg)}}}
function applyMobTex(K,img){if(K.geoPath){try{K.gtex=texture(geoTexImg(img,K),K.gtex);(K.gtexs=K.gtexs||[])[0]=K.gtex;(K.gimgs=K.gimgs||[])[0]=img}catch{}return}if(K.model==='humanoid'){try{texture(normalizeSkin(img),mobLook(K).tex)}catch{}}else if(img.width>=64)K.q=buildQuad(img,K.q)}
function drawQuad(vp,m,K,l,die){const Q=K.q||(K.q=buildQuad(mkChecker(64,32))),base=chain(vp,T(...m.pos),RY(m.yaw),RZ(die),S((K.scale||1)/16));gl.uniform3f(U.ov,1,l[0],l[1]);gl.bindTexture(gl.TEXTURE_2D,Q.tex);
 const q=(mt,...r)=>{gl.uniformMatrix4fv(U.m,false,chain(base,...r));draw(mt)},sw=Math.sin(m.ph)*.7;
 q(Q.m.body,T(0,11,0),RX(-Math.PI/2));q(Q.m.head,T(0,12,10));draw(Q.m.snout);
 for(const [x,z,sg] of [[3,5,1],[-3,5,-1],[3,-5,-1],[-3,-5,1]])q(Q.m.leg,T(x,6,z),RX(sw*sg))}
const deathDur=K=>Math.max(.7,(K&&K.animDur&&K.animDur.death)||0); /* 0.34: corpo fica o tempo do clip de morte */
function drawMob(vp,m){const K=MOBS[m.type];if(!K)return;const l=lightFor(m.pos),dc=K.anims&&K.anims.death,die=m.die&&!dc?Math.min(1,m.die/.35)*Math.PI/2:0;
 const fuseFlash=m.fuseT>0&&typeof tntWhite==='function'&&tntWhite({fuse:m.fuseT});
 if(m.ht>0||(m.die&&!dc))gl.uniform3f(U.tint,1.5,.45,.45);
 else if(fuseFlash)gl.uniform3f(U.tint,2.2,2.2,2.2); /* 0.66: creeper pisca branco igual TNT */
 else if(m.color){const c=hexRGB(m.color,[1,1,1]);gl.uniform3f(U.tint,Math.min(1.6,c[0]*1.5+.25),Math.min(1.6,c[1]*1.5+.25),Math.min(1.6,c[2]*1.5+.25))} /* 0.66: la tingida */
 else if(m.wool===false)gl.uniform3f(U.tint,1.08,.82,.82); /* 0.66: tosquiado rosado e menor */
 const sc=mobScale(m,K)*(m.fuseT>0?1+(1-Math.min(1,m.fuseT/(K.explode?K.explode.fuse:1.5)))*.12:1);
 const vp2=sc!==1||m.sitting?chain(vp,T(m.pos[0],m.pos[1]-(m.sitting?.22:0),m.pos[2]),S(sc),T(-m.pos[0],-m.pos[1],-m.pos[2])):vp; /* 0.66: bebe escala .5 */
 if(K.geo&&K.geoPath)drawGeoMob(vp2,m,K,l,die);else if(K.model==='humanoid')drawPlayer(vp2,mobLook(K),m.pos,m.yaw,0,m.ph,.9,l[0],l[1],{zom:K.hostile?1:0,die,armor:(K.armor&&K.armor.pieces)||null});else drawQuad(vp2,m,K,l,die);
 gl.uniform3f(U.ov,0,0,0);gl.uniform3f(U.tint,1,1,1);drawMobExtras(vp,m,K,l)}
/* 0.34: nascer mob (ovo de spawn, /summon, spawn natural) */
function spawnMobAt(type,pos,opts){const K=MOBS[type];if(!K||mobs.length>=90)return null;
 const _spawnEv=()=>mcA('entitySpawn',{entityMob:m});
 const m={mid:GW()?-(Math.random()*1e9|0):Math.random()*1e9|0,type,pos:pos.slice(),vel:[0,0,0],yaw:0,hp:K.hp,ph:0,wt:0,dir:[0,0],cd:0,ht:0,kx:0,kz:0,
  age:0,owner:null,sitting:false,saddled:false,leashed:false,leashBy:null,wool:true,
  color:K.color||null,colorName:K.colorName||null,breedCd:0,loveT:0,panicT:0,angryT:0,angryAt:null,
  targetMid:null,lastAttacker:null,fuseT:0,milkCd:0,airT:15,eggT:K.eggLay?K.eggLay.min+Math.random()*(K.eggLay.max-K.eggLay.min):0};
 if(opts)Object.assign(m,opts);
 if(GW())m.local=1;mobs.push(m);_spawnEv();return m}
function useSpawnEgg(ray){const type=SPAWN_MOB[heldId()];if(!type||!MOBS[type]||!ray)return false;
 const hit=ray.hit,above=[hit[0]+.5,hit[1]+1.01,hit[2]+.5],prev=[ray.prev[0]+.5,ray.prev[1]+.01,ray.prev[2]+.5];
 const pos=!isSolid(get(hit[0],hit[1]+1,hit[2]))?above:prev;
 if(!inb(Math.floor(pos[0]),Math.floor(pos[1]),Math.floor(pos[2])))return true;
 const m=spawnMobAt(type,pos);if(!m)return true;mcA('itemUse',{itemStack:mcHeld()});m.yaw=me.yaw+Math.PI;poof(pos);mobSnd(type,'ambient',pos);
 if(surv())useOne();return true} /* criativo nao consome */
function useHeal(){const h=HEAL[heldId()];if(!h||!surv()||me.hp>=20||me.hp<=0)return false;
 mcA('itemUse',{itemStack:mcHeld()});me.hp=Math.min(20,me.hp+h);useOne();hudSig='';renderStats();blip(880);setTimeout(()=>blip(1174),90);
 for(let i=0;i<10;i++)addPart([me.pos[0]+(Math.random()-.5)*.7,me.pos[1]+.4+Math.random()*1.3,me.pos[2]+(Math.random()-.5)*.7],[0,.8+Math.random()*.6,0],.7,tileUV(35),.06,-1,true);
 return true}
/* ---------- 0.66 funcoes genericas de mob (schema no parseMobFn, data.js) ----------
   Estado no mob: age<0 bebe (segundos pra crescer), owner (code), sitting,
   saddled, leashed/leashBy, wool (false=tosquiado), color/colorName, name,
   breedCd, loveT, panicT, angryT/angryAt, targetMid, lastAttacker, fuseT. */
const mobBaby=m=>!!m&&(m.age||0)<0;
const mobScale=(m,K)=>(mobBaby(m)?.5:1)*(m&&m.wool===false?.92:1);
const mh=(m,K)=>(K?K.h:1)*(mobBaby(m)?.5:1);
const mwM=(m,K)=>mw(K)*(mobBaby(m)?.5:1);
const mobPersistent=(m,K)=>!!(K&&K.persistent||m.name||m.owner||m.saddled||m.leashed||m.rideBy);
const itemMatch=(id,slug,hid,hslug)=>!!hid&&((id&&id===hid)||(slug&&slug===hslug));
const listMatch=(ids,slugs,hid,hslug)=>!!hid&&((ids&&ids.includes(hid))||(slugs&&hslug&&slugs.includes(hslug)));
function mobHearts(m,n=7){for(let i=0;i<n;i++)addPart([m.pos[0]+(Math.random()-.5)*.8,m.pos[1]+mh(m,MOBS[m.type])*.8+Math.random()*.5,m.pos[2]+(Math.random()-.5)*.8],[(Math.random()-.5)*.4,.7+Math.random()*.5,(Math.random()-.5)*.4],.8,tileUV(35,true),.07,-1,true)}
function mobSmoke(m,n=7){for(let i=0;i<n;i++)addPart([m.pos[0]+(Math.random()-.5)*.8,m.pos[1]+mh(m,MOBS[m.type])*.7+Math.random()*.5,m.pos[2]+(Math.random()-.5)*.8],[(Math.random()-.5)*.5,.5+Math.random()*.5,(Math.random()-.5)*.5],.7,tileUV(34,true),.08,-1,true)}
function mobByMid(mid){return mid==null?null:mobs.find(x=>x.mid===mid&&x.hp>0&&!x.die)||null}
function playerPosByCode(code){if(!code)return null;if(String(code).startsWith('fence:')){const q=String(code).slice(6).split(',').map(Number);return{pos:[q[0]-(world.ox||0)+.5,q[1]+.9,q[2]-(world.oz||0)+.5],id:null,code}}if(code===profile.code)return{pos:me.pos,id:null,code};
 const p=Net.players.get(code);if(!p||(p.dim||'overworld')!==world.dim)return null;return{pos:local(p.goal||p.pos),id:p.info.id,code}}
function mobGive(actor,slug,count,pos){if(!slug||!(count>0))return;const id=ID[slug]||0;
 if(actor.local){if(!id)return;const left=addItem(id,count);if(left>0)dropItem(id,left,pos||[me.pos[0],me.pos[1]+1,me.pos[2]])}
 else if(actor.code&&typeof Net!=='undefined')Net.route({t:'mgive',to:actor.code,from:profile.code,give:slug,count})}
function mobConsume(actor,slug){if(actor.local){if(surv())useOne()}
 else if(actor.code&&typeof Net!=='undefined')Net.route({t:'mgive',to:actor.code,from:profile.code,consume:slug})}
function mobWear(actor){if(actor.local&&surv()&&inv[sel]&&DURA[inv[sel].id])wearStack(inv,sel,1)}
function mobSound(m,sound){if(!sound)return;if(MOBS[m.type]&&MOBS[m.type].sounds&&MOBS[m.type].sounds[sound])mobSnd(m.type,sound,m.pos);else blip(660)}
/* montar: so local (multiplayer simples); assento [x direita,y cima,z frente] */
function seatPos(m){const K=MOBS[m.type],s=(K&&K.rideable&&K.rideable.seats[0])||[0,(K?K.h:.9)*.85,0];
 const sy=Math.sin(m.yaw),cy=Math.cos(m.yaw),bs=mobBaby(m)?.5:1;
 return[m.pos[0]+(cy*s[0]+sy*s[2])*bs,m.pos[1]+s[1]*bs,m.pos[2]+(-sy*s[0]+cy*s[2])*bs]}
function mountMob(m){if(!m||m.hp<=0||mobBaby(m))return false;const K=MOBS[m.type];
 if(me.ride&&me.ride!==m)dismountMob();me.ride=m;m.rideBy=profile.code;m.sitting=false;
 me.pos=seatPos(m);me.vel=[0,0,0];me.peak=me.pos[1];me.fly=false;stopGlide();
 if(K.tame&&!m.owner){if(Math.random()<Math.max(.15,K.tame.chance||.25)){m.owner=profile.code;mobHearts(m,10)}else{mobSmoke(m);m.buckT=1+Math.random()}}
 return true}
function dismountMob(){const m=me.ride;if(!m)return false;me.ride=null;if(m.rideBy===profile.code)m.rideBy=null;m.buckT=0;
 const side=[m.pos[0]+Math.cos(m.yaw)*1.1,m.pos[1]+.1,m.pos[2]-Math.sin(m.yaw)*1.1];
 me.pos=!collides(side)?side:[m.pos[0],m.pos[1]+mh(m,MOBS[m.type])+.2,m.pos[2]];
 me.vel=[0,0,0];me.peak=me.pos[1];me.sy=me.pos[1];return true}
function ridePhysics(dt){const m=me.ride;
 if(!m||m.hp<=0||m.die||!mobs.includes(m)||entFrozen(m.pos)){me.ride=null;if(m&&m.rideBy===profile.code)m.rideBy=null;return}
 if(held.sneak&&!me._rideSnk){me._rideSnk=true;dismountMob();return}
 if(!held.sneak)me._rideSnk=false;
 const p=seatPos(m);me.vel=[(p[0]-me.pos[0])/Math.max(dt,.001),(p[1]-me.pos[1])/Math.max(dt,.001),(p[2]-me.pos[2])/Math.max(dt,.001)];
 me.pos=p;me.ground=!!m.gr;me.peak=p[1];me.crouch=0;me.amp=0;me.mvF=0;me.mvS=0;
 me.body+=(wrap(m.yaw-me.body))*Math.min(1,dt*8)}
/* acao generica; actor={code,pos,itemId,itemSlug,local}; devolve true se tratou */
function mobDoAction(m,K,action,actor,entry,opts={}){
 const hid=actor.itemId,hslug=actor.itemSlug,adult=!mobBaby(m);
 const doConsume=()=>{const c=entry?entry.consume:undefined;
  if(c===false||c===0)return;if(action==='shear'){mobWear(actor);return}mobConsume(actor,hslug)};
 const doGive=()=>{if(entry&&entry.giveSlug)mobGive(actor,entry.giveSlug,entry.count||1,[m.pos[0],m.pos[1]+.6,m.pos[2]])};
 if(entry&&entry.chance!==undefined&&entry.chance!==null&&action!=='tame'&&Math.random()>=+entry.chance){doConsume();mobSmoke(m);return true}
 switch(action){
  case 'name':{if(!K.nameable)return false;const nm=String(opts.name||'').trim().slice(0,32);if(!nm)return true;
   m.name=nm;doConsume();mobHearts(m,5);mobSound(m,entry&&entry.sound);return true}
  case 'leash':{if(m.leashed){if(m.leashBy&&m.leashBy!==actor.code&&hslug)return false;
     m.leashed=false;const by=m.leashBy;m.leashBy=null;mobGive(actor,'lead',1,[m.pos[0],m.pos[1]+.6,m.pos[2]]);return true}
   if(!K.leashable||hslug!=='lead')return false;m.leashed=true;m.leashBy=actor.code;m.sitting=false;doConsume();return true}
  case 'saddle':{if(!K.rideable||m.saddled||!adult)return false;m.saddled=true;doConsume();doGive();mobSound(m,entry&&entry.sound);return true}
  case 'unsaddle':{if(!m.saddled)return false;m.saddled=false;mobGive(actor,'saddle',1,[m.pos[0],m.pos[1]+.6,m.pos[2]]);return true}
  case 'shear':{if(!K.shear||!adult||m.wool===false)return m.wool===false;
   m.wool=false;m.regrowT=typeof K.shear.regrow==='number'?K.shear.regrow:0;doConsume();
   let drops=rollDrops(K.shear.drops);
   if(m.colorName&&ID['wool_'+m.colorName])drops=drops.map(([id,n])=>[id===(ID.wool||-1)?ID['wool_'+m.colorName]:id,n]);
   for(const[id,n]of drops)dropItem(id,n,[m.pos[0],m.pos[1]+.6,m.pos[2]]);
   doGive();mobSound(m,entry&&entry.sound);return true}
  case 'milk':{if(!K.milk||!adult||(m.milkCd||0)>0)return false;
   m.milkCd=K.milk.cooldown||0;doConsume();
   mobGive(actor,(entry&&entry.giveSlug)||K.milk.giveSlug,entry?entry.count||1:1,[m.pos[0],m.pos[1]+.6,m.pos[2]]);
   mobSound(m,entry&&entry.sound);return true}
  case 'dye':{if(!K.dyeable)return false;const cn=(hslug||'').replace(/_dye$/,'');
   const hex=(typeof DYE_COLORS!=='undefined'&&DYE_COLORS[cn])||(entry&&entry.giveSlug&&DYE_COLORS[entry.giveSlug]);
   if(!hex||m.color===hex)return !!hex;m.color=hex;m.colorName=DYE_COLORS[cn]?cn:m.colorName;
   doConsume();doGive();return true}
  case 'tame':{if(!K.tame||m.owner===actor.code)return false;
   if(m.owner&&m.owner!==actor.code)return false;doConsume();
   const ch=entry&&entry.chance!==undefined&&entry.chance!==null?+entry.chance:K.tame.chance;
   if(Math.random()<ch){m.owner=actor.code;m.angryT=0;m.targetMid=null;mobHearts(m,10)}else mobSmoke(m);
   doGive();mobSound(m,entry&&entry.sound);return true}
  case 'heal':{const amt=(entry&&entry.heal)||opts.heal||4;if(m.hp>=K.hp)return false;
   m.hp=Math.min(K.hp,m.hp+amt);doConsume();doGive();mobHearts(m,4);return true}
  case 'breed':case 'feed':{
   if(mobBaby(m)){if(K.breed&&listMatch(K.breed.items,K.breed.itemSlugs,hid,hslug)){
     m.age=Math.min(0,(m.age||0)+(K.growTime||300)*.1);doConsume();mobHearts(m,5);doGive();return true}return false}
   if(!K.breed||(m.breedCd||0)>0||(m.loveT||0)>0)return false;
   m.loveT=30;m.sitting=false;doConsume();mobHearts(m,7);doGive();mobSound(m,entry&&entry.sound);return true}
  case 'sit':{if(!K.sittable||m.owner!==actor.code)return false;m.sitting=!m.sitting;if(entry&&entry.consume)mobConsume(actor,hslug);return true}
  case 'ride':{if(!actor.local||!K.rideable||!adult)return false;
   if(K.rideable.requiresSaddle&&!m.saddled)return false;
   if(m.owner&&m.owner!==actor.code)return false;const ok=mountMob(m);if(ok&&entry&&entry.consume)mobConsume(actor,hslug);return ok}
 }
 return false}
function mobInteract(m,actor,opts={}){if(!m||m.hp<=0||m.die||entFrozen(m.pos))return false;
 const K=MOBS[m.type];if(!K)return false;const hid=actor.itemId,hslug=actor.itemSlug;
 /* interact explicito do JSON manda */
 for(const e of K.interact||[])if(itemMatch(e.item,e.itemSlug,hid,hslug)){
  if(mobDoAction(m,K,e.action,actor,e,opts))return true}
 if(hslug==='name_tag'&&K.nameable)return mobDoAction(m,K,'name',actor,null,opts);
 if(hslug==='lead'||(m.leashed&&m.leashBy===actor.code&&!hid))return mobDoAction(m,K,'leash',actor,null,opts);
 if(hslug==='saddle'&&K.rideable&&!m.saddled&&!mobBaby(m))return mobDoAction(m,K,'saddle',actor,null,opts);
 if(K.shear&&itemMatch(K.shear.item,K.shear.itemSlug,hid,hslug)&&!mobBaby(m))return mobDoAction(m,K,'shear',actor,null,opts);
 if(K.milk&&itemMatch(K.milk.item,K.milk.itemSlug,hid,hslug)&&!mobBaby(m))return mobDoAction(m,K,'milk',actor,null,opts);
 if(K.dyeable&&/_dye$/.test(hslug||''))return mobDoAction(m,K,'dye',actor,null,opts);
 if(K.tame&&!m.owner&&listMatch(K.tame.items,K.tame.itemSlugs,hid,hslug))return mobDoAction(m,K,'tame',actor,null,opts);
 if(K.breed&&listMatch(K.breed.items,K.breed.itemSlugs,hid,hslug)){
  if(mobDoAction(m,K,'breed',actor,null,opts))return true;
  const hl=(K.healItems||[]).find(x=>itemMatch(x.item,x.itemSlug,hid,hslug));
  if(hl&&m.hp<K.hp)return mobDoAction(m,K,'heal',actor,null,{...opts,heal:hl.heal});
  return false}
 {const hl=(K.healItems||[]).find(x=>itemMatch(x.item,x.itemSlug,hid,hslug));
  if(hl&&m.hp<K.hp)return mobDoAction(m,K,'heal',actor,null,{...opts,heal:hl.heal})}
 if(K.rideable&&!mobBaby(m)&&(!K.rideable.requiresSaddle||m.saddled)&&(!m.owner||m.owner===actor.code)){
  if(actor.local)return mobDoAction(m,K,'ride',actor,null,opts);
  return false}
 if(K.sittable&&m.owner===actor.code&&!hid)return mobDoAction(m,K,'sit',actor,null,opts);
 return false}
function mobAtAim(){const o=eye(),d=dirOf(me.yaw,me.pitch);let best=null,bt=surv()?4.5:6;
 const rb=raycast(o,d);if(rb&&rb.p)bt=Math.min(bt,Math.hypot(rb.p[0]-o[0],rb.p[1]-o[1],rb.p[2]-o[2])+.3);
 for(const m of mobs){if(m.hp<=0||m.die||entFrozen(m.pos)||m===me.ride)continue;const K=MOBS[m.type]||{h:1};
  const hw=mwM(m,K)/2+.08,t=rayBox(o,d,[m.pos[0]-hw,m.pos[1]-.02,m.pos[2]-hw],[m.pos[0]+hw,m.pos[1]+mh(m,K)+.05,m.pos[2]+hw]);
  if(t!=null&&t<=bt){best=m;bt=t}}return best}
function mobInteractAim(){if(me.spec||screen||!world)return false;
 const m=mobAtAim();if(!m)return false;const K=MOBS[m.type];if(!K)return false;
 const hid=heldId(),hslug=hid?slugOf(hid):null;
 if(held.sneak){ /* agachado coloca bloco; excecao: mao vazia tira a sela */
  if(!hid&&m.saddled&&!m.rideBy)return mobDoAction(m,K,'unsaddle',{code:profile.code,pos:me.pos,itemId:0,itemSlug:null,local:true});
  return false}
 let name=null;
 if(hslug==='name_tag'&&K.nameable){const st=inv[sel];
  name=(st&&(st.name||st.nm))||null;
  if(!name){try{name=prompt('Nome do mob:',m.name||'')}catch{name=null}}
  if(name===null||name===undefined)return true; /* cancelou: nao gasta a etiqueta */
  name=String(name).trim();if(!name)return true}
 if(GW()&&m.remote){ /* convidado: host executa (montar e so local) */
  if(K.rideable&&!hid&&(!K.rideable.requiresSaddle||m.saddled))return false;
  Net.send({t:'mint',mid:m.mid,item:hslug,name:name||undefined});return true}
 return mobInteract(m,{code:profile.code,pos:me.pos,itemId:hid,itemSlug:hslug,local:true},{name})}
/* estado compacto p/ save e rede (mesma versao: APPV muda junto) */
function mobState(m){const s={};if(m.age)s.age=+m.age.toFixed(1);if(m.owner)s.owner=m.owner;
 if(m.sitting)s.sitting=1;if(m.saddled)s.saddled=1;if(m.leashed){s.leashed=1;s.leashBy=m.leashBy}
 if(m.wool===false)s.wool=0;if(m.color)s.color=m.color;if(m.colorName)s.colorName=m.colorName;
 if(m.breedCd>0)s.breedCd=+m.breedCd.toFixed(1);if(m.name)s.name=m.name;return Object.keys(s).length?s:null}
function applyMobState(m,s){if(!s||typeof s!=='object')return m;
 if(Number.isFinite(s.age))m.age=s.age;if(typeof s.owner==='string')m.owner=s.owner.slice(0,32);
 m.sitting=!!s.sitting;m.saddled=!!s.saddled;m.leashed=!!s.leashed;
 m.leashBy=typeof s.leashBy==='string'?s.leashBy.slice(0,32):null;
 if(s.wool===0||s.wool===false)m.wool=false;
 if(typeof s.color==='string'&&/^#[0-9a-f]{6}$/i.test(s.color))m.color=s.color;
 if(typeof s.colorName==='string')m.colorName=s.colorName.slice(0,24);
 if(Number.isFinite(s.breedCd))m.breedCd=Math.max(0,s.breedCd);
 if(typeof s.name==='string'&&s.name)m.name=s.name.slice(0,32);return m}
/* nome sobre a cabeca: pool de divs em #tags, igual tag de jogador */
const mobTagPool=[];
function mobNameTags(vp){const box=$('#tags');if(!box)return;let used=0;
 const show=(pos,name,h)=>{if(!name||used>=24)return;
  if(Math.hypot(pos[0]-me.pos[0],pos[2]-me.pos[2])>32)return;
  const q=[pos[0],pos[1]+h+.35,pos[2],1],c=[0,1,2,3].map(r=>vp[r]*q[0]+vp[4+r]*q[1]+vp[8+r]*q[2]+vp[12+r]);
  if(c[3]<=0)return;let el=mobTagPool[used];
  if(!el){el=document.createElement('div');box.appendChild(el);mobTagPool[used]=el}
  if(el.textContent!==name)el.textContent=name;el.style.display='';
  el.style.transform='translate3d('+Math.round((c[0]/c[3]+1)*VW()/2)+'px,'+Math.round((1-c[1]/c[3])*VH()/2)+'px,0) translate(-50%,-100%)';used++};
 for(const m of mobs)if(m.name&&!entFrozen(m.pos))show(m.pos,m.name,mh(m,MOBS[m.type]||{h:1}));
 for(const p of Net.players.values()){if((p.dim||'overworld')!==world.dim)continue;
  for(const m of p.mobs||[])if(m.name)show(local(m.pos),m.name,mh(m,MOBS[m.type]||{h:1}))}
 for(let i=used;i<mobTagPool.length;i++)mobTagPool[i].style.display='none'}
let saddleMesh=null,leashMesh=null;
function drawMobExtras(vp,m,K,l){const bs=mobBaby(m)?.5:1;
 if(m.saddled){if(!saddleMesh)saddleMesh=mesh(bx(29,-.28,0,-.32,.56,.13,.64));
  const s=(K.rideable&&K.rideable.seats[0])||[0,K.h*.85,0],sy=Math.sin(m.yaw),cy=Math.cos(m.yaw);
  gl.uniform3f(U.ov,1,l[0],l[1]);gl.uniform3f(U.tint,.5,.34,.2);gl.bindTexture(gl.TEXTURE_2D,atlasTex);
  gl.uniformMatrix4fv(U.m,false,chain(vp,T(m.pos[0]+(cy*s[0]+sy*s[2])*bs,m.pos[1]+(s[1]-.06)*bs,m.pos[2]+(-sy*s[0]+cy*s[2])*bs),RY(m.yaw),S(bs)));
  draw(saddleMesh);gl.uniform3f(U.tint,1,1,1);gl.uniform3f(U.ov,0,0,0)}
 if(K.ranged&&K.ranged.itemSlug&&ID[K.ranged.itemSlug]&&!m.die){ /* 0.66: arco/item na mao do mob ranged */
  const it=itemMesh(ID[K.ranged.itemSlug]),sy=Math.sin(m.yaw),cy=Math.cos(m.yaw);
  gl.uniform3f(U.ov,1,l[0],l[1]);gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);
  gl.uniformMatrix4fv(U.m,false,chain(vp,T(m.pos[0]+cy*.48+sy*.25,m.pos[1]+mh(m,K)*.55,m.pos[2]-sy*.48+cy*.25),RY(m.yaw),S(.55*bs)));
  draw(it.m);gl.uniform3f(U.ov,0,0,0)}
 if(m.leashed&&m.leashBy){const hp=playerPosByCode(m.leashBy);
  if(hp&&Math.hypot(hp.pos[0]-m.pos[0],hp.pos[2]-m.pos[2])<16){
   if(!leashMesh)leashMesh=mesh(bx(8,-.02,-.02,-.02,.04,.04,.04));
   const a=[m.pos[0],m.pos[1]+mh(m,K)*.8,m.pos[2]],b=[hp.pos[0],hp.pos[1]+1.25,hp.pos[2]];
   gl.uniform3f(U.ov,1,l[0],l[1]);gl.uniform3f(U.tint,.25,.2,.15);gl.bindTexture(gl.TEXTURE_2D,atlasTex);
   for(let i=0;i<=10;i++){const f=i/10,sag=Math.sin(f*Math.PI)*Math.min(1.2,Math.hypot(b[0]-a[0],b[2]-a[2])*.18);
    gl.uniformMatrix4fv(U.m,false,chain(vp,T(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f-sag,a[2]+(b[2]-a[2])*f)));
    draw(leashMesh)}
   gl.uniform3f(U.tint,1,1,1);gl.uniform3f(U.ov,0,0,0)}}}

/* 0.34: projetil de mob ranged (cubinho brilhante, teto 64) */
const projs=[];
function fireProj(m,K,tg){if(projs.length>=64)return;const R=K.ranged,from=[m.pos[0],m.pos[1]+K.h*.7,m.pos[2]],to=[tg.pos[0],tg.pos[1]+1.2,tg.pos[2]],
 d=[to[0]-from[0],to[1]-from[1],to[2]-from[2]],L=Math.hypot(d[0],d[1],d[2])||1;
 projs.push({pos:from,vel:d.map(v=>v/L*R.speed),dmg:R.damage,life:Math.min(6,(R.range+8)/Math.max(1,R.speed)),src:m,tid:tg.id||null,tmid:tg.tmid??null,fire:!!(R.fire||/blaze|ghast/.test(m.type))})} /* 0.65: bola de fogo de mob/pack */

/* 0.140 Wind Charge (wiki + JSON dele): power 1.2, knockback 1.22, raio 2.4,
   dano direto 1, cooldown 10 ticks, sem gravidade, interage porta/alcapao/botao/alavanca/portao */
let windCd=0;
function useWindCharge(){if(heldId()!==ID.wind_charge||windCd>performance.now())return false;windCd=performance.now()+500;
 const d=dirOf(me.yaw,me.pitch),o=eye();projs.push({pos:[o[0]+d[0]*.5,o[1]+d[1]*.5,o[2]+d[2]*.5],vel:[d[0]*30+me.vel[0],d[1]*30+me.vel[1],d[2]*30+me.vel[2]],dmg:1,life:4,wind:true,src:null});
 if(surv())useOne();return true}
function windBurst(pos,direct){const R=2.4,K=1.22;
 for(let i=0;i<28;i++)addPart(pos.slice(),[(Math.random()-.5)*7,Math.random()*5,(Math.random()-.5)*7],.45,tileUV(33,true),.06,8,true);
 const push=(p,vel,isMe)=>{const dx=p[0]-pos[0],dy=(p[1]+.9)-pos[1],dz=p[2]-pos[2],d=Math.hypot(dx,dy,dz);if(d>R)return false;
  const f=(1-d/(R*1.4))*14*K,L=d||1;vel[0]+=dx/L*f;vel[1]+=Math.max(2,dy/L*f+7*K*(1-d/R));vel[2]+=dz/L*f;if(isMe){me.ground=false;me.peak=me.pos[1]}return true};
 push(me.pos,me.vel,true);
 for(const m of mobs){if(m.die)continue;if(push(m.pos,m.vel||(m.vel=[0,0,0]))&&direct===m)damageMob(m,1,pos,0,0,null)}
 for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-2;z<=2;z++){const c=[Math.floor(pos[0])+x,Math.floor(pos[1])+y,Math.floor(pos[2])+z],id=get(...c);
  if(isDoor(id)&&!tOpen(id))toggleDoor(c);else if(isTrap(id))edit(...c,id+(tOpen(id)?-4:4));else if(isBtn(id)&&id<BTN0+6)edit(...c,id+6)}}
function projTick(dt){for(let i=projs.length;i--;){const p=projs[i];if(entFrozen(p.pos))continue; /* 0.65: projetil congelado */p.life-=dt;let dead=p.life<=0;
 const steps=Math.max(1,Math.ceil(Math.hypot(p.vel[0],p.vel[1],p.vel[2])*dt/.4));
 for(let st=0;st<steps&&!dead;st++){p.pos[0]+=p.vel[0]*dt/steps;p.pos[1]+=p.vel[1]*dt/steps;p.pos[2]+=p.vel[2]*dt/steps;
  const id=get(Math.floor(p.pos[0]),Math.floor(p.pos[1]),Math.floor(p.pos[2]));
  if(id&&isSolid(id)&&!isPlant(id)){dead=true;if(p.wind)windBurst(p.pos,null);if(p.fire&&id===ID.tnt&&typeof primeTnt==='function'){const bx=Math.floor(p.pos[0]),by=Math.floor(p.pos[1]),bz=Math.floor(p.pos[2]);edit(bx,by,bz,AIR);primeTnt([bx+.5,by+.5,bz+.5],4)} /* 0.65: projetil de fogo acende TNT */for(let k=0;k<4;k++)addPart(p.pos.slice(),[(Math.random()-.5)*2,Math.random()*2,(Math.random()-.5)*2],.3,tileUV(33,true),.05,8,true);break}
  if(p.wind){for(const m of mobs){if(!m.die&&Math.hypot(p.pos[0]-m.pos[0],p.pos[1]-(m.pos[1]+.6),p.pos[2]-m.pos[2])<.8){windBurst(p.pos,m);dead=true;break}}if(dead)break}
  if(p.tmid!=null){const tm=mobByMid(p.tmid);if(tm&&Math.hypot(p.pos[0]-tm.pos[0],p.pos[1]-(tm.pos[1]+mh(tm,MOBS[tm.type]||{h:1})*.6),p.pos[2]-tm.pos[2])<.75){if(damageMob(tm,p.dmg,p.src?p.src.pos:p.pos,0,p.fire?1:0,p.src?{kind:'mob',mid:p.src.mid,type:p.src.type,pos:p.src.pos.slice()}:null))loot(tm.type,tm.pos,0,false,tm);dead=true;break}}
  if(!p.tid&&p.tmid==null&&surv()&&me.hp>0&&Math.hypot(p.pos[0]-me.pos[0],p.pos[1]-(me.pos[1]+.9),p.pos[2]-me.pos[2])<.6){hurt(p.dmg,'proj',p.src);dead=true;break}
  if(p.tid){const q=Net.players.get(p.tid);if(!q)dead=true;
   else if((q.dim||'overworld')===world.dim){const at=local(q.pos);
    if(Math.hypot(p.pos[0]-at[0],p.pos[1]-(at[1]+.9),p.pos[2]-at[2])<.6){Net.route({t:'zhit',to:p.tid,from:profile.code,dmg:p.dmg});dead=true;break}}}}
 if(dead)projs.splice(i,1)}}
let projMesh=null;
function drawProjs(vp,now){if(!projs.length)return;if(!projMesh)projMesh=mesh(bx(33,-.09,-.09,-.09,.18,.18,.18));
 gl.uniform3f(U.ov,1,1,1);gl.uniform3f(U.tint,1.7,1.25,.65);gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 for(const p of projs){if(entFrozen(p.pos))continue;gl.uniformMatrix4fv(U.m,false,chain(vp,T(p.pos[0],p.pos[1],p.pos[2]),RY(now/90),RX(now/130)));draw(projMesh)}
 gl.uniform3f(U.tint,1,1,1);gl.uniform3f(U.ov,0,0,0)}
/* 0.34: barra de boss (nome + vida, estilo Dark Souls); atualiza so quando muda, checa a cada .12s */
let bossSig='',bossT=0;
function bossHide(){if(!bossSig)return;bossSig='';const el=$('#bossbar');if(el)el.style.display='none'}
function bossBarTick(dt){bossT-=dt;if(bossT>0)return;bossT=.12;if(!world){bossHide();return}
 let best=null,bd=40;
 const consider=(m,pos)=>{const K=MOBS[m.type];if(!K||!K.boss||m.die||m.hp<=0)return;
  const d=Math.hypot(pos[0]-me.pos[0],pos[1]-me.pos[1],pos[2]-me.pos[2]);if(d<bd){bd=d;best={K,m}}};
 for(const m of mobs)consider(m,m.pos);
 for(const p of Net.players.values()){if((p.dim||'overworld')!==world.dim)continue;for(const m of p.mobs||[])consider(m,local(m.pos))}
 const el=$('#bossbar');if(!el)return;if(!best){bossHide();return}
 const frac=Math.max(0,Math.min(1,best.m.hpf??best.m.hp/best.K.hp)),sig=best.K.name+'|'+Math.round(frac*200);
 if(sig===bossSig)return;bossSig=sig;el.style.display='block';$('#bossname').textContent=best.K.name;$('#bossfill').style.width=(frac*100)+'%'}
/* sombra redonda no chao (players e mobs): mesh unica reutilizada, alpha leve */
let shadowMesh=null;
function drawShadows(vp,list){
 if(!list.length)return;
 if(!shadowMesh){const o=[],SEG=16;for(let i=0;i<SEG;i++){const a=i/SEG*Math.PI*2,b=(i+1)/SEG*Math.PI*2;
   o.push(0,0,0,.5,.5,1,0,129, Math.cos(a),0,Math.sin(a),.5,.5,1,0,129, Math.cos(b),0,Math.sin(b),.5,.5,1,0,129)}shadowMesh=mesh(o)}
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 gl.uniform3f(U.ov,1,1,0);gl.uniform3f(U.tint,0,0,0);gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 for(const [pos,r0] of list){const r=Math.min(SH.sombraRedonda.raioMax,Math.max(SH.sombraRedonda.raioMin,r0||.38));if(!pos||!pos.every(Number.isFinite))continue;
  const x=Math.floor(pos[0]),z=Math.floor(pos[2]);let top=null;
  for(let y=Math.min(H-1,Math.floor(pos[1]+.01));y>=Math.max(0,Math.floor(pos[1])-SH.sombraRedonda.buscaChao);y--){const id=get(x,y,z);if(isSolid(id)){top=y+(id===OSLAB?.5:1);break}}
  if(top===null)continue;const h=pos[1]-top;if(h<-.2||h>SH.sombraRedonda.alturaMax)continue;
  const a=SH.sombraRedonda.opacidade*Math.max(0,1-h/SH.sombraRedonda.alturaMax);if(a<.02)continue;
  gl.uniform1f(U.al,a);
  gl.uniformMatrix4fv(U.m,false,chain(vp,T(pos[0],top+.02,pos[2]),S(r*(1+h*.06))));
  draw(shadowMesh)}
 gl.uniform1f(U.al,1);gl.uniform3f(U.tint,1,1,1);gl.uniform3f(U.ov,0,0,0);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND)}
function spawnLightAt(x,y,z){return Math.max(blkAt(x,y,z),Math.round(skyAt(x,y,z)*Math.max(0,Math.min(1,dayNow))))} /* 0.66: luz efetiva p/ spawn_light */
function spawnGroundOk(x,y,z){ /* 0.66 regra dele: chao solido cheio, nunca agua/folha/vidro/planta */
 const g=get(x,y,z);if(!solidCube(g)||CLEAVES[g]||CGLASS[g]||isPlant(g)||isWater(g)||isLava(g))return false;
 const f=get(x,y+1,z),h=get(x,y+2,z);
 if(isWater(f)||isLava(f)||isSolid(f))return false;
 if(isWater(h)||isLava(h))return false;
 return true}
function pickMob(g,x,y,z){const night=dayNow<.35,pool=[];let tot=0;const def=dimDef();
 if(def.spawns.mobs===false)return null;
 {const bm=biomeColSafe(Math.floor(me.pos[0]),Math.floor(me.pos[2]));
  if(typeof dimSpawnAllowed==='function'&&!dimSpawnAllowed(def.spawns.mobs,dimOf(),bm&&bm.id))return null} /* 0.52: tag biomes/dimension */
 const customDim=dimOf()!=='overworld'&&def.template!=='overworld';
 const feetId=(x!==undefined)?get(x,y,z):AIR,light=(x!==undefined)?spawnLightAt(x,y,z):null;
 for(const k in MOBS){const M=MOBS[k],sp=M.spawn||'any';
  if(M.spawnDim&&M.spawnDim!==dimOf())continue; /* tag dimension no mob do plugin */
  if(M.spawnBiomes&&M.spawnBiomes.length){const bm=biomeColSafe(Math.floor(me.pos[0]),Math.floor(me.pos[2]));if(!bm||!M.spawnBiomes.includes(bm.id))continue}
  if(sp==='never'||(sp==='night'&&!night)||(sp==='day'&&night))continue;
  if(M.spawnLight&&light!==null&&(light<M.spawnLight.min||light>M.spawnLight.max))continue; /* 0.66: spawn_light */
  if(customDim){if(!M.hostile)continue} /* dimensao template outro: mantem o comportamento antigo */
  else if(M.aquatic){if(!isWater(feetId))continue;if(M.spawnOn&&M.spawnOn.length&&!M.spawnOn.includes(g))continue}
  else{if(isWater(feetId)||isLava(feetId))continue;
   if(!isSolid(g)||(M.spawnOn&&M.spawnOn.length&&!M.spawnOn.includes(g)))continue}
  const w=Math.max(0,M.weight??5);if(w){pool.push([k,w]);tot+=w}}
 if(!tot||Math.random()<.3)return null;let r=Math.random()*tot;for(const [k,w] of pool)if((r-=w)<0)return k;return null}
function pushTick(dt){const L=[];for(const m of mobs){if(m.hp<=0||m.die||entFrozen(m.pos))continue; /* 0.65: congelado nao empurra nem e empurrado */const K=MOBS[m.type];if(K)L.push({m,K,hw:mwM(m,K)/2,h:mh(m,K)})}
 const nudge=(m,K,dx,dz)=>{let p=m.pos.slice();p[0]+=dx;if(!collides(p,mh(m,K),mwM(m,K)/2))m.pos=p;p=m.pos.slice();p[2]+=dz;if(!collides(p,mh(m,K),mwM(m,K)/2))m.pos=p};
 const k=Math.min(1,dt*7);
 for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j];if(a.m.pos[1]>=b.m.pos[1]+b.h||b.m.pos[1]>=a.m.pos[1]+a.h)continue;
  let dx=b.m.pos[0]-a.m.pos[0],dz=b.m.pos[2]-a.m.pos[2];const dd=Math.hypot(dx,dz),mn=a.hw+b.hw;if(dd>=mn)continue;if(dd<1e-3){dx=Math.random()-.5;dz=Math.random()-.5}const L2=Math.hypot(dx,dz);dx/=L2;dz/=L2;
  const ov=(mn-dd)*k*.5,ra=a.m.mv?1:.4,rb=b.m.mv?1:.4,s=ra+rb;nudge(a.m,a.K,-dx*ov*2*rb/s,-dz*ov*2*rb/s);nudge(b.m,b.K,dx*ov*2*ra/s,dz*ov*2*ra/s)}
 if(!me.spec&&me.hp>0&&!me.ride)for(const a of L){if(me.pos[1]>=a.m.pos[1]+a.h||a.m.pos[1]>=me.pos[1]+1.8)continue;const dx=a.m.pos[0]-me.pos[0],dz=a.m.pos[2]-me.pos[2],dd=Math.hypot(dx,dz),mn=a.hw+.3;if(dd>=mn)continue;
  const L2=dd||1,nx=dd?dx/L2:1,nz=dd?dz/L2:0,toward=a.m.mv&&a.m.dir&&(a.m.dir[0]*-nx+a.m.dir[1]*-nz)>.3,res=(!a.m.mv||toward)?.35:1,ov=(mn-dd)*k*.5;
  nudge(a.m,a.K,nx*ov*res,nz*ov*res);
  const back=(1-res)*ov+ov*.15;let q=me.pos.slice();q[0]-=nx*back;if(!pCollides(q))me.pos=q;q=me.pos.slice();q[2]-=nz*back;if(!pCollides(q))me.pos=q}}
function spawnBase(){if(!FW())return me.pos;const l=[me.pos];for(const p of Net.players.values())if((p.dim||'overworld')===world.dim)l.push(local(p.goal||p.pos));return l[Math.random()*l.length|0]}
function remoteTick(dt){const k=Math.min(1,dt*7);for(const m of mobs){if(entFrozen(m.pos))continue; /* 0.65: copia do convidado congelada junto */if(m.goal){if(Math.hypot(m.goal[0]-m.pos[0],m.goal[2]-m.pos[2])>6)m.pos=m.goal.slice();else for(let a=0;a<3;a++)m.pos[a]+=(m.goal[a]-m.pos[a])*k}if(m.mv)m.ph+=dt*4;if(m.ht>0)m.ht-=dt;
 if(m.atkT!=null){m.atkT+=dt;if(m.atkT>3)m.atkT=null}if(m.hurtT!=null){m.hurtT+=dt;if(m.hurtT>3)m.hurtT=null}
 const K=MOBS[m.type];if(K&&K.hostile&&K.anims&&K.anims.attack&&m.hp>0&&!m.die){m._atkCd=(m._atkCd||0)-dt;
  if(m._atkCd<=0&&Math.hypot(m.pos[0]-me.pos[0],m.pos[2]-me.pos[2])<2.2){m.atkT=0;m._atkCd=1}}}}
function mobTick(dt){spT-=dt;
 if(spT<=0){spT=3;if(wo('mobs')&&(GW()?mobs.filter(m=>m.local).length<8:mobs.filter(m=>!entFrozen(m.pos)).length<(world.server?4:10+(FW()?Net.players.size*5:0)))) /* 0.65: congelado nao bloqueia spawn */{const bp=spawnBase(),a=Math.random()*6.28,r=16+Math.random()*8,x=Math.floor(bp[0]+Math.cos(a)*r),z=Math.floor(bp[2]+Math.sin(a)*r);
  if(inb(x,0,z)){let y=Math.min(dimDef().template!=='overworld'?112:H-2,Math.floor(bp[1])+14);const yMin=Math.max(1,Math.floor(bp[1])-16);while(y>yMin&&!isSolid(get(x,y,z)))y--;const g=get(x,y,z),d3=pd3(x+.5,y+1.01,z+.5);
   const normal=dimDef().template==='overworld';
   const groundOk=!normal||spawnGroundOk(x,y,z)||isWater(get(x,y+1,z)); /* 0.66: so overworld/normal valida chao; aquatico nasce na agua */
   const type=isSolid(g)&&!isLava(get(x,y+1,z))&&groundOk&&d3>=SP_MIN&&d3<=SP_MID?pickMob(g,x,y+1,z):null;
   if(type){const first=spawnMobAt(type,[x+.5,y+1.01,z+.5]);
    if(first&&collides(first.pos,mh(first,MOBS[type]),mwM(first,MOBS[type])/2)){mobs.splice(mobs.indexOf(first),1)}
    else if(first){first.yaw=Math.random()*6.28;
     const grp=(MOBS[type].spawnGroup||[1,1]),n=grp[0]+Math.floor(Math.random()*(grp[1]-grp[0]+1)); /* 0.66: spawn_group */
     for(let i=1;i<n;i++){const gx=x+Math.floor(Math.random()*5)-2,gz=z+Math.floor(Math.random()*5)-2;
      if(!inb(gx,0,gz)||pd3(gx+.5,y+1,gz+.5)<SP_MIN)continue;
      let gy=y+3;while(gy>y-4&&!isSolid(get(gx,gy,gz)))gy--;
      if(normal&&!MOBS[type].aquatic&&!spawnGroundOk(gx,gy,gz))continue;
      if(MOBS[type].aquatic&&!isWater(get(gx,gy+1,gz)))continue;
      const extra=spawnMobAt(type,[gx+.5,gy+1.01,gz+.5]);if(extra)extra.yaw=Math.random()*6.28}}}}}}
 for(const m of mobs){if(GW()&&!m.local)continue;if(entFrozen(m.pos))continue; /* 0.65: mob congelado no chunk dele, sem tick */
  if(m.atkT!=null){m.atkT+=dt;if(m.atkT>3)m.atkT=null} /* 0.34: relogio das animacoes attack/hurt */
  if(m.hurtT!=null){m.hurtT+=dt;if(m.hurtT>3)m.hurtT=null}
  if(m.hp<=0){if(!m._dieEv){m._dieEv=true;mcA('entityDie',{entityMob:m})}m.die=(m.die||0)+dt;continue}const K=MOBS[m.type];if(!K){m.hp=0;continue}ambientTick(m,K,dt);
  /* 0.66: relogios do estado */
  if((m.age||0)<0)m.age=Math.min(0,m.age+dt);
  if(m.breedCd>0)m.breedCd-=dt;if(m.milkCd>0)m.milkCd-=dt;
  if(m.panicT>0)m.panicT-=dt;if(m.angryT>0){m.angryT-=dt;if(m.angryT<=0)m.angryAt=null}
  if(m.loveT>0){m.loveT-=dt;m._heartT=(m._heartT||0)-dt;if(m._heartT<=0){m._heartT=.6;mobHearts(m,2)}}
  if(m.buckT>0){m.buckT-=dt;if(m.buckT<=0&&me.ride===m)dismountMob()}
  if(K.eggLay&&!mobBaby(m)){m.eggT=(m.eggT??K.eggLay.min)-dt;
   if(m.eggT<=0){m.eggT=K.eggLay.min+Math.random()*(K.eggLay.max-K.eggLay.min);
    const eid=K.eggLay.item||ID[K.eggLay.itemSlug]||0;if(eid){dropItem(eid,1,[m.pos[0],m.pos[1]+.3,m.pos[2]]);mobSnd(m.type,'ambient',m.pos)}}}
  if(m.wool===false&&K.shear){ /* 0.66: la cresce de novo */
   if(typeof K.shear.regrow==='number'){m.regrowT=(m.regrowT||0)-dt;if(m.regrowT<=0)m.wool=true}
   else if(K.shear.regrow==='grass'){m._grazeT=(m._grazeT||0)-dt;
    if(m._grazeT<=0){m._grazeT=1+Math.random()*2;const gx=Math.floor(m.pos[0]),gy=Math.floor(m.pos[1]),gz=Math.floor(m.pos[2]);
     if(ID.short_grass&&get(gx,gy,gz)===ID.short_grass){edit(gx,gy,gz,AIR);m.wool=true;mobHearts(m,3)}
     else if(ID.grass&&get(gx,gy-1,gz)===ID.grass&&Math.random()<.25){edit(gx,gy-1,gz,ID.dirt||get(gx,gy-1,gz));m.wool=true;mobHearts(m,3)}}}}
  const HH=mh(m,K),HW=mwM(m,K)/2,baby=mobBaby(m);
  const feetId=get(Math.floor(m.pos[0]),Math.floor(m.pos[1]+.3),Math.floor(m.pos[2]));
  const headId=get(Math.floor(m.pos[0]),Math.floor(m.pos[1]+HH*.9),Math.floor(m.pos[2]));
  const inWat=isWater(feetId),headWat=isWater(headId);
  /* 0.66: afoga sem ar (aquatico afoga fora da agua) */
  if(K.drown||K.aquatic){const noAir=K.aquatic?!headWat&&!inWat:headWat;
   if(noAir){m.airT=(m.airT??15)-dt;if(m.airT<=0){m._drownT=(m._drownT||0)+dt;
     if(m._drownT>=1){m._drownT=0;if(damageMob(m,1,m.pos,0,0,{kind:'drown'}))loot(m.type,m.pos,0,false,m)}}}
   else m.airT=15}
  /* alvo jogador (nearest, ou quem ele esta bravo) */
  let tg=nearest(m.pos);
  if(m.angryAt&&m.angryT>0){const ap=playerPosByCode(m.angryAt);
   if(ap)tg={pos:ap.pos,id:ap.id,ok:!!(world.survival&&!(ap.id===null&&me.spec))}}
  const dx=tg.pos[0]-m.pos[0],dz=tg.pos[2]-m.pos[2],dist=tg.ok?Math.hypot(dx,dz)||1e-3:1e9;
  const tgIsOwner=m.owner&&(tg.id===null?m.owner===profile.code:m.owner===tg.id);
  const hostileEff=!tgIsOwner&&tg.ok&&dist<(K.follow||18)&&
   ((K.hostile&&(!K.neutralDay||dayNow<.35))||m.angryT>0)&&!baby;
  /* alvo mob: defesa do dono / angry / attack_types */
  let targetMob=mobByMid(m.targetMid);
  if(targetMob&&(targetMob===m||entFrozen(targetMob.pos)||Math.hypot(targetMob.pos[0]-m.pos[0],targetMob.pos[2]-m.pos[2])>(K.follow||18)*1.8||(m.owner&&targetMob.owner===m.owner))){targetMob=null;m.targetMid=null}
  if(!targetMob&&K.attackTypes&&K.attackTypes.length&&!baby){
   let bd=K.follow||18;
   for(const o of mobs){if(o===m||o.hp<=0||o.die||entFrozen(o.pos))continue;const OK=MOBS[o.type];if(!OK)continue;
    const match=K.attackTypes.includes(o.type)||(o.type!==m.type&&((K.attackTypes.includes('hostile')&&OK.hostile)||(K.attackTypes.includes('passive')&&!OK.hostile)));
    if(!match||(m.owner&&o.owner===m.owner))continue;
    const d=Math.hypot(o.pos[0]-m.pos[0],o.pos[2]-m.pos[2]);if(d<bd){bd=d;targetMob=o}}}
  const fleeMob=(()=>{if(!K.fleeFrom||!K.fleeFrom.length)return null;let best=null,bd=12;
   for(const o of mobs){if(o===m||o.hp<=0||o.die||entFrozen(o.pos)||!K.fleeFrom.includes(o.type))continue;
    const d=Math.hypot(o.pos[0]-m.pos[0],o.pos[2]-m.pos[2]);if(d<bd){bd=d;best=o}}return best})();
  const ownerP=m.owner?playerPosByCode(m.owner):null;
  const leashP=m.leashed&&m.leashBy?playerPosByCode(m.leashBy):null;
  if(m.leashed&&String(m.leashBy).startsWith('fence:')){const q=String(m.leashBy).slice(6).split(',').map(Number),fx=q[0]-(world.ox||0),fz=q[2]-(world.oz||0);if(inb(fx,q[1],fz)&&!/(^|_)fence$/.test(slugOf(get(fx,q[1],fz)))){m.leashed=false;m.leashBy=null;if(ID.lead)dropItem(ID.lead,1,[m.pos[0],m.pos[1]+.5,m.pos[2]])}}
  if(leashP&&Math.hypot(leashP.pos[0]-m.pos[0],leashP.pos[1]-m.pos[1],leashP.pos[2]-m.pos[2])>10){ /* 0.141 coleira arrebenta a 10 blocos */
   m.leashed=false;m.leashBy=null;if(ID.lead)dropItem(ID.lead,1,[m.pos[0],m.pos[1]+.5,m.pos[2]])}
  /* 0.66: creeper — fusivel, pisca, explode (reusa a explosao da TNT) */
  if(K.explode&&!baby){
   const inRange=hostileEff&&dist<=K.explode.range;
   if(m.fuseT>0){if(fleeMob||dist>K.explode.range*1.7||!tg.ok)m.fuseT=0;
    else{m.fuseT-=dt;if(Math.random()<.5)addPart([m.pos[0],m.pos[1]+HH,m.pos[2]],[0,.8,0],.4,tileUV(33,true),.05,-1,true);
     if(m.fuseT<=0){m.hp=0;m.die=deathDur(K)+1;m.looted=1;if(me.ride===m)dismountMob();
      const at=[m.pos[0],m.pos[1]+HH*.5,m.pos[2]];
      if(typeof explodeTnt==='function')explodeTnt(at,K.explode.radius,K.explode.damage);
      else if(surv()&&dist<K.explode.radius*2)hurt(Math.max(1,Math.round(K.explode.damage*(1-dist/(K.explode.radius*2)))),'blast',m);
      continue}}}
   else if(inRange&&!fleeMob){m.fuseT=K.explode.fuse;if(typeof gsnd==='function'&&!gsnd('fuse'))blip(900)}}
  /* decisao de movimento: goal=[x,z], sp, stop */
  let sp=0,goal=null,stop=0,lookYaw=null;m.wt-=dt;
  const chase=hostileEff&&!targetMob;
  if(m.rideBy===profile.code&&me.ride===m){ /* 0.66: montado, controla */
   const R=K.rideable||{},ctrl=R.controlItem||R.controlSlug?
    itemMatch(R.controlItem,R.controlSlug,heldId(),heldId()?slugOf(heldId()):null):true;
   const f=(held.forward?1:0)-(held.back?1:0)-joy.y,s=(held.right?1:0)-(held.left?1:0)+joy.x;
   if(ctrl&&(Math.abs(f)>.05||Math.abs(s)>.05)){const sy=Math.sin(me.yaw),cy=Math.cos(me.yaw);
    let vx=sy*f+cy*s,vz=cy*f-sy*s;const L=Math.hypot(vx,vz)||1;vx/=L;vz/=L;
    m.dir=[vx,vz];sp=(R.speed||K.spd*1.5)*(f<0?.5:1);lookYaw=Math.atan2(vx,vz)}
   else if(!ctrl){m.dir=[Math.sin(me.yaw),Math.cos(me.yaw)];sp=K.spd*.55;lookYaw=me.yaw} /* sem item de controle: anda pro olhar, devagar */
   else{m.dir=[0,0];lookYaw=me.yaw}}
  else if(m.sitting){m.dir=[0,0];sp=0}
  else if(m.fuseT>0){m.dir=[0,0];sp=0;lookYaw=Math.atan2(dx,dz)}
  else if(m.panicT>0&&m.lastAttacker&&m.lastAttacker.pos){ /* 0.66: panico foge de quem bateu */
   const ax=m.pos[0]-m.lastAttacker.pos[0],az=m.pos[2]-m.lastAttacker.pos[2],L=Math.hypot(ax,az)||1;
   m.dir=[ax/L+(Math.random()-.5)*.5,az/L+(Math.random()-.5)*.5];
   const L2=Math.hypot(m.dir[0],m.dir[1])||1;m.dir=[m.dir[0]/L2,m.dir[1]/L2];sp=K.spd*1.7}
  else if(fleeMob){const ax=m.pos[0]-fleeMob.pos[0],az=m.pos[2]-fleeMob.pos[2],L=Math.hypot(ax,az)||1;
   m.dir=[ax/L,az/L];sp=K.spd*1.4}
  else if(leashP&&Math.hypot(leashP.pos[0]-m.pos[0],leashP.pos[2]-m.pos[2])>3){
   goal=leashP.pos;stop=2.2;sp=K.spd*(Math.hypot(leashP.pos[0]-m.pos[0],leashP.pos[2]-m.pos[2])>6?2.1:1.35)}
  else if(targetMob){goal=targetMob.pos;stop=(mwM(targetMob,MOBS[targetMob.type]||K)+mwM(m,K))/2+.55;sp=K.spd*1.15}
  else if(chase){goal=tg.pos;stop=0;sp=K.spd}
  else if(m.loveT>0&&!baby){let partner=null,bd=10;
   for(const o of mobs){if(o===m||o.type!==m.type||o.hp<=0||o.die||mobBaby(o)||!(o.loveT>0)||entFrozen(o.pos))continue;
    const d=Math.hypot(o.pos[0]-m.pos[0],o.pos[2]-m.pos[2]);if(d<bd){bd=d;partner=o}}
   if(partner){if(bd<1.7){ /* 0.66: nasceu bebe, pais em cooldown */
     m.loveT=0;partner.loveT=0;m.breedCd=K.breed?K.breed.cooldown:300;partner.breedCd=m.breedCd;
     const babyMob=spawnMobAt(m.type,[(m.pos[0]+partner.pos[0])/2,m.pos[1]+.1,(m.pos[2]+partner.pos[2])/2],
      {age:-(K.growTime||300),owner:m.owner||partner.owner||null,color:m.color,colorName:m.colorName,parentMid:m.mid});
     if(babyMob)babyMob.yaw=m.yaw;mobHearts(m,10);mobHearts(partner,10);
     spawnOrb([m.pos[0],m.pos[1]+.6,m.pos[2]],1+Math.floor(Math.random()*7));m.dir=[0,0];sp=0}
    else{goal=partner.pos;stop=1.2;sp=K.spd*.9}}
   else{m.dir=[0,0];sp=0;lookYaw=m.yaw+Math.sin(performance.now()/700+m.mid)*.6}}
  else if(ownerP&&K.followOwner&&!m.leashed){const d=Math.hypot(ownerP.pos[0]-m.pos[0],ownerP.pos[2]-m.pos[2]);
   if(d>14&&!m.sitting){const at=[ownerP.pos[0]+1,ownerP.pos[1]+.1,ownerP.pos[2]+1];
    m.pos=!collides(at,HH,HW)?at:[ownerP.pos[0],ownerP.pos[1]+.1,ownerP.pos[2]];m.vel=[0,0,0]} /* teleporta pro dono */
   else if(d>4){goal=ownerP.pos;stop=2.4;sp=K.spd*(d>8?1.6:1.15)}
   else{m.dir=[0,0];sp=0;if(K.lookAtPlayer)lookYaw=Math.atan2(ownerP.pos[0]-m.pos[0],ownerP.pos[2]-m.pos[2])}}
  else if(baby){let parent=mobByMid(m.parentMid);
   if(!parent){let bd=16;for(const o of mobs){if(o===m||o.type!==m.type||o.hp<=0||mobBaby(o)||entFrozen(o.pos))continue;
     const d=Math.hypot(o.pos[0]-m.pos[0],o.pos[2]-m.pos[2]);if(d<bd){bd=d;parent=o}}}
   if(parent&&Math.hypot(parent.pos[0]-m.pos[0],parent.pos[2]-m.pos[2])>2.2){goal=parent.pos;stop=1.6;sp=K.spd*1.05}
   else{m.dir=[0,0];sp=0}}
  else if(K.followFoodSlugs&&K.followFoodSlugs.length&&!K.hostile){
   let fp=null,bd=10;
   const heldSlug=heldId()?slugOf(heldId()):null;
   if(heldSlug&&K.followFoodSlugs.includes(heldSlug)&&!me.spec&&me.hp>0){fp=me.pos;bd=Math.hypot(me.pos[0]-m.pos[0],me.pos[2]-m.pos[2])}
   for(const p of Net.players.values()){if((p.dim||'overworld')!==world.dim||!p.item)continue;
    if(!K.followFoodSlugs.includes(slugOf(p.item)))continue;const q=local(p.goal||p.pos);
    const d=Math.hypot(q[0]-m.pos[0],q[2]-m.pos[2]);if(d<bd){bd=d;fp=q}}
   if(fp&&bd<10){if(bd>2.4){goal=fp;stop=2.2;sp=K.spd*.85}
    else{m.dir=[0,0];sp=0;lookYaw=Math.atan2(fp[0]-m.pos[0],fp[2]-m.pos[2])}}
   else goal=null}
  const decided=sp>0||goal||lookYaw!==null||m.sitting||m.fuseT>0||baby||(ownerP&&K.followOwner)||m.loveT>0||m.rideBy===profile.code;
  if(!decided){
   if(m.wt<=0){m.wt=2+Math.random()*3;const a=Math.random()*6.28;
    m.dir=Math.random()<.4?[0,0]:[Math.cos(a),Math.sin(a)];
    if(K.lookAround&&!m.dir[0]&&!m.dir[1])m.lookYaw=Math.random()*6.28}
   sp=(m.dir[0]||m.dir[1])?K.spd*.5:0;
   if(!sp&&K.lookAtPlayer&&dist<8&&tg.ok)lookYaw=Math.atan2(dx,dz);
   else if(!sp&&K.lookAround&&m.lookYaw!==undefined)lookYaw=m.lookYaw}
  if(goal){const gx=goal[0]-m.pos[0],gz=goal[2]-m.pos[2],gd=Math.hypot(gx,gz)||1e-3;
   if(gd<=stop){sp=0;m.dir=[0,0];lookYaw=Math.atan2(gx,gz)}
   else m.dir=[gx/gd,gz/gd]}
  /* ranged: linha livre aproximada (amostra 1 bloco) */
  const rt=targetMob?{pos:targetMob.pos,id:null,tmid:targetMob.mid}:chase?tg:null;
  let los=false;
  if(rt&&K.ranged){const rdx=rt.pos[0]-m.pos[0],rdz=rt.pos[2]-m.pos[2],rd=Math.hypot(rdx,rdz);
   if(rd<=K.ranged.range+2){los=true;const y0=m.pos[1]+HH*.7,steps=Math.max(1,Math.ceil(rd));
    for(let i=1;i<steps;i++){const f=i/steps;if(isOpaque(get(Math.floor(m.pos[0]+rdx*f),Math.floor(y0+(rt.pos[1]+1.2-y0)*f),Math.floor(m.pos[2]+rdz*f)))){los=false;break}}}
   if(los&&rd>2.2&&rd<=K.ranged.range&&sp>0)sp=0} /* atirador para e atira */
  let vx=m.dir[0]*sp,vz=m.dir[1]*sp;if(m.ht>0){m.ht-=dt;vx=m.kx;vz=m.kz;m.kx*=1-dt*3;m.kz*=1-dt*3;sp=0}
  if(K.fly){ /* 0.34 voo: sem gravidade, paira sobre o chao/alvo, pousa suave parado */
   let ty;
   if(chase)ty=tg.pos[1]+1;
   else{let gy=null;const gx=Math.floor(m.pos[0]),gz=Math.floor(m.pos[2]);
    for(let y=Math.min(H-1,Math.floor(m.pos[1]));y>=Math.max(0,Math.floor(m.pos[1])-16);y--)if(isSolid(get(gx,y,gz))){gy=y+1;break}
    ty=gy===null?m.pos[1]:(m.dir[0]||m.dir[1]?gy+2.5:gy+.05)}
   const want=Math.max(-3.5,Math.min(3.5,(ty-m.pos[1])*2.2));
   m.vel[1]+=(want-m.vel[1])*Math.min(1,dt*4)}
  else if(K.aquatic&&inWat){ /* 0.66: aquatico nada submerso, persegue em 3D */
   let ty=m.pos[1];
   if(rt)ty=rt.pos[1]+.3;
   else{let sy2=Math.floor(m.pos[1]);while(sy2<H-1&&isWater(get(Math.floor(m.pos[0]),sy2+1,Math.floor(m.pos[2]))))sy2++;
    ty=sy2-HH-.2;if(m.wt<=0){m.wt=2+Math.random()*3;m._swimY=ty-Math.random()*2}ty=m._swimY??ty}
   m.vel[1]+=((Math.max(-2.5,Math.min(2.5,(ty-m.pos[1])*1.8)))-m.vel[1])*Math.min(1,dt*3)}
  else{const mx=Math.floor(m.pos[0]),my=Math.floor(m.pos[1]+.3),mz=Math.floor(m.pos[2]);
   if(isWater(get(mx,my,mz))){const fv=flowVec(mx,my,mz);if(fv){vx+=fv[0]*1.4;vz+=fv[1]*1.4}
    if(K.swim&&K.floats!==false){m.vel[1]=Math.min(2.2,m.vel[1]+(isWater(get(mx,my+1,mz))?18:10)*dt)}
    else m.vel[1]=Math.max(m.vel[1]-9*dt,-2.5)}
   else{m.vel[1]=K.climb&&m._climb?2.6:Math.max(m.vel[1]-28*dt,-30); /* 0.66: escalando sustenta a subida */
    if(K.slowFall&&m.vel[1]<-0.9&&!m.gr){m.vel[1]=-0.9; /* 0.66: galinha plana */
     if(Math.random()<dt*6)addPart([m.pos[0],m.pos[1]+HH,m.pos[2]],[(Math.random()-.5),.3,(Math.random()-.5)],.4,tileUV(35,true),.05,-1,true)}}}
  m.gr=false;let blocked=false;
  for(const a of [1,0,2]){const d=(a===1?m.vel[1]:a===0?vx:vz)*dt,p=m.pos.slice();p[a]+=d;
   if(!collides(p,HH,HW))m.pos=p;
   else{if(a===1){if(d<0)m.gr=true;m.vel[1]=0}
    else{blocked=true;
     if(K.climb&&sp>0)m.vel[1]=Math.max(m.vel[1],2.6); /* 0.66: aranha escala a parede */
     else if(m.gr&&sp>0&&!K.fly)m.vel[1]=8.2}}m._climb=blocked&&K.climb&&sp>0}
  if(suffoc([m.pos[0],m.pos[1]+HH*.85,m.pos[2]])){m.sf=(m.sf||0)+dt;if(m.sf>=.5){m.sf=0;m.hp-=1;m.ht=.3;m.hurtT=0;mobSnd(m.type,'hit',m.pos)}}else m.sf=0;
  m.mv=Math.hypot(vx,vz)>.2&&sp>0;
  if(m.mv){m.yaw=Math.atan2(vx,vz);m.ph+=dt*Math.hypot(vx,vz)*3}
  else if(lookYaw!==null&&lookYaw!==undefined)m.yaw+=(wrap(lookYaw-m.yaw))*Math.min(1,dt*6);
  else if(chase&&(K.ranged||K.fly))m.yaw=Math.atan2(dx,dz);
  if(K.fireImmune)m.burn=0; /* 0.66: imune a fogo nao pega fogo nem toma dano de lava */
  else{
   if(isLava(get(Math.floor(m.pos[0]),Math.floor(m.pos[1]+.3),Math.floor(m.pos[2])))){m.burn=Math.max(m.burn||0,1);m.hp-=dt*4;m.vel[1]=Math.max(m.vel[1],2)}
   if(isFire(get(Math.floor(m.pos[0]),Math.floor(m.pos[1]+.3),Math.floor(m.pos[2])))&&dimOf()!=='nether')m.burn=Math.max(m.burn||0,5)}
  if(m.burn>0&&(isWater(get(Math.floor(m.pos[0]),Math.floor(m.pos[1]+.3),Math.floor(m.pos[2])))||precipAt(m.pos[0],m.pos[2],m.pos[1])===1))m.burn=0; /* agua/chuva apaga */
  if(m.burn>0&&m.hp-dt*2<=0&&!m.looted){m.looted=1;loot(m.type,m.pos,0,true,m)}
  if(m.burn>0){m.burn-=dt;m.hp-=dt*2}
  if(K.burns&&dayNow>.8&&dimDef().sky.sun&&!K.fireImmune)m.hp-=dt*2;
  m.cd-=dt;
  if(targetMob&&!m.sitting){const td=Math.hypot(targetMob.pos[0]-m.pos[0],targetMob.pos[2]-m.pos[2]);
   if(td<(mwM(targetMob,MOBS[targetMob.type]||K)+mwM(m,K))/2+.8&&Math.abs(targetMob.pos[1]-m.pos[1])<1.6&&m.cd<=0&&K.damage>0){
    m.cd=1;m.atkT=0;m.atkDur=(K.animDur||{}).attack||.5;mobSnd(m.type,'attack',m.pos);
    if(damageMob(targetMob,K.damage,m.pos,0,0,{kind:'mob',mid:m.mid,type:m.type,pos:m.pos.slice()}))loot(targetMob.type,targetMob.pos,0,false,targetMob)}}
  else if(chase&&!K.explode){
   if(tg.ok&&dist<(mwM(m,K)+.6)/2+.55&&Math.abs(tg.pos[1]-m.pos[1])<1.6&&m.cd<=0){m.cd=1;m.atkT=0;m.atkDur=(K.animDur||{}).attack||.5;mobSnd(m.type,'attack',m.pos);
    if(tg.id)Net.route({t:'zhit',to:tg.id,from:profile.code,dmg:K.damage});
    else if(K.damage>0){if(hurt(K.damage,'melee',m)){const ddx=m.pos[0]-me.pos[0],ddz=m.pos[2]-me.pos[2],L=Math.hypot(ddx,ddz)||1;m.vel[0]+=ddx/L*6;m.vel[2]+=ddz/L*6}else me.vel[1]=5}}}
  if(K.ranged&&rt&&!m.sitting){m.rcd=(m.rcd||0)-dt; /* 0.34 tiro a distancia */
   const rd=Math.hypot(rt.pos[0]-m.pos[0],rt.pos[2]-m.pos[2]);
   if(los&&rd<=K.ranged.range&&rd>1.4&&m.rcd<=0){m.rcd=K.ranged.cooldown;m.atkT=0;m.atkDur=(K.animDur||{}).attack||.5;mobSnd(m.type,'attack',m.pos);fireProj(m,K,rt)}}
 }
 pushTick(dt);
 for(let i=mobs.length;i--;){const m=mobs[i];if(entFrozen(m.pos))continue; /* 0.65: sem despawn em chunk descarregado */
  if(m.die>deathDur(MOBS[m.type])){if(me.ride===m)dismountMob();poof(m.pos);mobs.splice(i,1)}
  else if(m.pos[1]<-10){if(me.ride===m)me.ride=null;mobs.splice(i,1)}
  else if(!(MOBS[m.type]&&MOBS[m.type].boss)&&!mobPersistent(m,MOBS[m.type])){ /* 0.66: nomeado/domado/selado/coleira nao despawna */
   const d3=pd3(m.pos[0],m.pos[1],m.pos[2]);if(d3>SP_MAX||(d3>SP_MID&&Math.random()<dt/20))mobs.splice(i,1)}}}
/* esferas de spawn (raios): <16 nada nasce; 16–24 pode nascer; 24–32 some aos poucos; >32 some */
const SP_MIN=16,SP_MID=24,SP_MAX=32;
function pd3(x,y,z){let d=Math.hypot(me.pos[0]-x,me.pos[1]-y,me.pos[2]-z);if(MPW())for(const o of Net.players.values()){if((o.dim||'overworld')!==world.dim)continue;const q=local(o.pos);d=Math.min(d,Math.hypot(q[0]-x,q[1]-y,q[2]-z))}return d}
/* alvo do zumbi: o jogador mais perto (no servidor, qualquer um) */
function nearest(p){const meOk=!!(surv()&&!me.spec&&me.hp>0);let best={pos:me.pos,id:null,ok:meOk},d=meOk?Math.hypot(me.pos[0]-p[0],me.pos[2]-p[2]):1e9;
 if(MPW())for(const o of Net.players.values()){if(o.dead||(o.flags&4)||!world.survival||(o.dim||'overworld')!==world.dim)continue;const q=local(o.pos),k=Math.hypot(q[0]-p[0],q[2]-p[2]);if(k<d){d=k;best={pos:q,id:o.info.id,ok:true}}}return best}
function damageMob(m,dmg,from,kb=0,fire=0,att=null){
 if(!m._forceKill&&mcB('entityHurt',{entityMob:m,damage:dmg,
   damageSource:{cause:att&&att.kind==='player'?'melee':(att&&att.kind)||'script',
    damagingEntity:mcAtt(att)}}))return false; /* 0.79: script barrou o dano no mob */
 const l=Math.hypot(m.pos[0]-from[0],m.pos[2]-from[2])||1,ks=7+kb*5;
 const K=MOBS[m.type]||{},KA=K.armor;if(KA&&KA.d>0){const br=att&&att.breach?Math.max(0,1-.15*Math.min(4,att.breach)):1;dmg=Math.max(.5,armorReduce(dmg,'melee',{d:KA.d*br,t:(KA.t||0)*br,epf:0}))} /* 0.35 mob de armadura; 0.140 Ruptura -15%/nivel */
 m.hp-=dmg;m.ht=.35;m.hurtT=0;m.hurtDur=(K.animDur||{}).hurt||.35;m.kx=(m.pos[0]-from[0])/l*ks;m.kz=(m.pos[2]-from[2])/l*ks;
 if(fire>0&&!K.fireImmune)m.burn=Math.max(m.burn||0,5);m.vel[1]=5;mobSnd(m.type,m.hp<=0?'death':'hit',m.pos);
 /* 0.66: registra atacante -> panico / angry_on_hit / defesa do dono */
 const A=att||{kind:'env',pos:from.slice()};
 m.lastAttacker={kind:A.kind||'env',code:A.code||null,mid:A.mid??null,type:A.type||null,pos:(A.pos||from).slice()};
 const attIsOwner=m.owner&&A.code&&A.code===m.owner;
 if(m.hp>0&&dmg>0&&!attIsOwner){
  if(K.panic&&!m.owner&&!m.sitting)m.panicT=2.5;
  if(K.angryOnHit){m.angryT=25;m.angryAt=A.code||null;if(A.mid!=null)m.targetMid=A.mid;
   for(const o of mobs)if(o!==m&&o.type===m.type&&o.hp>0&&!entFrozen(o.pos)&&Math.hypot(o.pos[0]-m.pos[0],o.pos[2]-m.pos[2])<16){
    o.angryT=25;o.angryAt=A.code||null;if(A.mid!=null)o.targetMid=A.mid}}
  if(m.owner&&A.mid!=null&&!m.sitting)m.targetMid=A.mid; /* domado se defende */
  for(const o of mobs){if(o===m||o.hp<=0||o.die||o.sitting||entFrozen(o.pos))continue;
   if(m.owner&&o.owner===m.owner&&A.mid!=null)o.targetMid=A.mid; /* defende o dono (bateram no pet dele) */
   else if(A.code&&o.owner===A.code&&m.owner!==A.code)o.targetMid=m.mid}} /* ajuda o dono (dono bateu) */
 if(m.hp<=0&&me.ride===m)dismountMob();
 mcA('entityHurt',{entityMob:m,damage:dmg,
  damageSource:{cause:att&&att.kind==='player'?'melee':(att&&att.kind)||'script',
   damagingEntity:mcAtt(att)}});
 if(m.hp<=0&&!m._dieEv){m._dieEv=true;mcA('entityDie',{entityMob:m,
  damageSource:{cause:att&&att.kind==='player'?'melee':(att&&att.kind)||'script',
   damagingEntity:mcAtt(att)}})}
 return m.hp<=0}
function loot(type,p,lo=0,cooked=false,src=null){const K=MOBS[type];if(!K)return;if(src&&mobBaby(src))return; /* 0.66: bebe nao dropa nem da xp */
 for(const [id0,n0] of rollDrops(K.drops)){let id=id0;
  if(cooked){const cs=ID['cooked_'+slugOf(id0)];if(cs)id=cs} /* 0.66: beef->cooked_beef etc */
  const n=n0+(lo>0?Math.floor(Math.random()*(lo+1)):0);dropItem(id,n,[p[0],p[1]+.4,p[2]])}
 spawnOrb([p[0],p[1]+.4,p[2]],K.xp||0)}
/* 0.140 MACA (wiki pt.minecraft.wiki/w/Maca): dano 6, velocidade 0.6,
   durabilidade 500, receita nucleo pesado + vara de vortice.
   Smash: cair >=1.5 bloco e acertar no ar (qualquer recarga) = bonus
   4/bloco nos 3 primeiros, 2/bloco nos proximos 5, 1/bloco depois,
   sem limite; Densidade +0.5/bloco/nivel; critico x1.5 em base+bonus;
   anula dano de queda (peak reseta), momento vertical zera, entidades
   a ate 2.5 blocos do alvo sao repelidas (queda >5 = repelimento x2,
   pesado), atacante nao e repelido; Rajada de Vento lanca pra cima
   8 blocos/nivel apos o smash (queda nova conta de novo). */
const maceBonus=(f,den)=>4*Math.min(f,3)+2*Math.min(Math.max(f-3,0),5)+Math.max(f-8,0)+.5*(den||0)*f;
function maceSmashFx(at,fall,wbLv,exclude){
 for(let i=0;i<26;i++)addPart([at[0],at[1]+.2,at[2]],[(Math.random()-.5)*6,Math.random()*3.5,(Math.random()-.5)*6],.5,tileUV(33,true),.07,8,true);
 const heavy=fall>5?2:1;
 for(const m of mobs){if(m===exclude||m.die||m.hp<=0||entFrozen(m.pos))continue;
  const dx=m.pos[0]-at[0],dz=m.pos[2]-at[2],d=Math.hypot(dx,dz);if(d>2.5||Math.abs(m.pos[1]-at[1])>2.5)continue;
  const f=.7*(2.5-d)*heavy,L=d||1;m.vel=m.vel||[0,0,0];
  m.kx=dx/L*f*7;m.kz=dz/L*f*7;m.vel[1]=Math.max(m.vel[1],f*4)}
 me.vel[1]=0;me.peak=me.pos[1];me.ground=false;if(me.glide)stopGlide();
 if(wbLv>0){me.vel[1]=Math.sqrt(2*28*8*wbLv);me.peak=me.pos[1]} /* Rajada: 8 blocos/nivel */
 me.lastSmash={fall:+fall.toFixed(2),bonus:+maceBonus(fall,0).toFixed(2),heavy:fall>5}}
let atkLast=0;
function hitMob(){if(me.spec)return false;const o=eye(),d=dirOf(me.yaw,me.pitch);let best=null,owner=null,bt=surv()?3.6:6;
 {const rb=raycast(o,d);if(rb&&rb.p){const wt=Math.hypot(rb.p[0]-o[0],rb.p[1]-o[1],rb.p[2]-o[2]);if(wt<bt)bt=wt}}
 const nowT=performance.now();
 const test=(m,pos,who)=>{if(m.hp<=0||m.die||entFrozen(pos)||nowT-(m._hit||0)<380)return; /* 0.65: sem interacao com congelado */const K=MOBS[m.type]||{h:1},h=mh(m,K),hw=mwM(m,K)/2+.04,t=rayBox(o,d,[pos[0]-hw,pos[1]-.02,pos[2]-hw],[pos[0]+hw,pos[1]+h+.02,pos[2]+hw]);if(t==null||t>bt)return;best=m;owner=who;bt=t};
 for(const m of mobs)test(m,m.pos,null);for(const p of Net.players.values()){if((p.dim||'overworld')!==world.dim)continue;for(const m of p.mobs||[])test(m,local(m.pos),p.info.id)}
 let pv=null;if(world.survival)for(const p of Net.players.values()){if(p.dead||nowT-(p._hit||0)<380||(p.dim||'overworld')!==world.dim)continue;if(p.flags&4)continue;const q=local(p.pos),t=rayBox(o,d,[q[0]-.34,q[1]-.02,q[2]-.34],[q[0]+.34,q[1]+((p.flags&162)?.62:1.82),q[2]+.34]); /* 0.82: deitado hitbox baixa */if(t==null||t>bt)continue;pv=p;bt=t;best=null}
 const hS=inv[sel],t=tool(heldId()),base=baseDmg(heldId()),isMace=heldId()===ID.mace;
 const cdn=isMace?1667:t&&t.k===0?625:500,chg=Math.min(1,(nowT-atkLast)/cdn);
 const fallD=Math.max(0,(me.peak??me.pos[1])-me.pos[1]),smash=isMace&&!me.ground&&!me.fly&&fallD>=1.5;
 const denL=eLv(hS,'density'),brL=eLv(hS,'breach'),wbL=eLv(hS,'wind_burst');
 let dmg=surv()?base*(.2+.8*chg*chg):999;
 {const sh=eLv(hS,'sharpness'),sm=eLv(hS,'smite'),ba=eLv(hS,'bane_of_arthropods'),ty=best?best.type||'':'';let b2=0;if(sh)b2+=.5*sh+.5;if(sm&&UNDEAD.test(ty))b2+=2.5*sm;if(ba&&ARTHRO.test(ty))b2+=2.5*ba;dmg+=b2*(.2+.8*chg*chg)}
 if(smash&&surv())dmg+=maceBonus(fallD,denL); /* bonus nao depende da recarga */
 if(chg>.9&&!me.ground&&!me.fly&&me.vel[1]<-.5&&!(isMace&&held.sprint)){dmg*=1.5;sfx('soft',1)} /* critico x1.5 base+bonus */
 const kbL=eLv(hS,'knockback'),faL=eLv(hS,'fire_aspect'),loL=eLv(hS,'looting'),swL=eLv(hS,'sweeping_edge');
 const attP={kind:'player',code:profile.code,pos:me.pos.slice(),breach:brL};
 if(pv||best)atkLast=nowT;
 if(pv){if(!gsnd('hit_player'))sfx('soft');pv.ht=.35;pv._hit=nowT;Net.route({t:'phit',to:pv.info.id,from:profile.code,dmg,breach:brL});if(hS&&DURA[hS.id])wearStack(inv,sel,isMace||t&&t.k===0?1:2);if(smash)maceSmashFx(local(pv.pos),fallD,wbL,null);return true}
 if(!best)return false;sfx('soft',.6);
 best&&(best._hit=nowT);if(hS&&DURA[hS.id])setTimeout(()=>{if(inv[sel]===hS)wearStack(inv,sel,isMace||t&&t.k===0?1:2)},0);if(best.remote){best.ht=.3;best.hurtT=0;achLastHit={mid:best.mid,type:best.type,t:performance.now()};Net.send({t:'mhit2',mid:best.mid,dmg,kb:kbL,fa:faL,lo:loL,breach:brL});if(smash)maceSmashFx(best.pos,fallD,wbL,best);return true}if(owner){best.ht=.35;best.hurtT=0;achLastHit={mid:best.mid,type:best.type,t:performance.now()};mobSnd(best.type,'hit',local(best.pos));Net.route({t:'mhit',to:owner,from:profile.code,mid:best.mid,dmg,breach:brL});if(smash)maceSmashFx(local(best.pos),fallD,wbL,null)}else{if(damageMob(best,dmg,me.pos,kbL,faL,attP)){achKill(best.type);loot(best.type,best.pos,loL,false,best)};if(smash)maceSmashFx(best.pos,fallD,wbL,best);
  if(t&&t.k===0&&chg>.9&&me.ground){const sd=1+base*(swL/(swL+1));for(const m of mobs)if(m!==best&&m.hp>0&&Math.hypot(m.pos[0]-best.pos[0],m.pos[2]-best.pos[2])<1.3&&Math.abs(m.pos[1]-best.pos[1])<1.5){if(damageMob(m,sd,me.pos,0,0,{kind:'player',code:profile.code,pos:me.pos.slice()})){achKill(m.type);loot(m.type,m.pos,loL,false,m)}}}}return true}

let splitMode=false;$('#splitbtn').onclick=e=>{splitMode=!splitMode;e.target.textContent=splitMode?'Modo: dividir (1 / metade)':'Modo: mover tudo';e.target.className=splitMode?'green':''};
$('#inv').addEventListener('pointerdown',e=>{if(e.target.id==='inv'&&carry){if(surv()){throwItem(carry.id,carry.n,xOf(carry));carry=null;carrySrc=null}else returnCarry();renderInv()}});$('#dropbtn').onclick=()=>{if(carry){throwItem(carry.id,carry.n,xOf(carry));carry=null;carrySrc=null;renderInv()}};
/* orbs de XP */
const orbs=[];let EID=1,ORBID=0;
function spawnOrb(p,total,fromNet){total=Math.floor(total);if(!(total>0))return;
 if(GW()&&sameDimHost()&&!fromNet){Net.send({t:'drop',k:'o',v:Math.min(total,200),p:global_(p)});return}
 const sz=[2477,1237,617,307,149,73,37,17,7,3,1];
 while(total>0&&orbs.length<120){let v=1;for(const s of sz)if(total>=s){v=s;break}total-=v;orbs.push({oid:EID++,pos:p.slice(),vel:[(Math.random()-.5)*3,3+Math.random()*2,(Math.random()-.5)*3],v,age:0})}
 if(total>0&&orbs.length)orbs[orbs.length-1].v+=total}
function orbTick(dt){
 if(GW()){const k=Math.min(1,dt*12);for(const o of orbs)if(o.goal&&!entFrozen(o.pos))for(let a=0;a<3;a++)o.pos[a]+=(o.goal[a]-o.pos[a])*k;return}
 for(let i=orbs.length;i--;){const o=orbs[i];if(entFrozen(o.pos))continue; /* 0.65: orbe congelado, idade nao conta */o.age+=dt;if(o.age>300||o.pos[1]<-10){orbs.splice(i,1);continue}
  let tg=null,td=7;
  if(surv()&&me.hp>0){const d=Math.hypot(me.pos[0]-o.pos[0],me.pos[1]+.8-o.pos[1],me.pos[2]-o.pos[2]);if(d<td){td=d;tg={pos:[me.pos[0],me.pos[1]+.8,me.pos[2]],me:1}}}
  if(FW())for(const p of Net.players.values()){if(p.dead)continue;const q=local(p.goal||p.pos),d=Math.hypot(q[0]-o.pos[0],q[1]+.8-o.pos[1],q[2]-o.pos[2]);if(d<td){td=d;tg={pos:[q[0],q[1]+.8,q[2]],p}}}
  if(tg&&o.age>.25){if(td<.7){if(tg.me){xpGain(o.v);blip(700+Math.random()*500)}else Net.route({t:'got',to:tg.p.info.id,from:profile.code,k:'o',v:o.v});orbs.splice(i,1);continue}
   const sp=2+(7-td)*1.6,k=Math.min(1,dt*8);for(let a=0;a<3;a++)o.vel[a]+=((tg.pos[a]-o.pos[a])/td*sp-o.vel[a])*k}
  else{o.vel[1]=Math.max(o.vel[1]-16*dt,-8);if(isWater(get(Math.floor(o.pos[0]),Math.floor(o.pos[1]),Math.floor(o.pos[2])))){o.vel[1]=Math.max(o.vel[1],-1.2);o.vel[0]*=1-dt*3;o.vel[2]*=1-dt*3}}
  for(const a of [1,0,2]){const p=o.pos.slice();p[a]+=o.vel[a]*dt;if(!solidAt(p))o.pos=p;else{if(a===1&&o.vel[1]<0){o.vel[0]*=.6;o.vel[2]*=.6}o.vel[a]=a===1?0:-o.vel[a]*.3}}
  if(solidAt(o.pos))o.pos[1]+=dt*3}}
function drawOrb(vp,o,now){if(!ORBID){ORBID=ALL.find(id=>/emerald|slime|lime/i.test(NAMES[id]||''))||ALL[1]||1}
 const it=itemMesh(ORBID),pu=.75+.25*Math.sin(now/180+o.oid);gl.uniform3f(U.ov,1,1,1);gl.uniform3f(U.tint,.55*pu,1.6*pu,.35);gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);
 gl.uniformMatrix4fv(U.m,false,chain(vp,T(o.pos[0],o.pos[1]+.12+Math.sin(now/250+o.oid)*.04,o.pos[2]),RY(now/380+o.oid),RX(now/520),S(.09+.025*Math.min(4,Math.log2(o.v+1)))));draw(it.m);gl.uniform3f(U.ov,0,0,0);gl.uniform3f(U.tint,1,1,1)}
/* drops */
const sameDimHost=()=>!GW()||!world.hostDim||world.hostDim===world.dim;
function dropItem(id,n,p,vel,age=0,x){if(GW()&&sameDimHost()){Net.send({t:'drop',k:'d',id,n,p:global_(p),v:vel?vel.map(v=>+v.toFixed(2)):null,a:age,x:x||undefined});return}drops.push({did:EID++,id,n,pos:p.slice(),vel:vel||[(Math.random()-.5)*3,4,(Math.random()-.5)*3],age,x:x||undefined})}
function throwItem(id,n,x){swing();const o=eye(),d=dirOf(me.yaw,me.pitch);dropItem(id,n,[o[0]+d[0]*.9,o[1]-.5,o[2]+d[2]*.9],[d[0]*4.5,Math.max(-3,Math.min(8.9,d[1]*9+1.2)),d[2]*4.5],-1.6,x);cf.style.display='none'}
const solidAt=p=>{const x=Math.floor(p[0]),y=Math.floor(p[1]),z=Math.floor(p[2]);if(x<0||z<0||x>=W||z>=D)return true;const id=get(x,y,z);if(!id)return false;
 const fx=p[0]-x,fy=p[1]-y,fz=p[2]-z;return collisionBoxes(id,x,y,z).some(b=>fx>=b[0]&&fx<=b[3]&&fy>=b[1]&&fy<=b[4]&&fz>=b[2]&&fz<=b[5])};
function dropTick(dt){
 if(GW()&&sameDimHost()){const k=Math.min(1,dt*12),now=performance.now();for(const d of drops){if(entFrozen(d.pos))continue; /* 0.65: drop congelado no chunk dele */if(d.goal&&now-(d.lastEnt||0)<300){d.pos[0]+=(d.goal[0]-d.pos[0])*k;d.pos[2]+=(d.goal[2]-d.pos[2])*k;if(Math.abs(d.goal[1]-d.pos[1])>3)d.pos[1]=d.goal[1]}
   /* gravidade local sempre: longe do host o drop nao flutua esperando update */d.vel=d.vel||[0,0,0];d.vel[1]=Math.max(d.vel[1]-20*dt,-20);const np=[d.pos[0],d.pos[1]+d.vel[1]*dt,d.pos[2]];if(!solidAt(np))d.pos=np;else d.vel[1]=0
   if(d.age>0&&surv()&&me.hp>0&&now-(d.req||0)>900&&Math.hypot(me.pos[0]-d.pos[0],me.pos[1]+.7-d.pos[1],me.pos[2]-d.pos[2])<2&&inv.some(s=>!s||(!d.x&&!s.e&&!s.d&&s.id===d.id&&s.n<maxS(d.id)))){d.req=now;Net.send({t:'pick',i:d.did})}}return}
 const canTake=d=>d.x?inv.some(q=>!q):(inv.some(q=>!q||(!q.e&&!q.d&&q.id===d.id&&q.n<maxS(d.id)))||(off[0]&&!off[0].e&&!off[0].d&&off[0].id===d.id&&off[0].n<maxS(d.id)));
 for(let i=drops.length;i--;){const d=drops[i];if(entFrozen(d.pos))continue; /* 0.65: sem idade/despawn congelado */d.age+=dt;if(!FIREPROOF[d.id]&&(isLava(get(Math.floor(d.pos[0]),Math.floor(d.pos[1]),Math.floor(d.pos[2])))||isFire(get(Math.floor(d.pos[0]),Math.floor(d.pos[1]),Math.floor(d.pos[2]))))){drops.splice(i,1);continue} /* 0.37: fireproof (netherite) nao some no fogo/lava */
  if(d.pos[0]<1||d.pos[0]>W-1||d.pos[2]<1||d.pos[2]>D-1){if(d.age>240)drops.splice(i,1);continue}
  if(d.age>240||d.pos[1]<-90){drops.splice(i,1);continue}
  let dd=1e9,dx=0,dy=0,dz=0;if(d.age>.4&&!me.spec&&me.hp>0){dx=me.pos[0]-d.pos[0];dy=me.pos[1]+.7-d.pos[1];dz=me.pos[2]-d.pos[2];dd=Math.hypot(dx,dy,dz)}
  if(dd<2&&canTake(d)){d.vel[0]=d.vel[1]=d.vel[2]=0;d.tg=null;const k=Math.min(dd,dt*7)/(dd||1);d.pos[0]+=dx*k;d.pos[1]+=dy*k;d.pos[2]+=dz*k;
   if(dd<.8){if(d._pickCd&&performance.now()<d._pickCd)continue;
    if(mcB('playerPickupItem',{itemId:d.id,itemCount:d.n,
      location:{x:d.pos[0],y:d.pos[1],z:d.pos[2]}})){d._pickCd=performance.now()+600;continue} /* 0.79: script barrou pegar */
    const left=takeItem(d.id,d.n,d.x);if(left<d.n&&!gsnd('pick',.9))blip(500);
    if(left<d.n)mcA('playerPickupItem',{itemId:d.id,itemCount:d.n-left,
     location:{x:d.pos[0],y:d.pos[1],z:d.pos[2]}});
    if(left<=0){drops.splice(i,1);continue}d.n=left}continue}
  /* fusão: item igual a menos de 1 bloco é atraído por quem tem mais */
  if(!d.x&&d.age>.5){d.mt=(d.mt||0)-dt;if(d.mt<=0){d.mt=.25+Math.random()*.1;let bt=null;for(const o of drops){if(o===d||o.x||o.id!==d.id||o.age<=.5)continue;if(Math.abs(o.pos[0]-d.pos[0])>1||Math.abs(o.pos[2]-d.pos[2])>1||Math.abs(o.pos[1]-d.pos[1])>1)continue;if(o.n>d.n||(o.n===d.n&&o.did<d.did))bt=o}d.tg=bt}
   if(d.tg){if(!drops.includes(d.tg)||d.tg.x){d.tg=null}else{const t=d.tg,mx=t.pos[0]-d.pos[0],my=t.pos[1]-d.pos[1],mz=t.pos[2]-d.pos[2],md=Math.hypot(mx,my,mz);if(md<.25){t.n+=d.n;t.age=Math.min(t.age,d.age);drops.splice(i,1);continue}d.vel[0]=d.vel[1]=d.vel[2]=0;const k=Math.min(md,dt*5)/md;d.pos[0]+=mx*k;d.pos[1]+=my*k;d.pos[2]+=mz*k;continue}}}
  const dx0=Math.floor(d.pos[0]),dz0=Math.floor(d.pos[2]),dy0=Math.floor(d.pos[1]+.1),inW=isWater(get(dx0,dy0,dz0))||(FIREPROOF[d.id]&&isLava(get(dx0,dy0,dz0))); /* 0.37: netherite boia na lava igual Minecraft */
  if(inW){const surf=isWater(get(dx0,dy0+1,dz0));d.vel[1]+=((surf?2.2:-.4)-d.vel[1])*Math.min(1,dt*5)+(surf?0:(dy0+.75-d.pos[1])*dt*8);const fv=flowVec(dx0,dy0,dz0);if(fv){d.vel[0]+=(fv[0]*1.6-d.vel[0])*Math.min(1,dt*3);d.vel[2]+=(fv[1]*1.6-d.vel[2])*Math.min(1,dt*3)}else{d.vel[0]*=1-Math.min(1,dt*3);d.vel[2]*=1-Math.min(1,dt*3)}}
  else d.vel[1]=Math.max(d.vel[1]-20*dt,-20);
  for(const a of [1,0,2]){const p=d.pos.slice();p[a]+=d.vel[a]*dt;if(!solidAt(p))d.pos=p;else{if(a===1&&d.vel[1]<0){d.vel[0]*=.5;d.vel[2]*=.5}d.vel[a]=0}}
  if(solidAt(d.pos)){const q=d.pos.slice();let ok=false;for(const o of [[0,.6,0],[.7,0,0],[-.7,0,0],[0,0,.7],[0,0,-.7],[0,1.2,0],[0,2.2,0]]){const t=[q[0]+o[0],q[1]+o[1],q[2]+o[2]];if(!solidAt(t)){d.pos=t;ok=true;break}}if(!ok)d.pos[1]=Math.floor(d.pos[1])+1.05;d.vel[1]=0}
  if(FW()&&d.age>.4)for(const p of Net.players.values()){if(p.dead||(p.dim||'overworld')!==world.dim)continue;const q=local(p.goal||p.pos),ex=q[0]-d.pos[0],ey=q[1]+.7-d.pos[1],ez=q[2]-d.pos[2],ed=Math.hypot(ex,ey,ez);if(ed<2&&ed>.05){d.pos[0]+=ex/ed*dt*7;d.pos[1]+=ey/ed*dt*7;d.pos[2]+=ez/ed*dt*7;break}}}}
const itemMeshes={};const tileCv=t=>{const c=document.createElement('canvas');c.width=c.height=16;c.getContext('2d').drawImage(atlas,(t%8)*16,(t/8|0)*16,16,16,0,0,16,16);return c};const isSpr=id=>(isItem(id)||isPlant(id)||id===TORCH||!!extItem[id])&&!(typeof ITEMGEO!=='undefined'&&ITEMGEO[id])&&!(GEO[id]&&GEO[id].dyn); /* 0.35: modelo 3D na mao/drop, nao sprite */ /* 0.33: bloco com icon vira sprite plano na mao/drop (escala e viewmodel de item) */
function itemMesh(id){if(itemMeshes[id])return itemMeshes[id];const out=[];let tex=null;
 if(typeof ITEMGEO!=='undefined'&&ITEMGEO[id]){const H=ITEMGEO[id]; /* 0.35: item Blockbench 3D (estatico aqui; idle anima no draw) */
  for(const f of H.model.faces)quadUV(out,f.pts.map(p=>[(p[0]+H.off[0])*H.sc,(p[1]+H.off[1])*H.sc,(p[2]+H.off[2])*H.sc]),f.uvs,1,0,f.shade===false?1:FACES[f.i<0?2:f.i].s);
  return itemMeshes[id]={m:mesh(out),tex:H.texs[0]||null,geo:id}}
 if(GEO[id]&&GEO[id].dyn){const B=GEO[id].dyn.base; /* bloco dinamico na mao/drop com a textura cheia */
  for(const f of B.model.faces)quadUV(out,f.pts.map(p=>[p[0]/16,p[1]/16,p[2]/16]),f.uvs,1,0,f.shade===false?1:FACES[f.i<0?2:f.i].s);
  return itemMeshes[id]={m:mesh(out),tex:B.texs[0]||B.atlasTex||null,geo:id,dyn:1}}
 if(itemBoxes(id)&&!extItem[id]){for(const b of itemBoxes(id))boxQuads(out,b,-.5,0,-.5,i=>GEO[id]!==undefined?FACE_TILES(id,i):id===OTRAP?55:8,()=>true,()=>[1,0])}else if(!isSpr(id))FACES.forEach((F,i)=>{const t=FACE_TILES(id,i),u=(t%8)/8,v=(t/8|0)/8;quad(out,F.c.map(c=>[c[0]-.5,c[1],c[2]-.5]),u+.002,v+.002,u+.123,v+.123,1,0,F.s)});
 else{const ic=isItem(id)||extItem[id]?itemIcon(id):tileCv(FACE_TILES(id,0)), /* 0.33: sprite do bloco com icon desenha a textura de item, nao o tile do mundo */dd=ic.getContext('2d').getImageData(0,0,16,16).data,a=(x,y)=>x>=0&&y>=0&&x<16&&y<16&&dd[(y*16+x)*4+3]>20;tex=texture(ic);const e=1/16,z=1/32;
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){if(!a(x,y))continue;const u0=(x+.3)/16,u1=(x+.7)/16,v0=(y+.3)/16,v1=(y+.7)/16,X=x/16-.5,Y=1-(y+1)/16,Q=(p,sh)=>quad(out,p,u0,v0,u1,v1,1,0,sh);
   Q([[X,Y+e,z],[X+e,Y+e,z],[X+e,Y,z],[X,Y,z]],1);Q([[X+e,Y+e,-z],[X,Y+e,-z],[X,Y,-z],[X+e,Y,-z]],.8);
   if(!a(x-1,y))Q([[X,Y+e,-z],[X,Y+e,z],[X,Y,z],[X,Y,-z]],.7);if(!a(x+1,y))Q([[X+e,Y+e,z],[X+e,Y+e,-z],[X+e,Y,-z],[X+e,Y,z]],.7);
   if(!a(x,y-1))Q([[X,Y+e,-z],[X+e,Y+e,-z],[X+e,Y+e,z],[X,Y+e,z]],.9);if(!a(x,y+1))Q([[X,Y,z],[X+e,Y,z],[X+e,Y,-z],[X,Y,-z]],.6)}}
 return itemMeshes[id]={m:mesh(out),tex}}
function drawDrop(vp,d,now){const it=itemMesh(d.id),l=lightFor(d.pos),bob=Math.sin(now/300+d.pos[0])*.06+.12;
 gl.uniform3f(U.ov,1,l[0],l[1]);gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);const cp=Math.min(5,Math.max(1,d.n|0)),sc=isSpr(d.id)?.45:.27,en=isEnch(d.x),tx=it.tex||atlasTex;for(let k=0;k<cp;k++){const o=DOFF[cp>1?k:0];const mm=chain(vp,T(d.pos[0]+o[0],d.pos[1]+bob+o[1],d.pos[2]+o[2]),RY(now/700+k*1.7),S(sc));if(it.geo&&!it.dyn)drawItemGeo(mm,d.id);else{gl.uniformMatrix4fv(U.m,false,mm);gdraw(it.m,en,tx)}}gl.uniform3f(U.ov,0,0,0)}
const DOFF=[[0,0,0],[.2,.03,.1],[-.18,.06,.15],[.1,.09,-.2],[-.2,.12,-.12]];
const FW=()=>!!(world&&!world.server&&world.host&&Net.conns.size>0),GW=()=>!!(world&&!world.server&&!world.host&&Net.host),MPW=()=>!!(world&&(world.server||FW()));
const eatP=()=>eatS?Math.min(1,eatS.t/.25):0;
/* viewmodel: posição/rotação(graus)/escala do item na mão (1ª pessoa em blocos de câmera, 3ª pessoa em pixels do modelo) */
const VCI={mic:'<svg viewBox="0 0 16 16"><path d="M8 1a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3zM3 7h2v1a3 3 0 0 0 6 0V7h2v1a5 5 0 0 1-4 4.9V15H7v-2.1A5 5 0 0 1 3 8z"/></svg>',
 off:'<svg viewBox="0 0 16 16"><path d="M8 1a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3zM3 7h2v1a3 3 0 0 0 6 0V7h2v1a5 5 0 0 1-4 4.9V15H7v-2.1A5 5 0 0 1 3 8z"/><path d="M2 2.5L3.2 1.3 14.7 12.8 13.5 14z" fill="#e33"/></svg>',
 spk:'<svg viewBox="0 0 16 16"><path d="M2 6h3l4-3v10l-4-3H2zM11 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6 6 0 0 1 0 9" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
 spkoff:'<svg viewBox="0 0 16 16"><path d="M2 6h3l4-3v10l-4-3H2z"/><path d="M11 5l4 6M15 5l-4 6" stroke="#e33" stroke-width="1.6"/></svg>',
 pow:'<svg viewBox="0 0 16 16"><path d="M7 1h2v7H7zM4.2 3.8l1.4 1.4a4 4 0 1 0 4.8 0l1.4-1.4a6 6 0 1 1-7.6 0z"/></svg>'};
const VCS={talking:'<svg viewBox="0 0 16 16"><path d="M2 6h3l4-3v10l-4-3H2z" fill="#fff"/><path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.5a6 6 0 0 1 0 9" fill="none" stroke="#fff" stroke-width="1.4"/></svg>',
 muted:'<svg viewBox="0 0 16 16"><path d="M8 1a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3zM3 7h2v1a3 3 0 0 0 6 0V7h2v1a5 5 0 0 1-4 4.9V15H7v-2.1A5 5 0 0 1 3 8z" fill="#ddd"/><path d="M2 2.5L3.2 1.3 14.7 12.8 13.5 14z" fill="#e22"/></svg>',
 idle:'<svg viewBox="0 0 16 16"><path d="M8 1a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3zM3 7h2v1a3 3 0 0 0 6 0V7h2v1a5 5 0 0 1-4 4.9V15H7v-2.1A5 5 0 0 1 3 8z" fill="#aaa"/></svg>'};
function vcTag(p){const o=p.tag.querySelector('.vci');if(o)o.remove();if(!p.vc)return;const k=p.vc===3?'talking':p.vc===2?'muted':null;if(!k)return;const i=document.createElement('i');i.className='vci';i.innerHTML=VCS[k];const im=new Image();im.onload=()=>{i.innerHTML='';i.appendChild(im)};im.src=texSrc('textures/gui/voice/icon_'+k);p.tag.appendChild(i)}
/* 0.93: animacao de segurar separada: "items" (item comum) e "tools"
   (ferramenta: espada/picareta/machado/pa/enxada/arco/etc), 1a e 3a pessoa,
   editaveis separadamente no editor Viewmodel. Os dois comecam iguais a
   animacao atual (fpSprite/tpSprite antigos semeiam items E tools). */
const VM_DEF={fpItems:{px:0.6,py:-0.38,pz:-0.7,rx:0,ry:-90,rz:5,s:0.95},fpTools:{px:0.57,py:-0.25,pz:-0.73,rx:-14,ry:-90,rz:5,s:0.69},fpBlock:{px:0.56,py:-0.52,pz:-0.72,rx:0,ry:45,rz:0,s:0.4},tpItems:{px:0,py:-7.5,pz:3.75,rx:85,ry:-94,rz:6,s:9.95},tpTools:{px:-0.5,py:-8.25,pz:5.25,rx:50,ry:-90,rz:0,s:11.65},tpBlock:{px:-1,py:-11,pz:2.5,rx:0,ry:40,rz:0,s:4.5}}; /* 0.97: padrao novo com a config dele (salvo mc_vm no aparelho continua por cima) */
const VM=JSON.parse(JSON.stringify(VM_DEF));try{const sv=JSON.parse(localStorage.getItem('mc_vm')||'null');if(sv){if(sv.fpSprite&&!sv.fpItems&&!sv.fpTools){Object.assign(VM.fpItems,sv.fpSprite);Object.assign(VM.fpTools,sv.fpSprite)}if(sv.tpSprite&&!sv.tpItems&&!sv.tpTools){Object.assign(VM.tpItems,sv.tpSprite);Object.assign(VM.tpTools,sv.tpSprite)}for(const k in VM)if(sv[k])Object.assign(VM[k],sv[k])}}catch{}
const isToolVM=id=>!!(tool(id)||(typeof ID!=='undefined'&&[ID.bow,ID.crossbow,ID.trident,ID.shears,ID.fishing_rod,ID.flint_and_steel,ID.mace].includes(id)));
const vmKey=(id,tp)=>!isSpr(id)?(tp?'tpBlock':'fpBlock'):(tp?'tp':'fp')+(isToolVM(id)?'Tools':'Items');
/* 0.90: ordem RZ*RX*RY — Rot X gira pra frente/tras (pitch no espaco da mao), Rot Y de lado, Rot Z inclina; antes RY*RX fazia Rot X virar inclinacao lateral com item em pe (ry=-90) */
const vmMat=(P,D)=>chain(RZ(P.rz*D),RX(P.rx*D),RY(P.ry*D),S(P.s),T(0,-.5,0));
function drawHand(hproj,cw,ch,hit,bob,l){const id=heldId();if(!id)return;if(isShieldId(id))return drawShieldFP(hproj,l,1);const it=itemMesh(id),pe=eatP(),w=eatS?Math.sin(eatS.t*22)*.025*pe:0;gl.uniform3f(U.ov,1,l[0],l[1]);gl.bindTexture(gl.TEXTURE_2D,it.tex||atlasTex);
 const D=Math.PI/180,p=me.swingT<SWING?me.swingT/SWING:0,sp=Math.sqrt(p),g=Math.sin(sp*Math.PI),spr=isSpr(id);
 const P=VM[vmKey(id,false)],itx=vmMat(P,D);
 const mm=chain(hproj,T(-.4*g+Math.sin(me.phase)*me.amp*.025-.2*pe,.2*Math.sin(sp*2*Math.PI)+bob+w+.1*pe,-.2*Math.sin(p*Math.PI)),T(P.px,P.py-.05*me.crouch,P.pz),RY((45+Math.sin(p*p*Math.PI)*-20)*D),RZ(g*-20*D),RX(g*-80*D),RY(-45*D),RX(-.7*pe),itx);if(it.geo&&!it.dyn)drawItemGeo(mm,id);else{gl.uniformMatrix4fv(U.m,false,mm);gdraw(it.m,isEnch(inv[sel]),it.tex||atlasTex)}}
function eatTick(dt){if(!eatS)return;if((eatS.off?(off[0]?off[0].id:0):heldId())!==eatS.id){eatS=null;return}eatS.t+=dt;const b=Math.floor(eatS.t*5);if(b!==eatS.b){eatS.b=b;blip(160+Math.random()*80);try{const t=FACE_TILES(eatS.id,4);if(t!==undefined){const o=eye(),d=dirOf(me.yaw,me.pitch);for(let i=0;i<4;i++)addPart([o[0]+d[0]*.55+(Math.random()-.5)*.2,o[1]-.28+(Math.random()-.5)*.1,o[2]+d[2]*.55+(Math.random()-.5)*.2],[d[0]+(Math.random()-.5),Math.random()*1.3,d[2]+(Math.random()-.5)],.35+Math.random()*.25,tileUV(t,true),.045,14)}}catch{}}
 if(eatS.t>=1.6){mcA('itemUse',{itemId:eatS.id,itemCount:1});const f=FOOD[eatS.id];me.food=Math.min(20,me.food+f[0]);me.sat=Math.min(me.food,me.sat+f[1]);if(eatS.off)withOff(useOne);else useOne();blip(300);eatS=null;achDone('barriga-cheia')}}
/* mundo infinito */
const loadEdits=a=>{const m=new Map();if(Array.isArray(a))for(let i=0;i+3<a.length;i+=4)m.set(a[i]+','+a[i+1]+','+a[i+2],a[i+3]);return m};
const flatEdits=()=>{const o=[];for(const [k,id] of world.edits){const p=k.split(',');o.push(+p[0],+p[1],+p[2],isBtn(id)&&id>=BTN0+6?id-6:id)}return o};
function fillWindow(){const g=world.gen,b=world.blocks,ox=world.ox,oz=world.oz;b.fill(0);dimGenWindow(dimDef(),g,b,ox,oz,world.flat|0);applyEdits()} /* 0.52: geracao pela definicao da dimensao */
function applyEdits(){const b=world.blocks,ox=world.ox,oz=world.oz;
 for(const map of [world.edits,world.flow])for(const [k,id] of map){const p=k.split(','),x=p[0]-ox,y=+p[1],z=p[2]-oz;if(inb(x,y,z))b[idx(x,y,z)]=id}}
function shiftWindow(nx,nz,pre){const dx=nx-world.ox,dz=nz-world.oz;if(!dx&&!dz)return;world.ox=nx;world.oz=nz;me.pos[0]-=dx;me.pos[2]-=dz;shiftEnts(dx,dz); /* 0.65: TNT acompanha a janela (era o bug: aparecia no chunk do jogador) */mine.c=null;for(const r of rcr.values()){r.c[0]-=dx;r.c[2]-=dz;r.m=null;r.k=''}
 if(pre){world.blocks.set(pre);applyEdits()}else fillWindow();
 for(const Q of [sandQ,waterQ,lavaQ]){const old=[...Q];Q.clear();for(const i of old){const x=i%W-dx,z=((i/W|0)%D)-dz,y=i/(W*D)|0;if(x>=0&&x<W&&z>=0&&z<D)Q.add(idx(x,y,z))}}
 const pendL=LBS.map(B=>[B[0]-dx,B[1]-dx,B[2]-dz,B[3]-dz,B[4],B[5]]),pendC=lightDoneCbs;
 if(LJ_B)pendL.push([LJ_B[0]-dx,LJ_B[1]-dx,LJ_B[2]-dz,LJ_B[3]-dz,LJ_B[4],LJ_B[5]]); /* regiao em andamento nao se perde */ /* luz fatiada pendente nao se perde em troca seguida */
 const pendU=[...urgent].map(k=>{const p=k.split(',');return (+p[0]-dx/CS)+','+(+p[1]-dz/CS)}),pendR=[...lightRemesh].map(k=>{const p=k.split(',');return (+p[0]-dx/CS)+','+(+p[1]-dz/CS)});
 dirtyClear();for(const k of pendU){const p=k.split(',');if(+p[0]>=0&&+p[0]<W/CS&&+p[1]>=0&&+p[1]<D/CS)urgent.add(k)}for(const k of pendR){const p=k.split(',');if(+p[0]>=0&&+p[0]<W/CS&&+p[1]>=0&&+p[1]<D/CS)lightRemesh.add(k)} /* 0.27 fantasma: urgente/remesh nao se perde no rebase */
 for(const [k,c] of chunks){const a=c.gx-nx/CS,b=c.gz-nz/CS;const _anel=CH.janela.anelAntigoChunks;if(a<-_anel||b<-_anel||a>W/CS-1+_anel||b>D/CS-1+_anel)freeChunk(c,k);else if(a<0||b<0||a>=W/CS||b>=D/CS)c.stale=true} /* anel antigo continua desenhado: sem buraco ate o mesh novo chegar */
 /* reaproveita mesh dos chunks que continuam na janela (chave global, só translada no draw):
    luz, água e remesh só da faixa nova + borda de 1 chunk */
 if(Math.abs(dx)>=W||Math.abs(dz)>=D){computeLight();markAll();if(world.host)wakeWater();return} /* salto grande: nada reaproveitável */
 shiftLight(dx,dz); /* luz acompanha os blocos reaproveitados antes de recalcular a faixa nova */
 const sx0=dx>0?W-dx-CS:0,sx1=dx<0?-dx+CS-1:W-1,sz0=dz>0?D-dz-CS:0,sz1=dz<0?-dz+CS-1:D-1;
 /* luz da faixa nova fatiada por frame (era sincrona: pico de 50-100ms ao cruzar chunk);
    chunks da faixa so remontam quando a luz deles esta pronta (sem parede preta) */
 const regs=[];if(dx)regs.push([sx0-16,sx1+16,0,D-1,0,H-1]);if(dz)regs.push([0,W-1,sz0-16,sz1+16,0,H-1]);
 for(const R of regs)LBS.push(R); /* 0.27: regiao unica por faixa; tiras de 4 criavam costura de luz a cada 4 blocos */
 for(const B of pendL)if(B[1]>=0&&B[0]<W&&B[3]>=0&&B[2]<D)LBS.push(B);lightDoneCbs.push(...pendC);
 lightDirty=LBS.length>0;
 const dirtyStrip=()=>{DIRTYV++;for(let cx=0;cx<W/CS;cx++)for(let cz=0;cz<D/CS;cz++){
   const inX=dx&&(cx*CS+CS-1>=sx0&&cx*CS<=sx1),inZ=dz&&(cz*CS+CS-1>=sz0&&cz*CS<=sz1);
   const oc=chunks.get((nx/CS+cx)+','+(nz/CS+cz));if(inX||inZ||!oc||oc.stale||oc.band!==BAND_EPOCH)dirty.add(cx+','+cz)}
  if(world.host){if(dx)wakeWater(sx0,sx1,0,D-1);if(dz)wakeWater(0,W-1,sz0,sz1)}};
 if(lightDirty)lightDoneCbs.push(dirtyStrip);else dirtyStrip()} // chunks antigos continuam na tela até serem refeitos
/* troca de janela do mundo infinito: o terreno novo é gerado aos poucos (fatias de ~5 ms por quadro) e só então trocado */
let SJ=null;
function rebase(force){
 if(SJ&&(force||me.pos[0]<4||me.pos[0]>W-4||me.pos[2]<4||me.pos[2]>D-4))SJ=null;
 if(SJ){if(SJ.w!==world||SJ.dim!==world.dim){SJ=null;return}const t0=performance.now();let r;do{r=SJ.it.next()}while(!r.done&&performance.now()-t0<3);
  if(r.done){const j=SJ;SJ=null;shiftWindow(j.nx,j.nz,j.b)}return}
 const lx=me.pos[0],lz=me.pos[2];const _mg=CH.janela.margemRebase;if(lx>_mg&&lx<W-_mg&&lz>_mg&&lz<D-_mg)return; /* prefetch com folga: faixa nova pronta antes de entrar na vista */
 const nx=Math.floor((lx+world.ox)/16)*16-32,nz=Math.floor((lz+world.oz)/16)*16-32;if(nx===world.ox&&nz===world.oz)return;
 if(force||lx<4||lx>W-4||lz<4||lz>D-4||typeof generateWindowG!=='function'){shiftWindow(nx,nz);return}
 const b=new Uint16Array(N);SJ={w:world,dim:world.dim,nx,nz,b,it:dimGenWindowG(dimDef(),world.gen,b,nx,nz,world.flat|0)}}
function spawnGlobal(){if(world&&world.flat)return [.5,128.05,.5];for(let r=0;r<600;r+=4)for(let a=-r;a<=r;a+=4)for(const [x,z] of [[a,-r],[a,r],[-r,a],[r,a]]){const c=world.gen.col(x,z);if(c.h>(world.gen.seaY||17)+1&&!c.river&&!CNOSPAWN[c.b.top])return [x+.5,c.h+YOFF+1.05,z+.5]}return [.5,H-3,.5]}
function placeAt(p){const q=p.slice();for(let i=0;i<24&&collides(q);i++)q[1]++;me.pos=collides(q)?findSpawn():q}
const local=p=>[p[0]-(world.ox||0),p[1],p[2]-(world.oz||0)], global_=p=>[p[0]+(world.ox||0),p[1],p[2]+(world.oz||0)];

let curChest=null,eatS=null,ctab=0,cq='';const arm=Array(4).fill(null),off=[null];
const cf=document.createElement('div');cf.style.cssText='position:fixed;z-index:50;pointer-events:none;width:44px;height:44px;display:none';document.body.appendChild(cf);
const cfMove=e=>{const [x,y]=evXY(e);cf.style.left=x-22+'px';cf.style.top=y-22+'px'};addEventListener('pointermove',cfMove);addEventListener('pointerdown',cfMove,true);
const ck=c=>(c[0]+(world.ox||0))+','+c[1]+','+(c[2]+(world.oz||0));
let curChestKeys=null,curChestHalves=null;
const chestFace=id=>isChest(id)?[4,0,5,1][id===CHEST?0:id-129]:-1; /* face da frente: 4+z 0+x 5-z 1-x */
function chestPartner(c){const id=get(c[0],c[1],c[2]);if(!isChest(id)&&!CCHEST[id])return null;
 const f=chestFace(id),dirs=f>=0?(f===4||f===5?[[1,0],[-1,0]]:[[0,1],[0,-1]]):[[1,0],[-1,0],[0,1],[0,-1]];
 for(const [dx,dz] of dirs){const q=[c[0]+dx,c[1],c[2]+dz],n=get(q[0],q[1],q[2]);
  if((isChest(id)&&n===id)||(CCHEST[id]&&n===id))return q}return null} /* 0.29: bau duplo lado a lado, mesma direcao */
function chestSyncLocal(){if(!curChest||!curChestHalves)return;curChestHalves.forEach((h,hi)=>{for(let i=0;i<27;i++)h[i]=curChest[hi*27+i]||null})}
function openChest(c){if(mcB('containerOpen',{blockCell:c,containerType:'chest'}))return; /* 0.79: script barrou o bau */
 world.chests=world.chests||{};const p=chestPartner(c);
 const cells=p?(p[0]<c[0]||p[2]<c[2]?[p,c]:[c,p]):[c];
 curChestKeys=cells.map(ck);curChestHalves=curChestKeys.map(k=>world.chests[k]=world.chests[k]||Array(27).fill(null));
 curChest=curChestHalves.length>1?[...curChestHalves[0],...curChestHalves[1]]:curChestHalves[0];
 csize=2;snd(get(c[0],c[1],c[2]),'interact',.7);go('inv');
 if(typeof MCUI!=='undefined')MCUI.uiOpened(curChest.length>27?'large_chest':'chest')} /* 0.67: ui/chest_screen.json */
$('#csearch').oninput=e=>{cq=e.target.value;renderInv()}; /* 0.72: busca da aba Todos os itens */

/* ---------- receitas, fornalha, sprites ---------- */
const GH=[['','   ######','  ########','  ########','  ##    ##','  ##    ##'],['','##  ##  ##','##########','##########','##########','##########','##########'],['','  ########','  ########','  ###  ###','  ###  ###','  ###  ###','  ###  ###','  ###  ###'],['','','','  ###  ###','  ###  ###','  ###  ###',' ####  ####',' ####  ####']],GS=['','  ########','  ########','  ########','  ########','  ########','   ######','    ####'];
function spr(rows,fill,hi,line){const c=document.createElement('canvas');c.width=c.height=11;const g=c.getContext('2d'),on=(x,y)=>rows[y]&&rows[y][x]&&rows[y][x]!=='.';
 rows.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch==='.')return;g.fillStyle=ch==='b'?'#f2f2f2':fill;g.fillRect(x+1,y+1,1,1)}));
 for(let y=-1;y<=rows.length;y++)for(let x=-1;x<=9;x++){if(on(x,y))continue;if(on(x-1,y)||on(x+1,y)||on(x,y-1)||on(x,y+1)){g.fillStyle=line;g.fillRect(x+1,y+1,1,1)}}
 g.fillStyle=hi;g.fillRect(2,2,2,1);g.fillRect(2,3,1,1);return c}
function trio(rows,fill,hi,line,dark){const f=spr(rows,fill,hi,line),e=spr(rows,dark,dark,line),h=document.createElement('canvas');h.width=h.height=11;const g=h.getContext('2d');g.drawImage(e,0,0);g.drawImage(f,0,0,6,11,0,0,6,11);return {f:f.toDataURL(),h:h.toDataURL(),e:e.toDataURL()}}
const HS=trio(['.##...##.','#########','#########','#########','.#######.','..#####..','...###...','....#....'],'#e61f1f','#ffa0a0','#2b0000','#3b0f0f'),
 FS=trio(['....###..','...#####.','..#######','..#######','..######.','.bb####..','bbb.#....'],'#b8651f','#e8a060','#2a1000','#3b2a18'),
 AS=trio(['.#######.','#########','##.....##','#.......#','#.......#','.#.....#.','..#...#..','...###...'],'#c8ccd2','#ffffff','#3a3d42','#22242a'); /* escudinho da armadura */
let curFurn=null,rbOpen=false,fsig='';
function furnState(c){world.furn=world.furn||{};const k=ck(c),f=world.furn[k]=world.furn[k]||{s:[null,null,null],burn:0,max:0,prog:0};f.s.isF=true;return f}
function openFurn(c){if(mcB('containerOpen',{blockCell:c,containerType:'furnace'}))return;
 curFurn=furnState(c);curChest=null;csize=2;go('inv');
 if(typeof MCUI!=='undefined')MCUI.uiOpened('furnace')} /* 0.67: ui/furnace_screen.json */
function furnTick(dt){if(!world.furn)return;for(const k in world.furn){const f=world.furn[k],p=k.split(','),x=p[0]-(world.ox||0),y=+p[1],z=p[2]-(world.oz||0);if(!inb(x,y,z))continue;
  const inp=f.s[0],res=inp&&SMELT[inp.id],o=f.s[2],can=res&&(!o||(o.id===res&&o.n<64));
  if(f.burn<=0&&can&&f.s[1]&&FUEL[f.s[1].id]){f.max=f.burn=FUEL[f.s[1].id];if(--f.s[1].n<=0)f.s[1]=null}
  if(f.burn>0){f.burn-=dt;if(can){f.prog+=dt;if(f.prog>=10){f.prog=0;if(--inp.n<=0)f.s[0]=null;if(o)o.n++;else f.s[2]={id:res,n:1}}}else f.prog=0}else f.prog=Math.max(0,f.prog-dt*2);
  const b=get(x,y,z);if(isFurn(b)){const want=f.burn>0;if(want!==isLit(b)&&!(performance.now()-f.sent<1000)){f.sent=performance.now();edit(x,y,z,want?b+4:b-4)}}}}
const fsg=f=>JSON.stringify(f.s)+Math.round(f.burn)+Math.round(f.prog*2);
function renderFurn(){const f=curFurn;[['#fin',0],['#ffuel',1],['#fout',2]].forEach(([id,i])=>{const e=$(id);e.textContent='';e.appendChild(slotBtn(f.s,i))});fsig=fsg(f);
 $('#fflame i').style.height=(f.burn>0?Math.round(f.burn/f.max*100):0)+'%';$('#farrow i').style.width=Math.round(f.prog/10*100)+'%'}
setInterval(()=>{if(screen==='inv'&&curFurn&&fsg(curFurn)!==fsig)renderFurn()},250);
const RB=[];{const seen=new Set();for(const R of RECIPES)if(!seen.has(R[1])){seen.add(R[1]);RB.push(R)}}
const have=id=>{let n=0;for(const x of inv)if(x&&(id<0?TAGCELL[-id-1].has(x.id):x.id===id))n+=x.n;for(const x of cg)if(x&&(id<0?TAGCELL[-id-1].has(x.id):x.id===id))n+=x.n;return n}; /* 0.29: grade 2x2/3x3 conta nas receitas */
const need=R=>{const m={};R[0].forEach(r=>r.forEach(v=>{if(v)m[v]=(m[v]||0)+1}));return m};
const canCraft=R=>R[0].length<=csize&&R[0][0].length<=csize&&Object.entries(need(R)).every(([id,n])=>have(+id)>=n);
function fillRecipe(R){if(R[0].length>csize||R[0][0].length>csize){toast('Precisa de uma mesa de trabalho');return}
 if(!canCraft(R)){toast('Faltam: '+Object.entries(need(R)).filter(([id,n])=>have(+id)<n).map(([id,n])=>(n-have(+id))+'x '+cellName(+id)).join(', '));renderInv();return}
 const times=Math.max(1,Math.min(64,...Object.entries(need(R)).map(([id,n])=>Math.floor(have(+id)/n))));
 const pool=cg.filter(Boolean);cg.fill(null); /* 0.29: ingredientes da grade entram no craft, sem sumir nem duplicar */
 R[0].forEach((row,r)=>row.forEach((v,c)=>{if(!v)return;let left=times,xid=null;const takeFrom=arr=>{while(left>0){const x=arr.find(y=>y&&(v<0?TAGCELL[-v-1].has(y.id):y.id===v));if(!x)break;xid=x.id;const take=Math.min(left,x.n);x.n-=take;left-=take;if(x.n<=0)arr[arr.indexOf(x)]=null}};
  takeFrom(pool);takeFrom(inv);cg[r*3+c]={id:xid,n:times-left}}));
 for(const x of pool)if(x&&x.n>0){const r=addItem(x.id,x.n,xOf(x));if(r>0)dropItem(x.id,r,[me.pos[0],me.pos[1]+1.2,me.pos[2]],null,-2,xOf(x))}
 renderInv();renderHotbar()}
$('#rbook').innerHTML=pix(['','  ########',' ######## #',' ##  ### ##',' ######## #',' ##  ### ##',' ######## #','  ########']);$('#rbook').onclick=()=>{};

/* ---------- salvar / mundos ---------- */
/* ---------- dimensões (Overworld / Nether) ---------- */
const DIMS=['overworld','nether','end','teste'];
/* 0.52 dimensoes criaveis: dimensions/<id>.json (base ou plugin .minipack).
   Defaults abaixo = comportamento de sempre; JSON que faltar/quebrar cai
   neles sem quebrar nada. Dimensao base sem mudanca de geracao usa o caminho
   antigo (_customGen=false); custom/mudada gera pelo worldgen novo. */
const DIMDEF={};
const _dget=(o,...k)=>{for(const x of k)if(o&&o[x]!==undefined&&o[x]!==null)return o[x]};
const _dnum=(v,d)=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(+v)?+v:d;
const _dbool=(v,d)=>v===undefined||v===null?d:!!v;
const _dname=v=>String(v||'').trim().toLowerCase().replace(/^minecraft:/,'');
const _dhex=v=>{v=String(v||'');return /^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():null};
const _drgbC={};const _drgb=v=>{if(v in _drgbC)return _drgbC[v];const h=_dhex(v);return _drgbC[v]=h?[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255]:null}; /* 0.53: cor do ceu cacheada, sem regex por frame */
function dimDefDefault(id){
 if(id==='nether')return {id,name:'Nether',template:'nether',bedrockBottom:true,bedrockTop:true,ceilingHeight:127,voidIslands:false, /* 0.57: teto igual original, bedrock em y127 */
  generation:{type:'caverna',amplitude:1,baseHeight:64,seaLevel:27},heightLimit:127,depth:0,
  blocks:{surface:'netherrack',subsurface:'netherrack',stone:'netherrack',shore:'soul_sand'},
  water:{enabled:false,color:'#3f76e4'},weather:{rain:false,snow:false},
  sky:{sun:false,moon:false,color:'#290b09',fog:'#290b09',ambientLight:5},
  spawns:{trees:false,mobs:{dimension:'nether'}},tags:['nether'],
  portals:[{frameBlock:'obsidian',portalBlock:'nether_portal',size:null,targetDimension:'overworld',loadingBackground:'textures/blocks/nether_portal',scale:8,owner:'nether'}]};
 if(id==='end')return {id,name:'End',template:'end',bedrockBottom:false,bedrockTop:false,ceilingHeight:127,voidIslands:true,
  generation:{type:'ilhas',amplitude:1,baseHeight:64,seaLevel:0},heightLimit:127,depth:0,
  blocks:{surface:'end_stone',subsurface:'end_stone',stone:'end_stone',shore:'end_stone'},
  water:{enabled:false,color:'#3f76e4'},weather:{rain:false,snow:false},
  sky:{sun:false,moon:false,color:'#09060f',fog:'#09060f',ambientLight:9},
  spawns:{trees:false,mobs:{dimension:'end'}},tags:['end','void'],portals:[]};
 if(id==='teste')return {id,name:'Dimensão Teste',template:'overworld',bedrockBottom:true,bedrockTop:false,ceilingHeight:120,voidIslands:false,
  generation:{type:'acidentado',amplitude:2.2,baseHeight:68,seaLevel:63},heightLimit:120,depth:-64,
  blocks:{surface:'mycelium',subsurface:'dirt',stone:'stone',shore:'sand'},
  water:{enabled:true,color:'#22ccaa'},weather:{rain:true,snow:false},
  sky:{sun:true,moon:true,color:'#7fd8c8',fog:'#7fd8c8',ambientLight:0},
  spawns:{trees:{biomes:['savanna','plains']},mobs:true},tags:['teste','exemplo'],
  portals:[{frameBlock:'quartz_block',portalBlock:'portal_teste',size:[5,5,1],targetDimension:'overworld',loadingBackground:'textures/blocks/portal_teste',scale:1,owner:'teste'}]};
 return {id,name:id==='overworld'?'Overworld':id,template:'overworld',bedrockBottom:true,bedrockTop:false,ceilingHeight:95,voidIslands:false,
  generation:{type:'normal',amplitude:1,baseHeight:64,seaLevel:63},heightLimit:95,depth:-64,
  blocks:{surface:'grass',subsurface:'dirt',stone:'stone',shore:'sand'},
  water:{enabled:true,color:'#3f76e4'},weather:{rain:true,snow:true},
  sky:{sun:true,moon:true,color:null,fog:null,ambientLight:0},
  spawns:{trees:true,mobs:true},tags:['overworld'],
  portals:id==='overworld'?[{frameBlock:'obsidian',portalBlock:'nether_portal',size:null,targetDimension:'nether',loadingBackground:'textures/blocks/nether_portal',scale:8,owner:'overworld'},
   {frameBlock:'quartz_block',portalBlock:'portal_teste',size:[5,5,1],targetDimension:'teste',loadingBackground:'textures/blocks/portal_teste',scale:1,owner:'overworld'}]:[]}}
/* 0.56 biomas (refeito da 0.54 rejeitada) de dimensao custom: dimensions/<id>.json pode trazer
   biomes:[{id,name,weight,climate:[x,y],blocks:{surface,subsurface,stone,shore},
   heightOffset,amplitudeScale,roughness,plants:[{block,chance}],
   trees:[{log,leaves,chance,height:[min,max],radius,crownHeight,shape,vines}],
   features:[{type:'pillars'|'floating_islands',...}],ores:[{block,chance,minY,maxY}],
   sky:{color,fog}}]. Regioes deterministicas por ruido (worldgen.js),
   sem varredura por frame/bloco. Campo invalido cai no padrao da dimensao. */
const _dclamp=(v,lo,hi,d)=>Math.max(lo,Math.min(hi,_dnum(v,d)));
const _drange=(v,lo,hi,d)=>{const a=Array.isArray(v)?v:[v,v];let x=_dclamp(a[0],lo,hi,d[0]),y=_dclamp(a[1]===undefined?a[0]:a[1],lo,hi,d[1]);if(y<x)[x,y]=[y,x];return [x,y]};
function normalizeDimBiomes(o,baseBlocks){
 const list=_dget(o,'biomes','biomas');if(!Array.isArray(list)||!list.length)return [];
 const out=[],seen=new Set();
 for(const q of list.slice(0,16)){if(!q||typeof q!=='object')continue;
  const id=_dname(_dget(q,'id','biome','bioma'));if(!/^[a-z][a-z0-9_]{0,39}$/.test(id)||seen.has(id))continue;seen.add(id);
  const blk=_dget(q,'blocks','blocos')||{},sky=_dget(q,'sky','ceu','céu')||{};
  const plants=[],trees=[],features=[],ores=[];
  for(const p of (Array.isArray(_dget(q,'plants','plantas'))?_dget(q,'plants','plantas'):[]).slice(0,12)){
   if(!p||typeof p!=='object')continue;const block=_dname(_dget(p,'block','id','bloco'));if(!block)continue;
   plants.push({block,chance:_dclamp(_dget(p,'chance','probabilidade'),0,1,.05)})}
  for(const t of (Array.isArray(_dget(q,'trees','arvores','árvores'))?_dget(q,'trees','arvores','árvores'):[]).slice(0,6)){
   if(!t||typeof t!=='object')continue;const log=_dname(_dget(t,'log','tronco')),leaves=_dname(_dget(t,'leaves','folhas'));
   if(!log||!leaves)continue;
   const vines=_dget(t,'vines','cipos','cipós');
   trees.push({log,leaves,chance:_dclamp(_dget(t,'chance','probabilidade'),0,.2,.01),
    height:_drange(_dget(t,'height','altura'),2,24,[5,8]),radius:_drange(_dget(t,'radius','raio'),1,7,[2,3]),
    crownHeight:_drange(_dget(t,'crownHeight','crown_height','altura_copa'),1,12,[3,4]),
    shape:['flat','oak','dark_oak','round'].includes(_dname(_dget(t,'shape','formato')))?_dname(_dget(t,'shape','formato')):'flat',
    trunkWidth:Math.max(1,Math.min(2,_dnum(_dget(t,'trunkWidth','trunk_width','largura_tronco'),1)|0)),
    vines:vines&&typeof vines==='object'?{block:_dname(_dget(vines,'block','id','bloco'))||leaves,
      chance:_dclamp(_dget(vines,'chance'),0,1,.25),length:_drange(_dget(vines,'length','comprimento'),1,8,[2,4])}:null,
    growsOn:(Array.isArray(_dget(t,'growsOn','grows_on','cresce_em'))?_dget(t,'growsOn','grows_on','cresce_em'):[]).map(_dname).filter(Boolean).slice(0,12)})}
  for(const f of (Array.isArray(_dget(q,'features','estruturas','formacoes','formações'))?_dget(q,'features','estruturas','formacoes','formações'):[]).slice(0,6)){
   if(!f||typeof f!=='object')continue;const type=_dname(_dget(f,'type','tipo'));
   if(!['pillars','pilares','floating_islands','ilhas_flutuantes','sky_islands'].includes(type))continue;
   features.push({type:type==='pillars'||type==='pilares'?'pillars':'floating_islands',
    block:_dname(_dget(f,'block','id','bloco'))||baseBlocks.stone,
    surface:_dname(_dget(f,'surface','superficie','topo'))||_dname(_dget(blk,'surface','superficie','topo'))||baseBlocks.surface,
    subsurface:_dname(_dget(f,'subsurface','subsolo','meio'))||_dname(_dget(blk,'subsurface','subsolo','meio'))||baseBlocks.subsurface,
    chance:_dclamp(_dget(f,'chance'),0,1,.35),cell:Math.max(12,Math.min(96,_dnum(_dget(f,'cell','celula','célula'),36)|0)),
    radius:_drange(_dget(f,'radius','raio'),2,18,[4,7]),height:_drange(_dget(f,'height','altura'),3,48,[12,24]),
    y:_drange(_dget(f,'y','altura_base'),-32,120,[86,98]),
    topBlock:_dname(_dget(f,'topBlock','top_block','bloco_topo'))||null,
    cap:_dbool(_dget(f,'cap','chapeu','chapéu'),true)})}
  for(const r of (Array.isArray(_dget(q,'ores','minerios','minérios'))?_dget(q,'ores','minerios','minérios'):[]).slice(0,8)){
   if(!r||typeof r!=='object')continue;const block=_dname(_dget(r,'block','id','bloco'));if(!block)continue;
   ores.push({block,chance:_dclamp(_dget(r,'chance'),0,.05,.001),
    minY:_dclamp(_dget(r,'minY','min_y','y_min'),-64,127,-32),maxY:_dclamp(_dget(r,'maxY','max_y','y_max'),-64,127,48)})}
  const strata=[];
  for(const r of (Array.isArray(_dget(q,'strata','camadas','estratos'))?_dget(q,'strata','camadas','estratos'):[]).slice(0,8)){
   if(!r||typeof r!=='object')continue;const block=_dname(_dget(r,'block','id','bloco'));if(!block)continue;
   strata.push({block,depth:Math.max(1,Math.min(64,_dnum(_dget(r,'depth','profundidade','espessura'),3)|0))})}
  const climate=Array.isArray(_dget(q,'climate','clima'))?_dget(q,'climate','clima'):null;
  out.push({id,name:String(_dget(q,'name','nome')||id).slice(0,48),
   weight:_dclamp(_dget(q,'weight','peso'),.05,10,1),
   climate:climate?[_dclamp(climate[0],0,1,.5),_dclamp(climate[1],0,1,.5)]:null,
   blocks:{surface:_dname(_dget(blk,'surface','superficie','topo'))||baseBlocks.surface,
    subsurface:_dname(_dget(blk,'subsurface','subsolo','meio'))||baseBlocks.subsurface,
    stone:_dname(_dget(blk,'stone','pedra'))||baseBlocks.stone,
    shore:_dname(_dget(blk,'shore','margem'))||baseBlocks.shore},
   heightOffset:_dclamp(_dget(q,'heightOffset','height_offset','deslocamento_altura'),-32,32,0),
   amplitudeScale:_dclamp(_dget(q,'amplitudeScale','amplitude_scale','escala_relevo'),0,4,1),
   roughness:_dclamp(_dget(q,'roughness','rugosidade'),0,4,1),
   terrace:_dclamp(_dget(q,'terrace','terraco','terraço'),0,8,0),
   plants,trees,features,ores,strata,
   sky:{color:_dhex(_dget(sky,'color','cor')),fog:_dhex(_dget(sky,'fog','nevoa','névoa'))}})}
 return out}
function normalizeDimDef(o){
 if(!o||typeof o!=='object'||Array.isArray(o))return null;
 const id=_dname(_dget(o,'id','nome_id'));if(!/^[a-z][a-z0-9_]{0,31}$/.test(id))return null;
 const base=dimDefDefault(id),tpl=_dname(_dget(o,'template','modelo','base'))||base.template;
 const template=['overworld','nether','end','void'].includes(tpl)?tpl:base.template;
 const genIn=_dget(o,'generation','geracao','geração')||{},genT=_dname(_dget(genIn,'type','tipo'))||base.generation.type;
 const genType={normal:'normal',acidentado:'acidentado',rugged:'acidentado',montanhoso:'acidentado',plano:'plano',flat:'plano',ilhas:'ilhas',islands:'ilhas',void:'ilhas',caverna:'caverna',cave:'caverna'}[genT]||base.generation.type;
 const blkIn=_dget(o,'blocks','blocos')||{},watIn=_dget(o,'water','agua','água')||{},weaIn=_dget(o,'weather','clima')||{},
  skyIn=_dget(o,'sky','ceu','céu')||{},spIn=_dget(o,'spawns','spawn','nascimentos')||{};
 const def={id,name:String(_dget(o,'name','nome')||base.name).slice(0,40),template,
  bedrockBottom:_dbool(_dget(o,'bedrockBottom','bedrock_bottom','bedrock_fundo'),base.bedrockBottom),
  bedrockTop:_dbool(_dget(o,'bedrockTop','bedrock_top','bedrock_teto'),base.bedrockTop),
  ceilingHeight:Math.max(32,Math.min(127,_dnum(_dget(o,'ceilingHeight','ceiling_height','altura_teto','teto_y'),base.ceilingHeight??(template==='nether'?127:base.heightLimit))|0)), /* 0.57: altura do teto (bedrock) do template nether; padrao 127 */
  voidIslands:_dbool(_dget(o,'voidIslands','void_islands','ilhas_void'),template==='end'||template==='void'?true:base.voidIslands),
  generation:{type:genType,amplitude:Math.max(0,Math.min(6,_dnum(_dget(genIn,'amplitude','relevo'),base.generation.amplitude))),
   baseHeight:Math.max(-32,Math.min(120,_dnum(_dget(genIn,'baseHeight','base_height','altura_base'),base.generation.baseHeight))),
   seaLevel:Math.max(-32,Math.min(120,_dnum(_dget(genIn,'seaLevel','sea_level','nivel_agua'),base.generation.seaLevel))),
   biomeScale:Math.max(32,Math.min(320,_dnum(_dget(genIn,'biomeScale','biome_scale','escala_bioma'),120)))},
  heightLimit:Math.max(16,Math.min(127,_dnum(_dget(o,'heightLimit','height_limit','altura_limite','altura_maxima'),template==='nether'?127:base.heightLimit)|0)), /* 0.57: template nether nasce com teto em 127 */
  depth:Math.max(-64,Math.min(64,_dnum(_dget(o,'depth','profundidade','min_y','minY'),template==='nether'?0:base.depth)|0)),
  blocks:{surface:_dname(_dget(blkIn,'surface','superficie','topo'))||base.blocks.surface,
   subsurface:_dname(_dget(blkIn,'subsurface','subsolo','meio'))||base.blocks.subsurface,
   stone:_dname(_dget(blkIn,'stone','pedra'))||base.blocks.stone,
   shore:_dname(_dget(blkIn,'shore','margem'))||base.blocks.shore},
  water:{enabled:_dbool(_dget(watIn,'enabled','ligada','pode'),base.water.enabled),
   color:_dhex(_dget(watIn,'color','cor'))||base.water.color},
  weather:{rain:_dbool(_dget(weaIn,'rain','chuva','chove'),base.weather.rain),
   snow:_dbool(_dget(weaIn,'snow','neve'),base.weather.snow)},
  sky:{sun:_dbool(_dget(skyIn,'sun','sol'),base.sky.sun),moon:_dbool(_dget(skyIn,'moon','lua'),base.sky.moon),
   color:_dhex(_dget(skyIn,'color','cor'))||base.sky.color,fog:_dhex(_dget(skyIn,'fog','nevoa','névoa'))||base.sky.fog,
   ambientLight:Math.max(0,Math.min(15,_dnum(_dget(skyIn,'ambientLight','ambient_light','luz_ambiente'),base.sky.ambientLight)|0))},
  spawns:{trees:_dget(spIn,'trees','arvores','árvores')!==undefined?_dget(spIn,'trees','arvores','árvores'):base.spawns.trees,
   mobs:_dget(spIn,'mobs','monstros')!==undefined?_dget(spIn,'mobs','monstros'):base.spawns.mobs},
  tags:Array.isArray(o.tags)?o.tags.map(_dname).filter(Boolean).slice(0,16):base.tags.slice(),
  biomes:[],portals:[]};
 def.biomes=normalizeDimBiomes(o,def.blocks);
 if(def.depth>=def.heightLimit-8)def.depth=def.heightLimit-16;
 const pIn=_dget(o,'portals','portais')||_dget(o,'portal');
 for(const q of (Array.isArray(pIn)?pIn:pIn?[pIn]:[])){if(!q||typeof q!=='object')continue;
  const frame=_dname(_dget(q,'frameBlock','frame_block','bloco_moldura','moldura')),
   pb=_dname(_dget(q,'portalBlock','portal_block','bloco_portal','bloco_do_portal')),
   target=_dname(_dget(q,'targetDimension','target_dimension','destino','liga_com'));
  if(!frame||!pb||!target)continue;
  let size=_dget(q,'size','tamanho');if(typeof size==='string')size=size.split(/[xX]/).map(v=>+v|0);
  size=Array.isArray(size)&&size.length>=2?[Math.max(3,Math.min(12,size[0]|0)),Math.max(4,Math.min(12,size[1]|0)),Math.max(1,Math.min(3,size[2]|0||1))]:null;
  def.portals.push({frameBlock:frame,portalBlock:pb,size,targetDimension:target,
   loadingBackground:String(_dget(q,'loadingBackground','loading_background','background','fundo_carregamento')||('textures/blocks/'+pb)),
   scale:Math.max(.125,Math.min(8,_dnum(_dget(q,'scale','escala'),1))),owner:id})}
 if(!pIn&&base.portals)def.portals=base.portals.map(q=>({...q}));
 /* geracao custom so se for dimensao nova ou o JSON mudou campo de geracao
    das bases; shipped overworld/nether/end = caminho antigo, byte a byte */
 const genKey=d=>JSON.stringify([d.template,d.bedrockBottom,d.bedrockTop,d.ceilingHeight??d.heightLimit,d.voidIslands,
  d.generation.type,d.generation.amplitude,d.generation.baseHeight,d.generation.seaLevel,
  d.heightLimit,d.depth,d.blocks,d.water.enabled,(d.biomes&&d.biomes.length)?d.biomes:[]]);
 /* 0.56: whitelist de campos. biomeScale fora da comparacao: campo novo do
    normalizador nunca pode, sozinho, trocar o caminho de geracao das bases
    (foi o bug da 0.54: biomeScale:120 injetado != default cru -> _customGen
    sempre -> overworld custom sem planta e spawn caindo). Biomas declarados
    no JSON contam: base com biomas novos gera custom de proposito. */
 def._customGen=!['overworld','nether','end'].includes(id)||genKey(def)!==genKey(base);
 return def}
for(const _id of DIMS)DIMDEF[_id]=normalizeDimDef(dimDefDefault(_id));
function registerDimensions(list){let n=0;for(const o of list||[]){try{const def=normalizeDimDef(o);
  if(!def)continue;
  /* 0.61: registrar dimensao nao apaga portal ja conhecido (base ou pack anterior) */
  const _seen=new Set(def.portals.map(q=>q.portalBlock+'|'+q.targetDimension));
  for(const q of [...((DIMDEF[def.id]||{}).portals||[]),...(dimDefDefault(def.id).portals||[])])
   if(!_seen.has(q.portalBlock+'|'+q.targetDimension)){_seen.add(q.portalBlock+'|'+q.targetDimension);def.portals.push({...q,owner:q.owner||def.id})}
  DIMDEF[def.id]=def;if(!DIMS.includes(def.id))DIMS.push(def.id);n++}catch(e){console.warn('dimensao ignorada',e)}}portalIdsInvalidate();return n}
function resetDimensions(){for(const id of DIMS)DIMDEF[id]=normalizeDimDef(dimDefDefault(id));portalIdsInvalidate()} /* plugin removido: volta ao padrao, estado do mundo fica */
function dimDef(id){return DIMDEF[id||dimOf()]||DIMDEF.overworld}
const dimName=id=>(DIMDEF[id]&&DIMDEF[id].name)||id;
const dimSeed=(seed,dim)=>dim==='nether'?(seed^0x6e657468)|0:dim==='end'?(seed^0x656e6421)|0:dim==='overworld'?seed|0:(seed^seedHash(dim))|0;
const seedHash=str=>{let h=2166136261;for(const c of String(str)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h|0};
function dimStateNew(dim){return {dim,blocks:new Uint16Array(N),edits:new Map(),flow:new Map(),ox:0,oz:0,chests:{},furn:{},cmd:{},str:{},mobs:[],drops:[],orbs:[],fall:[],tnts:[],projs:[],pos:null,mY:0,gen:null,ready:false}}
function ensureDims(w){w.dim=DIMS.includes(w.dim)?w.dim:'overworld';w.dimPos=w.dimPos||{};if(!w.dims)w.dims={};
 for(const d of DIMS)if(!w.dims[d])w.dims[d]=dimStateNew(d);
 const st=w.dims[w.dim];if(!st.ready&&!st._fromSave){st.blocks=w.blocks||st.blocks;st.edits=w.edits||st.edits;st.flow=w.flow||st.flow;st.ox=w.ox||0;st.oz=w.oz||0;st.chests=w.chests||{};st.furn=w.furn||{};st.cmd=w.cmd||{};st.str=w.str||{};st.ready=true}
 return w}
function captureDim(){if(!world||!world.dims)return;const st=world.dims[world.dim];st.blocks=world.blocks;st.edits=world.edits;st.flow=world.flow;st.ox=world.ox||0;st.oz=world.oz||0;st.chests=world.chests;st.furn=world.furn;st.cmd=world.cmd;st.str=world.str;st.mY=world.mY||0;st.mobs=mobs.slice();st.drops=drops.slice();st.orbs=orbs.slice();st.fall=fall.slice();st.tnts=(typeof TNTS!=='undefined'?TNTS.slice():[]);st.projs=projs.slice();st.pos=global_(me.pos);world.dimPos[world.dim]=st.pos;st.ready=true}
function applyDim(dim){ensureDims(world);const st=world.dims[dim];world.dim=dim;world.blocks=st.blocks;world.edits=st.edits;world.flow=st.flow;world.ox=st.ox||0;world.oz=st.oz||0;world.chests=st.chests||{};world.furn=st.furn||{};world.cmd=st.cmd||{};world.str=st.str||{};world.mY=st.mY||0;
 if(!st.gen)st.gen=mkGen(dimSeed(world.seed|0,dim),world.genV||1);world.gen=st.gen
 mobs.length=0;mobs.push(...(st.mobs||[]));drops.length=0;drops.push(...(st.drops||[]));orbs.length=0;orbs.push(...(st.orbs||[]));fall.length=0;fall.push(...(st.fall||[]));parts.length=0;projs.length=0;projs.push(...(st.projs||[]));if(typeof TNTS!=='undefined'){TNTS.length=0;TNTS.push(...(st.tnts||[]))}return st}
function ensureDimBlocks(st){if(!world.inf&&!st.ready){st.blocks=generateDimension(dimDef(st.dim),mkGen(dimSeed(world.seed|0,st.dim),world.genV||1),world.flat|0);st.ready=true}return st}
function dimSet(x,y,z,id){if(!inb(x,y,z))return;if(world.host){setBlock(x,y,z,id);return}
 const old=world.blocks[idx(x,y,z)];world.blocks[idx(x,y,z)]=id;if((GEO[id]&&(GEO[id].dyn||GEO[id].big))||(GEO[old]&&(GEO[old].dyn||GEO[old].big)))dynDirty=true;if(id&&y>(world.mY||0))world.mY=y;if(world.inf)record(x+(world.ox||0),y,z+(world.oz||0),id,old);lightEdit(x,y,z,old,id);markAround(x,z,1);markUrgent(x,z);Net.send({t:'edit',x:x+(world.ox||0),y,z:z+(world.oz||0),id,dim:world.dim});if(id===AIR)portalFrameBroken(x,y,z,old,dimSet)} /* 0.58: predicao do convidado apaga portal junto */
/* 0.126: edit de SCRIPT do convidado (World Builder etc) vai em LOTE.
   Antes cada bloco era um 'edit' solto e o host cortava em 20/s e
   distancia 10 do jogador: forma do convidado chegava picotada e o
   fix() apagava o resto na tela dele (bugado em multiplayer). */
let _bulkQ=[],_bulkT=0;
function editBulk(x,y,z,id){if(!world)return;
 if(world.host){if(inb(x,y,z))setBlock(x,y,z,id);
  else if(world.inf){record(x+(world.ox||0),y,z+(world.oz||0),id,AIR);
   netBatch.push(x+(world.ox||0),y,z+(world.oz||0),id)}return}
 if(inb(x,y,z)){const old=world.blocks[idx(x,y,z)];
  world.blocks[idx(x,y,z)]=id;if(id&&y>(world.mY||0))world.mY=y;
  if(world.inf)record(x+(world.ox||0),y,z+(world.oz||0),id,old);
  lightEdit(x,y,z,old,id);markAround(x,z,1);markUrgent(x,z)}
 else if(world.inf)record(x+(world.ox||0),y,z+(world.oz||0),id,AIR);
 _bulkQ.push(x+(world.ox||0),y,z+(world.oz||0),id);
 if(_bulkQ.length>=4096)flushBulk();
 else if(!_bulkT)_bulkT=setTimeout(flushBulk,30)}
function flushBulk(){_bulkT=0;if(!_bulkQ.length)return;
 const l=_bulkQ;_bulkQ=[];Net.send({t:'bulk',l,dim:world?world.dim:'overworld'})}
function safeSpotAt(p){const ok=q=>!collides(q)&&isSolid(get(Math.floor(q[0]),Math.floor(q[1])-1,Math.floor(q[2])))&&!isLava(get(Math.floor(q[0]),Math.floor(q[1]),Math.floor(q[2])))&&!isLava(get(Math.floor(q[0]),Math.floor(q[1])+1,Math.floor(q[2])));
 if(ok(p))return p;
 for(let r=1;r<=12;r++)for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++){if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue;
  for(const dy of [0,1,-1,2,-2,3,-3,4,-4,6,-6,8,-8]){const q=[Math.floor(p[0])+dx+.5,Math.floor(p[1])+dy+.01,Math.floor(p[2])+dz+.5];if(q[1]<2||q[1]>H-4)continue;if(ok(q))return q}}
 return null}
function makePlatform(p){const cx=Math.max(2,Math.min(W-3,Math.floor(p[0]))),cz=Math.max(2,Math.min(D-3,Math.floor(p[2]))),cy=Math.max(3,Math.min(dimOf()!=='overworld'?112:H-5,Math.floor(p[1])));
 const plat=inEnd()?(ID.end_stone||ID.obsidian||BEDROCK):dimOf()==='nether'?(ID.obsidian||ID.netherrack||BEDROCK):(ID[dimDef().blocks.surface]||ID.obsidian||BEDROCK); /* 0.52: plataforma segura com bloco da dimensao */
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){dimSet(cx+dx,cy-1,cz+dz,plat);for(let dy=0;dy<3;dy++)dimSet(cx+dx,cy+dy,cz+dz,AIR)}
 return [cx+.5,cy+.01,cz+.5]}
let _waterTint=null;
function applyDimWater(){try{const c=dimDef().water.color||'#3f76e4';if(c===_waterTint)return;_waterTint=c;
  const T=TILE[11]||(TILE[11]={});T.tint=c;T.alpha=.72;if(typeof paintTile==='function')paintTile(11);
  if(typeof texDone==='function')texDone()}catch{}} /* 0.52: cor da agua por dimensao */
function setPortalLoadingBg(path){try{const el=$('#loadscr');if(!el)return;
  if(!path){el.style.background='';return}
  const src=typeof texSrc==='function'?texSrc(path):path;
  el.style.background=`url("${src}") center/64px repeat`}catch{}} /* 0.52: loading com textura do portal */
function switchDim(dim,opts={}){if(!world||!DIMS.includes(dim)||dim===world.dim)return false;if(me.ride)dismountMob();ensureDims(world); /* dimensao de plugin registrada com mundo aberto */
 settleFall();if(netBatch.length&&world.host){Net.broadcast({t:'sets',l:netBatch,dim:world.dim});netBatch=[]}
 const fromPos=global_(me.pos),fromDim=world.dim;captureDim();const st=applyDim(dim);
 let target=opts.target||st.pos||world.dimPos[dim]||null;
 if(!target){const dd=dimDef(dim);
  if(dim==='nether')target=[fromPos[0]/8,Math.max(36,Math.min(96,fromPos[1])),fromPos[2]/8];
  else if(dim==='end'||dd.voidIslands)target=world.inf?[.5,72,.5]:[40.5,72,40.5];
  else if(fromDim==='nether'&&dim==='overworld')target=[fromPos[0]*8,fromPos[1]+YOFF,fromPos[2]*8];
  else if(dim==='overworld')target=world.inf?spawnGlobal():[40.5,H-3,40.5];
  else target=[world.inf?fromPos[0]:40.5,dd.generation.baseHeight+(dd.template==='overworld'?YOFF:0)+8,world.inf?fromPos[2]:40.5]}
 if(world.inf){const _ox=world.ox||0,_oz=world.oz||0;world.ox=Math.floor(target[0]/16)*16-32;world.oz=Math.floor(target[2]/16)*16-32;shiftEnts(world.ox-_ox,world.oz-_oz);st.ox=world.ox;st.oz=world.oz;world.mY=0;fillWindow();st.ready=true}
 else if(!st.ready){st.blocks=generateDimension(dimDef(dim),mkGen(dimSeed(world.seed|0,dim),world.genV||1),world.flat|0);world.blocks=st.blocks;st.ready=true}
 chunks.forEach(freeChunk);dirtyClear();sandQ.clear();waterQ.clear();lavaQ.clear();mine.c=null;curChest=null;eatS=null;if(typeof stopEmote==='function')stopEmote();
 let lp=world.inf?local(target):target.slice();lp[1]=Math.max(2,Math.min(H-4,lp[1]));
 if(opts.portal||(!st.pos&&!world.dimPos[dim])){const gx=Math.max(1,Math.min(W-2,Math.floor(lp[0]))),gz=Math.max(1,Math.min(D-2,Math.floor(lp[2]))),
   yTop=Math.min(H-3,dimDef(dim).heightLimit+(dimDef(dim).template==='overworld'?YOFF:0),Math.floor(lp[1])+16); /* nao pousa no teto do Nether */
  for(let y=yTop;y>2;y--){const id=get(gx,y,gz);if(isSolid(id)&&!isSolid(get(gx,y+1,gz))&&!isSolid(get(gx,y+2,gz))&&!isLava(get(gx,y+1,gz))){lp=[gx+.5,y+1.01,gz+.5];break}}}
 if(!world.inf){lp[0]=Math.max(1.5,Math.min(W-1.5,lp[0]));lp[2]=Math.max(1.5,Math.min(D-1.5,lp[2]))}
 me.pos=opts.insidePortal?lp:(safeSpotAt(lp)||makePlatform(lp));me.vel=[0,0,0];me.peak=me.pos[1];me.sy=me.pos[1];if(opts.portal)ensureReturnPortal(opts.portalDef);applyDimWater();
 world.mY=0;computeLight();markAll();if(world.host)wakeWater();
 st.pos=global_(me.pos);world.dimPos[dim]=st.pos;
 if(world.host)Net.broadcast({t:'dim',id:profile.code,dim});else Net.send({t:'dim',dim});
 if((dirty.size>6||opts.forceLoad)&&!opts.quiet){LD={t0:performance.now(),n0:Math.max(1,nearDirty()),p:0,after:null};$('#ltitle').textContent='Carregando o mundo';$('#ltip').textContent='Entrando: '+dimName(dim)+'...';setPortalLoadingBg(opts.loadingBackground||null);$('#lfill').style.width='0%';$('#lpct').textContent='0%';go('loadscr')}
 saveWorld();return true}
const flatMap=m=>{const o=[];if(m)for(const [k,id] of m){const p=k.split(',');o.push(+p[0],+p[1],+p[2],isBtn(id)&&id>=BTN0+6?id-6:id)}return o};
const serDrops=(list,ox,oz)=>(list||[]).slice(0,150).map(d=>({id:d.id,n:d.n,p:[+(d.pos[0]+ox).toFixed(2),+d.pos[1].toFixed(2),+(d.pos[2]+oz).toFixed(2)],a:+d.age.toFixed(1),x:d.x}));
function deserDrops(arr,ox,oz){const out=[];for(const r of Array.isArray(arr)?arr.slice(0,150):[]){if(!r||!ALL.includes(r.id)||!Array.isArray(r.p)||!r.p.every(Number.isFinite))continue;const x=r.x&&typeof r.x==='object'?xOf(cleanStack({id:r.id,n:1,e:r.x.e,d:r.x.d})):undefined;out.push({did:EID++,id:r.id,n:Math.max(1,Math.min(9999,r.n|0)),pos:[r.p[0]-ox,r.p[1],r.p[2]-oz],vel:[0,0,0],age:Math.max(.5,+r.a||0),x:x||undefined})}return out}
/* 0.65: save guarda entidade (congelada ou nao) com estado, posicao global:
   mob tipo/vida/nome, TNT fusivel, bloco caindo, orbe, projetil e drop. */
const _r2=v=>+v.toFixed(2),_gp=(p,ox,oz)=>[_r2(p[0]+ox),_r2(p[1]),_r2(p[2]+oz)];
function serEnts(st){const ox=st.ox||0,oz=st.oz||0;return {
 mobs:(st.mobs||[]).filter(m=>m.hp>0&&MOBS[m.type]).slice(0,90).map(m=>({t:m.type,p:_gp(m.pos,ox,oz),v:(m.vel||[0,0,0]).map(_r2),yaw:_r2(m.yaw||0),hp:_r2(m.hp),burn:_r2(m.burn||0),...(mobState(m)||{})})), /* 0.66: age/owner/sitting/saddled/leashed/wool/color/name/breedCd */
 orbs:(st.orbs||[]).slice(0,120).map(o=>({p:_gp(o.pos,ox,oz),v:(o.vel||[0,0,0]).map(_r2),n:o.v,a:_r2(o.age||0)})),
 fall:(st.fall||[]).filter(f=>!f.vis&&ALL.includes(f.id)).slice(0,200).map(f=>({id:f.id,gx:_r2(f.gx),y:_r2(f.y),gz:_r2(f.gz),vy:_r2(f.vy||0)})),
 tnts:(st.tnts||[]).slice(0,64).map(t=>({p:_gp(t.pos,ox,oz),fuse:_r2(t.fuse),vy:_r2(t.vy||0)})),
 projs:(st.projs||[]).slice(0,64).map(p=>({p:_gp(p.pos,ox,oz),v:p.vel.map(_r2),dmg:p.dmg,life:_r2(p.life)})),
 dr:serDrops(st.drops,ox,oz)}}
function deserEnts(st,data){const ox=st.ox||0,oz=st.oz||0,okp=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite),lp=p=>[p[0]-ox,p[1],p[2]-oz];
 if(!data||typeof data!=='object')return;
 st.mobs=(Array.isArray(data.mobs)?data.mobs.slice(0,90):[]).filter(r=>r&&MOBS[r.t]&&okp(r.p)).map(r=>applyMobState({mid:Math.random()*1e9|0,type:r.t,pos:lp(r.p),vel:okp(r.v)?r.v.slice():[0,0,0],yaw:+r.yaw||0,hp:Math.max(.5,+r.hp||MOBS[r.t].hp),ph:0,wt:0,dir:[0,0],cd:0,ht:0,kx:0,kz:0,burn:+r.burn||0,age:0,wool:true,airT:15},r)); /* 0.66: estado do mob volta do save */
 st.orbs=(Array.isArray(data.orbs)?data.orbs.slice(0,120):[]).filter(r=>r&&okp(r.p)&&+r.n>0).map(r=>({oid:EID++,pos:lp(r.p),vel:okp(r.v)?r.v.slice():[0,0,0],v:+r.n,age:Math.max(0,+r.a||0)}));
 st.fall=(Array.isArray(data.fall)?data.fall.slice(0,200):[]).filter(r=>r&&ALL.includes(r.id)&&[r.gx,r.y,r.gz].every(Number.isFinite)).map(r=>({id:r.id,gx:r.gx,y:r.y,gz:r.gz,vy:+r.vy||0}));
 st.tnts=(Array.isArray(data.tnts)?data.tnts.slice(0,64):[]).filter(r=>r&&okp(r.p)).map(r=>({pos:lp(r.p),vy:+r.vy||0,fuse:Math.max(.05,+r.fuse||4)}));
 st.projs=(Array.isArray(data.projs)?data.projs.slice(0,64):[]).filter(r=>r&&okp(r.p)&&okp(r.v)).map(r=>({pos:lp(r.p),vel:r.v.slice(),dmg:+r.dmg||3,life:Math.max(.1,+r.life||3),src:null,tid:null}));
 if(Array.isArray(data.dr))st.drops=deserDrops(data.dr,ox,oz)}
function dimSave(st){const base={chests:st.chests||{},furn:st.furn||{},cmd:st.cmd||{},str:st.str||{},pos:st.pos||null,dr:serDrops(st.drops,st.ox||0,st.oz||0),ents:serEnts(st)};
 return world.inf?{...base,ox:st.ox||0,oz:st.oz||0,edits:flatMap(st.edits),flow:flatMap(st.flow)}:{...base,blocks:pack(st.blocks)}}
function dimLoad(dim,data,inf){const st=dimStateNew(dim);if(!data)return st;st.chests=data.chests||{};st.furn=data.furn||{};st.cmd=data.cmd||{};st.str=data.str||{};st.pos=Array.isArray(data.pos)?data.pos:null;
 if(inf){st.ox=data.ox||0;st.oz=data.oz||0;st.edits=loadEdits(data.edits);st.flow=loadEdits(data.flow);st.ready=true}
 else if(data.blocks){st.blocks=unpack(data.blocks);st.ready=true}
 st.drops=deserDrops(data.dr,st.ox,st.oz);deserEnts(st,data.ents);st._fromSave=true;return st}
const shiftKeyY=(o,dy)=>{const out={};for(const k in o||{}){const p=k.split(',');if(p.length===3&&p.every(v=>/^-?\d+$/.test(v)))out[p[0]+','+(+p[1]+dy)+','+p[2]]=o[k];else out[k]=o[k]}return out};
const shiftEditsY=(a,dy)=>{const o=Array.isArray(a)?a.slice():[];for(let i=1;i<o.length;i+=4)o[i]+=dy;return o};
const shiftPosY=(p,dy)=>Array.isArray(p)?[p[0],p[1]+dy,p[2]]:p;
function unpackOld(str){const big=String(str||'').startsWith('U2:'),s=atob(big?String(str).slice(3):str||''),st=big?4:3;let total=0;for(let i=0;i+st-1<s.length;i+=st)total+=s.charCodeAt(i+st-2)|s.charCodeAt(i+st-1)<<8;const b=new Uint16Array(total);let p=0;for(let i=0;i+st-1<s.length&&p<total;i+=st){const v=big?s.charCodeAt(i)|s.charCodeAt(i+1)<<8:s.charCodeAt(i),n=s.charCodeAt(i+st-2)|s.charCodeAt(i+st-1)<<8;b.fill(v,p,p+n);p+=n}return b}
function migrateFiniteBlocks(str,seed){const old=unpackOld(str);if(old.length>=N)return old.length===N?old:old.slice(0,N);
 const b=new Uint16Array(N),g=mkGen(seed|0,1),grid=typeof makeDeepGrid==='function'?makeDeepGrid(g,0,0):null;
 for(let z=0;z<D;z++)for(let x=0;x<W;x++)genDeepCol(g,b,x,z,x,z,false,grid);
 for(let y=0;y<96;y++)for(let z=0;z<D;z++){const src=z*W+W*D*y,dst=z*W+W*D*(y+YOFF);b.set(old.subarray(src,src+W),dst)}
 const DSL=ID.deepslate||0;for(let y=YOFF;y<YOFF+5;y++)for(let i=0;i<W*D;i++){const k=y*W*D+i;if(b[k]===BEDROCK)b[k]=DSL}
 return b}

function saveWorld(){if(!world||world.teste)return; /* 0.73: mundo de teste nunca salva por cima dos mundos dele */saveDirty=false;settleFall();ensureDims(world);captureDim();
 if(world.server){const ow=world.dims.overworld,ne=world.dims.nether,en=world.dims.end;
  const dimsAll={};for(const d of DIMS)if(!['overworld','nether','end'].includes(d)&&world.dims[d]&&(world.dims[d].ready||world.dims[d].edits.size))dimsAll[d]={edits:flatMap(world.dims[d].edits),flow:flatMap(world.dims[d].flow),chests:world.dims[d].chests||{}};
  store.set('starcatS'+world.server,{v:2,gen:world.genV||1,edits:flatMap(ow.edits),flow:flatMap(ow.flow),chests:ow.chests||{},nether:{edits:flatMap(ne.edits),flow:flatMap(ne.flow),chests:ne.chests||{}},end:{edits:flatMap(en.edits),flow:flatMap(en.flow),chests:en.chests||{}},dimsAll}); /* 0.52: custom no servidor sem mudar formato antigo */
  store.set('starcatMe',{v:2,pos:global_(me.pos).map(v=>+v.toFixed(2)),dim:world.dim,dimPos:world.dimPos,yaw:me.yaw,pitch:me.pitch,inv,arm,off,hp:me.hp,food:me.food,xp:me.xp,furn:world.furn||{}});return}
 if(!world.host){if(world.guestCode)store.set('guest'+world.guestCode,{pos:global_(me.pos).map(v=>+v.toFixed(2)),dim:world.dim,dimPos:world.dimPos,yaw:me.yaw,pitch:me.pitch,inv,arm,off,hp:me.hp,food:me.food,xp:me.xp});return}
 const dimsSave={...(world._rawDims||{})};for(const d of DIMS)if(d!==world.dim&&world.dims[d].ready)dimsSave[d]=dimSave(world.dims[d]); /* 0.52: dimensao de plugin ausente nao some do save */
 if(!store.set('world'+world.slot,{v:2,gen:world.genV||1,seed:world.seed|0,dim:world.dim,dimPos:world.dimPos,dims:dimsSave,flat:world.flat|0,wid:world.wid,name:world.name,time:world.time,days:world.days,weather:world.weather|0,wxT:world.wxT,date:Date.now(),pos:me.pos,yaw:me.yaw,pitch:me.pitch,ws:world.ws,fly:me.fly,survival:!!world.survival,o:world.o,mods:world.mods||[],inv,arm,off,dr:serDrops(drops,world.ox||0,world.oz||0),ents:serEnts(world.dims[world.dim]),chests:world.chests||{},furn:world.furn||{},cmd:world.cmd||{},str:world.str||{},lib:world.lib||{},hp:me.hp,food:me.food,xp:me.xp,script:world.scriptData||null,difficulty:world.difficulty||'normal',...(world.inf?{inf:1,ox:world.ox,oz:world.oz,edits:flatMap(world.edits),flow:flatMap(world.flow)}:{blocks:pack(world.blocks)})}))toast('Não consegui salvar o mundo (sem espaço)')}
window.presenceWorldInfo=()=>{try{return world&&world.host&&world.open&&!world.server?{name:String(world.name||'Mundo').slice(0,30),mode:world.survival?'Sobrevivência':'Criativo',open:true}:null}catch{return null}}; /* 0.124: mundo atual publicado na presenca (aba Mundos do amigo) */
function enterWorld(w,gpos){if(window.HotTex&&!w.teste)HotTex.schedule('mundo'); /* 0.91: textura nova ao criar/entrar, sem lag */me.ride=null;world=w;ensureDims(w);applyDim(w.dim);chunks.forEach(freeChunk);dirtyClear();sandQ.clear();waterQ.clear();lavaQ.clear();netBatch=[];parts.length=0;
 let p=gpos;if(w.inf){const g=gpos&&gpos.every(Number.isFinite)?gpos:(w.dim==='nether'?[0.5,64,0.5]:w.dim==='end'||dimDef(w.dim).voidIslands?[0.5,72,0.5]:w.dim==='overworld'?spawnGlobal():[0.5,dimDef(w.dim).generation.baseHeight+(dimDef(w.dim).template==='overworld'?YOFF:0)+8,0.5]);const _ox=w.ox||0,_oz=w.oz||0;w.ox=Math.floor(g[0]/16)*16-32;w.oz=Math.floor(g[2]/16)*16-32;shiftEnts(w.ox-_ox,w.oz-_oz); /* 0.65: entidade guardada fica no chunk dela */w.dims[w.dim].ox=w.ox;w.dims[w.dim].oz=w.oz;w.mY=0;fillWindow();w.dims[w.dim].ready=true;p=[g[0]-w.ox,g[1],g[2]-w.oz]}
 else if(!w.dims[w.dim].ready){w.dims[w.dim].blocks=generateDimension(dimDef(w.dim),mkGen(dimSeed(w.seed|0,w.dim),w.genV||1),!!w.flat);w.blocks=w.dims[w.dim].blocks;w.dims[w.dim].ready=true}
 w.mY=0;computeLight();markAll();applyDimWater();if(p)placeAt(p);else me.pos=findSpawn();
 if(collides(me.pos)||isLava(get(Math.floor(me.pos[0]),Math.floor(me.pos[1]),Math.floor(me.pos[2]))))me.pos=safeSpotAt(me.pos)||findSpawn();
 if(w.migrated)setTimeout(()=>toast('Mundo atualizado: profundidade nova até y=-64 e dimensão Nether (/dimension nether @s)'),600);
 if(Number.isFinite(w.yaw)){me.yaw=w.yaw;me.pitch=Math.max(-1.5,Math.min(1.5,+w.pitch||0))}me.body=me.yaw;me.turning=false;me.crouch=0;me.vel=[0,0,0];me.fly=!!w.fly;me.cam=0;me.hy=me.yaw;wantThumb=!w.server&&!w.teste;initSurv(w);renderHotbar();achEnter(w);me._deadEv=false;if(typeof MCUI!=='undefined'){MCUI.worldEntered();MCUI.emit('playerSpawn',{})}; /* 0.67: evento do script */const after=!w.teste&&touchOn()&&!cfg.chosen?'controls':null; /* 0.73: teste abre direto no mundo, sem tela de controle */
 try{window.Online&&Online.publishPresence&&Online.publishPresence()}catch{} /* 0.124: entrou no mundo, presenca publica na hora */
 const pl=pendingLoad;pendingLoad=null; /* 0.82: relogio comecou no clique, sem delay */
 if(dirty.size>6||pl){LD={t0:pl?pl.t0:performance.now(),minMs:pl?pl.minMs:250,maxMs:pl?pl.maxMs:15000,n0:Math.max(1,nearDirty()),p:0,after};const T=['Dica: segure o botão para quebrar blocos','Dica: sprint dentro da água faz você nadar','Dica: o oxigênio acaba depois de 15 segundos debaixo d\'água','Dica: orbs de XP vêm de minérios e mobs','Dica: amigos veem mobs, itens e orbs do mundo do dono'];$('#ltitle').textContent='Gerando o mundo';$('#ltip').textContent=T[Math.random()*T.length|0];$('#lfill').style.width='0%';$('#lpct').textContent='0%';go('loadscr')}else go(after)}
let LD=null,pendingLoad=null;
/* 0.82: mostra a tela de carregamento NA HORA do clique (sem delay pra
   aparecer) e guarda o relogio + tempo minimo/maximo dela. Se ja tem um
   loading pedido (criar mundo -> abrir mundo), mantem o relogio original. */
function showLoad(minMs=250,maxMs=15000){
 if(!(pendingLoad&&performance.now()-pendingLoad.t0<pendingLoad.maxMs))
  pendingLoad={t0:performance.now(),minMs,maxMs};
 try{$('#lfill').style.width='0%';$('#lpct').textContent='0%'}catch{}
 go('loadscr');return pendingLoad}
function nearLeft(){const cx=Math.floor(me.pos[0]/16),cz=Math.floor(me.pos[2]/16);let n=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=(cx+a)+','+(cz+b);if(dirty.has(k)||MP.inflight.has(k))n++}return n+MP.q.length}
function nearDirty(){const cx=Math.floor(me.pos[0]/16),cz=Math.floor(me.pos[2]/16);let n=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=(cx+a)+','+(cz+b);if(dirty.has(k)||MP.inflight.has(k))n++}return n} /* 0.58: progresso pelos chunks perto (fila longe nao trava a barra em 0%) */
function loadTick(){if(!LD)return;const el=performance.now()-LD.t0,minMs=LD.minMs??250,maxMs=LD.maxMs??15000;
 if(screen!=='loadscr'){LD=null;pendingLoad=null;setPortalLoadingBg(null);return}
 let left=0,p;
 if(LD.timeOnly)p=Math.min(1,el/Math.max(1,minMs)); /* 0.82: salvar e sair, so tempo */
 else{left=nearLeft();
  if(LD.n0===undefined)LD.n0=Math.max(1,nearDirty());
  p=Math.max(0,Math.min(1,1-nearDirty()/Math.max(1,LD.n0)));
  if(left===0)p=1;
  p=Math.min(p,Math.min(1,el/Math.max(1,minMs)))} /* barra acompanha o tempo minimo, nao enche antes */
 LD.p=Math.max(LD.p||0,p); /* monotônico: nunca volta nem fica parado em 0% com chunk pronto */
 $('#lfill').style.width=(LD.p*100|0)+'%';$('#lpct').textContent=(LD.p*100|0)+'%';
 /* 0.82: sai no minimo se ja carregou, e no maximo de qualquer jeito */
 if((left===0&&el>=minMs)||el>=maxMs){const a=LD.after;LD=null;pendingLoad=null;setPortalLoadingBg(null);if(typeof a==='function')a();else go(a)}}
/* nunca trava: se o sistema de plugins falhar, segue com os dados base */
const modsFor=l=>{let p;try{p=typeof useMods==='function'?useMods(l):dataReady}catch(e){p=dataReady}return Promise.resolve(p).catch(e=>console.error(e))};
const dataOk=()=>ALL.length>0||(toast('Os dados do jogo não carregaram (blocks/blocks.json). Abra por um servidor e confira as pastas.'),false);
function openWorld(slot){const s=store.get('world'+slot);if(!s)return;
 showLoad(); /* 0.82: clicou no mundo, carregamento aparece na hora, sem delay */
 modsFor(s&&s.mods).then(()=>{if(dataOk())requestAnimationFrame(()=>setTimeout(()=>openWorld0(slot),0));else{pendingLoad=null;go('worlds')}})
 .catch(e=>{console.error(e);pendingLoad=null;go('worlds');toast('Erro ao abrir o mundo: '+(e&&e.message||e))})}
function openWorld0(slot){const s=store.get('world'+slot);if(!s)return;Net.leave();
 const seed=Number.isInteger(s.seed)?s.seed:seedHash(s.wid||(slot+'-'+s.name));
 let dims,dim='overworld',dimPos={},migrated=false,ws=s.ws,dr=s.dr,rawDims=null;
 if(s.v>=2){dim=DIMS.includes(s.dim)?s.dim:'overworld';dimPos=s.dimPos||{};
  const cur=dimLoad(dim,{blocks:s.blocks,edits:s.edits,flow:s.flow,ox:s.ox,oz:s.oz,chests:s.chests,furn:s.furn,cmd:s.cmd,str:s.str,pos:dimPos[dim]||null,dr:[],ents:s.ents},!!s.inf);if(s.ents)dr=[]; /* 0.65: drops vem dentro de ents, sem duplicar */
  dims={[dim]:cur};for(const d of DIMS)if(d!==dim)dims[d]=dimLoad(d,(s.dims&&s.dims[d])||(d==='nether'||dim==='nether'?s.other:null),!!s.inf);
  if(s.dims)for(const k of Object.keys(s.dims))if(!DIMS.includes(k))(rawDims=rawDims||{})[k]=s.dims[k]}
 else{migrated=true;const gpos=s.pos?(s.inf?[s.pos[0]+(s.ox||0),s.pos[1],s.pos[2]+(s.oz||0)]:s.pos.slice()):null;
  dimPos={overworld:gpos?shiftPosY(gpos,YOFF):null};ws=shiftPosY(ws,YOFF);
  dr=Array.isArray(dr)?dr.map(r=>r&&Array.isArray(r.p)?{...r,p:shiftPosY(r.p,YOFF)}:r):dr;
  const cur=dimStateNew('overworld');cur.chests=shiftKeyY(s.chests,YOFF);cur.furn=shiftKeyY(s.furn,YOFF);cur.cmd=shiftKeyY(s.cmd,YOFF);cur.str=shiftKeyY(s.str,YOFF);cur.pos=dimPos.overworld;cur._fromSave=true;cur.ready=true;
  if(s.inf){cur.ox=s.ox||0;cur.oz=s.oz||0;cur.edits=loadEdits(shiftEditsY(s.edits,YOFF));cur.flow=new Map()}
  else cur.blocks=migrateFiniteBlocks(s.blocks,seed);
  dims={overworld:cur,nether:dimStateNew('nether'),end:dimStateNew('end')}}
 const cur=dims[dim];
 const w={wid:s.wid||(slot+'-'+seed+'-'+s.name),seed,genV:s.gen>=2?2:1,dim,dimPos,dims,_rawDims:rawDims,migrated,yaw:s.yaw,pitch:s.pitch,ws,slot,name:s.name,time:s.time||0,days:s.days||0,weather:s.weather|0,wxT:s.wxT,fly:s.fly,host:true,open:true,survival:!!s.survival,o:s.o,mods:Array.isArray(s.mods)?s.mods.filter(u=>typeof Minipack!=='undefined'&&Minipack.has(u)):[],inv:s.inv,arm:s.arm,off:s.off,dr,lib:s.lib||{},hp:s.hp,food:s.food,xp:s.xp,scriptData:s.script||null,difficulty:s.difficulty||'normal',blocks:cur.blocks,edits:cur.edits,flow:cur.flow,ox:cur.ox,oz:cur.oz,chests:cur.chests,furn:cur.furn,cmd:cur.cmd,str:cur.str,flat:s.flat|0,...(s.inf?{inf:true}:{})};
 enterWorld(w,dimPos[dim]||null);wakeWater();Net.start()}
function createWorld(...a){showLoad(6000,8000); /* 0.82: criar mundo, loading minimo 6s maximo 8s */
 modsFor(a[7]).then(()=>{if(dataOk())requestAnimationFrame(()=>setTimeout(()=>createWorld0(...a),0));else{pendingLoad=null;go('create')}})
 .catch(e=>{console.error(e);pendingLoad=null;go('create');toast('Erro ao criar o mundo: '+(e&&e.message||e))})}
function createWorld0(slot,name,flat,sv,inf,sd,o,mods){mods=Array.isArray(mods)&&typeof Minipack!=='undefined'?mods.filter(u=>Minipack.has(u)).slice(0,20):[];let seed=crypto.getRandomValues(new Uint32Array(1))[0]|0;sd=(sd||'').trim();if(sd){if(/^-?\d{1,9}$/.test(sd))seed=+sd|0;else{let h=2166136261;for(const ch of sd){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}seed=h|0}}const wid='w'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);const ok=store.set('world'+slot,(inf||flat)?{v:2,gen:2,wid,name,time:0,survival:!!sv,o,mods,inf:1,flat:flat?2:0,seed,dim:'overworld',dimPos:{},dims:{},ox:-40,oz:-40,edits:[],flow:[],date:Date.now()}:{v:2,gen:2,wid,name,time:0,survival:!!sv,o,mods,seed,dim:'overworld',dimPos:{},dims:{},date:Date.now(),blocks:pack(generate(seed,false,2))}); /* 0.29: plano infinito */if(!ok){pendingLoad=null;go('create');toast('Sem espaço para criar o mundo');return}
 try{localStorage.removeItem('cubo.thumb'+slot)}catch{}openWorld(slot)}
function setCreateDef(){const sv=!!$('#wmode').value;$('#o_cheats').classList.toggle('on',!sv);['coords','days','cycle','mobs'].forEach(k=>$('#o_'+k).classList.add('on'))}
['cheats','coords','days','cycle','mobs'].forEach(k=>$('#o_'+k).onclick=e=>e.currentTarget.classList.toggle('on'));$('#wmode').onchange=()=>$('#o_cheats').classList.toggle('on',!$('#wmode').value);
const MAXW=5;
/* 0.139: sem conta, tentar criar mundo abre a tela de conta (aba Criar conta)
   com aviso, em vez de criar. Com conta (uid salvo ou logado) segue normal.
   Mundos que ja existem continuam abrindo sem conta. */
function requireAccountForCreate(){if(profile.uid||(window.Online&&Online.user))return true;
 if(window.Online&&Online.openCreateAccount)Online.openCreateAccount('worlds');
 else{toast('Crie uma conta para criar um mundo');go('auth')}return false}
function renderWorlds(){const l=$('#worldlist');l.textContent='';let free=-1,count=0;
 for(let s=0;s<MAXW;s++){const w=store.get('world'+s);if(!w){if(free<0)free=s;continue}count++;
  const c=document.createElement('div');c.className='world';c.title='Jogar neste mundo';c.innerHTML='<div class="thumb"><span class="badge">Mundo local</span><span class="wmode"></span></div><div class="meta"><div><div></div><small></small></div><button class="edit" title="Editar mundo">\u270e Editar</button></div>';
  const th=store.get('thumb'+s);if(typeof th==='string'&&th.startsWith('data:image/jpeg'))c.firstChild.style.backgroundImage=`url(${th})`;
  c.querySelector('.meta div div').textContent=w.name;c.querySelector('.wmode').textContent=w.survival?'Sobreviv\u00eancia':'Criativo';
  c.querySelector('small').textContent='Mundo de '+profile.nick+(w.date?' \u00b7 '+new Date(w.date).toLocaleDateString('pt-BR'):'');
  c.onclick=()=>openWorld(s);c.querySelector('.edit').onclick=e=>{e.stopPropagation();editWorld(s)};l.appendChild(c)}
 /* 0.124: mundo do amigo jogando agora vira card igual aos locais, selo
    Multiplayer amarelo; clicar entra (join existente). Fonte: presenca
    Firebase (Online.friendWorlds) + pong do Peer, sem repetir amigo. */
 const fw=new Map();
 try{if(window.Online&&Online.friendWorlds)for(const x of Online.friendWorlds())fw.set(x.code,x)}catch{}
 for(const f of profile.friends){const st=Net.status[f.code]||'';if(st.startsWith('no mundo ')&&!fw.has(f.code))fw.set(f.code,{code:f.code,nick:f.name,name:st.slice(9),mode:f.worldMode||''})}
 for(const x of fw.values()){if(x.code===profile.code)continue;count++;
  const c=document.createElement('div');c.className='world friendworld';c.title='Entrar no mundo de '+x.nick;
  c.innerHTML='<div class="thumb"><span class="badge multi">Multiplayer</span><span class="wmode"></span></div><div class="meta"><div><div></div><small></small></div><button class="edit" title="Entrar">Entrar</button></div>';
  c.querySelector('.meta div div').textContent=x.name||'Mundo';
  c.querySelector('.wmode').textContent=x.mode||'';
  c.querySelector('small').textContent='Mundo de '+x.nick+' \u00b7 toque para entrar';
  c.onclick=()=>Net.join(x.code);l.appendChild(c)}
 if(!count)l.innerHTML='<div class="socempty">Nenhum mundo ainda. Toque em Criar novo mundo.</div>';
 const tw=$('#wtabw');if(tw)tw.textContent='\u25a6 Mundos ('+count+')';
 const b=$('#newworld');b.disabled=free<0;b.textContent=free<0?`Limite de ${MAXW} mundos atingido`:'Criar novo mundo';
 b.onclick=()=>{if(!requireAccountForCreate())return;$('#wname').value='Mundo '+(free+1);$('#wseed').value='';setCreateDef();try{Minipack.ready.then(()=>{createMods=modPicker($('#o_mods'),[]) /* 0.138: nenhum pre-ativado, ele escolhe no mundo */})}catch(er){createMods=()=>[]};go('create')};$('#docreate').onclick=()=>{if(!requireAccountForCreate())return;createWorld(free,$('#wname').value.trim()||'Mundo',$('#wtype').value==='1',!!$('#wmode').value,$('#wtype').value==='inf',$('#wseed').value,Object.fromEntries(['cheats','coords','days','cycle','mobs'].map(k=>[k,$('#o_'+k).classList.contains('on')])),createMods())};updateSocialCount()}
let createMods=()=>[];
$('#doimport').onclick=()=>toast('Importar: em breve');
/* editar mundo (✎): nome e plugins */
let editSlot=-1;function editWorld(slot){editSlot=slot;weTab(0);const del=$('#wedel');if(del){delete del.dataset.sure;del.textContent='Excluir mundo'}const s=store.get('world'+slot);if(!s)return;Minipack.ready.then(()=>{$('#wename').value=s.name||'Mundo';const get=modPicker($('#wemods'),s.mods||[]);$('#wemode').value=s.survival?'1':'';const o0=s.o||{};for(const k of ['cheats','coords','days','cycle','mobs'])$('#we_'+k).classList.toggle('on',o0[k]!==undefined?!!o0[k]:k!=='cheats');$('#weinfo').textContent='Seed: '+(s.seed??s.ws??'?');
 $('#wesave').onclick=()=>{const w=store.get('world'+slot);if(!w)return go('worlds');w.name=$('#wename').value.trim().slice(0,20)||'Mundo';w.mods=get();w.survival=!!$('#wemode').value;w.o=Object.assign({},w.o,Object.fromEntries(['cheats','coords','days','cycle','mobs'].map(k=>[k,$('#we_'+k).classList.contains('on')])));if(!store.set('world'+slot,w))toast('Sem espaço para salvar');renderWorlds();go('worlds')};go('wedit')})}
{const del=$('#wedel');if(del)del.onclick=()=>{if(editSlot<0)return;if(del.dataset.sure){try{localStorage.removeItem('cubo.world'+editSlot);localStorage.removeItem('cubo.thumb'+editSlot)}catch{}delete del.dataset.sure;del.textContent='Excluir mundo';editSlot=-1;renderWorlds();go('worlds');toast('Mundo apagado')}else{del.dataset.sure=1;del.textContent='Confirmar apagar? Toque de novo'}}} 
['cheats','coords','days','cycle','mobs'].forEach(k=>$('#we_'+k).onclick=e=>e.currentTarget.classList.toggle('on'));
function weTab(i){$$('#wetabs [data-wetab]').forEach(b=>b.classList.toggle('sel',+b.dataset.wetab===i));$$('#webody [data-wesec]').forEach(x=>x.hidden=+x.dataset.wesec!==i)} /* 0.30: editar mundo fullscreen com abas laterais igual configuracoes */
$$('#wetabs [data-wetab]').forEach(b=>b.onclick=()=>weTab(+b.dataset.wetab));
let wantThumb=false;
function takeThumb(){const t=document.createElement('canvas');t.width=256;t.height=144;const h=Math.min(cv.height,cv.width*9/16),w=h*16/9;
 t.getContext('2d').drawImage(cv,(cv.width-w)/2,(cv.height-h)/2,w,h,0,0,256,144);store.set('thumb'+world.slot,t.toDataURL('image/jpeg',.6))}
function quitWorld(comLoading){const sair=()=>{me.ride=null;setTimeout(()=>{try{window.Online&&Online.publishPresence&&Online.publishPresence()}catch{}},50); /* 0.124: saiu do mundo, presenca limpa na hora */mobTagPool.length=0;stopGlide();portalTrans=null;portalCd=0;saveWorld();mcA('playerLeave',{});parts.length=0;rocketFx.length=0;projs.length=0;bossHide();Net.leave();world=null;$('#tags').textContent='';$('#chatlog').textContent=''};
 if(!comLoading){sair();go('title');return}
 /* 0.85: Salvar e sair mostra loading de 1,5s (salva de verdade logo
    apos a tela pintar, a barra acompanha o tempo) */
 if(LD&&LD.timeOnly)return;
 const pl=showLoad(1500,1500);
 LD={t0:pl.t0,minMs:1500,maxMs:1500,p:0,timeOnly:true,after:()=>go('title')};
 requestAnimationFrame(()=>setTimeout(sair,0))}

/* ---------- rede (P2P: o dono do mundo é o hospedeiro) ---------- */
const PREFIX='cubolandia2-',SERVER_SEED=0x57a7ca7,ROOM_MAX=40,ROOMS=1;
const APPV='2027-01-01-0.141';let REMAP=null;const buildRemap=ids=>{if(!ids||typeof ids!=='object')return null;const m={};for(const slug in ids){const mine=ID[slug];if(mine&&ids[slug]!==mine)m[ids[slug]]=mine}return Object.keys(m).length?m:null};const rmap=(m,id)=>m&&m[id]?m[id]:id;
const helloMsg=()=>({t:'join',v:APPV,ids:ID,name:profile.nick,skin:profile.skin,cape:profile.cape,slim:profile.slim});
const savedG=()=>{const m=store.get('starcatMe',{});return Array.isArray(m.pos)&&m.pos.length===3&&m.pos.every(Number.isFinite)?(m.v>=2?m.pos:shiftPosY(m.pos,YOFF)):null};
const serverWorld=(n,data,host)=>{data=data||{};const meS=store.get('starcatMe',{}),old=!data.v&&host;
 const dim=DIMS.includes(meS.dim)?meS.dim:'overworld',dimPos=meS.dimPos||(savedG()?{overworld:savedG()}:{});if(!dimPos[dim]&&savedG())dimPos[dim]=savedG();
 const mk=(d,ed,fl,ch)=>{const st=dimStateNew(d);st.edits=loadEdits(old?shiftEditsY(ed,YOFF):ed);st.flow=loadEdits(fl);st.chests=cleanChests(old?shiftKeyY(ch,YOFF):ch);st.ready=true;st._fromSave=true;st.pos=dimPos[d]||null;return st};
 const dims={overworld:mk('overworld',data.dimsEdits?data.dimsEdits.overworld:data.edits,data.dimsFlow?data.dimsFlow.overworld:data.flow,data.dimsChests?data.dimsChests.overworld:data.chests),
  nether:mk('nether',data.dimsEdits?data.dimsEdits.nether:data.nether&&data.nether.edits,data.dimsFlow?data.dimsFlow.nether:data.nether&&data.nether.flow,data.dimsChests?data.dimsChests.nether:data.nether&&data.nether.chests),
  end:mk('end',data.dimsEdits?data.dimsEdits.end:data.end&&data.end.edits,data.dimsFlow?data.dimsFlow.end:data.end&&data.end.flow,data.dimsChests?data.dimsChests.end:data.end&&data.end.chests)};
 for(const d of DIMS)if(!dims[d]){const dd=data.dimsAll&&data.dimsAll[d];dims[d]=mk(d,dd&&dd.edits,dd&&dd.flow,dd&&dd.chests)}
 const cur=dims[dim];
 return {...meS,dim,dimPos,dims,chests:cur.chests,name:'StarCat MC',server:n,inf:true,seed:SERVER_SEED,genV:data.gen>=2?2:1,blocks:cur.blocks,edits:cur.edits,flow:cur.flow,ox:0,oz:0,time:0,days:0,host,open:true,survival:true}};
const cleanSlots=a=>Array.from({length:27},(_,i)=>{const x=Array.isArray(a)&&a[i];return x&&ALL.includes(x.id)&&x.n>0?cleanStack(x):null});
const cleanChests=o=>Object.fromEntries(Object.entries(o||{}).slice(0,500).map(([k,a])=>[k,cleanSlots(a)]));
const Net={srv:0,room:null,lastHost:0,peer:null,peerCode:null,state:'off',conns:new Map(),host:null,players:new Map(),invited:new Set(),status:{},statusOk:{},statusFail:{},loading:null,
 /* 0.124 Social sem oscilar: online confirmado segura 90s; offline so
    depois de 2 falhas seguidas fora da graca. Status igual nao re-renderiza. */
 setStatus(code,st,confirmed){const cur=this.status[code];const eraOn=cur==='online'||String(cur||'').startsWith('no mundo');
  if(st==='online'||String(st).startsWith('no mundo')){this.statusOk[code]=Date.now();this.statusFail[code]=0}
  else if(st==='offline'&&eraOn&&!confirmed){this.statusFail[code]=(this.statusFail[code]||0)+1;
   if(Date.now()-(this.statusOk[code]||0)<90000||this.statusFail[code]<2)return false}
  if(cur===st)return false;this.status[code]=st;return true},
 setState(s){this.state=s;$('#netstate').textContent={off:'Offline',on:'● Online — convites chegam enquanto o jogo estiver aberto',wait:'Conectando...',err:'Sem conexão. Verifique a internet.',dup:'Este código já está aberto em outra aba.'}[s]},
 lib(){if(window.Peer)return Promise.resolve();return this.loading=this.loading||new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';s.onload=res;s.onerror=()=>{this.loading=null;s.remove();rej()};document.head.appendChild(s)})},
 async start(){/* se o código da conta (Firebase) chegou depois do Peer abrir com o código local antigo, reabre com o código certo — senão convite/ping pro código exibido cai no vazio e o amigo parece offline */
  if(this.peer&&!this.peer.destroyed&&this.peerCode!==profile.code&&!world){try{this.peer.destroy()}catch{}this.peer=null;this.peerCode=null}
  if(this.peer&&!this.peer.destroyed)return this.ready;this.setState('wait');
  try{await this.lib()}catch{this.setState('err');return false}
  if(this.peer&&!this.peer.destroyed)return this.ready;
  const p=this.peer=new Peer(PREFIX+profile.code);this.peerCode=profile.code;
  this.ready=new Promise(res=>{p.on('open',()=>{this.setState('on');res(true);this.pingFriends()});
   p.on('error',e=>{if(e.type==='peer-unavailable'){const c=String(e.message).split(PREFIX)[1];if(c&&c.startsWith('starcat-')){this.noPeer&&this.noPeer();return}if(c&&this.setStatus(c.slice(0,6),'offline'))renderFriends(); /* 0.124: peer-unavailable isolado nao derruba quem estava online */if(this.joining&&c&&c.startsWith(this.joining)){toast('Amigo está offline');this.leave()}return}
     this.setState(e.type==='unavailable-id'?'dup':'err');res(false);if(!p.open){p.destroy()}});
   p.on('disconnected',()=>{if(!p.destroyed)setTimeout(()=>{if(!p.destroyed&&p.disconnected)p.reconnect()},3000)})});
  p.on('connection',c=>this.incoming(c));return this.ready},
 codeOf:c=>c.peer.slice(PREFIX.length),
 nameOf(code){const f=profile.friends.find(f=>f.code===code);return f?f.name:code},
 async oneShot(code,msg,onReply){if(!await this.start())return;const c=this.peer.connect(PREFIX+code,{reliable:true});c.on('open',()=>c.send(msg));c.on('data',d=>{onReply&&onReply(d);c.close()});setTimeout(()=>c.close(),8000)},
 pingFriends(){for(const f of profile.friends){const gen=(f._pingGen=(f._pingGen||0)+1);let respondeu=false;
   if(!this.status[f.code])this.status[f.code]='...'; /* 0.124: nunca poe '...' por cima de online (era o piscar online/offline) */
   this.oneShot(f.code,{t:'ping'},d=>{if(d&&d.t==='pong'&&gen===f._pingGen){respondeu=true;const st=d.world?'no mundo '+String(d.world).slice(0,20):'online';const mudou=this.setStatus(f.code,st,true);if(d.mode)f.worldMode=String(d.mode).slice(0,20);if(d.name)f.name=cleanNick(d.name)||f.name;if(typeof d.av==='string'&&/^data:image\/png;base64,[A-Za-z0-9+\/=]{1,12000}$/.test(d.av))f.av=d.av;saveProfile();if(mudou){renderFriends();if(screen==='worlds')renderWorlds()}}});
   setTimeout(()=>{if(!respondeu&&gen===f._pingGen&&this.setStatus(f.code,'offline')){renderFriends();if(screen==='worlds')renderWorlds()}},7000)}renderFriends()},
 incoming(c){const code=this.codeOf(c);
  c.on('data',d=>{if(!d||typeof d!=='object')return;
   if(this.conns.get(code)===c)return this.fromGuest(code,d);
   if(d.t==='modsneed'&&c._modwait)return NetMods.send(c,d.u,world&&world.mods||[]);
   if(d.t==='modsok'){if(c._modwait){const f=c._modwait;c._modwait=null;return f()}if(c._joinD&&!c._modsDone&&world&&world.host&&world.open&&!world.server){c._modsDone=true;return this.accept(code,c,c._joinD)}return} /* 0.125: modsok reenviado/duplicado nao cai no vazio: aceita de novo se ainda nao entrou */
   if(d.t==='ping')c.send({t:'pong',name:profile.nick,av:myAvatar(),world:world&&world.host&&world.open&&!world.server?world.name:null,mode:world&&world.host&&world.open&&!world.server?(world.survival?'Sobrevivência':'Criativo'):null}); /* 0.124: modo pro card Multiplayer */
   else if(d.t==='invite'){const n=cleanNick(d.name)||code;c.send({t:'ok'});Notif.invite(n,code);ask(`${n} convidou você para o mundo dele`,()=>this.join(code),null,'inv'+code)}
   else if(d.t==='join'){if(!world||!world.host||!world.open||world.server){c.send({t:'deny',why:'O dono não está com o mundo aberto'});return}
    const accept=()=>this.accept(code,c,d);if(this.invited.has(code)||profile.friends.some(f=>f.code===code))accept();
    else ask(`${cleanNick(d.name)||code} (${code}) quer entrar no seu mundo`,accept,()=>c.send({t:'deny',why:'Entrada recusada'}),'join'+code,18000)}});
  c.on('close',()=>{if(this.conns.get(code)===c)this.drop(code)})},
 accept(code,c,d){if(!c.open)return;if(!world||!world.host||!world.open||world.server){try{c.send({t:'deny',why:'O dono não está com o mundo aberto'})}catch{}return} /* 0.125: recusar em silencio deixava o convidado eterno no 'Carregando plugins...' */if(d.v&&d.v!==APPV){c.send({t:'deny',why:'Versões diferentes do jogo: os dois precisam atualizar a página (blocos/texturas trocados)'});return}
  if(world.mods&&world.mods.length&&!c._modsDone&&typeof NetMods!=='undefined'){c._joinD=d;c._modwait=()=>{c._modsDone=true;this.accept(code,c,d)};c.send(NetMods.offerMsg(world.mods));return}
  const old=this.conns.get(code);
  if(!old&&this.conns.size>=(world.server?ROOM_MAX-1:7)){c.send({t:'deny',why:'Mundo cheio',full:true});return}
  this.conns.set(code,c);c._remap=buildRemap(d.ids);if(old)old.close();
  captureDim();
  const spawn=world.server?spawnGlobal():global_(spawnNear(me.pos));
  const info={id:code,name:cleanNick(d.name)||'Jogador',skin:validPng(d.skin)?d.skin:null,cape:validPng(d.cape)?d.cape:null,slim:!!d.slim,pos:spawn,dim:'overworld'};
  const wire=st=>world.inf?{edits:flatMap(st.edits),flow:flatMap(st.flow)}:{blocks:pack(st.blocks)};
  const wireDims={},wireEdits={},wireFlow={},wireChests={};
  for(const d of DIMS){const st=world.dims[d];if(!st)continue;
   wireDims[d]=d==='overworld'||st.ready||st.edits.size?wire(st):null;
   wireEdits[d]=flatMap(st.edits);wireFlow[d]=flatMap(st.flow);wireChests[d]=st.chests||{}} /* 0.52: custom sincroniza igual as bases */
  c.send({t:'welcome',v:2,ids:ID,wid:world.wid||((world.slot??'s')+'-'+(world.seed||0)+'-'+world.name),name:world.name,time:world.time,days:world.days,w:world.weather|0,server:world.server||0,sv:world.survival?1:0,wo:world.o||{},spawn,seed:world.seed|0,gen:world.genV||1,hostDim:world.dim,
   flat:world.flat?1:0,dims:wireDims,
   ...(world.server?{dimsEdits:wireEdits,dimsFlow:wireFlow,dimsChests:wireChests}:{}),
   ...(world.inf?{inf:1,edits:flatMap(world.edits),flow:flatMap(world.flow)}:{blocks:pack(world.blocks)}),
   players:[{id:profile.code,name:profile.nick,skin:profile.skin,cape:profile.cape,slim:profile.slim,pos:global_(me.pos),dim:world.dim},...[...this.players.values()].map(p=>({...p.info,pos:p.goal,dim:p.dim||'overworld'}))]});
  this.broadcast({t:'add',p:info},code);this.addPlayer(info);this.players.get(code).remap=c._remap;this.players.get(code).seen=performance.now();chat(info.name+' entrou no mundo');
  mcA('playerJoin',{player:mcPlayerOf(code)});mcA('playerSpawn',{player:mcPlayerOf(code)})},
 fromGuest(code,d){const p=this.players.get(code);if(!p||!world||!world.host)return;const now=performance.now();p.seen=now;
  if(d.t==='vc'&&(d.v>=0&&d.v<=3)){const pl=this.players.get(code);if(pl)pl.vc=d.v;this.broadcast({t:'vc',v:d.v,f:code},code);return}
  if(d.t==='dim'&&DIMS.includes(d.dim)){p.dim=d.dim;this.broadcast({t:'dim',id:code,dim:d.dim},code);return}
  if(d.t==='crk'&&Array.isArray(d.a)&&d.a.length===4&&d.a.every(Number.isFinite)){this.broadcast({t:'crk',a:d.a,f:code,dim:p.dim||'overworld'},code);if((p.dim||'overworld')===world.dim)remoteCrack(code,d.a);return}
  if(d.t==='pos'&&Array.isArray(d.p)&&d.p.length===3&&d.p.every(Number.isFinite)){if(p.remap){d.h=rmap(p.remap,d.h);d.oh=rmap(p.remap,d.oh);if(Array.isArray(d.ar))d.ar=d.ar.map(v=>rmap(p.remap,v))}this.move(p,d);p.rows=Array.isArray(d.m)?d.m.slice(0,4):[]}
  else if(d.t==='mhit'||d.t==='zhit'||d.t==='phit'||d.t==='loot'){if(now-(p.pwin||0)>1000){p.pwin=now;p.pn=0}if(++p.pn<=12&&typeof d.to==='string')this.route({...d,from:code})}
  else if(d.t==='mhit2'&&!world.server&&(p.dim||'overworld')===world.dim){if(now-(p.mwin||0)>1000){p.mwin=now;p.mn=0}if(++p.mn>10)return;const m=mobs.find(m=>m.mid===d.mid);if(!m||m.hp<=0)return;const q=local(p.goal);if(Math.hypot(m.pos[0]-q[0],m.pos[2]-q[2])>6.5)return;const cl=(v,mx)=>Math.max(0,Math.min(mx,+v|0));if(damageMob(m,Math.max(0,Math.min(9999,+d.dmg||1)),q,cl(d.kb,2),cl(d.fa,2),{kind:'player',code,pos:q.slice(),breach:cl(d.breach,4)}))loot(m.type,m.pos,cl(d.lo,3),false,m)}
  else if(d.t==='mint'&&(p.dim||'overworld')===world.dim){if(now-(p.iwin||0)>1000){p.iwin=now;p.in2=0}if(++p.in2>10)return;
   const m=mobs.find(m=>m.mid===d.mid);if(!m||m.hp<=0)return;const q=local(p.goal);
   if(Math.hypot(m.pos[0]-q[0],m.pos[2]-q[2])>6.5)return;
   const slug=typeof d.item==='string'?d.item.slice(0,48):null;
   mobInteract(m,{code,pos:q,itemId:slug?ID[slug]||0:0,itemSlug:slug,local:false},
    {name:typeof d.name==='string'?d.name.slice(0,32):undefined})} /* 0.66: convidado interage, host decide */
  else if(d.t==='drop'&&!world.server&&(p.dim||'overworld')===world.dim&&Array.isArray(d.p)&&d.p.length===3&&d.p.every(Number.isFinite)){if(now-(p.dwin||0)>1000){p.dwin=now;p.dn=0}if(++p.dn>80)return;const q=local(d.p),g=local(p.goal);if(Math.hypot(q[0]-g[0],q[1]-g[1],q[2]-g[2])>12)return;
   if(d.k==='o')spawnOrb(q,Math.min(200,+d.v||0),true);else if(ALL.includes(d.id=rmap(p.remap,d.id))&&Number.isInteger(d.n)&&d.n>0&&d.n<=64){const v=Array.isArray(d.v)&&d.v.length===3&&d.v.every(Number.isFinite)?d.v.map(x=>Math.max(-12,Math.min(12,x))):null;dropItem(d.id,d.n,q,v,Math.max(-3,Math.min(0,+d.a||0)),d.x&&typeof d.x==='object'?xOf(cleanStack({id:d.id,n:1,e:d.x.e,d:d.x.d})):undefined)}}
  else if(d.t==='pick'&&!world.server&&(p.dim||'overworld')===world.dim){const i=drops.findIndex(x=>x.did===d.i);if(i<0)return;const x=drops[i],q=local(p.goal);if(x.age<=0||Math.hypot(q[0]-x.pos[0],q[1]-x.pos[1],q[2]-x.pos[2])>2.6)return;
   if(mcB('playerPickupItem',{player:mcPlayerOf(code),itemId:x.id,itemCount:x.n,
     location:{x:x.pos[0],y:x.pos[1],z:x.pos[2]}}))return; /* 0.79: script barrou o convidado pegar */
   drops.splice(i,1);mcA('playerPickupItem',{player:mcPlayerOf(code),itemId:x.id,itemCount:x.n,
     location:{x:x.pos[0],y:x.pos[1],z:x.pos[2]}});
   this.route({t:'got',to:code,from:profile.code,k:'d',id:x.id,n:x.n,x:x.x})}
  else if(d.t==='chest'){this.setChest(d);this.broadcast({t:'chest',k:d.k,dim:d.dim||'overworld',a:d.a?cleanSlots(d.a):null},code)}
  else if(d.t==='edit'){const {x,y,z}=d;const id=rmap(p.remap,d.id),edim=DIMS.includes(d.dim)?d.dim:'overworld';if(![x,y,z].every(Number.isInteger)||y<0||y>=H||!validId(id)||isFlow(id))return;
   const fix=()=>{if(edim!==world.dim)return;const lx=x-(world.ox||0),lz=z-(world.oz||0);if(inb(lx,y,lz)){const c=this.conns.get(code);if(c&&c.open)c.send({t:'sets',l:[x,y,z,get(lx,y,lz)],dim:edim})}};
   if(now-(p.win||0)>1000){p.win=now;p.n=0}if(++p.n>20){fix();return}
   if(Math.hypot(x-p.goal[0],y-p.goal[1],z-p.goal[2])>10){fix();return}
   if(edim===world.dim){const lx=x-(world.ox||0),lz=z-(world.oz||0),cur=inb(lx,y,lz)?get(lx,y,lz):world.inf?world.edits.get(x+','+y+','+z):BEDROCK;if(cur===BEDROCK||(world.survival&&id===AIR&&isPortal(cur))){fix();return} /* 0.58: portal so quebra no criativo (moldura apaga pelo host) */if(id!==AIR&&cur!==undefined&&((isPlant(cur)&&id!==cur)||(isWater(cur)&&id===ID.sugar_cane)||(id===ID.fire&&inb(lx,y,lz)&&!fireConnected(lx,y,lz)))){fix();return} /* host valida igual: planta nao substitui, cana nao vai na agua */
    /* 0.79: edicao do convidado passa pelo beforeEvent com player = convidado;
       cancelado nao aplica e o fix() devolve o bloco certo pra ele (resync). */
    const _gp=mcPlayerOf(code),_quebra=id===AIR&&cur!==AIR&&cur!==undefined;
    if(_quebra&&mcB('playerBreakBlock',{player:_gp,blockCell:[lx,y,lz],blockId:cur})){fix();return}
    if(!_quebra&&id!==AIR&&mcB('playerPlaceBlock',{player:_gp,blockCell:[lx,y,lz],blockId:id})){fix();return}
    applyNet(x,y,z,id);
    if(_quebra)mcA('playerBreakBlock',{player:_gp,blockCell:[lx,y,lz],blockId:cur});
    else if(id!==AIR)mcA('playerPlaceBlock',{player:_gp,blockCell:[lx,y,lz],blockId:id})}
   else{const st=ensureDimBlocks(world.dims[edim]);if(world.inf){const cur=st.edits.get(x+','+y+','+z);if(cur===BEDROCK)return;recordTo(st,x,y,z,id,cur)}else{if(!inb(x,y,z)||st.blocks[idx(x,y,z)]===BEDROCK)return;st.blocks[idx(x,y,z)]=id}
    for(const [k2,c2] of this.conns){const p2=this.players.get(k2);if(k2!==code&&p2&&(p2.dim||'overworld')===edim&&c2.open)c2.send({t:'sets',l:[x,y,z,id],dim:edim})}}}
  else if(d.t==='bulk'&&Array.isArray(d.l)){/* 0.126: lote de script do convidado */
   const edim=DIMS.includes(d.dim)?d.dim:'overworld',l=d.l.slice(0,16384);
   if(now-(p.bwin||0)>1000){p.bwin=now;p.bn=0}
   const fixos=[];
   for(let i=0;i+3<l.length;i+=4){
    if(++p.bn>8192)break; /* teto anti-spam: 8192 blocos/s por convidado */
    const x=l[i],y=l[i+1],z=l[i+2],id=rmap(p.remap,l[i+3]);
    if(![x,y,z].every(Number.isInteger)||y<0||y>=H||!validId(id)||isFlow(id))continue;
    if(Math.hypot(x-p.goal[0],y-p.goal[1],z-p.goal[2])>160){fixos.push(x,y,z,0);continue}
    if(edim!==world.dim){const st=ensureDimBlocks(world.dims[edim]);
     if(world.inf){const cur=st.edits.get(x+','+y+','+z);
      if(cur!==BEDROCK)recordTo(st,x,y,z,id,cur)}
     else if(inb(x,y,z)&&st.blocks[idx(x,y,z)]!==BEDROCK)st.blocks[idx(x,y,z)]=id;
     for(const [k2,c2] of this.conns){const p2=this.players.get(k2);
      if(k2!==code&&p2&&(p2.dim||'overworld')===edim&&c2.open)
       c2.send({t:'sets',l:[x,y,z,id],dim:edim})}
     continue}
    const lx=x-(world.ox||0),lz=z-(world.oz||0),
     cur=inb(lx,y,lz)?get(lx,y,lz):world.inf?world.edits.get(x+','+y+','+z):BEDROCK;
    if(cur===BEDROCK||(world.survival&&id===AIR&&isPortal(cur))){
     if(inb(lx,y,lz))fixos.push(x,y,z,cur);continue}
    if(id!==AIR&&cur!==undefined&&((isPlant(cur)&&id!==cur)||
     (isWater(cur)&&id===ID.sugar_cane)||
     (id===ID.fire&&inb(lx,y,lz)&&!fireConnected(lx,y,lz)))){
     fixos.push(x,y,z,cur);continue}
    const _gp=mcPlayerOf(code),_quebra=id===AIR&&cur!==AIR&&cur!==undefined;
    if(_quebra&&mcB('playerBreakBlock',{player:_gp,blockCell:[lx,y,lz],blockId:cur})){
     if(inb(lx,y,lz))fixos.push(x,y,z,cur);continue}
    if(!_quebra&&id!==AIR&&mcB('playerPlaceBlock',{player:_gp,blockCell:[lx,y,lz],blockId:id})){
     if(inb(lx,y,lz))fixos.push(x,y,z,cur||0);continue}
    applyNet(x,y,z,id);
    if(_quebra)mcA('playerBreakBlock',{player:_gp,blockCell:[lx,y,lz],blockId:cur});
    else if(id!==AIR)mcA('playerPlaceBlock',{player:_gp,blockCell:[lx,y,lz],blockId:id})}
   if(fixos.length){const c=this.conns.get(code);
    if(c&&c.open)c.send({t:'sets',l:fixos.slice(0,16384),dim:edim})}}
  else if(d.t==='tnt'&&!world.server&&(p.dim||'overworld')===world.dim&&Array.isArray(d.p)&&d.p.length===3&&d.p.every(Number.isFinite)){const q=local(d.p),g=local(p.goal);if(Math.hypot(q[0]-g[0],q[1]-g[1],q[2]-g[2])>8)return;const bx=Math.floor(q[0]),by=Math.floor(q[1]),bz=Math.floor(q[2]);if(get(bx,by,bz)!==(ID.tnt||-1))return;edit(bx,by,bz,AIR);if(typeof primeTnt==='function')primeTnt([bx+.5,by+.5,bz+.5],4)} /* 0.65: host acende, autoritativo */
  else if(d.t==='chat'){if(now-(p.said||0)<800)return;p.said=now;
   const _msg=String(d.m).slice(0,100);
   if(mcB('chatSend',{player:mcPlayerOf(code),message:_msg}))return; /* 0.79: script barrou a mensagem */
   const m=p.info.name+': '+_msg;this.showChat(m);this.broadcast({t:'chat',m},code);
   mcA('chatSend',{player:mcPlayerOf(code),message:_msg})}},
 showChat(m){if(!chatMuted)chat(m)},
 myMobs(){return world.server?mobs.slice(0,4).map(m=>{const g=global_(m.pos),K=MOBS[m.type];return [m.mid,Math.max(0,mobList().indexOf(m.type)),+g[0].toFixed(2),+g[1].toFixed(2),+g[2].toFixed(2),+m.yaw.toFixed(2),m.ht>0?1:0,m.die?+m.die.toFixed(2):0,m.mv?1:0,m.burn>0?1:0,m.atkT!=null?+m.atkT.toFixed(2):-1,K?+Math.max(0,Math.min(1,m.hp/K.hp)).toFixed(3):1,mobState(m)]}):[]}, /* 0.66: estado basico do mob */
 setMobs(p,rows){const old=p.mobs||[];p.mobs=(Array.isArray(rows)?rows.slice(0,4):[]).filter(r=>Array.isArray(r)&&r.slice(0,6).every(Number.isFinite)).map(r=>{const m=old.find(o=>o.mid===r[0])||{mid:r[0],pos:[r[2],r[3],r[4]],ph:0,hp:1};
   m.type=mobList()[r[1]|0]||'pig';m.goal=[r[2],r[3],r[4]];m.yaw=r[5];if(r[6]&&!(m.ht>0))m.hurtT=0;m.ht=r[6]?.15:0;m.die=+r[7]||0;m.mv=!!r[8];m.burn=r[9]?5:0;
   if(Number.isFinite(r[10]))m.atkT=r[10]>=0?r[10]:null;if(Number.isFinite(r[11]))m.hpf=r[11];applyMobState(m,r[12]);return m})},
 route(d){if(d.to===profile.code)this.onPrivate(d);else if(world&&world.host){const c=this.conns.get(d.to);if(c&&c.open)c.send(d)}else this.send(d)},
 onPrivate(d){if(!world)return;
  if(d.t==='phit'){gsnd('hit_player');const p=this.players.get(d.from);if(p&&world.survival&&surv()&&Math.hypot(local(p.pos)[0]-me.pos[0],local(p.pos)[2]-me.pos[2])<8){const dm=Math.max(0,Math.min(9999,+d.dmg||1)),q=local(p.pos),dx=me.pos[0]-q[0],dz=me.pos[2]-q[2],L=Math.hypot(dx,dz)||1;if(me.invT<=0&&!hurt(dm,'melee',{pos:q,breach:Math.max(0,Math.min(4,+d.breach||0))})){me.vel[0]+=dx/L*5.2;me.vel[2]+=dz/L*5.2;me.vel[1]=4}}return}
  if(d.t==='mgive'){if(d.consume&&surv()&&heldId()&&slugOf(heldId())===d.consume)useOne();
   if(d.give&&ID[d.give]){const left=addItem(ID[d.give],Math.max(1,Math.min(64,d.count|0||1)));
    if(left>0)dropItem(ID[d.give],left,[me.pos[0],me.pos[1]+1,me.pos[2]])}return} /* 0.66: retorno da interacao */
  if(d.t==='got'){if(d.from===undefined)return;if(d.k==='o'&&Number.isFinite(d.v)){xpGain(Math.max(0,Math.min(200,d.v)));blip(700+Math.random()*500)}else if(d.k==='d'&&(d.id=rmap(REMAP,d.id))&&ALL.includes(d.id)&&d.n>0){const xx=d.x&&typeof d.x==='object'?cleanStack({id:d.id,n:1,e:d.x.e,d:d.x.d}):null,left=takeItem(d.id,d.n|0,xx&&xOf(xx));if(left<d.n&&!gsnd('pick',.9))blip(500);if(left>0)dropItem(d.id,left,[me.pos[0],me.pos[1]+1,me.pos[2]],null,-1.6,xx&&xOf(xx))}return}
  if(!world.server&&!(d.t==='zhit'&&GW()))return;
  if(d.t==='zhit'){const p=this.players.get(d.from);if(p&&Math.hypot(local(p.pos)[0]-me.pos[0],local(p.pos)[2]-me.pos[2])<60){hurt(Math.max(1,Math.min(10,+d.dmg||3)));me.vel[1]=5}}
  else if(d.t==='mhit'){const m=mobs.find(m=>m.mid===d.mid),p=this.players.get(d.from),dmg=Math.max(0,Math.min(9999,+d.dmg||0));
   if(m&&p&&m.hp>0&&damageMob(m,dmg,local(p.pos),0,0,{kind:'player',code:d.from,pos:local(p.pos),breach:Math.max(0,Math.min(4,+d.breach||0))}))this.route({t:'loot',to:d.from,from:profile.code,type:m.type,p:global_(m.pos)})}
  else if(d.t==='loot'&&Array.isArray(d.p)&&d.p.every(Number.isFinite))Object.hasOwn(MOBS,d.type)&&(achKill(d.type),loot(d.type,local(d.p)))},
 syncChest(){if(!world||!world.server||!curChest)return;chestSyncLocal();if(curChestKeys&&curChestHalves){curChestKeys.forEach((k,i)=>this.sendChest(k,curChestHalves[i]));return}const k=Object.keys(world.chests).find(k=>world.chests[k]===curChest);if(k)this.sendChest(k,curChest)},
 sendVc(v){if(!world)return;const m={t:'vc',v,f:profile.code};world.host?this.broadcast(m):this.send(m)},
 sendCrk(g,st){if(!world)return;const m={t:'crk',a:[g[0],g[1],g[2],st],f:profile.code,dim:world.dim};world.host?this.broadcast(m):this.send(m)},
 sendChest(k,a){if(!world||!world.server)return;const m={t:'chest',k,a,dim:world.dim};world.host?this.broadcast(m):this.send(m)},
 setChest(d){if(!world||!world.server||typeof d.k!=='string'||!/^-?\d+,\d+,-?\d+$/.test(d.k))return;const st=world.dims[DIMS.includes(d.dim)?d.dim:world.dim];st.chests=st.chests||{};if(st.dim===world.dim)world.chests=st.chests;
  if(!d.a){if(curChest&&(curChest===st.chests[d.k]||(curChestHalves&&curChestHalves.includes(st.chests[d.k]))))go(null);delete st.chests[d.k];return}
  const clean=cleanSlots(d.a),cur=st.chests[d.k];if(cur){for(let i=0;i<27;i++)cur[i]=clean[i];
   if(curChestHalves&&curChestHalves.includes(cur)){curChest=curChestHalves.length>1?[...curChestHalves[0],...curChestHalves[1]]:curChestHalves[0];if(screen==='inv')renderInv()}
   else if(cur===curChest&&screen==='inv')renderInv()}else st.chests[d.k]=clean},
 states(){const row=(id,pos,y,x,sq,c,h,m,f,so,oh,em,dim,ar)=>[id,+pos[0].toFixed(2),+pos[1].toFixed(2),+pos[2].toFixed(2),+(+y).toFixed(2),+(+x).toFixed(2),sq,c?1:0,h,m,f|0,so|0,oh|0,em|0,dim,ar||[0,0,0,0]];
  return [row(profile.code,global_(me.pos),me.yaw,me.pitch,me.swings,held.sneak&&!me.fly,me.hp<=0?-1:heldId()||0,this.myMobs(),(eatS?1:0)|(me.swim?2:0)|(me.spec?4:0)|(held.sprint&&Math.hypot(me.vel[0],me.vel[2])>4.5?8:0)|(me.burnT>0?16:0)|(me.glide?32:0)|(shieldActive()?64:0)|(me.crawl?128:0)|(sitActive()?256:0),me.swingsO,off[0]?off[0].id:0,myEmote?emoteIdx(myEmote.id)+1:0,world.dim,arm.map(x=>x?x.id:0)),...[...this.players.values()].map(p=>row(p.info.id,p.goal,p.yaw,p.pitch,p.seq||0,p.sneak,p.item||0,this.myMobsOf(p),p.flags,p.seqO,p.item2,p.emote||0,p.dim||'overworld',p.armor))]},
myMobsOf:p=>p.rows||[],
 ents(){const g=p=>{const a=global_(p);return [+a[0].toFixed(2),+a[1].toFixed(2),+a[2].toFixed(2)]};
  return {t:'ent',dim:world.dim,m:mobs.slice(0,60).map(m=>{const K=MOBS[m.type];return [m.mid,Math.max(0,mobList().indexOf(m.type)),...g(m.pos),+m.yaw.toFixed(2),m.hp<=0?0:1,m.ht>0?1:0,m.die?+m.die.toFixed(2):0,m.mv?1:0,m.burn>0?1:0,m.atkT!=null?+m.atkT.toFixed(2):-1,K?+Math.max(0,Math.min(1,m.hp/K.hp)).toFixed(3):1,mobState(m)]}), /* 0.66: estado basico do mob */
   d:drops.slice(0,100).map(d=>[d.did,d.id,d.n,...g(d.pos),d.age>0?1:0,isEnch(d.x)?1:0]),o:orbs.slice(0,80).map(o=>[o.oid,...g(o.pos),o.v]),tn:(typeof TNTS!=='undefined'?TNTS.slice(0,64).map(t=>[...g(t.pos),+t.fuse.toFixed(2)]):[])}},
 setEnts(d){const ok=(r,n)=>Array.isArray(r)&&r.length>=n&&r.slice(0,n).every(Number.isFinite); /* 0.66: fim da linha e estado (objeto) */
  const mm=new Map(mobs.map(m=>[m.mid,m])),nm=[];
  for(const r of Array.isArray(d.m)?d.m.slice(0,60):[]){if(!ok(r,10))continue;const type=mobList()[r[1]|0];if(!type)continue;const goal=local([r[2],r[3],r[4]]);let m=mm.get(r[0]);if(!m)m={mid:r[0],type,pos:goal.slice(),vel:[0,0,0],ph:0,wt:0,dir:[0,0],cd:0,ht:0,kx:0,kz:0,remote:1};
   m.goal=goal;m.yaw=r[5];m.burn=r[10]?5:0;const wasAlive=m.hp>0;m.hp=r[6]?5:0;if(r[7]&&!(m.ht>0))m.hurtT=0;m.ht=r[7]?.3:0;m.die=r[8]||0;m.mv=!!r[9];
   if(Number.isFinite(r[11]))m.atkT=r[11]>=0?r[11]:null;if(Number.isFinite(r[12]))m.hpf=r[12];applyMobState(m,r[13]);if(wasAlive&&!m.hp&&achLastHit&&achLastHit.mid===m.mid&&performance.now()-achLastHit.t<3000){achKill(m.type);achLastHit=null}nm.push(m)}
  const dm=new Map(drops.map(x=>[x.did,x])),nd=[];
  for(const r of Array.isArray(d.d)?d.d.slice(0,100):[]){if(!ok(r,7))continue;r[1]=rmap(REMAP,r[1]);if(!ALL.includes(r[1]))continue;const goal=local([r[3],r[4],r[5]]);let x=dm.get(r[0]);if(!x)x={did:r[0],id:r[1],n:r[2],pos:goal.slice(),vel:[0,0,0]};x.n=r[2];x.goal=goal;x.lastEnt=performance.now();x.age=r[6]?1:-1;x.x=r[7]===1?{e:{glint:1}}:undefined;nd.push(x)}
  const om=new Map(orbs.map(x=>[x.oid,x])),no=[];
  for(const r of Array.isArray(d.o)?d.o.slice(0,80):[]){if(!ok(r,5))continue;const goal=local([r[1],r[2],r[3]]);let x=om.get(r[0]);if(!x)x={oid:r[0],pos:goal.slice(),vel:[0,0,0],age:0};x.v=r[4];x.goal=goal;no.push(x)}
  nm.push(...mobs.filter(m=>m.local));mobs.length=0;mobs.push(...nm);drops.length=0;drops.push(...nd);orbs.length=0;orbs.push(...no);
  if(Array.isArray(d.tn)&&typeof TNTS!=='undefined'){TNTS.length=0;for(const r of d.tn.slice(0,64))if(ok(r,4))TNTS.push({pos:local([r[0],r[1],r[2]]),vy:0,fuse:Math.max(.05,r[3]),remote:1})}}, /* 0.65: TNT do host, convidado nao duplica */
 /* ---- StarCat MC: o primeiro que entra numa sala vira o hospedeiro ---- */
 async server(){await modsFor([]);if(!dataOk())return;if(world)quitWorld();this.leave();const tk=++this.srv;toast('Entrando no StarCat MC...');
  if(!await this.start()){toast('Sem conexão com a internet');return}if(tk===this.srv)this.enterRoom(1,0,tk)},
 enterRoom(n,tries,tk){if(tk!==this.srv)return;if(tries>8||n>ROOMS){toast(n>ROOMS?'StarCat MC está cheio':'Não consegui entrar no StarCat MC');if(world&&world.server)quitWorld();return}
  const c=this.peer.connect(PREFIX+'starcat-s'+n,{reliable:true});this.host=c;let got=false,failed=false;
  const fail=()=>{if(got||failed||tk!==this.srv)return;failed=true;clearTimeout(timer);this.noPeer=null;if(this.host===c)this.host=null;c.close();this.claim(n,tries,tk)};
  const timer=setTimeout(fail,6000);this.noPeer=fail;
  c.on('open',()=>c.send(helloMsg()));
  c.on('data',d=>{if(tk!==this.srv||this.host!==c||!d)return;got=true;clearTimeout(timer);this.noPeer=null;this.lastHost=performance.now();
   if(d.t==='deny'&&d.full){this.host=null;c.close();this.enterRoom(n+1,0,tk);return}this.fromHost(d)});
  c.on('close',()=>{if(tk!==this.srv||this.host!==c)return;got?this.migrate():fail()})},
 claim(n,tries,tk){const r=new Peer(PREFIX+'starcat-s'+n);let open=false;
  r.on('open',()=>{if(tk!==this.srv){r.destroy();return}open=true;this.room=r;this.becomeHost(n)});
  r.on('connection',c=>this.roomConn(c));
  r.on('error',()=>{if(open)return;r.destroy();if(tk===this.srv)setTimeout(()=>this.enterRoom(n,tries+1,tk),800+Math.random()*1200)});
  r.on('disconnected',()=>{if(!r.destroyed)setTimeout(()=>{if(!r.destroyed&&r.disconnected)r.reconnect()},3000)})},
 becomeHost(n){this.host=null;this.clearPlayers();
  if(world&&world.server===n){world.host=true;netBatch=[];wakeWater();toast('Você é o hospedeiro agora')}
  else{const sv=store.get('starcatS'+n,{});enterWorld(serverWorld(n,sv,true),savedG());toast('StarCat MC (sobrevivência): você é o hospedeiro. Não passe dados pessoais no chat.')}},
 roomConn(c){const code=this.codeOf(c);
  c.on('data',d=>{if(!d||typeof d!=='object')return;if(this.conns.get(code)===c)return this.fromGuest(code,d);if(d.t==='join'&&world&&world.server&&world.host)this.accept(code,c,d)});
  c.on('close',()=>{if(this.conns.get(code)===c)this.drop(code)})},
 migrate(){if(!world||!world.server)return;if(screen==='inv')go(null);saveWorld();const n=world.server,tk=++this.srv,h=this.host;this.host=null;if(h)h.close();world.host=false;this.clearPlayers();toast('Trocando de hospedeiro...');
  setTimeout(()=>this.enterRoom(n,0,tk),300+Math.random()*1500)},
 handOff(){const cs=[...this.conns.values()];this.conns.clear();this.srv++;cs.forEach(c=>c.close());if(this.room){this.room.destroy();this.room=null}this.clearPlayers();world.host=false;world.resume=true},
 broadcast(m,except){for(const [k,c] of this.conns)if(k!==except&&c.open)c.send(m)},
 drop(code){this.conns.delete(code);const p=this.players.get(code);if(p){chat(p.info.name+' saiu');this.removePlayer(code);this.broadcast({t:'remove',id:code})}},
 async join(code){await modsFor([]);if(!dataOk())return;if(world)quitWorld();this.leave();toast('Conectando em '+this.nameOf(code)+'...');this.joining=code;this.inCode=code;
  if(!await this.start()){toast('Sem conexão');return}
  const c=this.peer.connect(PREFIX+code,{reliable:true});this.host=c;
  c.on('open',()=>c.send(helloMsg()));
  c.on('data',d=>{if(this.host===c&&d)this.fromHost(d)});
  c.on('close',()=>{if(this.host!==c)return;this.host=null;if(world&&!world.host){toast('O hospedeiro fechou o mundo');quitWorld()}});
  setTimeout(()=>{if(this.host===c&&this.joining&&!(typeof NetMods!=='undefined'&&NetMods.busy)){toast('O amigo não respondeu ainda. Se ele estiver offline, peça pra abrir o jogo e tente de novo pelo card em Mundos.');this.leave()}},20000)}, /* 0.124: sem 'nao respondeu' seco */
 fromHost(d){this.lastHost=performance.now();
  if(d.t==='deny'){toast(String(d.why));this.leave()}
  else if(d.t==='mods'){if(typeof NetMods!=='undefined'&&this.host)NetMods.offer(this.host,d);else{toast('Este mundo usa plugins');this.leave()}}
  else if(d.t==='modchunk'){if(typeof NetMods!=='undefined')NetMods.chunk(d)}
  else if(d.t==='welcome'){this.joining=null;REMAP=buildRemap(d.ids);if(typeof NetMods!=='undefined')NetMods.done();this.clearPlayers();const n=d.server|0,same=n&&world&&world.server===n,gs=!n&&this.inCode?store.get('guest'+this.inCode+'-'+(d.wid||''),{}):{},at=same?global_(me.pos):(n&&savedG())||(Array.isArray(gs.pos)?gs.pos:null)||d.spawn;
   if(same)saveWorld();const w=n?serverWorld(n,d,false):{name:String(d.name).slice(0,30),host:false,seed:d.seed|0,genV:d.gen>=2?2:1,hostDim:d.hostDim||'overworld',blocks:d.inf?new Uint16Array(N):(()=>{const b=unpack(d.blocks);if(REMAP)for(let i=0;i<b.length;i++)b[i]=rmap(REMAP,b[i]);return b})(),...(d.inf?{inf:true,ox:0,oz:0}:{})};
   w.time=+d.time||0;w.days=+d.days||0;w.weather=d.w|0;if(!n){w.survival=!!d.sv;w.o=Object.assign({},d.wo&&typeof d.wo==='object'?d.wo:{});w.guestCode=this.inCode+'-'+(d.wid||'');w.dim=DIMS.includes(gs.dim)?gs.dim:'overworld';w.flat=d.flat|0;w.dimPos=gs.dimPos||{};Object.assign(w,{inv:gs.inv,arm:gs.arm,off:gs.off,hp:gs.hp,food:gs.food,xp:gs.xp,yaw:gs.yaw,pitch:gs.pitch});
    const cv=a=>{if(!REMAP||!Array.isArray(a))return a;const o=a.slice();for(let i=3;i<o.length;i+=4)o[i]=rmap(REMAP,o[i]);return o};
    w.dims={};for(const dm of DIMS){const dd=d.dims&&d.dims[dm];const st=dimLoad(dm,dd?{...dd,edits:cv(dd.edits),flow:cv(dd.flow)}:null,!!d.inf);
     if(dd&&dd.blocks&&REMAP)for(let i=0;i<st.blocks.length;i++)st.blocks[i]=rmap(REMAP,st.blocks[i]);w.dims[dm]=st}
    const cur=w.dims[w.dim];w.blocks=cur.blocks;w.edits=cur.edits;w.flow=cur.flow}
   enterWorld(w,at);(Array.isArray(d.players)?d.players:[]).slice(0,ROOM_MAX).forEach(p=>this.addPlayer(p));toast((same?'Conectado de novo: ':'Você entrou em ')+w.name)}
  else if(!world||world.host)return;
  else if(d.t==='vc'&&(d.v>=0&&d.v<=3)){const pl=this.players.get(String(d.f));if(pl)pl.vc=d.v}
  else if(d.t==='dim'&&DIMS.includes(d.dim)){if(d.id){const pl=this.players.get(String(d.id));if(pl)pl.dim=d.dim}else world.hostDim=d.dim}
  else if(d.t==='crk'&&Array.isArray(d.a)&&d.a.length===4&&d.a.every(Number.isFinite)){if(!d.dim||d.dim===world.dim)remoteCrack(String(d.f||'h'),d.a)}
  else if(d.t==='sets'&&Array.isArray(d.l)){const sdim=DIMS.includes(d.dim)?d.dim:world.dim;
   for(let i=0;i+3<d.l.length;i+=4){const gx=d.l[i],gy=d.l[i+1],gz=d.l[i+2],id=rmap(REMAP,d.l[i+3]);
    if(sdim===world.dim)applyNet(gx,gy,gz,id);
    else{const st=ensureDimBlocks(world.dims[sdim]);if(world.inf)recordTo(st,gx,gy,gz,id,st.edits.get(gx+','+gy+','+gz));else if(inb(gx,gy,gz))st.blocks[idx(gx,gy,gz)]=id}}}
  else if(d.t==='states'&&Array.isArray(d.l)){for(const r of d.l){const p=Array.isArray(r)&&this.players.get(r[0]);if(p&&[r[1],r[2],r[3]].every(Number.isFinite))this.move(p,{p:[r[1],r[2],r[3]],y:r[4],x:r[5],s:r[6],c:r[7],h:r[8],m:r[9],f:r[10],so:r[11],oh:r[12],em:r[13],dim:r[14],ar:r[15]})}}
  else if(d.t==='ent'&&!world.server)this.setEnts(d);else if(d.t==='chest')this.setChest(d);else if(d.t==='mhit'||d.t==='zhit'||d.t==='phit'||d.t==='loot'||d.t==='got'||d.t==='mgive')this.onPrivate(d);
  else if(d.t==='add')this.addPlayer(d.p);else if(d.t==='remove')this.removePlayer(d.id);
  else if(d.t==='cmd')Cmd.recv(d);else if(d.t==='chat')this.showChat(String(d.m).slice(0,130));else if(d.t==='time'){world.time=+d.v||0;world.days=+d.days||0;world.weather=+d.w||0}},
 send(m){if(this.host&&this.host.open)this.host.send(m)},
 addPlayer(info){if(!info||typeof info.id!=='string'||info.id===profile.code||!Array.isArray(info.pos)||!info.pos.every(Number.isFinite))return;
  const _jaTinha=this.players.has(info.id);this.removePlayer(info.id,true);
  if(!_jaTinha&&world&&world.host===false){/* convidado ve quem ja estava: join abaixo */}const tag=document.createElement('div');tag.textContent=cleanNick(info.name)||'Jogador';$('#tags').appendChild(tag);
  const p={info,tag,look:makeLook(),dim:DIMS.includes(info.dim)?info.dim:'overworld',pos:info.pos.slice(),goal:info.pos.slice(),yaw:0,pitch:0,phase:0,amp:0,crouch:0,swingT:9,swingO:9};const show=!(world&&world.server&&!cfg.skins);setLook(p.look,show?info.skin:null,show?info.cape:null,info.slim);this.players.set(info.id,p);
  if(!_jaTinha&&!(world&&world.host&&!world.server)){mcA('playerJoin',{player:mcPlayerOf(info.id)});mcA('playerSpawn',{player:mcPlayerOf(info.id)})}},
 move(p,d){if(DIMS.includes(d.dim))p.dim=d.dim;if(world&&world.server&&d.m!==undefined&&(p.dim||'overworld')===world.dim)this.setMobs(p,d.m);p.goal=d.p.slice();p.info.pos=p.goal;if(p.gyaw===undefined){p.yaw=+d.y||0;p.pitch=+d.x||0}p.gyaw=+d.y||0;p.gpitch=+d.x||0;p.sneak=!!d.c;const _wasDead=p.dead;p.dead=d.h===-1;
  if(p.dead&&!_wasDead){mcA('entityDie',{entity:mcPlayerOf(p.info.id)});mcA('playerDie',{player:mcPlayerOf(p.info.id)})}
  else if(!p.dead&&_wasDead){mcA('playerRespawn',{player:mcPlayerOf(p.info.id)});mcA('playerSpawn',{player:mcPlayerOf(p.info.id)})}p.item=ALL.includes(rmap(REMAP,d.h))?rmap(REMAP,d.h):0;p.flags=d.f|0;if(p.seq!==undefined&&d.s!==p.seq)p.swingT=0;p.seq=d.s;if(p.seqO!==undefined&&d.so!==p.seqO)p.swingO=0;p.seqO=d.so;p.item2=ALL.includes(rmap(REMAP,d.oh))?rmap(REMAP,d.oh):0;
 p.armor=Array.isArray(d.ar)?d.ar.slice(0,4).map(v=>{const id=rmap(REMAP,v|0);return ARMOR[id]?id:0}):[0,0,0,0];const em=d.em|0;if(em!==(p.emote||0)){p.emote=em;p.emoteT0=performance.now();if(em&&EMOTES[em-1])emoteChatMsg('r'+p.info.id,p.info.name,EMOTES[em-1][0])}},
 removePlayer(id,silent){Voice.drop(id);epState.delete('r'+id);const p=this.players.get(id);
  if(p){p.tag.remove();this.players.delete(id);
   if(!silent)mcA('playerLeave',{player:typeof MCUI!=='undefined'?MCUI.playerRemote(id,p.info.name):undefined})}},
 clearPlayers(){[...this.players.keys()].forEach(k=>this.removePlayer(k))},
 leave(){this.joining=null;this.inCode=null;if(typeof NetMods!=='undefined')NetMods.cancel();this.srv++;this.noPeer=null;const h=this.host;this.host=null;if(h)h.close();const cs=[...this.conns.values()];this.conns.clear();cs.forEach(c=>c.close());if(this.room){this.room.destroy();this.room=null}this.clearPlayers();this.invited.clear()},
 async invite(code){if(!world||!world.host||world.server){toast('Abra um mundo seu para convidar');return}world.open=true;this.invited.add(code);let ok=false;
  toast('Enviando convite...');
  const tenta=()=>this.oneShot(code,{t:'invite',name:profile.nick,world:world.name},()=>{if(!ok){ok=true;toast('Convite entregue')}});
  await tenta();setTimeout(()=>{if(!ok)tenta()},3500);
  setTimeout(async()=>{if(ok)return; /* 0.124: offline nao perde o convite: fica pendente e ele recebe ao entrar */
   try{if(window.Online&&Online.queueInvite&&await Online.queueInvite(code,world.name)){toast('Amigo offline: convite ficou pendente, ele recebe quando entrar');return}}catch(e){console.error(e)}
   toast('Amigo offline. Entre na conta (Social) pra deixar o convite pendente pra ele.')},9000)}};
/* com o painel Social aberto, atualiza online/offline sozinho */
setInterval(()=>{if(screen==='friends'&&Net.peer&&!Net.peer.destroyed)Net.pingFriends()},20000);

const notes=[];
function ask(text,yes,no,key=text,ms=30000){if(notes.some(n=>n.key===key))return;
 const el=document.createElement('div');el.className='note';el.innerHTML='<span></span><button class="green">Aceitar</button><button class="red">✕</button>';
 el.firstChild.textContent=text+(coarse?'':' (Y aceita, N recusa)');
 const n={key,el,done(ok){const i=notes.indexOf(n);if(i<0)return;notes.splice(i,1);clearTimeout(n.timer);el.remove();ok?yes():no&&no()}};
 const [a,b]=el.querySelectorAll('button');a.onclick=()=>n.done(true);b.onclick=()=>n.done(false);n.timer=setTimeout(()=>n.done(false),ms);notes.push(n);$('#notes').appendChild(el)}
const chatHist=[];let chatMuted=false;
const MCC={'0':'#000','1':'#00a','2':'#0a0','3':'#0aa','4':'#a00','5':'#a0a','6':'#fa0','7':'#aaa','8':'#555','9':'#55f',a:'#5f5',b:'#5ff',c:'#f55',d:'#f5f',e:'#ff5',f:'#fff'};
function mcFmt(el,txt){el.textContent='';txt=String(txt);let st={},buf='';const flush=()=>{if(!buf)return;const s=document.createElement('span');s.textContent=buf;if(st.c)s.style.color=st.c;if(st.l)s.style.fontWeight='bold';if(st.o)s.style.fontStyle='italic';const td=[];if(st.n)td.push('underline');if(st.m)td.push('line-through');if(td.length)s.style.textDecoration=td.join(' ');if(st.k){s.className='mck';s._o=buf}el.appendChild(s);buf=''};
 for(let i=0;i<txt.length;i++){const ch=txt[i],nx=(txt[i+1]||'').toLowerCase();if((ch==='\u00a7'||(ch==='&'&&/[0-9a-fk-or]/.test(nx)))&&nx&&/[0-9a-fk-or]/.test(nx)){flush();if(nx==='r')st={};else if(MCC[nx])st={c:MCC[nx]};else st[nx]=1;i++}else buf+=ch}flush();return el}
setInterval(()=>{for(const s of document.querySelectorAll('.mck')){if(!s.isConnected)continue;s.textContent=[...s._o].map(c=>c===' '?c:'!#$%&*?@+=<>'[Math.random()*13|0]).join('')}},90);
function chat(m){chatHist.push(m);if(chatHist.length>40)chatHist.shift();const d=document.createElement('div');mcFmt(d,m);const l=$('#chatlog');l.appendChild(d);while(l.children.length>5)l.firstChild.remove();setTimeout(()=>d.remove(),9000)}
let cmdSub=-1;
const CMDS0=[{key:'gamemode',n:'Modo de jogo',syn:'/gamemode <c|s|spectator>',sub:[['Espectador','/gamemode spectator'],['Criativo','/gamemode c'],['Sobrevivência','/gamemode s']]},{key:'setworldspawn',n:'Definir spawn do mundo',c:'/setworldspawn',syn:'/setworldspawn'},
 {key:'tp',n:'Teleportar',syn:'/tp <x> <y> <z>  (aceita ~)  |  /tp spawn',sub:[['Para o spawn','/tp spawn'],['Subir 10 blocos','/tp ~ ~10 ~'],['Coordenadas...','/tp ~ ~ ~']]},
 {key:'time',n:'Hora',syn:'/time set <day|noon|night|midnight|número>',sub:[['Dia','/time set day'],['Meio-dia','/time set noon'],['Noite','/time set night'],['Meia-noite','/time set midnight'],['Ver hora','/time query']]},
 {key:'weather',n:'Clima',syn:'/weather <clear|rain|thunder>',sub:[['Limpo','/weather clear'],['Chuva','/weather rain'],['Tempestade','/weather thunder']]}];
const cmdList=()=>!world?[]:world.server?(isAdmin()?CMDS0:[]):cheatsOn()?CMDS0:[];
function cmdBtn(t,f,sel){const b=document.createElement('button');b.textContent=t;if(sel)b.className='sel';b.onmousedown=e=>e.preventDefault();b.onclick=()=>{f();$('#chatin').blur()};return b} /* 0.117: atalho de comando nao abre teclado do celular (sem foco no input) */
function renderCmds(){const v=$('#chatin').value,L=$('#cmdlist'),syn=$('#csyn');L.textContent='';
 if(!v.startsWith('/')){L.style.display='none';syn.textContent='';return}L.style.display='';
 const CMDL=cmdList(),q=v.slice(1).split(/\s/)[0].toLowerCase(),m=CMDL.find(c=>c.key===q);
 if(cmdSub<0){syn.textContent=m?m.syn:(CMDL.length?'/<comando>':'Comandos desativados');for(const [i,c] of CMDL.entries()){if(q&&!c.key.startsWith(q))continue;L.appendChild(cmdBtn(c.n+(c.sub?'  ›':''),()=>{if(c.sub){cmdSub=i;renderCmds()}else{$('#chatin').value=c.c;renderCmds()}}))}}
 else{const c=CMDL[cmdSub];syn.textContent=c.syn;L.appendChild(cmdBtn('‹ '+c.n,()=>{cmdSub=-1;renderCmds()}));for(const [n,cm] of c.sub)L.appendChild(cmdBtn(n,()=>{$('#chatin').value=cm;renderCmds()},v===cm))}}
function renderChatScreen(){const f=$('#chatfull');f.textContent='';for(const m of chatHist){const d=document.createElement('div');mcFmt(d,m);f.appendChild(d)}f.scrollTop=1e9;renderCmds()}
$('#chatin').addEventListener('input',()=>{cmdSub=-1;renderCmds()});$('#cslash').onclick=()=>{const i=$('#chatin');i.value='/';cmdSub=-1;renderCmds();i.blur()}; /* 0.117: barra nao abre teclado */
$('#cmute').onclick=()=>{chatMuted=!chatMuted;$('#cmute').textContent=chatMuted?'Ativar':'Silenciar'};
function tpTo(g){if(world.inf){me.pos=local(g);rebase(true);placeAt(local(g))}else{me.pos=[Math.max(1,Math.min(W-2,g[0])),Math.max(1,Math.min(H-3,g[1])),Math.max(1,Math.min(D-2,g[2]))];placeAt(me.pos)}me.vel=[0,0,0];me.peak=me.pos[1]}
function runCmd(t){if(!world)return;
 if(typeof MCUI!=='undefined'&&MCUI.customCommand(t))return; /* 0.79: comando de script antes dos do jogo */
 const a=t.slice(1).trim().split(/\s+/),c=(a[0]||'').toLowerCase();
 if(world.server){if(!isAdmin()){chat('Comandos desativados no servidor.');return}
  if(c==='gamemode'||c==='gm'){const m=(a[1]||'').toLowerCase();if(['sp','spec','spectator','espectador','3'].includes(m)){setSpec(true);return chat('Modo de jogo: espectador')}if(['c','creative','criativo','1'].includes(m)){setMode(true);return chat('Modo de jogo: criativo')}if(['a','adventure','aventura','2'].includes(m)){setAdv(true);return chat('Modo de jogo: aventura')}
  if(['s','survival','sobrevivencia','sobrevivência','0'].includes(m)){setMode(false);return chat('Modo de jogo: sobrevivência')}return chat('Uso: /gamemode <c|s|a|spectator>')}
  if(c==='tp'&&me.cr){}else return chat(me.cr?'Comando indisponível no servidor.':'Use /gamemode c para liberar comandos.')}
 else{if(!world.host){chat('Só o dono do mundo usa comandos.');return}if(!cheatsOn()){chat('Comandos desligados neste mundo.');return}
  if(c==='gamemode'||c==='gm'){const m=(a[1]||'').toLowerCase();if(['sp','spec','spectator','espectador','3'].includes(m)){setSpec(true);return chat('Modo de jogo: espectador')}if(['c','creative','criativo','1'].includes(m)){setMode(true);return chat('Modo de jogo: criativo')}if(['a','adventure','aventura','2'].includes(m)){setAdv(true);return chat('Modo de jogo: aventura')}
  if(['s','survival','sobrevivencia','sobrevivência','0'].includes(m)){setMode(false);return chat('Modo de jogo: sobrevivência')}return chat('Uso: /gamemode <c|s|a|spectator>')}}
 if(c==='weather'){const w={clear:0,rain:1,thunder:2}[a[1]];if(w===undefined)return chat('Uso: /weather <clear|rain|thunder>');setWeather(w);return chat('Clima: '+['limpo','chuva','tempestade'][w])}
 if(c==='time'){if(a[1]==='query')return chat('Hora do mundo: '+Math.floor(world.time)+' (dia '+world.days+')');const v=a[1]==='set'?a[2]:a[1],n={day:60,noon:102,night:330,midnight:402}[v]??(+v);if(v===undefined||!Number.isFinite(n))return chat('Uso: /time set <day|noon|night|midnight|número>');world.time=((n%600)+600)%600;if(v==='day'||v==='noon')setWeather(0);return chat('Hora definida')}
 if(c==='tp'||c==='teleport'){if(a[1]==='spawn'){tpTo(world.ws||(world.inf?spawnGlobal():findSpawn()));return chat('Teleportado para o spawn')}
  const ref=world.inf?global_(me.pos):me.pos,val=(s,i)=>s&&s[0]==='~'?ref[i]+(+s.slice(1)||0):i===1?intY(+s):+s,g=[val(a[1],0),val(a[2],1),val(a[3],2)];if(a.length<4||!g.every(Number.isFinite))return chat('Uso: /tp <x> <y> <z>  ou  /tp spawn');tpTo(g);return chat('Teleportado')}
 if(c==='setworldspawn'){world.ws=world.inf?global_(me.pos):me.pos.slice();return chat('Spawn do mundo definido')}
 chat('Comando desconhecido: /'+c)}
/* 0.31 clima estilo Minecraft: chuva 0,5-1 dia, intervalo 0,5-7,5 dias,
   chance pequena de tempestade; sem chuva em deserto/savana/badlands nem em
   outra dimensao; neve em bioma frio ou altitude alta. Dia do jogo = 600s. */
const DRY_BIOMES=new Set(['desert','savanna','badlands']),COLD_BIOMES=new Set(['snowy','taiga','mountains']);
function precipAt(x,z,y){const def=dimDef();if(!world||!world.weather||(!def.weather.rain&&!def.weather.snow))return 0;
 const b=biomeColSafe(Math.floor(x),Math.floor(z)),id=b&&b.id;
 if(dimOf()==='overworld'&&DRY_BIOMES.has(id))return 0; /* deserto/savana sem chuva, como sempre */
 if(def.weather.snow&&(COLD_BIOMES.has(id)||(y!==undefined&&y-(def.template==='overworld'?YOFF:0)>=90)))return 2; /* 2=neve */
 return def.weather.rain?1:0} /* 1=chuva, conforme weather do JSON */
function setWeather(w,dur){if(!world)return;world.weather=w|0;
 world.wxT=dur!==undefined?dur:(w?300+Math.random()*300:300+Math.random()*4200)}
function weatherTick(dt){if(!world||!world.host)return;
 if(world.wxT===undefined||!Number.isFinite(world.wxT))setWeather(world.weather|0);
 world.wxT-=dt;
 if(world.wxT<=0){if(world.weather)setWeather(0);else setWeather(Math.random()<.12?2:1);
  Net.broadcast({t:'time',v:world.time,days:world.days,w:world.weather|0})}
 if(world.weather===2&&Math.random()<dt/14){ /* raio da tempestade pode inflamar */
  const x=Math.floor(me.pos[0])+(Math.random()*33|0)-16,z=Math.floor(me.pos[2])+(Math.random()*33|0)-16;
  if(inb(x,1,z)){for(let y=H-2;y>1;y--){const id=get(x,y,z);if(isSolid(id)){if(flammable(id)&&get(x,y+1,z)===AIR&&fireConnected(x,y+1,z))edit(x,y+1,z,ID.fire);break}}}}}
/* 0.32: chuva/neve 3D NO MUNDO (sem overlay na tela). Gotas sao riscos
   verticais billboard ao redor do jogador, caindo do ceu ate o chao da
   coluna; so onde precipita, sem gota sob teto/caverna (sky baixo na coluna
   desliga a gota), pre-alocadas, sem alocacao por frame.
   0.119: chuva e neve 3x mais fortes (240->720 gotas, 160->480 flocos);
   tempestade = o dobro da chuva (1440) com nevoa; nevasca (tempestade em
   bioma frio) = o dobro da neve (960 flocos) com nevoa fechada, ruim de
   enxergar igual referencia dele, flocos visiveis. */
const PRECIP_N=1440,PRECIP_R=18,precipDrops=Array.from({length:PRECIP_N},()=>({x:0,y:-999,z:0,gy:0,sp:1,ph:Math.random()*6.28,on:false}));
let rainSndT=0,flash=0,nextFlash=6,precipMesh=null;const precipArr=[];
function precipGround(x,z){const top=Math.min(H-2,Math.floor(me.pos[1])+22);
 for(let y=top;y>1;y--){const id=get(Math.floor(x),y,Math.floor(z));
  if(isSolid(id)||isWater(id))return y+1}return Math.floor(me.pos[1])-12}
function precipRespawn(d,pr,anyY){d.x=me.pos[0]+(Math.random()*2-1)*PRECIP_R;
 d.z=me.pos[2]+(Math.random()*2-1)*PRECIP_R;
 const t=precipAt(d.x,d.z,me.pos[1]);d.on=t===pr;
 if(!d.on){d.y=-999;return}
 d.gy=precipGround(d.x,d.z);
 if(skyAt(Math.floor(d.x),Math.min(H-1,Math.floor(d.gy)),Math.floor(d.z))<8){d.on=false;d.y=-999;return} /* sob teto/caverna */
 d.sp=.85+Math.random()*.4;
 d.y=d.gy+(pr===2?(anyY?Math.random()*8:6+Math.random()*4):(anyY?Math.random()*14:10+Math.random()*4))} /* 0.119 neve nasce perto do olho, nao some la em cima */
function drawPrecip(dt,vp,yaw){const wv=world&&(dimDef().weather.rain||dimDef().weather.snow)?world.weather|0:0;
 const pr=wv?precipAt(me.pos[0],me.pos[2],me.pos[1]):0;
 if(!pr){for(const d of precipDrops)d.on=false;return}
 const snow=pr===2,storm=wv===2,n=snow?(storm?960:480):(storm?PRECIP_N:720),fall=snow?(storm?4.2:2.6):23; /* 0.119 3x; tempestade/nevasca o dobro */
 const rx=-Math.cos(yaw),rz=Math.sin(yaw),now=performance.now()/1000;
 for(let i=n;i<PRECIP_N;i++)precipDrops[i].on=false; /* 0.119 fora da contagem desliga */
 precipArr.length=0;const [u0,v0,u1,v1]=tileUV(30);
 for(let i=0;i<n;i++){const d=precipDrops[i];
  if(!d.on||Math.abs(d.x-me.pos[0])>PRECIP_R+2||Math.abs(d.z-me.pos[2])>PRECIP_R+2)precipRespawn(d,pr,!d.on);
  if(!d.on)continue;
  d.y-=fall*d.sp*dt;if(snow){d.x+=Math.sin(now*2+d.ph)*dt*(storm?2.6:.7);if(storm)d.z+=Math.cos(now*1.7+d.ph)*dt*1.8} /* 0.119 nevasca: floco voando de lado */
  if(d.y<=d.gy+.05){precipRespawn(d,pr,false);if(!d.on)continue}
  const w=snow?.05:.028,h=snow?.1:.85; /* 0.119 floco pontinho, nao retangulo */
  quad(precipArr,[[d.x-rx*w,d.y+h,d.z-rz*w],[d.x+rx*w,d.y+h,d.z+rz*w],[d.x+rx*w,d.y,d.z+rz*w],[d.x-rx*w,d.y,d.z-rz*w]],u0,v0,u1,v1,1,0,1)}
 if(!precipArr.length)return;
 precipMesh=mesh(new Float32Array(precipArr),precipMesh);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 gl.uniform3f(U.ov,1,1,0);gl.uniform3f(U.tint,...(snow?[1,1,1]:[.62,.74,1]));
 gl.uniform1f(U.al,snow?.95:(storm?.62:.5));gl.uniform1f(U.far,200); /* 0.119 floco/gota nao some na nevoa */gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 gl.uniformMatrix4fv(U.m,false,vp);draw(precipMesh);
 gl.uniform1f(U.al,1);gl.uniform3f(U.tint,1,1,1);gl.depthMask(true);gl.disable(gl.BLEND);
 if(!snow){rainSndT-=dt;if(rainSndT<=0){rainSndT=.14+Math.random()*.2;sfx('sand',.12)}} /* gotas batendo, perto */
 if(wv===2){nextFlash-=dt;if(nextFlash<0){flash=1;nextFlash=5+Math.random()*10;sfx('stone',.5)}if(flash>0)flash-=dt*2.5}}

function sendChat(){const m=$('#chatin').value.trim();$('#chatin').value='';go(null);if(!m)return;if(m[0]==='/'){runCmd(m);return}
 if(mcB('chatSend',{message:m}))return; /* 0.79: script barrou a mensagem */
 chat(profile.nick+': '+m);if(world.host)Net.broadcast({t:'chat',m:profile.nick+': '+m});else Net.send({t:'chat',m});
 mcA('chatSend',{message:m})}

function askDlg(t,yes){$('#dlgt').textContent=t;go('dlg');$('#dlgno').onclick=()=>go('settings');$('#dlgyes').onclick=()=>{yes();go('settings')}}
let askInline=false;
function renderWset(l){l=l||$('#settings #setlist');const sg=document.createElement('div');sg.className='card';sg.innerHTML='<div>Modo de jogo</div><div class="seg"></div>';const g=sg.querySelector('.seg');
 for(const [v,t] of [[1,'Sobrevivência'],[0,'Criativo']]){const b=document.createElement('button');b.textContent=t;b.className=!!world.survival===!!v?'sel':'';b.onclick=()=>{if(!!world.survival===!!v)return;
  if(!v&&!world.o?.cheatsAsked&&!wo('cheats')){askInline=true;renderSettings();return}
  setMode(!v);renderSettings()};g.appendChild(b)}l.appendChild(sg);
 if(askInline){const q=document.createElement('div');q.className='card';q.innerHTML='<div>Isso vai permitir os comandos! Continua?</div><div class="row"><button>Cancelar</button><button class="green">Continuar</button></div>';const [no,yes]=q.querySelectorAll('button');no.onclick=()=>{askInline=false;renderSettings()};yes.onclick=()=>{askInline=false;world.o=Object.assign({},world.o,{cheatsAsked:true});setMode(true);renderSettings()};l.appendChild(q)}
 for(const [k,t] of [['cheats','Comandos?'],['coords','Coordenadas?'],['days','Mostrar dias?'],['cycle','Ciclo de dias?'],['mobs','Nascer mobs?']]){const c=document.createElement('div');c.className='card opt';c.innerHTML='<div></div><button class="sw"></button>';c.firstChild.textContent=t;const b=c.querySelector('button');b.classList.toggle('on',wo(k));
  b.onclick=()=>{world.o=Object.assign({},world.o,{[k]:!wo(k)});b.classList.toggle('on',wo(k));if(k==='mobs'&&!wo('mobs'))mobs.length=0};l.appendChild(c)}}
/* ---------- pacote de texturas: textures/blocks, textures/items, textures/entity ---------- */
const _rs=renderSettings;renderSettings=function(){_rs();const l=$('#setlist');return;if(!l||l.querySelector('.texrow'))return;const c=document.createElement('div');c.className='card texrow';c.innerHTML='<div>Texturas (PNG)</div>';
 for(const [t,dir] of [['Pasta',true],['Arquivos',false]]){const b=document.createElement('button');b.textContent=t;const inp=document.createElement('input');inp.type='file';inp.accept='image/png';inp.multiple=true;if(dir)inp.webkitdirectory=true;inp.style.display='none';inp.onchange=()=>texFiles(inp.files);b.onclick=()=>inp.click();c.append(b,inp)}l.appendChild(c)};
function socRow(f,online){const st=Net.status[f.code]||'offline';
 const c=document.createElement('div');c.className='socrow'+(online?'':' offline');
 c.innerHTML='<div class="socavwrap"><img class="socav" alt="">'+(online?'<i class="socdot"></i>':'')+'</div><div class="soctx"><b></b><small></small></div><button class="socdots" title="Opções" aria-label="Opções do amigo">⋮</button>';
 c.querySelector('b').textContent=f.name;
 c.querySelector('small').textContent=online?(st.startsWith('no mundo')?('No mundo '+st.slice(9)):'Online'):(st==='...'?'Conectando...':'Offline');
 const im=c.querySelector('img');im.onerror=()=>{im.onerror=null;im.src=faceURL(defSkinCanvas)};im.src=f.av||faceURL(defSkinCanvas);
 const dots=c.querySelector('.socdots');
 dots.onclick=e=>{e.stopPropagation();const old=c.querySelector('.socmenu');$$('.socmenu').forEach(m=>m.remove());if(old)return;
  const m=document.createElement('div');m.className='socmenu';
  const mk=(t,fn,cls)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;b.onclick=ev=>{ev.stopPropagation();m.remove();fn()};m.appendChild(b)};
  if(st.startsWith('no mundo')&&!(world&&!world.host&&Net.inCode===f.code))mk('Entrar no mundo dele',()=>Net.join(f.code));
  if(world)mk('Convidar pro meu mundo',()=>Net.invite(f.code));
  mk('Copiar código',()=>{navigator.clipboard?.writeText(f.code).then(()=>toast('Código copiado'),()=>toast(f.code))});
  mk('Excluir amigo',()=>{profile.friends=profile.friends.filter(a=>a!==f);saveProfile();renderFriends()},'red');
  c.appendChild(m)};
 return c}
window.__presenceFriends=list=>{let mudou=false;for(const x of list||[]){const f=profile.friends.find(a=>a.code===x.code);if(!f)continue;const st=x.world&&x.world.name?'no mundo '+String(x.world.name).slice(0,20):'online';if(Net.status[x.code]!==st){Net.setStatus(x.code,st,true);mudou=true}if(x.world&&x.world.mode)f.worldMode=x.world.mode}if(mudou){renderFriends();if(screen==='worlds')renderWorlds()}}; /* 0.124: presenca confirma online, nunca derruba sozinha */
function updateSocialCount(){const n=profile.friends.filter(f=>{const st=Net.status[f.code]||'';return st==='online'||st.startsWith('no mundo')}).length;
 const b=$('#wsocial');if(b)b.textContent=n?'Social ('+n+')':'Social'}
let _socSig='';function renderFriends(){const l=$('#friendlist');if(!l)return;
 {const sig=JSON.stringify([profile.nick,world?world.name:'',($('#friendsearch')||{}).value||'',profile.friends.map(f=>[f.code,f.name,Net.status[f.code]||'',f.av?1:0])]);if(sig===_socSig&&l.children.length&&!document.querySelector('.socmenu')){updateSocialCount();return}_socSig=sig} /* 0.124: igual nao re-renderiza (sem piscar) */
 const me=$('#socme');if(me){me.textContent='';const c=document.createElement('div');c.className='socrow';
  c.innerHTML='<div class="socavwrap"><img class="socav" alt=""><i class="socdot"></i></div><div class="soctx"><b></b><small></small></div>';
  c.querySelector('img').src=myAvatar()||faceURL(defSkinCanvas);
  c.querySelector('b').textContent=profile.nick+' (Você)';
  c.querySelector('small').textContent=world?('No mundo '+world.name):'Nos Menus do Star Block';
  me.appendChild(c)}
 const q=(($('#friendsearch')||{}).value||'').trim().toLowerCase();
 const all=profile.friends.filter(f=>!q||f.name.toLowerCase().includes(q)||f.code.toLowerCase().includes(q));
 const isOn=f=>{const st=Net.status[f.code]||'';return st==='online'||st.startsWith('no mundo')};
 const on=all.filter(isOn),off=all.filter(f=>!isOn(f));
 l.textContent='';
 const sec=(t,cls,list,online)=>{const h=document.createElement('div');h.className='socstrip '+cls;h.textContent=t+' ('+list.length+')';l.appendChild(h);
  const box=document.createElement('div');box.className='soclist'+(online?'':' offlist');
  if(!list.length)box.innerHTML='<div class="socempty">'+(q?'Ninguém com esse nome.':online?'Nenhum amigo online agora.':'Nenhum amigo offline.')+'</div>';
  for(const f of list)box.appendChild(socRow(f,online));l.appendChild(box)};
 sec('Online','on',on,true);sec('Offline','off',off,false);
 if(!profile.friends.length){const d=document.createElement('div');d.className='socempty';d.textContent='Nenhum amigo ainda. Toque na engrenagem e troque os códigos.';l.appendChild(d)}
 updateSocialCount();updateProfileCard()}
/* 0.89: contagem REAL de online (presenca Firebase em js/online.js); n=null = sem sinal (sem conta/internet), mostra traco, nunca numero inventado */
function setOnlineCount(n){const e=$('#onlinecount span');if(e)e.textContent='Online '+(typeof n==='number'&&isFinite(n)?Math.max(0,n|0):'—')}
window.setOnlineCount=setOnlineCount;
/* 0.97: admin clicando no Online abre quem ta online + todas as contas
   (avatar/nick/codigo); jogador comum nao abre lista nenhuma */
function admFace(skin,img){img.src=faceURL(defSkinCanvas);if(!skin||typeof skin!=='string'||!skin.startsWith('data:image/png'))return; /* 0.110: sem skin = avatar PADRAO, nunca o do dono repetido (print dele) */
 const i=new Image();i.onload=()=>{try{const k=i.width/64;if(!(k>0))return;const c=document.createElement('canvas');c.width=c.height=36;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(i,8*k,8*k,8*k,8*k,2,2,32,32);g.drawImage(i,40*k,8*k,8*k,8*k,0,0,36,36);img.src=c.toDataURL('image/png')}catch{}};i.src=skin} /* skin HD escala junto */
function renderAdminOnline(list){const box=$('#admonlist');if(!box)return;box.textContent='';
 const row=a=>{const r=document.createElement('div');r.className='admonrow';
  const im=document.createElement('img');im.alt='';admFace(a.skin,im);
  const tx=document.createElement('div');tx.className='tx';const b=document.createElement('b');b.textContent=a.nick||'Jogador';
  const s=document.createElement('small');s.textContent=(a.code?'Código '+a.code+' · ':'')+(a.online?'Online agora':(a.lastSeen?'Visto '+new Date(a.lastSeen).toLocaleString('pt-BR'):'Nunca entrou'))+(a.capeId?' · capa '+a.capeId:'');
  tx.append(b,s);const d=document.createElement('i');d.className='admondot '+(a.online?'on':'off');r.append(im,tx,d);return r};
 const sec=(t,arr)=>{const h=document.createElement('div');h.className='admonsec';h.textContent=t+' ('+arr.length+')';box.appendChild(h);
  if(!arr.length){const s=document.createElement('small');s.textContent='Ninguém.';box.appendChild(s)}arr.forEach(a=>box.appendChild(row(a)))};
 sec('Online agora',list.filter(a=>a.online));sec('Todas as contas',list)}
window.renderAdminOnline=renderAdminOnline;
{const oc=$('#onlinecount');if(oc)oc.onclick=()=>{if(window.Online&&Online.isAdmin)Online.openAdminOnline()}} /* sem admin: clique nao faz nada */
function updateProfileCard(){const f=$('#profileface'),n=$('#profilename'),st=$('#profilestate');if(!f||!n)return;
 const av=myAvatar();if(av&&f.src!==av)f.src=av;n.textContent=profile.nick;
 if(st){let wn='';try{wn=world?world.name:''}catch{}st.textContent=wn?('No mundo '+wn):'Nos Menus do Star Block'}}
window.updateProfileCard=updateProfileCard;
$('#addf').onclick=()=>{const code=$('#fcode').value.trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(code))return toast('O código tem 6 letras/números');if(code===profile.code)return toast('Esse é o seu código');
 if(!profile.friends.some(f=>f.code===code)){profile.friends.push({code,name:'Amigo'});saveProfile()}$('#fcode').value='';renderFriends();Net.start().then(ok=>ok&&Net.pingFriends())};
$('#nick').value=profile.nick;$('#nick').addEventListener('input',e=>{e.target.value=cleanNick(e.target.value)});$('#nick').onchange=e=>{const n=cleanNick(e.target.value);if(n.length<3){e.target.value=profile.nick;return toast('Nick: só letras e números, de 3 a 10')}profile.nick=n;e.target.value=n;saveProfile();updateProfileCard();if(window.Online)Online.syncProfile()};
$('#mycode').textContent=profile.code;$('#copy').onclick=()=>navigator.clipboard?.writeText(profile.code).then(()=>toast('Código copiado'),()=>toast(profile.code));

/* ---------- telas ---------- */
let screen='title',back='title';
function go(id){if(id==='title'){try{stopEmote();wardEmote=null}catch{}}uiReset(id); /* 0.50: abrir UI reseta SO o player dela, pose padrao */
 if(id==='voice')Voice.render();screenT=performance.now();$('#itemname').style.display='none';if(screen==='inv'&&id!=='inv')flushInv();if((id==='friends'||id==='settings')&&!['friends','settings','controls','auth','assistcfg'].includes(screen))back=screen;if(id==='settings'&&!['friends','settings','controls','assistcfg'].includes(screen)&&world&&!world.server)tab='Mundo';
 screen=id;if(editing)endEdit();$$('.screen').forEach(s=>s.classList.toggle('on',s.id===id));$('#hud').style.display=world&&!id?'block':'none';syncHudUI();$('#tags').style.display=id?'none':'';
 {const _snk=held.sneak;for(const k in held)held[k]=false;held.sneak=_snk;joy.x=joy.y=0;$('[data-b=sneak]').classList.toggle('lock',!!_snk);press.run=false;$('.tb[data-b=sprint]').classList.remove('lock')} /* 0.117: fica agachado mesmo abrindo menu */
 if(id&&document.pointerLockElement)document.exitPointerLock();
 if(id==='title')updateProfileCard();if(id==='worlds'){renderWorlds();tabSel(0);Net.start().then(ok=>ok&&Net.pingFriends())} /* 0.124: aba Mundos busca mundo dos amigos ao abrir */if(id==='friends'){renderFriends();Net.start().then(ok=>ok&&Net.pingFriends())}if(id==='settings')renderSettings();
 if(id==='plugins'&&typeof Minipack!=='undefined')Minipack.refresh().then(renderPlugins);if(id==='pause'){wantThumb=true;saveWorld()}
 if(id==='emotes')renderEmotePanel();if(id==='record'&&window.Recorder)Recorder.render();if(id==='chat'){cmdSub=-1;renderChatScreen()}if(id==='inv')renderInv();if(id==='wardrobe')updateWardrobe();if(id==='loja'){renderLoja();if(window.HotTex)HotTex.schedule('loja')} /* 0.84: LOJA armario; 0.91: checa textura nova ao abrir */if(id==='controls')renderControls();if(id==='assistcfg')renderAssist();applyCfg()}
$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));$$('[data-close]').forEach(b=>b.onclick=()=>go(null));
$('#friendsx').onclick=$('#setx').onclick=()=>go(back);$('#resume').onclick=()=>go(null);$('#quit').onclick=()=>quitWorld(true); /* 0.82: Salvar e sair com loading 5-7s */
$('#chatsend').onclick=sendChat;
function tabSel(i){$('#wbody').style.display=i===0?'':'none';$('#rbody').style.display=i===1?'':'none';$('#sbody').style.display=i===2?'':'none';
 $('#wtabw').classList.toggle('sel',i===0);$('#wtabrealm').classList.toggle('sel',i===1);$('#wtabsrv').classList.toggle('sel',i===2)}
$('#wtabw').onclick=()=>tabSel(0);$('#wtabrealm').onclick=()=>tabSel(1);$('#wtabsrv').onclick=()=>tabSel(2);
$('#realmtosrv').onclick=()=>tabSel(2);$('#starcat').onclick=()=>Net.server();
$('#wgridbtn').onclick=()=>{const l=$('#worldlist');const one=l.style.gridTemplateColumns==='1fr';l.style.gridTemplateColumns=one?'':'1fr';toast(one?'Grade de mundos':'Lista de mundos')};
/* 0.43 social lateral: abas pessoas/gerenciar, busca, toque fora fecha */
function socTab(manage){$('#socpeople').style.display=manage?'none':'';$('#socmanage').style.display=manage?'':'none';
 $('#soctabpeople').classList.toggle('sel',!manage);$('#soctabmanage').classList.toggle('sel',!!manage)}
$('#soctabpeople').onclick=()=>socTab(false);$('#soctabmanage').onclick=()=>socTab(true);
$('#friendsearch').addEventListener('input',()=>renderFriends());
$('#friends').addEventListener('click',e=>{if(e.target.id==='friends')go(back);if(!e.target.closest('.socrow'))$$('.socmenu').forEach(m=>m.remove())});
$('#profilecard').onclick=()=>go('friends');updateProfileCard();
{const gv=$('#gamever');if(gv){let v='';try{v=window.MinicraftNative&&MinicraftNative.appVersion?MinicraftNative.appVersion():''}catch{}if(!v)v=(APPV.match(/-([\d.]+)$/)||['',''])[1];gv.textContent=v?'v '+v:''}} /* 0.30: versao real no canto esquerdo embaixo */
{const SPLASHES=['Star Block!','Boa Sorte!','Bem-vindo!','Bem-vindo de volta!','Cuidado com o creeper!','Diamante logo ali!','Não cave pra baixo!','Boa mineração!','Chama os amigos!','Protege tua área!','BedWars em breve!','SkyWars em breve!','Faz teu plugin!','Importa um pack!','Sobrevive à noite!','Boa construção!'];
 let si=Math.floor(Math.random()*SPLASHES.length);const sp=$('#splash');
 const mostraSplash=()=>{sp.textContent=SPLASHES[si];
  sp.style.fontSize=(SPLASHES[si].length>18?2.5:SPLASHES[si].length>13?3:3.4)+'vmin'};
 mostraSplash(); /* 0.80: splash igual Minecraft, sorteia na abertura e troca a cada 4s na inicial */
 setInterval(()=>{if(!$('#title').classList.contains('on'))return;
  let n;do{n=Math.floor(Math.random()*SPLASHES.length)}while(n===si);si=n;mostraSplash()},4000)}
$('#chatin').addEventListener('keydown',e=>{if(e.key==='Enter')sendChat()});


/* ---------- conquistas ---------- */
const ACH_ICONS={
 log:'<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" fill="#6b4a2b"/><rect x="4" y="5" width="5" height="14" fill="#c8a165"/><circle cx="6.5" cy="12" r="1.8" fill="none" stroke="#6b4a2b" stroke-width="1.4"/></svg>',
 planks:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" fill="#b0894f"/><path d="M3 9h18M3 14h18M9 4v5M15 9v5M9 14v6" stroke="#6b4a2b" stroke-width="1.6"/></svg>',
 pick:'<svg viewBox="0 0 24 24"><path d="M3 8Q12 1 21 8l-2 2Q12 5 5 10z" fill="#b0894f"/><rect x="10.8" y="7" width="2.6" height="14" fill="#6b4a2b" transform="rotate(12 12 12)"/></svg>',
 stonepick:'<svg viewBox="0 0 24 24"><path d="M3 8Q12 1 21 8l-2 2Q12 5 5 10z" fill="#8a8b8d"/><rect x="10.8" y="7" width="2.6" height="14" fill="#6b4a2b" transform="rotate(12 12 12)"/></svg>',
 coal:'<svg viewBox="0 0 24 24"><path d="M6 15l3-7 6-2 4 6-3 7H8z" fill="#222"/><path d="M9 9l3 3M14 8l1 5" stroke="#555" stroke-width="1.6"/></svg>',
 sword:'<svg viewBox="0 0 24 24"><path d="M4 20L16 8l4-4-1 5L8 20z" fill="#d0d1d4"/><rect x="3" y="16" width="6" height="2.4" fill="#6b4a2b" transform="rotate(-45 6 17)"/></svg>',
 monster:'<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="14" fill="#4a7c3a"/><rect x="8" y="9" width="3" height="3" fill="#111"/><rect x="14" y="9" width="3" height="3" fill="#111"/><rect x="9" y="15" width="7" height="2" fill="#2e5224"/></svg>',
 bricks:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" fill="#9a4a3a"/><path d="M3 10h18M3 15h18M9 5v5M15 10v5M9 15v4" stroke="#d8cfc4" stroke-width="1.6"/></svg>',
 apple:'<svg viewBox="0 0 24 24"><path d="M12 7c1-3 4-4 6-3-1 3-3 4-6 3z" fill="#5da33c"/><path d="M12 8c-4-3-9 1-8 6 1 4 4 7 8 6 4 1 7-2 8-6 1-5-4-9-8-6z" fill="#c33636"/></svg>',
 shield:'<svg viewBox="0 0 24 24"><path d="M12 2l8 3v7c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V5z" fill="#8a8b8d"/><path d="M12 5l5 2v5c0 3.4-2.2 5.8-5 7-2.8-1.2-5-3.6-5-7V7z" fill="#5da33c"/></svg>'};
const ACHIEVEMENTS=[
 ['so-lenhador','Só Lenhador','Pegue um tronco de madeira',10,'log'],
 ['maos-a-obra','Mãos à Obra','Pegue ou faça tábuas de madeira',10,'planks'],
 ['ferramentas','Ferramentas','Pegue ou faça uma ferramenta',10,'pick'],
 ['idade-da-pedra','Idade da Pedra','Pegue ou faça uma picareta de pedra',20,'stonepick'],
 ['minerador','Minerador','Pegue carvão',20,'coal'],
 ['cacador','Caçador','Mate um mob passivo',10,'sword'],
 ['cacador-de-monstros','Caçador de Monstros','Mate um mob hostil',20,'monster'],
 ['construtor','Construtor','Coloque 50 blocos',20,'bricks'],
 ['barriga-cheia','Barriga Cheia','Coma qualquer comida',10,'apple'],
 ['sobrevivente','Sobrevivente','Entre em um mundo de sobrevivência',10,'shield']];
const achState=(()=>{const s=store.get('achievements',{});return{done:(s&&typeof s.done==='object'&&s.done)||{},prog:(s&&typeof s.prog==='object'&&s.prog)||{}}})();
const achSave=()=>store.set('achievements',achState);
const achById=id=>ACHIEVEMENTS.find(a=>a[0]===id);
let achTab='all',achQueue=[],achShowing=false,achLastHit=null;
function achStats(){const total=ACHIEVEMENTS.length,done=ACHIEVEMENTS.filter(a=>achState.done[a[0]]).length,pts=ACHIEVEMENTS.reduce((s,a)=>s+(achState.done[a[0]]?a[3]:0),0),max=ACHIEVEMENTS.reduce((s,a)=>s+a[3],0);return{total,done,pts,max,pct:total?Math.round(done/total*100):0}}
function achDone(id){const a=achById(id);if(!a||achState.done[id])return false;achState.done[id]=Date.now();achSave();achQueue.push(a);achPopNext();if(screen==='achievements')renderAch();return true}
function achPopNext(){if(achShowing||!achQueue.length)return;const a=achQueue.shift(),el=$('#achpop');if(!el)return;achShowing=true;
 el.innerHTML='<div class="achpopin"><div class="achic">'+ACH_ICONS[a[4]]+'</div><div><b>Conquista Concluída</b><span></span></div></div>';
 el.querySelector('span').textContent=a[1];requestAnimationFrame(()=>el.classList.add('show'));
 try{blip(880);setTimeout(()=>blip(1174),140);setTimeout(()=>blip(1568),280)}catch{}
 setTimeout(()=>{el.classList.remove('show');setTimeout(()=>{achShowing=false;achPopNext()},480)},4000)}
function achItem(id){if(!id)return;const key=Object.keys(ID).find(k=>ID[k]===id)||'';
 if(LOGROT[id]||LOGBASE[id]||/_log$/.test(key))achDone('so-lenhador');
 if(/_planks$/.test(key)||key==='planks')achDone('maos-a-obra');
 const t=TOOLS[id];if(t){achDone('ferramentas');if(t.k===1&&t.t===1)achDone('idade-da-pedra')}
 if(key==='coal')achDone('minerador')}
function achScan(){for(const arr of [inv,arm,off])for(const s of arr)if(s&&s.id)achItem(s.id)}
function achKill(type){const K=MOBS[type];if(!K)return;achDone(K.hostile?'cacador-de-monstros':'cacador')}
function achPlace(){if(achState.done.construtor)return;achState.prog.placed=(achState.prog.placed|0)+1;if(achState.prog.placed>=50){achSave();achDone('construtor')}else if(achState.prog.placed%5===0)achSave()}
function achEnter(w){if(w&&w.teste)return;if(w&&w.survival)achDone('sobrevivente');achScan()} /* 0.73: teste nao mexe nas conquistas dele */
function renderAch(){const st=achStats();$('#achpct').textContent=st.pct+'%';$('#achcount').textContent=st.done+' de '+st.total+' concluído';
 $('#achbarfill').style.width=st.pct+'%';$('#achprog').textContent=st.total-st.done;$('#achpoints').textContent=st.pts+'/'+st.max;
 $$('#achtabs button').forEach(b=>b.classList.toggle('sel',b.dataset.achtab===achTab));
 const list=ACHIEVEMENTS.filter(a=>achTab==='all'||(achTab==='done')===!!achState.done[a[0]]);
 $('#achlist').innerHTML=list.length?list.map(a=>{const done=!!achState.done[a[0]];
  const prog=a[0]==='construtor'&&!done?' ('+Math.min(50,achState.prog.placed|0)+'/50)':'';
  return '<div class="achrow '+(done?'done':'locked')+'"><div class="achic">'+ACH_ICONS[a[4]]+'</div><div class="achtx"><b></b><small></small></div><div class="achpts">'+a[3]+'<small>'+(done?'Concluída':'Bloqueada')+'</small></div></div>'}).join(''):'<div class="achempty">Nada aqui ainda.</div>';
 [...$('#achlist').querySelectorAll('.achrow')].forEach((row,i)=>{const a=list[i];row.querySelector('b').textContent=a[1];row.querySelector('small').textContent=a[2]+(a[0]==='construtor'&&!achState.done[a[0]]?' ('+Math.min(50,achState.prog.placed|0)+'/50)':'')})}
$('#achbtn').onclick=()=>{achScan();renderAch();go('achievements')};
/* 0.87: Reportar bug (texto + imagem da galeria -> webhook do Discord dele)
   e botao Discord na tela inicial, perto das conquistas */
const BUG_HOOK='https://discord.com/api/webhooks/1587809758231142472/rWGnUqJNbORtu7bLDn1uROjI2uKtwYVq3OabyeOxW-CuhizQu-c4RB2_Fh-UofS9XBln';
let bugImg=null;
$('#bugbtn').onclick=()=>go('bugreport');
$('#discordbtn').onclick=()=>window.open('https://discord.gg/6pcqGVBtHn','_blank');
$('#bugfile').addEventListener('change',ev=>{const f=ev.target.files&&ev.target.files[0],st=$('#bugstatus'),pv=$('#bugprev');
 if(!f){bugImg=null;pv.style.display='none';return}
 if(!/^image\//.test(f.type)){bugImg=null;pv.style.display='none';st.textContent='Isso não é uma imagem. Escolhe uma imagem da galeria.';return}
 if(f.size>10*1024*1024){bugImg=null;pv.style.display='none';st.textContent='Imagem muito grande (máximo 10 MB).';return}
 bugImg=f;pv.src=URL.createObjectURL(f);pv.style.display='block';st.textContent='Imagem pronta pra enviar.'});
$('#bugsend').onclick=async()=>{const st=$('#bugstatus'),btn=$('#bugsend'),txt=$('#bugtext').value.trim();
 if(!txt&&!bugImg){st.textContent='Escreve o bug ou escolhe uma imagem primeiro.';return}
 const ver=(APPV.match(/-([\d.]+)$/)||['',''])[1];
 const content=('**Report de bug — Star Block v'+ver+'**\nNick: '+profile.nick+(txt?'\n\n'+txt:'')).slice(0,1900);
 const fd=new FormData();fd.append('payload_json',JSON.stringify({content,username:'Star Block — Reportar bug'}));
 if(bugImg)fd.append('file',bugImg,bugImg.name||'bug.png');
 btn.disabled=true;st.textContent='Enviando...';
 try{const r=await fetch(BUG_HOOK,{method:'POST',body:fd});
  if(!r.ok)throw new Error('HTTP '+r.status);
  st.textContent='Report enviado. Valeu por avisar!';
  $('#bugtext').value='';bugImg=null;$('#bugfile').value='';$('#bugprev').style.display='none';
 }catch(err){st.textContent='Não deu pra enviar. Confere a internet e tenta de novo.'}
 btn.disabled=false};

$$('#achtabs button').forEach(b=>b.onclick=()=>{achTab=b.dataset.achtab;renderAch()});

/* vestiário */
let walking=true;
/* 0.50: cada UI tem SEU player (pose/giro/zoom/emote/capa proprios).
   Antes um preYaw/prePitch/preZoom global vazava de uma tela pra outra:
   girar o boneco na inicial deixava ele virado no inventario/pausa. */
const UIP0=()=>({yaw:.5,pitch:0,vel:0,zoom:1,drag:false});
const UIP={title:UIP0(),wardrobe:UIP0(),inv:UIP0(),pause:UIP0(),loja:UIP0()}; /* 0.84: loja tambem tem seu player */
const uiReset=id=>{if(UIP[id])UIP[id]=UIP0()};
const uiArmor=()=>arm.map(x=>x?x.id:0);
const uiArmorUI=()=>{const a=uiArmor();return [0,isElytraId(a[1])?a[1]:0,0,0]}; /* 0.100: SO vestiario mostra elitra; title/pause/loja sem armadura nem elitra (capa/cosmeticos ficam); inventario e mundo mostram tudo */
/* skins predefinidas (pasta skins/): [arquivo, nome]; card = imagem plana (snapshot
   2D) do boneco 3D vestindo a skin, gerado 1x no canvas GL principal e cacheado */
const SKINS=[['trending-01-Dark1nfinity','Dark1nfinity'],['trending-02-skin','Trending 2'],['trending-03-skin','Trending 3'],['trending-04-XhereX','XhereX'],['trending-05-pvow','pvow'],['trending-06-Javontex','Javontex'],['trending-07-skin','Trending 7'],['trending-08-Aphelidiales','Aphelidiales'],['trending-09-crybnby','crybnby'],['trending-10-Lastress','Lastress'],['pvp-01-Straight','Straight'],['pvp-02-KinovaKNV','KinovaKNV'],['pvp-03-RiceFarmer11','RiceFarmer11'],['pvp-04-pvp','PvP 4'],['pvp-05-skracker','skracker'],['pvp-06-MewgueL','MewgueL'],['pvp-07-pvp','PvP 7'],['pvp-08-tihenzy','tihenzy'],['pvp-09-pvp','PvP 9'],['pvp-10-pvp','PvP 10'],['moe-01-Raydiance101','Raydiance101'],['moe-02-moe','Moe 2'],['moe-03-geia','geia'],['moe-04-xbb','xbb'],['moe-05-luvcie','luvcie'],['moe-06-SyncSc','SyncSc'],['moe-07-moe','Moe 7'],['moe-08-Mazielx','Mazielx'],['moe-09-nvura','nvura'],['moe-10-Lastress','Lastress Moe']];
const skinCat=f=>f.split('-')[0];
let skinFilter='all';
const skinPrevCache=new Map(),skinPrevQ=[];let skinPrevTex=null;
function queueSkinPrev(file,canvas){if(skinPrevCache.has(file)){canvas.getContext('2d').drawImage(skinPrevCache.get(file),0,0);return}
 if(skinPrevQ.some(q=>q.file===file&&q.canvas===canvas))return;skinPrevQ.push({file,canvas})}
/* snapshot renderiza SINCRONO no frame do vestiario (max 2/frame, sem pico e sem
   mexer no GL no meio de outro frame); a imagem carrega antes, em paralelo */
function pumpSkinPrev(cw,ch){let done=0;
 for(let i=skinPrevQ.length-1;i>=0&&done<2;i--){const q=skinPrevQ[i];
  if(skinPrevCache.has(q.file)){skinPrevQ.splice(i,1);if(q.canvas.isConnected)q.canvas.getContext('2d').drawImage(skinPrevCache.get(q.file),0,0);continue}
  if(!q.img){if(!q.loading){q.loading=true;loadImg('skins/'+q.file+'.png').then(im=>{q.img=im}).catch(()=>{q.img=false})}continue}
  skinPrevQ.splice(i,1);if(!q.img||!(q.img.width===64&&(q.img.height===64||q.img.height===32)))continue;
  const src=normalizeSkin(q.img),slim=q.img.height===64&&src.getContext('2d').getImageData(54,20,1,1).data[3]===0;
  skinPrevTex=texture(src,skinPrevTex||undefined);
  const W=128,H=192;gl.enable(gl.SCISSOR_TEST);gl.viewport(0,0,W,H);gl.scissor(0,0,W,H);
  gl.clearColor(.49,.70,.91,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(U.day,1);gl.uniform1f(U.br,.2);gl.uniform1f(U.far,100);gl.uniform3f(U.fog,0,0,0);
  drawPlayer(chain(persp(.62,W/H,.1,50),T(0,-.92,-3.6)),{tex:skinPrevTex,cape:null,slim},[0,0,0],.55,0,0,0,1,0);
  gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,cw,ch);
  const snap=document.createElement('canvas');snap.width=W;snap.height=H;
  snap.getContext('2d').drawImage(cv,0,ch-H,W,H,0,0,W,H);skinPrevCache.set(q.file,snap);done++;
  if(q.canvas.isConnected)q.canvas.getContext('2d').drawImage(snap,0,0)}}
const skinPrevIO=('IntersectionObserver'in window)?new IntersectionObserver(es=>{for(const en of es)if(en.isIntersecting){queueSkinPrev(en.target.dataset.skin,en.target.querySelector('canvas'));skinPrevIO.unobserve(en.target)}},{root:$('#wardrobe .wardbody'),rootMargin:'120px'}):null;
function renderSkins(){const g=$('#skingrid');if(!g)return;g.textContent='';
 for(const[file,name]of SKINS){if(skinFilter!=='all'&&skinCat(file)!==skinFilter)continue;
  const b=document.createElement('button');b.className='skincard'+(profile.skinId===file?' sel':'');b.dataset.skin=file;b.title=name;
  const c=document.createElement('canvas');c.width=128;c.height=192;const s=document.createElement('small');s.textContent=name;
  b.append(c,s);b.onclick=()=>applyPresetSkin(file,name);g.appendChild(b);
  if(skinPrevCache.has(file))c.getContext('2d').drawImage(skinPrevCache.get(file),0,0);
  else if(skinPrevIO)skinPrevIO.observe(b);else queueSkinPrev(file,c)}}
async function applyPresetSkin(file,name){try{const r=await fetch('skins/'+file+'.png');if(!r.ok)throw 0;
  const blob=await r.blob();
  const url=await new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=rej;f.readAsDataURL(blob)});
  const img=await loadImg(url);if(!(img.width===64&&(img.height===64||img.height===32)))return toast('Skin inválida');
  const c=normalizeSkin(img);profile.slim=img.height===64&&c.getContext('2d').getImageData(54,20,1,1).data[3]===0;
  profile.skin=url;profile.skinId=file;saveProfile();await setLook(myLook,profile.skin,profile.cape,profile.slim);
  updateWardrobe();toast('Skin aplicada: '+name)}catch{toast('Não consegui carregar essa skin')}}
$$('#skinfilter button').forEach(b=>b.onclick=()=>{skinFilter=b.dataset.sf;$$('#skinfilter button').forEach(x=>x.classList.toggle('sel',x===b));renderSkins()});
function updateWardrobe(){$('#slim').textContent='Braços: '+(profile.slim?'finos':'normais');renderSkins();}
function upload(input,kind){input.onchange=async()=>{const file=input.files[0];input.value='';if(!file)return;if(file.size>100000)return toast('Arquivo grande demais para uma skin/capa');
  const url=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(file)});
  let img;try{img=await loadImg(url)}catch{return toast('PNG inválido')}
  if(kind==='skin'){if(!(img.width===64&&(img.height===64||img.height===32)))return toast('A skin precisa ser 64x64 ou 64x32');const c=normalizeSkin(img);profile.slim=img.height===64&&c.getContext('2d').getImageData(54,20,1,1).data[3]===0}
  else if(!(img.width===64&&img.height===32))return toast('A capa precisa ser 64x32');
  profile[kind]=url;if(kind==='skin')profile.skinId=null;saveProfile();await setLook(myLook,profile.skin,profile.cape,profile.slim);updateWardrobe();toast(kind==='skin'?'Skin aplicada':'Capa aplicada');if(kind==='cape')renderCapes()}}
upload($('#fskin'),'skin');/* capa: só pelo Firebase (js/online.js), sem upload e sem capa fixa */
const relook=()=>{saveProfile();setLook(myLook,profile.skin,profile.cape,profile.slim);updateWardrobe()};
/* nenhuma capa fixa no jogo: renderCapes real vem de js/online.js (Firebase) */
function renderCapes(){const g=$('#capegrid');if(g)g.textContent='';const st=$('#capestate');if(st)st.textContent='As capas vêm da sua conta no Firebase.'}
/* 0.84: LOJA vira armario (suas coisas, nada pra comprar): cards
   Emotes/Capas/Skin com o que ele ja tem, abrindo o vestiario na aba. */
let wardBack=null;
function renderLoja(){$$('[data-sbcat]').forEach(b=>b.classList.toggle('sel',b.dataset.sbcat==='loja'));const em=EMOTES.filter(x=>emoteUnlocked(x)).length;
 const a=$('#lojaemotes');if(a)a.textContent=em?em+' de '+EMOTES.length+' liberados':'Nenhum liberado ainda';
 const c=$('#lojacapes'),n=window.__capeCount??(profile.capeId?1:0);
 if(c)c.textContent=n?n+(n===1?' capa sua':' capas suas'):'Nenhuma capa ainda';
 const s=$('#lojaskin');if(s)s.textContent=profile.skinId||(profile.skin?'Skin carregada':'Skin padrão')}
$$('[data-ward]').forEach(b=>b.onclick=()=>{wardBack='loja';go('wardrobe');wTab(+b.dataset.ward)});
$('#lojaback').onclick=()=>go(world?'pause':'title');
function wTab(i){const wt=$('#wardtitle');if(wt)wt.textContent=['Skin','Capas','Emotes'][i]; /* 0.84: nome na barra muda (Loja/Emotes/Capas/Skin) */$('#wskinbox').style.display=i===0?'flex':'none';$('#wcapebox').style.display=i===1?'flex':'none';$('#wemotebox').style.display=i===2?'flex':'none';$$('[data-sbcat]').forEach(b=>b.classList.toggle('sel',b.dataset.sbcat===String(i))); /* 0.84: categoria ativa no header */if(i===1){renderCapes();if(window.HotTex)HotTex.schedule('capas')}if(i===2)renderWardEmotes()}
function emoteBtn(e,fn){const un=emoteUnlocked(e),b=document.createElement('button');b.className='emoteslot'+(un?'':' locked');const nm=document.createElement('small');nm.className='emname';nm.textContent=e[1];b.appendChild(nm);if(!un){const lk=document.createElement('small');lk.className='emlock';lk.textContent='Bloqueado';b.appendChild(lk)}b.onclick=()=>fn(e);return b}
/* 7 slots equipados da roda (config local); nenhum emote vem liberado, slot com bloqueado esvazia */
function emoteSlots(){let a=Array.isArray(cfg.emoteSlots)?cfg.emoteSlots.slice(0,7):[];
 while(a.length<7)a.push(null);
 a=a.map(id=>{const e=EMOTES[emoteIdx(id)];return e&&emoteUnlocked(e)?id:null});
 cfg.emoteSlots=a;return a}
function renderEmotePanel(){const g=$('#emwheel');if(!g)return;g.textContent='';
 emoteSlots().forEach((id,i)=>{const e=id?EMOTES[emoteIdx(id)]:null,b=document.createElement('button');
  b.className='hexslot p'+i;b.title=e?e[1]:'Slot vazio';
  b.innerHTML='<span class="hexin">'+(e?'<small class="emname"></small>':'<span class="no">⊘</span>')+'</span>';if(e)b.querySelector('.emname').textContent=e[1];
  b.onclick=ev=>{ev.stopPropagation();if(!e)return toast('Slot vazio — equipa em CHANGE EMOTES');go(null);playEmote(e[0])};
  g.appendChild(b)})}
$('#emotes').onclick=e=>{if(e.target.id==='emotes')go(null)};
$('#changeemotes').onclick=()=>{go('wardrobe');wTab(2)};
function renderWardEmotes(){const g=$('#wardemotegrid');if(!g)return;g.textContent='';const slots=emoteSlots();
 for(const e of EMOTES){const b=emoteBtn(e,ev=>{wardEmote=ev[0];wardEmoteT0=performance.now();
   if(!emoteUnlocked(ev))return toast('Bloqueado — resgate um código aqui embaixo');
   if(world)playEmote(ev[0]);
   const a=emoteSlots(),at=a.indexOf(ev[0]);
   if(at>=0){a[at]=null;toast(ev[1]+' saiu do slot '+(at+1))}
   else{const empty=a.indexOf(null);if(empty<0)return toast('Roda cheia (7) — toca num equipado pra tirar');a[empty]=ev[0];toast(ev[1]+' no slot '+(empty+1)+' da roda')}
   cfg.emoteSlots=a;saveCfg();renderWardEmotes()});
  const at=slots.indexOf(e[0]);if(at>=0){const n=document.createElement('span');n.className='slotn';n.textContent=at+1;b.appendChild(n)}
  g.appendChild(b)}
 const st=$('#emotestate');if(st)st.textContent='Toca num emote pra ver no boneco. Liberado, toca pra equipar na roda de 7 (B); toca de novo pra tirar. Bloqueado libera com código aqui embaixo.'}

/* girar o boneco 360 com toque/mouse (tela inicial e vestiario): arrasto no palco,
   inercia ao soltar e fica onde parou; grade/botoes nao giram */
for(const [sel,ui] of [['#titlestage','title'],['#wardstage','wardrobe'],['#pausestage','pause'],['#lojastage','loja']]){const el=$(sel);if(!el)continue;let pid=null,lx=0,ly=0,lt=0;
 el.addEventListener('pointerdown',e=>{pid=e.pointerId;lx=e.clientX;ly=e.clientY;lt=performance.now();UIP[ui].vel=0;UIP[ui].drag=true;try{el.setPointerCapture(pid)}catch{}});
 el.addEventListener('pointermove',e=>{if(e.pointerId!==pid)return;const now=performance.now(),dx=e.clientX-lx,dy=e.clientY-ly;lx=e.clientX;ly=e.clientY;
  UIP[ui].yaw+=dx*.012;UIP[ui].pitch=Math.max(-.45,Math.min(.45,UIP[ui].pitch+dy*.005));
  const dtm=Math.max(8,now-lt)/1000;lt=now;UIP[ui].vel=UIP[ui].vel*.6+(dx*.012/dtm)*.4});
 const end=e=>{if(e.pointerId!==pid)return;pid=null;UIP[ui].drag=false};
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
 el.addEventListener('wheel',e=>{if(ui==='wardrobe')UIP.wardrobe.zoom=Math.max(.6,Math.min(2,UIP.wardrobe.zoom-e.deltaY*.001))},{passive:true})}
$$('[data-sbcat]').forEach(b=>b.onclick=()=>{const c=b.dataset.sbcat;if(c==='loja'){go('loja');return}if(screen!=='wardrobe')wardBack='loja';go('wardrobe');wTab(+c)}); /* 0.84: categorias no header, ate na Loja */$('#wardback').onclick=()=>{const d=wardBack||(world?'pause':'title');wardBack=null;go(d)}; /* 0.84: vestiario volta pra LOJA quando veio dela */
$('#nocape').onclick=()=>{profile.cape=null;profile.capeId=null;relook();renderCapes();if(window.Online)Online.syncProfile()};$('#noskin').onclick=()=>{profile.skin=null;profile.skinId=null;profile.slim=false;relook()};$('#slim').onclick=()=>{profile.slim=!profile.slim;relook()};

/* ícones em pixel 12x12 */
function pix(rows){let d='';rows.forEach((r,y)=>[...r].forEach((c,x)=>{if(c==='#')d+=`M${x} ${y}h1v1h-1z`}));return `<svg viewBox="0 0 12 12"><path d="${d}"/></svg>`}
const UPR=['     ##','    ####','   ######','  ########','    ####','    ####','    ####','','  ########','  ########'];
const ICONS={
 jump:pix(['',...UPR]),
 sneak:pix(['','    ####','    ####','    ####','  ########','   ######','    ####','     ##','','  ########','  ########']),
 sprint:pix(['','',' ##   ##',' ###  ###','  ###  ###','   ###  ###','   ###  ###','  ###  ###',' ###  ###',' ##   ##']),
 break:pix(['         ###','        ####','       ####','      ####','     ####',' ## ####','  #####','   ###','  #####',' ###  ##','###','##']),
 place:pix(['     ##','     ##','     ##','','','###  ##  ###','###  ##  ###','','','     ##','     ##','     ##']),
 up:pix(['','','','     ##','    ####','   ######','  ########',' ##########']),
 down:pix(['','','',' ##########','  ########','   ######','    ####','     ##']),
 left:pix(['','    #','   ##','  ###',' ####','#####','#####',' ####','  ###','   ##','    #']),
 right:pix(['','       #','       ##','       ###','       ####','       #####','       #####','       ####','       ###','       ##','       #'])};
for(const k of ['jump','sneak','sprint','break','place'])$(`.tb[data-b=${k}]`).innerHTML=ICONS[k];
{const j=$('#joy');const add=(cls,css,html)=>{const d=document.createElement('div');d.className='arrow '+cls;d.style.cssText=css;d.innerHTML=html;j.appendChild(d)};
 add('diag','left:4px;top:4px','◤');add('diag','right:4px;top:4px','◥');add('diag','left:4px;bottom:4px','◣');add('diag','right:4px;bottom:4px','◢');add('mid','left:39px;top:39px',ICONS.sneak)}

/* hotbar e inventário */
let itemT,screenT=0;function itemName(){const n=$('#itemname');if(screen||performance.now()-screenT<600){n.style.display='none';return}n.textContent=NAMES[heldId()]||'';n.style.color=isEnch(inv[sel])?'#5ff':'';if(!heldId())return;n.style.display='block';clearTimeout(itemT);itemT=setTimeout(()=>n.style.display='none',1500)}
function renderHotbar(){if(OFFSWAP){hbDirty=true;return}const sig=sel+'|'+inv.slice(0,9).map(x=>x?x.id+':'+x.n+':'+(x.d||0):'').join(',')+'|'+(off[0]?off[0].id+':'+off[0].n+':'+(off[0].d||0):'');if(sig===renderHotbar._sig)return;renderHotbar._sig=sig;const h=$('#hotbar');h.textContent='';for(let i=0;i<9;i++){const it=inv[i],id=it&&it.id,s=slotEl(id,it&&it.n,it);s.classList.toggle('sel',i===sel);if(id)s.title=NAMES[id]||'';s.onpointerdown=e=>{e.preventDefault();const tn=performance.now();if(hbTap.i===i&&tn-hbTap.t<350&&(inv[i]||off[0])&&!screen&&!me.spec){hbTap={i:-1,t:0};swapHand(i);return}hbTap={i,t:tn};sel=i;renderHotbar();itemName()};h.appendChild(s)}
 if(off[0]){const o=slotEl(off[0].id,off[0].n,off[0]);o.classList.add('offslot');o.title='Offhand';o.onpointerdown=e=>{e.preventDefault();swapHand()};h.prepend(o)}
 const ib=slotEl(0,0);ib.classList.add('invslot');ib.innerHTML='<svg viewBox="0 0 16 16" width="26" height="26" fill="#fff"><path d="M5 4V2h6v2h3v10H2V4zm2 0h2V3H7zM4 7v2h8V7z"/></svg>';ib.onpointerdown=e=>{e.preventDefault();if(!screen&&world){csize=2;go('inv')}};h.appendChild(ib)}


/* opções */
const ACT={forward:'Frente',back:'Trás',left:'Esquerda',right:'Direita',jump:'Pular/subir',sneak:'Agachar/descer',sprint:'Correr',inventory:'Inventário',camera:'Câmera',chat:'Chat',fly:'Voar',offhand:'Trocar mão (offhand)',offuse:'Usar offhand',drop:'Soltar item (Q)'};
let rebinding=null;
const TABS0=['Vídeo','Controles','Mobile','Desktop'],TABS=TABS0;let tab='Vídeo';
const fill=i=>i.style.setProperty('--p',(i.value-i.min)/(i.max-i.min)*100+'%');
function renderSettings(){const tabs=$('#tabs'),l=$('#setlist');tabs.textContent='';l.textContent='';
 const inW=world&&!world.server,CATS=[...(inW?[['Mundo',[['Jogo','Mundo'],['Multijogador','Multi']]]]:[]),['Controles',[['Controle','Controles'],['Toque','Mobile'],['Teclado e mouse','Desktop']]],['Geral',[['Vídeo','Vídeo'],['Som','Som']]]];
 if(!CATS.some(c=>c[1].some(t=>t[1]===tab)))tab=CATS[0][1][0][1];
 for(const [cn,items] of CATS){const h=document.createElement('div');h.className='cat';h.textContent=cn;tabs.appendChild(h);for(const [lbl,t] of items){const b=document.createElement('button');b.textContent=lbl;b.className=t===tab?'sel':'';b.onclick=()=>{tab=t;rebinding=null;renderSettings();l.scrollTop=0};tabs.appendChild(b)}}
 const el=(tag,cls,text,parent=l)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;parent.appendChild(e);return e};
 const changed=()=>{saveCfg();applyCfg()}; /* sombras nos cantos: so uniform do shader, sem remontar chunk */
 const range=(label,k,min,max,step)=>{const c=el('div','card'),s=el('div','sl','',c),n=el('span','',label,s),v=el('span','','',s),i=el('input','','',c);i.type='range';i.min=min;i.max=max;i.step=step;i.value=cfg[k];const up=()=>{v.textContent=cfg[k];fill(i)};up();i.oninput=()=>{cfg[k]=+i.value;up();changed()}};
 const toggle=(label,k)=>{const c=el('div','card opt');el('div','',label,c);const b=el('button','sw','',c);b.setAttribute('aria-label',label);const up=()=>b.classList.toggle('on',!!cfg[k]);up();b.onclick=()=>{cfg[k]=!cfg[k];up();changed()}};
 const pick=(label,k,opts)=>{const c=el('div','card');el('div','',label,c);const g=el('div','seg','',c);for(const [v,t] of opts){const b=el('button',cfg[k]===v?'sel':'',t,g);b.onclick=()=>{cfg[k]=v;[...g.children].forEach(x=>x.classList.toggle('sel',x===b));changed()}}};
 if(tab==='Mundo'){renderWset(l);return}
 if(tab==='Multi'){if(world.host&&!world.server){const c=el('div','card opt');el('div','','Mundo aberto para amigos',c);const b=el('button','sw','',c);b.classList.toggle('on',!!world.open);b.onclick=()=>{world.open=!world.open;if(!world.open)Net.leave();saveWorld();b.classList.toggle('on',!!world.open)}}{const c=el('div','card opt');el('div','','Voice Chat (microfone)',c);const b=el('button','sw','',c);b.classList.toggle('on',Voice.on);b.onclick=async()=>{b.disabled=true;if(Voice.on)Voice.stop();else await Voice.start();b.disabled=false;b.classList.toggle('on',Voice.on)};const vb=el('button','','Abrir Voice Chat');vb.onclick=()=>go('voice')}const f=el('button','','Amigos / convidar');f.onclick=()=>go('friends');return}
 if(tab==='Vídeo'){range('Campo de visão','fov',55,100,1);range('Distância (chunks)','dist',2,6,1);range('Brilho','bright',0,1,.1);toggle('Mostrar FPS','fps');toggle('Menu Dev (F3)','dev');pick('Sombras nos cantos (perto de você)','aoR',[[0,'Desligado'],[1,'3×3'],[2,'5×5'],[3,'7×7'],[99,'Tudo']]);toggle('EagleGL (otimizador)','eagle');toggle('Tela cheia automática','full');{const vb=el('button','','Painel Viewmodel (temporário)');vb.onclick=()=>{if(!world){toast('Abra um mundo pra ajustar o viewmodel');return}go(null);VMPanel.open('settings')}} /* 0.124: sem mundo nao fecha tudo pra background vazio */pick('Nuvens','cloudMode',[['detalhadas','Detalhadas'],['rapidas','Rápidas'],['nao','Não']]);toggle('Partículas','particles');toggle('Glint (brilho encantado)','gon');range('Velocidade do Glint','gsp',0,3,.1);range('Força do Glint','gstr',0,1,.05);toggle('Balanço da câmera','bob');toggle('Animação de câmera dinâmica','dyncam');range('Resolução (menor = mais FPS)','res',.5,2,.1);toggle('Skins dos outros no servidor','skins');range('Tamanho da barra de itens','hud',.7,1.4,.1);range('Volume','vol',0,1,.1)}
 if(tab==='Som'){range('Música do jogo','music',0,100,1);range('Entidades','entVol',0,100,1)}
 if(tab==='Controles'){range('Sensibilidade','sens',.2,3,.1);toggle('Inverter olhar','invert');toggle('Pulo automático','autojump')}
 if(tab==='Mobile'){pick('Botões na tela','touch',[['auto','Auto'],['sim','Sim'],['nao','Não']]);const cc=el('button','',`Escolher controle: ${cfg.move==='setas'?'Setas':'Joystick'} + ${cfg.tmode==='mira'?'Mira':'Toque'}`);cc.onclick=()=>{controlsBack='settings';go('controls')};toggle('Canhoto','lefty');range('Opacidade dos botões','bopac',.2,1,.1);toggle('Botões Assistentes','assist');toggle('Correr Automático','autorun');{const ab=el('button','','Configurar Botões Assistentes (F1 a F7)');ab.onclick=()=>go('assistcfg')}
  const e=el('button','green','Ajustar posição e tamanho dos botões');e.disabled=!world;e.onclick=startEdit;if(!world){e.className='';e.style.opacity=.5;el('small','','Entre num mundo para ajustar os botões.')}}
 if(tab==='Desktop'){for(const a in ACT){const c=el('div','card opt');el('div','',ACT[a],c);const b=el('button','',cfg.keys[a].replace(/Key|Digit/,''),c);b.onclick=()=>{rebinding=a;b.textContent='Aperte...'}}}
 const r=el('button','red','Restaurar tudo');r.onclick=()=>{Object.assign(cfg,structuredClone(DEF));changed();renderSettings()}}

/* ---------- escolher controle ---------- */
let controlsBack=null;
function renderControls(){const group=(box,key,opts)=>{box.textContent='';for(const [v,title,desc] of opts){const b=document.createElement('button');b.className='radio'+(cfg[key]===v?' sel':'');b.style.width='100%';b.innerHTML='<i></i><div><div></div><small></small></div>';b.querySelector('div div').textContent=title;b.querySelector('small').textContent=desc;b.onclick=()=>{cfg[key]=v;saveCfg();renderControls();applyCfg()};box.appendChild(b)}};
 group($('#cmove'),'move',[['joystick','Joystick','Arraste para andar'],['setas','Setas','Botões de direção, agachar no centro']]);
 group($('#cmode'),'tmode',[['toque','Toque','Toque coloca, segurar quebra'],['mira','Mira','Mira no centro com botões de quebrar e colocar']]);
 const p=$('#preview');p.textContent='';const box=(css,ic)=>{const d=document.createElement('div');d.style.cssText=css;if(ic)d.innerHTML=ICONS[ic];p.appendChild(d)};
 if(cfg.move==='joystick'){box('left:14px;bottom:12px;width:54px;height:54px;background:#e6e7e8aa');box('left:30px;bottom:28px;width:22px;height:22px')}
 else for(const [x,y,i] of [[34,52,'up'],[34,8,'down'],[12,30,'left'],[56,30,'right']])box(`left:${x}px;bottom:${y}px;width:22px;height:22px`,i);
 box('right:14px;bottom:24px;width:28px;height:28px','jump');
 if(cfg.tmode==='mira'){box('right:50px;bottom:40px;width:28px;height:28px','break');box('right:50px;bottom:6px;width:28px;height:28px','place');box('left:calc(50% - 8px);top:30px;width:16px;height:16px;background:none;border:0','place')}}
$('#cok').onclick=()=>{cfg.chosen=true;saveCfg();go(controlsBack)};

/* ---------- controles ---------- */
const coarse=matchMedia('(pointer:coarse)').matches;
const touchOn=()=>cfg.touch==='sim'||(cfg.touch==='auto'&&coarse);
/* posição: [x a partir da lateral, y a partir de baixo, lado] ; lado r = direita */
const POS={joy:[24,90,'l'],jump:[24,120,'r'],sneak:[24,56,'r'],break:[92,150,'r'],place:[92,86,'r'],fly:[24,184,'r'],sprint:[92,214,'r'],pause:[8,-8,'r'],chat:[72,-8,'r'],camera:[136,-8,'r'],voice:[104,-8,'r'],assist1:[200,-8,'r'],assist2:[8,-8,'r'],drop:[160,150,'r'],offuse:[160,86,'r']};
const TOPL=()=>[...(cfg.assist?['assist2']:[]),'camera','chat',...(document.body.classList.contains('vcon')?['voice']:[]),'pause',...(cfg.assist?['assist1']:[])],TOPC=new Proxy({},{has:(t,k)=>TOPL().includes(k),get:(t,k)=>{const l=TOPL(),i=l.indexOf(k);return (i-(l.length-1)/2)*34}});
const BNAME={assist1:'Assistente',assist2:'Assistente',joy:'Movimento',sprint:'Correr',jump:'Pular',sneak:'Agachar',break:'Quebrar',place:'Colocar',fly:'Voar',camera:'Câmera',chat:'Chat',voice:'Voice Chat',pause:'Pausa',drop:'Soltar (Q)'};
/* 0.71: botoes do topo (assistentes, camera/perspectiva, chat, voice, pausa) NAO entram no menu de posicao/scale: tamanho e posicao fixos. */
const TOPIDS=['assist1','assist2','camera','chat','voice','pause'],isTop=id=>TOPIDS.includes(id);
/* 0.71: scale padrao 150 chamado de 0 na tela; salvo antigo converte sem mudar tamanho (200 vira +50). */
const SCALE0=150,scalePct=id=>cfg.scale[id]??SCALE0,scaleLabel=pct=>(pct-SCALE0>0?'+':'')+(pct-SCALE0);
/* 0.71: qualquer UI aberta (tela do jogo, form/tela de pack, painel) esconde TODOS os botoes da HUD; fechar volta. */
function syncHudUI(){const mc=document.getElementById('mcui'),vm=document.getElementById('vmp');
 document.body.classList.toggle('uiopen',!editing&&(!!screen||!!(mc&&mc.style.display!=='none')||!!(vm&&vm.style.display!=='none')));
 if(window.__syncGameUI)__syncGameUI()} /* 0.73: botoes do pack (hud/chat/title) acompanham a HUD */
window.syncHudUI=syncHudUI;
let editing=false,picked=null;
function applyCfg(){if(window.musicApply)musicApply();applyGlint();$('#touch').style.display=touchOn()||editing?'block':'none';$('#hotbar').style.zoom=$('#stats').style.zoom=$('#xp').style.zoom=cfg.hud;$('#joy').classList.toggle('dpad',cfg.move==='setas');
 for(const el of $$('.tb')){const id=el.dataset.b;if(!POS[id])continue;const [x,y,side0]=POS[id],custom=isTop(id)?null:cfg.layout[id],st=el.style;let pct=isTop(id)?100:scalePct(id);
  st.left=st.right=st.top=st.bottom='';const ghost=editing&&pct<30;st.opacity=ghost?.35:cfg.bopac;st.visibility=pct===0&&!editing?'hidden':'';
  const k=ghost?.3:pct/100;el.classList.toggle('picked',editing&&picked===id);
  if(id in TOPC||isTop(id)){const ts=cfg.topsize||1,tw=54*.56*ts+4,l=TOPL(),off=(l.indexOf(id)-(l.length-1)/2)*tw;st.left=`calc(50% + ${off}px)`;st.top='calc(6px + env(safe-area-inset-top))';st.transformOrigin='center top';st.transform=`translate(-50%,0) scale(${.56*ts})`;st.visibility='';st.opacity=cfg.bopac;continue}
  if(custom){st.left=custom[0]+'%';st.top=custom[1]+'%';st.transformOrigin='center';st.transform=`translate(-50%,-50%) scale(${k})`;continue}
  const side=cfg.lefty&&y>=0?(side0==='l'?'r':'l'):side0;st[side==='l'?'left':'right']=x+'px';if(y<0)st.top=-y+'px';else st.bottom=y+'px';
  st.transformOrigin=(side==='l'?'left':'right')+' '+(y<0?'top':'bottom');st.transform=`scale(${k})`}
 const mira=!touchOn()||cfg.tmode==='mira';$('#cross').style.display=mira?'':'none';
 for(const b of ['break','place','offuse'])$(`[data-b=${b}]`).style.display=cfg.tmode==='mira'||editing?'flex':'none';
 $('.tb[data-b=fly]').style.display='none'; /* voo: toque duplo no pulo */
 $('.tb[data-b=sneak]').style.display=cfg.move==='setas'&&!me.fly&&!editing?'none':'flex';
 for(const b of ['assist1','assist2'])$(`[data-b=${b}]`).style.display=cfg.assist?'flex':'none';
 $('.tb[data-b=sprint]').style.display=cfg.autorun&&!editing?'none':'flex';refreshAssist();if(window.__syncGameUI)__syncGameUI()} /* 0.74: elemento real editado reaplica depois do layout da HUD */
function showPicked(){const i=$('#editscale'),v=picked?scalePct(picked):SCALE0;i.disabled=!picked;i.min=-SCALE0;i.max=50;i.value=v-SCALE0;fill(i);$('#editname').textContent=picked?`${BNAME[picked]}: ${scaleLabel(v)}`:'Toque num botão para mudar o tamanho';applyCfg()}
function startEdit(){if(!world)return;editing=true;picked=null;document.body.classList.add('editing');$$('.screen').forEach(s=>s.classList.remove('on'));$('#hud').style.display='block';$('#editbar').style.display='flex';syncHudUI();showPicked()}
function endEdit(){editing=false;picked=null;document.body.classList.remove('editing');$('#editbar').style.display='none';saveCfg();applyCfg();syncHudUI()}
$('#editscale').oninput=e=>{if(!picked||isTop(picked))return;cfg.scale[picked]=+e.target.value+SCALE0;showPicked()};
$('#editreset').onclick=()=>{cfg.layout={};cfg.scale={};showPicked()};
$('#editdone').onclick=()=>{endEdit();go('settings')};

/* ---------- botões assistentes (F1-F6) ---------- */
let shotNext=false;
const FDESC={F1:'Esconder/mostrar HUD',F2:'Print da tela',F3:'Menu Dev',F4:'Espectador',F5:'Perspectiva',F6:'Voice Chat',F7:'Emotes'};
function fAction(f){if(!world)return;
 if(f==='F1'){document.body.classList.toggle('nohud');joy.x=joy.y=0;const kb=$('#knob');if(kb)kb.style.transform=''} /* 0.116: esconder HUD zera o joystick na hora */
 else if(f==='F2')shotNext=true;
 else if(f==='F3'){cfg.dev=!cfg.dev;saveCfg();toast('Menu Dev '+(cfg.dev?'ligado':'desligado'))}
 else if(f==='F4'){if(me.spec)setSpec(false);else if(!surv())setSpec(true);else toast('Espectador só no criativo')}
 else if(f==='F5')me.cam=(me.cam+1)%3;
 else if(f==='F6'){if(Voice.on)Voice.stop();else Voice.start()}
 else if(f==='F7')go(screen==='emotes'?null:'emotes')}
function refreshAssist(){for(const [id,side,down] of [['assist1','aSide','aDown'],['assist2','bSide','bDown']]){const el=$(`[data-b=${id}]`);if(!el)continue;
 if(!el._subs){el._subs={};for(const d of ['side','down']){const sp=document.createElement('span');sp.className='asub';sp.dataset.d=d;sp.style.cssText=d==='down'?'left:0;top:48px':(id==='assist1'?'left:48px;top:0':'right:48px;top:0');el.appendChild(sp);el._subs[d]=sp}}
 el._subs.side.textContent=cfg.assistCfg[side];el._subs.down.textContent=cfg.assistCfg[down]}}
function assistPress(e,el,id){e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch{} /* 0.116: capture falho nao quebra o botao */el.classList.add('open');const [sx,sy]=evXY(e);let dir=null;
 const sideSign=id==='assist1'?1:-1;
 const mv=ev=>{const [x,y]=evXY(ev),dx=(x-sx)*sideSign,dy=y-sy;dir=dy>26&&dy>dx?'down':dx>26?'side':null;
  for(const d of ['side','down'])el._subs[d].classList.toggle('sel',dir===d)};
 const up=()=>{el.removeEventListener('pointermove',mv);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);el.classList.remove('open');
  for(const d of ['side','down'])el._subs[d].classList.remove('sel');
  if(dir)fAction(cfg.assistCfg[id==='assist1'?(dir==='side'?'aSide':'aDown'):(dir==='side'?'bSide':'bDown')])};
 el.addEventListener('pointermove',mv);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
function renderAssist(){const pv=$('#assistpreview'),ls=$('#assistlist');pv.textContent='';ls.textContent='';
 const row=[['assist2','←'+cfg.assistCfg.bSide+' '+cfg.assistCfg.bDown+'↓'],['camera','Câmera'],['chat','Chat'],...(Voice.on?[['voice','Voice']]:[]),['pause','Pausa'],['assist1',cfg.assistCfg.aSide+'→ '+cfg.assistCfg.aDown+'↓']];
 row.forEach(([bid,lb],i)=>{const d=document.createElement('div');d.className='tb';d.style.cssText=`position:absolute;top:8px;left:calc(50% + ${(i-(row.length-1)/2)*46}px);transform:translateX(-50%);width:42px;height:42px;pointer-events:none`;const src=$(`[data-b=${bid}]`);if(src){const cl=src.cloneNode(true);cl.querySelectorAll('.asub').forEach(x=>x.remove());d.innerHTML=cl.innerHTML}d.title=lb;pv.appendChild(d);
  const t=document.createElement('div');t.style.cssText=`position:absolute;top:54px;left:calc(50% + ${(i-(row.length-1)/2)*46}px);transform:translateX(-50%);color:#fff;font-size:10px;text-shadow:1px 1px #000;white-space:nowrap`;t.textContent=lb;pv.appendChild(t)});
 for(const [k,lb] of [['bSide','2º botão ✦ (esquerda) — arrastar pro lado'],['bDown','2º botão ✦ (esquerda) — arrastar pra baixo'],['aSide','1º botão ✦ (direita) — arrastar pro lado'],['aDown','1º botão ✦ (direita) — arrastar pra baixo']]){
  const c=document.createElement('div');c.className='card opt';const t=document.createElement('div');t.textContent=lb;c.appendChild(t);
  const b=document.createElement('button');b.textContent=`${cfg.assistCfg[k]} · ${FDESC[cfg.assistCfg[k]]}`;
  b.onclick=()=>{const n=(+cfg.assistCfg[k][1])%7+1;cfg.assistCfg[k]='F'+n;saveCfg();renderAssist();applyCfg()};c.appendChild(b);ls.appendChild(c)}}
$('#assistok').onclick=()=>go('settings');$('#assistx').onclick=()=>go('settings');
function press(b,on,touch){const sn=$('[data-b=sneak]');
 if(b==='jump'){if(on){const n=performance.now();
   if(!surv()&&!me.spec&&elytraOn()){ /* 0.81 ciclo criativo com elitra: dois pulos = voa do criativo, dois pulos = elitra, dois pulos = cai (e repete). Sem voar do criativo, elitra nao decola do chao/caindo */
    if(n-press.last<300){press.last=0;
     if(me.glide){stopGlide();me.glideRearm=0} /* cai */
     else if(me.fly){me.fly=false;held.sneak=false;sn.classList.remove('lock');if(!tryStartGlide())me.fly=true;applyCfg()} /* elitra; se nao deu (chao/agua) continua voando do criativo */
     else{me.fly=true;held.sneak=false;sn.classList.remove('lock');applyCfg()}} /* voa do criativo */
    else press.last=n}
   else if(me.glide){cancelGlide();press.last=0} /* pular no meio do voo cancela e fecha a elitra */
   else if(me.glideRearm>0&&!me.ground&&elytraOn()){me.glideRearm--;press.last=0;if(me.glideRearm<=0)tryStartGlide()} /* dois pulos de novo pra voar */
   else if(tryStartGlide())press.last=0;
   else{if(n-press.last<300&&!surv()){me.fly=!me.fly;held.sneak=false;sn.classList.remove('lock');applyCfg()}press.last=n}}held.jump=on}
 else if(b==='sneak'){ /* toque duplo no agachar SO DESLIGA o voo, nunca liga (ligar e no pular/H) */
  if(on){const n=performance.now(),dbl=n-(press.lastSneak||0)<300;press.lastSneak=n;
   if(dbl&&me.fly&&!surv()){me.fly=false;held.sneak=false;sn.classList.remove('lock');press.snSuppress=true;applyCfg()}
   else if(me.fly)held.sneak=true;
   else if(touch){held.sneak=!held.sneak;sn.classList.toggle('lock',held.sneak)} // toque: liga/desliga o agachar
   else held.sneak=true}
  else{press.snSuppress=false;if(me.fly||!touch)held.sneak=false}}
 else if(b==='sprint'){if(on){press.run=!press.run;held.sprint=press.run;$('.tb[data-b=sprint]').classList.toggle('lock',press.run)}}
 else if(b==='offuse'){if(on){if(off[0]&&SHIELD[off[0].id])me.blockHeld=true;else{offUse();clearInterval(press.orep);press.orep=setInterval(()=>{if(!screen&&world)offUse(true)},surv()?300:200)}}else{me.blockHeld=false;clearInterval(press.orep);mine.c=null;mine.off=false}}
 else if(on){if(b==='break'){doBreak();press.rep=startRep(()=>{if(!screen&&world)doBreak()},surv()?300:70,v=>press.rep=v)}else if(b==='place'){doPlace();clearInterval(press.prep);press.prep=setInterval(()=>{if(!screen&&world)doPlace(null,true)},200)}else action(b)}
 if(b==='place'&&!on)clearInterval(press.prep);if(b==='break'&&!on)(clearInterval(press.rep),mine.c=null)}
function action(a){if(!world)return;if(me.spec&&['inventory','drop','offhand','offuse'].includes(a))return;if(a==='offhand')return swapHand();if(a==='offuse')return offUse();if(a==='fly'){if(surv())return;me.fly=!me.fly;held.sneak=false;$('[data-b=sneak]').classList.remove('lock');applyCfg()}else if(a==='camera')me.cam=(me.cam+1)%3;else if(a==='inventory'){csize=2;go('inv')}else if(a==='chat'){go('chat')} /* 0.117: abrir chat/atalhos nao abre teclado; so tocar no campo abre */else if(a==='pause')go('pause');else if(a==='voice'){if(Voice.on)go('voice')}else if(a==='drop')dropOne()}
function dropOne(){if(screen||!world||me.spec)return;const q=inv[sel];if(!q)return;throwItem(q.id,1,xOf(q));if(surv())useOne();else{q.n--;if(q.n<=0)inv[sel]=null;renderHotbar()}}
for(const el of $$('.tb')){const id=el.dataset.b;let off=[0,0];
 const knob=e=>{const r=rectApp(el.getBoundingClientRect());if(!(r.width>0&&r.height>0)){joy.x=joy.y=0;return} /* 0.116: F1 esconde o joystick (display:none) com o dedo nele: rect 0 dividia por zero, joy virava NaN, posicao NaN e o mundo sumia */const[px,py]=evXY(e);let x=(px-r.left)/r.width*2-1,y=(py-r.top)/r.height*2-1;if(!Number.isFinite(x)||!Number.isFinite(y)){joy.x=joy.y=0;return}const l=Math.hypot(x,y);
  if(cfg.move==='setas'){x=Math.abs(x)>.33?Math.sign(x):0;y=Math.abs(y)>.33?Math.sign(y):0}else if(l>1){x/=l;y/=l}
  joy.x=x;joy.y=y;held.sprint=press.run||(cfg.autorun?l>.92:(l>1.5&&y<-.7));$('#knob').style.transform=`translate(${x*36}px,${y*36}px)`};
 el.addEventListener('pointerdown',e=>{if(editing&&isTop(id)){e.preventDefault();return}if(id==='assist1'||id==='assist2'){if(!editing)assistPress(e,el,id);return}e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch{}el.pid=e.pointerId; /* 0.116 */[el.lx,el.ly]=evXY(e);
  if(editing){const r=rectApp(el.getBoundingClientRect()),[px,py]=evXY(e);off=[r.left+r.width/2-px,r.top+r.height/2-py];el.start=[px,py];picked=id;showPicked();return}
  el.classList.add('held');if(id==='joy'){const r=rectApp(el.getBoundingClientRect()),[px,py]=evXY(e),mid=Math.abs((px-r.left)/r.width-.5)<.17&&Math.abs((py-r.top)/r.height-.5)<.17;
   if(cfg.move==='setas'&&mid&&!me.fly){press('sneak',true,true)}knob(e)}else{press(id,true,true)}});
 el.addEventListener('pointermove',e=>{if(el.pid!==e.pointerId)return;
  if(editing){if(isTop(id)||!el.start)return;const [px,py]=evXY(e);if(Math.hypot(px-el.start[0],py-el.start[1])<6&&!cfg.layout[id])return;const c=(v,max)=>+(Math.max(.03,Math.min(.97,v/max))*100).toFixed(1);cfg.layout[id]=[c(px+off[0],VW()),c(py+off[1],VH())];applyCfg()}
  else if(id==='joy')knob(e);
  else if(id!=='pause'&&world&&!screen){const [px,py]=evXY(e),dx=px-el.lx,dy=py-el.ly;el.lx=px;el.ly=py;look(dx,dy,.006)}});
 const up=e=>{if(el.pid!==e.pointerId)return;el.pid=null;el.classList.remove('held');if(editing)return;if(id==='joy'){joy.x=joy.y=0;held.sprint=!!press.run;$('#knob').style.transform=''}else press(id,false,true)};
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
/* look acumula no ALVO; a camera persegue com exponencial por dt no frame (suave em
   qualquer FPS, sem salto duplo de evento). Mira/rede usam o alvo via me.yawT quando importa;
   me.yaw/pitch sao o que se ve, atraso ~1 frame. */
function look(dx,dy,k){if(!Number.isFinite(dx)||!Number.isFinite(dy))return; /* 0.116: evento torto nunca envenena a camera */
 if(me.yawT===undefined||!Number.isFinite(me.yawT)){me.yawT=Number.isFinite(me.yaw)?me.yaw:0;me.pitchT=Number.isFinite(me.pitch)?me.pitch:0}
 me.yawT=wrap(me.yawT-dx*k*cfg.sens);me.pitchT=Math.max(-1.55,Math.min(1.55,me.pitchT+dy*k*cfg.sens*(cfg.invert?-1:1)))} /* 0.116: yaw sempre em -pi..pi (antes acumulava -11170 graus) */
function camStep(dt){if(me.yawT===undefined){me.yawT=me.yaw;me.pitchT=me.pitch;return}
 const dy=wrap(me.yawT-me.yaw);if(Math.abs(dy)>1.4||Math.abs(me.pitchT-me.pitch)>1.2){me.yaw=me.yawT;me.pitch=me.pitchT;return} /* teleporte/respawn: snap */
 const k=1-Math.exp(-dt*42);me.yaw+=dy*k;me.pitch+=(me.pitchT-me.pitch)*k}
function rayFromScreen(x,y){const t=Math.tan(fovNow()*Math.PI/360),nx=(x/VW()*2-1)*t*VW()/VH(),ny=(1-y/VH()*2)*t;
 const yaw=me.cam===2?me.yaw+Math.PI:me.yaw,pit=me.cam===2?-me.pitch:me.pitch;const f=dirOf(yaw,pit),r=[-Math.cos(yaw),0,Math.sin(yaw)],u=[Math.sin(yaw)*Math.sin(pit),Math.cos(pit),Math.cos(yaw)*Math.sin(pit)];
 const d=f.map((v,i)=>v+r[i]*nx+u[i]*ny),l=Math.hypot(...d);return raycast(eye(),d.map(v=>v/l))}
const ptrs=new Map();let pinch=0;
cv.addEventListener('pointerdown',e=>{
 if(world&&!screen&&e.pointerType==='mouse'){if(!document.pointerLockElement){try{cv.requestPointerLock()?.catch?.(()=>{})}catch{}return}
  if(e.button===0){doBreak();press.rep=startRep(()=>{if(!screen&&world)doBreak()},surv()?300:70,v=>press.rep=v)}else if(e.button===2){doPlace();clearInterval(press.prep);press.prep=setInterval(()=>{if(!screen&&world)doPlace(null,true)},200)}return}
 const [px0,py0]=evXY(e),p={x:px0,y:py0,sx:px0,sy:py0,moved:false,long:false};ptrs.set(e.pointerId,p);
 if(world&&!screen&&cfg.tmode==='toque')p.timer=setTimeout(()=>{if(!p.moved&&!screen){p.long=true;doBreak(rayFromScreen(p.x,p.y));p.rep=startRep(()=>{if(!screen&&world)doBreak(rayFromScreen(p.x,p.y))},surv()?320:70,v=>p.rep=v)}},380)});
addEventListener('pointermove',e=>{if(document.pointerLockElement){const evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];for(const q of evs)look(q.movementX,q.movementY,.0025);return}const p=ptrs.get(e.pointerId);if(!p)return;const [px,py]=evXY(e),dx=px-p.x,dy=py-p.y;p.x=px;p.y=py;
 if(Math.hypot(p.x-p.sx,p.y-p.sy)>12){p.moved=true;clearTimeout(p.timer)}
 if(world&&!screen)look(dx,dy,.006);
 else if(ptrs.size===2){const [a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)UIP.wardrobe.zoom=Math.max(.6,Math.min(2,UIP.wardrobe.zoom*d/pinch));pinch=d}else UIP.wardrobe.yaw+=dx*.01});
function endPtr(e){if(e.pointerType==='mouse'){clearInterval(press.rep);clearInterval(press.prep);mine.c=null}const p=ptrs.get(e.pointerId);if(!p)return;ptrs.delete(e.pointerId);pinch=0;clearTimeout(p.timer);clearInterval(p.rep);
 if(e.type==='pointerup'&&world&&!screen&&cfg.tmode==='toque'&&!p.moved&&!p.long)doPlace(rayFromScreen(p.x,p.y))}
addEventListener('pointerup',endPtr);addEventListener('pointercancel',endPtr);
addEventListener('contextmenu',e=>e.preventDefault());addEventListener('blur',()=>{clearInterval(press.prep);clearInterval(press.rep)});
addEventListener('wheel',e=>{if(screen==='wardrobe'){if(e.target===cv||e.target.id==='wardrobe')UIP.wardrobe.zoom=Math.max(.6,Math.min(2,UIP.wardrobe.zoom-e.deltaY*.001))}else if(world&&!screen){sel=(sel+Math.sign(e.deltaY)+9)%9;renderHotbar();itemName()}},{passive:true});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement){(clearInterval(press.rep),mine.c=null);if(world&&!screen)go('pause')}});
addEventListener('keydown',e=>{if(rebinding){e.preventDefault();if(e.code!=='Escape'){cfg.keys[rebinding]=e.code;saveCfg()}rebinding=null;renderSettings();return}
 if(e.target.tagName==='INPUT'&&e.target.type==='text')return;
 if(notes.length&&(e.code==='KeyY'||e.code==='KeyN')){notes[0].done(e.code==='KeyY');return}
 if(/^F[1-7]$/.test(e.code)){e.preventDefault();if(world&&!e.repeat)fAction(e.code);return}
 if(!world)return;if(editing){if(e.code==='Escape')$('#editdone').click();return}
 if(screen==='death')return;if(e.code==='KeyB'&&!e.repeat){if(screen==='emotes')go(null);else if(!screen)go('emotes');return}if(e.code==='Escape'){go(screen?null:'pause');return}if(screen){if(screen==='inv'&&e.code===cfg.keys.inventory)go(null);return}
 if(/^Digit[1-9]$/.test(e.code)){sel=+e.code[5]-1;renderHotbar();itemName()}
 for(const a in cfg.keys)if(cfg.keys[a]===e.code){e.preventDefault();if(['inventory','camera','chat','fly','drop','voice','offhand','offuse'].includes(a)){if(!e.repeat||a==='drop')action(a)}else if(a==='jump'){if(!e.repeat)press('jump',true)}else if(a==='sneak'){if(!e.repeat)press('sneak',true)}else held[a]=true}});
addEventListener('keyup',e=>{for(const a in cfg.keys)if(cfg.keys[a]===e.code){if(a==='sneak')press('sneak',false);else held[a]=false}});
addEventListener('blur',()=>{for(const k in held)held[k]=false;press.snSuppress=false;(clearInterval(press.rep),mine.c=null)});
document.addEventListener('visibilitychange',()=>{if(document.hidden){saveWorld();if(world&&world.server&&world.host&&Net.conns.size)Net.handOff()}
 else if(world&&world.server){if(world.resume){world.resume=false;Net.migrate()}else Net.lastHost=performance.now()}});addEventListener('pagehide',saveWorld);

/* ---------- efeitos ---------- */
const parts=[];
const tileUV=(t,sub)=>{const u=(t%8)/8,v=(t/8|0)/8;if(!sub)return [u+.002,v+.002,u+.123,v+.123];const a=u+(Math.random()*12|0)/128,b=v+(Math.random()*12|0)/128;return [a,b,a+4/128,b+4/128]};
function addPart(pos,vel,life,uv,size,g,lit){if(cfg.particles&&parts.length<250)parts.push({pos,vel,life,uv,size,g,lit})}
function burst(c,id,n=18){const t=FACE_TILES(id,4);if(t===undefined)return;for(let i=0;i<n;i++)addPart([c[0]+Math.random(),c[1]+Math.random(),c[2]+Math.random()],[(Math.random()-.5)*2.5,Math.random()*2.5,(Math.random()-.5)*2.5],.4+Math.random()*.5,tileUV(t,true),.07,14)}
function poof(p){for(let i=0;i<16;i++)addPart([p[0]+Math.random()-.5,p[1]+Math.random(),p[2]+Math.random()-.5],[(Math.random()-.5),Math.random(),(Math.random()-.5)],.6,tileUV(35),.1,-1)}
let fxT=0,trendFxC=0,burnFxT=0;function fxTick(dt){
 for(let i=rocketFx.length;i--;){const r=rocketFx[i];r.t+=dt;r.pos[0]+=r.vel[0]*dt;r.pos[1]+=r.vel[1]*dt;r.pos[2]+=r.vel[2]*dt;
  addPart(r.pos.slice(),[(Math.random()-.5)*.6,-1,(Math.random()-.5)*.6],.4,tileUV(35,true),.06,0,true);
  if(r.t>.85){rocketFx.splice(i,1);for(let k=0;k<26;k++){const a=Math.random()*6.28,v=2+Math.random()*3.5;
   addPart(r.pos.slice(),[Math.cos(a)*v,(Math.random()-.3)*3,Math.sin(a)*v],.6+Math.random()*.4,tileUV(33+(k%3),true),.07,5,true)}blip(880)}}
 /* particula de emote SO na Trend Hum Hum: brilhinhos no baque da pisada */
 if(myEmote&&myEmote.id==='trend-hum-hum'){const c=((performance.now()-myEmote.t0)/1000)%1.8;
  if(trendFxC<.85&&c>=.85)for(let i=0;i<6;i++)addPart([me.pos[0]+(Math.random()-.5)*.8,me.pos[1]+.08+Math.random()*.15,me.pos[2]+(Math.random()-.5)*.8],[(Math.random()-.5)*.9,.7+Math.random()*.7,(Math.random()-.5)*.9],.5,tileUV(Math.random()<.5?33:34),.04,0,true);
  trendFxC=c}else trendFxC=0;
 /* 0.32: quem ta pegando fogo solta particula de fogo no corpo (5s de burn) */
 burnFxT=(burnFxT||0)+dt;if(burnFxT>.07){burnFxT=0;const bf=(p,h)=>{for(let i=0;i<2;i++)
   addPart([p[0]+(Math.random()-.5)*.6,p[1]+Math.random()*h,p[2]+(Math.random()-.5)*.6],
    [(Math.random()-.5)*.4,.9+Math.random()*.8,(Math.random()-.5)*.4],.35+Math.random()*.3,tileUV(33),.05,0,true)};
  if(me.burnT>0&&me.hp>0)bf(me.pos,1.7);
  for(const m of mobs)if(m.burn>0&&m.hp>0&&Math.hypot(m.pos[0]-me.pos[0],m.pos[2]-me.pos[2])<32)bf(m.pos,(MOBS[m.type]||{}).h||1);
  for(const p of Net.players.values()){if(!(p.flags&16)||(p.dim||'overworld')!==world.dim)continue;
   const at=local(p.pos);if(Math.hypot(at[0]-me.pos[0],at[2]-me.pos[2])<32)bf(at,1.7)}
  for(const p of Net.players.values()){if((p.dim||'overworld')!==world.dim)continue;
   for(const m of p.mobs||[])if(m.burn>0){const at=local(m.pos);
    if(Math.hypot(at[0]-me.pos[0],at[2]-me.pos[2])<32)bf(at,(MOBS[m.type]||{}).h||1)}}}
 fxT+=dt;if(fxT>.22){fxT=0;
  for(const c of chunks.values())for(const f of c.fx){const x=c.gx*CS-(world.ox||0)+f[0],z=c.gz*CS-(world.oz||0)+f[2];if(Math.hypot(x-me.pos[0],z-me.pos[2])>14||Math.random()>.35)continue;
   addPart([x,f[1],z],[0,.25,0],.5,tileUV(33),.035,0,true);if(Math.random()<.5)addPart([x,f[1]+.1,z],[0,.6,0],.9,tileUV(34),.05,0)}}
 for(let i=parts.length;i--;){const p=parts[i];p.life-=dt;if(p.life<=0){parts.splice(i,1);continue}p.vel[1]-=p.g*dt;const q=[p.pos[0]+p.vel[0]*dt,p.pos[1]+p.vel[1]*dt,p.pos[2]+p.vel[2]*dt];
  if(p.g>0&&isSolid(get(Math.floor(q[0]),Math.floor(q[1]),Math.floor(q[2]))))p.vel=[0,0,0];else p.pos=q}}
let partMesh;function drawParts(vp,yaw,pitch){if(!parts.length)return;const r=[-Math.cos(yaw),0,Math.sin(yaw)],u=[Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),Math.cos(yaw)*Math.sin(pitch)],o=[];
 for(const p of parts){const s=p.size,at=(a,b)=>[0,1,2].map(i=>p.pos[i]+r[i]*a*s+u[i]*b*s),[x,y,z]=p.pos.map(Math.floor);
  quad(o,[at(-1,1),at(1,1),at(1,-1),at(-1,-1)],...p.uv,skyAt(x,y,z)/15,p.lit?1:blkAt(x,y,z)/15,1)}
 partMesh=mesh(o,partMesh);gl.uniform3f(U.ov,0,0,0);gl.bindTexture(gl.TEXTURE_2D,atlasTex);gl.uniformMatrix4fv(U.m,false,vp);draw(partMesh)}
/* sol, lua, estrelas e nuvens */
const sqr=(o,x,s,t)=>quad(o,[[x,s,-s],[x,s,s],[x,-s,s],[x,-s,-s]],...tileUV(t),1,0,1);
const sunM=(()=>{const o=[];sqr(o,100,9,31);return mesh(o)})(),moonM=(()=>{const o=[];sqr(o,-100,6,32);return mesh(o)})();
/* sol/lua reais (textures/environment/sun.png e moon_phases.png, 4x2 fases) + brilho de nascer/pôr do sol só no céu */
const skyTex={sun:null,moon:null,glow:null},skyQ=(x,s,u0,v0,u1,v1)=>{const o=[];quad(o,[[x,s,-s],[x,s,s],[x,-s,s],[x,-s,-s]],u0,v0,u1,v1,1,0,1);return mesh(o)};
const sunQ=skyQ(100,13,0,0,1,1),glowQ=skyQ(99,60,0,0,1,1),moonQs=[0,1,2,3,4,5,6,7].map(i=>skyQ(-100,10,(i%4)/4+.001,(i>>2)/2+.001,(i%4+1)/4-.001,((i>>2)+1)/2-.001));
let skyInit=false;function skyLoad(){skyInit=true;const ld=(n,k)=>{try{const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height),a=d.data;for(let i=0;i<a.length;i+=4){const m=Math.max(a[i],a[i+1],a[i+2]);a[i+3]=Math.min(a[i+3],Math.min(255,m*4))}g.putImageData(d,0,0);skyTex[k]=texture(c)}catch{skyTex[k]=texture(im)}};im.src=texSrc('textures/environment/'+n)}catch{}};ld('sun','sun');ld('moon_phases','moon')}
(function(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,64,64);const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);
 const t=gl.createTexture();skyTex.glow=texture(c,t)})();
/* 0.118: meia-noite bem escura de verdade (dayNow=.04, so silhueta/tocha), escurecendo gradual e clareando depois; 0.117 com .2 ainda ficava clara */
const dayCurve=t=>.04+.96*Math.pow((Math.sin(t*Math.PI*2+.5)+1)/2,1.5);
const starM=(()=>{const o=[],n=noise(77);for(let i=0;i<220;i++){const a=n(i*3.7,1)*40,y=n(i*5.3,9)*2-1,r=Math.sqrt(1-y*y),d=[Math.cos(a)*r,y,Math.sin(a)*r],p=d.map(v=>v*110),s=.3;
  quad(o,[[p[0]-s,p[1]+s,p[2]],[p[0]+s,p[1]+s,p[2]],[p[0]+s,p[1]-s,p[2]],[p[0]-s,p[1]-s,p[2]]],...tileUV(35),1,0,1)}return mesh(o)})();
/* 0.31 nuvens estilo Minecraft: forma vem de textures/environment/clouds.png
   (cada pixel = peca; amostrado em grade 32x32 com wrap). Detalhadas: prismas
   3D de 12x12 e 4 de altura, semitransparentes, noite azul e mais transparentes.
   Rapidas: 2D opacas 8x8, cor fixa dia/noite. Altura padrao y191 (pedido dele,
   igual Minecraft; configuravel em shaders/shadows.json nuvens.alturaY). */
const cloudGrid=(()=>{const n=noise(4242),g=[];for(let x=0;x<32;x++){g[x]=[];for(let z=0;z<32;z++)g[x][z]=n(x/3.2,z/3.2)>.6}return g})();
function buildCloudMesh(cell,hgt,flat,old){const o=[],N=32,[u0,v0,u1,v1]=tileUV(30),cu=(u0+u1)/2,cv=(v0+v1)/2,Q=(pts,sh)=>quad(o,pts,cu,cv,cu,cv,1,0,sh);
 const has=(x,z)=>cloudGrid[(x+N)%N][(z+N)%N];
 for(let x=0;x<N;x++)for(let z=0;z<N;z++)if(has(x,z)){const a=x*cell,b=z*cell,c=a+cell,d=b+cell;
  Q([[a,hgt,b],[c,hgt,b],[c,hgt,d],[a,hgt,d]],1);
  if(!flat){Q([[a,0,d],[c,0,d],[c,0,b],[a,0,b]],.72);
   if(!has(x-1,z))Q([[a,0,d],[a,0,b],[a,hgt,b],[a,hgt,d]],.85);
   if(!has(x+1,z))Q([[c,0,b],[c,0,d],[c,hgt,d],[c,hgt,b]],.85);
   if(!has(x,z-1))Q([[a,0,b],[c,0,b],[c,hgt,b],[a,hgt,b]],.8);
   if(!has(x,z+1))Q([[c,0,d],[a,0,d],[a,hgt,d],[c,hgt,d]],.8)}}
 return mesh(o,old)}
let cloudDet=buildCloudMesh(12,4,false),cloudFast=buildCloudMesh(8,0,true),cloudImgTried=false;
function cloudLoad(){if(cloudImgTried)return;cloudImgTried=true;try{const im=new Image();
 im.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(im,0,0,32,32);const d=g.getImageData(0,0,32,32).data;
  for(let z=0;z<32;z++)for(let x=0;x<32;x++)cloudGrid[x][z]=d[(z*32+x)*4+3]>40;
  cloudDet=buildCloudMesh(12,4,false,cloudDet);cloudFast=buildCloudMesh(8,0,true,cloudFast)}catch{}};
 im.src=texSrc('textures/environment/clouds')}catch{}}
function drawSky(rot,t){if(!skyInit)skyLoad();gl.depthMask(false);gl.disable(gl.DEPTH_TEST);gl.uniform1f(U.far,1e4);gl.uniform3f(U.ov,1,1,0);gl.uniform1f(U.day,1);gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 gl.uniformMatrix4fv(U.m,false,chain(rot,RZ(t*Math.PI*2+.5)));if(dayNow<.4||inEnd())draw(starM);if(inEnd()||(!dimDef().sky.sun&&!dimDef().sky.moon)){gl.depthMask(true);gl.enable(gl.DEPTH_TEST);return}
 const dk=Math.max(0,1-Math.abs(Math.sin(t*Math.PI*2+.5))*3.2); /* 0.117 brilho so no horizonte */
 if(dk>.02&&skyTex.glow){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.uniform3f(U.tint,1.1*dk,.5*dk,.22*dk);gl.bindTexture(gl.TEXTURE_2D,skyTex.glow);draw(glowQ);gl.uniform3f(U.tint,1,1,1);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}
 else{gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}
 const raining=world&&world.weather&&dimDef().weather.rain;if(!raining&&dimDef().sky.sun){if(skyTex.sun){gl.bindTexture(gl.TEXTURE_2D,skyTex.sun);draw(sunQ)}else{gl.bindTexture(gl.TEXTURE_2D,atlasTex);draw(sunM)}}
 if(!raining&&dimDef().sky.moon){if(skyTex.moon){gl.bindTexture(gl.TEXTURE_2D,skyTex.moon);draw(moonQs[((world.days||0)%8+8)%8])}else{gl.bindTexture(gl.TEXTURE_2D,atlasTex);draw(moonM)}}
 gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.DEPTH_TEST)}
function drawClouds(vp){const mode=cfg.cloudMode||'detalhadas';if(mode==='nao')return;cloudLoad();
 const drift=performance.now()/1000*1.2,ox=world.ox||0,oz=world.oz||0,px=me.pos[0]+ox+drift,pz=me.pos[2]+oz;
 const fast=mode==='rapidas',cell=fast?8:12,tile=32*cell,wet=world.weather|0;
 gl.uniform1f(U.far,340);gl.uniform3f(U.ov,1,1,0);
 gl.uniform1f(U.day,Math.max(.04,dayNow)); /* 0.118 nuvem escura junto com a noite */gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 if(fast){gl.disable(gl.CULL_FACE);gl.uniform3f(U.tint,wet?.62:1,wet?.66:1,wet?.72:1);gl.uniform1f(U.al,1)}
 else{gl.enable(gl.CULL_FACE);const night=1-Math.min(1,dayNow*1.6);
  if(wet)gl.uniform3f(U.tint,.55,.58,.66);else gl.uniform3f(U.tint,1-night*.45,1-night*.35,1);
  gl.uniform1f(U.al,.78-night*.3)}
 const cy=SH.nuvens.alturaY+YOFF; /* fixa na altura configurada (padrao y191), nao sobe com o jogador */
 const bx0=Math.floor(px/tile-.5),bz0=Math.floor(pz/tile-.5);
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){gl.uniformMatrix4fv(U.m,false,chain(vp,T((bx0+i)*tile-drift-ox,cy,(bz0+j)*tile-oz)));draw(fast?cloudFast:cloudDet)}
 gl.uniform1f(U.al,1);gl.uniform3f(U.tint,1,1,1);gl.depthMask(true);gl.disable(gl.BLEND)}
const waterFrames=Array.from({length:8},(_,f)=>{const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');for(let y=0;y<16;y++)for(let x=0;x<16;x++){
  const w=Math.sin((x+y*.5)*.79+f*.785)+Math.sin((y-x*.3)*1.18-f*.785);g.fillStyle=`hsla(215,70%,${47+w*4}%,.68)`;g.fillRect(x,y,1,1)}return c});
if(window.requestIdleCallback)requestIdleCallback(()=>{try{skyLoad()}catch{}},{timeout:4000});else setTimeout(()=>{try{skyLoad()}catch{}},1500); /* sol/lua fora do gameplay */
/* chama animada: 4 frames de textures/blocks/fire.png (16x64) no quadro do atlas */
let fireImg=null,fireF=-1,fireTried=false;
function animFire(now){if(!ID.fire)return;
 if(!fireTried){fireTried=true;try{const im=new Image();im.onload=()=>fireImg=im;im.src=texSrc('textures/blocks/fire')}catch{}}
 if(!fireImg)return;const f=(now/160|0)%4;if(f===fireF)return;fireF=f;
 const t=FACE_TILES(ID.fire,0);if(t===undefined)return;
 const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');
 g.drawImage(fireImg,0,f*16,16,16,0,0,16,16);
 gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 gl.texSubImage2D(gl.TEXTURE_2D,0,(t%8)*16,(t/8|0)*16,gl.RGBA,gl.UNSIGNED_BYTE,c)}
let waterF=-1;function animWater(now){return;const f=(now/170|0)%8;if(f===waterF)return;waterF=f;gl.bindTexture(gl.TEXTURE_2D,atlasTex);gl.texSubImage2D(gl.TEXTURE_2D,0,48,16,gl.RGBA,gl.UNSIGNED_BYTE,waterFrames[f])}
const lineM=(()=>{const o=[],c=[[0,0,0],[1,0,0],[1,0,1],[0,0,1],[0,1,0],[1,1,0],[1,1,1],[0,1,1]],[u,v]=tileUV(3);for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]])for(const k of [a,b])o.push(...c[k],u+.05,v+.05,0,0,13.5);return mesh(o)})(); /* l.z=13.5: af=1,opaco,face topo,AO 0 => sh=1 no shader (0.27 era 0 => sh=0, contorno preto mesmo com ov branco) */
/* outline do bloco na mira e no alcance: um contorno por selection_box
   (escada/cerca/geometry quebrada ganham o contorno quebrado, igual Minecraft) */
const whiteTex=(()=>{const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1,1);return texture(c)})();
/* contorno branco fino nas arestas da selection_box do bloco mirado (imagem do
   usuario), 1 draw de linhas por caixa, sem alocacao por frame */
function drawOutline(vp){if(screen)return;const r=mine.c?{hit:mine.c,id:get(...mine.c)}:raycast(eye(),dirOf(me.yaw,me.pitch));if(!r||!r.id)return;
 const [x,y,z]=r.hit,bx=selectionBoxes(r.id,x,y,z);if(!bx.length)return;
 gl.disable(gl.BLEND);gl.depthMask(true);gl.uniform3f(U.ov,1,1,1);gl.uniform3f(U.tint,1,1,1);gl.uniform1f(U.al,1);gl.uniform4f(U.gv,0,0,0,0);gl.bindTexture(gl.TEXTURE_2D,whiteTex);gl.lineWidth(1);
 gl.bindBuffer(gl.ARRAY_BUFFER,lineM.buf);gl.vertexAttribPointer(A.p,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(A.t,2,gl.FLOAT,false,32,12);gl.vertexAttribPointer(A.l,3,gl.FLOAT,false,32,20);
 for(const bb of bx){const w=bb[3]-bb[0]+.01,h=bb[4]-bb[1]+.01,dd=bb[5]-bb[2]+.01;
  gl.uniformMatrix4fv(U.m,false,chain(vp,T(x+bb[0]-.005,y+bb[1]-.005,z+bb[2]-.005),new Float32Array([w,0,0,0,0,h,0,0,0,0,dd,0,0,0,0,1])));
  gl.drawArrays(gl.LINES,0,24)}if(inNether())gl.uniform3f(U.tint,1.06,.78,.72)}
/* 0.86: preview contorno do script (WorldBuilder): caixa/forma wireframe
   branca transparente; segmentos globais viram locais (rebase ox/oz).
   Buffer reutilizado, so remonta quando os segmentos mudam. */
let pvBuf=null,pvKey='';
function drawPreviews(vp){
 if(typeof MCUI==='undefined'||!MCUI.previews)return;
 const list=MCUI.previews().filter(p=>!p.dim||p.dim===world.dim);
 if(!list.length){pvKey='';return}
 const key=list.map(p=>p.id+':'+p.segs.length+':'+
  (p.segs[0]?p.segs[0].flat().join(','):'')+':'+
  (p.segs[p.segs.length-1]?p.segs[p.segs.length-1].flat().join(','):'')).join('|');
 if(key!==pvKey){pvKey=key;
  const ox=world.ox||0,oz=world.oz||0,o=[];
  for(const p of list)for(const [a,b] of p.segs)
   for(const v of [a,b])o.push(v[0]-ox,v[1],v[2]-oz,0,0,0,0,13.5);
  pvBuf=mesh(o,pvBuf)}
 if(!pvBuf||!pvBuf.n)return;
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 gl.depthMask(false);gl.uniform3f(U.ov,1,1,1);gl.uniform4f(U.gv,0,0,0,0);
 gl.bindTexture(gl.TEXTURE_2D,whiteTex);gl.lineWidth(1);
 gl.bindBuffer(gl.ARRAY_BUFFER,pvBuf.buf);
 gl.vertexAttribPointer(A.p,3,gl.FLOAT,false,32,0);
 gl.vertexAttribPointer(A.t,2,gl.FLOAT,false,32,12);
 gl.vertexAttribPointer(A.l,3,gl.FLOAT,false,32,20);
 gl.uniformMatrix4fv(U.m,false,vp);
 let off=0;
 for(const p of list){const n=p.segs.length*2;if(!n)continue;
  const c=p.cor||[1,1,1];
  gl.uniform3f(U.tint,c[0],c[1],c[2]);gl.uniform1f(U.al,p.alpha??.9);
  gl.drawArrays(gl.LINES,off,n);off+=n}
 gl.uniform1f(U.al,1);gl.uniform3f(U.tint,1,1,1);
 gl.depthMask(true);gl.disable(gl.BLEND)}
/* 0.116: Menu Dev (F3) mostra a hitbox de TODA entidade, igual Minecraft:
   branco = player, vermelho = mob, amarelo = drop/orbe, ciano = projetil,
   laranja = TNT acesa/bloco caindo. Linha de olho no player/mob. */
function drawHitboxes(vp){const boxes=[];
 const add=(pos,hw,h,c,eyeH)=>{if(pos&&pos.every(Number.isFinite))boxes.push([pos,hw,h,c,eyeH])};
 add(me.pos,.3,playerH(),[1,1,1],(me.eyeH??1.62));
 for(const p of Net.players.values()){if((p.dim||'overworld')!==world.dim)continue;const q=local(p.pos);add(q,.3,(p.flags&162)?.6:1.8,[1,1,1],(p.flags&162)?.4:1.62);
  for(const m of p.mobs||[]){const K=MOBS[m.type]||{h:1};add(local(m.pos),mw(K)/2,mh(m,K),[1,.2,.2],mh(m,K)*.85)}}
 for(const m of mobs){if(m.hp<=0||m.die||entFrozen(m.pos))continue;const K=MOBS[m.type]||{h:1};add(m.pos,mwM(m,K)/2,mh(m,K),[1,.2,.2],mh(m,K)*.85)}
 for(const d of drops)add(d.pos,.125,.25,[1,.85,0]);
 for(const o of orbs)add(o.pos,.1,.2,[1,.85,0]);
 for(const pr of projs)add(pr.pos,.125,.25,[0,.9,1]);
 for(const f of fall)add([f.gx-(world.ox||0),f.y,f.gz-(world.oz||0)],.49,.98,[1,.55,0]);
 if(typeof TNTS!=='undefined')for(const t of TNTS)add([t.pos[0],t.pos[1]-.49,t.pos[2]],.49,.98,[1,.55,0]);
 if(!boxes.length)return 0;
 gl.disable(gl.BLEND);gl.depthMask(true);gl.uniform3f(U.ov,1,1,1);gl.uniform1f(U.al,1);gl.uniform4f(U.gv,0,0,0,0);
 gl.bindTexture(gl.TEXTURE_2D,whiteTex);gl.lineWidth(1);
 gl.bindBuffer(gl.ARRAY_BUFFER,lineM.buf);gl.vertexAttribPointer(A.p,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(A.t,2,gl.FLOAT,false,32,12);gl.vertexAttribPointer(A.l,3,gl.FLOAT,false,32,20);
 for(const[pos,hw,h,c,eyeH]of boxes){gl.uniform3f(U.tint,c[0],c[1],c[2]);
  gl.uniformMatrix4fv(U.m,false,chain(vp,T(pos[0]-hw,pos[1],pos[2]-hw),new Float32Array([hw*2,0,0,0,0,h,0,0,0,0,hw*2,0,0,0,0,1])));
  gl.drawArrays(gl.LINES,0,24);
  if(eyeH){gl.uniformMatrix4fv(U.m,false,chain(vp,T(pos[0]-hw,pos[1]+eyeH,pos[2]-hw),new Float32Array([hw*2,0,0,0,0,.001,0,0,0,0,hw*2,0,0,0,0,1])));gl.drawArrays(gl.LINES,0,24)}}
 gl.uniform3f(U.tint,1,1,1);if(inNether())gl.uniform3f(U.tint,1.06,.78,.72);return boxes.length}
let infoText='',stepN=0;const PERF={},LAGLOG=[];let PERF_PREV={};function timed(n,fn){const t0=performance.now();const r=fn();PERF[n]=(PERF[n]||0)+performance.now()-t0;return r}

/* ---------- laço principal ---------- */
let last=performance.now(),acc={sand:.03,water:.11,net:.017,save:0,time:1.3,farm:.17},fps=60,dayNow=1; /* offsets: picos nao coincidem */
function tickWorld(dt){if(projs.length)projTick(dt);bossBarTick(dt);if(world.host)pwTick(dt);if(world.host||world.server){if(world.survival||wo("mobs"))mobTick(dt);furnTick(dt)}else if(GW()){remoteTick(dt);fallTick(dt);if(world.survival||wo('mobs'))mobTick(dt)}
 if(world.host){if(wo('cycle')){if(world.time+dt>=600)world.days++;world.time=(world.time+dt)%600}acc.sand+=dt;acc.water+=dt;acc.save+=dt;acc.time+=dt;
  fallTick(dt);weatherTick(dt);fireTick(dt);portalTick(dt);acc.farm+=dt;if(acc.farm>.5){acc.farm-=.5;farmTick();saplingTick()}if(acc.sand>.1){acc.sand-=.1;sandTick()}if(acc.water>.25){acc.water-=.25;waterTick()}lavaAcc+=dt;if(lavaAcc>1.5){lavaAcc=0;lavaTick()} /* 0.141 lava 1,5s x agua 0,25s */if(acc.save>6){acc.save=0;if(saveDirty||world.server){const sv=()=>timed('Save',saveWorld);if(window.requestIdleCallback)requestIdleCallback(sv,{timeout:4000});else setTimeout(sv,50)}} /* sem mudanca no mundo finito: nao empacota 1M de celulas a toa */
  if(acc.time>3){acc.time-=3;Net.broadcast({t:'time',v:world.time,days:world.days,w:world.weather|0})}
  if(netBatch.length){Net.broadcast({t:'sets',l:netBatch,dim:world.dim});netBatch=[]}}
 else{portalTick(dt);if(wo('cycle'))world.time=(world.time+dt)%600}
 acc.net+=dt;if(acc.net>.05){acc.net-=.05;
  if(world.host){if(Net.conns.size){Net.broadcast({t:'states',l:Net.states()});if(!world.server){const em=Net.ents();for(const [k,c] of Net.conns){const p=Net.players.get(k);if(p&&(p.dim||'overworld')===world.dim&&c.open)c.send(em)}}if(world.server){const now=performance.now();for(const [k,c] of Net.conns){const p=Net.players.get(k);if(p&&now-p.seen>12000){c.close();Net.drop(k)}}}}}
  else{Net.send({t:'pos',dim:world.dim,p:global_(me.pos).map(v=>+v.toFixed(2)),y:me.yaw,x:me.pitch,s:me.swings,c:held.sneak&&!me.fly,h:me.hp<=0?-1:heldId()||0,m:Net.myMobs(),f:(eatS?1:0)|(me.swim?2:0)|(me.spec?4:0)|(held.sprint&&Math.hypot(me.vel[0],me.vel[2])>4.5?8:0)|(me.burnT>0?16:0)|(me.glide?32:0)|(shieldActive()?64:0)|(me.crawl?128:0),so:me.swingsO,oh:off[0]?off[0].id:0,em:myEmote?emoteIdx(myEmote.id)+1:0,ar:arm.map(x=>x?x.id:0)});
   if(world.server){if(Net.host&&performance.now()-Net.lastHost>7000)Net.migrate();acc.save+=.1;if(acc.save>20){acc.save=0;saveWorld()}}}}
 for(const p of Net.players.values()){const dx=p.goal[0]-p.pos[0],dz=p.goal[2]-p.pos[2],sp=Math.hypot(dx,dz),ox=p.pos[0],oz=p.pos[2];for(let i=0;i<3;i++)p.pos[i]+=(p.goal[i]-p.pos[i])*(1-Math.exp(-dt*13.4));animStep(p,(p.pos[0]-ox)/Math.max(dt,1e-3),(p.pos[2]-oz)/Math.max(dt,1e-3),p.body??p.yaw,dt,undefined,false,Math.abs(p.pos[1]-(p._py??p.pos[1]))>.004&&!(p.flags&162),(p.pos[1]-(p._py??p.pos[1]))/Math.max(dt,1e-3));p._py=p.pos[1];p.rk=(p.flags&8)?1:0; /* 0.87: correr seco */
  {const k=1-Math.exp(-dt*24);if(p.gyaw!==undefined){p.yaw+=wrap(p.gyaw-p.yaw)*k;p.pitch+=(p.gpitch-p.pitch)*k}}bodyTurn(p,p.yaw,sp>.05,dt,dx,dz);p.swingT+=dt;p.swingO+=dt;p.cc=p.sneak?1:0;p.crouch=p.cc /* 0.87: agachar seco tambem no outro player */}}
function lightFor(p){const x=Math.floor(p[0]),y=Math.floor(p[1]+1),z=Math.floor(p[2]);return [skyAt(x,y,z)/15,blkAt(x,y,z)/15]}
function frame(now){requestAnimationFrame(frame);const rawDt=(now-last)/1000,dt=Math.min(.05,rawDt);
 if(world&&rawDt>.034&&last>0&&now-(frame._lagT||0)>500){frame._lagT=now;const cpu=Object.values(PERF).reduce((a,v)=>a+v,0),resid=rawDt*1000-cpu;
  const parts=Object.entries(PERF).filter(([,v])=>v>1).sort((a,b)=>b[1]-a[1]).map(([k,v])=>'-'+Math.round(v)+'ms '+k);
  if(resid>4)parts.push('-'+Math.round(resid)+'ms GPU/vsync');
  LAGLOG.unshift('FPS '+Math.round(1/rawDt)+' ('+Math.round(rawDt*1000)+'ms) '+(parts.join(' ')||'sem CPU medida')+(frame._resized?' (resize)':''));if(LAGLOG.length>6)LAGLOG.length=6}
 frame._resized=false;
 PERF_PREV={...PERF};for(const k in PERF)delete PERF[k];animFire(now);fps+=(1000/Math.max(1,now-last)-fps)*.05;last=now;
 /* resolucao dinamica em degraus pequenos com cooldown: desce rapido se o frame
    estoura (>19,5ms por 0,7s), sobe devagar segurando o vsync (<17,8ms por 8s:
    em tela 60Hz o frame minimo e 16,7ms, entao o criterio antigo de 13,5ms
    nunca subia e a imagem ficava borrada). Nunca oscila (troca de canvas = hitch).
    Slider do usuario continua sendo o teto; teto de pixels evita 6Mpx no res=2. */
 const DRS=CH.resolucaoDinamica.degraus;if(frame._drs>=DRS.length)frame._drs=DRS.length-1;if(frame._drs===undefined){frame._drs=0;frame._ft=16;frame._cool=0;frame._lowT=0;frame._hiT=0}
 if(rawDt>0&&rawDt<.25)frame._ft+=(rawDt*1000-frame._ft)*Math.min(1,rawDt*2.5);
 if(window.REC_SIZE){frame._drs=0;frame._lowT=frame._hiT=0}
 else if(now>frame._cool){
  if(frame._ft>CH.resolucaoDinamica.frameLentoMs&&frame._drs<DRS.length-1){frame._lowT+=dt;frame._hiT=0;if(frame._lowT>CH.resolucaoDinamica.segundosPraDescer){frame._drs++;frame._lowT=0;frame._cool=now+CH.resolucaoDinamica.esperaAposDescerSeg*1000}}
  else if(frame._ft<CH.resolucaoDinamica.frameBomMs&&frame._drs>0){frame._hiT+=dt;frame._lowT=0;if(frame._hiT>CH.resolucaoDinamica.segundosPraSubir*(_DESKTOP?4:1)){frame._drs--;frame._hiT=0;frame._cool=now+CH.resolucaoDinamica.esperaAposSubirSeg*(_DESKTOP?6:1)*1000}} /* 0.124 PC: resolucao dinamica nao fica trocando o canvas (cada troca = frame piscando) */
  else{frame._lowT=Math.max(0,frame._lowT-dt);frame._hiT=Math.max(0,frame._hiT-dt)}}
 let dpr=window.REC_DPR||Math.min(devicePixelRatio||1,2)*cfg.res*DRS[frame._drs];
 const pxCap=CH.resolucaoDinamica.tetoPixels,px=VW()*VH()*dpr*dpr;if(!window.REC_SIZE&&px>pxCap)dpr*=Math.sqrt(pxCap/px);
 const cw=window.REC_SIZE?window.REC_SIZE[0]:Math.round(VW()*dpr),ch=window.REC_SIZE?window.REC_SIZE[1]:Math.round(VH()*dpr);if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch;frame._resized=true}
 gl.uniform1i(U.s,0);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.viewport(0,0,cw,ch);
 if(!world){ // menu e vestiário: só o boneco
  gl.colorMask(true,true,true,true);gl.clearColor(.11,.15,.2,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);drawBg((screen==='title'||screen==='loja'||screen==='wardrobe')?bgStarTex:null); /* 0.80/0.84: fundo dele na inicial, loja e vestiario */
  if(LD&&LD.timeOnly)loadTick(); /* 0.82: loading de salvar roda sem mundo (saiu) */
  if(screen==='loja'||screen==='wardrobe'){drawShopPlayer(now,cw,ch);if(screen==='wardrobe')pumpSkinPrev(cw,ch);return}
  if(screen!=='title')return;
  const ui=UIP[screen];
  if(!ui.drag&&Math.abs(ui.vel)>.02){ui.yaw+=ui.vel*dt;ui.vel*=Math.exp(-dt*2.2)} /* inercia do giro, so desta UI */
  let x=screen==='title'?.025:0,y=0,w=screen==='wardrobe'?.38:.35,h=1; /* 0.80: personagem a esquerda igual ao print */
  gl.viewport(x*cw,y*ch,w*cw,h*ch);gl.uniform1f(U.day,1);gl.uniform1f(U.br,.2);gl.uniform1f(U.far,100);gl.uniform3f(U.fog,0,0,0);
  const z=screen==='wardrobe'?ui.zoom:1,vp=chain(persp(.7,w*cw/(h*ch),.1,50),T(0,-.95,(screen==='title'?-4.55:-3.4)/z));
  drawPlayer(vp,myLook,[0,0,0],ui.yaw,ui.pitch,now/180,0,1,0,{armor:[0,0,0,0],capeKey:'ui-'+screen,emote:{key:'ui-wardrobe',id:screen==='wardrobe'?wardEmote:null,t:wardEmote?(now-wardEmoteT0)/1000:0}}); /* 0.99: inicial SO capa/cosmeticos — elitra NAO aparece na inicial (ele estranhou), sem armadura/item na mao */
  if(screen==='wardrobe')pumpSkinPrev(cw,ch);return}
 camStep(dt);const dead=screen==='death';
 if(!screen)timed('Fisica',()=>physics(dt));else if(!dead&&(!world.host||Net.conns.size)){const keep={...held};timed('Fisica',()=>physics(dt));Object.assign(held,keep)}
 if(myEmote&&(held.jump||Math.hypot(me.vel[0],me.vel[2])>.7||Math.hypot(joy.x,joy.y)>.35))stopEmote();me.swingT+=dt;me.swingO+=dt;me.crouch=held.sneak&&!me.fly?1:0;sitTick(dt);{const j=frame._joy||(frame._joy=$('#joy'));if(frame._snk!==!!held.sneak){frame._snk=!!held.sneak;j.classList.toggle('sneaking',frame._snk)}};bodyTurn(me,me.yaw,Math.hypot(me.vel[0],me.vel[2])>.1,dt,me.vel[0],me.vel[2]);camDynStep(dt) /* 0.51: altura da camera + FOV dinamico (toggle dyncam) */
 const alone=world.host&&!Net.conns.size;if(!(screen&&screen!=='inv'&&alone))timed('Mundo',()=>tickWorld(dt));if(world.inf)rebase();if(surv()&&!screen){survTick(dt);if(mine.off&&mine.c)withOff(()=>mineTick(dt));else mineTick(dt)}if(!screen||FW()||GW()){dropTick(dt);if(surv())orbTick(dt)}
 fxTick(dt);animWater(now);
 const step=Math.floor(me.phase/Math.PI);if(step!==stepN){stepN=step;if(me.ground&&!held.sneak&&me.amp>.3){const u=get(Math.floor(me.pos[0]),Math.floor(me.pos[1]-.5),Math.floor(me.pos[2]));if(isSolid(u))snd(u,'step',.22)}}
 STREAM_DL=performance.now()+(screen==='loadscr'?CH.streaming.orcamentoMsCarregando:CH.streaming.orcamentoMsPorFrame); /* trabalho adiavel total do frame: ~5ms, o resto e render/fisica */
 if(lightDirty&&performance.now()<STREAM_DL)timed('Sombras',lightUpdate);const builtUrgent=timed('Chunks',flushUrgent);
 meshBand(); /* faixa vertical com histerese: remonta só quando sai da zona confortável */
 const far=world.inf?Math.min(cfg.dist*CS,34):cfg.dist*CS,ox=world.ox||0,oz=world.oz||0;
 if(MP.q.length&&!builtUrgent)timed('Chunks',()=>MP.apply());loadTick(); /* chunk urgente ja custou o frame: upload espera o proximo (sem pico somado) */
 if(dirty.size&&!lightDirty&&!builtUrgent&&!timed('Chunks',()=>MP.pump())){timed('Chunks',()=>{const t0=performance.now(),budget=screen==='loadscr'?10:Math.max(1,STREAM_DL-t0);for(const [,k,a,b] of dirtySorted()){if(!dirty.has(k))continue;buildChunk(a,b);dirty.delete(k);urgent.delete(k);if(performance.now()-t0>budget)break}})}
 const _r0=performance.now();const t=world.time/600,_def=dimDef();dayNow=inNether()?.55:inEnd()?.5:!_def.sky.sun&&!_def.sky.moon?.55:dayCurve(t); /* 0.118 meia-noite (t=402/600) dayNow=.04 = bem escuro, so silhueta/tocha */if(world.weather&&_def.weather.rain)dayNow*=world.weather===2?.5:.72;
 const under=isWater(get(...eye().map(Math.floor))),inLav=isLava(get(...eye().map(Math.floor))),dusk=!_def.sky.sun?0:Math.max(0,1-Math.abs(Math.sin(t*Math.PI*2+.5))*3.2); /* 0.117 por-do-sol so no horizonte, meia-noite sem rosa claro */
 const _bioSky=_def.biomes&&_def.biomes.length?biomeAtCol(Math.max(0,Math.min(W-1,Math.floor(me.pos[0]))),Math.max(0,Math.min(D-1,Math.floor(me.pos[2])))):null; /* 0.54: ceu/fog do bioma atual, 1 consulta cacheada por frame */
 const _skyCol=_drgb((_bioSky&&_bioSky.sky&&_bioSky.sky.color)||_def.sky.color),_fogCol=_drgb((_bioSky&&_bioSky.sky&&_bioSky.sky.fog)||_def.sky.fog);
 const _pr=world.weather?precipAt(me.pos[0],me.pos[2],me.pos[1]):0,_storm=world.weather===2&&_pr>0,_bliz=_storm&&_pr===2; /* 0.119 tempestade/nevasca */
 const _wFog=_bliz?16:_storm?34:_pr===2?64:_pr===1?80:0; /* 0.119 alcance da nevoa: nevasca fecha em ~16, tempestade ~34 */
 const col0=inLav?[.85,.32,.04]:under?[.05,.15*dayNow+.05,.4*dayNow+.08]:_skyCol&&dimOf()!=='overworld'?_skyCol.map(v=>v*(.35+.65*dayNow)):inNether()?[.16,.045,.035]:inEnd()?[.035,.025,.06]:[.52*dayNow*dayNow+dusk*.42,.72*Math.pow(dayNow,1.6)+dusk*.02-dusk*.08*(1-dayNow),.98*Math.pow(dayNow,1.35)+.012-dusk*.2+dusk*dusk*.05] /* 0.118 ceu de meia-noite quase preto */; /* 0.52/0.54: cor do ceu do JSON/bioma */
 const _wCol=_bliz?[.55,.59,.68]:_storm?[.38,.42,.48]:null; /* 0.119 ceu/nevoa cinza-azulada da tempestade, palida na nevasca (referencia) */
 /* 0.120: fog do bioma no overworld (fog_color do JSON), fundindo suave
    entre biomas e no tempo; tempestade continua cinza, noite escurece junto */
 const _bioFog=dimOf()==='overworld'&&!inLav&&!under?biomeFogAt(me.pos[0],me.pos[2]):null;
 if(_bioFog){const k=frame._fogSm?1-Math.exp(-dt*1.8):1;
  frame._fogSm=frame._fogSm?frame._fogSm.map((v,i)=>v+(_bioFog[i]-v)*k):_bioFog.slice()}
 const _fogDay=frame._fogSm?frame._fogSm.map(v=>v*(.06+.94*dayNow)):null;
 const col=_wCol&&!inLav&&!under?col0.map((v,i)=>v*.25+_wCol[i]*(.35+.65*dayNow)*.75)
  :_fogDay?col0.map((v,i)=>v*.6+_fogDay[i]*.4):col0;
 const fogCol=inLav||under?col:_storm||_bliz?col
  :dimOf()==='overworld'&&_fogDay?col.map((v,i)=>v*.3+_fogDay[i]*.7)
  :!_fogCol?col:_fogCol.map(v=>v*(.35+.65*dayNow));
 gl.colorMask(true,true,true,true);gl.clearColor(...col,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.colorMask(true,true,true,false);gl.uniform3f(U.fog,...fogCol);gl.uniform1f(U.br,cfg.bright);if(inNether())gl.uniform3f(U.tint,1.06,.78,.72);else gl.uniform3f(U.tint,1,1,1);
 let cam=eye(),yaw=me.yaw,pitch=me.pitch,roll=dead?.5:me.invT>.2?(me.invT-.2)*.5:0;
 {const wk=portalWarpK();if(wk>0){const nw=performance.now();roll+=Math.sin(nw/180)*.18*wk;pitch+=Math.sin(nw/230)*.05*wk;yaw+=Math.sin(nw/260)*.04*wk}} /* 0.52: camera tonta/distorsao no portal */
 me.bobG=(me.bobG||0)+(((me.ground&&cfg.bob)?1:0)-(me.bobG||0))*(1-Math.exp(-dt*11));if(!me.cam&&me.bobG>.01){const a=me.amp*me.bobG,sn=Math.sin(me.phase)*.045*a;cam[1]+=(1-Math.cos(2*me.phase))*.03*a;cam[0]+=Math.cos(me.yaw)*sn;cam[2]-=Math.sin(me.yaw)*sn;roll+=Math.sin(me.phase)*.006*a}
 let camDist=4;
 if(me.cam){if(me.cam===2){yaw+=Math.PI;pitch=-pitch}const d=dirOf(yaw,pitch);
  /* camera 3a pessoa CLASSICA (como antes): boom reto atras (ou na frente na
     vista frontal), encurtando suave ao colidir com bloco (DDA). Sem desviar
     pro lado, sem subir por cima, sem enquadramento de perfil. O anti-lag e
     so o near-clip do proprio boneco ao desenhar (abaixo): colado na parede,
     a parte do boneco grudada na camera e cortada pelo plano near em vez de
     virar tela inteira de overdraw, igual a vista de frente que nao lagava. */
  const back=[-d[0],-d[1],-d[2]],hit=raycast(cam,back,4.2);
  const want=hit?Math.max(0,Math.hypot(hit.p[0]-cam[0],hit.p[1]-cam[1],hit.p[2]-cam[2])-.25):4;
  me.camD=me.camD===undefined?want:me.camD+(want-me.camD)*(1-Math.exp(-dt*(want<me.camD?30:8)));
  camDist=me.camD;cam=cam.map((v,i)=>v+back[i]*camDist)}else me.camD=undefined;
 me.fk=held.sprint&&Math.hypot(me.vel[0],me.vel[2])>4.5?1:0; /* 0.87: correr seco */
 const proj=persp(fovNow()*Math.PI/180,cw/ch,.05,220),rot=chain(proj,RZ(roll),RX(pitch),RY(Math.PI-yaw)),vp=chain(rot,T(-cam[0],-cam[1],-cam[2]));
 if(!under&&dimDef().template!=='nether')drawSky(rot,t);
 gl.uniform1f(U.day,dayNow);gl.uniform1f(U.far,under||inLav?14:inNether()?Math.min(far,52):_wFog?Math.min(far,_wFog):far) /* 0.119 nevoa */;gl.uniform3f(U.ov,0,0,0);gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 const fwx=Math.sin(yaw),fwz=Math.cos(yaw),vis=[];
 for(const c of chunks.values()){const x=c.gx*CS-ox,z=c.gz*CS-oz,dx=x+8-cam[0],dz=z+8-cam[2],dd=dx*dx+dz*dz;if(dd>(far+12)*(far+12)||(Math.abs(pitch)<.9&&dx*fwx+dz*fwz<-13))continue;if(!inFrustum(vp,x,z))continue;vis.push([dd,c,chain(vp,T(x,0,z)),x,z])}
 vis.sort((a,b)=>a[0]-b[0]);frame._visN=vis.length; /* frente pra tras: early-Z descarta o que esta atras */
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
 useOpq(true);gl.uniform3fv(U.tp,TPAL);gl.uniform1f(U.day,dayNow);gl.uniform1f(U.br,cfg.bright);gl.uniform1f(U.far,under||inLav?14:inNether()?Math.min(far,52):_wFog?Math.min(far,_wFog):far) /* 0.119 nevoa */;
 gl.uniform3f(U.fog,...fogCol);gl.uniform3f(U.ov,0,0,0);gl.uniform3f(U.tint,...(inNether()?[1.06,.78,.72]:[1,1,1]));gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 gl.uniform2f(U.aoRad,...aoRadFor(cfg.aoR));gl.uniform2f(U.camXZ,me.pos[0],me.pos[2]);for(const [,c,m,x,z] of vis){gl.uniformMatrix4fv(U.m,false,m);gl.uniform2f(U.coff,x,z);draw(c.o)}
 useOpq(false);gl.disable(gl.CULL_FACE); /* cutout dupla-face: folha/vidro fechados de qualquer angulo (face interna so existe num sentido) */
 gl.uniform3fv(U.tp,TPAL);gl.uniform1f(U.day,dayNow);gl.uniform1f(U.br,cfg.bright);gl.uniform1f(U.far,under||inLav?14:inNether()?Math.min(far,52):_wFog?Math.min(far,_wFog):far) /* 0.119 nevoa */;
 gl.uniform3f(U.fog,...fogCol);gl.uniform3f(U.ov,0,0,0);gl.uniform3f(U.tint,...(inNether()?[1.06,.78,.72]:[1,1,1]));gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 gl.uniform2f(U.aoRad,...aoRadFor(cfg.aoR));gl.uniform2f(U.camXZ,me.pos[0],me.pos[2]);for(const [,c,m,x,z] of vis){gl.uniformMatrix4fv(U.m,false,m);gl.uniform2f(U.coff,x,z);draw(c.c)}
 gl.uniform2f(U.aoRad,...aoRadFor(cfg.aoR));gl.uniform2f(U.camXZ,me.pos[0],me.pos[2]);for(const [,c,m,x,z] of vis){gl.uniformMatrix4fv(U.m,false,m);gl.uniform2f(U.coff,x,z);draw(c.x)}
 {const sh=[];for(const p of Net.players.values()){if(p.dead||((p.flags&4)&&!me.spec)||(p.dim||'overworld')!==world.dim)continue;const at=local(p.pos);if(Math.hypot(at[0]-me.pos[0],at[2]-me.pos[2])<48)sh.push([at,.38])}
  for(const p of Net.players.values()){if((p.dim||'overworld')!==world.dim)continue;for(const m of p.mobs||[]){const at=local(m.pos),K=MOBS[m.type];if(K&&Math.hypot(at[0]-me.pos[0],at[2]-me.pos[2])<40)sh.push([at,Math.min(.7,Math.max(.3,mw(K)*.55))])}}
  for(const m of mobs){const K=MOBS[m.type];if(K&&!entFrozen(m.pos))sh.push([m.pos,Math.min(.7,Math.max(.3,mw(K)*.55))])}
  if(me.cam&&!me.spec)sh.push([me.pos,.38]);drawShadows(vp,sh)}
 for(const p of Net.players.values()){if(p.dead||((p.flags&4)&&!me.spec)||(p.dim||'overworld')!==world.dim){if(p._tv){p.tag.style.display='none';p._tv=false}continue}const at=local(p.pos),dist=Math.hypot(at[0]-me.pos[0],at[2]-me.pos[2]);if(dist>48){if(p._tv){p.tag.style.display='none';p._tv=false}continue}
  if(p.ht>0){p.ht-=dt;gl.uniform3f(U.tint,1.5,.5,.5)}
  if((p.flags&1)&&p.item&&(p.ect=(p.ect||0)-dt)<=0){p.ect=.26;try{const t=FACE_TILES(p.item,4);if(t!==undefined){const yw=p.yaw||0,fx=Math.sin(yw),fz=Math.cos(yw);for(let i=0;i<3;i++)addPart([at[0]+fx*.4+(Math.random()-.5)*.2,at[1]+1.35,at[2]+fz*.4+(Math.random()-.5)*.2],[fx+(Math.random()-.5),Math.random()*1.3,fz+(Math.random()-.5)],.35+Math.random()*.25,tileUV(t,true),.045,14);blip(160+Math.random()*80)}}catch{}}
  drawPlayer(vp,p.look,at,p.body??p.yaw,p.pitch,p.phase,p.amp,...lightFor(at),{head:wrap(p.yaw-(p.body??p.yaw)),hit:swingAmount(p),crouch:p.crouch,item:p.item,item2:p.item2,hitO:swingAmount({swingT:p.swingO}),ghost:!!(p.flags&4),run:p.rk||0,mvF:p.mvF,mvS:p.mvS,turn:p.turnRate||0,air:p.airA||0,rise:p.rise||0,fall:p.fall||0,land:p.landP||0,dt,capeKey:'r'+p.info.id,eat:p.flags&1,swim:(p.swa=(p.swa||0)+((p.flags&2?1:0)-(p.swa||0))*.15),emote:{key:'r'+p.info.id,id:p.emote&&EMOTES[p.emote-1]?EMOTES[p.emote-1][0]:null,t:p.emote?(performance.now()-(p.emoteT0||performance.now()))/1000:0},sit:(()=>{p.sitProg=Math.max(0,Math.min(SIT_DOWN,(p.sitProg||0)+((p.flags&256)?dt:-dt*2)));p.sitIdle=(p.flags&256)&&p.sitProg>=SIT_DOWN?(p.sitIdle||0)+dt:0;return p.sitProg>0?{t:p.sitProg+p.sitIdle}:null})(),armor:p.armor||null,block:(p.bla=(p.bla||0)+(((p.flags&64)?1:0)-(p.bla||0))*Math.min(1,dt*10)),glideA:(p.gla=(p.gla||0)+(((p.flags&32)?1:0)-(p.gla||0))*(1-Math.exp(-dt*5))),crawl:(p.cra=(p.cra||0)+(((p.flags&128)?1:0)-(p.cra||0))*Math.min(1,dt*10)),glidePitch:Math.PI/2+Math.max(-1.57,Math.min(1.57,p.pitch||0))});gl.uniform3f(U.tint,1,1,1);
  const q=[at[0],at[1]+((p.flags&162)?1:2.15),at[2],1] /* 0.83: nick acompanha o corpo deitado */,c=[0,1,2,3].map(r=>vp[r]*q[0]+vp[4+r]*q[1]+vp[8+r]*q[2]+vp[12+r]);
  if(p._vc!==p.vc){p._vc=p.vc;vcTag(p)}{const vis=c[3]>0,tx=Math.round((c[0]/c[3]+1)*VW()/2),ty=Math.round((1-c[1]/c[3])*VH()/2);if(vis!==p._tv){p._tv=vis;p.tag.style.display=vis?'':'none'}if(vis&&(tx!==p._tx||ty!==p._ty)){p._tx=tx;p._ty=ty;p.tag.style.transform='translate3d('+tx+'px,'+ty+'px,0) translate(-50%,-100%)'}}}
 for(const p of Net.players.values()){if((p.dim||'overworld')!==world.dim)continue;for(const m of p.mobs||[]){const k=Math.min(1,dt*10),mv=Math.hypot(m.goal[0]-m.pos[0],m.goal[2]-m.pos[2]);for(let i=0;i<3;i++)m.pos[i]+=(m.goal[i]-m.pos[i])*k;if(mv>.03)m.ph+=dt*6;m.ht-=dt;
  if(m.atkT!=null){m.atkT+=dt;if(m.atkT>3)m.atkT=null}if(m.hurtT!=null){m.hurtT+=dt;if(m.hurtT>3)m.hurtT=null}
  const at=local(m.pos);if(Math.hypot(at[0]-me.pos[0],at[2]-me.pos[2])<40)drawMob(vp,{...m,pos:at,mv:mv>.03})}} /* 0.66: bebe/sela/cor do mob remoto */
 for(const m of mobs)if(!entFrozen(m.pos))drawMob(vp,m);mobNameTags(vp);drawProjs(vp,now); /* 0.66: nome sobre a cabeca */for(const d of drops)if(!entFrozen(d.pos))drawDrop(vp,d,now);for(const o of orbs)if(!entFrozen(o.pos))drawOrb(vp,o,now);for(const f of fall)if(!entFrozen([f.gx-(world.ox||0),f.y,f.gz-(world.oz||0)]))drawFall(vp,f); /* 0.65: congelado nao desenha */drawDynBlocks(vp); /* 0.35: bloco geo com textura cheia/animacao */
 if(me.cam){const vpP=camDist<1.05?chain(persp(fovNow()*Math.PI/180,cw/ch,Math.min(.55,Math.max(.05,1.05-camDist)),220),RZ(roll),RX(pitch),RY(Math.PI-yaw),T(-cam[0],-cam[1],-cam[2])):vp;
  drawPlayer(vpP,myLook,me.pos, /* boneco sempre desenhado; colado, o near corta so a parte grudada na camera (sem overdraw, sem sumir longe) */me.body,me.pitch,me.phase,me.amp,...lightFor(me.pos),{head:wrap(me.yaw-me.body),hit:swingAmount(me),crouch:me.cc??me.crouch,item:heldId(),item2:off[0]?off[0].id:0,hitO:swingAmount({swingT:me.swingO}),eat:!!eatS,swim:me.swimA,ghost:!!me.spec,run:me.fk||0,mvF:me.mvF,mvS:me.mvS,turn:me.turnRate||0,air:me.airA||0,rise:me.rise||0,fall:me.fall||0,land:me.landP||0,dt,capeKey:'me',emote:myEmoteAn(),sit:sitAn(),armor:arm.map(x=>x?x.id:0),block:shieldBlockA(),glideA:me.glideA||0,crawl:me.crawlA||0,glidePitch:Math.PI/2+Math.max(-1.57,Math.min(1.57,me.pitch))});}
 drawParts(vp,yaw,pitch);drawPrecip(dt,vp,yaw);curVP=vp;drawOutline(vp);drawPreviews(vp); /* 0.86 preview contorno */ if(cfg.dev)drawHitboxes(vp); /* 0.116 hitbox de entidade no Menu Dev */
 if(cfg.cloudMode!=='nao'&&!under&&dimDef().sky.sun)drawClouds(chain(persp(fovNow()*Math.PI/180,cw/ch,.05,600),RZ(roll),RX(pitch),RY(Math.PI-yaw),T(-cam[0],-cam[1],-cam[2])));
 gl.uniform1f(U.day,dayNow);gl.uniform1f(U.far,under?16:far);gl.uniform3f(U.ov,0,0,0);gl.bindTexture(gl.TEXTURE_2D,atlasTex);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);for(let i=vis.length-1;i>=0;i--){gl.uniformMatrix4fv(U.m,false,vis[i][2]);draw(vis[i][1].w)}gl.depthMask(true);drawRemoteCracks();drawCrack();gl.disable(gl.BLEND);
 if(!me.cam&&!dead&&!me.spec){ // mão em primeira pessoa: atrasa ao virar e sobe ao trocar de item
  gl.clear(gl.DEPTH_BUFFER_BIT);const m=model(myLook.slim),l=lightFor(me.pos),id=heldId();gl.uniform3f(U.ov,1,l[0],l[1]);gl.bindTexture(gl.TEXTURE_2D,myLook.tex);
  if(id!==me.eqId){me.eqId=id;me.eq=0}me.eq=Math.min(1,(me.eq??1)+dt*5);me.hy=(me.hy??me.yaw)+wrap(me.yaw-(me.hy??me.yaw))*(1-Math.exp(-dt*15.9));me.hp2=(me.hp2??me.pitch)+(me.pitch-(me.hp2??me.pitch))*(1-Math.exp(-dt*15.9));
  const sx=Math.max(-.12,Math.min(.12,wrap(me.yaw-me.hy)*.25)),sy=Math.max(-.1,Math.min(.1,(me.pitch-me.hp2)*.25)),drop=(1-me.eq)*.45;
  const hproj=chain(persp(1.2,cw/ch,.05,10),T(sx,sy-drop,0)),bob=Math.sin(me.phase*2)*me.amp*.018+Math.sin(now/700)*.004,hit=swingAmount(me);
  gl.uniformMatrix4fv(U.m,false,chain(hproj,T(Math.min(.6,.5*cw/ch)-.2*hit+Math.sin(me.phase)*me.amp*.025,-.66+bob-.05*me.crouch+.09*hit,-.42-.14*hit),RY(.25+.35*hit),RX(1.95-.5*hit),S(.052)));
  if(!id)draw(m.rarm.mesh);
  if(arm[1]&&!isElytraId(arm[1].id)){const at=armorTex(arm[1].id);if(at){gl.bindTexture(gl.TEXTURE_2D,at);draw(armorModel(myLook.slim).rarm)}} /* manga do peitoral em 1a pessoa; elitra NAO tem manga: mao sempre com a skin do player (0.49) */drawHand(hproj,cw,ch,hit,bob,l);drawOffHand(hproj,l,bob,dt)}
 if(wantThumb&&!dirty.size&&!lightDirty&&!MP.inflight.size&&!MP.q.length){wantThumb=false;const th=()=>{if(world&&world.host&&!world.server)timed('Thumb',takeThumb)};if(window.requestIdleCallback)requestIdleCallback(th,{timeout:3000});else setTimeout(th,300)} /* readback da GPU fora do frame */
 if(screen==='inv')drawInvPlayer(now,cw,ch);
 if(screen==='pause')drawPausePlayer(cw,ch);
 if(screen==='wardrobe'||screen==='loja'){drawShopPlayer(now,cw,ch);if(screen==='wardrobe')pumpSkinPrev(cw,ch)} /* 0.84: loja/vestiario igual referencia mesmo vindo da pause */
 PERF['Render CPU']=(PERF['Render CPU']||0)+performance.now()-_r0;
 let info;
 if(cfg.dev){if(now-(frame._it||0)>200){frame._it=now;const gp=global_(me.pos),hit=raycast(eye(),dirOf(me.yaw,me.pitch)),dirs=['Sul','Oeste','Norte','Leste'],fc=dirs[((Math.round(me.yaw/(Math.PI/2))%4)+4)%4],bm=biomeAtCol(Math.floor(me.pos[0]),Math.floor(me.pos[2]));
  frame._dev=[`Star Block (Menu Dev)  FPS: ${Math.round(fps)}`,`XYZ: ${dispPos(gp).map(v=>v.toFixed(3)).join(' / ')}  (${dimName(dimOf())})`,`Bloco: ${dispPos(gp).map(Math.floor).join(' ')}  Chunk: ${Math.floor(gp[0]/16)} ${Math.floor(gp[2]/16)}`,`Olhando: ${fc}  yaw ${(me.yaw*180/Math.PI).toFixed(1)} pitch ${(me.pitch*180/Math.PI).toFixed(1)}`,`Velocidade: ${Math.hypot(me.vel[0],me.vel[1],me.vel[2]).toFixed(2)} m/s  horizontal ${Math.hypot(me.vel[0],me.vel[2]).toFixed(2)}  vertical ${me.vel[1].toFixed(2)}${me.glide?'  (elitra'+(me.boostT>0?' + foguete':'')+')':''}`,`Modo: ${me.spec?'Espectador':surv()?'Sobrevivência':'Criativo'}${me.fly?' (voando)':''}  Dia ${world.days||0}`,hit?`Bloco olhado: ${nameOf(hit.id)||hit.id} (id ${hit.id}) em ${dispPos(global_(hit.hit)).join(' ')}`:'Bloco olhado: nenhum',hit?`Luz: ${Math.max(skyAt(...hit.prev),blkAt(...hit.prev))} (${skyAt(...hit.prev)} céu, ${blkAt(...hit.prev)} bloco)`:'',bm?`Bioma: ${bm.name||bm.n||''}  Geracao: ${world.genV||1}  Colormap: ${CFG_SRC.colormap}`:'',(()=>{try{if(world.genV>=2&&world.gen&&world.gen.params&&!inNether()){const p=world.gen.params(Math.floor(gp[0]),Math.floor(gp[2]));return `Continentalness: ${p[0].toFixed(2)}  Erosion: ${p[1].toFixed(2)}  Weirdness: ${p[2].toFixed(2)}  Temp: ${p[3].toFixed(2)}  Umidade: ${p[4].toFixed(2)}`}}catch{}return ''})(),`Chunks: ${chunks.size}  Jogadores: ${Net.players.size+1}`,`Hitboxes: ligadas (branco player, vermelho mob, amarelo drop, ciano projetil, laranja TNT/caindo) — mobs ${mobs.length} drops ${drops.length}`,'-- Sombras --',`Custo: ${(PERF_PREV.Sombras||0).toFixed(1)}ms  Luz pendente: ${(LBS?LBS.length:0)+(LJ?1:0)} regiao(oes)`,`AO: ${cfg.aoR>=99?'tudo':cfg.aoR<=0?'desligado':(cfg.aoR*2+1)+'x'+(cfg.aoR*2+1)}  config: ${CFG_SRC.shadows}`,'-- Chunks --',`Custo: ${(PERF_PREV.Chunks||0).toFixed(1)}ms  Desenhados: ${frame._visN||0}/${chunks.size}`,`Fila: ${dirty.size} sujos, ${urgent.size} urgentes, ${MP.inflight.size} nas threads, ${MP.q.length} pra GPU`,`Threads: ${MP.ws.length}  Resolucao dinamica: ${Math.round((CH.resolucaoDinamica.degraus[frame._drs||0]||1)*100)}%  config: ${CFG_SRC.chunks}`,'-- Lag --',...LAGLOG].filter(Boolean).join('\n')}info=frame._dev||''}
 else if(now-(frame._it2||0)>240||infoText===''){frame._it2=now;info=[[wo('coords')?`Posição: ${dispPos(global_(me.pos)).map(Math.floor).join(', ')}${inNether()?' (Nether)':''}`:'',wo('days')?`Dias jogados: ${world.days||0}`:''].filter(Boolean).join('\n'),cfg.fps?`FPS ${Math.round(fps)}`:'',world.server?`${world.name}${world.host?' (hospedeiro)':''}\nJogadores: ${Net.players.size+1}/${ROOM_MAX}`:Net.players.size?`Jogadores: ${Net.players.size+1}`:''] .filter(Boolean).join('\n')}else info=infoText;
 if(shotNext){shotNext=false;try{const a=document.createElement('a');a.href=cv.toDataURL('image/png');a.download='star-block.png';a.click();toast('Print salvo (F2)')}catch{toast('Não consegui tirar o print')}}
 if(info!==infoText)$('#info').textContent=infoText=info}

/* nome do item ao tocar num slot do inventário: acima do slot, ou abaixo se não houver espaço */
let tipT;const tipEl=document.createElement('div');tipEl.id='slottip';document.body.appendChild(tipEl);
function tipFill(el,id,st){el.textContent='';const D=(c,t)=>{const x=document.createElement('div');x.className=c;x.textContent=t;el.appendChild(x);return x};
 st=st||{};const ks=st.e?Object.keys(st.e).filter(k=>ENCH[k]):[];D(ks.length?'ptn pen':'ptn',NAMES[id]||'');
 for(const k of ks)D('pte',ENCH[k].name+' '+rom(st.e[k]));
 const T=TOOLS[id],A=ARMOR[id];
 if(T||DMG[id]!=null){let dm=baseDmg(id)+(eLv(st,'sharpness')?.5*eLv(st,'sharpness')+.5:0);D('ptg','');D('ptg','Quando na mão principal:');D('ptb',(+dm.toFixed(2))+' Dano de ataque');D('ptb',(+atkSpd(id).toFixed(2))+' Velocidade de ataque');if(eLv(st,'sweeping_edge'))D('ptb','+'+(+(eLv(st,'sweeping_edge')/(eLv(st,'sweeping_edge')+1)).toFixed(2))+' Razão de dano de varredura')}
 if(A){D('ptg','');D('ptg','Quando vestido:');D('ptb','+'+A.d+' Armadura');if(A.t)D('ptb','+'+A.t+' Dureza');if(A.k)D('ptb','+'+Math.round(A.k*10)+' Resistência a repulsão')}
 if(DURA[id])D('ptd','Durabilidade: '+(DURA[id]-(st.d|0))+' / '+DURA[id]);
 const g=GROUPOF[id];if(g&&g.length)D('ptd','Grupo: '+g.map(x=>x.name).join(', '))}
function tipShow(sl){if(!sl||!sl._id)return;const st0=sl._s?sl._s[0][sl._s[1]]:sl._st,id0=sl._id;requestAnimationFrame(()=>{const el=sl.isConnected?sl:null;const r=rectApp((el||sl).getBoundingClientRect());tipFill(tipEl,id0,st0&&st0.id===id0?st0:sl._st);tipEl.style.display='block';
  const w=tipEl.offsetWidth,h=tipEl.offsetHeight;let x=Math.max(4,Math.min(VW()-w-4,r.left+r.width/2-w/2)),y=r.top-h-4;if(y<4||r.top<VH()*.2)y=r.bottom+4;
  tipEl.style.left=x+'px';tipEl.style.top=y+'px';clearTimeout(tipT);tipT=setTimeout(()=>tipEl.style.display='none',2600)})}
document.addEventListener('pointerdown',e=>{if(screen!=='inv')return;tipShow(e.target.closest&&e.target.closest('#inv .slot'))},true);
document.addEventListener('pointerover',e=>{if(screen!=='inv'||e.pointerType!=='mouse')return;tipShow(e.target.closest&&e.target.closest('#inv .slot'))},true);
document.addEventListener('pointerout',e=>{if(e.pointerType==='mouse'&&e.target.closest&&e.target.closest('#inv .slot'))tipEl.style.display='none'},true);

/* tela cheia + deitada no primeiro toque (celular/tablet) */
(function(){let done=false;const go=()=>{if(done||cfg.full===false)return;done=true;const el=document.documentElement,rq=el.requestFullscreen||el.webkitRequestFullscreen;const lock=()=>{try{screen.orientation.lock('landscape').catch(()=>{})}catch{}};
 try{if(rq&&!document.fullscreenElement){const r=rq.call(el,{navigationUI:'hide'});if(r&&r.then)r.then(lock).catch(lock);else lock()}else lock()}catch{lock()}};
 addEventListener('pointerdown',go,{passive:true});addEventListener('keydown',go)})();

/* ---------- notificações (convites fora do app) ---------- */
const Notif={cap(){return window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.LocalNotifications},asked:false,
 async ask(){if(this.asked)return;this.asked=true;try{const L=this.cap();if(L){const r=await L.checkPermissions();if(r.display!=='granted')await L.requestPermissions();
   try{await L.createChannel({id:'convites',name:'Convites',importance:4,visibility:1})}catch{}}else if('Notification' in window&&Notification.permission==='default')await Notification.requestPermission()}catch{}},
 join(code){if(!code)return;const go=()=>Net.start().then(ok=>ok&&Net.join(code));go()},
 async invite(name,code){if(!document.hidden)return;const title='Star Block • convite',body='👉 '+name+' convidou você para o mundo!';try{const L=this.cap();
  if(L){await L.schedule({notifications:[{id:Math.floor(Math.random()*2147483000),title,body,channelId:'convites',extra:{code}}]})}
  else if('Notification' in window&&Notification.permission==='granted'){const n=new Notification(title,{body,tag:'inv'+code});n.onclick=()=>{window.focus();this.join(code);n.close()}}}catch{}},
 init(){const L=this.cap();if(L)try{L.addListener('localNotificationActionPerformed',e=>{const c=e&&e.notification&&e.notification.extra&&e.notification.extra.code;this.join(c)})}catch{}
  addEventListener('pointerdown',()=>this.ask(),{once:true,passive:true})}};
Notif.init();
/* ---------- Voice Chat (WebRTC pelo PeerJS) ---------- */
const Voice={on:false,stream:null,calls:new Map(),els:new Map(),bound:null,mic:true,spk:true,vol:1,range:48,muted:new Set(),view:'main',
 async start(){if(this.on)return true;if(!Net.peer||Net.peer.destroyed){const ok=await Net.start();if(!ok){toast('Sem conexão para o Voice Chat');return false}}
  try{this.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false})}catch{toast('Microfone não permitido');return false}
  this.on=true;document.body.classList.add('vcon');this.bind();this.setMic(this.mic);for(const id of Net.players.keys())this.callTo(id);toast('Voice Chat ligado');return true},
 stop(){this.on=false;document.body.classList.remove('vcon');Net.sendVc(0);this.lastV=0;for(const c of this.calls.values())try{c.close()}catch{}this.calls.clear();for(const e of this.els.values()){e.srcObject=null;e.remove()}this.els.clear();if(this.stream){this.stream.getTracks().forEach(t=>t.stop());this.stream=null}toast('Voice Chat desligado')},
 bind(){const p=Net.peer;if(!p||this.bound===p)return;this.bound=p;p.on('call',c=>{if(!this.on){try{c.close()}catch{}return}c.answer(this.stream);this.hook(c)})},
 hook(c){const id=String(c.peer).slice(PREFIX.length);const old=this.calls.get(id);if(old&&old!==c)try{old.close()}catch{}this.calls.set(id,c);
  c.on('stream',st=>{let a=this.els.get(id);if(!a){a=new Audio();a.autoplay=true;this.els.set(id,a)}a.srcObject=st;a.play&&a.play().catch(()=>{});this.applyVol()});c.on('close',()=>{if(this.calls.get(id)===c)this.calls.delete(id);const a=this.els.get(id);if(a){a.srcObject=null;this.els.delete(id)}})},
 callTo(id){if(!this.on||!Net.peer||this.calls.has(id)||id===profile.code)return;this.bind();try{const c=Net.peer.call(PREFIX+id,this.stream);if(c)this.hook(c)}catch{}},
 drop(id){const c=this.calls.get(id);if(c)try{c.close()}catch{}this.calls.delete(id);const a=this.els.get(id);if(a){a.srcObject=null;this.els.delete(id)}},
 setMic(v){this.mic=v;if(this.stream)this.stream.getAudioTracks().forEach(t=>t.enabled=v)},
 applyVol(){for(const [id,a] of this.els){const p=Net.players.get(id);let v=this.spk&&!this.muted.has(id)?this.vol:0;if(p&&world){const q=local(p.pos),d=Math.hypot(q[0]-me.pos[0],q[1]-me.pos[1],q[2]-me.pos[2]);v*=Math.max(0,Math.min(1,1.4-d/this.range))}a.volume=Math.max(0,Math.min(1,v))}},
 tick(){if(world&&(world.server||Net.players.size)){const v=this.on?(this.mic&&this.src!=='game'?(this.sp?3:1):2):0,n=performance.now();if(v!==this.lastV||n-(this.lt||0)>6000){this.lastV=v;this.lt=n;Net.sendVc(v)}}if(!this.on)return;if(Net.players.size)for(const id of Net.players.keys())if(!this.calls.has(id))this.callTo(id);this.applyVol()},
 render(){let sc=$('#voice');if(!sc){sc=document.createElement('div');sc.className='screen dim';sc.id='voice';document.body.appendChild(sc)}
  const ic=(t,on,fn,lab)=>{const b=document.createElement('button');b.className='vic'+(on?'':' off');b.innerHTML=t;b.title=lab;b.onclick=fn;return b};
  sc.innerHTML='';const p=document.createElement('div');p.className='panel';p.style.cssText='background:#c6c6c6;color:#222;max-width:420px';const hd=document.createElement('div');hd.className='head';hd.innerHTML='<button class="x" id="vback">‹</button><b>Voice Chat</b><button class="x" id="vclose">✕</button>';p.appendChild(hd);
  const bd=document.createElement('div');bd.className='body';bd.style.background='#c6c6c6';p.appendChild(bd);
  if(this.view==='main'){const r=document.createElement('div');r.style.cssText='display:flex;gap:8px';for(const [t,v] of [['Configurações','set'],['Grupo','grp']]){const b=document.createElement('button');b.textContent=t;b.style.flex='1';b.onclick=()=>{this.view=v;this.render()};r.appendChild(b)}bd.appendChild(r)}
  else if(this.view==='grp'){const names=[[profile.code,profile.nick+' (você)']];for(const [id,pl] of Net.players)names.push([id,pl.info.name||id]);
   for(const [id,nm] of names){const row=document.createElement('div');row.className='card opt';row.style.cssText='background:#3b3c3d;color:#fff;padding:6px';const l=document.createElement('div');l.textContent=nm;row.appendChild(l);if(id!==profile.code){const m=ic(this.muted.has(id)?VCI.spkoff:VCI.spk,!this.muted.has(id),()=>{this.muted.has(id)?this.muted.delete(id):this.muted.add(id);this.applyVol();this.render()},'Silenciar');row.appendChild(m)}bd.appendChild(row)}}
  else{const mk=(lab,k,min,max,st)=>{const c=document.createElement('div');c.className='card';c.style.color='#222';c.textContent=lab+': ';const i=document.createElement('input');i.type='range';i.min=min;i.max=max;i.step=st;i.value=this[k];i.oninput=()=>{this[k]=+i.value;this.applyVol()};c.appendChild(i);bd.appendChild(c)};mk('Volume','vol',0,1,.05);mk('Distância (blocos)','range',8,96,4)}
  const ft=document.createElement('div');ft.style.cssText='display:flex;gap:6px;justify-content:space-between;margin-top:6px';
  const left=document.createElement('div');left.style.cssText='display:flex;gap:6px';
  left.appendChild(ic(this.on&&this.mic?VCI.mic:VCI.off,this.on&&this.mic,async()=>{if(!this.on){await this.start()}else this.setMic(!this.mic);this.render()},'Microfone'));left.appendChild(ic(this.spk?VCI.spk:VCI.spkoff,this.spk,()=>{this.spk=!this.spk;this.applyVol();this.render()},'Alto-falante'));
  ft.appendChild(left);ft.appendChild(ic(VCI.pow,this.on,async()=>{if(this.on)this.stop();else await this.start();this.render()},'Ligar/desligar Voice Chat'));bd.appendChild(ft);
  sc.appendChild(p);p.querySelector('#vback').onclick=()=>{if(this.view!=='main'){this.view='main';this.render()}else go(world?'settings':null)};p.querySelector('#vclose').onclick=()=>{this.view='main';go(null)}}};
setInterval(()=>Voice.tick(),1000);

/* ---------- Painel Viewmodel (temporário): ajusta o item na mão e gera o JSON ---------- */
const VMPanel={el:null,key(){const id=heldId();return vmKey(id,!!me.cam)},
 open(from){this.from=from||this.from||null;if(!world){toast('Abra um mundo pra ajustar o viewmodel');if(screen===null)go('title');return} /* 0.124: nunca fica so background */
  if(this.el){this.el.style.display='block';this.render();syncHudUI();return}const d=document.createElement('div');d.id='vmp';document.body.appendChild(d);this.el=d;this.render();syncHudUI();setInterval(()=>{if(this.el.style.display!=='none'&&this.k!==this.key())this.render()},400)},
 close(){this.el.style.display='none';syncHudUI(); /* 0.124: fechar volta pra tela/jogo visivel, nao some tudo */
  if(world){if(screen!==null)go(null);$('#hud').style.display='block';syncHudUI()}else go(this.from||'title')},
 render(){const k=this.k=this.key(),P=VM[k],d=this.el;d.innerHTML='';const row=(t,cls)=>{const e=document.createElement('div');e.className=cls||'';e.textContent=t;d.appendChild(e);return e};
  row('Viewmodel — '+({fpItems:'1ª pessoa / items',fpTools:'1ª pessoa / tools',fpBlock:'1ª pessoa / bloco',tpItems:'3ª pessoa / items',tpTools:'3ª pessoa / tools',tpBlock:'3ª pessoa / bloco'})[k],'vh');row('Ferramenta usa "tools", item comum usa "items". Troque o item na mão ou a câmera (V) para editar os outros perfis.','vs');
  const fp=k[0]==='f',lim=fp?[1.5,1.5,1.5]:[24,24,24];
  const sl=(lab,f,min,max,st)=>{const r=document.createElement('label');r.textContent=lab;const v=document.createElement('b');const i=document.createElement('input');i.type='range';i.min=min;i.max=max;i.step=st;i.value=P[f];v.textContent=(+P[f]).toFixed(2);i.oninput=()=>{P[f]=+i.value;v.textContent=(+P[f]).toFixed(2);this.save()};r.append(v,i);d.appendChild(r)};
  sl('Pos X','px',-lim[0],lim[0],fp?.01:.25);sl('Pos Y','py',-lim[1]-(fp?0:0),lim[1],fp?.01:.25);sl('Pos Z','pz',-lim[2]-(fp?.5:0),lim[2],fp?.01:.25);
  sl('Rot X','rx',-180,180,1);sl('Rot Y','ry',-180,180,1);sl('Rot Z','rz',-180,180,1);sl('Escala','s',.05,fp?2:14,fp?.01:.1);
  const bt=(t,fn)=>{const b=document.createElement('button');b.textContent=t;b.onclick=fn;d.appendChild(b)};
  bt('Copiar JSON',()=>{const j=JSON.stringify(VM,(k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v);ta.value=j;ta.style.display='block';ta.select();try{navigator.clipboard.writeText(j).then(()=>toast('JSON copiado'))}catch{toast('Selecione e copie o texto')}});
  bt('Ver em 3ª pessoa (V)',()=>{me.cam=me.cam?0:1;applyCfg&&applyCfg();this.render()});
  bt('Resetar este perfil',()=>{Object.assign(VM[k],VM_DEF[k]);this.save();this.render()});
  bt('Fechar painel',()=>this.close());
  const ta=document.createElement('textarea');ta.readOnly=true;ta.style.display='none';d.appendChild(ta)},
 save(){try{localStorage.setItem('mc_vm',JSON.stringify(VM))}catch{}}};

/* tela de Atualização Pendente: compara a versão publicada com a carregada */
const CURV=(document.querySelector('script[src*="engine.js"]')?.src.match(/v=(\d+)/)||[])[1]||'0';
async function checkUpdate(){try{const r=await fetch('minicraft.html?u='+Date.now(),{cache:'no-store'});if(!r.ok)return;const t=await r.text();const m=t.match(/engine\.js\?v=(\d+)/);if(m&&+m[1]>+CURV){const el=document.getElementById('updpend');if(el)el.style.display='flex'}}catch{}}
setTimeout(checkUpdate,4000);setInterval(checkUpdate,180000);
