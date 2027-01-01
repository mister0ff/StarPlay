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
   Script de pack (0.79 Script V2): scripts/*.js ou ui/*.js rodam na
   thread principal, sincronos, com ActionFormData/MessageFormData/
   ModalFormData (nomes da Script API) + atalhos em portugues, e
   world.beforeEvents que cancela de verdade (ver Script V2 abaixo). */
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
    event}},{type:'label',id,text,x,y}]}. Sem esses arquivos, nada muda.
    0.74: controle com real:true e elemento REAL da tela (joystick, pular,
    hotbar, campo do chat, Jogar...): so a diferenca do padrao (320x180)
    vem no arquivo e mover/redimensionar/esconder/texto muda de verdade. */
 const GAME_SCREENS=['hud','chat','title'];
 let gameUI={hud:[],chat:[],title:[]},gameEls=null;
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
 /* 0.86: actionbar de verdade (igual /title actionbar) + barra de progresso
    ■■■■■■■■■□□ 80% pro script controlar. Reusa o Cmd.title do commands.js
    quando ele ja carregou; senao desenha no #mcactionbar. */
 let actT=null;
 function showActionBar(text,ms){
  const t=String(text??'');
  if(typeof Cmd!=='undefined'&&Cmd.title){Cmd.title('actionbar',t);return t}
  const e=$id('mcactionbar');if(!e)return t;
  e.textContent=t.replace(/§[0-9a-fk-or]/gi,'');e.style.display=t?'block':'none';
  clearTimeout(actT);actT=setTimeout(()=>e.style.display='none',ms||2800);return t}
 function barraProgressoTexto(pct,texto){
  const p=Math.max(0,Math.min(100,Math.round(+pct||0)));
  const cheio=Math.round(p/10);
  return (texto?String(texto)+' ':'')+'■'.repeat(cheio)+'□'.repeat(10-cheio)+' '+p+'%'}
 function showProgressBar(pct,texto){
  return showActionBar(barraProgressoTexto(pct,texto),pct>=100?2800:60000)}
 /* 0.86: preview contorno wireframe no mundo (tipo WorldBuilder): script
    mostra caixa/forma branca transparente, atualiza esticando e some ao
    confirmar/cancelar. Segmentos em coordenada GLOBAL; o motor desenha. */
 const previews=new Map();let previewSeq=0;
 const PV_MAX=6000; /* segmentos, anti-trava */
 function pvSegsBox(de,ate){
  const x0=Math.min(de.x,ate.x),y0=Math.min(de.y,ate.y),z0=Math.min(de.z,ate.z);
  const x1=Math.max(de.x,ate.x)+1,y1=Math.max(de.y,ate.y)+1,z1=Math.max(de.z,ate.z)+1;
  const c=[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],
           [x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]];
  const ar=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
  const segs=ar.map(([a,b])=>[c[a],c[b]]);
  /* grade nas faces (igual caixa de selecao do WorldBuilder), passo 1 */
  const gx=Math.min(24,Math.floor(x1-x0)),gy=Math.min(24,Math.floor(y1-y0)),gz=Math.min(24,Math.floor(z1-z0));
  for(let i=1;i<gx;i++){const x=x0+i*(x1-x0)/gx;
   segs.push([[x,y0,z0],[x,y0,z1]],[[x,y1,z0],[x,y1,z1]],[[x,y0,z0],[x,y1,z0]],[[x,y0,z1],[x,y1,z1]])}
  for(let i=1;i<gy;i++){const y=y0+i*(y1-y0)/gy;
   segs.push([[x0,y,z0],[x1,y,z0]],[[x0,y,z1],[x1,y,z1]],[[x0,y,z0],[x0,y,z1]],[[x1,y,z0],[x1,y,z1]])}
  for(let i=1;i<gz;i++){const z=z0+i*(z1-z0)/gz;
   segs.push([[x0,y0,z],[x1,y0,z]],[[x0,y1,z],[x1,y1,z]],[[x0,y0,z],[x0,y1,z]],[[x1,y0,z],[x1,y1,z]])}
  return segs}
 function pvCircle(cx,cy,cz,rx,rz,segs,n){
  n=n||28;let prev=null;
  for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;
   const p=[cx+Math.cos(a)*rx,cy,cz+Math.sin(a)*rz];
   if(prev)segs.push([prev,p]);prev=p}}
 function pvSegsForma(forma,origem,raios){
  const o=origem||{x:0,y:0,z:0};
  const r=Array.isArray(raios)?raios:[raios,raios,raios];
  const rx=Math.max(.5,Math.min(32,+r[0]||3)),ry=Math.max(.5,Math.min(32,+r[1]||rx)),
        rz=Math.max(.5,Math.min(32,+r[2]||rx));
  const f=String(forma||'').toLowerCase(),segs=[];
  if(f==='esfera'||f==='sphere'||f==='elipsoide'){
   const cy=o.y+ry;
   for(let i=0;i<=6;i++){const t=i/6*Math.PI,rr=Math.sin(t);
    pvCircle(o.x+.5,cy-Math.cos(t)*ry,o.z+.5,rx*rr,rz*rr,segs)}
   for(let i=0;i<6;i++){const a=i/6*Math.PI;let prev=null;
    for(let j=0;j<=28;j++){const t=j/28*Math.PI*2;
     const p=[o.x+.5+Math.cos(a)*Math.sin(t)*rx,cy+Math.cos(t)*ry,
              o.z+.5+Math.sin(a)*Math.sin(t)*rz];
     if(prev)segs.push([prev,p]);prev=p}}}
  else if(f==='cilindro'||f==='cylinder'){
   for(const yy of[o.y,o.y+ry*2])pvCircle(o.x+.5,yy,o.z+.5,rx,rz,segs);
   pvCircle(o.x+.5,o.y+ry,o.z+.5,rx,rz,segs);
   for(let i=0;i<12;i++){const a=i/12*Math.PI*2,x=o.x+.5+Math.cos(a)*rx,z=o.z+.5+Math.sin(a)*rz;
    segs.push([[x,o.y,z],[x,o.y+ry*2,z]])}}
  else if(f==='cone'){
   const apex=[o.x+.5,o.y+ry*2,o.z+.5];
   for(let i=0;i<=4;i++){const t=i/4;pvCircle(o.x+.5,o.y+t*ry*2,o.z+.5,rx*(1-t),rz*(1-t),segs)}
   for(let i=0;i<12;i++){const a=i/12*Math.PI*2;
    segs.push([[o.x+.5+Math.cos(a)*rx,o.y,o.z+.5+Math.sin(a)*rz],apex])}}
  else if(f==='triangulo'||f==='triângulo'||f==='piramide'||f==='pirâmide'||f==='pyramid'){
   const apex=[o.x+.5,o.y+ry*2,o.z+.5];
   const base=[[o.x-rx,o.y,o.z-rz],[o.x+rx+1,o.y,o.z-rz],[o.x+rx+1,o.y,o.z+rz+1],[o.x-rx,o.y,o.z+rz+1]];
   for(let i=0;i<4;i++){segs.push([base[i],base[(i+1)%4]],[base[i],apex])}
   for(let i=1;i<4;i++){const t=i/4,y=o.y+t*ry*2,s=1-t;
    const q=base.map(b=>[apex[0]+(b[0]-apex[0])*s,y,apex[2]+(b[2]-apex[2])*s]);
    for(let j=0;j<4;j++)segs.push([q[j],q[(j+1)%4]])}}
  else if(f==='parede'||f==='wall')
   return pvSegsBox({x:o.x-rx,y:o.y,z:o.z},{x:o.x+rx,y:o.y+ry*2-1,z:o.z});
  else /* cubo/caixa */
   return pvSegsBox({x:o.x-rx,y:o.y,z:o.z-rz},{x:o.x+rx,y:o.y+ry*2-1,z:o.z+rz});
  return segs}
 function pvSegs(opts){
  opts=opts||{};
  if(Array.isArray(opts.segmentos)||Array.isArray(opts.segments))
   return (opts.segmentos||opts.segments).slice(0,PV_MAX);
  if(opts.forma||opts.shape)
   return pvSegsForma(opts.forma||opts.shape,
    opts.origem||opts.origin||opts.centro||opts.center,
    opts.raios||opts.radii||opts.tamanho||opts.size||opts.raio||opts.radius);
  const de=opts.de||opts.from||opts.pos1||{x:0,y:0,z:0};
  const ate=opts.ate||opts.to||opts['até']||opts.pos2||de;
  return pvSegsBox(de,ate)}
 function mostrarPreview(opts){
  const id='pv'+(++previewSeq);
  const pv={id,segs:pvSegs(opts),cor:(opts&&(opts.cor||opts.color))||[1,1,1],
   alpha:opts&&opts.alpha!=null?Math.max(.05,Math.min(1,+opts.alpha)):.9,
   dim:(opts&&opts.dimensao)||(typeof world!=='undefined'&&world&&world.dim)||'overworld'};
  previews.set(id,pv);
  const handle={id,
   atualizar(novos){pv.segs=pvSegs(novos||opts);
    if(novos&&(novos.cor||novos.color))pv.cor=novos.cor||novos.color;return handle},
   update(novos){return handle.atualizar(novos)},
   remover(){previews.delete(id)},remove(){previews.delete(id)},
   esconder(){previews.delete(id)}};
  pv.handle=handle;return handle}
 function limparPreviews(){previews.clear()}
 const previewList=()=>[...previews.values()];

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
   if(containerN&&ctx.pos&&fireBefore('containerOpen',
    {blockCell:ctx.pos,containerType:'container',screen:name})){
    res({canceled:true,values:null});return} /* 0.79: script barrou o container */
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

 /* ---------- 0.79: Script V2 (thread principal, sincrono) ----------
    Script de pack roda na thread principal num escopo Function com a API
    injetada (sem window/document/fetch passados). E o que permite
    world.beforeEvents cancelar de verdade: o motor chama MCUI.before(...)
    antes de quebrar/colocar/interagir/dano/etc. e, se event.cancel=true,
    a acao nao acontece. Forms continuam assincronos por Promise.
    Erro de um script aparece em portugues na tela e nao derruba o jogo
    nem os outros scripts. Limite honesto: loop infinito no script trava
    a thread principal (nao da pra vigiar de fora); script e do dono do
    mundo/pack, igual addon do Minecraft. */
 const scripts=[]; /* {pack,script,tex,handlers:{before,after},timers,commands} */
 const customCommands=new Map(); /* nome -> {cb,sc,description} */
 const simPlayers=new Map(); /* jogador simulado (hook de teste) */
 const playerCache=new Map();
 let tickN=0;setInterval(()=>tickN++,50);
 const memData={dyn:{},scores:{},teams:{},players:{},difficulty:'normal'};
 function scriptData(){
  if(typeof world!=='undefined'&&world){
   const d=world.scriptData=world.scriptData||{dyn:{},scores:{},teams:{},players:{}};
   d.dyn=d.dyn||{};d.scores=d.scores||{};d.teams=d.teams||{};d.players=d.players||{};
   return d}
  return memData}
 function worldEntered(){ /* script pode ter rodado antes do mundo abrir */
  const d=scriptData();
  for(const k of ['dyn','scores','teams','players'])
   for(const key in memData[k])if(!(key in d[k]))d[k][key]=memData[k][key];
  if(memData.difficulty&&memData.difficulty!=='normal')d.difficulty=memData.difficulty;
  memData.dyn={};memData.scores={};memData.teams={};memData.players={};
  emit('playerJoin',{})}
 const errPt=e=>{
  let m=String((e&&e.message)||e||'erro desconhecido');
  m=m.replace(/^ReferenceError: (.+) is not defined$/,'"$1" não existe aqui. Confira o nome (a API tem ActionFormData, MessageFormData, ModalFormData, world, system e jogador).')
     .replace(/^TypeError: (.+) is not a function$/,'"$1" não é uma função aqui. Confira o nome do método.')
     .replace(/^SyntaxError: /,'Erro de sintaxe: ')
     .replace(/^Unexpected identifier '(.+)'$/,'Erro de sintaxe: nome inesperado "$1". Confira se faltou vírgula, parêntese ou aspas antes dele.')
     .replace(/^Unexpected token '(.+)'$/,'Erro de sintaxe: símbolo inesperado "$1".')
     .replace(/^Unexpected end of input$/,'Erro de sintaxe: o script acabou no meio (faltou fechar chave, parêntese ou aspas).')
     .replace(/^Cannot read properties of (undefined|null) \(reading '(.+)'\)$/,'Tentou usar "$2" de algo que não existe (undefined). Confira se o objeto existe antes.')
     .replace(/^(.+) is not a function$/,'"$1" não é uma função aqui. Confira o nome do método.');
  return m};
 function reportScript(sc,e){
  showError(sc?sc.pack:null,(sc?sc.script+': ':'')+errPt(e))}
 addEventListener('unhandledrejection',e=>{if(scripts.length)showError(null,errPt(e.reason))});
 const slugNorm=s=>String(s??'').trim().toLowerCase().replace(/^minecraft:/,'');
 const _ox=()=>typeof world!=='undefined'&&world?(world.ox||0):0;
 const _oz=()=>typeof world!=='undefined'&&world?(world.oz||0):0;
 const toGlobal=(x,y,z)=>({x:x+_ox(),y,z:z+_oz()});
 const toLocalCell=loc=>[Math.floor((+loc.x||0)-_ox()),Math.floor(+loc.y||0),
  Math.floor((+loc.z||0)-_oz())];
 const idOfSlug=s=>typeof ID!=='undefined'?ID[slugNorm(s)]||0:0;
 const slugOfId=id=>{try{return slugOf(id)||''}catch{return ''}};
 class ItemStack{
  constructor(typeId,amount=1){const slug=slugNorm(typeId);
   this.slug=slug;this.typeId='minecraft:'+slug;
   this.amount=Math.max(1,Math.min(9999,amount|0||1))}
  clone(){return new ItemStack(this.typeId,this.amount)}
  /* bloco de verdade (colocavel no mundo) x item (ferramenta, comida...) */
  get isBlock(){const id=idOfSlug(this.slug);
   return !!id&&!(typeof isItem==='function'&&isItem(id))}
  get ehBloco(){return this.isBlock}
  get nameTag(){return this._nameTag||''} set nameTag(v){this._nameTag=String(v??'')}}
 const mkStack=(id,n)=>id?new ItemStack('minecraft:'+slugOfId(id),n||1):undefined;
 const stackFromItem=it=>{
  if(it instanceof ItemStack)return it;
  if(typeof it==='string')return new ItemStack(it,1);
  if(it&&typeof it==='object'&&it.typeId)return new ItemStack(it.typeId,it.amount||1);
  return null};
 function mkBlock(cell,id){
  const slug=(id===undefined?(typeof get==='function'?slugOfId(get(cell[0],cell[1],cell[2])):'air')
   :(id?slugOfId(id):'air'))||'air'; /* 0.86: ar e 'air', nunca slug vazio (undo) */
  const location=toGlobal(cell[0]|0,cell[1]|0,cell[2]|0); /* coordenada do mundo */
  const perm={type:{id:slug},typeId:'minecraft:'+slug};
  return {typeId:'minecraft:'+slug,slug,location,permutation:perm,
   type:{id:slug},dimension:{id:(typeof world!=='undefined'&&world&&world.dim)||'overworld'},
   isAir:slug==='air'}}
 const heldStack=()=>{try{const id=heldId();return id?mkStack(id,inv[sel]?inv[sel].n:1):undefined}catch{return undefined}};
 function playerRecord(name){
  const d=scriptData();
  return d.players[name]=d.players[name]||{tags:[],dyn:{},team:null,mode:null,hp:20}}
 function addToInv(arr,id,n){
  const M=typeof maxS==='function'?maxS(id):64;let left=n;
  for(const s of arr)if(s&&s.id===id&&s.n<M&&!s.e&&!s.d){
   const k=Math.min(left,M-s.n);s.n+=k;left-=k;if(!left)break}
  for(let i=0;i<arr.length&&left>0;i++)if(!arr[i]){
   const k=Math.min(left,M);arr[i]={id,n:k};left-=k}
  return left}
 const MODE_PT={survival:'survival',sobrevivencia:'survival','sobrevivência':'survival',
  creative:'creative',criativo:'creative',adventure:'adventure',aventura:'adventure',
  spectator:'spectator',espectador:'spectator',s:'survival',c:'creative',a:'adventure',sp:'spectator'};
 class Entity{
  constructor(mob){this._mob=mob;this.typeId='minecraft:'+(mob.type||'entity');
   this.slug=mob.type||'entity';this.id=String(mob.mid??mob.id??'entity')}
  get location(){const p=this._mob.pos||[0,0,0];return toGlobal(p[0],p[1],p[2])}
  get dimension(){return{id:(typeof world!=='undefined'&&world&&world.dim)||'overworld'}}
  get health(){return Math.max(0,this._mob.hp??0)}
  set health(v){const n=Math.max(0,+v||0);
   if(n<=0)this.kill();else this._mob.hp=n}
  get nameTag(){return this._mob.name||''}
  set nameTag(v){this._mob.name=String(v??'')||null}
  teleport(loc){if(!loc)return false;
   this._mob.pos=[(+loc.x||0)-_ox(),+loc.y||0,(+loc.z||0)-_oz()];
   this._mob.vel=[0,0,0];return true}
  kill(){const m=this._mob;if(!(m.hp>0))return false;m._forceKill=true;
   try{if(typeof damageMob==='function'&&damageMob(m,99999,m.pos,0,0,{kind:'script'}))
    try{loot(m.type,m.pos,0,false,m)}catch{}}finally{m._forceKill=false}
   return true}
  getComponent(name){
   if(slugNorm(name)==='health')return{currentValue:this.health,
    effectiveMax:(typeof MOBS!=='undefined'&&MOBS[this.slug]&&MOBS[this.slug].hp)||20,
    setCurrentValue:v=>{this.health=v}};
   return undefined}}
 class Player{
  constructor(kind,key,name){this._kind=kind;this._key=key;this._name=name;
   this.typeId='minecraft:player';this.slug='player'}
  get name(){if(this._kind==='local')
    return (typeof profile!=='undefined'&&profile.nick)||'Jogador';
   if(this._kind==='remote'){const p=typeof Net!=='undefined'&&Net.players.get(this._key);
    return (p&&p.info.name)||this._name||'Jogador'}
   return this._name}
  get isLocal(){return this._kind==='local'} /* 0.126: script nao processa remoto */
  get local(){return this._kind==='local'}
  get id(){return this._kind==='local'
   ?String((typeof profile!=='undefined'&&profile.code)||'jogador'):String(this._key)}
  get _sim(){return simPlayers.get(this._key)}
  get location(){
   if(this._kind==='local')return toGlobal(me.pos[0],me.pos[1],me.pos[2]);
   if(this._kind==='sim'){const s=this._sim;return s?{x:s.pos[0],y:s.pos[1],z:s.pos[2]}:{x:0,y:0,z:0}}
   const p=typeof Net!=='undefined'&&Net.players.get(this._key);
   if(p){const q=p.goal||p.pos;return{x:q[0],y:q[1],z:q[2]}} /* goal ja e global */
   return{x:0,y:0,z:0}}
  get dimension(){
   if(this._kind==='sim')return{id:(this._sim&&this._sim.dim)||'overworld'};
   if(this._kind==='remote'){const p=typeof Net!=='undefined'&&Net.players.get(this._key);
    return{id:(p&&p.dim)||'overworld'}}
   return{id:(typeof world!=='undefined'&&world&&world.dim)||'overworld'}}
  get health(){
   if(this._kind==='local')return Math.max(0,me.hp);
   if(this._kind==='sim')return Math.max(0,(this._sim&&this._sim.hp)??20);
   const p=typeof Net!=='undefined'&&Net.players.get(this._key);
   return p&&p.dead?0:(playerRecord(this.name).hp??20)}
  set health(v){const n=Math.max(0,Math.min(20,+v||0));
   if(this._kind==='local'){me.hp=n;try{renderStats()}catch{}
    if(n<=0&&typeof die==='function')die()}
   else if(this._kind==='sim'){const s=this._sim;if(s){s.hp=n;
    if(n<=0)this.kill()}}
   else playerRecord(this.name).hp=n}
  heal(n=1){this.health=Math.min(20,this.health+(+n||0));return this.health}
  curar(n){return this.heal(n)}
  teleport(loc){if(!loc)return false;
   const x=+loc.x||0,y=+loc.y||0,z=+loc.z||0;
   if(this._kind==='local'){
    if(typeof tpTo==='function'&&typeof world!=='undefined'&&world)tpTo([x,y,z]);
    else{me.pos=[x-_ox(),y,z-_oz()];me.vel=[0,0,0]}
    return true}
   if(this._kind==='sim'){const s=this._sim;if(s)s.pos=[x,y,z];return !!s}
   return false /* outro jogador: so no aparelho dele (script roda la tambem) */}
  getGameMode(){
   if(this._kind==='local'){
    if(me.spec)return'spectator';if(me.adv)return'adventure';
    return (typeof surv==='function'&&surv())?'survival':'creative'}
   if(this._kind==='sim')return (this._sim&&this._sim.mode)||'survival';
   const p=typeof Net!=='undefined'&&Net.players.get(this._key);
   if(p&&(p.flags&4))return'spectator';
   return playerRecord(this.name).mode||'survival'}
  setGameMode(mode){
   const m=MODE_PT[String(mode??'').trim().toLowerCase()];
   if(!m)throw new Error('Modo de jogo desconhecido: '+mode+
    ' (use survival, creative, adventure, spectator ou sobrevivência, criativo, aventura, espectador)');
   playerRecord(this.name).mode=m;
   if(this._kind==='local'){
    if(m==='spectator')setSpec(true);
    else if(m==='adventure')setAdv(true);
    else if(m==='creative')setMode(true);
    else setMode(false);
    return true}
   if(this._kind==='sim'){const s=this._sim;if(s)s.mode=m;return !!s}
   return false}
  getComponent(name){
   const k=slugNorm(name);
   if(k==='health')return{currentValue:this.health,effectiveMax:20,defaultValue:20,
    setCurrentValue:v=>{this.health=v}};
   if(k==='inventory')return{container:this._container(),inventorySize:36};
   return undefined}
  _invArr(){
   if(this._kind==='local')return inv;
   if(this._kind==='sim'){const s=this._sim;
    if(s){s.inv=s.inv||Array(36).fill(null);return s.inv}}
   return null}
  _container(){const self=this;return{
   size:36,
   addItem(item){const st=stackFromItem(item);
    if(!st)throw new Error('addItem precisa de um ItemStack (ex.: new ItemStack("minecraft:iron_ingot", 4))');
    const id=idOfSlug(st.slug);
    if(!id)throw new Error('Item desconhecido no script: '+st.typeId);
    const arr=self._invArr();if(!arr)return st; /* remoto: nao mexe daqui */
    let left;
    if(self._kind==='local'){left=addItem(id,st.amount);
     if(left>0)try{dropItem(id,left,[me.pos[0],me.pos[1]+1.2,me.pos[2]],null,-2,null)}catch{}
     try{renderHotbar()}catch{}}
    else left=addToInv(arr,id,st.amount);
    return left>0?new ItemStack(st.typeId,left):undefined},
   clearAll(){const arr=self._invArr();if(!arr)return false;
    arr.fill(null);if(self._kind==='local')try{renderHotbar()}catch{}return true},
   getItem(i){const arr=self._invArr();const s=arr&&arr[i|0];
    return s?mkStack(s.id,s.n):undefined},
   setItem(i,item){const arr=self._invArr();if(!arr)return false;
    if(item==null){arr[i|0]=null}
    else{const st=stackFromItem(item);const id=st&&idOfSlug(st.slug);
     if(!id)throw new Error('Item desconhecido no script: '+(st&&st.typeId));
     arr[i|0]={id,n:st.amount}}
    if(self._kind==='local')try{renderHotbar()}catch{}return true}}}
  darItem(item,n){const st=stackFromItem(item);
   if(!st)return false;if(n!=null)st.amount=Math.max(1,n|0||1);
   return this._container().addItem(st)===undefined}
  giveItem(item,n){return this.darItem(item,n)}
  tirarItem(item,n=1){const st=stackFromItem(item);if(!st)return 0;
   const id=idOfSlug(st.slug),arr=this._invArr();if(!arr||!id)return 0;
   let left=Math.max(1,n|0||1),removed=0;
   for(let i=0;i<arr.length&&left>0;i++){const s=arr[i];
    if(s&&s.id===id){const k=Math.min(left,s.n);s.n-=k;left-=k;removed+=k;
     if(s.n<=0)arr[i]=null}}
   if(this._kind==='local')try{renderHotbar()}catch{}
   return removed}
  limparInventario(){return this._container().clearAll()}
  addTag(tag){const r=playerRecord(this.name);tag=String(tag);
   if(!r.tags.includes(tag))r.tags.push(tag);return true}
  removeTag(tag){const r=playerRecord(this.name);
   r.tags=r.tags.filter(t=>t!==String(tag));return true}
  hasTag(tag){return playerRecord(this.name).tags.includes(String(tag))}
  getTags(){return playerRecord(this.name).tags.slice()}
  getDynamicProperty(k){return playerRecord(this.name).dyn[String(k)]}
  setDynamicProperty(k,v){const r=playerRecord(this.name);
   if(v===undefined)delete r.dyn[String(k)];else r.dyn[String(k)]=v}
  get time(){const nome=playerRecord(this.name).team;
   return nome?teamObj(nome):null}
  get team(){return this.time}
  sendMessage(t){const msg=String(t??'');
   try{if(this._kind==='local')chat(msg);
    else chat('§7['+this.name+'] §f'+msg)}catch{try{toast(msg.slice(0,120))}catch{}}}
  mandarMensagem(t){return this.sendMessage(t)}
  runCommand(cmd){
   const text=String(cmd??'').trim();
   if(runCustomCommand(text,this))return{successCount:1};
   if(this._kind!=='local')return{successCount:0};
   try{if(typeof runCmd==='function')runCmd(text.startsWith('/')?text:'/'+text)}
   catch(e){return{successCount:0}}
   return{successCount:1}}
  runCommandAsync(cmd){return Promise.resolve(this.runCommand(cmd))}
  comando(cmd){return this.runCommand(cmd)}
  kill(){
   if(this._kind==='local'){if(me.hp<=0)return false;
    if(typeof die==='function')die();return true}
   if(this._kind==='sim'){const s=this._sim;if(!s||s.dead)return false;
    s.hp=0;s.dead=true;
    emit('entityDie',{entity:this,player:this,damageSource:{cause:'script',damagingEntity:null}});
    emit('playerDie',{player:this,damageSource:{cause:'script',damagingEntity:null}});
    return true}
   return false}
  respawn(){
   if(this._kind==='local'){if(typeof respawn==='function')respawn();
    try{go(null)}catch{}return true}
   if(this._kind==='sim'){const s=this._sim;if(!s)return false;
    s.dead=false;s.hp=20;
    emit('playerRespawn',{player:this});emit('playerSpawn',{player:this});
    return true}
   return false}
  /* agachado + item da offhand (marcador construtor / minigame) */
  get isSneaking(){
   if(this._kind==='local')return typeof held!=='undefined'&&!!held.sneak;
   if(this._kind==='sim')return !!(this._sim&&this._sim.sneak);
   const p=typeof Net!=='undefined'&&Net.players.get(this._key);
   return !!(p&&p.sneak)}
  get agachado(){return this.isSneaking}
  get offhandItem(){
   if(this._kind==='local')
    return typeof off!=='undefined'&&off[0]?mkStack(off[0].id,off[0].n):undefined;
   if(this._kind==='sim'){const s=this._sim;
    return s&&s.off?mkStack(s.off.id,s.off.n):undefined}
   const p=typeof Net!=='undefined'&&Net.players.get(this._key);
   return p&&p.item2?mkStack(p.item2,1):undefined}
  get itemOffhand(){return this.offhandItem}
  get heldItem(){
   if(this._kind==='local')return heldStack();
   if(this._kind==='sim'){const s=this._sim;
    return s&&s.held?mkStack(s.held.id,s.held.n):undefined}
   const p=typeof Net!=='undefined'&&Net.players.get(this._key);
   return p&&p.item?mkStack(p.item,1):undefined}
  get itemNaMao(){return this.heldItem}
  /* 0.86: mira/rotacao pro preview esticar com a posicao e a mira */
  getRotation(){
   if(this._kind==='local')
    return{x:-me.pitch*180/Math.PI,y:me.yaw*180/Math.PI};
   if(this._kind==='remote'){const p=typeof Net!=='undefined'&&Net.players.get(this._key);
    if(p)return{x:-(p.gpitch??p.pitch??0)*180/Math.PI,
     y:(p.gyaw??p.yaw??0)*180/Math.PI}}
   return{x:0,y:0}}
  get rotacao(){return this.getRotation()}
  getBlockFromViewDirection(maxDist){
   if(typeof raycast!=='function')return undefined;
   let _eye,_dir;
   if(this._kind==='local'){_eye=eye();_dir=dirOf(me.yaw,me.pitch)}
   else if(this._kind==='remote'){const p=typeof Net!=='undefined'&&Net.players.get(this._key);
    if(!p)return undefined;const q=p.goal||p.pos;
    _eye=[q[0]-(typeof world!=='undefined'&&world?(world.ox||0):0),q[1]+1.62,
     q[2]-(typeof world!=='undefined'&&world?(world.oz||0):0)];
    _dir=dirOf(p.gyaw??p.yaw??0,p.gpitch??p.pitch??0)}
   else return undefined;
   const r=raycast(_eye,_dir,
    Math.max(1,Math.min(64,+maxDist||32)));
   if(!r)return undefined;
   return{block:mkBlock(r.hit,r.id),
    faceLocation:toGlobal(r.prev[0],r.prev[1],r.prev[2])}}
  blocoNaMira(maxDist){return this.getBlockFromViewDirection(maxDist)}
  mostrarActionBar(t){return this.actionbar(t)}
  actionbar(t){if(this._kind==='remote')return; /* 0.126: nao vaza na tela do outro */
   return showActionBar(t)}
  barraProgresso(pct,texto){if(this._kind==='remote')return;
   return showProgressBar(pct,texto)}
  mostrarPreview(opts){return mostrarPreview(opts)}
  get onScreenDisplay(){return{
   setTitle:(t,o)=>showTitle(String(t??''),o&&o.subtitle?String(o.subtitle):''),
   setActionBar:t=>showActionBar(String(t??'')),
   updateSubtitle:t=>showTitle('',String(t??''))}}}
 function cachedPlayer(kind,key,name){
  const ck=kind+':'+key;
  if(!playerCache.has(ck))playerCache.set(ck,new Player(kind,key,name));
  const p=playerCache.get(ck);if(name)p._name=name;return p}
 const localPlayer=()=>cachedPlayer('local','local',
  (typeof profile!=='undefined'&&profile.nick)||'Jogador');
 const remotePlayer=(code,name)=>cachedPlayer('remote',String(code),name);
 const simPlayerObj=name=>cachedPlayer('sim',String(name),String(name));
 function playerByName(name){
  name=String(name??'');
  if(name===localPlayer().name)return localPlayer();
  if(simPlayers.has(name))return simPlayerObj(name);
  if(typeof Net!=='undefined')for(const p of Net.players.values())
   if(p.info.name===name)return remotePlayer(p.info.id,name);
  return null}
 function allPlayers(){
  const out=[localPlayer()];
  if(typeof Net!=='undefined')for(const p of Net.players.values())
   out.push(remotePlayer(p.info.id,p.info.name));
  for(const name of simPlayers.keys())out.push(simPlayerObj(name));
  return out}
 function teamObj(nome){
  const d=scriptData();
  const t=d.teams[nome]=d.teams[nome]||{nome,cor:'#ffffff',members:[]};
  t.members=t.members||[];
  return{nome,name:nome,cor:t.cor,color:t.cor,
   get players(){return t.members.map(n=>playerByName(n)).filter(Boolean)},
   get jogadores(){return this.players},
   addPlayer(p){const pl=p instanceof Player?p:playerByName(p);
    if(!pl)return false;
    const old=playerRecord(pl.name).team;
    if(old&&old!==nome&&d.teams[old])
     d.teams[old].members=(d.teams[old].members||[]).filter(n=>n!==pl.name);
    if(!t.members.includes(pl.name))t.members.push(pl.name);
    playerRecord(pl.name).team=nome;return true},
   removePlayer(p){const pl=p instanceof Player?p:playerByName(p);
    if(!pl)return false;
    t.members=t.members.filter(n=>n!==pl.name);
    if(playerRecord(pl.name).team===nome)playerRecord(pl.name).team=null;
    return true},
   hasPlayer(p){const pl=p instanceof Player?p:playerByName(p);
    return !!pl&&t.members.includes(pl.name)}}}
 function objectiveObj(id){
  const d=scriptData();const o=d.scores[id];if(!o)return undefined;
  o.scores=o.scores||{};
  const nameOf=p=>p instanceof Player?p.name:String(p??'');
  return{id,displayName:o.name||id,nome:o.name||id,
   getScore(p){return o.scores[nameOf(p)]??0},
   setScore(p,n){o.scores[nameOf(p)]=n|0;return o.scores[nameOf(p)]},
   addScore(p,n){const k=nameOf(p);o.scores[k]=(o.scores[k]||0)+(n|0);
    return o.scores[k]},
   removeScore(p){delete o.scores[nameOf(p)]}}}
 /* ---- eventos ---- */
 const EV_ALIAS={playerInteractBlock:'playerInteractWithBlock',
  playerInteract:'playerInteractWithBlock'};
 const normType=t=>EV_ALIAS[t]||t;
 function enrich(data,type){
  const d={...(data||{})};
  if(d.blockCell){d.block=mkBlock(d.blockCell,d.blockId);
   delete d.blockCell;delete d.blockId}
  else if(d.block&&d.block.location&&!d.block.permutation)
   d.block=mkBlock([d.block.location.x,d.block.location.y,d.block.location.z],
    d.block.slug?idOfSlug(d.block.slug):undefined);
  if(d.block){d.brokenBlockPermutation=d.block.permutation;
   d.blockPermutation=d.block.permutation;
   d.permutationBeingPlaced=d.block.permutation}
  if(d.itemStack===undefined&&d.itemId)d.itemStack=mkStack(d.itemId,d.itemCount||1);
  delete d.itemId;delete d.itemCount;
  if(d.entityMob){d.entity=new Entity(d.entityMob);delete d.entityMob}
  if(!d.player)d.player=d.entity instanceof Player?d.entity:localPlayer();
  d.jogador=d.player;
  if(d.entity===undefined&&(type==='entityHurt'||type==='entityDie'))
   d.entity=d.player;
  if(d.hurtEntity===undefined&&d.entity)d.hurtEntity=d.entity;
  if(d.location&&typeof d.location.x==='number')
   d.location=toGlobal(d.location.x,d.location.y,d.location.z);
  if(d.message!==undefined){d.mensagem=d.message;if(d.text===undefined)d.text=d.message}
  return d}
 function matchFilter(opts,ev){
  if(!opts)return true;
  const wantBlock=typeof opts==='object'&&(opts.bloco||opts.block||opts.typeId);
  if(wantBlock&&(!ev.block||slugNorm(wantBlock)!==ev.block.slug))return false;
  const wantEv=typeof opts==='string'?opts:
   (typeof opts==='object'&&(opts.event||opts.evento));
  if(wantEv&&ev.event!==wantEv)return false;
  const wantId=typeof opts==='object'&&(opts.id||opts.buttonId);
  if(wantId&&ev.id!==wantId)return false;
  const wantItem=typeof opts==='object'&&opts.item;
  if(wantItem&&(!ev.itemStack||slugNorm(wantItem)!==ev.itemStack.slug))return false;
  return true}
 function fire(kind,type,data){
  type=normType(String(type));
  if(!scripts.length)return false;
  let any=false;
  for(const sc of scripts)if((sc.handlers[kind][type]||[]).length){any=true;break}
  if(!any)return false;
  const ev=enrich(data,type);ev.type=type;ev.cancel=false;
  ev.cancelar=()=>{ev.cancel=true};
  for(const sc of scripts.slice())
   for(const h of (sc.handlers[kind][type]||[]).slice()){
    if(!matchFilter(h.opts,ev))continue;
    try{h.cb(ev)}catch(e){reportScript(sc,e)}}
  return !!ev.cancel}
 const fireBefore=(t,d)=>fire('before',t,d);
 function emit(type,data){fire('after',type,data)}
 function subscribe(sc,kind,type){
  type=normType(String(type));
  return(cb,opts)=>{
   if(typeof cb!=='function')return cb;
   (sc.handlers[kind][type]=sc.handlers[kind][type]||[]).push({cb,opts});
   if(type==='playerInteractWithBlock'&&opts&&(opts.bloco||opts.block||opts.typeId))
    handledBlocks.add(slugNorm(opts.bloco||opts.block||opts.typeId));
   return cb}}
 function evObj(sc,kind,type){return{subscribe:subscribe(sc,kind,type),
  unsubscribe:cb=>{sc.handlers[kind][type]=
   (sc.handlers[kind][type]||[]).filter(h=>h.cb!==cb)}}}
 function eventsProxy(sc,kind){
  return new Proxy({},{get:(t,k)=>typeof k==='string'
   ?(t[k]||(t[k]=evObj(sc,kind,k))):undefined})}
 function runCustomCommand(text,player){
  const m=String(text??'').trim().replace(/^\//,'');
  if(!m)return false;
  const parts=m.split(/\s+/),name=parts[0].toLowerCase();
  const cmd=customCommands.get(name);
  if(!cmd)return false;
  const pl=player instanceof Player?player:localPlayer();
  const args=parts.slice(1);
  try{cmd.cb({player:pl,jogador:pl,args,argumentos:args,
   command:name,comando:name,source:pl})}catch(e){reportScript(cmd.sc,e)}
  return true}
 /* ---- forms (Promise, igual antes) ---- */
 class ActionFormData{
  constructor(){this._title='';this._body='';this._buttons=[]}
  title(t){this._title=String(t??'');return this} titulo(t){return this.title(t)}
  body(b){this._body=String(b??'');return this} corpo(b){return this.body(b)}
  button(text,icon){this._buttons.push({text:String(text??''),
   icon:icon?String(icon):null});return this}
  botao(text,icon){return this.button(text,icon)}
  show(){return showForm({kind:'action',title:this._title,body:this._body,
   buttons:this._buttons})}
  mostrar(){return this.show()}}
 class MessageFormData{
  constructor(){this._title='';this._body='';this._b1='Sim';this._b2='Não'}
  title(t){this._title=String(t??'');return this} titulo(t){return this.title(t)}
  body(b){this._body=String(b??'');return this} corpo(b){return this.body(b)}
  button1(t){this._b1=String(t??'');return this} botao1(t){return this.button1(t)}
  button2(t){this._b2=String(t??'');return this} botao2(t){return this.button2(t)}
  show(){return showForm({kind:'message',title:this._title,body:this._body,
   buttons:[{text:this._b1},{text:this._b2}]})}
  mostrar(){return this.show()}}
 class ModalFormData{
  constructor(){this._title='';this._controls=[]}
  title(t){this._title=String(t??'');return this} titulo(t){return this.title(t)}
  textField(label,placeholder,def){
   const d=def&&typeof def==='object'?def.defaultValue:def;
   this._controls.push({type:'textField',label:String(label??''),
    placeholder:String(placeholder??''),defaultValue:d??''});return this}
  campo(label,placeholder,def){return this.textField(label,placeholder,def)}
  toggle(label,def){const d=def&&typeof def==='object'?def.defaultValue:def;
   this._controls.push({type:'toggle',label:String(label??''),
    defaultValue:!!d});return this}
  ligaDesliga(label,def){return this.toggle(label,def)}
  slider(label,min,max,step,def){
   const d=def&&typeof def==='object'?def.defaultValue:def;
   this._controls.push({type:'slider',label:String(label??''),
    min:+min||0,max:max==null?10:+max,step:step==null?1:+step,
    defaultValue:d==null?(+min||0):+d});return this}
  controle(label,min,max,step,def){return this.slider(label,min,max,step,def)}
  dropdown(label,options,defIdx){
   const d=defIdx&&typeof defIdx==='object'?defIdx.defaultValueIndex:defIdx;
   this._controls.push({type:'dropdown',label:String(label??''),
    options:(options||[]).map(String),defaultValueIndex:d|0});return this}
  lista(label,options,defIdx){return this.dropdown(label,options,defIdx)}
  show(){return showForm({kind:'modal',title:this._title,
   controls:this._controls})}
  mostrar(){return this.show()}}
 /* ---- dimensao / mundo / sistema por script ---- */
 function dimensionObj(id){
  const dim=slugNorm(id||'overworld')||'overworld';
  const isCur=()=>typeof world!=='undefined'&&world&&world.dim===dim;
  return{id:dim,
   getBlock(loc){
    const cell=toLocalCell(loc);
    if(isCur()){/* 0.126: fora da janela, le o edit guardado (nao ar falso) */
     if(typeof inb==='function'&&!inb(cell[0],cell[1],cell[2])&&
        typeof world!=='undefined'&&world&&world.inf&&world.edits){
      const gx=Math.floor(loc.x),gz=Math.floor(loc.z);
      return mkBlock(cell,world.edits.get(gx+','+cell[1]+','+gz)||0)}
     return mkBlock(cell)}
    const st=typeof world!=='undefined'&&world&&world.dims&&world.dims[dim];
    if(!st)return mkBlock(cell,0);
    let bid=0;const gx=Math.floor(loc.x),y=Math.floor(loc.y),gz=Math.floor(loc.z);
    if(world.inf)bid=st.edits?st.edits.get(gx+','+y+','+gz)||0:0;
    else if(st.blocks&&typeof idx==='function'&&typeof inb==='function'&&inb(gx,y,gz))
     bid=st.blocks[idx(gx,y,gz)];
    return mkBlock(cell,bid)},
   setBlockType(loc,typeId){
    const slug=slugNorm(typeId);
    const bid=slug==='air'?0:idOfSlug(slug);
    if(slug!=='air'&&!bid)throw new Error('Bloco desconhecido no script: '+typeId);
    const gx=Math.floor(loc.x),y=Math.floor(loc.y),gz=Math.floor(loc.z);
    const cell=toLocalCell(loc),x=cell[0],z=cell[2];
    if(isCur()){if(typeof editBulk==='function')editBulk(x,y,z,bid);else if(typeof edit==='function')edit(x,y,z,bid)} /* 0.126: lote, sem corte 20/s do convidado */
    else{const st=typeof world!=='undefined'&&world&&world.dims&&world.dims[dim];
     if(st){if(world.inf){st.edits=st.edits||new Map();
       if(bid)st.edits.set(gx+','+y+','+gz,bid);else st.edits.delete(gx+','+y+','+gz)}
      else if(st.blocks&&typeof idx==='function'&&typeof inb==='function'&&inb(gx,y,gz))
       st.blocks[idx(gx,y,gz)]=bid;
      try{if(world.host&&typeof Net!=='undefined')
       Net.broadcast({t:'sets',l:[gx,y,gz,bid],dim})}catch{}}}
    return mkBlock(cell,bid)},
   spawnEntity(typeId,loc){
    if(!isCur())throw new Error('spawnEntity só na dimensão atual ('+
     ((typeof world!=='undefined'&&world&&world.dim)||'overworld')+') por enquanto');
    const type=slugNorm(typeId);
    const m=typeof spawnMobAt==='function'
     ?spawnMobAt(type,[(+loc.x||0)-_ox(),+loc.y||0,(+loc.z||0)-_oz()]):null;
    if(!m)throw new Error('Mob desconhecido no script: '+typeId);
    return new Entity(m)},
   getEntities(){
    const out=allPlayers();
    if(isCur()&&typeof mobs!=='undefined')
     for(const m of mobs)if(m.hp>0)out.push(new Entity(m));
    return out},
   getPlayers(){return allPlayers().filter(p=>p.dimension.id===dim)},
   runCommand(cmd){
    const text=String(cmd??'').trim();
    if(runCustomCommand(text,localPlayer()))return{successCount:1};
    try{if(typeof runCmd==='function')runCmd(text.startsWith('/')?text:'/'+text)}
    catch{return{successCount:0}}
    return{successCount:1}}}}

 /* Live Interactive: ponte (bridge) externa. Script de pack e isolado
    (sem fetch/WebSocket); quem conecta e o MOTOR, a pedido do script
    via live.conectar(url). Evento da live vira world.afterEvents.liveEvent
    {tipo,user,texto,presente,quantidade,moedas}; status vira liveStatus. */
 const liveBridge={ws:null,url:'',status:'desconectado',
  conectar(url){
   url=String(url??'').trim();
   if(!/^wss?:\/\//.test(url))throw new Error('Endereco da bridge invalido: use ws://IP:porta (ex.: ws://192.168.0.10:8765)');
   this.desconectar(true);this.url=url;this.status='conectando';
   emit('liveStatus',{status:this.status,url});
   let ws;try{ws=new WebSocket(url)}catch(e){this.status='erro';
    emit('liveStatus',{status:'erro',url,erro:String(e&&e.message||e)});return false}
   this.ws=ws;
   ws.onopen=()=>{if(this.ws!==ws)return;this.status='conectado';
    try{ws.send(JSON.stringify({tipo:'hello',jogo:'Star Block'}))}catch{}
    emit('liveStatus',{status:'conectado',url})};
   ws.onmessage=ev=>{if(this.ws!==ws)return;let d;
    try{d=JSON.parse(ev.data)}catch{return}
    if(!d||typeof d!=='object')return;
    const tipo=String(d.tipo||d.type||'').toLowerCase();
    if(tipo==='ping'){try{ws.send(JSON.stringify({tipo:'pong'}))}catch{}return}
    emit('liveEvent',{tipo,user:String(d.user||d.usuario||d.nome||''),
     texto:String(d.texto||d.text||d.comentario||''),
     presente:String(d.presente||d.gift||''),quantidade:+d.quantidade||+d.count||1,
     moedas:+d.moedas||+d.coins||0,bruto:d})};
   ws.onerror=()=>{if(this.ws!==ws)return;this.status='erro';
    emit('liveStatus',{status:'erro',url})};
   ws.onclose=()=>{if(this.ws!==ws)return;this.ws=null;
    if(this.status!=='desconectado'){this.status='desconectado';
     emit('liveStatus',{status:'desconectado',url})}};
   return true},
  /* 0.127: direto do celular, SEM PC/bridge. Twitch = IRC anonimo
     (chat/comandos; follow/sub nao vem no anonimo). TikTok = WebSocket
     EulerStream (chave gratuita colada 1x no celular; TikTok exige
     assinatura, nao da so com @ sem servico). */
  conectarDireto(plataforma,usuario,chave){
   plataforma=String(plataforma??'').toLowerCase();
   usuario=String(usuario??'').trim().replace(/^@/,'').toLowerCase();
   chave=String(chave??'').trim();
   if(!usuario)throw new Error('Escreve seu usuario da live primeiro.');
   this.desconectar(true);this.status='conectando';
   const url=plataforma.startsWith('twitch')
    ?'wss://irc-ws.chat.twitch.tv:443'
    :'wss://ws.eulerstream.com?uniqueId='+encodeURIComponent(usuario)+
     (chave?'&apiKey='+encodeURIComponent(chave):'');
   this.url=url;emit('liveStatus',{status:'conectando',url:plataforma+':'+usuario});
   let ws;try{ws=new WebSocket(url)}catch(e){this.status='erro';
    emit('liveStatus',{status:'erro',url:plataforma,erro:String(e&&e.message||e)});return false}
   this.ws=ws;
   const ev=(tipo,user,texto,extra)=>emit('liveEvent',Object.assign(
    {tipo,user:String(user||''),texto:String(texto||''),presente:'',
     quantidade:1,moedas:0},extra||{}));
   if(plataforma.startsWith('twitch')){
    ws.onopen=()=>{if(this.ws!==ws)return;
     ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
     ws.send('PASS SCHMOOPIIE');
     ws.send('NICK justinfan'+(10000+Math.floor(Math.random()*89999)));
     ws.send('JOIN #'+usuario)};
    ws.onmessage=m=>{if(this.ws!==ws)return;
     for(const line of String(m.data).split('\r\n')){
      if(!line)continue;
      if(line.startsWith('PING')){try{ws.send('PONG :tmi.twitch.tv')}catch{}continue}
      if(line.includes(' 366 ')||line.includes(' JOIN #')){
       if(this.status!=='conectado'){this.status='conectado';
        emit('liveStatus',{status:'conectado',url:'twitch:'+usuario})}continue}
      const tags={};let rest=line;
      if(rest.startsWith('@')){const sp=rest.indexOf(' ');
       rest.slice(1,sp).split(';').forEach(kv=>{const i=kv.indexOf('=');
        tags[kv.slice(0,i)]=kv.slice(i+1)});rest=rest.slice(sp+1)}
      const mm=rest.match(/^:([^! ]+)![^ ]+ (PRIVMSG|USERNOTICE) #[^ ]+(?: :(.*))?$/);
      if(!mm)continue;
      const quem=tags['display-name']||mm[1];
      if(mm[2]==='PRIVMSG')ev('comment',quem,mm[3]||'');
      else{const id=tags['msg-id']||'';
       if(/sub|gift|raid/.test(id))ev('gift',quem,mm[3]||'',
        {presente:id==='raid'?'Raid':'Sub'});}}};
   }else{
    if(!chave){this.status='erro';this.ws=null;
     emit('liveStatus',{status:'erro',url:'tiktok',
      erro:'TikTok direto precisa da chave gratuita do EulerStream colada 1 vez (sem PC). Twitch vai so com o canal.'});
     try{ws.close()}catch{}return false}
    ws.onopen=()=>{if(this.ws!==ws)return;this.status='conectado';
     emit('liveStatus',{status:'conectado',url:'tiktok:'+usuario})};
    ws.onmessage=m=>{if(this.ws!==ws)return;let d;
     try{d=JSON.parse(m.data)}catch{return}
     const lista=Array.isArray(d)?d:(d.messages||d.events||[d]);
     for(const it of lista){
      const tipo=String(it.type||it.event||it.tipo||'');
      const x=it.data||it.payload||it;
      const u=x.user||x.sender||{};
      const quem=u.uniqueId||u.nickname||u.displayName||x.uniqueId||'';
      if(/chat|comment/i.test(tipo))ev('comment',quem,x.comment||x.text||'');
      else if(/gift/i.test(tipo))ev('gift',quem,'',
       {presente:(x.gift&&x.gift.name)||x.giftName||'presente',
        quantidade:+x.repeatCount||+x.count||1,
        moedas:+(x.gift&&x.gift.diamondCount)||+x.diamondCount||0});
      else if(/like/i.test(tipo))ev('like',quem,'',
       {quantidade:+x.likeCount||+x.count||1});
      else if(/follow|social/i.test(tipo)){
       if(/share/i.test(JSON.stringify(x.action||x.displayType||'')))
        ev('share',quem,'');else ev('follow',quem,'')}
      else if(/share/i.test(tipo))ev('share',quem,'');
     }};
   }
   ws.onerror=()=>{if(this.ws!==ws)return;this.status='erro';
    emit('liveStatus',{status:'erro',url:plataforma,
     erro:plataforma.startsWith('twitch')
      ?'Nao consegui conectar na Twitch. Canal certo e live aberta?'
      :'Nao consegui conectar no TikTok. Live aberta e chave certa?'})};
   ws.onclose=()=>{if(this.ws!==ws)return;this.ws=null;
    if(this.status!=='desconectado'){this.status='desconectado';
     emit('liveStatus',{status:'desconectado',url:plataforma})}};
   return true},
  desconectar(silencioso){const ws=this.ws;this.ws=null;
   this.status='desconectado';
   if(ws){try{ws.onclose=null;ws.close()}catch{}}
   if(!silencioso)emit('liveStatus',{status:'desconectado',url:this.url});
   return true},
  get conectado(){return this.status==='conectado'}};
 /* 0.130 WebDisplay: proxy nativo abre qualquer site dentro (Google/YouTube/Instagram); sem proxy (web) busca Bing (abre em iframe, sem ERR_BLOCKED), site que bloqueia iframe (Play Store etc) vira aviso DENTRO da tela com Abrir fora, camada ATRAS do HUD (z4 < hud z5) com toque funcionando onde nao tem botao. 0.128: tela web de verdade nos blocos (igual mod Java).
    TUDO dentro da tela projetada nos blocos, NADA no HUD: a barra de
    URL e os botoes ficam DENTRO do retangulo da tela (andam e viram
    junto com ela) e tem botao de ligar/desligar no canto do bloco.
    Desligada, so o botao aparece no bloco; tocou nele, liga e a
    pagina abre nos blocos com toque 100% (clicar, arrastar, scroll,
    pinca). Script: webdisplay.abrir/botao/alternar({de,ate,normal,url}). */
 const wdTelas=new Map();let wdLayer=null,wdRaf=0;
 /* 0.130: no APK (proxy nativo) e no exe (headers limpos no Electron)
    qualquer site abre DENTRO da tela: Google, YouTube, Instagram,
    TikTok. No site web nao tem como tirar o bloqueio do navegador,
    entao la continua busca Bing + aviso nos bloqueados. */
 const WD_PROXY=(()=>{try{return !!((window.MinicraftNative&&
   MinicraftNative.webDisplayProxy&&MinicraftNative.webDisplayProxy())
   ||window.__wdProxy)}catch{return false}})();
 /* 0.131: no APK a tela e WebView NATIVO principal (primeira parte),
    nao iframe: cookie SameSite vai no POST/XHR, websocket abre e
    YouTube/WhatsApp/Instagram param de dar erro. Iframe so fallback
    web/exe. */
 const WD_NATIVE=(()=>{try{return !!(window.MinicraftNative&&
   MinicraftNative.wdNative&&MinicraftNative.wdNative()&&
   MinicraftNative.wdLoad)}catch{return false}})();
 const wdNativeCall=(fn,...a)=>{try{MinicraftNative[fn](...a)}catch{}};
 /* URL real da tela nativa volta pra barra (navegou clicando dentro) */
 window.__wdUrl=(key,url)=>{const t=wdTelas.get(key);
  if(!t||!url||url==='about:blank')return;
  t.url=url;t.home=false;if(t.inp&&document.activeElement!==t.inp)t.inp.value=url;
  try{localStorage.setItem('webdisplay:'+t.key,url)}catch{}};
 const WD_BUSCA=q=>WD_PROXY
  ?'https://www.google.com/search?q='+encodeURIComponent(q)
  :'https://www.bing.com/search?q='+encodeURIComponent(q)+'&setlang=pt-BR&cc=BR';
 /* sites que mandam X-Frame-Options/frame-ancestors: dentro do iframe
    viram ERR_BLOCKED_BY_RESPONSE, entao nem tenta: aviso dentro da tela */
 const WD_BLOQUEADOS=/(^|\.)(play\.google\.com|accounts\.google\.|mail\.google\.|drive\.google\.|docs\.google\.|facebook\.com|instagram\.com|tiktok\.com|whatsapp\.com|twitter\.com|x\.com|netflix\.com|discord\.com|open\.spotify\.com|twitch\.tv|reddit\.com|amazon\.[a-z.]+|mercadolivre\.com\.br|shopee\.com\.br)$/i;
 function wdHost(u){try{return new URL(u).hostname.replace(/^www\./,'')}catch{return ''}}
 function wdBloqueado(u){return !WD_PROXY&&WD_BLOQUEADOS.test(wdHost(u))}
 function wdAvisoHtml(url){
  const host=wdHost(url)||url;
  return '<!doctype html><html><head><meta charset="utf-8">'
  +'<meta name="viewport" content="width=device-width,initial-scale=1"><style>'
  +'*{box-sizing:border-box}html,body{margin:0;height:100%}body{background:#202124;'
  +'color:#e8eaed;font-family:Arial,Helvetica,sans-serif;display:flex;flex-direction:column;'
  +'align-items:center;justify-content:center;gap:4vmin;padding:4vmin;text-align:center}'
  +'h1{font-size:6.5vmin;margin:0;font-weight:500}p{font-size:4.2vmin;color:#bdc1c6;margin:0;max-width:92%}'
  +'a,button{font-size:4.6vmin;padding:2.6vmin 5vmin;border-radius:999px;border:0;cursor:pointer;'
  +'text-decoration:none;background:#8ab4f8;color:#202124;font-weight:700}'
  +'button{background:#35363a;color:#e8eaed}.row{display:flex;gap:3vmin;flex-wrap:wrap;justify-content:center}'
  +'</style></head><body><h1>'+host+'</h1>'
  +'<p>Esse site bloqueia abrir dentro da tela do jogo. Abre fora ou pesquisa ele aqui dentro:</p>'
  +'<div class="row"><a href="'+url.replace(/"/g,'&quot;')+'" target="_blank" rel="noopener">Abrir fora \u2197</a>'
  +'<button onclick="parent.postMessage({wd:\'ir\',url:\''+WD_BUSCA(host)+'\'},\'*\')">Pesquisar aqui</button>'
  +'<button onclick="parent.postMessage({wd:\'home\'},\'*\')">Inicial</button></div>'
  +'</body></html>'}
 /* navegador escuro dentro da tela, igual Chrome: pagina inicial com
    Search (pesquisa vai pro Bing, que abre em iframe sem ERR_BLOCKED)
    e atalhos TikTok/WhatsApp/YouTube/Instagram, tudo nos blocos. */
 const WD_HOME_HTML='<!doctype html><html><head><meta charset="utf-8">'
  +'<meta name="viewport" content="width=device-width,initial-scale=1"><style>'
  +'*{box-sizing:border-box}html,body{margin:0;height:100%}'
  +'body{background:#202124;color:#e8eaed;font-family:Arial,Helvetica,sans-serif;'
  +'display:flex;flex-direction:column;align-items:center;justify-content:center;'
  +'gap:5vmin;padding:3vmin;overflow:auto}'
  +'.logo{font-size:15vmin;font-weight:500;letter-spacing:-.04em;line-height:1}'
  +'.logo .b{color:#8ab4f8}.logo .r{color:#f28b82}.logo .y{color:#fdd663}.logo .g{color:#81c995}'
  +'form{width:min(94%,920px)}'
  +'.search{display:flex;align-items:center;gap:18px;background:#303134;'
  +'border:1px solid #5f6368;border-radius:999px;padding:3.4vmin 4.5vmin}'
  +'.search:focus-within{background:#303134;border-color:#8ab4f8;box-shadow:0 1px 6px rgba(0,0,0,.5)}'
  +'.search svg{flex:none;width:5.6vmin;height:5.6vmin;fill:#9aa0a6}'
  +'.search input{flex:1;min-width:0;background:transparent;border:0;outline:0;'
  +'color:#e8eaed;font-size:5.4vmin}'
  +'.search input::placeholder{color:#9aa0a6}'
  +'.atalhos{display:flex;flex-wrap:wrap;justify-content:center;gap:4vmin}'
  +'.tile{width:23vmin;min-width:120px;padding:2.6vmin 1vmin 2vmin;border-radius:16px;'
  +'color:#e8eaed;text-decoration:none;text-align:center;font-size:4vmin}'
  +'.tile:active,.tile:hover{background:#35363a}'
  +'.icon{width:13.5vmin;height:13.5vmin;min-width:76px;min-height:76px;margin:0 auto 1.4vmin;'
  +'border-radius:50%;background:#35363a;display:flex;align-items:center;justify-content:center;'
  +'font-size:7.6vmin;line-height:1}'
  +'.tiktok{color:#fff;text-shadow:-3px 0 #25f4ee,3px 0 #fe2c55}'
  +'.whats{background:#25d366;color:#fff}'
  +'.yt{background:#ff0000;color:#fff;border-radius:28%}'
  +'.insta{background:linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5);color:#fff}'
  +'</style></head><body>'
  +'<div class="logo"><span class="b">G</span><span class="r">o</span><span class="y">o</span>'
  +'<span class="b">g</span><span class="g">l</span><span class="r">e</span></div>'
  +'<form onsubmit="parent.postMessage({wd:\'busca\',q:this.q.value},\'*\');return false">'
  +'<div class="search">'
  +'<svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/></svg>'
  +'<input name="q" placeholder="Search" autocomplete="off"></div></form>'
  +'<div class="atalhos">'
  +'<a class="tile" href="#" onclick=\"parent.postMessage({wd:\'ir\',url:\'https://www.tiktok.com\'},\'*\');return false\"><div class="icon tiktok">&#9835;</div>TikTok</a>'
  +'<a class="tile" href="#" onclick=\"parent.postMessage({wd:\'ir\',url:\'https://web.whatsapp.com\'},\'*\');return false\"><div class="icon whats">&#9990;</div>WhatsApp</a>'
  +'<a class="tile" href="#" onclick=\"parent.postMessage({wd:\'ir\',url:\'https://www.youtube.com\'},\'*\');return false\"><div class="icon yt">&#9654;</div>YouTube</a>'
  +'<a class="tile" href="#" onclick=\"parent.postMessage({wd:\'ir\',url:\'https://www.instagram.com\'},\'*\');return false\"><div class="icon insta">&#9719;</div>Instagram</a>'
  +'</div></body></html>';
 function wdNormUrl(u){
  u=String(u??'').trim();if(!u)return '';
  if(/^(https?:\/\/)?(www\.)?google\.[a-z.]+\/?$/i.test(u))
   return WD_PROXY?'https://www.google.com/':''; /* Google de verdade */
  const g=u.match(/google\.[a-z.]+\/search\?[^#]*[?&]q=([^&]+)/i);
  if(g)return WD_BUSCA(decodeURIComponent(g[1].replace(/\+/g,' ')));
  const yt=WD_PROXY?null:u.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/i);
  if(yt)return 'https://www.youtube-nocookie.com/embed/'+yt[1]+'?autoplay=1';
  if(/^https?:\/\//i.test(u))return u;
  if(/^[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(u))return 'https://'+u;
  return WD_BUSCA(u)}
 function wdLayerEl(){
  if(wdLayer)return wdLayer;
  wdLayer=document.createElement('div');wdLayer.id='webdisplay-layer';
  wdLayer.style.cssText='position:fixed;inset:0;z-index:4;pointer-events:none;overflow:hidden';
  document.body.appendChild(wdLayer);return wdLayer}
 function wdHome(tela){
  tela.home=true;tela.url='';tela.nativeOn=false;tela._placeKey=''; /* 0.133: recoloca ao voltar pra site */
  if(WD_NATIVE)wdNativeCall('wdPlace',tela.key,'','',false);
  if(tela.inp)tela.inp.value='';
  tela.frame.removeAttribute('src');tela.frame.srcdoc=WD_HOME_HTML;
  if(tela.ligada)wdMostrar(tela)}
 function wdIr(tela,u){
  const url=wdNormUrl(u);
  if(!url){wdHome(tela);return}
  tela.home=false;tela.url=url;
  if(tela.ligada){
   if(WD_NATIVE){tela.nativeOn=true;tela._placeKey='';
    wdNativeCall('wdLoad',tela.key,tela.W,tela.H-tela.TB,url);wdMostrar(tela)}
   else if(wdBloqueado(url)){tela.frame.removeAttribute('src');tela.frame.srcdoc=wdAvisoHtml(url)}
   else{tela.frame.removeAttribute('srcdoc');tela.frame.src=url}}
  try{localStorage.setItem('webdisplay:'+tela.key,url)}catch{}
  if(tela.inp)tela.inp.value=url}
 /* inicial/aviso (srcdoc) pedem navegacao por postMessage: intercepta aqui */
 if(!window.__wdMsg){window.__wdMsg=1;
  addEventListener('message',e=>{
   const d=e.data;if(!d||!d.wd)return;
   for(const t of wdTelas.values())
    if(t.frame.contentWindow===e.source){
     if(d.wd==='busca'&&d.q)wdIr(t,WD_BUSCA(String(d.q)));
     else if(d.wd==='ir'&&d.url)wdIr(t,String(d.url));
     else if(d.wd==='home')wdHome(t);
     return}})}
 function wdMostrar(tela){
  /* 0.131: fundo transparente sempre: virar a camera/perspectiva
     nunca vira um retangulo preto gigante por cima do jogo */
  tela.wrap.style.background='transparent';
  tela.toolbar.style.display=tela.ligada?'flex':'none';
  const frameOn=tela.ligada&&!tela.nativeOn;
  tela.frame.style.display=frameOn?'block':'none';
  tela.frame.style.pointerEvents=frameOn?'auto':'none';
  tela.power.style.display=tela.ligada?'none':'flex';
  if(!tela.ligada||!tela.nativeOn)tela.wrap.style.clipPath=''}
 function wdLigar(tela){
  /* 0.132: tela velha ligada cruzando este retangulo sai (duas telas
     sobrepostas viravam trapezio gigante fora dos blocos) */
  for(const t of[...wdTelas.values()])
   if(t!==tela&&t.ligada&&t.dim===tela.dim&&t.de.x<=tela.ate.x&&
    t.ate.x>=tela.de.x&&t.de.y<=tela.ate.y&&t.ate.y>=tela.de.y&&
    t.de.z<=tela.ate.z&&t.ate.z>=tela.de.z)wdFechar(t.key);
  if(!tela.ligada){tela.ligada=true;
   if(tela.home||!tela.url)wdHome(tela);
   else if(WD_NATIVE){tela.nativeOn=true;tela._placeKey='';
    wdNativeCall('wdLoad',tela.key,tela.W,tela.H-tela.TB,tela.url)}
   else if(wdBloqueado(tela.url)){tela.frame.removeAttribute('src');tela.frame.srcdoc=wdAvisoHtml(tela.url)}
   else{tela.frame.removeAttribute('srcdoc');tela.frame.src=tela.url}}
  wdMostrar(tela);return true}
 function wdDesligar(tela){
  tela.ligada=false;tela.home=true; /* religar abre o navegador na inicial */
  tela.nativeOn=false;tela._placeKey='';
  if(WD_NATIVE){wdNativeCall('wdPlace',tela.key,'','',false);
   wdNativeCall('wdNav',tela.key,'stop')}
  try{tela.frame.src='about:blank'}catch{}
  wdMostrar(tela);return false}
 function wdFechar(key){
  const t=wdTelas.get(key);if(!t)return false;
  if(WD_NATIVE)wdNativeCall('wdClose',key);
  t.wrap.remove();if(t.diag)t.diag.remove();wdTelas.delete(key);return true}
 function wdLimpar(){
  for(const t of wdTelas.values()){
   if(WD_NATIVE)wdNativeCall('wdClose',t.key);t.wrap.remove();if(t.diag)t.diag.remove()}
  wdTelas.clear()}
 function wdCantos(t){
  const {de,ate,normal}=t,off=.02;
  const x0=de.x,x1=ate.x+1,y0=de.y,y1=ate.y+1,z0=de.z,z1=ate.z+1;
  if(normal[2]>0)return[[x0,y1,z1+off],[x1,y1,z1+off],[x1,y0,z1+off],[x0,y0,z1+off]];
  if(normal[2]<0)return[[x1,y1,z0-off],[x0,y1,z0-off],[x0,y0,z0-off],[x1,y0,z0-off]];
  if(normal[0]>0)return[[x1+off,y1,z1],[x1+off,y1,z0],[x1+off,y0,z0],[x1+off,y0,z1]];
  return[[x0-off,y1,z0],[x0-off,y1,z1],[x0-off,y0,z1],[x0-off,y0,z0]]}
 function wdHomografia(W,H,p){
  /* (0,0)(W,0)(W,H)(0,H) -> p[0..3], resolve 8x8 (Gauss) */
  const src=[[0,0],[W,0],[W,H],[0,H]],A=[],b=[];
  for(let i=0;i<4;i++){const[x,y]=src[i],[u,v]=p[i];
   A.push([x,y,1,0,0,0,-u*x,-u*y]);b.push(u);
   A.push([0,0,0,x,y,1,-v*x,-v*y]);b.push(v)}
  for(let i=0;i<8;i++){let m=i;
   for(let r=i+1;r<8;r++)if(Math.abs(A[r][i])>Math.abs(A[m][i]))m=r;
   if(Math.abs(A[m][i])<1e-12)return null;
   [A[i],A[m]]=[A[m],A[i]];[b[i],b[m]]=[b[m],b[i]];
   for(let r=0;r<8;r++){if(r===i)continue;const f=A[r][i]/A[i][i];
    for(let c=i;c<8;c++)A[r][c]-=f*A[i][c];b[r]-=f*b[i]}}
  const h=b.map((v,i)=>v/A[i][i]);
  return 'matrix3d('+[h[0],h[3],0,h[6],h[1],h[4],0,h[7],0,0,1,0,h[2],h[5],0,1].join(',')+')'}
 /* recortes do HUD (so tela nativa, que fica acima do jogo): botoes
    visiveis viram buraco na tela, igual a camada atras do HUD */
 let wdHudCache=[],wdHudT=0;
 function wdHudRects(){
  const now=performance.now();
  if(now-wdHudT<200)return wdHudCache;
  wdHudT=now;wdHudCache=[];
  const hud=document.querySelector('#hud');
  if(!hud||getComputedStyle(hud).display==='none')return wdHudCache;
  for(const el of hud.querySelectorAll('#touch .tb,#hotbar,#stats,#xp,#info')){
   const r=el.getBoundingClientRect();
   if(r.width>4&&r.height>4&&r.bottom>0&&r.right>0&&
    r.top<innerHeight&&r.left<innerWidth&&
    getComputedStyle(el).visibility!=='hidden'&&
    getComputedStyle(el).display!=='none')
    wdHudCache.push([r.left,r.top,r.width,r.height])}
  return wdHudCache}
 function agoraDiag(t){const n=performance.now();
  if(n-(t._diagT||0)<500)return false;t._diagT=n;return true}
 function wdLoop(){
  wdRaf=requestAnimationFrame(wdLoop);
  if(!wdTelas.size)return;
  const vp=(typeof curVP!=='undefined')?curVP:null;
  const noJogo=typeof world!=='undefined'&&world&&
   !(typeof screen!=='undefined'&&screen);
  const proj=c=>{const q=[c[0]-_ox(),c[1],c[2]-_oz(),1];
   const v=[0,1,2,3].map(r=>vp[r]*q[0]+vp[4+r]*q[1]+vp[8+r]*q[2]+vp[12+r]);
   return{w:v[3],x:(v[0]/v[3]+1)*innerWidth/2,y:(1-v[1]/v[3])*innerHeight/2}};
  for(const t of wdTelas.values()){
   const esconde=()=>{t.wrap.style.display='none';if(t.diag)t.diag.style.display='none';
    if(WD_NATIVE&&t._placeKey!=='off'){t._placeKey='off';
     wdNativeCall('wdPlace',t.key,'','',false)}};
   if(!vp||!noJogo||t.dim!==world.dim){esconde();continue}
   const cantos=wdCantos(t),pts=[];let ok=true;
   const centro=[(t.de.x+t.ate.x+1)/2,(t.de.y+t.ate.y+1)/2,(t.de.z+t.ate.z+1)/2];
   /* olho = camera de verdade (3a pessoa/frente inclusa), nao o pe:
      trocar perspectiva nao pode apagar/pretear a tela */
   let olho=typeof eye==='function'?eye():[me.pos[0],me.pos[1]+1.62,me.pos[2]];
   if(me.cam){const yaw=me.cam===2?me.yaw+Math.PI:me.yaw;
    const pit=me.cam===2?-me.pitch:me.pitch;
    const d=typeof dirOf==='function'?dirOf(yaw,pit):[0,0,1];
    const dist=me.camD===undefined?4:me.camD;
    olho=[olho[0]-d[0]*dist,olho[1]-d[1]*dist,olho[2]-d[2]*dist]}
   const olhoG=[olho[0]+_ox(),olho[1],olho[2]+_oz()];
   const dot=t.normal[0]*(olhoG[0]-centro[0])+t.normal[2]*(olhoG[2]-centro[2]);
   const distC=Math.hypot(olhoG[0]-centro[0],olhoG[1]-centro[1],olhoG[2]-centro[2]);
   /* de costas ou de raspao: some limpo, nunca retangulo preto */
   if(dot<=Math.max(.05,distC*.04))ok=false;
   for(const c of cantos){
    const q=proj(c);
    if(q.w<=0.25){ok=false;break} /* canto atras/perto demais da camera */
    pts.push([q.x,q.y])}
   if(ok){ /* quad explodindo (camera virando) nao cobre a tela toda */
    let area=0;for(let i=0;i<4;i++){const a=pts[i],b=pts[(i+1)%4];
     area+=a[0]*b[1]-b[0]*a[1]}
    if(Math.abs(area)/2>innerWidth*innerHeight*2.4)ok=false}
   if(!ok){esconde();continue}
   const m=wdHomografia(t.W,t.H,pts);
   if(!m){esconde();continue}
   t.wrap.style.display='block';t.wrap.style.transform=m;
   if(t.diag){t.diag.style.display='block';
    t.diag.style.transform='translate('+Math.round(pts[3][0]+6)+'px,'+Math.round(pts[3][1]-34)+'px)';
    if(agoraDiag(t)){const qw=Math.round(Math.max(...pts.map(p=>p[0]))-Math.min(...pts.map(p=>p[0])));
     const qh=Math.round(Math.max(...pts.map(p=>p[1]))-Math.min(...pts.map(p=>p[1])));
     t.diag.textContent='WD133 '+(t.nativeOn?'nativo-ret':'iframe')+' '+qw+'x'+qh+' dpr'+(window.devicePixelRatio||1)}}
   /* player na frente da tela (3a pessoa): recorta o player da tela,
      ela nao cobre o boneco */
   const holes=[];
   if(me.cam){
    const pes=proj([me.pos[0]+_ox(),me.pos[1],me.pos[2]+_oz()]);
    const cab=proj([me.pos[0]+_ox(),me.pos[1]+1.85,me.pos[2]+_oz()]);
    const cen=proj(centro);
    if(pes.w>0.25&&cab.w>0.25&&pes.w<cen.w){
     const h=Math.abs(pes.y-cab.y),w=h*.52;
     const x=(pes.x+cab.x)/2-w/2,y=Math.min(pes.y,cab.y);
     const bx=[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1]))];
     const bx2=[Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))];
     if(x<bx2[0]&&x+w>bx[0]&&y<bx2[1]&&y+h>bx[1])
      holes.push([x,y,w,h])}}
   if(t.nativeOn&&WD_NATIVE){
    for(const r of wdHudRects())holes.push(r);
    /* conteudo abaixo da barra: interpola a borda de cima */
    const f=t.TB/t.H;
    const cpts=[pts[0].map((v,i)=>v+(pts[3][i]-v)*f),
     pts[1].map((v,i)=>v+(pts[2][i]-v)*f),pts[2],pts[3]];
    /* 0.132: cantos/recortes em PIXEL REAL do aparelho (devicePixelRatio
       do jogo), nao CSS px x density chutado no nativo: era isso que
       deformava a tela em trapezio gigante fora dos blocos e cobria a
       barra. Nativo usa os numeros como vem, recorta no quad exato. */
    /* 0.133: cantos em CSS px + tamanho da janela; o nativo converte
       pela largura real da raiz. Matriz no canvas do Android nao move
       a superficie do video e deslocava a pagina (print 0.132: barra
       no meio, YouTube fora dos blocos, FPS 24). Agora o nativo usa
       transform da View (translacao+rotacao+escala), que o compositor
       aplica na pagina E no video/scroll. */
    const corners=cpts.flat().map(v=>Math.round(v*10)/10).join(',');
    const holesStr=holes.map(r=>r.map(v=>Math.round(v)).join(',')).join(';');
    const pk=corners+'|'+holesStr;
    /* ponte no maximo ~30x/s e so quando moveu: wdPlace a cada frame
       derrubava o FPS (47 no print dele) */
    const agora=performance.now();
    if(pk!==t._placeKey&&(agora-(t._placeT||0)>33||t._placeKey==='off')){
     t._placeKey=pk;t._placeT=agora;
     wdNativeCall('wdPlace',t.key,corners,holesStr,true,innerWidth,innerHeight)}}
   else if(holes.length){
    /* fallback iframe: buraco do player via clip-path (coords locais
       aproximadas pela inversa da homografia) */
    const inv=wdHomografiaInv(t.W,t.H,pts);
    if(inv){const lp=holes[0];
     const corners=[[lp[0],lp[1]],[lp[0]+lp[2],lp[1]],
      [lp[0]+lp[2],lp[1]+lp[3]],[lp[0],lp[1]+lp[3]]]
      .map(([x,y])=>inv(x,y));
     const pct=([x,y])=>(x/t.W*100)+'% '+(y/t.H*100)+'%';
     t.wrap.style.clipPath='polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,'+
      corners.map(pct).join(',')+')'}}
   else t.wrap.style.clipPath=''}}
 /* inversa da homografia (tela -> coords locais da tela) */
 function wdHomografiaInv(W,H,pts){
  const src=pts,dst=[[0,0],[W,0],[W,H],[0,H]],A=[],b=[];
  for(let i=0;i<4;i++){const[x,y]=src[i],[u,v]=dst[i];
   A.push([x,y,1,0,0,0,-u*x,-u*y]);b.push(u);
   A.push([0,0,0,x,y,1,-v*x,-v*y]);b.push(v)}
  for(let i=0;i<8;i++){let m=i;
   for(let r=i+1;r<8;r++)if(Math.abs(A[r][i])>Math.abs(A[m][i]))m=r;
   if(Math.abs(A[m][i])<1e-12)return null;
   [A[i],A[m]]=[A[m],A[i]];[b[i],b[m]]=[b[m],b[i]];
   for(let r=0;r<8;r++){if(r===i)continue;const f=A[r][i]/A[i][i];
    for(let c=i;c<8;c++)A[r][c]-=f*A[i][c];b[r]-=f*b[i]}}
  const h=b.map((v,i)=>v/A[i][i]);
  return(x,y)=>{const d=h[6]*x+h[7]*y+1;
   return[(h[0]*x+h[1]*y+h[2])/d,(h[3]*x+h[4]*y+h[5])/d]}}
 function wdCriar(opts,ligada){
  opts=opts||{};
  const de=opts.de||opts.from||{x:0,y:0,z:0},ate=opts.ate||opts.to||de;
  const mn={x:Math.min(de.x,ate.x)|0,y:Math.min(de.y,ate.y)|0,z:Math.min(de.z,ate.z)|0};
  const mx={x:Math.max(de.x,ate.x)|0,y:Math.max(de.y,ate.y)|0,z:Math.max(de.z,ate.z)|0};
  let normal=Array.isArray(opts.normal)?opts.normal.slice():[0,0,1];
  if(Math.abs(normal[0])>=Math.abs(normal[2]))normal=[normal[0]<0?-1:1,0,0];
  else normal=[0,0,normal[2]<0?-1:1];
  const dim=opts.dimensao||opts.dim||
   (typeof world!=='undefined'&&world&&world.dim)||'overworld';
  const key=dim+':'+[mn.x,mn.y,mn.z,mx.x,mx.y,mx.z,normal.join(',')].join(':');
  let tela=wdTelas.get(key);
  if(tela){
   if(opts.url&&wdNormUrl(opts.url)&&wdNormUrl(opts.url)!==tela.url)wdIr(tela,opts.url);
   if(ligada)wdLigar(tela);else wdMostrar(tela);
   return tela}
  /* tela cresceu/mudou: botao desligado velho que cruza o retangulo novo sai */
  for(const t of[...wdTelas.values()])
   if(!t.ligada&&t.dim===dim&&t.de.x<=mx.x&&t.ate.x>=mn.x&&
    t.de.y<=mx.y&&t.ate.y>=mn.y&&t.de.z<=mx.z&&t.ate.z>=mn.z)
    wdFechar(t.key);
  const bw=mx.x-mn.x+1,bh=mx.y-mn.y+1,bd=mx.z-mn.z+1;
  const larg=normal[2]!==0?bw:bd;
  const W=Math.min(1280,Math.max(320,larg*256)),H=Math.round(W*bh/larg); /* 0.132: teto menor, layer nativo leve */
  const TB=Math.round(Math.min(96,Math.max(56,H*.16)));
  const fs=Math.round(TB*.42);
  const wrap=document.createElement('div');wrap.className='webdisplay-tela';
  wrap.style.cssText='position:absolute;left:0;top:0;width:'+W+'px;height:'+H+'px;'
   +'transform-origin:0 0;background:transparent;pointer-events:none;overflow:hidden';
  /* barra DENTRO da tela, no topo dos blocos (nada no HUD) */
  const toolbar=document.createElement('div');toolbar.className='webdisplay-toolbar';
  toolbar.style.cssText='position:absolute;left:0;top:0;width:100%;height:'+TB+'px;'
   +'display:none;gap:8px;align-items:center;padding:8px;box-sizing:border-box;'
   +'background:#202124;pointer-events:auto;z-index:2';
  toolbar.addEventListener('pointerdown',e=>e.stopPropagation());
  const btn=(t,fn,extra)=>{const b=document.createElement('button');
   b.textContent=t;b.className='webdisplay-btn';
   b.style.cssText='font-size:'+fs+'px;line-height:1;padding:'+Math.round(TB*.16)+'px '
    +Math.round(TB*.2)+'px;border:0;border-radius:999px;background:transparent;color:#e8eaed;'
    +'touch-action:manipulation;cursor:pointer;flex:none;outline:0;box-shadow:none;appearance:none;background-image:none;'+(extra||'');
   b.onclick=fn;toolbar.appendChild(b);return b};
  const inp=document.createElement('input');inp.className='webdisplay-url';
  inp.placeholder='Search ou digite o site';
  inp.style.cssText='font-size:'+Math.round(fs*.85)+'px;padding:'+Math.round(TB*.16)
   +'px '+Math.round(TB*.3)+'px;border:0;border-radius:999px;background:#35363a;'
   +'color:#e8eaed;outline:0;flex:1;min-width:0';
  inp.addEventListener('keydown',e=>{e.stopPropagation();
   if(e.key==='Enter')wdIr(tela,inp.value)});
  inp.addEventListener('keyup',e=>e.stopPropagation());
  btn('←',()=>{if(tela.nativeOn)wdNativeCall('wdNav',tela.key,'back');else try{tela.frame.contentWindow.history.back()}catch{}});
  btn('→',()=>{if(tela.nativeOn)wdNativeCall('wdNav',tela.key,'forward');else try{tela.frame.contentWindow.history.forward()}catch{}});
  btn('⟳',()=>{if(tela.home||!tela.url)wdHome(tela);else if(tela.nativeOn)wdNativeCall('wdNav',tela.key,'reload');else tela.frame.src=tela.url});
  btn('⌂',()=>wdHome(tela));
  toolbar.appendChild(inp);
  btn('Ir',()=>wdIr(tela,inp.value));
  btn('↗',()=>{if(tela.url)window.open(tela.url,'_blank')});
  btn('⏻',()=>wdDesligar(tela),'color:#f28b82');
  const frame=document.createElement('iframe');
  frame.style.cssText='position:absolute;left:0;top:'+TB+'px;width:100%;'
   +'height:calc(100% - '+TB+'px);border:0;background:#202124;display:none;'
   +'pointer-events:none;touch-action:auto';
  frame.setAttribute('allow','autoplay; fullscreen; encrypted-media; picture-in-picture');
  frame.setAttribute('referrerpolicy','no-referrer-when-downgrade');
  /* botao no bloco: desligada, so ele aparece no canto da tela */
  const power=document.createElement('button');power.className='webdisplay-power';
  power.textContent='⏻';power.title='Ligar a tela';
  const ps=Math.round(Math.min(128,Math.max(72,Math.min(W,H)*.34)));
  power.style.cssText='position:absolute;right:14px;bottom:14px;width:'+ps+'px;'
   +'height:'+ps+'px;border-radius:50%;background:rgba(10,10,10,.88);'
   +'border:'+Math.max(4,Math.round(ps*.06))+'px solid #3ddc5a;color:#3ddc5a;'
   +'font-size:'+Math.round(ps*.58)+'px;line-height:1;display:flex;'
   +'align-items:center;justify-content:center;pointer-events:auto;'
   +'touch-action:manipulation;cursor:pointer;padding:0';
  power.addEventListener('pointerdown',e=>e.stopPropagation());
  power.onclick=()=>wdLigar(tela);
  const diag=document.createElement('div');diag.className='webdisplay-diag';
  diag.style.cssText='position:fixed;left:0;top:0;z-index:6;pointer-events:none;display:none;'
   +'background:rgba(0,0,0,.75);color:#3ddc5a;font:700 '+Math.max(18,Math.round(fs*.62))
   +'px monospace;padding:4px 8px;border-radius:6px';
  diag.textContent='WD133';
  wrap.appendChild(toolbar);wrap.appendChild(frame);wrap.appendChild(power);document.body.appendChild(diag);
  wdLayerEl().appendChild(wrap);
  let url=wdNormUrl(opts.url||'');
  tela={key,de:mn,ate:mx,normal,dim,W,H,TB,wrap,toolbar,frame,power,inp,diag,
   url,home:!url,ligada:false};
  inp.value=url;
  wdTelas.set(key,tela);
  if(!wdRaf)wdLoop();
  if(ligada)wdLigar(tela);else wdMostrar(tela);
  return tela}
 const webDisplay={
  abrir(opts){const t=wdCriar(opts,true);
   return{key:t.key,url:t.url,ligada:true,largura:t.W,altura:t.H,
    fechar:()=>wdFechar(t.key),desligar:()=>wdDesligar(t)}},
  botao(opts){const t=wdCriar(opts,false);
   return{key:t.key,url:t.url,ligada:t.ligada}},
  alternar(opts){const t=wdCriar(opts,false);
   return t.ligada?wdDesligar(t):wdLigar(t)},
  ligar(key){const t=wdTelas.get(key);return t?wdLigar(t):false},
  desligar(key){const t=wdTelas.get(key);return t?wdDesligar(t):false},
  fechar(key){if(key)return wdFechar(key);
   for(const t of wdTelas.values())if(t.ligada)return wdFechar(t.key);
   return false},
  desativar(){for(const t of wdTelas.values())wdDesligar(t)},
  telas(){return[...wdTelas.values()].map(t=>({key:t.key,url:t.url,
   ligada:t.ligada,de:t.de,ate:t.ate}))}};
 function buildApi(sc){
  const sub=(kind,type)=>(cb,opts)=>subscribe(sc,kind,type)(cb,opts);
  const atalho=(type)=>(cb,opts)=>sub(opts&&opts.antes?'before':'after',type)(cb,opts);
  const worldApi={
   beforeEvents:eventsProxy(sc,'before'),
   afterEvents:eventsProxy(sc,'after'),
   sendMessage:t=>{try{chat(String(t??''))}catch{}},
   getPlayers:()=>allPlayers(),getAllPlayers:()=>allPlayers(),
   getPlayer:name=>playerByName(name)||undefined,
   getDimension:id=>dimensionObj(id),
   getTimeOfDay(){const t=(typeof world!=='undefined'&&world&&world.time)||0;
    return Math.round(((t-60)%600+600)%600/600*24000)},
   setTimeOfDay(v){
    const named={day:60,noon:102,night:330,midnight:402,
     dia:60,'meio-dia':102,noite:330,'meia-noite':402};
    if(typeof world==='undefined'||!world)return;
    if(typeof v==='string'&&named[v.toLowerCase()]!==undefined)
     world.time=named[v.toLowerCase()];
    else world.time=((60+((+v||0)%24000)/24000*600)%600+600)%600},
   setWeather(w){
    const map={clear:0,rain:1,thunder:2,limpo:0,chuva:1,tempestade:2};
    const n=map[String(w??'').toLowerCase()];
    if(n===undefined)throw new Error('Clima desconhecido: '+w+
     ' (use clear, rain, thunder ou limpo, chuva, tempestade)');
    if(typeof setWeather==='function')setWeather(n);
    try{if(typeof world!=='undefined'&&world&&world.host&&typeof Net!=='undefined')
     Net.broadcast({t:'time',v:world.time,days:world.days,w:world.weather|0})}catch{}},
   getWeather(){const w=(typeof world!=='undefined'&&world&&world.weather)|0;
    return['clear','rain','thunder'][w]||'clear'},
   get difficulty(){return scriptData().difficulty||
    (typeof world!=='undefined'&&world&&world.difficulty)||'normal'},
   set difficulty(v){
    const map={peaceful:'peaceful',pacifico:'peaceful','pacífico':'peaceful',
     easy:'easy',facil:'easy','fácil':'easy',normal:'normal',
     hard:'hard',dificil:'hard','difícil':'hard'};
    const n=map[String(v??'').toLowerCase()];
    if(!n)throw new Error('Dificuldade desconhecida: '+v+
     ' (use peaceful, easy, normal, hard)');
    scriptData().difficulty=n;
    if(typeof world!=='undefined'&&world)world.difficulty=n},
   getDefaultSpawnLocation(){
    if(typeof world!=='undefined'&&world&&world.ws){
     const g=world.ws;return{x:g[0],y:g[1],z:g[2]}}
    try{const p=typeof findSpawn==='function'?findSpawn():[0,0,0];
     return toGlobal(p[0],p[1],p[2])}catch{return{x:0,y:0,z:0}}},
   setDefaultSpawnLocation(loc){
    if(typeof world==='undefined'||!world||!loc)return;
    world.ws=[+loc.x||0,+loc.y||0,+loc.z||0]},
   getDynamicProperty:k=>scriptData().dyn[String(k)],
   setDynamicProperty:(k,v)=>{const d=scriptData();
    if(v===undefined)delete d.dyn[String(k)];else d.dyn[String(k)]=v},
   scoreboard:{
    getObjective:id=>objectiveObj(String(id)),
    addObjective:(id,nome)=>{const d=scriptData();id=String(id);
     if(!d.scores[id])d.scores[id]={name:String(nome??id),scores:{}};
     return objectiveObj(id)},
    removeObjective:id=>{delete scriptData().scores[String(id)]}},
   criarTime:(nome,cor)=>{nome=String(nome);const d=scriptData();
    if(!d.teams[nome])d.teams[nome]={nome,cor:cor||'#ffffff',members:[]};
    else if(cor)d.teams[nome].cor=cor;
    return teamObj(nome)},
   getTime:nome=>scriptData().teams[String(nome)]
    ?teamObj(String(nome)):undefined,
   getTeams:()=>Object.keys(scriptData().teams).map(teamObj),
   listarTimes:()=>Object.keys(scriptData().teams).map(teamObj)};
  const registrar=(nome,descricao,cb)=>{
   if(typeof descricao==='function'){cb=descricao;descricao=''}
   nome=String(nome??'').trim().replace(/^\//,'').toLowerCase();
   if(!nome||typeof cb!=='function')
    throw new Error('registrarComando precisa de nome e função');
   customCommands.set(nome,{cb,sc,description:String(descricao??'')});
   sc.commands.add(nome);return nome};
  const systemApi={
   get currentTick(){return tickN},
   run:cb=>{try{cb()}catch(e){reportScript(sc,e)}},
   runTimeout:(cb,ticks)=>{const id=setTimeout(()=>{
     sc.timers.delete(id);try{cb()}catch(e){reportScript(sc,e)}},
     Math.max(0,(ticks|0)*50));sc.timers.add(id);return id},
   runInterval:(cb,ticks)=>{const id=setInterval(()=>{
     try{cb()}catch(e){reportScript(sc,e)}},
     Math.max(50,(ticks|0)*50));sc.timers.add(id);return id},
   clearRun:id=>{clearTimeout(id);clearInterval(id);sc.timers.delete(id)},
   waitTicks:ticks=>new Promise(res=>setTimeout(res,Math.max(0,(ticks|0)*50))),
   customCommandRegistry:{
    registerCommand:(def,cb)=>registrar(def&&(def.name||def.nome),
     def&&(def.description||def.descricao),cb)}};
  const protegerArea=opts=>{
   opts=opts||{};
   const de=opts.de||opts.from||{x:0,y:0,z:0};
   const ate=opts.ate||opts.to||opts['até']||de;
   const mn={x:Math.min(de.x,ate.x),y:Math.min(de.y,ate.y),z:Math.min(de.z,ate.z)};
   const mx={x:Math.max(de.x,ate.x),y:Math.max(de.y,ate.y),z:Math.max(de.z,ate.z)};
   const dono=opts.dono instanceof Player?opts.dono.name:String(opts.dono??'');
   const admins=(opts.admins||[]).map(a=>a instanceof Player?a.name:String(a));
   const msg=opts.mensagem||'§cÁrea protegida: só o dono pode mexer aqui.';
   const contem=loc=>!!loc&&loc.x>=mn.x&&loc.x<=mx.x&&
    loc.y>=mn.y&&loc.y<=mx.y&&loc.z>=mn.z&&loc.z<=mx.z;
   const lastMsg=new Map();
   const guard=ev=>{
    const loc=ev.block?ev.block.location:ev.location;
    if(!contem(loc))return;
    const nome=ev.player?ev.player.name:'';
    if(nome===dono||admins.includes(nome))return;
    ev.cancel=true;
    const now=Date.now();
    if(now-(lastMsg.get(nome)||0)>2000){lastMsg.set(nome,now);
     try{ev.player.sendMessage(msg)}catch{}}};
   const tipos=['playerBreakBlock','playerPlaceBlock',
    'playerInteractWithBlock','containerOpen','playerPickupItem'];
   for(const t of tipos)subscribe(sc,'before',t)(guard);
   return{de:mn,ate:mx,dono,admins,contem,
    remover:()=>{for(const t of tipos)
     sc.handlers.before[t]=(sc.handlers.before[t]||[])
      .filter(h=>h.cb!==guard)}}};
  const api={
   ActionFormData,MessageFormData,ModalFormData,
   FormCancelationReason:{UserBusy:'UserBusy',UserClosed:'UserClosed'},
   FormCancellationReason:{UserBusy:'UserBusy',UserClosed:'UserClosed'},
   CommandPermissionLevel:{Any:0,GameDirectors:1,Admin:2,Host:3,Owner:4},
   CustomCommandStatus:{Success:0,Failure:1},
   GameMode:{survival:'survival',creative:'creative',
    adventure:'adventure',spectator:'spectator'},
   Player,Entity,ItemStack,BlockPermutation:class{},
   world:worldApi,system:systemApi,
   get jogador(){return localPlayer()},get player(){return localPlayer()},
   formularioAcao:()=>new ActionFormData(),
   formularioMensagem:()=>new MessageFormData(),
   formularioModal:()=>new ModalFormData(),
   aoUsarBloco:(cb,opts)=>sub(opts&&opts.antes?'before':'after',
    'playerInteractWithBlock')(cb,opts),
   aoAbrirUI:cb=>sub('after','uiOpen')(cb),
   aoClicar:(cb,opts)=>sub('after','formButtonClick')(cb,opts),
   aoEvento:(cb,opts)=>sub('after','aoEvento')(cb,opts),
   __reg:(name,fn)=>{if(typeof fn!=='function')return;
    if(name==='aoClicar')sub('after','aoClicar')((d)=>fn(d.id,d));
    else if(name==='aoEvento')sub('after','aoEvento')((d)=>fn(d.event,d))},
   aoEnviarForm:cb=>sub('after','formSubmit')(cb),
   aoQuebrarBloco:atalho('playerBreakBlock'),
   aoColocarBloco:atalho('playerPlaceBlock'),
   aoUsarItem:atalho('itemUse'),
   aoReceberDano:(cb,opts)=>sub(opts&&opts.antes?'before':'after',
    'entityHurt')((ev)=>{
     if(!(opts&&opts.mob)&&!(ev.entity instanceof Player))return;cb(ev)},opts),
   aoMorrer:(cb,opts)=>sub('after','playerDie')(cb,opts),
   aoNascer:(cb,opts)=>sub('after','playerSpawn')(cb,opts),
   aoEntrar:(cb,opts)=>sub('after','playerJoin')(cb,opts),
   aoSair:(cb,opts)=>sub('after','playerLeave')(cb,opts),
   aoEnviarChat:(cb,opts)=>sub(opts&&opts.antes?'before':'after',
    'chatSend')(cb,opts),
   protegerArea,
   /* 0.86: preview contorno + actionbar/progresso */
   mostrarPreview,showPreview:mostrarPreview,
   limparPreviews,clearPreviews:limparPreviews,
   actionbar:t=>showActionBar(t),mostrarActionBar:t=>showActionBar(t),
   barraProgresso:(pct,texto)=>showProgressBar(pct,texto),
   progressBar:(pct,texto)=>showProgressBar(pct,texto),
   registrarComando:registrar,
   live:liveBridge,
   webdisplay:webDisplay,webDisplay,
   mensagem:t=>{try{chat(String(t??''))}catch{}},
   titulo:(t,sub2)=>showTitle(String(t??''),sub2?String(sub2):''),
   comando:cmd=>{const text=String(cmd??'').trim();
    if(runCustomCommand(text,localPlayer()))return{successCount:1};
    try{if(typeof runCmd==='function')runCmd(text.startsWith('/')?text:'/'+text)}
    catch{return{successCount:0}}
    return{successCount:1}},
   darItem:(item,n)=>localPlayer().darItem(item,n),
   abrirUI:nome=>openScreen(String(nome??''),{pack:sc.pack,tex:sc.tex}),
   fecharUI:()=>closeOverlay(false),
   console:{log:(...a)=>{try{chat(a.map(String).join(' '))}catch{}},
    warn:(...a)=>{try{chat(a.map(String).join(' '))}catch{}},
    error:(...a)=>reportScript(sc,new Error(a.map(String).join(' ')))}};
  api.__orig={aoClicar:api.aoClicar,aoEvento:api.aoEvento};
  return api}
 function startScript(pk,sc0,tex){
  const sc={pack:pk.name,script:sc0.name,tex,
   handlers:{before:{},after:{}},timers:new Set(),commands:new Set()};
  scripts.push(sc);
  let code=String(sc0.code||'');
  code=code.replace(/^\s*import\s+[^;]*?from\s+["']@minecraft\/(server|server-ui)["'];?\s*$/gm,'')
           .replace(/^\s*export\s+(?=(const|let|var|function|class)\s)/gm,'');
  if(/^\s*import\s/m.test(code)){
   reportScript(sc,new Error('import de arquivo que não está no plugin. Confira se o arquivo importado foi exportado junto no .minipack.'));
   return}
  const api=buildApi(sc);
  code+='\n;try{if(typeof aoClicar==="function"&&aoClicar!==__orig.aoClicar)__reg("aoClicar",aoClicar)}catch(e){}'
   +'\n;try{if(typeof aoEvento==="function"&&aoEvento!==__orig.aoEvento)__reg("aoEvento",aoEvento)}catch(e){}';
  try{
   const names=Object.keys(api);
   const AF=Object.getPrototypeOf(async function(){}).constructor;
   const fn=new AF(...names,'window','document','fetch','XMLHttpRequest',
    'WebSocket','importScripts','localStorage','indexedDB','navigator',
    'location','self','globalThis','"use strict";\n'+code);
   const r=fn.call(Object.freeze(Object.create(null)),
    ...names.map(k=>api[k]),
    undefined,undefined,undefined,undefined,undefined,undefined,
    undefined,undefined,undefined,undefined,undefined,undefined);
   if(r&&r.catch)r.catch(e=>reportScript(sc,e));
  }catch(e){reportScript(sc,e)}}
 function stopScripts(){liveBridge.desconectar(true);
  for(const sc of scripts)for(const id of sc.timers){
   clearTimeout(id);clearInterval(id)}
  scripts.length=0;customCommands.clear();simPlayers.clear();
  handledBlocks.clear();packScreens.clear();limparPreviews();wdLimpar();
  resetRealUI();
  gameUI={hud:[],chat:[],title:[]};renderGameUI()}
 const stopWorkers=stopScripts; /* nome antigo, mesmo comportamento */
 /* hook de teste (probe): outro jogador simulado passando pelos mesmos
    beforeEvents do motor; nao e API de script de pack. */
 const testHooks={
  simPlayer(name,pos){
   name=String(name);
   if(!simPlayers.has(name)){
    const gpos=pos?[pos[0]+_ox(),pos[1],pos[2]+_oz()]:[0,0,0];
    simPlayers.set(name,{name,pos:gpos,hp:20,
     mode:'survival',dead:false,inv:Array(36).fill(null),dim:'overworld'});
    const p=simPlayerObj(name);
    emit('playerJoin',{player:p});emit('playerSpawn',{player:p})}
   else if(pos)simPlayers.get(name).pos=[pos[0]+_ox(),pos[1],pos[2]+_oz()];
   return simPlayerObj(name)},
  simBreak(name,cell){
   const p=this.simPlayer(name),s=simPlayers.get(String(name));
   if(s.dead||s.mode==='spectator'||s.mode==='adventure')return false;
   const id=typeof get==='function'?get(cell[0],cell[1],cell[2]):0;
   if(!id)return false;
   if(fireBefore('playerBreakBlock',{player:p,blockCell:cell,blockId:id}))
    return false;
   edit(cell[0],cell[1],cell[2],0);
   emit('playerBreakBlock',{player:p,blockCell:cell,blockId:id});
   return true},
  simPlace(name,cell,slug){
   const p=this.simPlayer(name),s=simPlayers.get(String(name));
   if(s.dead||s.mode==='spectator'||s.mode==='adventure')return false;
   const id=idOfSlug(slug);if(!id)return false;
   if(fireBefore('playerPlaceBlock',{player:p,blockCell:cell,blockId:id,
    itemStack:new ItemStack('minecraft:'+slugNorm(slug),1)}))return false;
   edit(cell[0],cell[1],cell[2],id);
   emit('playerPlaceBlock',{player:p,blockCell:cell,blockId:id});
   return true},
  simOpenChest(name,cell){
   const p=this.simPlayer(name);
   const id=typeof get==='function'?get(cell[0],cell[1],cell[2]):0;
   return !fireBefore('containerOpen',{player:p,blockCell:cell,
    blockId:id,containerType:'chest'})},
  simInteract(name,cell){
   const p=this.simPlayer(name);
   const id=typeof get==='function'?get(cell[0],cell[1],cell[2]):0;
   return !fireBefore('playerInteractWithBlock',{player:p,
    blockCell:cell,blockId:id})},
  simHurt(name,dmg,attackerName){
   const p=this.simPlayer(name),s=simPlayers.get(String(name));
   if(s.dead||s.mode==='spectator'||s.mode==='creative')return false;
   const att=attackerName?playerByName(attackerName)||this.simPlayer(attackerName):null;
   const src={cause:att?'melee':'script',damagingEntity:att};
   if(fireBefore('entityHurt',{entity:p,player:p,damage:dmg,
    damageSource:src}))return false;
   s.hp=Math.max(0,s.hp-dmg);
   emit('entityHurt',{entity:p,player:p,damage:dmg,damageSource:src});
   if(s.hp<=0)p.kill();
   return true},
  simState(name){
   const s=simPlayers.get(String(name));if(!s)return null;
   const p=simPlayerObj(String(name));
   return{name:s.name,hp:s.hp,dead:s.dead,mode:p.getGameMode(),
    pos:s.pos.slice(),team:playerRecord(s.name).team,
    inv:s.inv.filter(Boolean).map(x=>({slug:slugOfId(x.id),n:x.n}))}}};

 /* 0.74: elemento real da tela editado no Maker (real:true) */
 const REAL_SEL={
  hud:{joy:'#joy',jump:'.tb[data-b=jump]',sneak:'.tb[data-b=sneak]',
   sprint:'.tb[data-b=sprint]',break:'.tb[data-b=break]',
   place:'.tb[data-b=place]',drop:'.tb[data-b=drop]',
   offuse:'.tb[data-b=offuse]',camera:'.tb[data-b=camera]',
   chat_btn:'.tb[data-b=chat]',pause:'.tb[data-b=pause]',
   hotbar:'#hotbar',hearts:'#hearts',food:'#food',xp:'#xp',
   cross:'#cross',info:'#info'},
  chat:{voltar:'#cbar [data-close]',titulo_chat:'#cbar b',
   silenciar:'#cmute',mensagens:'#cmain',campo:'#chatin',
   barra:'#cslash',enviar:'#chatsend',fundo_chat:'#chat'},
  title:{logo:'#title h1',splash:'#splash',
   jogar:'#title .menu [data-go=worlds]',
   vestiario:'#title .menu [data-go=wardrobe]',loja:'#title .menu [data-go=wardrobe]',
   ajustes:'#title .menu [data-go=settings]',
   amigos:'#socialbtn',social:'#socialbtn',
   plugins:'#title .menu [data-go=plugins]',conta:'#accountbtn',
   gravar:'#title .menu [data-go=record]',perfil:'#profilecard',nick:'#profilecard',
   conquistas:'#achbtn',versao:'#gamever',personagem:'#titlestage',
   fundo_title:'#title'}};
 const REAL_ICON=new Set(['jump','sneak','sprint','break','place',
  'camera','chat_btn','pause','joy','hotbar','hearts','food','xp',
  'mensagens','personagem','fundo_chat','fundo_title']);
 let realOrig=new Map();
 function resetRealUI(){
  for(const[el,o]of realOrig){el.style.cssText=o.css;
   if(o.html!==null)el.innerHTML=o.html;
   if(o.ph!==null&&'placeholder'in el)el.placeholder=o.ph}
  realOrig=new Map()}
 function applyRealUI(){
  for(const scr of GAME_SCREENS)for(const c of gameUI[scr]||[]){
   if(!c||!c.real||!c.id)continue;
   const sel=(REAL_SEL[scr]||{})[c.id];if(!sel)continue;
   const el=document.querySelector(sel);if(!el)continue;
   if(!realOrig.has(el))realOrig.set(el,{css:el.style.cssText,
    html:REAL_ICON.has(c.id)?null:el.innerHTML,
    ph:'placeholder'in el?el.placeholder:null});
   if(c.visible===false){el.style.setProperty('display','none','important');
    continue}
   el.style.removeProperty('display');
   if(c.id!=='fundo_chat'&&c.id!=='fundo_title'){
    /* editor e 320x180: converte pra % da tela real do aparelho */
    el.style.position='fixed';
    el.style.left=((+c.x||0)/3.2)+'%';el.style.top=((+c.y||0)/1.8)+'%';
    el.style.right='auto';el.style.bottom='auto';el.style.margin='0';
    el.style.transform='none';el.style.zIndex='30';
    if(c.w)el.style.width=((+c.w)/3.2)+'%';
    if(c.h)el.style.height=((+c.h)/1.8)+'%';
    if(c.id==='logo')el.style.fontSize=((+c.h||32)/1.8*.8)+'vh'}
   if(c.id==='campo'&&typeof c.text==='string')el.placeholder=c.text;
   else if(typeof c.text==='string'&&
    (!REAL_ICON.has(c.id)||c.text))el.textContent=c.text}}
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
    if(!c||typeof c!=='object'||c.real)continue;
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
  applyRealUI();
  syncGameUI()}
 function syncGameUI(){
  applyRealUI(); /* motor reposiciona a HUD: elemento real editado volta */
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
 /* clique de usar bloco: tela propria do bloco / script filtrado consome.
    O before playerInteractWithBlock ja foi chamado no doPlace (motor);
    aqui so decide se o clique foi consumido. */
 function blockUse(id,pos){
  const slug=(()=>{try{return slugOf(id)}catch{return ''}})();
  const def=typeof BLOCKUI!=='undefined'?BLOCKUI[id]:null;
  if(def){openScreen(def,{pos});return true}
  if(slug&&handledBlocks.has(slug))return true;
  return false}
 function uiOpened(kind,title){emit('uiOpen',{screen:kind,title:title||titleFor(kind)})}

 loadDefs();
 return {defs:()=>defs,components:()=>components,titleFor,showForm,openScreen,close:()=>closeOverlay(true),
  registerPacks,stopWorkers,stopScripts,blockUse,uiOpened,emit,showError,showTitle,
  before:fireBefore,after:emit,customCommand:runCustomCommand,
  previews:previewList,mostrarPreview,limparPreviews,
  showActionBar,showProgressBar,barraProgressoTexto,
  playerLocal:localPlayer,playerRemote:remotePlayer,playerByName,
  blockObj:mkBlock,entityObj:m=>new Entity(m),heldStack,
  stackObj:(id,n)=>mkStack(id,n),worldEntered,
  screens:()=>[...packScreens.keys()],handledBlocks:()=>[...handledBlocks],
  gameUI:()=>gameUI,syncGameUI,
  scriptCount:()=>scripts.length,workerCount:()=>scripts.length,
  __test:testHooks};
})();
