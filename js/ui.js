'use strict';
/* ---------- 0.67: UI Minecraft (pasta ui/) + script estilo Minecraft ----------
   Telas/componentes definidos em ui/*.json (components, chest_screen,
   large_chest_screen, furnace_screen, inventory_screen, crafting_screen,
   server_form) com as texturas REAIS do pack ui.zip do usuario em ui/*.png
   (so as que o jogo usa: dialog_background_opaque, pocket_button_*, slot_*,
   toggle_*, slider_*, dropdown_*, edit_box_*, close_X_*, flame_*, arrow_*).
   Bau/bau duplo/fornalha continuam no DOM/inventario Bedrock de sempre
   (slotBtn/clickSlot/grade/receitas intactos), vestidos com essas texturas
   e com os titulos/layout do UI-v7 (janela 176, slot 18, grade 9).
   Bloco de .minipack pode declarar "ui":"nome" (ui/nome.json no pack) ou
   "ui":{...definicao...} e a tela abre ao usar o bloco.
   Script de pack: scripts/*.js ou ui/*.js rodam num Worker isolado
   (sem window/document/rede), com ActionFormData/MessageFormData/
   ModalFormData (nomes da Script API) + atalhos em portugues. */
const MCUI=(()=>{
 const $id=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const FALLBACK={chest:{title:'Baú'},large_chest:{title:'Baú grande'},furnace:{title:'Fornalha'},
  inventory:{title:'Inventário'},crafting:{title:'Mesa de trabalho'}};
 let defs={...FALLBACK},components=null,defsLoaded=false;
 const packScreens=new Map(); /* nome -> {def,pack,tex:Map} */
 /* 0.73: UI do jogo editavel por pack — ui/hud.json, ui/chat.json e
    ui/title.json com {screen:'hud'|'chat'|'title',controls:[{type:
    'button',id,text,x,y,w,h,action:{type:'ui',target}|{type:'script',
    event}},{type:'label',id,text,x,y}]}. Sem esses arquivos, nada muda. */
 const GAME_SCREENS=['hud','chat','title'];
 let gameUI={hud:[],chat:[],title:[]},gameEls=null;
 const workers=[]; /* {w,pack,script,ready} */
 const handledBlocks=new Set(); /* slugs com aoUsarBloco filtrado: consome o clique */
 let overlay=null,formResolve=null,screenResolve=null,curScreen=null,errT=null,titleT=null;
 const pendingCmd=new Map();let cmdSeq=0;

 function loadDefs(){
  if(defsLoaded)return;defsLoaded=true;
  const files={components:'ui/components.json',chest:'ui/chest_screen.json',large_chest:'ui/large_chest_screen.json',
   furnace:'ui/furnace_screen.json',inventory:'ui/inventory_screen.json',crafting:'ui/crafting_screen.json',server_form:'ui/server_form.json'};
  for(const [k,p] of Object.entries(files)){
   fetch(p+(typeof APPV!=='undefined'?'?v='+APPV:''),{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(j=>{
    if(!j)return;if(k==='components')components=j;else defs[k]=j;
    if(typeof screen!=='undefined'&&screen==='inv'&&typeof renderInv==='function')renderInv();
   }).catch(()=>{})} /* sem fetch (file://) usa os padroes identicos acima */}
 function titleFor(kind){return (defs[kind]&&defs[kind].title)||FALLBACK[kind]?.title||''}

 function showError(pack,msg){
  const e=$id('mcerr');if(!e){try{toast('Erro no script'+(pack?' ('+pack+')':'')+': '+msg)}catch{}return}
  e.innerHTML='<b>Erro no script'+(pack?' do plugin '+esc(pack):'')+'</b><span>'+esc(msg)+'</span><small>Toque para fechar</small>';
  e.style.display='flex';clearTimeout(errT);errT=setTimeout(()=>e.style.display='none',9000);
  e.onclick=()=>e.style.display='none'}
 function showTitle(text,sub){
  const e=$id('mctitle');if(!e)return;
  e.innerHTML='<div class="mct-t">'+esc(text)+'</div>'+(sub?'<div class="mct-s">'+esc(sub)+'</div>':'');
  e.style.display='block';clearTimeout(titleT);titleT=setTimeout(()=>e.style.display='none',3600)}

 /* ---------- overlay (forms e telas de pack) ---------- */
 function ensureOverlay(){
  if(overlay)return overlay;
  overlay=document.createElement('div');overlay.id='mcui';overlay.style.display='none';
  overlay.innerHTML='<div class="mcui-dim"></div><div class="mcui-panel" role="dialog"></div>';
  document.body.appendChild(overlay);
  overlay.querySelector('.mcui-dim').addEventListener('pointerdown',()=>closeOverlay(true));
  return overlay}
 function panel(){return ensureOverlay().querySelector('.mcui-panel')}
 function openOverlay(){const o=ensureOverlay();o.style.display='block';if(window.syncHudUI)syncHudUI(); /* 0.71: UI aberta = HUD oculta */
  if(document.pointerLockElement)document.exitPointerLock()}
 function closeOverlay(user){
  const o=ensureOverlay();if(o.style.display==='none')return;
  o.style.display='none';panel().innerHTML='';if(window.syncHudUI)syncHudUI();
  if(curScreen&&curScreen.container)closeContainer();
  const fr=formResolve,sr=screenResolve;formResolve=screenResolve=null;curScreen=null;
  if(fr)fr({canceled:true,cancelationReason:'UserClosed',cancellationReason:'UserClosed'});
  if(sr)sr({canceled:true,values:null})}
 addEventListener('keydown',e=>{
  if(e.code==='Escape'&&overlay&&overlay.style.display!=='none'){e.stopPropagation();e.preventDefault();closeOverlay(true)}},true);
 function closeContainer(){
  try{chestSyncLocal()}catch{}
  try{if(carry&&!returnCarry())dropItem(carry.id,carry.n,[me.pos[0],me.pos[1]+1.2,me.pos[2]],null,-2,xOf(carry))}catch{}
  carry=null;carrySrc=null;curChest=null;curChestKeys=null;curChestHalves=null;
  try{renderHotbar()}catch{}}
 const busy=()=>!!(formResolve||screenResolve);

 function headHTML(title){
  return '<div class="mcui-head"><b>'+esc(title||'')+'</b>'+
   '<button class="mcui-x" aria-label="Fechar"><img src="ui/close_X_button.png" alt=""></button></div>'}
 function wireClose(root){const x=root.querySelector('.mcui-x');if(x)x.onclick=()=>closeOverlay(true)}
 function iconEl(icon){
  if(!icon)return null;const s=String(icon).replace(/^minecraft:/,'');
  if(typeof ID!=='undefined'&&ID[s]&&typeof icon==='function'){const c=icon(ID[s]);c.className='mcui-ico';return c}
  const im=document.createElement('img');im.className='mcui-ico';im.alt='';
  im.src=/^(ui|textures)\//.test(s)?(s.endsWith('.png')?s:s+'.png'):'textures/items/'+s+'.png';
  im.onerror=()=>im.remove();return im}

 /* ---------- forms (Action/Message/Modal) ---------- */
 function showForm(f){
  return new Promise(res=>{
   if(busy()){res({canceled:true,cancelationReason:'UserBusy',cancellationReason:'UserBusy'});return}
   formResolve=res;openOverlay();
   const p=panel();p.className='mcui-panel mcui-form';
   let h=headHTML(f.title||'');
   if(f.body)h+='<div class="mcui-body">'+esc(f.body)+'</div>';
   h+='<div class="mcui-controls"></div>';
   if(f.kind==='modal')h+='<div class="mcui-actions"><button class="mcui-btn mcui-submit">Enviar</button>'+
    '<button class="mcui-btn mcui-cancel">Cancelar</button></div>';
   p.innerHTML=h;wireClose(p);
   const box=p.querySelector('.mcui-controls');
   const finish=v=>{const r=formResolve;formResolve=null;ensureOverlay().style.display='none';p.innerHTML='';if(window.syncHudUI)syncHudUI();if(r)r(v)};
   if(f.kind==='action'||f.kind==='message'){
    (f.buttons||[]).forEach((b,i)=>{
     const btn=document.createElement('button');btn.className='mcui-btn mcui-fbtn';
     const ic=iconEl(b.icon);if(ic)btn.appendChild(ic);
     const sp=document.createElement('span');sp.textContent=b.text??'';btn.appendChild(sp);
     btn.onclick=()=>{emit('formButtonClick',{title:f.title||'',selection:i,text:b.text??''});
      emit('formSubmit',{title:f.title||'',selection:i});
      finish({canceled:false,selection:i})};
     box.appendChild(btn)})}
   if(f.kind==='modal'){
    const getters=[];
    (f.controls||[]).forEach(c=>{getters.push(modalControl(box,c))});
    p.querySelector('.mcui-submit').onclick=()=>{
     const values=getters.map(g=>g());
     emit('formSubmit',{title:f.title||'',formValues:values});
     finish({canceled:false,formValues:values})};
    p.querySelector('.mcui-cancel').onclick=()=>closeOverlay(true)}
   emit('uiOpen',{screen:'form:'+f.kind,title:f.title||''});
  })}
 function modalControl(box,c){
  const row=document.createElement('div');row.className='mcui-row';
  const lab=document.createElement('label');lab.textContent=c.label||'';row.appendChild(lab);
  let get=()=>null;
  if(c.type==='toggle'){
   let on=!!c.defaultValue;
   const b=document.createElement('button');b.className='mcui-toggle'+(on?' on':'');
   b.setAttribute('aria-label',c.label||'liga/desliga');
   b.onclick=()=>{on=!on;b.classList.toggle('on',on)};
   row.appendChild(b);get=()=>on}
  else if(c.type==='textField'){
   const i=document.createElement('input');i.type='text';i.className='mcui-input';
   i.placeholder=c.placeholder||'';i.value=c.defaultValue??'';i.maxLength=200;
   row.appendChild(i);get=()=>i.value}
  else if(c.type==='slider'){
   const wrap=document.createElement('div');wrap.className='mcui-sliderwrap';
   const i=document.createElement('input');i.type='range';i.className='mcui-slider';
   i.min=c.min??0;i.max=c.max??10;i.step=c.step??1;
   i.value=c.defaultValue??c.min??0;
   const v=document.createElement('b');v.className='mcui-sliderval';v.textContent=i.value;
   i.oninput=()=>v.textContent=i.value;
   wrap.appendChild(i);wrap.appendChild(v);row.appendChild(wrap);get=()=>+i.value}
  else if(c.type==='dropdown'){
   const opts=(c.options||[]).map(String);let idx=Math.max(0,Math.min(opts.length-1,c.defaultValueIndex|0));
   const d=document.createElement('div');d.className='mcui-dropdown';
   const b=document.createElement('button');b.className='mcui-ddbtn';
   const paint=()=>{b.innerHTML='<span>'+esc(opts[idx]??'')+'</span><img src="ui/dropdown_chevron.png" alt="">'};
   paint();
   const menu=document.createElement('div');menu.className='mcui-ddmenu';menu.style.display='none';
   opts.forEach((o,i)=>{const it=document.createElement('button');it.textContent=o;
    it.className='mcui-dditem'+(i===idx?' sel':'');
    it.onclick=()=>{idx=i;menu.style.display='none';paint();
     menu.querySelectorAll('.mcui-dditem').forEach((x,j)=>x.classList.toggle('sel',j===i))};
    menu.appendChild(it)});
   b.onclick=()=>{const open=menu.style.display!=='none';menu.style.display=open?'none':'block';
    b.querySelector('img').src=open?'ui/dropdown_chevron.png':'ui/dropdown_chevron_up.png'};
   d.appendChild(b);d.appendChild(menu);row.appendChild(d);get=()=>idx}
  box.appendChild(row);return get}

 /* ---------- tela de pack (ui/*.json ou "ui":{...} no bloco) ---------- */
 function normElements(def){
  if(Array.isArray(def.elements))return def.elements;
  if(Array.isArray(def.controls))return def.controls.map(c=>{
   const k=Object.keys(c||{})[0]||'',v=c[k]||{};
   return {type:v.type||'label',name:k.split('@')[0],x:(v.offset||[0,0])[0],y:(v.offset||[0,0])[1],
    w:Array.isArray(v.size)?v.size[0]:undefined,h:Array.isArray(v.size)?v.size[1]:undefined,
    text:v.text,texture:v.texture,columns:v.columns,rows:v.rows}});
  return []}
 function openScreen(nameOrDef,ctx={}){
  return new Promise(res=>{
   let def=null,pack=null,tex=null,name='';
   if(typeof nameOrDef==='string'){name=nameOrDef;
    const hit=packScreens.get(name)||packScreens.get(name.replace(/\.json$/,''));
    if(hit){def=hit.def;pack=hit.pack;tex=hit.tex}
    else if(defs[name])def=defs[name]}
   else if(nameOrDef&&typeof nameOrDef==='object'){def=nameOrDef;name=def.name||def.namespace||'tela';pack=ctx.pack||null;tex=ctx.tex||null}
   if(!def){showError(pack,'Tela de UI não encontrada: '+name);res({canceled:true,values:null});return}
   if(busy()){res({canceled:true,values:null});return}
   screenResolve=res;openOverlay();
   const W=+((def.size||[])[0])||176,H=+((def.size||[])[1])||+def.height||166;
   const p=panel();p.className='mcui-panel mcui-screen';
   const scale=Math.max(.8,Math.min(3,(innerWidth*.96)/W,(innerHeight*.94)/H));
   p.style.width=(W*scale)+'px';p.style.height=(H*scale)+'px';
   p.innerHTML=headHTML(def.title||def.name||name)+'<div class="mcui-stage"></div>';
   wireClose(p);
   const stage=p.querySelector('.mcui-stage');
   stage.style.width=W+'px';stage.style.height=H+'px';stage.style.transform='scale('+scale+')';
   const values={},getters={};
   const containerN=Math.max(0,Math.min(54,+def.container||+def.container_slots||0));
   let storage=null;
   if(containerN&&ctx.pos&&typeof world!=='undefined'&&world){
    world.chests=world.chests||{};const k=ck(ctx.pos);
    storage=world.chests[k]=Array.isArray(world.chests[k])?world.chests[k]:Array(containerN).fill(null);
    while(storage.length<containerN)storage.push(null);
    curChest=storage;curChestKeys=[k];curChestHalves=null}
   curScreen={name,def,pack,container:!!storage,pos:ctx.pos||null};
   const finish=v=>{const r=screenResolve;screenResolve=null;
    if(curScreen&&curScreen.container)closeContainer();
    curScreen=null;ensureOverlay().style.display='none';p.innerHTML='';p.style.width=p.style.height='';if(window.syncHudUI)syncHudUI();
    if(r)r(v)};
   const collect=()=>{for(const k in getters)values[k]=getters[k]();return{...values}};
   const els=normElements(def);
   els.forEach((e,i)=>{
    if(!e||e.hide)return;
    const type=String(e.type||'label').toLowerCase();
    const x=+e.x||0,y=+e.y||0;
    const place=el=>{el.style.left=x+'px';el.style.top=y+'px';
     if(e.w)el.style.width=(+e.w)+'px';if(e.h)el.style.height=(+e.h)+'px';stage.appendChild(el);return el};
    if(['label','texto','text'].includes(type)){
     const d=document.createElement('div');d.className='mcui-label';
     d.textContent=e.text??e.label??'';if(e.color)d.style.color=e.color;place(d)}
    else if(['button','botao','botão','fbtn'].includes(type)){
     const b=document.createElement('button');b.className='mcui-btn mcui-sbtn';
     const ic=iconEl(e.icon);if(ic)b.appendChild(ic);
     const sp=document.createElement('span');sp.textContent=e.text??e.label??'Botão';b.appendChild(sp);
     if(e.w)b.style.width=(+e.w)+'px';b.style.height=((+e.h)||20)+'px';
     b.onclick=()=>{
      const vals=collect();
      emit('formButtonClick',{screen:name,selection:i,text:e.text??e.label??'',values:vals});
      const act=String(e.action||e.acao||e.ação||'').toLowerCase();
      const cmd=e.comando||e.command||e.cmd;
      const open=e.abrir||e.open||e.form||e.tela;
      if(cmd&&typeof runCmd==='function')runCmd(String(cmd).startsWith('/')?cmd:'/'+cmd);
      if(open){finish({canceled:false,values:vals,button:i});
       setTimeout(()=>openScreen(String(open),ctx),30);return}
      if(act==='close'||act==='fechar')finish({canceled:false,values:vals,button:i});
      else if(act==='submit'||act==='enviar'){emit('formSubmit',{screen:name,formValues:Object.values(vals),values:vals});
       finish({canceled:false,values:vals,button:i})}};
     place(b)}
    else if(['image','imagem','img'].includes(type)){
     const im=document.createElement('img');im.className='mcui-img';im.alt='';
     const t=String(e.texture||e.textura||'');
     const base=t.replace(/\.(png|jpe?g)$/i,'').split('/').pop();
     const alias={flame_empty_pocket:'flame_empty_image'}[base]||base;
     im.src=(tex&&tex.get(t))||(tex&&tex.get('textures/ui/'+base))||
      (/^textures\/ui\//.test(t)?'ui/'+alias+'.png':(t.endsWith('.png')?t:t+'.png')); /* 0.70: imagem do template (chama/seta) resolve pra textura ui/ do jogo */
     im.onerror=()=>im.remove();place(im)}
    else if(type==='slot'){
     const idx=+e.index||0;
     if(storage&&typeof slotBtn==='function'){const s=slotBtn(storage,idx);s.classList.add('mcui-slot');place(s)}
     else{const d=document.createElement('div');d.className='slot mcui-slot';place(d)}}
    else if(['inventory_grid','grade_inventario','grade','grid'].includes(type)){
     const cols=+e.columns||+e.colunas||9,rows=+e.rows||+e.linhas||3;
     const g=document.createElement('div');g.className='mcui-grid';
     g.style.gridTemplateColumns='repeat('+cols+',18px)';
     const coll=String(e.collection||e.colecao||'inventory');
     for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      const idx=r*cols+c;
      if(coll==='chest'||coll==='container'||coll==='bau'){
       if(storage)g.appendChild(slotBtn(storage,idx));
       else{const d=document.createElement('div');d.className='slot mcui-slot';g.appendChild(d)}}
      else if(coll==='hotbar')g.appendChild(slotBtn(inv,idx));
      else g.appendChild(slotBtn(inv,9+idx))}
     place(g)}
    else if(['toggle','slider','dropdown','input','textField','campo'].includes(type)){
     const fake={type:type==='campo'?'textField':type,label:e.label||e.text||'',
      defaultValue:e.def??e.default??e.padrao,placeholder:e.ph||e.placeholder||'',
      options:e.opts?String(e.opts).split(',').map(s=>s.trim()):(e.options||e.opcoes||[]),
      defaultValueIndex:e.def??e.default??0,min:e.min,max:e.max,step:e.step};
     const holder=document.createElement('div');holder.className='mcui-ctl';
     const get=modalControl(holder,fake);
     if(e.name)getters[e.name]=get;
     place(holder)}
    else if(type==='close'){
     const b=document.createElement('button');b.className='mcui-x mcui-xabs';
     b.innerHTML='<img src="ui/close_X_button.png" alt="">';b.onclick=()=>closeOverlay(true);place(b)}
   });
   emit('uiOpen',{screen:name,title:def.title||name});
  })}

 /* ---------- script de pack (Worker isolado) ---------- */
 function playerSnap(){
  return {name:(typeof profile!=='undefined'&&profile.nick)||'Jogador',
   location:(typeof me!=='undefined'&&me.pos)?{x:me.pos[0],y:me.pos[1],z:me.pos[2]}:{x:0,y:0,z:0},
   dimension:(typeof world!=='undefined'&&world&&world.dim)||'overworld',
   heldItem:(()=>{try{const id=heldId();return id?('minecraft:'+slugOf(id)):null}catch{return null}})()}}
 function emit(type,data){
  const msg={t:'event',type,data:{...data,player:playerSnap()}};
  for(const wk of workers)try{wk.w.postMessage(msg)}catch{}}
 function stopWorkers(){
  for(const wk of workers)try{wk.w.terminate()}catch{}
  workers.length=0;handledBlocks.clear();packScreens.clear();
  gameUI={hud:[],chat:[],title:[]};renderGameUI()}
 /* 0.73: botoes/labels do pack sobre HUD, chat e tela inicial */
 function ensureGameEls(){
  if(gameEls)return gameEls;
  gameEls={};
  for(const s of GAME_SCREENS){
   const d=document.createElement('div');
   d.id='mcui-'+s;d.className='mcui-game';d.dataset.screen=s;
   d.style.display='none';
   const host=s==='chat'?$id('chat'):s==='title'?$id('title'):document.body;
   (host||document.body).appendChild(d);gameEls[s]=d}
  return gameEls}
 function gameButtonClick(screenName,c){
  const act=c.action&&typeof c.action==='object'?c.action:null;
  const actType=act?String(act.type||'').toLowerCase():
   (typeof c.action==='string'?c.action.split(':')[0].toLowerCase():'');
  const target=act?(act.target||act.nome||act.screen||act.ui):
   (typeof c.action==='string'&&actType==='ui'?c.action.slice(3):(c.target||c.open||c.abrir));
  const event=act?(act.event||act.evento):
   (typeof c.action==='string'&&actType==='script'?c.action.slice(7):c.event);
  if(actType==='ui'||(!actType&&target)){if(target)openScreen(String(target));return}
  const data={id:c.id||'',buttonId:c.id||'',event:event||'',
   screen:screenName,text:c.text??c.label??''};
  emit('formButtonClick',data); /* aoClicar(cb) do script */
  emit('buttonClick',data);
  emit('aoClicar',data); /* function aoClicar(id) declarada no script */
  emit('aoEvento',data); /* aoEvento(cb) / function aoEvento(event) */
  if(event)emit(String(event),data)} /* world.afterEvents.<evento> */
 function renderGameUI(){
  const els=ensureGameEls();
  for(const s of GAME_SCREENS){
   const box=els[s];box.textContent='';
   for(const c of gameUI[s]||[]){
    if(!c||typeof c!=='object')continue;
    const type=String(c.type||'label').toLowerCase();
    const x=+c.x||0,y=+c.y||0;
    if(['button','botao','botão'].includes(type)){
     const b=document.createElement('button');
     b.className='mcui-btn mcui-gamebtn';
     b.dataset.uiId=c.id||'';b.dataset.screen=s;
     if(c.id)b.id='mcui-'+s+'-'+c.id;
     b.textContent=c.text??c.label??'Botão';
     b.style.left=x+'px';b.style.top=y+'px';
     if(c.w)b.style.width=(+c.w)+'px';
     b.style.height=((+c.h)||40)+'px';
     b.addEventListener('pointerdown',e=>e.stopPropagation());
     b.onclick=e=>{e.preventDefault();e.stopPropagation();gameButtonClick(s,c)};
     box.appendChild(b)}
    else if(['label','texto','text'].includes(type)){
     const d=document.createElement('div');
     d.className='mcui-gamelabel';d.dataset.uiId=c.id||'';d.dataset.screen=s;
     if(c.id)d.id='mcui-'+s+'-'+c.id;
     d.textContent=c.text??c.label??'';
     d.style.left=x+'px';d.style.top=y+'px';
     if(c.w)d.style.width=(+c.w)+'px';if(c.h)d.style.height=(+c.h)+'px';
     if(c.color)d.style.color=c.color;
     box.appendChild(d)}}}
  syncGameUI()}
 function syncGameUI(){
  if(!gameEls)return;
  const scr=typeof screen!=='undefined'?screen:null;
  const overlayOpen=!!(overlay&&overlay.style.display!=='none');
  const inWorld=typeof world!=='undefined'&&!!world;
  const editingHud=typeof editing!=='undefined'&&editing;
  /* HUD do pack segue a regra da HUD do jogo: UI aberta esconde */
  gameEls.hud.style.display=
   inWorld&&!scr&&!overlayOpen&&!editingHud&&gameUI.hud.length?'block':'none';
  gameEls.chat.style.display=scr==='chat'&&gameUI.chat.length?'block':'none';
  gameEls.title.style.display=scr==='title'&&gameUI.title.length?'block':'none'}
 window.__syncGameUI=syncGameUI;
 /* 0.69: tela Bedrock do Maker (ui/custom_chest_ui.json com
    "nova_ui_4_panel") vira tela do jogo pelo nome que o bloco declara
    ("ui":"nova_ui_4"): container com os slots da colecao + inventario. */
 function bedrockScreen(def){
  const out=[];
  const walk=(o,fn)=>{if(!o||typeof o!=='object')return;fn(o);
   for(const k in o)walk(o[k],fn)};
  for(const key in def){
   if(key==='namespace'||!/_panel$/.test(key))continue;
   if(!JSON.stringify(def[key]).includes('root_panel'))continue;
   let title=key.replace(/_panel$/,''),slots=0;
   walk(def,o=>{
    if(typeof o.collection_index==='number')slots=Math.max(slots,o.collection_index+1);
    if(typeof o.text==='string'&&o.text&&!o.text.startsWith('$'))title=o.text});
   const n=Math.max(1,Math.min(54,slots||1));
   const els=[{type:'label',text:title,x:8,y:6}];
   for(let i=0;i<n;i++)els.push({type:'slot',index:i,x:8+(i%9)*18,y:20+Math.floor(i/9)*18});
   const iy=26+Math.ceil(n/9)*18;
   els.push({type:'inventory_grid',collection:'inventory',columns:9,rows:3,x:8,y:iy});
   els.push({type:'inventory_grid',collection:'hotbar',columns:9,rows:1,x:8,y:iy+58});
   out.push({name:key.replace(/_panel$/,''),def:{title,container:n,size:[178,iy+82],elements:els}})}
  return out}
 /* 0.69: scripts do pack com import relativo (main.js importa forms.js
    etc., como o Maker exporta) juntam num so, dependencias primeiro. */
 function bundleScripts(list){
  const by=new Map(list.map(sc=>[sc.name.replace(/^\.?\//,''),sc]));
  const rel=(from,spec)=>{const base=from.split('/').slice(0,-1);
   for(const p of spec.split('/')){if(p==='..')base.pop();else if(p&&p!=='.')base.push(p)}
   let r=base.join('/');if(!/\.js$/i.test(r))r+='.js';return r};
  const importsOf=sc=>[...String(sc.code||'').matchAll(/^\s*import\s+(?:[^'"]*?from\s+)?["'](\.[^"']+)["'];?\s*$/gm)]
   .map(m=>rel(sc.name,m[1]));
  const used=new Set(),order=[];
  const visit=sc=>{if(!sc||used.has(sc.name))return;used.add(sc.name);
   for(const dep of importsOf(sc))visit(by.get(dep));
   order.push(sc)};
  const entry=list.find(sc=>/(^|\/)main\.js$/i.test(sc.name));
  if(entry)visit(entry);
  const rest=list.filter(sc=>!used.has(sc.name));
  const out=[];
  if(order.length>1||(entry&&importsOf(entry).length))
   out.push({name:entry?entry.name:'scripts/main.js',
    code:order.map(sc=>'/* '+sc.name+' */\n'+String(sc.code||'')
     .replace(/^\s*import\s+(?:[^'"]*?from\s+)?["']\.[^"']+["'];?\s*$/gm,'')).join('\n')});
  else if(entry)out.push(entry);
  for(const sc of rest)out.push(sc);
  return out}
 function registerPacks(PK){
  stopWorkers();
  for(const pk of PK||[]){
   const tex=new Map();
   for(const [p,u] of pk.files||[])if(p.startsWith('ui/'))tex.set(p.replace(/\.png$/,''),u);
   for(const s of pk.uis||[]){
    if(!s||!s.def||s.name.startsWith('_'))continue;
    /* 0.73: ui/hud|chat|title.json (ou "screen" hud/chat/title) e UI
       do jogo, nao tela de pack: controles vao pra tela certa. */
    const gs=String(s.def.screen||'').toLowerCase();
    const gameScreen=GAME_SCREENS.includes(gs)?gs:
     (GAME_SCREENS.includes(s.name)&&Array.isArray(s.def.controls)?s.name:null);
    if(gameScreen){
     for(const c of s.def.controls||[])
      if(c&&typeof c==='object')gameUI[gameScreen].push(c);
     continue}
    packScreens.set(s.name,{def:s.def,pack:pk.name,tex});
    const ns=s.def.namespace||s.def.name;if(ns)packScreens.set(String(ns),{def:s.def,pack:pk.name,tex});
    for(const bs of bedrockScreen(s.def))
     packScreens.set(bs.name,{def:bs.def,pack:pk.name,tex})}
   for(const sc of bundleScripts((pk.scripts||[]).slice(0,16)).slice(0,8))startScript(pk,sc,tex)}
  renderGameUI()}
 function startScript(pk,sc,tex){
  let url;
  try{url=URL.createObjectURL(new Blob(['('+__mcWorkerMain.toString()+')()'],{type:'text/javascript'}))}
  catch(e){showError(pk.name,'Não deu pra iniciar o script '+sc.name);return}
  const w=new Worker(url);URL.revokeObjectURL(url);
  const wk={w,pack:pk.name,script:sc.name,ready:false,tex};
  workers.push(wk);
  const watchdog=setTimeout(()=>{if(!wk.ready){
    showError(pk.name,'O script '+sc.name+' demorou demais pra carregar e foi parado (talvez um loop infinito).');
    try{w.terminate()}catch{}}},4000);
  w.onmessage=ev=>{
   const m=ev.data||{};
   if(m.t==='ready'){wk.ready=true;clearTimeout(watchdog)}
   else if(m.t==='error')showError(pk.name,sc.name+': '+m.message);
   else if(m.t==='handles'){for(const b of m.blocks||[])handledBlocks.add(String(b).replace(/^minecraft:/,''))}
   else if(m.t==='form'){showForm(m.form).then(r=>{try{w.postMessage({t:'formResult',id:m.id,result:r})}catch{}})}
   else if(m.t==='openUI'){openScreen(m.name,{pack:pk.name,tex}).then(r=>{try{w.postMessage({t:'uiResult',id:m.id,result:r})}catch{}})}
   else if(m.t==='closeUI')closeOverlay(false);
   else if(m.t==='msg')try{chat(String(m.text).slice(0,300))}catch{toast(String(m.text).slice(0,120))}
   else if(m.t==='title')showTitle(m.text,m.subtitle);
   else if(m.t==='actionbar')showTitle('',m.text);
   else if(m.t==='give'){
    const slug=String(m.item||'').replace(/^minecraft:/,''),n=Math.max(1,Math.min(64,+m.count||1));
    const id=typeof ID!=='undefined'?ID[slug]:0;
    if(!id)showError(pk.name,'Item desconhecido no script: '+m.item);
    else{const left=addItem(id,n);if(left>0)dropItem(id,left,[me.pos[0],me.pos[1]+1.2,me.pos[2]],null,-2,null);renderHotbar()}}
   else if(m.t==='cmd'){
    let ok=1;try{if(typeof runCmd==='function')runCmd(String(m.cmd).startsWith('/')?m.cmd:'/'+m.cmd)}catch(e){ok=0}
    try{w.postMessage({t:'cmdResult',id:m.id,result:{successCount:ok}})}catch{}}
  };
  w.onerror=e=>showError(pk.name,sc.name+': '+(e.message||'erro no script'));
  w.postMessage({t:'run',code:String(sc.code||''),pack:pk.name,script:sc.name,player:playerSnap()})}

 /* clique de usar bloco: tela propria do bloco / script filtrado consome */
 function blockUse(id,pos){
  const slug=(()=>{try{return slugOf(id)}catch{return ''}})();
  emit('playerInteractWithBlock',{block:{typeId:'minecraft:'+slug,slug,location:{x:pos[0],y:pos[1],z:pos[2]}}});
  const def=typeof BLOCKUI!=='undefined'?BLOCKUI[id]:null;
  if(def){openScreen(def,{pos});return true}
  if(slug&&handledBlocks.has(slug))return true;
  return false}
 function uiOpened(kind,title){emit('uiOpen',{screen:kind,title:title||titleFor(kind)})}

 loadDefs();
 return {defs:()=>defs,components:()=>components,titleFor,showForm,openScreen,close:()=>closeOverlay(true),
  registerPacks,stopWorkers,blockUse,uiOpened,emit,showError,showTitle,
  screens:()=>[...packScreens.keys()],handledBlocks:()=>[...handledBlocks],
  gameUI:()=>gameUI,syncGameUI,
  workerCount:()=>workers.length};
})();

/* Worker do script: roda isolado, sem window/document/rede.
   A API (Action/Message/Modal, world, system, jogador) fala com o jogo
   so por postMessage. Nao referencia nada de fora desta funcao. */
function __mcWorkerMain(){
 'use strict';
 for(const k of ['fetch','XMLHttpRequest','WebSocket','importScripts','indexedDB','caches','EventSource','Worker','SharedWorker']){
  try{Object.defineProperty(self,k,{value:undefined,configurable:false,writable:false})}catch{try{self[k]=undefined}catch{}}}
 let seq=0;const pending=new Map(),handlers={};
 let playerSnap={name:'Jogador',location:{x:0,y:0,z:0},dimension:'overworld'};
 const post=m=>self.postMessage(m);
 const errPt=e=>{
  let m=String((e&&e.message)||e||'erro desconhecido');
  m=m.replace(/^ReferenceError: (.+) is not defined$/,'"$1" não existe aqui. Confira o nome (a API tem ActionFormData, MessageFormData, ModalFormData, world, system e jogador).')
     .replace(/^TypeError: (.+) is not a function$/,'"$1" não é uma função aqui. Confira o nome do método.')
     .replace(/^SyntaxError: /,'Erro de sintaxe: ');
  return m};
 const report=e=>post({t:'error',message:errPt(e)});
 self.addEventListener('unhandledrejection',e=>report(e.reason));
 const ask=(msg)=>new Promise(res=>{const id=++seq;pending.set(id,res);post({...msg,id})});
 class ActionFormData{
  constructor(){this._title='';this._body='';this._buttons=[]}
  title(t){this._title=String(t??'');return this} titulo(t){return this.title(t)}
  body(b){this._body=String(b??'');return this} corpo(b){return this.body(b)}
  button(text,icon){this._buttons.push({text:String(text??''),icon:icon?String(icon):null});return this}
  botao(text,icon){return this.button(text,icon)}
  show(){return ask({t:'form',form:{kind:'action',title:this._title,body:this._body,buttons:this._buttons}})}
  mostrar(){return this.show()}}
 class MessageFormData{
  constructor(){this._title='';this._body='';this._b1='Sim';this._b2='Não'}
  title(t){this._title=String(t??'');return this} titulo(t){return this.title(t)}
  body(b){this._body=String(b??'');return this} corpo(b){return this.body(b)}
  button1(t){this._b1=String(t??'');return this} botao1(t){return this.button1(t)}
  button2(t){this._b2=String(t??'');return this} botao2(t){return this.button2(t)}
  show(){return ask({t:'form',form:{kind:'message',title:this._title,body:this._body,
   buttons:[{text:this._b1},{text:this._b2}]}})}
  mostrar(){return this.show()}}
 class ModalFormData{
  constructor(){this._title='';this._controls=[]}
  title(t){this._title=String(t??'');return this} titulo(t){return this.title(t)}
  textField(label,placeholder,def){this._controls.push({type:'textField',label:String(label??''),
   placeholder:String(placeholder??''),defaultValue:def??''});return this}
  campo(label,placeholder,def){return this.textField(label,placeholder,def)}
  toggle(label,def){this._controls.push({type:'toggle',label:String(label??''),defaultValue:!!def});return this}
  ligaDesliga(label,def){return this.toggle(label,def)}
  slider(label,min,max,step,def){this._controls.push({type:'slider',label:String(label??''),
   min:+min||0,max:max==null?10:+max,step:step==null?1:+step,
   defaultValue:def==null?(+min||0):+def});return this}
  controle(label,min,max,step,def){return this.slider(label,min,max,step,def)}
  dropdown(label,options,defIdx){this._controls.push({type:'dropdown',label:String(label??''),
   options:(options||[]).map(String),defaultValueIndex:defIdx|0});return this}
  lista(label,options,defIdx){return this.dropdown(label,options,defIdx)}
  show(){return ask({t:'form',form:{kind:'modal',title:this._title,controls:this._controls}})}
  mostrar(){return this.show()}}
 const FormCancelationReason={UserBusy:'UserBusy',UserClosed:'UserClosed'};
 class Player{
  constructor(snap){this.name=snap.name;this.id='jogador';this.location=snap.location;
   this.dimension={id:snap.dimension};this.typeId='minecraft:player'}
  sendMessage(t){post({t:'msg',text:String(t??'')})}
  mandarMensagem(t){return this.sendMessage(t)}
  runCommand(cmd){return ask({t:'cmd',cmd:String(cmd??'')})}
  runCommandAsync(cmd){return this.runCommand(cmd)}
  comando(cmd){return this.runCommand(cmd)}
  darItem(item,n){post({t:'give',item:String(item??''),count:n|0||1})}
  giveItem(item,n){return this.darItem(item,n)}
  get onScreenDisplay(){return{
   setTitle:(t,o)=>post({t:'title',text:String(t??''),subtitle:o&&o.subtitle?String(o.subtitle):''}),
   setActionBar:t=>post({t:'actionbar',text:String(t??'')})}}}
 const mkPlayer=snap=>new Player(snap);
 const subscribe=(type)=>(cb,opts)=>{
  (handlers[type]=handlers[type]||[]).push({cb,opts}); /* filtro {bloco} so chama naquele bloco */
  if(type==='playerInteractWithBlock'&&opts&&(opts.bloco||opts.block||opts.typeId))
   post({t:'handles',blocks:[opts.bloco||opts.block||opts.typeId]});
  return cb};
 const evObj=type=>({subscribe:subscribe(type),
  unsubscribe:cb=>{handlers[type]=(handlers[type]||[]).filter(f=>f.cb!==cb)}});
 /* qualquer evento da Script API pode ser assinado; os que o jogo emite
    chamam o callback, os outros so ficam registrados sem erro. */
 const afterEvents=new Proxy({},{
  get:(t,k)=>typeof k==='string'?(t[k]||(t[k]=evObj(k))):undefined});
 const world={afterEvents,beforeEvents:afterEvents,
  sendMessage:t=>post({t:'msg',text:String(t??'')}),
  getPlayers:()=>[mkPlayer(playerSnap)],
  getDimension:()=>({id:playerSnap.dimension})};
 let tick=0;setInterval(()=>tick++,50);
 const system={get currentTick(){return tick},
  run:cb=>{try{cb()}catch(e){report(e)}},
  runTimeout:(cb,ticks)=>setTimeout(()=>{try{cb()}catch(e){report(e)}},Math.max(0,(ticks|0)*50)),
  runInterval:(cb,ticks)=>setInterval(()=>{try{cb()}catch(e){report(e)}},Math.max(50,(ticks|0)*50)),
  clearRun:id=>{clearTimeout(id);clearInterval(id)}};
 const jogador=()=>mkPlayer(playerSnap);
 const api={
  ActionFormData,MessageFormData,ModalFormData,FormCancelationReason,Player,
  CommandPermissionLevel:{Any:0,GameDirectors:1,Admin:2,Host:3,Owner:4},
  CustomCommandStatus:{Success:0,Failure:1},
  Entity:Player,BlockPermutation:class{},ItemStack:class{},
  FormCancellationReason:FormCancelationReason,world,system,
  get jogador(){return jogador()},get player(){return jogador()},
  formularioAcao:()=>new ActionFormData(),formularioMensagem:()=>new MessageFormData(),
  formularioModal:()=>new ModalFormData(),
  aoUsarBloco:(cb,opts)=>subscribe('playerInteractWithBlock')(cb,opts),
  aoAbrirUI:cb=>subscribe('uiOpen')(cb),
  /* 0.73: botao da UI do jogo (hud/chat/title) com action script.
     aoClicar(cb[,{id}]) recebe {id,event,screen,text,player};
     aoEvento(cb[,'meu_evento'|{event}]) idem. Tambem vale declarar
     function aoClicar(id){} / function aoEvento(event){} no script
     (capturado no fim da execucao, ver __reg) e assinar
     world.afterEvents.<evento>.subscribe(cb). */
  aoClicar:(cb,opts)=>subscribe('formButtonClick')(cb,opts),
  aoEvento:(cb,opts)=>subscribe('aoEvento')(cb,opts),
  __reg:(name,fn)=>{if(typeof fn!=='function')return;
   if(name==='aoClicar')subscribe('aoClicar')(d=>fn(d.id,d));
   else if(name==='aoEvento')subscribe('aoEvento')(d=>fn(d.event,d))},
  aoEnviarForm:cb=>subscribe('formSubmit')(cb),
  mensagem:t=>post({t:'msg',text:String(t??'')}),
  titulo:(t,sub)=>post({t:'title',text:String(t??''),subtitle:sub?String(sub):''}),
  comando:cmd=>ask({t:'cmd',cmd:String(cmd??'')}),
  darItem:(item,n)=>post({t:'give',item:String(item??''),count:n|0||1}),
  abrirUI:nome=>ask({t:'openUI',name:String(nome??'')}),
  fecharUI:()=>post({t:'closeUI'}),
  console:{log:(...a)=>post({t:'msg',text:a.map(String).join(' ')}),
   warn:(...a)=>post({t:'msg',text:a.map(String).join(' ')}),
   error:(...a)=>report(a.map(String).join(' '))}};
 api.__orig={aoClicar:api.aoClicar,aoEvento:api.aoEvento};
 self.onmessage=ev=>{
  const m=ev.data||{};
  if(m.t==='formResult'||m.t==='uiResult'||m.t==='cmdResult'){
   const r=pending.get(m.id);if(r){pending.delete(m.id);r(m.result)}return}
  if(m.t==='event'){
   if(m.data&&m.data.player)playerSnap=m.data.player;
   const data={...m.data,player:mkPlayer(playerSnap),jogador:mkPlayer(playerSnap)};
   if(data.block){const perm={type:{id:data.block.slug},typeId:data.block.typeId};
    data.brokenBlockPermutation=perm;data.blockPermutation=perm;
    data.block={...data.block,typeId:data.block.typeId}}
   for(const h of handlers[m.type]||[]){
    const want=h.opts&&(h.opts.bloco||h.opts.block||h.opts.typeId);
    if(want&&data.block&&String(want).replace(/^minecraft:/,'')!==data.block.slug)continue;
    /* 0.73: filtro por evento/id do botao da UI do jogo */
    const wantEv=typeof h.opts==='string'?h.opts:
     h.opts&&(h.opts.event||h.opts.evento);
    if(wantEv&&data.event!==wantEv)continue;
    const wantId=h.opts&&typeof h.opts==='object'&&(h.opts.id||h.opts.buttonId);
    if(wantId&&data.id!==wantId)continue;
    try{h.cb(data)}catch(e){report(e)}}
   return}
  if(m.t==='run'){
   if(m.player)playerSnap=m.player;
   let code=String(m.code||'');
   code=code.replace(/^\s*import\s+[^;]*?from\s+["']@minecraft\/(server|server-ui)["'];?\s*$/gm,'')
            .replace(/^\s*export\s+(?=(const|let|var|function|class)\s)/gm,'');
   if(/^\s*import\s/m.test(code)){report(new Error('import de arquivo que não está no plugin. Confira se o arquivo importado foi exportado junto no .minipack.'));post({t:'ready'});return}
   try{
    const names=Object.keys(api);
    /* 0.73: function aoClicar(id)/aoEvento(event) declarada no script
       substitui o parametro da API; captura no fim e registra. */
    code+='\n;try{if(typeof aoClicar==="function"&&aoClicar!==__orig.aoClicar)__reg("aoClicar",aoClicar)}catch(e){}'
     +'\n;try{if(typeof aoEvento==="function"&&aoEvento!==__orig.aoEvento)__reg("aoEvento",aoEvento)}catch(e){}';
    const fn=new Function(...names,'window','document','fetch','XMLHttpRequest','WebSocket','importScripts','localStorage','indexedDB','navigator','location','self','globalThis',
     '"use strict";\n'+code);
    fn.call(Object.freeze(Object.create(null)),...names.map(k=>api[k]),
     undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined);
   }catch(e){report(e)}
   post({t:'ready'})}};
}
