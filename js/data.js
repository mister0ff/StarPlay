'use strict';
/* ---------- carregador dos JSON ----------
   blocks/blocks.json  items/items.json  entities/mobs.json  biomes/index.json (+arquivos)  tree/index.json (+arquivos)
   O motor só conhece "modelos"; tudo o que existe no jogo vem daqui. */
const norm=s=>String(s??'').trim().toLowerCase().replace(/^minecraft:/,'');
const pv=(o,...k)=>{for(const x of k)if(o[x]!==undefined&&o[x]!==null)return o[x]};
const num=(v,d)=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(+v)?+v:d;
const arr=v=>v==null?[]:Array.isArray(v)?v:[v];
const ID={},ID_SLOT=new Set(),UNKNOWN=new Set();
/* modelos que ganham geometria própria quando o lugar fixo do motor já está ocupado (plugins): arquivos em geometry/blocks/ */
const GEOMODEL={slab:'slab',stairs:'stairs',fence:'fence',chest:'chest',trapdoor:'trapdoor',button:'button'},GEOVAR={slab:{flip:1},stairs:{rot:1,flip:1},chest:{rot:1},trapdoor:{flip:1}};
const TOOLK={sword:0,espada:0,pickaxe:1,picareta:1,axe:2,machado:2,shovel:3,pa:3,'pá':3,hoe:4,enxada:4};
const TIERK={wood:0,wooden:0,madeira:0,stone:1,pedra:1,iron:2,ferro:2,diamond:3,diamante:3,gold:4,golden:4,ouro:4,netherite:5,netherita:5};
const CATK={nature:0,natureza:0,construction:1,building:1,blocks:1,'construção':1,construcao:1,equipment:2,tools:2,combat:2,equipamento:2,ferramentas:2,items:3,item:3,itens:3,food:3,comida:3,misc:3};
const SOUNDK={stone:'stone',pedra:'stone',wood:'wood',madeira:'wood',grass:'soft',soft:'soft',dirt:'soft',terra:'soft',sand:'sand',areia:'sand',snow:'sand',neve:'sand',glass:'glass',vidro:'glass'};
const MODELS={block:'block',bloco:'block',cube:'block',plants:'plant',plant:'plant',planta:'plant',plantas:'plant',flower:'plant',flor:'plant',torch:'torch',tocha:'torch',chest:'chest',bau:'chest','baú':'chest',
 furnace:'furnace',fornalha:'furnace',table:'table',crafting_table:'table',log:'log',tronco:'log',leaves:'leaves',folhas:'leaves',glass:'glass',vidro:'glass',liquid:'liquid',water:'liquid',agua:'liquid','água':'liquid',
 door:'door',porta:'door',fence:'fence',cerca:'fence',slab:'slab',laje:'slab',stairs:'stairs',escada:'stairs',trapdoor:'trapdoor',alcapao:'trapdoor','alçapão':'trapdoor',button:'button',botao:'button','botão':'button'};
const ROLE={top:'up',bottom:'down',side:'sides',north:'sides',south:'sides',east:'sides',west:'sides',back:'sides',cima:'up',baixo:'down',lados:'sides',frente:'front',todos:'all'};
/* 133 e 139-143 sao os unicos ids livres de 0-255 (auditoria 0.23): ficam no FIM
   da lista pras metades de cima das plantas grandes, sem mover id de ninguem.
   Sem eles a metade de cima nao ganhava numero, a planta ficava de 1 bloco e
   vestia o quadro 8 (tabuas) — foi o bug do print da 0.22. */
const BLOCK_RANGES=[[11,12],[15,19],[47,47],[50,50],[127,127],[28,29],[51,56],[58,59],[72,99],[105,109],[121,124],[199,199],[216,255],[133,133],[139,143],[256,299],[512,999]] /* 0.27: ids acima de 255 (mundo Uint16); 0.34: faixa 512-999 no fim (pack grande), itens alocam 300+ sem colidir (taken compartilhado) */,ITEM_RANGES=[[300,9999]];

function texRoles(o){const tx=pv(o,'textures','texture','texturas','textura');if(!tx)return {};if(typeof tx==='string')return {all:tx};
 const r={};for(const k in tx)if(typeof tx[k]==='string'){const kk=k.toLowerCase();r[ROLE[kk]||kk]=tx[k]}return r}
function tintFor(tint,role){if(!tint)return null;const v=typeof tint==='string'?tint:tint[role]||tint.all||null;if(v==='plant')return (typeof tint==='object'&&tint.base&&tint.base[0]==='#')?tint.base:'#9dff33';if(v==='grass'||v==='leaves'||v==='dry')return (typeof tint==='object'&&tint.base&&tint.base[0]==='#')?tint.base:'#9dff00';return v&&v[0]==='#'?v:null} /* planta: base com azul (#9dff33) pro tint do vertice conseguir chegar no tom seco da savana; na floresta/planicie o multiplicador azul e 0, pixel identico ao de antes */ /* colormap: atlas mantem a cor-base de sempre; quem varia por bioma e o tint do vertice */
/* 6 faces (0+x 1-x 2+y 3-y 4+z 5-z) de um bloco comum */
function faceTiles(roles,tint,rot){const f=Array(6).fill(undefined),set=(ix,r,p)=>{if(!p)return;const t=makeTile(p,{tint:tintFor(tint,r),rot});ix.forEach(i=>f[i]=t)};
 const R=roles;set([0,1,2,3,4,5],'all',R.all);set([0,1,4,5],'sides',R.sides);set([2],'up',R.up);set([3],'down',R.down);
 for(const [k,i] of [['east',0],['west',1],['south',4],['north',5],['front',4]])set([i],k,R[k]);
 const any=f.find(x=>x!==undefined)??makeTile('__sem_textura');return f.map(x=>x??any)}
function parseDrop(v){if(v==null||v===false||v===''||v==='none'||v==='nada')return [];const out=[];
 for(const x of arr(v)){const o=typeof x==='string'?{item:x}:x||{},id=ID[norm(pv(o,'item','id','block'))];if(!id)continue;const c=pv(o,'chance'),cnt=pv(o,'count','quantidade'),mn=+(pv(o,'min')??cnt??1);
  out.push({id,c:c==null?undefined:+c,min:mn,max:+(pv(o,'max')??cnt??mn)})}return out}
/* selection_box / collision_box do bloco, em dezesseis avos (16 = bloco cheio):
   [16,16,16]            tamanho largura,altura,profundidade (centrado em x/z, base no chao)
   [0,0,0]               sem caixa (collision atravessa / selection nao mira)
   [x0,y0,z0,x1,y1,z1]   cantos minimo e maximo
   [[...],[...]]         varias caixas (ex.: escada = base + degrau)
   {"origin":[x,y,z],"size":[w,h,d]}  canto + tamanho
   Devolve lista de caixas [x0,y0,z0,x1,y1,z1] em unidades de bloco, [] = sem caixa,
   undefined = campo ausente (motor deriva do modelo/geometry). */
function parseBoxes(v){
 const one=b=>{
  if(Array.isArray(b)){
   if(b.length===3&&b.every(Number.isFinite)){const[w,h,d]=b;if(w<=0||h<=0||d<=0)return null;
    return[(16-w)/32,0,(16-d)/32,(16+w)/32,h/16,(16+d)/32]}
   if(b.length===6&&b.every(Number.isFinite)){const r=b.map(x=>x/16);
    return r[3]>r[0]&&r[4]>r[1]&&r[5]>r[2]?r:null}
   return null}
  if(b&&typeof b==='object'&&Array.isArray(b.size)&&b.size.length===3&&b.size.every(Number.isFinite)){
   const[w,h,d]=b.size;if(w<=0||h<=0||d<=0)return null;
   const o=Array.isArray(b.origin)&&b.origin.length===3&&b.origin.every(Number.isFinite)?b.origin:[(16-w)/2,0,(16-d)/2];
   return[o[0]/16,o[1]/16,o[2]/16,(o[0]+w)/16,(o[1]+h)/16,(o[2]+d)/16]}
  return null};
 if(v===undefined||v===null)return undefined;
 if(Array.isArray(v)&&v.length&&v.every(x=>Array.isArray(x)||(x&&typeof x==='object')))
  return v.map(one).filter(Boolean);
 const b=one(v);return b?[b]:[]}
function fuelSmelt(o,n){const f=pv(o,'fuel','combustivel','combustível');if(f!=null){if(+f>0)FUEL[n]=+f;else delete FUEL[n]}
 const sm=pv(o,'smelts_to','smelt','assa_para');if(sm!=null){const r=ID[norm(sm)];if(r)SMELT[n]=r;else delete SMELT[n]}}
/* tags: ITAGS[id]=Set de tags; TAGSETS: nome -> Set de ids; célula de receita negativa = tag (TAGCELL[-c-1]) */
const TAGNAMES=[],TAGCELL=[];
function tagCell(name){name=norm(name).replace(/^#/,'');let i=TAGNAMES.indexOf(name);if(i<0){i=TAGNAMES.length;TAGNAMES.push(name);TAGCELL.push(TAGSETS.get(name)||new Set())}return -(i+1)}
function cellOf(v){if(v&&typeof v==='object')v=v.tag!=null?'#'+v.tag:(v.item??v.id);v=norm(v);if(!v)return null;if(v[0]==='#')return tagCell(v);return ID[v]||null}
const cellName=c=>c<0?'#'+TAGNAMES[-c-1]:(NAMES[c]||c);
function recRes(r){const x=r.result??r.output??r.resultado??r.saida;return typeof x==='object'&&x?x.item??x.id:x}
function addRecipe(r,n,tag){if(!r||typeof r!=='object')return;
 if(r['minecraft:recipe_shaped'])r=Object.assign({},r['minecraft:recipe_shaped']);else if(r['minecraft:recipe_shapeless'])r=Object.assign({},r['minecraft:recipe_shapeless']);else if(r['minecraft:recipe_furnace'])r=Object.assign({},r['minecraft:recipe_furnace']);
 if(n==null){n=ID[norm(recRes(r))];}
 const fi=pv(r,'furnace','forno','input','entrada');
 if(r.type==='furnace'||r.type==='forno'||(fi!=null&&r.pattern===undefined&&!r.ingredients)){const out=ID[norm(recRes(r))],c=cellOf(fi);if(!out||!c)return console.warn('Receita de forno inválida:',fi);if(c<0)for(const id of TAGCELL[-c-1])SMELT[id]=out;else SMELT[c]=out;return}
 if(!n)return console.warn('Receita sem resultado válido:',recRes(r));
 const cnt=Math.max(1,Math.min(64,+(r.count??r.quantidade)||1));
 const ing=pv(r,'ingredients','ingredientes','shapeless');
 if(Array.isArray(ing)&&!r.pattern){const cs=ing.slice(0,9).map(cellOf);if(!cs.length||cs.includes(null))return console.warn('Receita sem forma com item desconhecido:',NAMES[n]||n);
  const rows=[];for(let i=0;i<cs.length;i+=3)rows.push(cs.slice(i,i+3));const w=Math.max(...rows.map(x=>x.length));rows.forEach(x=>{while(x.length<w)x.push(0)});const R=[rows,n,cnt];R.sl=cs;RECIPES.push(R);return}
 if(!Array.isArray(r.pattern)||!r.key)return;
 const rows=r.pattern.slice(0,3).map(s=>[...String(s)].slice(0,3).map(ch=>ch===' '||ch==='.'?0:cellOf(r.key[ch])));
 if(rows.some(x=>x.includes(null)))return console.warn('Receita com item desconhecido:',NAMES[n]||n);const w=Math.max(...rows.map(x=>x.length));rows.forEach(x=>{while(x.length<w)x.push(0)});
 while(rows.length&&rows[0].every(v=>!v))rows.shift();while(rows.length&&rows[rows.length-1].every(v=>!v))rows.pop();if(!rows.length)return;
 while(rows.every(x=>!x[0]))rows.forEach(x=>x.shift());while(rows.every(x=>!x[x.length-1]))rows.forEach(x=>x.pop());
 RECIPES.push([rows,n,cnt])}
function rebuildRB(){RB.length=0;const seen=new Set();for(const R of RECIPES)if(!seen.has(R[1])){seen.add(R[1]);RB.push(R)}}
/* texto de um arquivo: fetch e, se falhar (ex.: WebView de APK em file://), XMLHttpRequest */
function fetchText(u){/* 0.125: sem timeout, um fetch pendurado travava o 'Carregando plugins...' pra sempre ao entrar no mundo do amigo */const ac=typeof AbortController!=='undefined'?new AbortController():null,tm=ac?setTimeout(()=>{try{ac.abort()}catch{}},12000):0;return fetch(u,{cache:'no-cache',signal:ac?ac.signal:undefined}).then(r=>{clearTimeout(tm);return r.ok?r.text():null}).catch(()=>{clearTimeout(tm);return new Promise(res=>{try{const x=new XMLHttpRequest();x.open('GET',u);x.timeout=12000;x.onload=()=>res(x.status===200||x.status===0&&x.responseText?x.responseText:null);x.onerror=x.ontimeout=()=>res(null);x.send()}catch{res(null)}})})}
async function getObj(u){const t=await fetchText(u);if(t==null)return null;try{return JSON.parse(t)}catch{toast('Erro no JSON: '+u);return null}}
async function getJSON(u,keys){const j=await getObj(u);if(!j)return null;if(Array.isArray(j))return j;for(const k of keys)if(Array.isArray(j[k]))return j[k];return null}
/* pasta com index.json (lista de nomes de arquivo) */
async function getFolder(dir){const l=await getJSON(dir+'/index.json',['files','list',dir]);if(!l)return [];
 const out=await Promise.all(l.map(f=>{f=String(f);return getObj(dir+'/'+(/\.json$/i.test(f)?f:f+'.json'))}));return out.filter(o=>o&&typeof o==='object')}
const SNDS=new Set(),FILEMAP=new Map();
/* 0.56 geravel no JSON do BLOCO (nao precisa dimension.json):
   {"geravel":true,"tipo":"ore"|"plants"|"tree","biome":[...],"dimension":"sift",
    "raridade":0.01 ou {"singer_meadow":0.03},"grupo":{"min":3,"max":8},
    ore: "minY":-48,"maxY":32 (altura que nasce), grupo = quantidade juntas no veio;
    plants: raridade = chance/coluna de nascer um grupo, grupo = juntas perto;
    tree (no tronco): "folhas":"singer_leaves","altura_tronco":[8,12],"raio":[2,3],
    "copa":[3,5],"formato":"flat","cipo":{...},"cresce_em":[...]}.
   Aliases EN: generatable/type/biomes/dimensions/rarity/group/leaves. */
const GENBLOCKS=[];
const BLOCKUI={}; /* 0.67: bloco -> tela propria ("ui":"nome" de ui/nome.json do pack, ou "ui":{...}) */
const fkey=p=>String(p).replace(/^\.?\//,'').toLowerCase();
/* volta ao estado vazio para recarregar com outro conjunto de plugins */
function resetData(){
 try{_slugOf=null}catch{} /* 0.67: bloco novo de pack precisa de slug novo (script/UI) */
 for(const o of [DURA,ARMOR,ECATS,GROUPOF,CB,LOGROT,STRIP,PLACEON,SELBOX,COLBOX,BSND,MSND,DBL,DBLTOP,NAMES,HARD,KIND,FOOD,SMELT,FUEL,STACK,CAT,DMG,TOOLS,REQ,MINT,BMINE,ITAGS,DROPS,XPB,SOUND,SHIELD,SPAWN_MOB,HEAL,FIREPROOF,ID,MOBS,TILE,REG_B,REG_I,ENT,extItem,itemMeshes,TREEDEFS,TREES_BY_BIOME,GEO,GEOV])for(const k in o)delete o[k];
 GEOC.clear();ANIC.clear();GEOPARSE.clear();UNKNOWN.clear();for(const k in ITEMGEO)delete ITEMGEO[k];if(typeof ARMORGEO!=='undefined')for(const k in ARMORGEO)delete ARMORGEO[k];DYNIDS.length=0;dynDirty=true; /* 0.35: modelos Blockbench recarregam junto */
 for(const f of [CROSS,CTORCH,CTRANS,CGLASS,CCHEST,CLIGHT,CLEAVES,COPQ,CALLF,CFALL,CUNBREAK,CCRAFT,CNOSPAWN,CTALL,VALID,LOGBASE])f.fill(0);
 for(const k in BLOCKUI)delete BLOCKUI[k];
 for(const k in TINTB)delete TINTB[k];for(const k in STRUCTS)delete STRUCTS[k];for(const k in CMDB)delete CMDB[k];for(const k in STRB)delete STRB[k];TAGNAMES.length=0;TAGCELL.length=0;TAGSETS.clear();
 for(const a of [RECIPES,RB,PLACEABLE,ALL,BIOMES,RIVERS,CAVES,starters,GROUPS,GENBLOCKS])a.length=0;buildEnch();try{_brCfg=null;_rvCfg=null}catch{} /* 0.121 config beach_river relê no reload */
 ID_SLOT.clear();SNDS.clear();texKeys.clear();sndBuf.clear();for(const k of [...imgReq])if(!k.startsWith('v|'))imgReq.delete(k);
 for(const u of FILEMAP.values())try{URL.revokeObjectURL(u)}catch{}FILEMAP.clear();
 SLABFULL=0;for(const k in SLABFULLS)delete SLABFULLS[k];BEDROCK=0;nextTile=56;TREE_MAXCHANCE=0;resetTiles()}
/* base + plugins: o mesmo id no plugin substitui o do jogo (mantém o número antigo p/ não quebrar mundos salvos) */
function mergeList(base,extra,keyf){const out=(base||[]).slice(),ix=new Map(out.map((o,i)=>[keyf(o),i]));
 for(const o of extra||[]){if(!o||typeof o!=='object')continue;const k=keyf(o),i=ix.get(k);
  if(i===undefined){ix.set(k,out.length);out.push(o)}else{const b=out[i],n={...o};for(const f of ['numeric_id','legacy_id','rot_ids'])if(n[f]===undefined&&b[f]!==undefined)n[f]=b[f];out[i]=n}}return out}
/* 0.61: dimensao repetida entre packs (ex.: overworld do Deeper e do Sift)
   UNE os portais em vez de o ultimo pack apagar os do outro — era por isso
   que portal de pack nao ligava com dois packs ativos. */
function mergeDims(base,extra){const out=(base||[]).slice(),ix=new Map(out.map((o,i)=>[kId(o),i]));
 for(const o of extra||[]){if(!o||typeof o!=='object')continue;const k=kId(o),i=ix.get(k);
  if(i===undefined){ix.set(k,out.length);out.push(o);continue}
  const b=out[i],n={...o},seen=new Set(),portals=[];
  for(const q of [...arr(pv(b,'portals','portais')||pv(b,'portal')),...arr(pv(o,'portals','portais')||pv(o,'portal'))]){
   if(!q||typeof q!=='object')continue;
   const key=norm(pv(q,'portalBlock','portal_block','bloco_portal'))+'|'+norm(pv(q,'targetDimension','target_dimension','destino'));
   if(seen.has(key))continue;seen.add(key);portals.push(q)}
  if(portals.length)n.portals=portals;
  out[i]=n}return out}
const kRec=o=>o&&o.id?norm(o.id):JSON.stringify(o),kId=o=>norm(o&&o.id),kBio=o=>norm((o&&o.type)||'biome')+':'+norm(o&&o.id);
function sndList(v){const a=arr(v).filter(x=>typeof x==='string'&&x);a.forEach(p=>SNDS.add(p));return a.length?a:null}

/* MOBFN-BEGIN 0.66: funcoes genericas de mob declaradas no JSON do mob
   (entities/mobs.json ou pack). Schema (tudo opcional, aliases PT/EN):
   "interact":[{"item":"wheat","action":"breed|feed|heal|shear|milk|dye|saddle|leash|name|tame|sit|ride",
                "give":"milk_bucket","consume":true,"chance":0.33,"heal":4,"count":1,"sound":"sounds/..."}],
   "breed":{"items":["wheat"],"cooldown":300,"grow_time":300},
   "tame":{"items":["bone"],"chance":0.33},
   "rideable":{"seats":[{"position":[0,0.85,0]}],"requires_saddle":true,
               "control_item":"carrot_on_a_stick","speed":4.5},
   "leashable":true,"nameable":true,"dyeable":true,"color":"white",
   "shear":{"item":"shears","drops":[{"item":"wool","min":1,"max":3}],"regrow":"grass"},
   "milk":{"item":"bucket","give":"milk_bucket","cooldown":0},
   "panic":true,"follow_food":["wheat"],"look_at_player":true,"look_around":true,
   "angry_on_hit":true,"attack_types":["player","sheep","hostile","passive"],
   "flee_from":["cat","ocelot"],"neutral_day":true,"climb":true,
   "explode":{"fuse":1.5,"radius":3,"range":3,"damage":20},
   "swim":true,"aquatic":false,"drown":true,"fire_immune":false,"slow_fall":true,
   "egg_lay":{"item":"egg","interval":[300,600]},
   "spawn_group":[2,4],"spawn_light":{"min":9,"max":15},"persistent":false
   Tambem aceita components Bedrock (minecraft:rideable/tameable/breedable/
   ageable/leashable/nameable/healable/shearable/color e behavior.tempt/
   panic/look_at_player/random_look_around/hurt_by_target), no topo do mob
   ou dentro de "components". Item que ainda nao existe nao quebra: guarda
   o slug e o motor compara por slug tambem. */
const DYE_COLORS={white:'#f9fffe',orange:'#f9801d',magenta:'#c74ebd',light_blue:'#3ab3da',yellow:'#fed83d',lime:'#80c71f',pink:'#f38baa',gray:'#474f52',light_gray:'#9d9d97',cyan:'#169c9c',purple:'#8932b8',blue:'#3c44aa',brown:'#835432',green:'#5e7c16',red:'#b02e26',black:'#1d1d21'};
function parseMobFn(K,o){
 const comp=Object.assign({},(o['minecraft:entity']&&o['minecraft:entity'].components)||{},o.components||{});
 const B=(o.behavior&&typeof o.behavior==='object')?o.behavior:(o.behaviour&&typeof o.behaviour==='object')?o.behaviour:(o.ai&&typeof o.ai==='object')?o.ai:{};
 const get=(...ks)=>{for(const k of ks){if(o[k]!==undefined&&o[k]!==null)return o[k];if(B[k]!==undefined&&B[k]!==null)return B[k];
   if(comp['minecraft:'+k]!==undefined&&comp['minecraft:'+k]!==null)return comp['minecraft:'+k];
   if(comp[k]!==undefined&&comp[k]!==null)return comp[k];
   if(o['minecraft:'+k]!==undefined&&o['minecraft:'+k]!==null)return o['minecraft:'+k]}return undefined};
 const bool=(v,d)=>v===undefined||v===null?d:!!v;
 const slugs=v=>{const out=[];for(const x of arr(v)){const s=typeof x==='string'?norm(x):norm(x&&(x.item??x.id));if(s&&!out.includes(s))out.push(s)}return out};
 const itemList=v=>{const ss=slugs(v);return {items:ss.map(s=>ID[s]||0),itemSlugs:ss}};
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:(v===true?{}:null);
 /* interact explicito */
 K.interact=[];
 for(const e of arr(get('interact','interactions','interagir'))){if(!e||typeof e!=='object')continue;
  const action=norm(pv(e,'action','acao','ação','type','tipo')||'feed');
  for(const s of slugs(pv(e,'item','items','itens'))){
   const give=norm(pv(e,'give','gives','result','resultado','dar'))||null;
   K.interact.push({item:ID[s]||0,itemSlug:s,action:action==='feed'?'breed':action,
    give:give?ID[give]||0:0,giveSlug:give,
    consume:pv(e,'consume','consome','consumes'),chance:pv(e,'chance','probability','probabilidade'),
    heal:num(pv(e,'heal','heal_amount','cura'),0),count:Math.max(1,num(pv(e,'count','quantidade'),1)|0),
    sound:typeof pv(e,'sound','som')==='string'?pv(e,'sound','som'):null})}}
 /* breed / ageable */
 const br=obj(get('breed','breedable','reproducao','reprodução')),ag=obj(get('ageable'));
 K.growTime=Math.max(5,num(pv(br||{},'grow_time','growTime','baby_time','tempo_crescer')??pv(ag||{},'duration','grow_time'),300));
 K.breed=br?Object.assign(itemList(pv(br,'items','breed_items','item','itens')),
  {cooldown:Math.max(0,num(pv(br,'cooldown','breed_cooldown','espera'),300))}):null;
 if(K.breed&&!K.breed.itemSlugs.length&&ag)Object.assign(K.breed,itemList(pv(ag,'feed_items','items')));
 /* tame */
 const tm=obj(get('tame','tameable','domar'));
 if(tm){const ti=pv(tm,'items','tame_items','item','itens');
  let chance=pv(tm,'chance','probability','probabilidade');
  if(chance===undefined&&Array.isArray(ti)){const f=ti.find(x=>x&&typeof x==='object'&&pv(x,'probability','chance')!==undefined);if(f)chance=pv(f,'probability','chance')}
  K.tame=Object.assign(itemList(ti),{chance:Math.max(0,Math.min(1,num(chance,1/3)))})}else K.tame=null;
 /* rideable */
 const rd=obj(get('rideable','montavel','montável'));
 if(rd){const seats=[];
  for(const s of arr(pv(rd,'seats','assentos'))){const p=Array.isArray(s)?s:pv(s||{},'position','posicao','posição');
   if(Array.isArray(p)&&p.length>=3&&p.slice(0,3).every(Number.isFinite))seats.push([+p[0],+p[1],+p[2]])}
  const sc=Math.max(1,Math.min(4,num(pv(rd,'seat_count','assentos_total'),seats.length||1)|0));
  while(seats.length<sc)seats.push([0,(K.h||.9)*.85,-seats.length*.7]);
  const ci=norm(pv(rd,'control_item','controlItem','item_controle'))||null;
  K.rideable={seats,requiresSaddle:bool(pv(rd,'requires_saddle','precisa_sela','saddle'),false),
   controlItem:ci?ID[ci]||0:0,controlSlug:ci,speed:num(pv(rd,'speed','velocidade'),0)||null}}
 else K.rideable=null;
 K.leashable=bool(get('leashable','coleira'),!K.hostile&&!K.boss);
 K.nameable=bool(get('nameable','nomeavel','nomeável'),true);
 K.sittable=bool(get('sittable','senta'),!!K.tame);
 K.followOwner=bool(get('follow_owner','segue_dono'),!!K.tame);
 /* shear / milk / dye */
 const sh=obj(get('shear','shearable','tosquiar','tosquia'));
 K.shear=sh?{item:ID[norm(pv(sh,'item')||'shears')]||0,itemSlug:norm(pv(sh,'item')||'shears'),
  drops:parseDrop(pv(sh,'drops','drop')??[{item:'wool',min:1,max:3}]),
  regrow:pv(sh,'regrow','cresce_de_novo')??(pv(sh,'regrow_on_eat_grass')===false?'none':'grass'),
  textureAfter:typeof pv(sh,'texture_after','textura_depois')==='string'?pv(sh,'texture_after','textura_depois'):null}:null;
 const mk=obj(get('milk','milkable','ordenhar'));
 K.milk=mk?{item:ID[norm(pv(mk,'item')||'bucket')]||0,itemSlug:norm(pv(mk,'item')||'bucket'),
  give:ID[norm(pv(mk,'give','result')||'milk_bucket')]||0,giveSlug:norm(pv(mk,'give','result')||'milk_bucket'),
  cooldown:Math.max(0,num(pv(mk,'cooldown'),0))}:null;
 K.dyeable=bool(get('dyeable','tingivel','tingível'),false);
 {const c=get('color','cor','wool_color');K.color=typeof c==='string'?(DYE_COLORS[norm(c)]||(c[0]==='#'?c:null)):null;
  K.colorName=typeof c==='string'&&DYE_COLORS[norm(c)]?norm(c):null}
 /* healable -> itens de cura */
 K.healItems=[];
 {const hl=obj(get('healable','curavel','curável'));
  for(const x of arr(hl?pv(hl,'items','item'):null)){const s=typeof x==='string'?norm(x):norm(x&&(x.item??x.id));
   if(s)K.healItems.push({item:ID[s]||0,itemSlug:s,heal:num(x&&typeof x==='object'?pv(x,'heal','heal_amount','cura'):undefined,4)})}
  for(const e of K.interact)if(e.action==='heal')K.healItems.push({item:e.item,itemSlug:e.itemSlug,heal:e.heal||4})}
 /* comportamento */
 K.panic=bool(get('panic','panico','pânico','behavior.panic'),!K.hostile);
 {const ff=get('follow_food','tempt','tempt_items','segue_comida','behavior.tempt');
  const l=itemList(ff&&typeof ff==='object'&&!Array.isArray(ff)?pv(ff,'items','item'):ff);
  K.followFood=l.items;K.followFoodSlugs=l.itemSlugs.length?l.itemSlugs:(K.breed?K.breed.itemSlugs.slice():[]);
  if(!l.itemSlugs.length&&K.breed)K.followFood=K.breed.items.slice()}
 K.lookAtPlayer=bool(get('look_at_player','olha_jogador','behavior.look_at_player'),true);
 K.lookAround=bool(get('look_around','olha_ao_redor','behavior.random_look_around'),true);
 K.angryOnHit=bool(get('angry_on_hit','fica_bravo','behavior.hurt_by_target'),false);
 K.attackTypes=slugs(get('attack_types','attack','ataca','targets','alvos'));
 K.fleeFrom=slugs(get('flee_from','foge_de','avoid','evita'));
 K.neutralDay=bool(get('neutral_day','neutro_dia','neutral_in_day'),false);
 K.climb=bool(get('climb','climbs','escala','can_climb'),false);
 const ex=obj(get('explode','explodes','explodir','explosao','explosão'));
 K.explode=ex?{fuse:Math.max(.1,num(pv(ex,'fuse','fusivel','fusível','tempo'),1.5)),
  radius:Math.max(.5,Math.min(12,num(pv(ex,'radius','raio'),3))),
  range:Math.max(.5,num(pv(ex,'range','alcance','trigger_range'),3)),
  damage:Math.max(0,num(pv(ex,'damage','dano'),20))}:null;
 K.aquatic=bool(get('aquatic','aquatico','aquático','water_mob'),false);
 K.swim=bool(get('swim','swims','nada'),K.aquatic||K.floats!==false);
 K.drown=bool(get('drown','drowns','afoga'),!K.aquatic&&!K.fly);
 K.fireImmune=bool(get('fire_immune','imune_fogo','fire_resistant'),false);
 K.slowFall=bool(get('slow_fall','slow_falling','plana','queda_lenta'),false);
 const eg=obj(get('egg_lay','lay_egg','poe_ovo','põe_ovo'));
 if(eg){const iv=pv(eg,'interval','intervalo','every','cooldown');
  const lo=Array.isArray(iv)?num(iv[0],300):num(iv,300),hi=Array.isArray(iv)?num(iv[1],lo):lo;
  const s=norm(pv(eg,'item')||'egg');
  K.eggLay={item:ID[s]||0,itemSlug:s,min:Math.max(5,Math.min(lo,hi)),max:Math.max(5,Math.max(lo,hi))}}
 else K.eggLay=null;
 {const g=get('spawn_group','group','grupo','pack_size');
  if(Array.isArray(g)&&g.length)K.spawnGroup=[Math.max(1,num(g[0],1)|0),Math.max(1,num(g[1],g[0])|0)];
  else if(g&&typeof g==='object')K.spawnGroup=[Math.max(1,num(pv(g,'min'),1)|0),Math.max(1,num(pv(g,'max'),1)|0)];
  else if(g!==undefined&&g!==null)K.spawnGroup=[1,Math.max(1,num(g,1)|0)];
  else K.spawnGroup=[1,1];
  if(K.spawnGroup[1]<K.spawnGroup[0])K.spawnGroup[1]=K.spawnGroup[0]}
 {const l=get('spawn_light','luz_spawn','light');
  if(Array.isArray(l)&&l.length)K.spawnLight={min:num(l[0],0),max:num(l[1],15)};
  else if(l&&typeof l==='object')K.spawnLight={min:num(pv(l,'min','minimo','mínimo'),0),max:num(pv(l,'max','maximo','máximo'),15)};
  else K.spawnLight=null}
 K.persistent=bool(get('persistent','persistente','despawn')===undefined?undefined:
  (get('persistent','persistente')!==undefined?get('persistent','persistente'):!get('despawn')),false);
 if(K.ranged){const rg=pv(o,'ranged','distancia','tiro');
  K.ranged.itemSlug=norm(rg&&pv(rg,'item','weapon','arma'))||null;
  K.ranged.projectileSlug=norm(rg&&pv(rg,'projectile','projetil','projétil'))||null}
 return K}
/* MOBFN-END */

async function loadData(mods=[],forced=null,teste=null){try{await loadData0(mods,forced,teste)}catch(e){console.error(e);toast('Erro ao carregar os dados do jogo: '+(e&&e.message||e))}}
let FORCE_IDS=null;
async function loadData0(mods,forced,teste){
 resetData();FORCE_IDS=forced||null;
 const TST=teste||null; /* 0.73: modo teste (js/teste.js) */
 loadEnvTex();
 let [B,I,M,BI,TI,RC,SI,CT,EN,DM]=await Promise.all([getJSON('blocks/blocks.json',['blocks']),getJSON('items/items.json',['items']),getJSON('entities/mobs.json',['mobs','entities']),getFolder('biomes'),getFolder('tree'),getJSON('recipes/recipes.json',['recipes']),getFolder('structures'),Promise.all([getJSON('items_catalogue/items_group.json',['groups','grupos']),getFolder('item_catalogue')]).then(([a,b])=>[...(a||[]),...(b||[])]),getJSON('enchantments/enchantments.json',['enchantments','encantamentos']),getFolder('dimensions')]);buildEnch(EN); /* 0.52: dimensions/*.json */
 if(TST){/* 0.73 vazio de verdade: do base so entra o escolhido na config;
    arvore/estrutura do base fora (colocariam bloco nao escolhido);
    receita so se o resultado foi escolhido ou e do pack. O pack em
    criacao entra inteiro logo abaixo, igual plugin instalado. */
  const sel=(list,ids)=>{const s=new Set(ids||[]);return (list||[]).filter(o=>o&&s.has(norm(o.id)))};
  const pkIds=k=>((TST.pack&&TST.pack[k])||[]).map(o=>norm(o&&o.id)).filter(Boolean);
  B=sel(B,TST.canon.blocks);I=sel(I,TST.canon.items);M=sel(M,TST.canon.mobs);
  BI=sel(BI,TST.canon.biomes).filter(o=>norm(o.type||'biome')==='biome');
  TI=[];SI=[];
  const recOk=new Set([...TST.canon.blocks,...TST.canon.items,...pkIds('blocks'),...pkIds('items')]);
  RC=(RC||[]).filter(r=>{try{return recOk.has(norm(recRes(r)))}catch{return false}})}
 /* 0.138: acucar + mushroom + armaduras sao OFICIAIS no jogo mesmo (base),
    sem precisar importar pack: blocos/itens/receitas/grupos/texturas ja
    estao nos JSON/textures do base; aqui a UI e o script do acucar rodam
    sempre. O pack oficial importado nao duplica (mesmo uuid sai da lista).
    No modo teste do Maker (TST) nao entra: la so o escolhido + pack em criacao. */
 const OFICIAL_UUID='3ca04623-bb19-40cc-bffc-c45e450b0be2';
 let PK=mods.length?await Minipack.loadPacks(mods):[];
 PK=PK.filter(pk=>pk.uuid!==OFICIAL_UUID);
 if(TST&&TST.pack)PK.push(TST.pack); /* 0.73: pack do Maker entra sempre */
 if(!TST){try{
  const [u1,u2,u3,sc]=await Promise.all([getObj('ui/nova_ui_4.json'),getObj('ui/custom_chest_ui.json'),getObj('ui/data_driven_container_screen.json'),fetchText('scripts/main.js')]);
  const uis=[['nova_ui_4',u1],['custom_chest_ui',u2],['data_driven_container_screen',u3]].filter(([,d])=>d&&typeof d==='object').map(([name,def])=>({name,def}));
  PK=[{uuid:OFICIAL_UUID,name:'Star Block Oficial',blocks:[],items:[],mobs:[],biomes:[],trees:[],structs:[],recipes:[],groups:[],dimensions:[],uis,scripts:sc?[{name:'scripts/main.js',code:sc}]:[],files:[]},...PK];
 }catch(e){console.warn('oficial base',e)}}
 if(PK.length){
  for(const pk of PK){for(const [p,u] of pk.files)FILEMAP.set(fkey(p),u);B=mergeList(B,pk.blocks,kId);I=mergeList(I,pk.items,kId);M=mergeList(M,pk.mobs,kId);BI=mergeList(BI,pk.biomes,kBio);TI=mergeList(TI,pk.trees,kId);RC=mergeList(RC,pk.recipes,kRec);SI=(SI||[]).concat(pk.structs||[]);CT=(CT||[]).concat(pk.groups||[]);DM=mergeDims(DM,pk.dimensions)}try{if(typeof MCUI!=='undefined')MCUI.registerPacks(PK)}catch(e){console.warn('ui/script do pack',e)}} /* plugin traz dimensions/<id>.json; 0.67: ui/*.json + scripts/*.js */
 else if(typeof MCUI!=='undefined')MCUI.stopWorkers(); /* 0.67: sem pack, sem script rodando */
 try{if(typeof resetDimensions==='function')resetDimensions();if(typeof registerDimensions==='function')registerDimensions(DM||[])}catch(e){console.warn('dimensoes',e)} /* JSON quebrado nao derruba o jogo */
 if((!B||!B.length)&&!TST){toast(location.protocol==='file:'?'Abra o jogo por um servidor (http://): os JSON não carregam direto do arquivo':'blocks/blocks.json não encontrado ou vazio');loadIdbTex();return}
 B=B||[];
 const blocks=B.filter(o=>o&&norm(o.id)),items=(I||[]).filter(o=>o&&norm(o.id));
 if(!blocks.some(o=>norm(o.id)==='unknown'))blocks.push({id:'unknown',name:'Desconhecido',texture:'textures/blocks/unknown',durability:.3,hidden:true,drops:[],no_spawn:true});
 /* 0.56: pack pode definir so o plano X do portal; sem a variante _z o
    portal de lado virava tiras. Sintetiza o _z oculto com a geometria Z.
    Clone SEM numeric_id/legacy_id/rot_ids: herdar numero do portal podia
    roubar slot e deslocar metade de planta/variante em aparelho sem idmap. */
 try{const have=new Set(blocks.map(o=>norm(o.id)));
  for(const def of Object.values(typeof DIMDEF!=='undefined'?DIMDEF:{}))for(const q of def.portals||[]){
   const base=norm(q.portalBlock),zid=base+'_z';if(!base||have.has(zid))continue;
   const src=blocks.find(o=>norm(o.id)===base);if(!src)continue;
   const geo=String(pv(src,'geometry','geometria')||'geometry/blocks/nether_portal_x');
   const clone={...src,id:zid,name:String(pv(src,'name','nome')||base)+' (lado)',hidden:true,
    geometry:/_x$/i.test(geo)?geo.replace(/_x$/i,'_z'):'geometry/blocks/nether_portal_z',
    selection_box:[4,16,16],collision_box:[],item_groups:[]};
   delete clone.numeric_id;delete clone.legacy_id;delete clone.rot_ids;
   blocks.push(clone);have.add(zid)}}catch(e){console.warn('portal _z',e)}
 /* ---- números dos blocos e itens ---- */
 const idmap=store.get('ids',{}),used=new Set([AIR,TORCH,WATER,CHEST,OFENCE,OSLAB,OSTAIR,OTRAP,OBUTTON,ODOORI]);
 for(let i=21;i<=27;i++)used.add(i);for(let i=30;i<=37;i++)used.add(i);
 /* estados fixos 128-196, menos 133 e 139-143 (livres, ver BLOCK_RANGES) */
 for(let i=128;i<=132;i++)used.add(i);for(let i=134;i<=138;i++)used.add(i);for(let i=144;i<=SEND;i++)used.add(i);
 for(const o of [...blocks,...items])for(const k of ['numeric_id','legacy_id'])if(Number.isInteger(o[k]))used.add(o[k]);
 for(const o of blocks)for(const x of arr(o.rot_ids))if(Number.isInteger(x))used.add(x);
 const reserved=new Set(Object.values(idmap).filter(Number.isInteger));
 const alloc=(key,ranges)=>{const o=FORCE_IDS&&Number.isInteger(FORCE_IDS[key])?FORCE_IDS[key]:idmap[key];if(Number.isInteger(o)&&ranges.some(([a,b])=>o>=a&&o<=b)&&!taken.has(o)&&!used.has(o)){taken.add(o);return o}
  for(const pass of [0,1])for(const [a,b] of ranges)for(let i=a;i<=b;i++)if(!used.has(i)&&!taken.has(i)&&(pass||!reserved.has(i))){taken.add(i);idmap[key]=i;return i}return 0},taken=new Set();
 /* modelos com número fixo: o primeiro bloco de cada modelo ocupa o lugar */
 const slotOf={},slotMap={torch:TORCH,liquid:WATER,furnace:FURN,chest:CHEST,fence:OFENCE,slab:OSLAB,stairs:OSTAIR,trapdoor:OTRAP,button:OBUTTON,door:ODOORI};
 const info=new Map();
 for(const o of blocks){const s=norm(o.id);if(info.has(s))continue;let md=MODELS[norm(pv(o,'model','modelo')||'block')]||'block',gp=pv(o,'geometry','geometria');gp=typeof gp==='string'&&gp.trim()?gp.trim():null;const md0=md;
  if(slotMap[md]!==undefined){
   if(gp&&md!=='torch'){if(md!=='chest')md='block'} /* geometria própria: não usa o lugar fixo do motor */
   else if(slotOf[md]===undefined)slotOf[md]=s;
   else if(md==='torch'||md==='chest'){if(md==='chest'&&!gp)gp='geometry/blocks/chest'}
   else{if(!gp&&GEOMODEL[md])gp='geometry/blocks/'+GEOMODEL[md];md='block'}}
  info.set(s,{o,md,md0,gp,gid:pv(o,'geometry_id')||null,slot:slotOf[md]===s&&!gp?slotMap[md]:0})}
 for(const [s,x] of info){let n=x.slot;
  if(!n){const e=pv(x.o,'numeric_id','legacy_id');n=Number.isInteger(e)&&e>0&&e<1000&&!taken.has(e)?(taken.add(e),e):alloc(s,BLOCK_RANGES);
   if(!n){console.warn('Limite de blocos atingido:',s);continue}}else ID_SLOT.add(n);ID[s]=x.n=n;x.o.__n=n}
 for(const o of items){const s=norm(o.id);if(ID[s])continue;const e=pv(o,'numeric_id','legacy_id');ID[s]=Number.isInteger(e)&&e>=100&&!taken.has(e)?(taken.add(e),e):alloc(s,ITEM_RANGES)}
 LAVA=ID.lava||0;
 /* metades de cima das plantas grandes reservam numero ANTES das variantes de
    geometria/tronco: o espaco de ids esta no limite e, na ordem antiga, escada/
    laje comia os ultimos numeros e a planta ficava sem metade (quadro 8) */
 const TOPID={},TOPFIX={tall_grass:133,large_fern:139,lilac:140,rose_bush:141};
 for(const [s,x] of info)if(x.o.double&&x.md==='plant'&&x.n){
  /* numero fixo pras metades novas: mesmo id em qualquer aparelho (multiplayer),
     sem depender do historico de alocacao de cada um. Se o aparelho ja tinha
     numero pra essa metade, mantem o dele (mundo salvo). */
  const fix=TOPFIX[s];
  if(fix&&!Number.isInteger(idmap[s+'#top'])&&!used.has(fix)&&!taken.has(fix)&&!reserved.has(fix)){taken.add(fix);idmap[s+'#top']=fix;TOPID[s]=fix}
  else TOPID[s]=alloc(s+'#top',BLOCK_RANGES)}
 /* ---- geometria dos blocos (geometry/...) ---- */
 const GL=new Map();
 await Promise.all([...new Map([...info.values()].filter(x=>x.gp).map(x=>[x.gp+'|'+(x.gid||''),x])).values()].map(async x=>{try{const g=await loadModelGeo(x.gp,x.gid);if(g)GL.set(x.gp+'|'+(x.gid||''),{g,G:geoBlockFull(g)});else console.warn('geometry inválida:',x.gp)}catch(e){console.warn('geometry:',x.gp,e)}})); /* 0.35: .json Bedrock ou .bbmodel, com geometry_id */
 /* ---- blocos ---- */
 const strips=[];let sawBedrock=false;
 for(const [s,x] of info){const o=x.o,n=x.n,md=x.md;if(!n)continue;
  const nm=pv(o,'name','nome');NAMES[n]=nm!=null?String(nm).slice(0,40):s;
  const st=pv(o,'stack','max_stack','pilha');if(st!=null)STACK[n]=Math.max(1,Math.min(64,st|0));
  const ca=pv(o,'category','categoria');if(ca!=null&&CATK[norm(ca)]!==undefined)CAT[n]=CATK[norm(ca)];fuelSmelt(o,n);
  const h=num(pv(o,'durability','hardness','durabilidade','dureza'),1.5);
  if(h<0){CUNBREAK[n]=1;HARD[n]=1e9;if(!sawBedrock){sawBedrock=true;BEDROCK=n}}else HARD[n]=h;
  const tl=pv(o,'tool','ferramenta');if(tl!=null){const k=TOOLK[norm(tl)];if(k!==undefined)KIND[n]=k}
  if(pv(o,'requires_tool','precisa_ferramenta'))REQ[n]=true;
  {let mt=pv(o,'min_tier','tier_minimo','nivel_minimo');if(mt==null){const q=String(s).toLowerCase().replace(/^.*:/,'');mt=/^(deepslate_)?(diamond|gold|redstone|emerald)_ore$|^(ancient_debris)$/.test(q)?'iron':/^(deepslate_)?(iron|lapis|copper)_ore$/.test(q)?'stone':q==='obsidian'||q==='crying_obsidian'?'diamond':null}
   if(mt!=null){const v=typeof mt==='number'?mt|0:TIERK[norm(mt)];if(v!==undefined&&v>0){MINT[n]=v;REQ[n]=true}}}
  {const mi=pv(o,'mining','mineracao','mineração');if(Array.isArray(mi)){const L=[];for(const e of mi){let tl,tm;if(Array.isArray(e)){tl=e[0];tm=e[1]}else if(e&&typeof e==='object'){tl=pv(e,'tools','tags','ferramentas');tm=pv(e,'time','tempo')}if(tm==null||!Number.isFinite(+tm))continue;L.push({t:arr(tl).map(norm),time:Math.max(.05,+tm)})}if(L.length)BMINE[n]=L}}
  const xp=pv(o,'xp');if(xp!=null)XPB[n]=+xp||0;
  const so=pv(o,'sound','material','som');if(so!=null&&SOUNDK[norm(so)])SOUND[n]=SOUNDK[norm(so)];
  const sn=pv(o,'sounds','sons');if(sn&&typeof sn==='object'){const b={};
   for(const [ev,keys] of [['place',['place','colocar']],['break',['break','quebrar']],['interact',['interact','interagir','interacao','interação']],['step',['step','pisar']],['hit',['hit','bater']]]){const l=sndList(pv(sn,...keys));if(l)b[ev]=l}BSND[n]=b}
  const roles=texRoles(o),tint0=pv(o,'tint','cor'),tint=(md==='plant'&&tint0==='grass')?'plant':tint0; /* grama/samambaia: cor de planta, nao a do bloco (0.24) */
  if('drop' in o||'drops' in o)DROPS[n]=parseDrop(pv(o,'drop','drops'));
  const li=+pv(o,'light','luz');
  if(pv(o,'crafting_table')||md==='table')CCRAFT[n]=1;
  {const uiDef=pv(o,'ui','interface','tela');if(typeof uiDef==='string'&&uiDef.trim())BLOCKUI[n]=uiDef.trim();
   else if(uiDef&&typeof uiDef==='object'&&!Array.isArray(uiDef))BLOCKUI[n]=uiDef} /* 0.67: UI propria abre ao usar o bloco */
  if(tint!==undefined&&tint!==null&&tint!==false){const t=tint,norm2=v=>{v=String(v).toLowerCase();return v==='foliage'||v==='folhas'||v==='leaves'?'leaves':v==='grama'?'grass':v==='planta'||v==='plant'?'plant':v==='seca'||v==='dry'?'dry':v};TINTB[n]=typeof t==='string'?{all:norm2(t)}:{all:t.all?norm2(t.all):undefined,up:t.up?norm2(t.up):undefined,down:t.down?norm2(t.down):undefined,side:(t.side||t.sides)?norm2(t.side||t.sides):undefined}}
  if(o.command_block!==undefined)CMDB[n]=+o.command_block||0;if(o.structure_block)STRB[n]=1;
  if(o.no_spawn)CNOSPAWN[n]=1;
  {const sb=parseBoxes(pv(o,'selection_box','selectionBox','caixa_selecao'));if(sb!==undefined)SELBOX[n]=sb;
   let cb=parseBoxes(pv(o,'collision_box','collisionBox','caixa_colisao'));
   if(cb===undefined&&o.collision===false)cb=[]; /* legado: "collision": false */
   if(cb!==undefined)COLBOX[n]=cb}
  if(x.slot){ /* modelo com número fixo: as faces são quadros fixos do motor */
   const st=SLOT_TILES[n]||{},put=(r,p)=>{const keys=r==='all'?Object.keys(st):[r];for(const k of keys){let t=st[k];if(t===undefined&&(r==='front'||r==='front_on'))t=st.sides;if(t!==undefined)slotTile(t,p,{tint:tintFor(tint,k)})}};
   for(const [r,p] of Object.entries(roles))put(r,p);
   if(n===WATER){const T=TILE[11]||(TILE[11]={});T.alpha=.72;if(!T.tint)T.tint=tintFor(tint,'all')||'#3f76e4'}
  }else{
   CB[n]={t:o.double?Array(6).fill(8):faceTiles(roles,tint,false),model:md};
   if(md==='plant'||md==='torch')CROSS[n]=1;if(md==='torch')CTORCH[n]=1;
   if(md==='leaves'){CTRANS[n]=1;CLEAVES[n]=1;CNOSPAWN[n]=1}
   if(md==='glass'){CTRANS[n]=1;CGLASS[n]=1}else if(o.transparent)CTRANS[n]=1;
   {const rm=String(o.render_method??o.metodo_render??'').toLowerCase(),plain=!CROSS[n]&&md!=='chest'&&!CTRANS[n];
    if(rm==='opaque'||rm==='opaco')COPQ[n]=1;else if(rm==='transparent'||rm==='transparente'||rm==='cutout'){}else if(plain)COPQ[n]=1;
    const sf=o.show_all_faces??o.mostrar_todas_faces;if(sf===true||sf===1)CALLF[n]=1;else if(sf===undefined&&md==='leaves')CALLF[n]=1}
   if(md==='chest')CCHEST[n]=1;
   if(o.falling)CFALL[n]=1;if(o.tall)CTALL[n]=1;
   if(md==='log'&&o.no_rot){CNOSPAWN[n]=1;const R=roles,top=R.up||R.all||R.sides,side=R.sides||R.all||R.up,T=makeTile(top,{tint:tintFor(tint,'up')}),Sd=makeTile(side,{tint:tintFor(tint,'sides')});CB[n]={t:[Sd,Sd,T,T,Sd,Sd],model:'log'};const sp=pv(o,'strip_to','stripped');if(sp)strips.push([s,norm(sp)])}else if(md==='log'){CNOSPAWN[n]=1;const R=roles,top=R.up||R.all||R.sides,side=R.sides||R.all||R.up,T=makeTile(top,{tint:tintFor(tint,'up')}),Sd=makeTile(side,{tint:tintFor(tint,'sides')}),Sr=makeTile(side,{tint:tintFor(tint,'sides'),rot:true});
    const rid=arr(o.rot_ids),vx=Number.isInteger(rid[0])?rid[0]:alloc(s+'#x',BLOCK_RANGES),vz=Number.isInteger(rid[1])?rid[1]:alloc(s+'#z',BLOCK_RANGES);
    if(vx&&vz){CB[n]={t:[Sd,Sd,T,T,Sd,Sd],model:'log'};
     CB[vx]={t:[0,1,2,3,4,5].map(f=>f<2?T:Sr),model:'log'};CB[vz]={t:[0,1,2,3,4,5].map(f=>f>3?T:f<2?Sr:Sd),model:'log'};
     LOGROT[n]=[vx,vz];LOGBASE[vx]=LOGBASE[vz]=n;VALID[vx]=VALID[vz]=1;
     for(const v of [vx,vz]){if(CUNBREAK[n])CUNBREAK[v]=1;CNOSPAWN[v]=1}}
    const sp=pv(o,'strip_to','stripped');if(sp)strips.push([s,norm(sp)])}
   CLIGHT[n]=Number.isFinite(li)?Math.max(0,Math.min(15,li|0)):CTORCH[n]?14:0;
   const po=pv(o,'place_on','plantable_on');if(po)PLACEON[n]=new Set(arr(po).map(x=>ID[norm(x)]).filter(Boolean));
   if(o.double&&md==='plant'){const v=TOPID[s]||0;
    /* a metade de baixo SEMPRE veste a textura dela, mesmo se a de cima nao
       ganhar numero (antes caia no quadro 8 = tabuas) */
    const bt=makeTile(roles.down||roles.all,{tint:tintFor(tint,'all')});CB[n]={t:Array(6).fill(bt),model:md};
    if(!v)console.warn('Sem numero livre pra metade de cima de',s);
    if(v){DBL[n]=v;DBLTOP[v]=n;const tt=makeTile(roles.up||roles.all,{tint:tintFor(tint,'all')});
     CB[v]={t:Array(6).fill(tt),model:md};
     CROSS[v]=1;VALID[v]=1;LOGBASE[v]=n;NAMES[v]=NAMES[n];HARD[v]=HARD[n];CNOSPAWN[v]=1;CTALL[n]=CTALL[v]=1;DROPS[v]=[];
     if(SOUND[n]!==undefined)SOUND[v]=SOUND[n];if(BSND[n])BSND[v]=BSND[n];if(TINTB[n])TINTB[v]=TINTB[n]}}
   if(md==='plant'||md==='torch'){if(o.durability===undefined)HARD[n]=.05}
  }
  if(Number.isFinite(li)&&x.slot)CLIGHT[n]=Math.max(0,Math.min(15,li|0));
  if(x.gp&&!x.slot&&GL.has(x.gp+'|'+(x.gid||''))&&CB[n]){const gl=GL.get(x.gp+'|'+(x.gid||'')),G0=gl.G,g=gl.g,gm=Object.keys(GEOMODEL).find(k=>'geometry/blocks/'+GEOMODEL[k]===x.gp.replace(/\.(json|bbmodel)$/i,''))||null,vr=Object.assign({},GEOVAR[gm]||{}),fl=pv(o,'flip','metades'),rt=pv(o,'rotate','rotacionar');
   if(fl!==undefined)vr.flip=fl?1:0;if(rt!==undefined)vr.rot=rt?1:0;
   CB[n].model='geo';if(x.md0==='chest')CCHEST[n]=1;
   /* 0.35: geometry + "texture" cheia, animations ou textura/animação embutida
      do .bbmodel = bloco dinâmico (textura inteira + idle), fora do chunk/atlas.
      Sem isso, bloco geo comum continua no chunk como sempre (cerca, escada...). */
   const texFull=typeof pv(o,'texture','textura')==='string'&&pv(o,'texture','textura')?pv(o,'texture','textura'):null;
   const embedded=!!((g.textures&&g.textures.some(t=>t&&t.source))||g.animations);
   let dynBase=null;
   if(texFull||pv(o,'animations','animacoes','animation','animacao')||embedded){
    dynBase={model:geoMob(g,true),clip:null,texs:[],imgs:[],conn:!!G0.conn,useAtlas:!texFull&&!embedded,src:g};
    fillModelTexs(dynBase,g,texFull);
    loadClips(o,g).then(pk=>{if(pk)dynBase.clip=pk.anims.idle||pk.anims.walk||null}).catch(()=>{})}
   const mk=(k,f)=>{const gg=(!k&&!f)?(dynBase?Object.assign({},G0):G0):geoFinish(geoXform(G0,k,f));
    gg.group=G0.conn?x.gp:'';gg.nocol=o.collision===false;
    if(dynBase)gg.dyn={base:dynBase,k,flip:!!f};
    if(gm==='stairs')gg.stair={k,top:f};return gg};
   if(gm==='stairs')G0.stair={k:0,top:0};
   const ids=[[n,n,n,n],[n,n,n,n]];
   for(const f of vr.flip?[0,1]:[0])for(const k of vr.rot?[0,1,2,3]:[0]){let v=n;
    if(f||k){v=alloc(s+'#g'+f+k,BLOCK_RANGES)||n;if(v!==n){CB[v]=CB[n];VALID[v]=1;LOGBASE[v]=n;for(const A of [CTRANS,CGLASS,CCHEST,CLIGHT,CNOSPAWN,CFALL,CTALL,CCRAFT,CUNBREAK,CLEAVES,COPQ,CALLF])A[v]=A[n];for(const O of [HARD,KIND,REQ,XPB,SOUND,BSND,NAMES])if(O[n]!==undefined)O[v]=O[n]}}
    GEO[v]=mk(k,f);for(let q=0;q<(vr.rot?1:4);q++)ids[f][vr.rot?k:q]=v}
   if(vr.flip||vr.rot)GEOV[n]={ids,flip:!!vr.flip,rot:!!vr.rot};GEO[n]=GEO[n]||G0}
  VALID[n]=1;if(!o.hidden&&(!CUNBREAK[n]||n===BEDROCK))ALL.push(n);if(!PLACEABLE.includes(n))PLACEABLE.push(n);
  const ic=pv(o,'icon','icone','ícone','item_texture','itemTexture','textura_item');if(typeof ic==='string'&&ic){regI(baseName(ic),n);loadTex('i',ic)} /* 0.33: textura de item separada do bloco (tipo porta) */
  if(o.starter&&starters.length<9)starters.push(n)}

 /* ---- 0.56: blocos geraveis (geracao no JSON do bloco) ---- */
 for(const [slug,x] of info){const o=x.o;let gv=pv(o,'geravel','generatable','generate','gerável');
  if(!gv||!x.n)continue;const cfg=(gv&&typeof gv==='object')?{...gv,...o}:o;
  const tipoRaw=norm(pv(cfg,'tipo','type','geracao_tipo','generation_type')||'plants');
  const tipo=['ore','minerio','minério'].includes(tipoRaw)?'ore':['tree','arvore','árvore'].includes(tipoRaw)?'tree':'plants';
  const grp=pv(cfg,'grupo','group','quantidade','cluster','veio');
  let gMin=1,gMax=1;
  if(Array.isArray(grp)){gMin=+grp[0]||1;gMax=+grp[1]||gMin}
  else if(grp&&typeof grp==='object'){gMin=+(pv(grp,'min','minimo','mínimo'))||1;gMax=+(pv(grp,'max','maximo','máximo'))||gMin}
  else if(grp!=null){gMin=gMax=+grp||1}
  gMin=Math.max(1,Math.min(64,+(pv(cfg,'grupo_min','quantidade_min','min_grupo'))||gMin));
  gMax=Math.max(gMin,Math.min(64,+(pv(cfg,'grupo_max','quantidade_max','max_grupo'))||gMax));
  const faixa=pv(cfg,'faixa_altura','altura_faixa','y_range','height_range');
  const rar=pv(cfg,'raridade','rarity','chance','probabilidade');
  const rarMap=(rar&&typeof rar==='object'&&!Array.isArray(rar))?Object.fromEntries(Object.entries(rar).map(([k,v])=>[norm(k),Math.max(0,Math.min(1,+v||0))])):null;
  const rng2=(v,d)=>Array.isArray(v)?[Math.min(+v[0]||d[0],+v[1]||d[1]),Math.max(+v[0]||d[0],+v[1]||d[1])]:d;
  GENBLOCKS.push({id:x.n,slug,tipo,
   biomes:arr(pv(cfg,'biome','bioma','biomes','biomas')).map(norm).filter(Boolean),
   dimensions:arr(pv(cfg,'dimension','dimensao','dimensão','dimensions','dimensoes')).map(norm).filter(Boolean),
   raridade:rarMap?0:Math.max(0,Math.min(1,+(rar??(tipo==='ore'?.004:tipo==='tree'?.006:.02))||0)),rarMap,
   grupoMin:gMin,grupoMax:gMax,raioGrupo:Math.max(0,Math.min(6,+(pv(cfg,'raio_grupo','cluster_radius'))||2)),
   minY:Math.max(-64,Math.min(127,+(pv(cfg,'minY','min_y','altura_min','y_min')??(Array.isArray(faixa)?faixa[0]:-32))||0)),
   maxY:Math.max(-64,Math.min(127,+(pv(cfg,'maxY','max_y','altura_max','y_max')??(Array.isArray(faixa)?faixa[1]:48))||0)),
   substitui:arr(pv(cfg,'substitui','replaces','replace')).map(norm).filter(Boolean),
   folhas:norm(pv(cfg,'folhas','leaves','folha'))||null,
   alturaTronco:rng2(pv(cfg,'altura_tronco','tree_height','tronco_altura'),[5,8]),
   raio:rng2(pv(cfg,'raio','radius'),[2,3]),copa:rng2(pv(cfg,'copa','crownHeight','crown_height','altura_copa'),[3,4]),
   formato:norm(pv(cfg,'formato','shape'))||'flat',
   larguraTronco:Math.max(1,Math.min(2,+(pv(cfg,'largura_tronco','trunkWidth','trunk_width'))||1)),
   cipo:(()=>{const v=pv(cfg,'cipo','cipó','vines');return v&&typeof v==='object'?{block:norm(pv(v,'block','id','bloco'))||null,chance:Math.max(0,Math.min(1,+(pv(v,'chance'))||.25)),length:rng2(pv(v,'length','comprimento'),[2,4])}:null})(),
   cresceEm:arr(pv(cfg,'cresce_em','growsOn','grows_on','sobre','place_on')).map(norm).filter(Boolean)})}
 DYNIDS.length=0;GEO_BIG_R=0;
 for(const k in GEO){if(GEO[k].dyn)DYNIDS.push(+k);
  if(GEO[k].big)GEO_BIG_R=Math.max(GEO_BIG_R,GEO[k].reach||1,GEO[k].reachY||0)}
 dynDirty=true; /* 0.35: dinamicos + alcance dos modelos maiores que 1 bloco */
 /* troncos: descascar com machado (cada variante vira a variante equivalente) */
 for(const [a,b] of strips){const A=ID[a],Bn=ID[b];if(!A||!Bn)continue;STRIP[A]=Bn;if(LOGROT[A]&&LOGROT[Bn]){STRIP[LOGROT[A][0]]=LOGROT[Bn][0];STRIP[LOGROT[A][1]]=LOGROT[Bn][1]}}
 for(const [s,x] of info){const f=pv(x.o,'full_block','bloco_cheio');if(f&&x.md0==='slab'&&ID[norm(f)]){SLABFULL=ID[norm(f)];SLABFULLS[x.n]=ID[norm(f)]}} /* 0.44: mapa laje->bloco cheio p/ laje dupla de qualquer material */
 /* ---- ids sem dono (plugin removido do mundo): viram "Desconhecido" e voltam ao normal com o plugin ---- */
 if(ID.unknown&&CB[ID.unknown]){const own=new Set(Object.values(ID)),U0=ID.unknown;
  for(let i=1;i<1000;i++){if(used.has(i)||taken.has(i)||own.has(i)||VALID[i]||CB[i])continue;CB[i]=CB[U0];HARD[i]=HARD[U0]??.3;DROPS[i]=[];NAMES[i]='Desconhecido';VALID[i]=1;UNKNOWN.add(i)}}
 /* ---- itens ---- */
 const itemGeoJobs=[];
 for(const o of items){const s=norm(o.id),n=ID[s];if(!n)continue;
  const nm=pv(o,'name','nome');NAMES[n]=nm!=null?String(nm).slice(0,40):s;
  const st=pv(o,'stack','max_stack','pilha');if(st!=null)STACK[n]=Math.max(1,Math.min(64,st|0));
  const ca=pv(o,'category','categoria');if(ca!=null&&CATK[norm(ca)]!==undefined)CAT[n]=CATK[norm(ca)];fuelSmelt(o,n);
  const dm=pv(o,'damage','dano');if(dm!=null)DMG[n]=+dm||0;
  const du=pv(o,'durability','durabilidade','max_damage');if(du!=null&&+du>0){DURA[n]=Math.floor(+du);STACK[n]=1}
  const ar=pv(o,'armor','armadura');{const as=ar&&typeof ar==='object'&&!Array.isArray(ar)?ar:{};
   let slot=pv(as,'slot','encaixe')??pv(o,'armor_slot','armadura_slot','slot_armadura');
   if(slot==null&&(ar!=null||pv(o,'defense','defesa')!=null)) /* sem slot: infere do nome (helmet/capacete...) */
    slot=ARS.find(x=>s.endsWith('_'+x)||s===x)||[['capacete','helmet'],['elmo','helmet'],['peitoral','chestplate'],['calca','leggings'],['calcas','leggings'],['botas','boots'],['bota','boots']].find(([k])=>s.includes(k))?.[1];
   if(slot!=null){const sk=ek(slot),si=ARS.findIndex((x,i)=>x===(CEXP[sk]&&CEXP[sk][0]||sk));
    if(si>=0){ARMOR[n]={s:si,
     d:num(pv(as,'defense','defesa','armor_points','protection','pontos')??pv(o,'defense','defesa','armor_points','protection','pontos'),0),
     t:num(pv(as,'toughness','dureza')??pv(o,'toughness','dureza'),0),
     k:num(pv(as,'knockback_resistance','resistencia_repulsao'),0),
     /* 0.35 vestida: textures/models/armor/<material>_1.png (capacete/peitoral/
        botas) e _2.png (calca), 64x32. material ou armor_texture definem;
        sem nada, infere do nome (iron_helmet -> iron) e cai pra textura do item. */
     mat:String(pv(as,'material','material_armadura')??pv(o,'armor_material','material_armadura')??
       (['leather','chainmail','iron','gold','golden','diamond','netherite','copper'].find(m=>s.startsWith(m+'_')||s.includes('_'+m+'_'))||'')).toLowerCase()||null,
     tex:(v=>typeof v==='string'?v:null)(pv(as,'texture','textura','worn_texture')??pv(o,'armor_texture','worn_texture','textura_armadura')),
     /* 0.36: modelo .json de verdade vestido no corpo (Blockbench/Bedrock) */
     model:(v=>typeof v==='string'?v:null)(pv(as,'model','modelo','geometry','geometria')??pv(o,'armor_model','modelo_armadura')),
     modelId:pv(as,'model_id','geometry_id')||null,
     mtex:(v=>typeof v==='string'?v:null)(pv(as,'model_texture','textura_modelo')),
     bones:arr(pv(as,'bones','ossos')).filter(x=>typeof x==='string'),
     /* 0.37: textura tipo skin.png da peca (modelo identico ao player);
        layout "model" forca o .json, "skin" forca o modelo do player */
     skin:(v=>typeof v==='string'?v:null)(pv(as,'skin','skin_texture','textura_skin','player_texture')??pv(o,'armor_skin','skin_texture','textura_skin')),
     layout:(v=>typeof v==='string'?v.toLowerCase():null)(pv(as,'layout','modo')??pv(o,'armor_layout'))};
     if(STACK[n]===undefined)STACK[n]=1;if(!DURA[n])DURA[n]=[165,240,225,195][si]}}}
  const en=pv(o,'enchants','enchantments','encantamentos');if(en!=null){const C=expCats(en);if(C.size){ECATS[n]=C;STACK[n]=1}}
  const fd=pv(o,'food','fome','comida');if(fd!=null&&+fd>0)FOOD[n]=[+fd,+(pv(o,'saturation','saturacao','saturação')??fd*.6)||0];
  const tl=pv(o,'tool','ferramenta');if(tl!=null){const k=TOOLK[norm(tl)];if(k!==undefined){TOOLS[n]={k,t:TIERK[norm(pv(o,'tier','material','nivel')??'wood')]??0};if(STACK[n]===undefined)STACK[n]=1;if(!DURA[n])DURA[n]=[59,131,250,1561,32,2031][TOOLS[n].t]||100}}
  if(DURA[n]&&!ECATS[n]){const T=TOOLS[n],A=ARMOR[n];ECATS[n]=new Set(T?[['sword','pickaxe','axe','shovel','hoe'][T.k]]:A?[ARS[A.s]]:['durable'])}
  const tx=pv(o,'texture','textura');if(typeof tx==='string'){regI(baseName(tx),n);loadTex('i',tx)}
  const sm=pv(o,'spawn_mob','spawnMob','ovo_de_spawn');if(typeof sm==='string'&&norm(sm))SPAWN_MOB[n]=norm(sm); /* 0.34: ovo de spawn */
  const hl=pv(o,'heal','cura','heals');if(hl!=null&&+hl>0)HEAL[n]=+hl; /* 0.34: item de cura */
  if(pv(o,'shield','escudo')||s==='shield')SHIELD[n]=1;
  if(pv(o,'fireproof','a_prova_de_fogo','imune_fogo','fire_resistant')||s.includes('netherite'))FIREPROOF[n]=1; /* 0.37: nao some no fogo/lava */ /* 0.34: escudo generico (base shield id 120 entra pelo nome) */
  if(ARMOR[n]&&(ARMOR[n].model||typeof pv(o,'geometry','geometria')==='string'))itemGeoJobs.push(loadArmorGeo(n,o,ARMOR[n]).catch(e=>console.warn('modelo da armadura:',s,e))); /* 0.36: armadura .json */
  else if(typeof pv(o,'geometry','geometria')==='string')itemGeoJobs.push(loadItemGeo(n,o).catch(e=>console.warn('geometry do item:',s,e))); /* 0.35: item 3D Blockbench */
  VALID[n]=0;if(!o.hidden)ALL.push(n)}
 await Promise.all(itemGeoJobs);
 /* ---- tags ---- */
 {const addT=(n,t)=>{t=norm(t);if(!t)return;(ITAGS[n]||(ITAGS[n]=new Set())).add(t);let S=TAGSETS.get(t);if(!S)TAGSETS.set(t,S=new Set());S.add(n)};
  for(const o of blocks){const n=ID[norm(o.id)];if(n){addT(n,'blocks');for(const t of arr(pv(o,'tags','etiquetas')))addT(n,t)}}
  for(const o of items){const n=ID[norm(o.id)];if(!n)continue;addT(n,'items');for(const t of arr(pv(o,'tags','etiquetas')))addT(n,t);
   if(FOOD[n]!==undefined)addT(n,'foods');const T=TOOLS[n];if(T){addT(n,'tools');addT(n,['sword','pickaxe','axe','shovel','hoe'][T.k]);addT(n,['wood','stone','iron','diamond','gold','netherite'][T.t]||'wood')}}}
 /* ---- grupos de itens (0.45: items_catalogue/items_group.json + item_groups
    no bloco/item + grupo proprio de plugin .minipack na mesma pasta).
    Formato: {"id":"blocks.planks","name":"Tabuas","icon":"oak_planks",
    "category":"Construction","items":["oak_planks",...]}. Plugin com o mesmo
    id junta os itens no grupo existente; id novo cria grupo novo. Nomes
    antigos de grupo (Stone/Stairs/Planks...) caem nos grupos oficiais. ---- */
 {const ALIAS={stone:'blocks.stone',stairs:'blocks.stairs',slabs:'blocks.slabs',walls:'blocks.walls',planks:'blocks.planks',logs:'blocks.logs',leaves:'blocks.leaves',ores:'blocks.ores',flowers:'blocks.flowers',deepslate:'blocks.deepslate',mushrooms:'blocks.mushrooms',dirt:'blocks.soil',food:'items.food',swords:'items.swords',pickaxes:'items.pickaxes',axes:'items.axes',shovels:'items.shovels',hoes:'items.hoes'};
  const G=new Map(),grp=key=>{key=norm(key);key=ALIAS[key]||key;let g=G.get(key);
   if(!g){g={key,id:key,name:key,icon:0,cat:null,items:[]};G.set(key,g);GROUPS.push(g)}return g};
  for(const c of CT||[]){if(!c||typeof c!=='object')continue;const k=pv(c,'id','name','nome');if(!k)continue;const g=grp(k);
   const nm=pv(c,'name','nome');if(nm!=null&&norm(k)!==norm(nm)||g.name===g.key)g.name=String(nm??k).slice(0,40);
   const ic=pv(c,'icon','icone','ícone');if(ic)g.icn=norm(ic);
   const ca=pv(c,'category','categoria');if(ca!=null&&CATK[norm(ca)]!==undefined)g.cat=CATK[norm(ca)];
   for(const x of arr(pv(c,'items','itens','blocks'))){const n=ID[norm(x)];if(n&&!g.items.includes(n))g.items.push(n)}}
  for(const o of [...blocks,...items]){const n=ID[norm(o.id)];if(!n)continue;for(const k of arr(pv(o,'item_groups','item_group','grupos','grupo','groups'))){const g=grp(k);if(!g.items.includes(n))g.items.push(n)}}
  for(const g of [...GROUPS]){if(!g.items.length){GROUPS.splice(GROUPS.indexOf(g),1);continue}
   g.icon=(g.icn&&ID[g.icn])||g.items[0];
   if(g.cat==null)g.cat=CAT[g.items[0]]??1;
   for(const n of g.items)(GROUPOF[n]||(GROUPOF[n]=[])).push(g)}}
 /* ---- receitas e hotbar ---- */
 for(const o of [...blocks,...items]){const n=ID[norm(o.id)];if(!n)continue;for(const r of arr(pv(o,'recipe','receita','recipes')))addRecipe(r,n)}
 for(const r of RC||[])addRecipe(r)
 rebuildRB();
 hotbar=TST?starters.slice():arr(hotbar).map(id=>id&&(VALID[id]===1||ID_SLOT.has(id)||isItem(id)&&NAMES[id])?id:0); /* 0.73: hotbar do teste = starters escolhidos, nao a do dono */
 if(!hotbar.some(Boolean))hotbar=starters.slice();
 /* ---- mobs ---- */
 const mobJobs=[],texJobs=[];
 for(const o of M||[]){const s=norm(o&&o.id);if(!s||s==='__proto__'||s==='constructor'||s==='prototype')continue;
  const K=MOBS[s]=Object.assign({name:s,hp:10,h:.9,spd:1.6,hostile:false,model:'quadruped',spawn:'any',weight:5,burns:false,floats:true,drops:[],xp:1,damage:2,scale:1,follow:18,ambMax:20,ambCool:5,sounds:null},MOBS[s]||{});
  K.name=String(pv(o,'name','nome')??K.name);K.hp=Math.max(1,num(pv(o,'health','vida'),K.hp));K.spd=num(pv(o,'speed','velocidade'),K.spd);K.h=Math.max(.3,num(pv(o,'height','altura'),K.h));
  K.damage=Math.max(0,num(pv(o,'damage','dano'),K.damage));K.xp=num(pv(o,'xp'),K.xp);K.weight=num(pv(o,'spawn_weight','peso'),K.weight);K.scale=num(pv(o,'scale','escala'),K.scale);K.follow=num(pv(o,'follow_range','alcance'),K.follow);
  {const cb=pv(o,'minecraft:collision_box','collision_box','caixa_colisao','colisao');if(cb&&typeof cb==='object'){K.w=Math.max(.1,Math.min(4,num(pv(cb,'width','largura'),K.w??.6)));K.h=Math.max(.1,Math.min(5,num(pv(cb,'height','altura'),K.h)))}}
  const ho=pv(o,'hostile','mal','hostil','evil');if(ho!=null)K.hostile=!!ho;const fl=pv(o,'floats','flutua','flutua_na_agua');if(fl!=null)K.floats=!!fl;const bu=pv(o,'burns_in_sun','queima_no_sol');if(bu!=null)K.burns=!!bu;
  const sp=pv(o,'spawn','nascer');if(sp!=null)K.spawn={dia:'day',noite:'night',sempre:'any',nunca:'never'}[norm(sp)]||norm(sp);
  const so=pv(o,'spawn_on','nasce_em');if(Array.isArray(so)&&so.length)K.spawnOn=so.map(x=>ID[norm(x)]).filter(Boolean);
  {const sd=pv(o,'spawn_dimension','dimension','dimensao','dimensão');K.spawnDim=sd?norm(sd):null;
   const sb=pv(o,'spawn_biomes','biomes','biomas');K.spawnBiomes=Array.isArray(sb)&&sb.length?sb.map(norm):null} /* 0.52: tag Dimension/Biomes do mob */
  if('drops' in o||'drop' in o)K.drops=parseDrop(pv(o,'drops','drop'));
  const md=pv(o,'model','modelo');if(md!=null)K.model=['humanoid','humanoide','player','zombie','zumbi','biped'].includes(norm(md))?'humanoid':'quadruped';
  K.boss=!!pv(o,'boss','chefe');K.fly=!!pv(o,'fly','voa','voando'); /* 0.34 */
  {const av=pv(o,'armor','armadura');K.armor=null; /* 0.35: mob com armadura do pack */
   if(av!=null){let d=0,t=0;const pieces=[0,0,0,0];
    const addPiece=id=>{const A=ARMOR[id];if(A){pieces[A.s]=id;d+=A.d;t+=A.t}};
    if(typeof av==='number')d=av;
    else if(Array.isArray(av))for(const x of av)addPiece(typeof x==='string'?ID[norm(x)]:x|0);
    else if(typeof av==='object'){d=num(pv(av,'defense','defesa','points','pontos'),0);t=num(pv(av,'toughness','dureza'),0);
     for(const x of arr(pv(av,'pieces','pecas','items','itens')))addPiece(typeof x==='string'?ID[norm(x)]:x|0);
     for(const [k,si] of [['helmet',0],['capacete',0],['chestplate',1],['peitoral',1],['leggings',2],['calca',2],['boots',3],['botas',3]]){
      const x=pv(av,k);if(typeof x==='string')addPiece(ID[norm(x)])}}
    if(d>0||pieces.some(Boolean))K.armor={d,t,pieces}}}
  {const rg=pv(o,'ranged','distancia','tiro');K.ranged=rg&&typeof rg==='object'?{damage:Math.max(0,num(pv(rg,'damage','dano'),K.damage)),speed:Math.max(1,Math.min(40,num(pv(rg,'speed','velocidade'),14))),cooldown:Math.max(.2,num(pv(rg,'cooldown','espera'),2)),range:Math.max(2,Math.min(48,num(pv(rg,'range','alcance'),16)))}:null}
  const sn=pv(o,'sounds','sons');if(sn&&typeof sn==='object'){K.sounds={};for(const [ev,keys] of [['hit',['hit','dano','bater']],['death',['death','morte']],['ambient',['ambient','ambiente']],['attack',['attack','ataque']]]){const l=sndList(pv(sn,...keys));if(l)K.sounds[ev]=l}
   K.ambMax=Math.max(1,num(pv(o,'ambient_interval','intervalo_ambiente')??pv(sn,'ambient_interval'),K.ambMax));K.ambCool=Math.max(0,num(pv(o,'ambient_cooldown','espera_ambiente')??pv(sn,'ambient_cooldown'),K.ambCool))}
  try{parseMobFn(K,o)}catch(e){console.warn('funcoes do mob:',s,e)} /* 0.66: interact/breed/tame/rideable/comportamento do JSON */
  mobJobs.push(loadMobGeo(K,o).catch(e=>{console.warn('geometry do mob:',s,e);K.geo=null;K.geoPath=null}));
  const tx=pv(o,'texture','textura');if(typeof tx==='string'){ENT[baseName(tx)]=s;texJobs.push(()=>loadTex('e',tx))}}
 await Promise.all(mobJobs);texJobs.forEach(f=>f());
 /* ---- bioma padrão: planície ---- */
 const first=x=>blocks.map(o=>ID[norm(o.id)]).find(n=>n&&isSolid(n)&&!CUNBREAK[n]&&!isWater(n));
 const pick=(...names)=>{for(const n of names)if(ID[n])return ID[n];return first()||1};
 /* 0.73 modo teste: chao = primeiro bloco solido escolhido (config, na
    ordem) ou do pack; sem bloco solido, o primeiro escolhido; sem
    nenhum, 0 = void (plataforma invisivel na fisica, js/teste.js).
    Bioma escolhido sem bloco de superficie escolhido cai nesse chao;
    nenhum bioma escolhido = esta planicie interna de fallback (fora
    do catalogo). */
 let groundId=0,groundSlug=null;
 if(TST){const cand=[...TST.canon.blocks,
   ...((TST.pack&&TST.pack.blocks)||[]).map(o=>norm(o&&o.id))].filter(Boolean);
  groundSlug=cand.find(s=>ID[s]&&isSolid(ID[s])&&!isWater(ID[s]))||
   cand.find(s=>ID[s])||null;
  groundId=groundSlug?ID[groundSlug]:0;
  window.__testeGround={id:groundId,slug:groundSlug,
   void:!groundId||!isSolid(groundId)}}
 const top0=TST?groundId:pick('grass','dirt'),fill0=TST?groundId:pick('dirt','grass'),stone0=TST?groundId:pick('stone','cobblestone','dirt');
 DEFBIOME={id:'plains',name:'Planície',weight:1,base:13,variation:22,scale:1,radius:1,top:top0,filler:fill0,stone:stone0,shore:TST?null:(ID.sand||null),fillerDepth:3,fogC:hexRGB('#87bfe8',null),ores:[],plants:!TST&&ID.short_grass?[{ids:[ID.short_grass],c:.14}]:[]};
 /* ---- biomas, rios, cavernas ---- */
 const blk=x=>ID[norm(x)]||0;
 for(const o of BI||[]){const type=norm(o.type||'biome'),id=norm(o.id);if(!id)continue;
  /* 0.121 rio e BIOMA (river.json/beach_river.json): acostamento vem do
     JSON (margem/rampa/perfil/erosion), motor so le. Rio registra o
     canal em RIVERS e tambem entra em BIOMES (beira grama, fog, plantas). */
  if(type==='river'||type==='rio'){const set=l=>l&&arr(l).length?new Set(arr(l).map(norm)):null;
   RIVERS.push({id,scale:Math.max(20,num(o.scale,170)),width:Math.max(.002,num(o.width,.03)),depth:Math.max(1,num(o.depth,4)),only:set(o.only),exclude:set(o.exclude),acost:o.acostamento||o.shoulder||null})}
  if(type==='cave'||type==='caver'||type==='caverna'){CAVES.push({id,minY:num(pv(o,'min_y','minY'),2),maxY:num(pv(o,'max_y','maxY'),30),gap:num(o.gap,3),scale:Math.max(2,num(o.scale,14)),yscale:Math.max(2,num(pv(o,'yscale','y_scale'),9)),width:Math.max(.005,num(o.width,.06))});continue}
  const sf=o.surface||{},hg=o.height||{};
  const B={id,name:o.name||id,weight:Math.max(.01,num(pv(o,'weight','peso'),1)),base:num(pv(hg,'base')??o.base,DEFBIOME.base),variation:num(pv(hg,'variation','variacao')??o.variation,DEFBIOME.variation),scale:Math.max(.2,num(pv(hg,'scale','escala')??o.scale,1)),
   top:blk(pv(sf,'top','topo')??o.top)||top0,filler:blk(pv(sf,'filler','meio')??o.filler)||fill0,stone:blk(pv(sf,'stone','pedra')??o.stone)||stone0,shore:blk(pv(sf,'shore','margem')??o.shore)||null,fillerDepth:Math.max(0,num(pv(sf,'filler_depth')??o.filler_depth,3)),ores:[],plants:[],radius:Math.max(.4,Math.min(4,num(pv(o,'radius','raio','extension','extensao')??pv(o,'biome_radius'),1)))};
  {const tp=pv(o,'temperature','temperatura')??pv(o.climate||{},'temperature','temperatura'),hu=pv(o,'humidity','umidade')??pv(o.climate||{},'humidity','umidade','rainfall');
   B.hasClimate=tp!=null||hu!=null;B.temp=Math.max(0,Math.min(1,num(tp,.5)));B.humid=Math.max(0,Math.min(1,num(hu,.5)));
   B.formations=[];const fo=o.formations??o.formacoes;for(const f of (Array.isArray(fo)?fo:fo?[fo]:[])){const ty=norm(pv(f,'type','tipo','id')||'mountain');
    let mn=num(pv(f,'min_height','min','altura_min'),10),mx=num(pv(f,'max_height','max','altura_max'),mn+20);if(mx<mn)[mn,mx]=[mx,mn];
    B.formations.push({type:ty,min:Math.max(0,mn),max:Math.max(1,mx),chance:Math.max(.02,Math.min(.9,num(f.chance??f.chance_fraction??f.chance_area,.3))),scale:Math.max(.2,num(f.scale??f.escala,1))})}}
  for(const r of arr(o.ores)){const b=blk(pv(r,'block','id'));if(b)B.ores.push({id:b,min:num(pv(r,'min_y','min'),1),max:num(pv(r,'max_y','max'),40),scale:num(r.scale,.7),threshold:num(r.threshold,.82)})}
  for(const p of arr(o.plants)){const ids=arr(pv(p,'blocks','ids','block','id')).map(blk).filter(Boolean),c=num(pv(p,'chance','c'),.01);if(ids.length)B.plants.push({ids,c})}
  const own=arr(o.trees).map(t=>({tree:norm(pv(t,'tree','id')),c:pv(t,'chance','rarity','raridade','weight','peso')}));B.__trees=own;
  B.special=!!(o.special||o.especial);B.acost=o.acostamento||o.shoulder||null; /* 0.121 config de acostamento do JSON */
  B.grassC=hexRGB(o.grass_color??o.cor_grama,DEF_GRASS);B.leavesC=hexRGB(o.leaves_color??o.foliage_color??o.cor_folhas,DEF_LEAVES);
  B.fogC=hexRGB(o.fog_color??o.fog??o.cor_nevoa??o['cor_névoa']??(o.sky&&(o.sky.fog??o.sky.nevoa)),null); /* 0.120: fog color do bioma (biomes/*.json fog_color) */
  BIOMES.push(B)}
 /* ---- árvores ---- */
 const prob=v=>{v=num(v,.01);return v>1?1/v:Math.max(0,v)},rng=(v,d)=>{if(Array.isArray(v))return [num(v[0],d),num(v[1],num(v[0],d))];const x=num(v,d);return [x,x]};
 for(const o of TI||[]){const id=norm(o.id);if(!id)continue;const tr=o.trunk||{},cr=o.crown||{};
  const T={id,log:blk(pv(o,'log','tronco')??tr.block),leaves:blk(pv(o,'leaves','folhas')??cr.block),width:Math.max(1,Math.min(3,num(pv(tr,'width','largura'),1)|0)),height:rng(pv(tr,'height','altura'),4),
   radius:rng(pv(cr,'radius','raio','size','tamanho'),2),crownH:rng(pv(cr,'height','altura'),4),offset:num(pv(cr,'offset','deslocamento'),-2),density:Math.max(.05,Math.min(1,num(cr.density,1))),trim:cr.trim_corners!==false,
   shape:['oak','round','cone','flat','spruce','acacia','dark_oak','cherry'].includes(norm(cr.shape))?norm(cr.shape):'oak',
   layers:Array.isArray(cr.layers)?cr.layers.map(v=>Math.max(0,Math.min(6,+v||0))):null,
   branches:Math.max(0,Math.min(8,num(pv(o.branches||{},'count','quantidade'),0)|0)),branchLen:rng(pv(o.branches||{},'length','comprimento'),2),
   lean:Math.max(0,Math.min(1,num(pv(o.trunk||{},'lean','inclinacao'),0))),roots:!!(o.roots||tr.roots),
   growsOn:new Set(arr(pv(o,'grows_on','cresce_em')).map(blk).filter(Boolean))};
  /* 0.59 decoracao da arvore: vinhas penduradas, pendurado (propagulo/musgo
     palido), folha extra misturada (azaleia florida), coracao raro no tronco,
     raizes de mangue e a muda que vira esta arvore */
  {const dec=(v,defCh)=>{if(!v||typeof v!=='object')return null;const b=blk(pv(v,'block','id','bloco'));return b?{block:b,chance:Math.max(0,Math.min(1,num(pv(v,'chance'),defCh))),length:rng(pv(v,'length','comprimento'),2)}:null};
   T.vines=dec(pv(o,'vines','cipos','cipós'),.3);T.hanging=dec(pv(o,'hanging','pendurado'),.3);
   T.extraLeaves=dec(pv(o,'extra_leaves','folhas_extras'),.3);
   const ht=pv(o,'heart','coracao','coração');T.heart=ht&&typeof ht==='object'?dec(ht,.08):null;
   T.rootsBlock=blk(pv(o,'roots_block','raizes','raízes'))||0;T.muddyRoots=blk(pv(o,'muddy_roots','raizes_barrentas'))||0;
   T.sapling=norm(pv(o,'sapling','muda'))||null}
  if(!T.log||!T.leaves)continue;if(!T.growsOn.size){T.growsOn.add(top0)}TREEDEFS[id]=T;
  for(const b of arr(o.biomes)){const bid=norm(pv(b,'id','biome')),c=prob(pv(b,'chance','rarity','raridade','weight','peso'));if(bid)(TREES_BY_BIOME[bid]||(TREES_BY_BIOME[bid]=[])).push({tree:T,chance:c})}}
 for(const B of BIOMES)for(const e of B.__trees||[]){const T=TREEDEFS[e.tree];if(T)(TREES_BY_BIOME[B.id]||(TREES_BY_BIOME[B.id]=[])).push({tree:T,chance:prob(e.c)})}
 await loadStructs(SI);
 TREE_MAXCHANCE=Object.values(TREES_BY_BIOME).reduce((m,l)=>Math.max(m,l.reduce((a,e)=>a+e.chance,0)),0);
 if(TST){/* 0.73: catalogo real do teste (o que esta no inventario/spawn);
    alias pedido (grass_block) entra junto do id canonico (grass). */
  const pkSlugs=k=>((TST.pack&&TST.pack[k])||[]).map(o=>norm(o&&o.id)).filter(Boolean);
  const inAll=s=>!!(ID[s]&&ALL.includes(ID[s]));
  const cat=(canon,raw,packK)=>{const out=[],seen=new Set();
   for(const s of [...canon,...pkSlugs(packK)]){if(seen.has(s)||!inAll(s))continue;
    seen.add(s);out.push(s);
    for(const r of raw)if(r!==s&&(TST.alias[r]||r)===s&&!out.includes(r))out.push(r)}
   return out};
  const cb=cat(TST.canon.blocks,TST.config.blocks,'blocks'),
   ci=cat(TST.canon.items,TST.config.items,'items');
  const cBio=[];for(const B of BIOMES){if(!cBio.includes(B.id))cBio.push(B.id);
   for(const r of TST.config.biomes)if(r!==B.id&&(TST.alias[r]||r)===B.id&&!cBio.includes(r))cBio.push(r)}
  window.__testeCatalog={blocks:cb,items:ci,biomes:cBio,mobs:Object.keys(MOBS)};
  window.__testeResumo={blocks:cb.filter(s=>inAll(s)).length,
   items:ci.filter(s=>inAll(s)).length,biomes:BIOMES.length,
   mobs:Object.keys(MOBS).length}}
 if(!FORCE_IDS&&!TST)store.set('ids',idmap); /* 0.73: teste nao grava ids (nao desloca bloco de mundo salvo) */
 const go1=()=>{sndPreload([...SNDS]);removeEventListener('pointerdown',go1,true);removeEventListener('keydown',go1,true)};
 addEventListener('pointerdown',go1,true);addEventListener('keydown',go1,true);
 if(typeof portalIdsInvalidate==='function')portalIdsInvalidate(); /* 0.53: ids novos -> tabela de portais refeita 1x */
 renderHotbar();loadIdbTex()}
const starters=[];
