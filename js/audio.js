'use strict';
/* ---------- áudio ----------
   Sons vêm dos JSON (blocks: place/break/interact/step/hit, mobs: hit/death/ambient/attack).
   Sem arquivo (ou arquivo que não carregou) o bloco usa um som sintético de fallback. */
let audio,masterGain;const actx=()=>audio=audio||new AudioContext();
/* tudo passa pelo master: a gravacao de video pega o audio interno daqui */
function audioDest(a){if(!masterGain){masterGain=a.createGain();masterGain.connect(a.destination)}return masterGain}
function recAudioDest(){const a=actx();return{ctx:a,node:audioDest(a)}}
/* navegador só libera som depois de um toque: destrava no primeiro gesto (e de novo se suspender) */
function audioUnlock(){try{const a=actx();if(a.state==='suspended')a.resume()}catch{}}
for(const ev of ['pointerdown','touchend','click','keydown'])addEventListener(ev,audioUnlock,true);
function blip(freq){if(!cfg.vol)return;try{const a=actx(),o=a.createOscillator(),g=a.createGain();o.type='square';o.frequency.value=freq;g.gain.setValueAtTime(cfg.vol*.12,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.08);o.connect(g).connect(audioDest(a));o.start();o.stop(a.currentTime+.09)}catch{}}
let noiseBuf;
function sfx(kind,vol=1){if(!cfg.vol)return;try{const a=actx();
 if(!noiseBuf){noiseBuf=a.createBuffer(1,a.sampleRate*.16|0,a.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**3}
 const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),[type,freq]={stone:['bandpass',1500],wood:['bandpass',420],soft:['lowpass',750],sand:['highpass',2400],glass:['highpass',4800]}[kind]||['lowpass',750];
 s.buffer=noiseBuf;s.playbackRate.value=.85+Math.random()*.3;f.type=type;f.frequency.value=freq;g.gain.value=cfg.vol*.55*vol;s.connect(f).connect(g).connect(audioDest(a));s.start()}catch{}}

/* arquivos de som: path -> AudioBuffer | null (falhou) | Promise (carregando) */
const sndBuf=new Map();
function sndLoad(path){let v=sndBuf.get(path);if(v!==undefined)return Promise.resolve(v); /* 0.49: sempre Promise — buffer em cache quebrava o .then do loop da elitra na 2a vez */
 v=fetch(FILEMAP.get(fkey(path))||path).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>actx().decodeAudioData(b)).then(buf=>(sndBuf.set(path,buf),buf)).catch(()=>(sndBuf.set(path,null),null));
 sndBuf.set(path,v);return v}
function sndPreload(list){if(location.protocol==='file:')return;for(const p of list)sndLoad(p)}
function startBuf(buf,vol,pitch){try{const a=actx(),s=a.createBufferSource(),g=a.createGain();s.buffer=buf;s.playbackRate.value=pitch;g.gain.value=Math.min(1,cfg.vol*vol*1.2);s.connect(g).connect(audioDest(a));s.start()}catch{}}
/* toca um arquivo sorteado da lista; devolve false se não há arquivo utilizável (aí vale o fallback) */
const GSND={click:['sounds/click.ogg'],equip:['sounds/items/equip_item.ogg'],firework:[],pick:['pick_item','pick','item_pick','pickup','pegar_item'].flatMap(n=>['ogg','mp3','wav'].map(x=>'sounds/'+n+'.'+x)),hit_player:['hit_player','player_hit','hit','hurt','dano_player'].flatMap(n=>['ogg','mp3','wav'].map(x=>'sounds/'+n+'.'+x))};
/* sons globais em sounds/: toca o primeiro arquivo existente; senão devolve false (fallback sintético) */
function gsnd(kind,vol=1){const l=GSND[kind]||[];for(const p of l){const v=sndBuf.get(p);if(v instanceof AudioBuffer){if(cfg.vol)startBuf(v,vol,.96+Math.random()*.08);return true}}return false}
setTimeout(()=>{if(location.protocol!=='file:'){for(const k in GSND)for(const p of GSND[k])sndLoad(p)}},1500);
function playFile(list,vol=1){if(!list||!list.length)return false;if(!cfg.vol)return true;
 const path=list[Math.random()*list.length|0],v=sndBuf.get(path),pitch=.94+Math.random()*.12;
 if(v===null)return false;
 if(v instanceof AudioBuffer){startBuf(v,vol,pitch);return true}
 if(location.protocol==='file:')return false;
 sndLoad(path).then(b=>b&&startBuf(b,vol,pitch));return true}
/* bloco: place / break / interact / step / hit */
const matOf=id=>SOUND[bs(id)]||'stone'; /* 0.61: sem som definido = stone (pedido dele) */
const STONE_SND={place:['sounds/blocks/stone.ogg'],break:['sounds/blocks/stone.ogg'],step:['sounds/blocks/stone_step.ogg'],interact:['sounds/blocks/stone_interact.ogg'],hit:['sounds/blocks/stone_hit.ogg']};
const sndLast={};function snd(id,ev,vol=1){const now=performance.now(),k=ev;if(now-(sndLast[k]||0)<45)return;sndLast[k]=now;const s=BSND[bs(id)],f=s&&s[ev];if(f&&playFile(f,vol))return;
 if(!s&&!SOUND[bs(id)]&&STONE_SND[ev]&&playFile(STONE_SND[ev],vol))return; /* 0.61: bloco sem som nenhum usa os arquivos de stone */
 if(ev==='hit')return; /* hit so madeira (planks_hit) e pedra (stone_hit) do JSON; sem som definido cai no stone_hit acima (0.61) */
 sfx(matOf(id),vol)}
/* mob: hit / death / ambient / attack, com queda de volume pela distância (pos local) */
function mobSnd(type,ev,pos,vol=1){const K=MOBS[type],f=K&&K.sounds&&K.sounds[ev];if(!f)return;
 let v=vol*((cfg.entVol??100)/100); /* 0.85: slider Entidades */ if(v<=0)return;if(pos){const d=Math.hypot(pos[0]-me.pos[0],pos[1]-me.pos[1],pos[2]-me.pos[2]);v*=Math.max(0,1-d/24);if(v<.03)return}playFile(f,v)}
/* ambiente: toca em tempo aleatório dentro de ambient_interval; depois de tocar espera no mínimo ambient_cooldown */
function ambientTick(m,K,dt){if(!K.sounds||!K.sounds.ambient)return;const mx=Math.max(K.ambCool,K.ambMax);
 if(m.amb===undefined)m.amb=Math.random()*mx;m.amb-=dt;
 if(m.amb<=0){m.amb=K.ambCool+Math.random()*(mx-K.ambCool);mobSnd(m.type,'ambient',m.pos,.9)}}

/* pre-carrega os sons dos blocos aos poucos (sem travar ao quebrar) */
setTimeout(()=>{if(location.protocol==='file:')return;const list=[...SNDS];let i=0;const step=()=>{for(let n=0;n<4&&i<list.length;n++,i++)sndLoad(list[i]);if(i<list.length)setTimeout(step,120)};step()},2500);

/* 0.48 loop continuo (elitra planando): um por chave, para sem vazar */
const loopSnds={};
function startLoopSnd(key,path,vol=.35){if(loopSnds[key]||!cfg.vol)return;loopSnds[key]={pending:true};
 sndLoad(path).then(buf=>{const cur=loopSnds[key];if(!cur||!cur.pending)return;
  if(!buf){delete loopSnds[key];return}
  try{const ac=actx(),s=ac.createBufferSource(),g=ac.createGain();s.buffer=buf;s.loop=true;
   g.gain.value=Math.min(1,cfg.vol*vol*1.2);s.connect(g).connect(audioDest(ac));s.start();
   loopSnds[key]={src:s,gain:g}}catch{delete loopSnds[key]}})}
function stopLoopSnd(key){const cur=loopSnds[key];delete loopSnds[key];
 if(cur&&cur.src){try{cur.gain.gain.setTargetAtTime(0,actx().currentTime,.05);
  const s=cur.src;setTimeout(()=>{try{s.stop()}catch{}},180)}catch{try{cur.src.stop()}catch{}}}}

/* 0.80: click.ogg dele ao clicar em botao de UI (button/.btn), volume do jogo; 0.97: tambem ao clicar em mundo (.world na lista) */
function uiClick(){if(!cfg.vol)return;const v=sndBuf.get('sounds/click.ogg');
 if(v instanceof AudioBuffer)startBuf(v,1,1);
 else if(v===undefined&&location.protocol!=='file:')sndLoad('sounds/click.ogg').then(b=>b&&startBuf(b,1,1))}
document.addEventListener('pointerdown',e=>{const b=e.target&&e.target.closest&&e.target.closest('button,.btn,.world');
 if(b&&!b.disabled)uiClick()},true);

/* 0.85: musica de fundo "porcelain horizon" (arquivo dele) em loop.
   Nao trava a abertura: o elemento so e criado/tocado no primeiro
   toque/clique/tecla (exigencia do navegador p/ autoplay com som).
   Volume = slider "Musica do jogo" 0-100 (cfg.music, salvo). */
let musicEl=null;
function musicApply(){if(musicEl)musicEl.volume=Math.max(0,Math.min(1,(cfg.music??100)/100))}
function musicStart(){try{
 if(!musicEl){musicEl=new Audio('sounds/porcelain_horizon.mp3');musicEl.loop=true;musicEl.preload='auto';musicApply()}
 if(musicEl.paused)musicEl.play().catch(()=>{})}catch{}}
window.musicApply=musicApply;
for(const ev of ['pointerdown','touchend','click','keydown'])addEventListener(ev,musicStart,true);

/* 0.97: hover ao passar toque ou mouse por cima dos botoes (visual dele
   via classe .hov no CSS), SEM tocar som no hover — som so no clique. */
(()=>{const sel='button,.btn,.world';let cur=null;
 const set=b=>{if(cur===b)return;if(cur)cur.classList.remove('hov');cur=b;if(cur)cur.classList.add('hov')};
 document.addEventListener('pointerover',e=>{const b=e.target&&e.target.closest&&e.target.closest(sel);if(b&&!b.disabled)set(b)},true);
 document.addEventListener('pointerout',e=>{const b=e.target&&e.target.closest&&e.target.closest(sel);if(b&&b===cur&&!(e.relatedTarget&&b.contains(e.relatedTarget)))set(null)},true);
 document.addEventListener('pointerdown',e=>{const b=e.target&&e.target.closest&&e.target.closest(sel);if(b&&!b.disabled)set(b)},true);
 for(const ev of ['pointerup','pointercancel'])document.addEventListener(ev,()=>setTimeout(()=>set(null),120),true);
})();
