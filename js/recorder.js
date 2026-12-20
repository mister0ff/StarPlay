'use strict';
/* ---------- Gravar + Replay Mod (experimental) ----------
   Desligado = custo zero: nenhum timer/intervalo/amostra roda sem gravar ou
   reproduzir. Video: canvas.captureStream + MediaRecorder (baixa .webm).
   Replay: snapshot do mundo (seed+edits ou blocos) + amostras 10x/s do
   player/entidades + edits de bloco com tempo; o replayer reconstrói o
   estado em qualquer tempo (seek pra trás refaz edits a partir do snapshot). */
const Recorder=(()=>{
 const $=id=>document.getElementById(id);
 cfg.rec=Object.assign({q:1080,fps:30,audio:'interno',replay:true},cfg.rec||{});
 let vid=null;      // {mr,chunks,t0,timer,mic,dest,stream}
 let rep=null;      // gravando replay {t0,data,timer}
 let play=null;     // reproduzindo {data,t,playing,speed,cam,editIdx,lastT,item,emote,ghost}
 const fmt=s=>{s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
 const dl=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)};
 const stamp=()=>new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');

 /* indicador REC (só existe timer enquanto grava) */
 let indT=null;
 function indicator(){
  const el=$('recind');if(!el)return;
  const on=!!(vid||rep);
  el.style.display=on?'block':'none';
  if(on&&!indT){const upd=()=>{const t0=Math.min(vid?vid.t0:1e15,rep?rep.t0:1e15);
    el.textContent='🔴 REC '+fmt((performance.now()-t0)/1000)+(vid?' vídeo':'')+(rep?' replay':'')};
   upd();indT=setInterval(upd,500)}
  if(!on&&indT){clearInterval(indT);indT=null}
 }

 /* ---------- vídeo ---------- */
 async function startVideo(){
  if(vid)return stopVideo();
  if(!world)return toast('Entra num mundo primeiro pra gravar');
  if(!cv.captureStream||typeof MediaRecorder==='undefined')
   return toast('Este navegador não suporta gravar vídeo (MediaRecorder)');
  const q=+cfg.rec.q||1080,fps=+cfg.rec.fps||30;
  window.REC_DPR=q/VH(); /* frame() usa isso pra renderizar na resolução pedida */
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  let stream;
  try{stream=cv.captureStream(fps)}catch(e){window.REC_DPR=null;return toast('Não consegui capturar a tela: '+(e.message||e))}
  let mic=null,dest=null;
  try{
   const mode=cfg.rec.audio;
   if(mode!=='mudo'){
    const {ctx,node}=recAudioDest();dest=ctx.createMediaStreamDestination();
    if(mode==='interno'||mode==='ambos')node.connect(dest);
    if(mode==='externo'||mode==='ambos'){
     mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
     ctx.createMediaStreamSource(mic).connect(dest);
    }
    dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
   }
  }catch(e){toast('Áudio não entrou ('+(e.message||e)+') — gravando só vídeo')}
  const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4']
   .find(m=>{try{return MediaRecorder.isTypeSupported(m)}catch{return false}});
  const bits={720:8e6,1080:16e6,1440:24e6,2160:45e6}[q]||16e6;
  let mr;try{mr=new MediaRecorder(stream,{mimeType:mime||undefined,videoBitsPerSecond:bits,audioBitsPerSecond:192000})}
  catch(e){window.REC_DPR=null;if(mic)mic.getTracks().forEach(t=>t.stop());return toast('MediaRecorder recusou: '+(e.message||e))}
  vid={mr,chunks:[],t0:performance.now(),mic,dest,stream,q};
  mr.ondataavailable=e=>{if(e.data&&e.data.size)vid.chunks.push(e.data)};
  mr.onstop=()=>{
   const ext=(mr.mimeType||'').includes('mp4')?'mp4':'webm';
   dl(new Blob(vid.chunks,{type:mr.mimeType||'video/webm'}),'minicraft-'+stamp()+'.'+ext);
   if(vid.mic)vid.mic.getTracks().forEach(t=>t.stop());
   try{recAudioDest().node.disconnect(vid.dest)}catch{}
   vid=null;window.REC_DPR=null;indicator();render();toast('Vídeo salvo 📹');
  };
  mr.start(1000);
  if(cfg.rec.replay&&!rep)startReplay();
  indicator();render();go(null);
  toast('Gravando '+q+'p'+(q>=2160?' (4K pesa — pode travar aparelho fraco)':''));
 }
 function stopVideo(){if(vid&&vid.mr.state!=='inactive')vid.mr.stop()}

 /* ---------- replay: gravar ---------- */
 const r2=v=>Math.round(v*100)/100;
 function snapshot(){
  const d={v:1,kind:'minicraft-replay',name:world.name||'Mundo',date:Date.now(),
   inf:world.inf?1:0,seed:world.seed|0,o:world.o||{},survival:world.survival?1:0,
   start:global_(me.pos).map(r2),samples:[],blockEdits:[],dur:0};
  if(world.inf){d.edits0=flatEdits();d.flow0=[...world.flow].flatMap(([k,id])=>[...k.split(',').map(Number),id])}
  else d.blocks=pack(world.blocks);
  return d;
 }
 function sample(){
  if(!rep)return;if(!world)return stopReplay();
  const t=(performance.now()-rep.t0)/1000,d=rep.data;
  if(t>1800||d.blockEdits.length>200000){toast('Replay cheio (limite experimental) — parando');return stopReplay()}
  const g=global_(me.pos);
  d.samples.push([r2(t),r2(g[0]),r2(g[1]),r2(g[2]),r2(me.yaw),r2(me.pitch),r2(me.body),r2(me.phase),r2(me.amp),
   me.cam|0,heldId()||0,myEmote?emoteIdx(myEmote.id)+1:0,r2(world.time||0),world.days||0,
   mobs.slice(0,24).map(m=>{const p=global_(m.pos);return[m.type,r2(p[0]),r2(p[1]),r2(p[2]),r2(m.yaw||0)]}),
   drops.slice(0,32).map(x=>{const p=global_(x.pos);return[x.id,x.n,r2(p[0]),r2(p[1]),r2(p[2])]}),
   [...Net.players.values()].slice(0,16).map(p=>[p.info.name||'',r2(p.goal[0]),r2(p.goal[1]),r2(p.goal[2]),r2(p.yaw||0),r2(p.pitch||0),p.item||0,p.emote||0])]);
  d.dur=r2(t);
 }
 function startReplay(){
  if(rep)return stopReplay();
  if(!world)return toast('Entra num mundo primeiro pra gravar o replay');
  if(world.replay)return toast('Você já está no replayer');
  rep={t0:performance.now(),data:snapshot(),timer:setInterval(sample,100)};
  sample();indicator();render();toast('Replay gravando 🎬 (experimental)');
 }
 /* edits de bloco durante a gravação (wrap: 1 if por setBlock) */
 const _setBlock=setBlock;
 setBlock=function(x,y,z,id){
  const old=world?get(x,y,z):0;
  _setBlock(x,y,z,id);
  if(rep&&world&&!world.replay&&old!==id)
   rep.data.blockEdits.push([r2((performance.now()-rep.t0)/1000),x+(world.ox||0),y,z+(world.oz||0),id]);
 };
 function idb(mode,fn){return new Promise(res=>{
  try{const rq=indexedDB.open('minicraft-replay',1);
   rq.onupgradeneeded=()=>rq.result.createObjectStore('r');
   rq.onerror=()=>res(null);
   rq.onsuccess=()=>{const db=rq.result,tx=db.transaction('r',mode),st=tx.objectStore('r');
    const q=fn(st);q.onsuccess=()=>res(q.result);q.onerror=()=>res(null)};
  }catch{res(null)}})}
 function stopReplay(){
  if(!rep)return;
  clearInterval(rep.timer);sample();
  const d=rep.data;rep=null;indicator();render();
  const json=JSON.stringify(d);
  dl(new Blob([json],{type:'application/json'}),'minicraft-replay-'+stamp()+'.json');
  idb('readwrite',st=>st.put(json,'last'));
  toast('Replay salvo 🎬 '+fmt(d.dur)+' · '+(json.length/1048576).toFixed(1)+' MB');
 }

 /* ---------- replay: reproduzir ---------- */
 function validate(d){
  return d&&d.kind==='minicraft-replay'&&Array.isArray(d.samples)&&d.samples.length&&
   Array.isArray(d.blockEdits)&&Array.isArray(d.start)&&(d.inf||typeof d.blocks==='string');
 }
 function openReplay(d){
  if(!validate(d))return toast('Arquivo de replay inválido');
  if(vid)stopVideo();if(rep)stopReplay();
  Net.leave();
  const w={name:'🎬 '+(d.name||'Replay'),host:true,replay:true,survival:false,o:d.o||{},mods:[],
   time:0,days:0,chests:{},furn:{},cmd:{},str:{},lib:{},hp:20,food:20,xp:0,
   blocks:d.inf?new Uint8Array(N):unpack(d.blocks)};
  if(d.inf){w.inf=true;w.seed=d.seed|0;w.gen=mkGen(d.seed|0);w.edits=loadEdits(d.edits0);w.flow=loadEdits(d.flow0)}
  play={data:d,t:0,playing:true,speed:1,cam:'follow',editIdx:0,lastT:-1,item:-1,emote:-1,ghost:null,others:[]};
  enterWorld(w,d.start.slice());
  me.spec=false;me.fly=true;
  $('replaybar').style.display='flex';
  seek(0);renderBar();
  toast('Replayer 🎬 arrasta pra olhar, barra pra voltar/avançar');
 }
 function sampleAt(t){
  const s=play.data.samples;let lo=0,hi=s.length-1;
  if(t<=s[0][0])return[s[0],s[0],0];
  if(t>=s[hi][0])return[s[hi],s[hi],0];
  while(lo<hi){const m=(lo+hi)>>1;if(s[m][0]<t)lo=m+1;else hi=m}
  const b=s[lo],a=s[lo-1]||b,k=b[0]>a[0]?(t-a[0])/(b[0]-a[0]):0;
  return[a,b,Math.max(0,Math.min(1,k))];
 }
 const lerp=(a,b,k)=>a+(b-a)*k;
 function applyEdit(e){
  const[,gx,y,gz,id]=e;
  if(world.inf){world.edits.set(gx+','+y+','+gz,id);world.flow.delete(gx+','+y+','+gz)}
  const x=gx-(world.ox||0),z=gz-(world.oz||0);
  if(inb(x,y,z)&&get(x,y,z)!==id)_setBlock(x,y,z,id);
 }
 function seek(t){
  if(!play)return;
  play.t=Math.max(0,Math.min(play.data.dur||0,t));
  if(play.t<play.lastT){ /* volta: refaz do snapshot + edits até t */
   if(world.inf){world.edits=loadEdits(play.data.edits0);world.flow=loadEdits(play.data.flow0);
    play.editIdx=0;
    while(play.editIdx<play.data.blockEdits.length&&play.data.blockEdits[play.editIdx][0]<=play.t){
     const e=play.data.blockEdits[play.editIdx++];
     world.edits.set(e[1]+','+e[2]+','+e[3],e[4]);world.flow.delete(e[1]+','+e[2]+','+e[3])}
    fillWindow();computeLight();dirtyClear();markAll();
   }else{world.blocks=unpack(play.data.blocks);play.editIdx=0;
    while(play.editIdx<play.data.blockEdits.length&&play.data.blockEdits[play.editIdx][0]<=play.t)
     applyEdit(play.data.blockEdits[play.editIdx++]);
    computeLight();dirtyClear();markAll()}
  }else{
   while(play.editIdx<play.data.blockEdits.length&&play.data.blockEdits[play.editIdx][0]<=play.t)
    applyEdit(play.data.blockEdits[play.editIdx++]);
  }
  play.lastT=play.t;pose();
 }
 function pose(){
  const[a,b,k]=sampleAt(play.t);
  const gp=[lerp(a[1],b[1],k),lerp(a[2],b[2],k),lerp(a[3],b[3],k)];
  const yaw=lerp(a[4],b[4],k),pitch=lerp(a[5],b[5],k);
  play.ghost={pos:gp,yaw,pitch,body:lerp(a[6],b[6],k),phase:lerp(a[7],b[7],k),amp:lerp(a[8],b[8],k),
   item:b[10],emote:b[11]};
  play.others=b[16]||[];
  world.time=b[12];world.days=b[13];
  /* entidades do sample mais próximo */
  mobs.length=0;for(const m of b[14]||[])mobs.push({type:m[0],pos:local([m[1],m[2],m[3]]),goal:local([m[1],m[2],m[3]]),yaw:m[4],ph:play.t*6,ht:0,vel:[0,0,0]});
  drops.length=0;for(const x of b[15]||[])drops.push({id:x[0],n:x[1],pos:local([x[2],x[3],x[4]]),vel:[0,0,0],age:1});
  if(play.cam==='free')return; /* câmera livre: me.pos é da câmera, ghost é o player */
  /* janela do mundo infinito acompanha o player gravado */
  if(world.inf){const lx=gp[0]-(world.ox||0),lz=gp[2]-(world.oz||0);
   if(lx<8||lx>W-8||lz<8||lz>D-8)shiftWindow(Math.floor(gp[0]/16)*16-32,Math.floor(gp[2]/16)*16-32)}
  me.pos=local(gp);me.yaw=yaw;me.pitch=pitch;me.body=play.ghost.body;
  me.phase=play.ghost.phase;me.amp=play.ghost.amp;me.vel=[0,0,0];me.sy=me.pos[1];
  me.cam=play.cam==='follow'?1:0;me.spec=false;
  if(play.item!==b[10]){play.item=b[10];inv[sel]=b[10]?{id:b[10],n:1}:null;renderHotbar()}
  if(play.emote!==b[11]){play.emote=b[11];
   myEmote=b[11]&&EMOTES[b[11]-1]?{id:EMOTES[b[11]-1][0],t0:performance.now()}:null}
 }
 function playTick(dt){
  if(!play)return;
  if(play.playing){
   const nt=play.t+dt*play.speed;
   if(nt>=(play.data.dur||0)){seek(play.data.dur||0);play.playing=false;renderBar()}
   else seek(nt);
   const bar=$('rpseek');if(bar&&document.activeElement!==bar)bar.value=play.t;
   const tm=$('rptime');if(tm)tm.textContent=fmt(play.t)+' / '+fmt(play.data.dur||0);
  }
  if(play.cam==='free'){
   me.spec=true;me.cam=0;
   const d=dirOf(me.yaw,me.pitch),r=[Math.cos(me.yaw),0,-Math.sin(me.yaw)],sp=(held.sprint?28:12)*dt;
   const f=(held.forward?1:0)-(held.back?1:0)+(-joy.y),s=(held.right?1:0)-(held.left?1:0)+joy.x;
   me.pos[0]+=(d[0]*f+r[0]*s)*sp;me.pos[2]+=(d[2]*f+r[2]*s)*sp;
   me.pos[1]+=(d[1]*f+((held.jump?1:0)-(held.sneak?1:0)))*sp;
   me.pos[1]=Math.max(2,Math.min(H-2,me.pos[1]));me.sy=me.pos[1];
   if(world.inf&&(me.pos[0]<8||me.pos[0]>W-8||me.pos[2]<8||me.pos[2]>D-8))
    shiftWindow(Math.floor((me.pos[0]+world.ox)/16)*16-32,Math.floor((me.pos[2]+world.oz)/16)*16-32);
  }
 }
 function drawGhost(vp){
  if(!play||play.cam!=='free'||!play.ghost)return;
  const g=play.ghost,at=local(g.pos);
  drawPlayer(vp,myLook,at,g.body,g.pitch,g.phase,g.amp,...lightFor(at),
   {head:wrap(g.yaw-g.body),item:g.item,
    emote:{key:'me',id:g.emote&&EMOTES[g.emote-1]?EMOTES[g.emote-1][0]:null,t:play.t}});
  for(const p of play.others){
   const q=local([p[1],p[2],p[3]]);
   if(Math.hypot(q[0]-me.pos[0],q[2]-me.pos[2])<64)
    drawPlayer(vp,myLook,q,p[4],p[5],0,0,...lightFor(q),{item:p[6]});
  }
 }
 function exitReplay(){
  play=null;myEmote=null;mobs.length=0;drops.length=0;
  $('replaybar').style.display='none';
  world=null;$('#tags').textContent='';go('title');
 }
 function renderBar(){
  if(!play)return;
  $('rpplay').textContent=play.playing?'⏸':'▶';
  const bar=$('rpseek');bar.max=play.data.dur||0;bar.value=play.t;
  $('rptime').textContent=fmt(play.t)+' / '+fmt(play.data.dur||0);
  $('rpcam').value=play.cam;$('rpspeed').value=String(play.speed);
 }

 /* ---------- menu ---------- */
 function render(){
  const q=$('recq'),f=$('recfps'),a=$('recaudio'),rp=$('recreplay');
  if(!q)return;
  q.value=String(cfg.rec.q);f.value=String(cfg.rec.fps);a.value=cfg.rec.audio;rp.checked=!!cfg.rec.replay;
  $('recstart').textContent=vid?'⏹ Parar vídeo (salva .webm)':'🔴 Iniciar vídeo';
  $('recrepstart').textContent=rep?'⏹ Parar replay (salva .json)':'🎬 Iniciar só o Replay';
  $('recstate').textContent=
   (vid?'Gravando vídeo '+vid.q+'p · ':'')+(rep?'Gravando replay · ':'')+
   (!world?'Entra num mundo pra gravar (config fica salva).':
    world.replay?'Você está no replayer.':'Pronto pra gravar neste mundo.');
 }
 function bind(){
  const save=()=>{cfg.rec={q:+$('recq').value,fps:+$('recfps').value,
    audio:$('recaudio').value,replay:$('recreplay').checked};saveCfg()};
  for(const id of['recq','recfps','recaudio','recreplay'])$(id).onchange=save;
  $('recstart').onclick=()=>{save();startVideo()};
  $('recrepstart').onclick=()=>{save();if(rep)stopReplay();else{startReplay();if(rep)go(null)}};
  $('recback').onclick=()=>go(world?(world.replay?null:'pause'):'title');
  $('recopen').onclick=async()=>{
   const json=await idb('readonly',st=>st.get('last'));
   if(!json)return toast('Nenhum replay salvo aqui ainda — grava um ou abre o arquivo .json');
   try{openReplay(JSON.parse(json))}catch{toast('Replay salvo corrompido')}};
  $('recfile').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file)return;
   try{openReplay(JSON.parse(await file.text()))}catch{toast('Não consegui ler esse replay')}};
  /* barra do replayer */
  $('rpplay').onclick=()=>{if(!play)return;
   if(!play.playing&&play.t>=(play.data.dur||0)-.01)seek(0);
   play.playing=!play.playing;renderBar()};
  $('rpseek').oninput=e=>{if(play){seek(+e.target.value);renderBar()}};
  $('rpspeed').onchange=e=>{if(play)play.speed=+e.target.value};
  $('rpcam').onchange=e=>{if(!play)return;play.cam=e.target.value;
   if(play.cam==='free'){const g=play.ghost;me.pos=local(g.pos);me.pos[1]+=3;me.yaw=g.yaw;me.pitch=g.pitch}
   else{me.spec=false;pose()}renderBar()};
  $('rpexit').onclick=exitReplay;
  /* câmera livre: arrastar na tela gira (só no replayer) */
  let drag=null;
  cv.addEventListener('pointerdown',e=>{
   if(play&&play.cam==='free'&&!screen)drag={x:e.clientX,y:e.clientY}});
  addEventListener('pointermove',e=>{
   if(!drag)return;
   me.yaw-=(e.clientX-drag.x)*.005;me.pitch=Math.max(-1.5,Math.min(1.5,me.pitch+(e.clientY-drag.y)*.005));
   drag={x:e.clientX,y:e.clientY}});
  addEventListener('pointerup',()=>drag=null);
 }
 bind();
 return{render,playTick,drawGhost,seek,openReplay,
  /* exposto pro harness de teste */
  _test:{validate,sampleAt:()=>null,fmt}};
})();
window.Recorder=Recorder;
