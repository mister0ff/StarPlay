'use strict';
/* ---------- Gravar vídeo (experimental) ----------
   Desligado = custo zero: nenhum timer roda sem gravar.
   FPS estável gravando: resolução do canvas TRAVADA no início (REC_SIZE),
   resolução dinâmica desligada durante a gravação, captureStream só no FPS
   escolhido, bitrate moderado e chunks a cada 2s (menos trabalho por quadro).
   (Replay Mod removido por enquanto — foi só teste pra futuramente.) */
const Recorder=(()=>{
 const $=id=>document.getElementById(id);
 cfg.rec=Object.assign({q:720,fps:30,audio:'interno'},cfg.rec||{});
 delete cfg.rec.replay;
 let vid=null,indT=null;
 const fmt=s=>{s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
 const dl=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)};
 const stamp=()=>new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
 function indicator(){
  const el=$('recind');if(!el)return;
  el.style.display=vid?'block':'none';
  if(vid&&!indT){const upd=()=>{el.textContent='🔴 REC '+fmt((performance.now()-vid.t0)/1000)+' vídeo'};
   upd();indT=setInterval(upd,1000)}
  if(!vid&&indT){clearInterval(indT);indT=null}
 }
 function cleanup(){
  window.REC_DPR=null;window.REC_SIZE=null;
  if(vid){if(vid.mic)vid.mic.getTracks().forEach(t=>t.stop());
   if(vid.dest)try{recAudioDest().node.disconnect(vid.dest)}catch{}}
 }
 async function startVideo(){
  if(vid)return stopVideo();
  if(!world)return toast('Entra num mundo primeiro pra gravar');
  if(!cv.captureStream||typeof MediaRecorder==='undefined')
   return toast('Este navegador não suporta gravar vídeo (MediaRecorder)');
  const q=+cfg.rec.q||720,fps=+cfg.rec.fps||30;
  /* trava resolução: altura = qualidade, largura pela proporção atual.
     Canvas não muda de tamanho no meio e a resolução dinâmica não mexe. */
  const h=Math.min(q,cv.height||q),w=Math.round(h*VW()/VH()/2)*2; /* nunca amplia alem do nativo: gravar nao derruba FPS */
  window.REC_SIZE=[w,h];window.REC_DPR=h/VH();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  let stream;
  try{stream=cv.captureStream(fps)}catch(e){cleanup();return toast('Não consegui capturar a tela: '+(e.message||e))}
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
  /* MP4/H.264 primeiro: no celular costuma codificar no hardware (leve).
     VP8/WebM pode cair pra software e derrubar o FPS gravando. */
  const mime=['video/webm;codecs=vp8,opus','video/webm','video/mp4']
   .find(m=>{try{return MediaRecorder.isTypeSupported(m)}catch{return false}});
  const bits={480:2.5e6,720:4e6,1080:8e6,1440:14e6,2160:24e6}[q]||4e6;
  let mr;try{mr=new MediaRecorder(stream,{mimeType:mime||undefined,videoBitsPerSecond:bits,audioBitsPerSecond:128000})}
  catch(e){vid={mic,dest};cleanup();vid=null;return toast('MediaRecorder recusou: '+(e.message||e))}
  vid={mr,chunks:[],t0:performance.now(),mic,dest,stream,q};
  mr.ondataavailable=e=>{if(e.data&&e.data.size)vid.chunks.push(e.data)};
  mr.onstop=()=>{
   const ext=(mr.mimeType||'').includes('mp4')?'mp4':'webm';
   dl(new Blob(vid.chunks,{type:mr.mimeType||'video/webm'}),'minicraft-'+stamp()+'.'+ext);
   cleanup();vid=null;indicator();render();toast('Vídeo salvo 📹');
  };
  mr.start(2000);
  indicator();render();go(null);
  toast('Gravando '+q+'p'+(q>=2160?' (4K pesa — pode travar aparelho fraco)':''));
 }
 function stopVideo(){if(vid&&vid.mr.state!=='inactive')vid.mr.stop()}
 function render(){
  const q=$('recq');if(!q)return;
  q.value=String(cfg.rec.q);$('recfps').value=String(cfg.rec.fps);$('recaudio').value=cfg.rec.audio;
  $('recstart').textContent=vid?'⏹ Parar vídeo (salva .webm)':'🔴 Iniciar vídeo';
  $('recstate').textContent=vid?'Gravando vídeo '+vid.q+'p · resolução travada pra FPS estável.':
   !world?'Entra num mundo pra gravar (config fica salva).':'Pronto pra gravar neste mundo.';
 }
 function bind(){
  const save=()=>{cfg.rec={q:+$('recq').value,fps:+$('recfps').value,audio:$('recaudio').value};saveCfg()};
  for(const id of['recq','recfps','recaudio'])$(id).onchange=save;
  $('recstart').onclick=()=>{save();startVideo()};
  $('recback').onclick=()=>go(world?'pause':'title');
 }
 bind();
 return{render};
})();
window.Recorder=Recorder;
