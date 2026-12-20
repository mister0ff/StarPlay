// Trava contra bugs antigos voltarem: roda antes de entregar zip
const fs=require('fs');const e=fs.readFileSync('js/engine.js','utf8'),b=fs.readFileSync('blocks/blocks.json','utf8');
const checks=[
 ['drop cai no criativo',e.includes('dropTick(dt);if(surv())orbTick(dt)')],
 ['drop multiplayer nao flutua (gravidade local)',e.includes('gravidade local sempre')],
 ['bate em mob no criativo',e.includes('swing();if(hitMob())return;')],
 ['shader original (sem vtc)',!e.includes('vtc')&&e.includes('col*=tp[int(ti)]')],
 ['grama tint original',b.includes('"#9dff00"')],
 ['crack some ao parar',e.includes("Net.sendCrk([0,0,0],-1)")],
 ['remap de IDs multiplayer',e.includes('buildRemap')],
 ['save do convidado',e.includes("store.set('guest'")],
 ['goal desloca no rebase',e.includes('if(e.goal){e.goal[0]-=dx')],
 ['areia visual do convidado',e.includes('vis:1')],
 ['tela atualizacao pendente',fs.readFileSync('minicraft.html','utf8').includes('updpend')],
 ['log de lag no F3',e.includes('LAGLOG')],
 ['save convidado por mundo (wid persistente)',e.includes('wid:world.wid')&&e.includes("const wid='w'")],
 ['luz em regioes separadas (sem caixa gigante)',e.includes('LBS.push([a,b,c,d])')],
 ['resolucao dinamica sem piscar',e.includes('frame._hiT')],
 ['offhand sem hotbar por quadro nem maos trocadas',e.includes('hbDirty=true')&&e.includes('if(hbDirty){hbDirty=false;renderHotbar()}')],
 ['icone de bloco em cache',e.includes('iconCache[id]=iconRaw(id)')],
 ['mascara de encantado em cache',e.includes('gmaskCache[id]=u')],
 ['emotes: 20 com basicos liberados',e.includes("['dancar','Dançar','💃',1]")&&e.includes("['sentar','Sentar','🪑',1]")&&e.includes("['headspin','Headspin','🤸',0]")],
 ['emotes: tecla B e painel',e.includes("e.code==='KeyB'")&&fs.readFileSync('minicraft.html','utf8').includes('id="emotegrid"')],
 ['emotes: F7 nos assistentes',e.includes("F7:'Emotes")&&e.includes('%7+1')],
 ['emotes: sync multiplayer',e.includes('em:myEmote?emoteIdx(myEmote.id)+1:0')&&e.includes('p.emote=em')],
 ['emotes: vestiario no mundo volta pra pausa',e.includes("go(world?'pause':'title')")&&fs.readFileSync('minicraft.html','utf8').includes('id="wardemotegrid"')],
 ['emotes: para ao andar/pular/atacar',e.includes('held.jump||Math.hypot(me.vel[0]')&&e.includes('const swing=()=>{stopEmote();')],
];
let fail=0;for(const [n,ok] of checks){console.log((ok?'OK  ':'FALHA ')+n);if(!ok)fail++}
process.exit(fail?1:0);
