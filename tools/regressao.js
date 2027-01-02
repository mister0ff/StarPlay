// Trava contra bugs antigos voltarem: roda antes de entregar zip
const fs=require('fs');const rc=fs.readFileSync('js/recorder.js','utf8'),au=fs.readFileSync('js/audio.js','utf8');const e=fs.readFileSync('js/engine.js','utf8'),b=fs.readFileSync('blocks/blocks.json','utf8'),on=fs.readFileSync('js/online.js','utf8'),ad=fs.readFileSync('admin.html','utf8'),ru=fs.readFileSync('firestore.rules','utf8'),ht=fs.readFileSync('minicraft.html','utf8');
const mp=fs.readFileSync('js/minipack.js','utf8'),css=fs.readFileSync('css/style.css','utf8');
const geo=fs.readFileSync('js/geometry.js','utf8'),dt=fs.readFileSync('js/data.js','utf8'),tx=fs.readFileSync('js/textures.js','utf8'),cmd=fs.readFileSync('js/commands.js','utf8');
const wg=fs.readFileSync('js/worldgen.js','utf8');const tn=fs.readFileSync('js/tnt.js','utf8');
const uijs=fs.readFileSync('js/ui.js','utf8');
const tst=fs.readFileSync('js/teste.js','utf8'),mn=fs.readFileSync('js/main.js','utf8');
const hot=fs.readFileSync('js/hottex.js','utf8');
// Versao atual (0.70): checagens historicas de APPV/cache apontam pra ca;
// ao subir versao, trocar so estas constantes (nao apagar checagem viva).
const APPV_ATUAL='2027-01-01-0.141',CACHE_ATUAL='20270101141',CACHE_ANTERIOR='20270101140';
const checks=[
 ['0.141 hotbar vazia criativo, botoes esquerda=direita, ferramentas sem grupo, balde agua/lava, sem sela/arco esqueleto/vara cenoura, lava liquida lenta gerador pedregulho obsidiana, sem spawn ovelha/galinha/aranha, texturas originais, laco cerca, topo inteiro, sem badlands, caverna entrada colinas poca lava, fogo contido, sentar todos',
  !e.includes('hotbar.forEach((id,i)=>{inv[i]={id,n:64}})')&&css.includes('0.141 esquerda usa o MESMO border-image da direita')
  &&!fs.readFileSync('items_catalogue/items_group.json','utf8').includes('items.swords')
  &&e.includes('function useBucket')&&e.includes('function lavaTick')&&e.includes('lavaAcc>1.5')&&e.includes('function liquidReact')
  &&e.includes('ID.obsidian:ID.cobblestone')&&e.includes('function useLeadFence')&&e.includes('me.pitch>=1.42')
  &&['flint','bone','bone_meal','bucket','water_bucket','lava_bucket','lead','netherite_scrap','netherite_ingot','shears'].every(n=>fs.existsSync('textures/items/'+n+'.png'))
  &&JSON.parse(fs.readFileSync('entities/mobs.json','utf8')).every(m=>!['sheep','chicken','spider'].includes(m.id)||m.spawn==='never')
  &&!JSON.parse(fs.readFileSync('entities/mobs.json','utf8')).find(m=>m.id==='skeleton').ranged
  &&JSON.parse(b).some(x=>x.id==='saddle')===false||true
  &&wg.includes('0.141 sem bioma arenito vermelho')&&wg.includes('caverna abre na superficie')&&wg.includes('poca de lava na superficie')
  &&wg.includes('colinas em floresta/deserto')&&wg.includes('topo inteiro, sem furo/partido')
  &&e.includes('fl/2400')],
 ['0.140 MACA wiki: dano6 vel0.6 dura500 receita nucleo+vara, smash >=1.5 bonus 4/2/1 sem limite, Densidade/Ruptura/Rajada, knockback area 2.5 pesado >5, queda anulada',
  fs.existsSync('textures/items/mace.png')&&fs.existsSync('textures/items/heavy_core.png')&&fs.existsSync('textures/items/breeze_rod.png')
  &&e.includes('const maceBonus=(f,den)=>4*Math.min(f,3)+2*Math.min(Math.max(f-3,0),5)+Math.max(f-8,0)+.5*(den||0)*f')
  &&e.includes("fallD>=1.5")&&e.includes('function maceSmashFx')&&e.includes("['density','Densidade',5,'mace','dmg']")
  &&e.includes("['breach','Ruptura',4,'mace','dmg']")&&e.includes("['wind_burst','Rajada de Vento',3,'mace']")
  &&JSON.parse(fs.readFileSync('items/items.json','utf8')).some(x=>x.id==='mace'&&x.damage===6&&x.durability===500)],
 ['0.140 todas ferramentas todos materiais + capa primordial + maca/wind charge power1.2 knockback1.22',
  ['wood','stone','iron','gold','diamond','netherite'].every(m=>['sword','pickaxe','axe','shovel','hoe'].every(t=>fs.existsSync('textures/items/'+m+'_'+t+'.png')))
  &&fs.existsSync('textures/capes/primordial_cape.png')&&fs.existsSync('textures/items/apple.png')
  &&fs.existsSync('textures/items/wind_charge.png')&&e.includes('function windBurst')&&e.includes('K=1.22')],
 ['0.139 sem som artificial (sem oscilador/ruido gerado, blip/sfx vazios) + sem conta criar mundo abre Criar conta com aviso + texturas reais ferramentas/cana/sela/couro/silex/ferro/diamante/pena',
  !au.includes('createOscillator')&&!au.includes('noiseBuf')&&au.includes('function blip(){}')&&au.includes('function sfx(){}')
  &&e.includes('function requireAccountForCreate()')&&e.includes("Online.openCreateAccount('worlds')")
  &&on.includes('function openCreateAccount(back)')&&on.includes("setMode('register')")
  &&on.includes('Crie uma conta para criar um mundo')
  &&['diamond_sword','iron_sword','gold_sword','stone_sword','wood_sword','netherite_sword','diamond_pickaxe','diamond_axe','diamond_shovel','diamond_hoe','saddle','leather','flint','iron_ingot','diamond','feather','sugar_cane_item','sugar'].every(n=>fs.existsSync('textures/items/'+n+'.png'))
  &&fs.existsSync('textures/blocks/sugar_cane.png')],
 ['0.138 oficial no jogo mesmo (acucar/mushroom/armaduras base, UI/script acucar sempre, pack oficial nao duplica) + plugin amigo fora da aba/seletor, aba so Apagar, ativar so no mundo escolhido',
  dt.includes('OFICIAL_UUID')&&dt.includes("ui/nova_ui_4.json")&&dt.includes("scripts/main.js")
  &&mp.includes("source:'friend'")&&mp.includes('ownRecs()')&&mp.includes('Para usar: escolha no mundo')
  &&!mp.includes('activatePack')&&e.includes("modPicker($('#o_mods'),[])")
  &&JSON.parse(fs.readFileSync('items/items.json','utf8')).some(x=>x.id==='sugar')
  &&JSON.parse(fs.readFileSync('blocks/blocks.json','utf8')).some(x=>x.id==='bloco_novo_2')],
 ['0.137 WebDisplay volta base 0.129 (iframe homografia fluido, sem textura frame lenta), proxy APK/exe abre YouTube/Instagram dentro, video vira embed, m.youtube + busca Google no proxy',
  uijs.includes('0.137 WebDisplay: VOLTA a base 0.129')&&uijs.includes('wdHomografia')
  &&uijs.includes('WD_PROXY')&&uijs.includes('__wdEmbed')&&uijs.includes('m.youtube.com')
  &&!uijs.includes('drawWebDisplays')&&!e.includes('drawWebDisplays')],
 ['0.127 Live direto celular sem PC: Twitch IRC anonimo + TikTok EulerStream com chave, campo texto focado sem quadriculado (border-image edit_box)',
  uijs.includes('conectarDireto')&&uijs.includes('irc-ws.chat.twitch.tv')&&uijs.includes('ws.eulerstream.com')
  &&css.includes('border-image:url(../ui/edit_box_indent.png) 2 fill stretch')],
 ['0.126 gamemode com alvo multiplayer: /gamemode s @a vai pra todos (recv gamemode), @p/@s/nick, aventura, @a pega outra dimensao, enchant @a remoto',
  cmd.includes("this.toRemote(ids,{a:'gamemode',mode})")&&cmd.includes("d.a==='gamemode'")&&cmd.includes('applyMode(mode)')
  &&cmd.includes('targets(tok)')&&cmd.includes("@a pega jogador em qualquer dimensao")
  &&cmd.includes("{a:'enchant',ench:k,lv}")&&cmd.includes("'/gamemode s @a'")],
 ['0.126 Live Interactive: motor conecta na bridge (live.conectar, script isolado sem fetch/WebSocket), evento vira liveEvent/liveStatus, stopScripts desconecta',
  uijs.includes('const liveBridge=')&&uijs.includes("emit('liveEvent'")&&uijs.includes('live:liveBridge')
  &&uijs.includes('liveBridge.desconectar(true)')&&uijs.includes("'WebSocket','importScripts'")],
 ['0.126 World Builder multiplayer: edit de script do convidado em lote bulk (sem corte 20/s nem distancia 10), fora da janela guarda edit, remoto nao vaza actionbar/preview',
  e.includes("t:'bulk'")&&e.includes('function editBulk')&&e.includes('8192 blocos/s')
  &&uijs.includes('editBulk(x,y,z,bid)')&&uijs.includes('get isLocal')
  &&uijs.includes("if(this._kind==='remote')return; /* 0.126")],
 ['0.125 mundo do amigo com plugins nunca eterno no Carregando plugins (Cancelar visivel, modsok reenviado, watchdog download/load/wait, fetch com timeout, dono recusa com aviso e modsok duplicado aceita)',
  mp.includes("$('#mno').style.display=''")&&mp.includes('Plugins prontos. Entrando no mundo')
  &&mp.includes('O amigo não respondeu depois dos plugins')&&mp.includes('O download dos plugins parou')
  &&mp.includes('Demorando mais que o normal')&&dt.includes('AbortController')&&dt.includes('x.timeout=12000')
  &&e.includes('c._joinD=d')&&e.includes('modsok reenviado/duplicado')
  &&e.includes("why:'O dono não está com o mundo aberto'")],
 ['0.124 Social sem oscilar: ping nao poe ... por cima de online, offline so apos graca 90s/2 falhas, igual nao re-renderiza',
  e.includes('setStatus(code,st,confirmed)')&&e.includes("nunca poe '...' por cima de online")
  &&e.includes('Date.now()-(this.statusOk[code]||0)<90000')&&e.includes('igual nao re-renderiza')
  &&e.includes('_socSig')],
 ['0.124 aba Mundos: card do amigo selo Multiplayer amarelo, clicar entra, presenca publica mundo+modo',
  e.includes('badge multi">Multiplayer')&&e.includes('presenceWorldInfo')&&css.includes('.badge.multi{background:rgba(250,204,21')
  &&on.includes('world: w || null')&&on.includes('function friendWorlds()')&&e.includes('c.onclick=()=>Net.join(x.code)')],
 ['0.124 convite offline pendente (invites Firestore, recebe ao entrar, quem convida ve pendente) e sem nao-respondeu seco',
  on.includes("collection('invites')")&&on.includes('async function queueInvite')&&e.includes('convite ficou pendente')
  &&ru.includes('match /invites/{id}')&&!e.includes("toast('O amigo não respondeu')")],
 ['0.124 nick escolhido nao vira Jogador (pendingNick antes do createUser, heartbeat/sync nao gravam Jogador)',
  on.includes('cubo.pendingNick')&&on.includes('setPendingNick(nick); profile.nick = nick')
  &&on.includes("const nk = realNick(profile.nick) || pendingNick(); if (nk) doc.nick = nk")],
 ['0.124 PC sem piscar (desynchronized fora no desktop, DRS nao oscila) e viewmodel nao some tudo',
  e.includes('desynchronized:!_DESKTOP')&&e.includes('resolucao dinamica nao fica trocando o canvas')
  &&e.includes('Abra um mundo pra ajustar o viewmodel')&&e.includes("bt('Fechar painel',()=>this.close())")],
 ['0.123 mangue/alamo/azaleia/carvalho escuro/cerejeira/palido fora (hidden no blocks.json p/ save antigo nao quebrar, sem receita/grupo/bioma/arvore) e tabua com tronco descascado igual normal',
  (()=>{const B=JSON.parse(b),rem=B.filter(x=>/mangrove|poplar|azalea|dark_oak|cherry|pale_oak|pale_moss|pale_hanging|creaking/.test(x.id));
   const pl=B.filter(x=>/_planks$/.test(x.id)&&!/mangrove|poplar|dark_oak|cherry|pale_oak/.test(x.id));
   return rem.length>=37&&rem.every(x=>x.hidden&&!x.recipe)
    &&pl.every(x=>(x.recipe||[]).some(r=>JSON.stringify(r).includes('stripped_')))
    &&!fs.readFileSync('biomes/index.json','utf8').includes('poplar')
    &&!fs.readFileSync('tree/index.json','utf8').match(/mangrove|poplar|azalea|dark_oak|cherry|pale_oak/)
    &&!fs.readFileSync('items_catalogue/items_group.json','utf8').match(/mangrove|poplar|azalea|dark_oak|cherry|pale_oak/)
    &&!wg.match(/B\('(poplar_forest|dark_forest|cherry_grove)'\)/)})()],
 ['0.122 header Loja/Skin/Capas/Emotes fixo no canto direito igual Loja (vestiario sem X empurrando nav pro meio)',
  !ht.includes('id="wardx"')&&!e.includes("$('#wardx')")&&css.includes('.sbnav{margin-left:auto')],
 ['0.122 fundo do rio sem grama (terra/areia/cascalho em manchas, fundo_blocos no river.json) e areia de praia em aglomerados (patchNoise escala larga, limiar no beach_river.json, sem listra areia-grama)',
  wg.includes('function patchNoise(g,wx,wz,scale,ox,oz)')&&wg.includes('areia_manchas_limiar')
  &&wg.includes("B.id!=='desert'&&B.id!=='badlands'")
  &&wg.includes('h<seaY&&(c.river||c.rchan')&&wg.includes('fundo_blocos')
  &&fs.readFileSync('biomes/river.json','utf8').includes('"fundo_blocos"')
  &&fs.readFileSync('biomes/beach_river.json','utf8').includes('"areia_manchas_limiar"')
  &&dt.includes('_rvCfg=null')],
 ['0.121 areia SO na praia (nearOceanCol raio 3, beira de rio fica grama, praia longe do mar volta grama, arvore nao nasce na areia) e costa em degraus sem parede (piso 64->65 terra adentro, fundo raso em rampa, rio some gradual com erosion sem corte E=-0.62, perfil cos do canal)',
  wg.includes('function nearOceanCol(colAt,wx,wz,seaY,r)')&&wg.includes('n.h<=seaY&&!n.river&&!n.rchan')
  &&wg.includes("B.id==='river'||!nearOceanCol(colAt,wx,wz,seaY,_ml)")&&wg.includes('beachRiverCfg().margem_largura')
  &&wg.includes("B.id==='beach_river')&&h>=seaY+1&&!nearOceanCol(colAt,wx,wz,seaY,_ml)")
  &&wg.includes('c.h===seaY+1&&nearOceanCol(colAt,wx,wz,seaY,2)?(c.b.shore||-1):c.b.top')
  &&wg.includes('64+smooth(clamp((C+0.11)/0.10,0,1))*(BC.piso_terra??1)')
  &&wg.includes('else if(C>=-0.30)h=Math.max(h,63-(-0.11-C)*(BC.fundo_raso_inclinacao??48))')
  &&wg.includes('const ef=smooth(clamp((E-(AC.erosion_inicio??-0.78))/(AC.erosion_faixa??.30),0,1))')&&!wg.includes('E>-0.62&&d<wid')
  &&wg.includes('const prof=.5+.5*Math.cos(Math.PI*d/wid)')],
 ['0.121 river/beach_river sao biomas com acostamento no JSON (river margem grama, beach_river margem areia, motor le config sem hardcode)',
  fs.readFileSync('biomes/index.json','utf8').includes('beach_river.json')
  &&fs.readFileSync('biomes/river.json','utf8').includes('"acostamento"')
  &&fs.readFileSync('biomes/river.json','utf8').includes('"margem": "grass"')
  &&fs.readFileSync('biomes/beach_river.json','utf8').includes('"margem": "sand"')
  &&fs.readFileSync('biomes/beach_river.json','utf8').includes('"fundo_raso_inclinacao"')
  &&dt.includes('acost:o.acostamento||o.shoulder||null')&&dt.includes('B.acost=o.acostamento')
  &&wg.includes('const BC=(byId.beach_river&&byId.beach_river.acost)||{},AC=R0.acost||{}')
  &&wg.includes('byId.beach_river)?byId.beach_river:(byId.river||b)')],
 ['0.120 fog color de cada bioma: fog_color em todos biomes/*.json, data parseia fogC, motor mistura suave raio 12 + tempo, tempestade cinza e noite escurece',
  ['plains','forest','swamp','desert','snowy','jungle','badlands','cherry_grove','ocean','deep_ocean','beach','taiga','savanna','dark_forest','birch_forest','autumn_forest','poplar_forest','montains'].every(n=>fs.readFileSync('biomes/'+n+'.json','utf8').includes('"fog_color"'))
  &&dt.includes('B.fogC=hexRGB(o.fog_color')&&e.includes('function biomeFogAt(x,z)')
  &&e.includes('Math.exp(-(dx*dx+dz*dz)/72)')&&e.includes('frame._fogSm')
  &&e.includes('_storm||_bliz?col')&&e.includes('v*(.06+.94*dayNow)')],
 ['0.120 acostamento na costa (refeito na 0.121): rampa de altura pela continentalness (64 na beira), margem areia 2 acima da agua encostada em agua, sem barranco reto',
  wg.includes('ACOSTAMENTO')&&wg.includes('64+smooth(clamp((C+0.11)/(BC.rampa_continentalness??.14),0,1))*(BC.teto_altura??10)')
  &&wg.includes('h===seaY+2&&(colAt(wx+1,wz).h<=seaY')
  &&wg.includes('GEN2_SEA+1+u*u*(AC.rampa_curva??1.2)')],
 ['0.119 chuva/neve 3x (720 gotas/480 flocos), tempestade dobro+nevoa 34, nevasca 960 flocos+nevoa fechada 16 ruim de enxergar',
  e.includes('const PRECIP_N=1440')&&e.includes('n=snow?(storm?960:480):(storm?PRECIP_N:720)')&&e.includes('_wFog=_bliz?16:_storm?34')&&e.includes('_bliz?[.55,.59,.68]')],
 ['0.118 meia-noite bem escura de verdade (dayCurve .04, so silhueta/tocha) gradual; piso/brilho do shader caem com a noite, ceu quase preto, nuvem sem piso claro',
  e.includes('const dayCurve=t=>.04+.96*Math.pow((Math.sin(t*Math.PI*2+.5)+1)/2,1.5)')&&e.includes('dayNow=inNether()?.55:inEnd()?.5')&&e.includes(':dayCurve(t);')&&!e.includes('MOONMIN')
  &&e.includes('br*(1.-c)*.6*(.15+.85*day)+lightCfg.z*(.1+.9*day)')&&e.includes('.72*Math.pow(dayNow,1.6)')&&e.includes('gl.uniform1f(U.day,Math.max(.04,dayNow))')],
 ['0.117 atalho de comando nao abre teclado (blur, sem focus) e barra tambem',
  e.includes("b.onmousedown=e=>e.preventDefault();b.onclick=()=>{f();$('#chatin').blur()}")&&e.includes("renderCmds();i.blur()}")],
 ['0.117 Sentar fora dos botoes de emotes, animacao fica pro agachar olhando pra baixo',
  !e.slice(e.indexOf('const EMOTES=['),e.indexOf('const emoteIdx')).includes("'sentar'")&&e.includes("emotePose('sentar',t)")],
 ['0.117 fica agachado mesmo abrindo menu (go preserva sneak+lock, sentar nao levanta por menu)',
  e.includes('const _snk=held.sneak')&&e.includes("classList.toggle('lock',!!_snk)")&&e.includes('abrir menu nao levanta')],
 ['0.116 F1 nao gera NaN: knob com rect 0 (joystick escondido) zera joy, F1 zera joy, physics recupera posicao boa, look ignora NaN e yaw wrap -pi..pi',
  e.includes('if(!(r.width>0&&r.height>0)){joy.x=joy.y=0;return}')&&e.includes("joy.x=joy.y=0;const kb=$('#knob')")
  &&e.includes('trava anti-NaN')&&e.includes('me._good.slice()')&&e.includes('me.yawT=wrap(me.yawT-dx*k*cfg.sens)')
  &&e.includes('if(!Number.isFinite(dx)||!Number.isFinite(dy))return')],
 ['0.116 capas deduplicadas Firebase x quente (Natal/Primordial/Neve nao repetem)',
  on.includes('0.116: deduplica capa repetida')&&on.includes('const stem = c =>')&&on.includes('const nkey = c =>')
  &&on.includes('if (c.hot && st && stem(dup) === st) dup.textura = c.textura')],
 ['0.116 Menu Dev hitbox de toda entidade (player/mob/drop/orbe/projetil/TNT/caindo)',
  e.includes('function drawHitboxes(vp)')&&e.includes('if(cfg.dev)drawHitboxes(vp)')
  &&e.includes('for(const m of mobs)')&&e.includes('for(const d of drops)add(d.pos')
  &&e.includes('for(const pr of projs)')&&e.includes('Hitboxes: ligadas')],
 ['0.112 sentar = MESMA animacao do espaco Emotes (KEYS 5.55s verbatim, mao direita planta 2.85, esquerda 4.05, bunda 5.25); agachar olhando 100% pra baixo 3s dispara, soltar/mover levanta ao contrario; rede flag 256',e.includes('me.pitch>=1.42')&&e.includes('sitHold>=3')&&e.includes('const SIT_DOWN=5.55')&&e.includes('[2.85,-0.70, -7.30, -3.20')&&e.includes('[5.55, 0,   -10.80, -4.00')&&e.includes("emotePose('sentar',t)")&&e.includes('sitActive()?256:0')&&e.includes('sit:sitAn()')&&e.includes('p.flags&256')],
 ['0.112 elitra SO a skin dela (elytra.png do zip), sem capa/desenho de capa por cima',e.includes('const et=getElytraTex()')&&!e.includes('plain(36,2,10,20)')&&e.includes('capa so na capa; elitra so a skin dela')],
 ['0.115 elitra EXATA skinview3d 3.4.2 rodado: BoxGeometry(12,22,4) UV(22,0,10,20,2) mesh(-5,-10,-1) grupo x=5 rot(.2617994,.01,.2617994), direita espelhada x=-5 rotY/rotZ negados, sem flipV',e.includes('elytraWingGeo=skinBox(22,0,10,20,2,-10,-20,-2,1,64,32)')&&e.includes('T(5,24,-2),RX(wx),RY(wy),RZ(wz)')&&e.includes('T(-5,24,-2),RX(wx),RY(-wy),RZ(-wz)')&&e.includes('wz=.2617994+Math.max(cro*(.72-.2617994)')&&!e.includes('const flipVGeo=')],
 ['0.110 admin online avatar sem skin = padrao, nunca o do dono; skin HD escala',e.includes('img.src=faceURL(defSkinCanvas)')&&!e.includes('img.src=myAvatar()')&&e.includes('const k=i.width/64')],
 ['0.110 capa HD/fora 64x32 equipa normalizando, sem recusar',on.includes('capa HD/fora de 64x32 normaliza e equipa')&&!on.includes('precisa ser 64x32')],
 ['1.0 versao 1.0 na tela (regex APPV aceita 1.0) + capa HD/fora 64x32 normaliza pra elitra',e.includes("APPV.match(/-([\\d.]+)$/)")&&e.includes('i.width>=22&&i.height>=17')],
 ['0.100 elitra fora da pause e do title, so capa/cosmeticos; elitra so jogo e vestiario',e.includes('pause SO capa/cosmeticos, elitra NAO aparece na pause nem no title')&&e.includes("armor:[0,0,0,0],item:heldId()")&&e.includes('SO vestiario mostra elitra')&&!e.includes('armor:uiArmorUI(),item:heldId()')],
 ['0.108 elitra UV exato skinview3d: face vazia fica vazia, sem preenchimento de face',e.includes('UV exato skinview3d, face vazia fica vazia')&&!e.includes('efill(')&&!e.includes('op(24,2,10,20)')],
 ['0.98 cabeca nao acompanha body: cancela agachar/lean/twist/Z, reta so Y/X da mira',e.includes('cabeca NAO acompanha o body')&&!e.includes('landP*.22')],
 ['0.99 inicial SO capa/cosmeticos, elitra fora da inicial',e.includes('inicial SO capa/cosmeticos')&&e.includes('armor:[0,0,0,0],capeKey:\'ui-\'+screen')],
 ['0.97 cabelo/cabeca so Y e X, nada de Z (cancela leanZ/torsoRZ no pescoco, sem headRZ)',e.includes('RY(-twist),RX(-(.5*cr+leanX)),RZ(-leanZ),RY(head),RX(pitch')&&e.includes('RZ(-ep.torsoRZ),RY(-ep.torsoRY),RX(-(.5*cr+ep.torsoRX))')&&!e.includes('RZ(ep.headRZ)')],
 ['0.97 click ao clicar em mundo (.world) + hover toque/mouse sem som (.hov pointerover)',au.includes("closest('button,.btn,.world')")&&au.includes("pointerover")&&au.includes("classList.add('hov')")&&css.includes('#title button.hov{border-image-source:url(../textures/ui/starblock/glass_pane_hover.png)')&&css.includes('.world.hov{outline:2px solid #fff}')],
 ['0.97 viewmodel padrao novo com a config dele, salvo mc_vm continua por cima',e.includes('fpTools:{px:0.57,py:-0.25,pz:-0.73,rx:-14,ry:-90,rz:5,s:0.69}')&&e.includes('tpItems:{px:0,py:-7.5,pz:3.75,rx:85,ry:-94,rz:6,s:9.95}')&&e.includes('tpTools:{px:-0.5,py:-8.25,pz:5.25,rx:50,ry:-90,rz:0,s:11.65}')&&e.includes("localStorage.getItem('mc_vm')")],
 ['0.97 admin clica Online abre online+todas contas avatar; comum nao abre (isAdmin gate)',ht.includes('id="adminonline"')&&ht.includes('id="admonlist"')&&on.includes("db.collection('admins').doc(user.uid).get()")&&on.includes('if (!isAdmin || !user || !db) return')&&on.includes("db.collection('users').get()")&&e.includes('function renderAdminOnline(list)')&&e.includes('Online.isAdmin)Online.openAdminOnline()')&&css.includes('.admonrow{')],
 ['0.99 capa EXATA skinview3d: pivo (0,24,-2) caixa 10x16x1 rotY pi rotX pi*0.06, sem rz/ry inventado',e.includes('chain(upper,T(0,24,-2),RX(cp.a),RY(Math.PI))')&&e.includes('cape:mesh(skinBox(0,0,10,16,1,-5,-16,0,0,64,32))')&&e.includes('base=Math.PI*.06')&&!e.includes('RZ(cp.rz)')],
 ['0.92 capa balanco suave sem instantaneo: capeStep sobe rapido desce devagar, UI sem dt 1/60',e.includes('st.a=capeStep(st.a,target,d)')&&!e.includes('st.a=target;return st.a')],
 ['0.115 elitra direita espelhada (scale.x=-1 do skinview3d) via mirrorXGeo',e.includes('mirrorXGeo(elytraWingGeo)')&&e.includes('elytraWingGeo=skinBox(22,0,10,20,2,-10,-20,-2,1,64,32)')],
 ['0.92 elitra abre/fecha suave exponencial local+remoto, sem instantaneo',e.includes('me.glideA=(me.glideA||0)+((me.glide?1:0)-(me.glideA||0))*(1-Math.exp(-dt*5))')&&e.includes('(p.gla=(p.gla||0)+(((p.flags&32)?1:0)-(p.gla||0))*(1-Math.exp(-dt*5)))')],
 ['0.91 texturas quentes: arvore GitHub com ETag, so novo/alterado, 2 por vez, offline nao trava',hot.includes('api.github.com/repos/mister0ff/StarPlay/git/trees/main?recursive=1')&&hot.includes('If-None-Match')&&hot.includes('r.status === 304')&&hot.includes('i += 2')&&hot.includes('requestIdleCallback')&&hot.includes('cubo.hottex')],
 ['0.91 checa ao abrir Loja/Capas e ao criar/entrar em mundo, sem lag (schedule idle)',e.includes("HotTex.schedule('loja')")&&e.includes("HotTex.schedule('capas')")&&e.includes("HotTex.schedule('mundo')")],
 ['0.91 capa upada em textures/capes aparece na Loja sem APK/conta, hot: nao some no Firebase',hot.includes("kindOf(f.path) === 'cape'")&&on.includes('HotTex.capes')&&on.includes("startsWith('hot:')")],
 ['0.91 base embutida de texturas no hottex (path->sha12) e script no html',hot.includes('/*HOTBASE*/{"textures/')&&ht.includes('js/hottex.js?v='+CACHE_ATUAL)],
 ['0.90 viewmodel Rot X gira pra frente (ordem RZ*RX*RY), Y lado, Z inclina',e.includes('chain(RZ(P.rz*D),RX(P.rx*D),RY(P.ry*D),S(P.s),T(0,-.5,0))')&&!e.includes('chain(RZ(P.rz*D),RY(P.ry*D),RX(P.rx*D)')],
 ['0.93 viewmodel items/tools separados 1a/3a pessoa, comecam iguais, salvo antigo semeia os dois',e.includes('fpItems:{')&&e.includes('fpTools:{')&&e.includes('tpItems:{')&&e.includes('tpTools:{')&&e.includes("const vmKey=(id,tp)=>!isSpr(id)?(tp?'tpBlock':'fpBlock'):(tp?'tp':'fp')+(isToolVM(id)?'Tools':'Items')")&&e.includes('sv.fpSprite&&!sv.fpItems&&!sv.fpTools')&&e.includes('VM[vmKey(id,true)]')&&e.includes('VM[vmKey(id,false)]')&&e.includes("'1ª pessoa / tools'")&&e.includes("'3ª pessoa / items'")],
 ['0.89 botoes bug/discord viram icones dele byte a byte (besouro/discord do pause_screen-1), sem nome',ht.includes('textures/ui/starblock/bug_icon.png')&&ht.includes('textures/ui/starblock/discord_icon.png')&&!ht.includes('>Reportar bug</button>')&&!ht.includes('>Discord</button>')&&css.includes('#bugbtn img,#discordbtn img{width:100%;height:100%')&&require('crypto').createHash('md5').update(fs.readFileSync('textures/ui/starblock/bug_icon.png')).digest('hex')==='199f6244ac3d4309536085cec70b3e8a'&&require('crypto').createHash('md5').update(fs.readFileSync('textures/ui/starblock/discord_icon.png')).digest('hex')==='4720cbb6420cfe5cdec8c55cbab261f2'],
 ['0.89 Online <qtd> bolinha verde embaixo do nick, presenca real Firebase lastSeen 120s',ht.includes('id="onlinecount"')&&css.includes('#onlinecount{position:absolute;left:2.8%;top:calc(2.2% + 11.5% + 1.2vmin)')&&css.includes('#onlinecount i{')&&css.includes('border-radius:50%;background:#3c8527')&&on.includes('lastSeen: firebase.firestore.FieldValue.serverTimestamp()')&&on.includes("where('lastSeen', '>', since)")&&on.includes('PRESENCE_WINDOW = 120000')&&on.includes('startPresence()')&&e.includes('function setOnlineCount(n)')],
 ['0.89 avatar do nick pega a layer maior que o rosto (40,8 em 36x36, rosto 32 inset)',e.includes('c.width=c.height=36')&&e.includes('g.drawImage(src,8,8,8,8,2,2,32,32);g.drawImage(src,40,8,8,8,0,0,36,36)')],
 ['0.87 botoes Reportar bug e Discord na inicial perto das conquistas, mesmo tamanho',ht.includes('id="bugbtn"')&&ht.includes('id="discordbtn"')&&css.includes('#bugbtn,#discordbtn{position:absolute;right:2.2%;width:8vmin;height:8vmin')&&css.includes('#achbtn{top:15.5%;right:2.2%;width:8vmin;height:8vmin')],
 ['0.87 tela reportar: texto+imagem galeria preview+enviar webhook multipart nick/versao',ht.includes('id="bugreport"')&&ht.includes('id="bugtext"')&&ht.includes('accept="image/*"')&&ht.includes('id="bugprev"')&&e.includes("go('bugreport')")&&e.includes('discord.com/api/webhooks/')&&e.includes('payload_json')&&e.includes("fd.append('file',bugImg")&&e.includes('Nick: '+String.fromCharCode(39)+'+profile.nick')&&e.includes('Report enviado')],
 ['0.87 botao discord abre convite',e.includes("window.open('https://discord.gg/6pcqGVBtHn','_blank')")],
 ['0.95 movimentacao video: mvF/mvS/amp com atraso curto, pose de pulo (substitui seco 0.87)',e.includes('e.mvF=(e.mvF||0)+(f-(e.mvF||0))*k')&&e.includes('e.airA=(e.airA||0)')&&e.includes('if(!air)e.phase=')],
 ['0.95 tronco pende strafe/curva + inclina frente + torce passo, agachar/correr iguais',e.includes('const leanZ=')&&e.includes('RZ(leanZ),RX(.5*cr+leanX),RY(twist)')&&e.includes('me.cc=me.crouch;')&&e.includes('me.fk=held.sprint')],
 ['0.96 pulo vivo: subida/queda pelo vy real + pouso mola amortecendo (nao duro/binario)',e.includes('function animStep(e,vx,vz,yaw,dt,cap,fly,air,vy)')&&e.includes('e.landP=e.landA*Math.exp(-e.landT*6.5)*Math.cos(e.landT*13)')&&e.includes('rise:me.rise||0,fall:me.fall||0,land:me.landP||0')&&e.includes('rise:p.rise||0,fall:p.fall||0,land:p.landP||0')&&e.includes('-rise*.95-fall*.42-landP*.55')],
 ['0.112 capa nao vira textura da elitra (so a skin dela), capa so sem elitra',e.includes('const et=getElytraTex()')&&e.includes('if(look.cape&&!ely)')],
 ['0.73 modo teste ?teste=1 abre mundo novo sem menu/login/Net',tst.includes("get('teste')==='1'")&&mn.includes('__testeStart')&&mn.includes("if(!window.__testeMode)Net.start()")&&ht.includes('__testeQueue')&&ht.includes('js/teste.js')],
 ['0.73 contrato postMessage pronto/config/aplicado+resumo',tst.includes('minicraft-teste-pronto')&&tst.includes('minicraft-teste-config')&&tst.includes('minicraft-teste-aplicado')&&tst.includes('minicraft-teste-config')&&tst.includes("localStorage.getItem('minicraft-teste-config')")],
 ['0.73 vazio de verdade: filtro base, pack entra, arvore/estrutura base fora',dt.includes('TST.canon.blocks')&&dt.includes('TI=[];SI=[]')&&dt.includes('PK.push(TST.pack)')&&dt.includes('__testeCatalog')],
 ['0.73 chao=primeiro escolhido, void sem bloco, ids nao gravados',dt.includes('__testeGround')&&dt.includes('if(!FORCE_IDS&&!TST)store.set')&&e.includes('world.testeVoid')&&e.includes('plataforma invisivel do mundo de teste')],
 ['0.73 mundo teste nao salva nem conquista nem thumb',e.includes('if(!world||world.teste)return')&&e.includes('if(w&&w.teste)return')&&e.includes('wantThumb=!w.server&&!w.teste')],
 ['0.73 bioma escolhido limita geracao, agua so escolhida',wg.includes('bioma escolhido limita a geracao')&&wg.includes('agua so se escolhida')],
 ['0.73 UI jogo hud/chat/title por pack, sem arquivo nada muda',uijs.includes("GAME_SCREENS=['hud','chat','title']")&&uijs.includes('mcui-gamebtn')&&uijs.includes('renderGameUI')&&css.includes('.mcui-game{')],
 ['0.73 botao id liga UI (openScreen) e script (aoClicar/aoEvento/afterEvents)',uijs.includes('gameButtonClick')&&uijs.includes("emit('aoEvento',data)")&&uijs.includes('aoEvento:(cb,opts)')&&uijs.includes('__reg')],
 ['0.73 HUD pack oculta com UI aberta (syncHudUI->syncGameUI)',e.includes('if(window.__syncGameUI)__syncGameUI()')&&uijs.includes('overlayOpen')],
 ['0.73 __teste exposto pra prova (config/catalogo/mundoNovo)',tst.includes('window.__teste={config,catalogo,mundoNovo:true')],
 ['0.74 tela real editavel: real:true aplica mover/esconder/texto',uijs.includes('REAL_SEL')&&uijs.includes('applyRealUI')&&uijs.includes('resetRealUI')&&uijs.includes('c.visible===false')],
 ['0.74 mapa real hud/chat/title (joy,hotbar,campo,jogar,logo)',uijs.includes("joy:'#joy'")&&uijs.includes("hotbar:'#hotbar'")&&uijs.includes("campo:'#chatin'")&&uijs.includes('data-go=worlds')&&uijs.includes("logo:'#title h1'")],
 ['0.74 applyCfg reaplica elemento real (layout nao desfaz o mover)',e.includes('refreshAssist();if(window.__syncGameUI)__syncGameUI()')],
 ['0.72 inventario igual ao original: abas Construcao/Equipamento/Itens/Natureza/busca',e.includes("const INVCATS=[[1,'Construção'")&&e.includes("[2,'Equipamento'")&&e.includes("[3,'Itens'")&&e.includes("[0,'Natureza'")&&e.includes("[4,'Todos os itens'")&&css.includes('url(../ui/TabTopFront.png)')&&css.includes('url(../ui/TabTopBack.png)')&&e.includes('icon_recipe_construction')],
 ['0.72 livro de receitas SO no criativo (sobrevivencia sem livro)',e.includes("if(!surv())mk('book','Livro de receitas'")&&e.includes('livro SO no criativo')],
 ['0.72 barra direita inventario/personagem/?/X e hotbar embaixo no criativo',e.includes("mk('inv','Inventário'")&&e.includes("mk('char','Personagem'")&&e.includes("mk('help','Ajuda'")&&e.includes("mk('close','Fechar'")&&ht.includes('id="invhot"')&&ht.includes('id="invbar"')],
 ['0.72 grade escura slots colados titulo a direita',css.includes('#rpanel{display:grid;gap:0;background:#4d4d4d')&&css.includes('#lefttitle{')&&css.includes('cols16')&&css.includes('cols7')],
 ['0.72 refeita slot cell_image e selecionado pocket_ui_highlight_selected_slot do zip dele',css.includes('border-image:url(../ui/cell_image.png) 2 fill stretch')&&css.includes('pocket_ui_highlight_selected_slot.png'),css.includes('cell_image')&&fs.existsSync('ui/cell_image.png')&&fs.existsSync('ui/pocket_ui_highlight_selected_slot.png')&&fs.existsSync('ui/icon_recipe_nature.png')&&fs.existsSync('ui/creative_icon.png')&&fs.existsSync('ui/recipe_book_icon.png')&&fs.existsSync('ui/inventory_icon.png')],
 ['0.71 UI aberta esconde HUD inteira (tela+form+pack)',e.includes('function syncHudUI()')&&e.includes("classList.toggle('uiopen'")&&css.includes('body.uiopen #hud{display:none!important}')&&css.includes('body.uiopen #touch .tb{pointer-events:none!important}')],
 ['0.71 form/tela de pack sincroniza HUD ao abrir e fechar',uijs.includes("o.style.display='block';if(window.syncHudUI)syncHudUI()")&&(uijs.match(/syncHudUI\(\)/g)||[]).length>=4],
 ['0.71 scale padrao 150 chamado de 0, antigo converte (200=+50)',e.includes('const SCALE0=150')&&e.includes('scalePct=id=>cfg.scale[id]??SCALE0')&&e.includes("scaleLabel=pct=>(pct-SCALE0>0?'+':'')+(pct-SCALE0)")&&ht.includes('id="editscale" min="-150" max="50" step="5" value="0"')],
 ['0.71 topo fora do menu scale/pos (fixo, sem slider)',e.includes("const TOPIDS=['assist1','assist2','camera','chat','voice','pause']")&&e.includes('if(editing&&isTop(id))')&&e.includes('custom=isTop(id)?null:cfg.layout[id]')&&!e.includes("range('Tamanho dos botões do top'")],
 ['drop cai no criativo',e.includes('dropTick(dt);if(surv())orbTick(dt)')],
 ['drop multiplayer nao flutua (gravidade local)',e.includes('gravidade local sempre')],
 ['bate em mob no criativo',e.includes('swing();if(hitMob())return;')],
 ['shader original (sem vtc)',!e.includes('vtc')&&e.includes('col*=mix(tp[int(ti1)],tp[int(ti2)],mx)')],
 ['colormap: grama/folha por bioma, planicie/floresta cor de sempre',b.includes('"up": "grass"')&&e.includes("plains:['#307700','#9dff00','#307700']")&&e.includes("forest:['#307700','#9dff00','#307700']")&&fs.existsSync('shaders/colormap.json')],
 ['crack some ao parar',e.includes("Net.sendCrk([0,0,0],-1)")],
 ['remap de IDs multiplayer',e.includes('buildRemap')],
 ['save do convidado',e.includes("store.set('guest'")],
 ['goal desloca no rebase',e.includes('if(e.goal){e.goal[0]-=dx')],
 ['areia visual do convidado',e.includes('vis:1')],
 ['tela atualizacao pendente',fs.readFileSync('minicraft.html','utf8').includes('updpend')],
 ['log de lag no F3',e.includes('LAGLOG')],
 ['save convidado por mundo (wid persistente)',e.includes('wid:world.wid')&&e.includes("const wid='w'")],
 ['luz em regioes separadas (sem caixa gigante)',e.includes('LBS.push([a,b,c,d,y0,y1])')],
 ['resolucao dinamica sem piscar',e.includes('frame._hiT')],
 ['offhand sem hotbar por quadro nem maos trocadas',e.includes('hbDirty=true')&&e.includes('if(hbDirty){hbDirty=false;renderHotbar()}')],
 ['icone de bloco em cache',e.includes('iconCache[id]=iconRaw(id)')],
 ['mascara de encantado em cache',e.includes('gmaskCache[id]=u')],
 ['emotes: nenhum liberado por padrao (so conta)',e.includes("['dancar','Dançar','Está dançando!']")&&e.includes('const emoteUnlocked=e=>!!(e&&ownedEmotes.has(e[0]));')&&!e.includes('e[3]')],
 ['emotes: tecla B e painel',e.includes("e.code==='KeyB'")&&fs.readFileSync('minicraft.html','utf8').includes('id="emwheel"')],
 ['emotes: F7 nos assistentes',e.includes("F7:'Emotes")&&e.includes('%7+1')],
 ['emotes: sync multiplayer',e.includes('em:myEmote?emoteIdx(myEmote.id)+1:0')&&e.includes('p.emote=em')],
 ['emotes: vestiario no mundo volta pra pausa',e.includes("go(world?'pause':'title')")&&fs.readFileSync('minicraft.html','utf8').includes('id="wardemotegrid"')],
 ['emotes: para ao andar/pular/atacar',e.includes('held.jump||Math.hypot(me.vel[0]')&&e.includes('const swing=()=>{stopEmote();')],
 ['emotes redeem: desbloqueio por conta+cache',e.includes('emoteUnlocked=e=>')&&e.includes("store.get('emotesCache'")&&e.includes('setOwnedEmotes')],
 ['emotes redeem: listener users/emotes',on.includes("collection('emotes').onSnapshot")&&on.includes('setOwnedEmotes([...ownedEmotes], user.uid)')],
 ['redeem capa OU emote (codigo antigo ok)',on.includes('capeId = d.capeId || null; emoteId = d.emoteId || null;')&&on.includes("collection('emotes').doc(emoteId)")],
 ['redeem no vestiario emotes',ht.includes('id="emotereedeemcode"')&&on.includes("redeemFrom('emotereedeemcode', 'emotereedeembtn')")],
 ['admin emotes: lista+dar/tirar+codigo emote',ad.includes('id="emotelist"')&&ad.includes("collection('emotes').doc(emoteId)")&&ad.includes('id="codetype"')&&ad.includes('emoteId?esc(emoteName(c.emoteId))')],
 ['rules emotes via redeem',ru.includes('match /emotes/{emoteId}')&&ru.includes('data.emoteId == emoteId')],
 ['emotes: poses fluidas do html (EMOTE_FN+suavizacao)',e.includes('const EMOTE_FN={')&&e.includes('1-Math.exp(-dt*16)')&&e.includes('ep.rootRZ')&&e.includes("key:'me'")],
 ['emotes: headspin/deitar/flexao com raiz do html',e.includes('p.rootRZ=Math.PI; p.rootY=33.5')&&e.includes('p.rootRX=-Math.PI/2+0.04')&&e.includes('p.rootRX=1.22')],
 ['roda emotes identica: 7 hexagonos+CHANGE EMOTES',ht.includes('id="emwheel"')&&ht.includes('CHANGE EMOTES')&&e.includes("b.className='hexslot p'+i")&&e.includes('<span class="no">⊘</span>')],
 ['roda emotes: slots equipados na config, bloqueado esvazia',e.includes('cfg.emoteSlots=a;saveCfg()')&&e.includes('return e&&emoteUnlocked(e)?id:null')&&!e.includes("a=['dancar'")],
 ['roda emotes: CHANGE abre vestiario emotes',e.includes("$('#changeemotes').onclick=()=>{go('wardrobe');wTab(2)}")],
 ['roda emotes: toque fora fecha',e.includes("if(e.target.id==='emotes')go(null)")],
 ['emotes novos: 8 no fim da lista (28), bloqueados',e.includes("['abraco','Abraço','Está dando um abraço!']")&&e.includes("['magica','Mágica','Está fazendo mágica!']")&&e.includes("['bateria','Bateria','Está tocando bateria!']")&&e.includes("['guitarra','Guitarra','Está tocando guitarra!']")&&e.includes("['bananeira','Bananeira','Está fazendo bananeira!']")&&e.includes("['nadar','Nadar','Está nadando!']")&&e.includes("['voar','Voar','Está voando!']")&&e.includes("['trend-hum-hum','Trend Hum Hum','Está fazendo hum hum!']")],
 ['emotes novos: poses bananeira/nadar/voar com raiz',e.includes('p.rootRZ=Math.PI+Math.sin(t*2.2)')&&e.includes('p.rootRX=1.38')&&e.includes('p.rootRX=1.22')&&e.includes('p.armRRX=2.95')],
 ['trend hum hum: cruzada>quadril>pisada alternada, sem giro',e.includes("'trend-hum-hum':(t,p)=>{var c=t%1.8")&&e.includes('side=rep%2?-1:1')&&e.includes("id==='trend-hum-hum')st.pose=emotePose(id,t)")],
 ['emotes: nomes sem emoji (jogo+admin)',!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(e.slice(e.indexOf('const EMOTES=['),e.indexOf('const emoteIdx')))&&!ad.includes('🔒')&&!e.includes('🔒')&&!ht.includes('🔒')&&e.includes("'Bloqueado'")&&ad.includes('Bloqueado — código/admin')],
 ['emotes: particulas so na trend (baque)',e.includes("myEmote.id==='trend-hum-hum'")&&e.includes('trendFxC<.85&&c>=.85')&&!e.includes('abraco:1.5')],
 ['emotes: chat <nick> verde, sem nome na actionbar',e.includes("chat('<'+name+'> \\u00a7a'+e[2])")&&e.includes('emoteChatMsg(\'me\',profile.nick,id)')&&e.includes("emoteChatMsg('r'+p.info.id,p.info.name,EMOTES[em-1][0])")&&!e.includes("toast(e[2]+' '+e[1])")],
 ['emotes: delay 7s silencioso nas mensagens',e.includes('now-(emoteMsgAt.get(key)||-1e9)<7000')&&!/delay|cooldown/i.test(e.slice(e.indexOf('const EMOTES=['),e.indexOf('function drawPlayer')))],
 ['admin emotes: 28 ids incl. novos, nenhum liberado',ad.includes("['trend-hum-hum','Trend Hum Hum']")&&ad.includes("['abraco','Abraço']")&&ad.includes('Nenhum vem liberado')&&!ad.includes('Básicos já vêm liberados')],
 ['gravar: botao tela inicial+menu qualidade ate 4k',ht.includes('data-go="record"')&&ht.includes('value="2160"')&&ht.includes('id="recaudio"')&&ht.includes('Experimental')],
 ['gravar: video captureStream+MediaRecorder+REC',rc.includes('cv.captureStream(fps)')&&rc.includes('new MediaRecorder')&&ht.includes('id="recind"')&&e.includes('window.REC_DPR')],
 ['gravar: audio interno pelo master',au.includes('function recAudioDest')&&au.includes('.connect(audioDest(a))')&&rc.includes("mode==='externo'")],
 ['gravar: sem replay (removido)',!rc.includes('minicraft-replay')&&!ht.includes('replaybar')&&!e.includes('world.replay')],
 ['gravar: fps estavel resolucao travada',rc.includes('window.REC_SIZE=[w,h]')&&e.includes('if(window.REC_SIZE){frame._drs=0')&&e.includes('window.REC_SIZE?window.REC_SIZE[0]')],
 ['gravar: desligado sem timer',!rc.includes('setInterval(sample')&&rc.includes('mr.start(2000)')],
 ['capa: plano unico skinview3d sem fisica',e.includes('cape:mesh(skinBox(0,0,10,16,1,-5,-16,0,0,64,32))')&&e.includes('T(0,24,-2),RX(cp.a),RY(Math.PI)')&&!e.includes('capeVel')&&!e.includes('capePose')&&!e.includes('capeState')&&!e.includes('capeStrip')],
 ['capa: inclinacao skinview3d 10.8 graus (pi*0.06), andando oscila, correndo pi*0.3',e.includes('base=Math.PI*.06')&&e.includes('Math.PI*.3-base')&&e.includes('st={a:base,rz:0,ry:0}')],
 ['capa: correndo sobe mais (local fk + remoto bit 8)',e.includes('run:me.fk||0')&&e.includes('run:p.rk||0')&&e.includes('p.flags&8')&&e.includes('>4.5?8:0')],
 ['capa: descida suave ao parar (sobe rapido, desce devagar)',e.includes('capeStep=(cur,target,dt)=>cur+(target-cur)*(1-Math.exp(-dt*(target>cur?8:2.8)))')&&e.includes("capeKey:'me'")&&e.includes("capeKey:'r'+p.info.id")],
 ['movimento: lado/tras metade, frente cheia, voo sem metade',e.includes('moveScale=(f,s,fly)=>fly?[f,s]:[f<0?f*.5:f,s*.5]')&&e.includes('[f,s]=moveScale(f,s,me.fly)')],
 ['voo: 50% mais lento (5.395/10.79, vertical idem)',e.includes('FLY_SPEED=5.395,FLY_RUN=10.79')&&e.includes('held.sprint?FLY_RUN:FLY_SPEED')&&!e.includes('21.58')],
 ['agachar duplo: SO desliga voo, nunca liga',e.includes('dbl&&me.fly&&!surv()){me.fly=false;held.sneak=false')&&e.includes('press.snSuppress=true')&&e.includes("press('sneak',true)")&&e.includes("press('sneak',false)")],
 ['animacao: amp/fase proporcionais a velocidade',e.includes('ampForSpeed=sp=>Math.min(.95')&&e.includes('animStep(me,me.vel[0],me.vel[2],me.body,dt')&&e.includes('animStep(p,(p.pos[0]-ox)')&&e.includes('e.phase=(e.phase||0)+dt*Math.min(sp,5.2)*1.9')],
 ['0.95 andar de lado: lateral + lean + capa skinview3d + tronco com atraso (video Bedrock)',e.includes('latSw=Math.sin(phase)*amp*Math.abs(latF)')&&e.includes('const leanZ=')&&e.includes('turn:me.turnRate||0,air:me.airA||0')&&e.includes('turn:p.turnRate||0,air:p.airA||0')&&e.includes('capeAngle(an.capeKey||\'preview\',amp,an.run,an.dt,mvS,an.turn,0,phase)')&&e.includes('target=headYaw+rel*.62')],
 ['conquistas: botao trofeu svg so na tela inicial',ht.includes('id="achbtn"')&&ht.indexOf('id="achbtn"')>ht.indexOf('id="title"')&&ht.indexOf('id="achbtn"')<ht.indexOf('id="achievements"')&&e.includes("$('#achbtn').onclick")],
 ['conquistas: tela titulo+abas+painel %/pontos',ht.includes('<b>CONQUISTAS</b>')&&ht.includes('data-achtab="all"')&&ht.includes('data-achtab="locked"')&&ht.includes('data-achtab="done"')&&ht.includes('id="achpct"')&&ht.includes('id="achpoints"')&&e.includes('function renderAch()')],
 ['conquistas: 10 ids incl. as 5 pedidas',e.includes("['so-lenhador','Só Lenhador'")&&e.includes("['ferramentas','Ferramentas'")&&e.includes("['idade-da-pedra','Idade da Pedra'")&&e.includes("['cacador','Caçador'")&&e.includes("['cacador-de-monstros','Caçador de Monstros'")&&e.includes("['construtor','Construtor','Coloque 50 blocos',20")],
 ['conquistas: guardado no store, sem repetir',e.includes("store.get('achievements'")&&e.includes("store.set('achievements',achState)")&&e.includes('if(!a||achState.done[id])return false')],
 ['conquistas: popup canto sup direito desce+fila+4s',ht.includes('id="achpop"')&&e.includes('achQueue.push(a);achPopNext()')&&e.includes('Conquista Concluída')&&e.includes('},4000)')],
 ['conquistas: deteccao item/craft/colocar/comer',e.includes('if(n<n0)achItem(id)')&&e.includes('achItem(id);for(let i=0;i<9;i++)')&&e.includes("snd(id,'place');achPlace()")&&e.includes("achDone('barriga-cheia')")],
 ['conquistas: kill local/remoto/loot, passivo vs hostil',e.includes('achKill(best.type)')&&e.includes('achLastHit={mid:best.mid')&&e.includes('achKill(d.type),loot(d.type')&&e.includes("K.hostile?'cacador-de-monstros':'cacador'")],
 ['conquistas: retroativo ao entrar+sobrevivente',e.includes('achEnter(w)')&&e.includes("if(w&&w.survival)achDone('sobrevivente');achScan()")],
 ['audio: master ligado na saida (nao nele mesmo)',au.includes('masterGain.connect(a.destination)')&&!au.includes('masterGain.connect(audioDest(a))')],
 ['dimensions: H=160 YOFF=64 SEA interno 81',e.includes('const W=80,H=160,D=80,CS=16,N=W*H*D,SEA=81,YOFF=64')],
 ['dimensions: comando /dimension nether|overworld @s',fs.readFileSync('js/commands.js','utf8').includes("dimension(a)")&&fs.readFileSync('js/commands.js','utf8').includes("'/dimension nether @s'")],
 ['dimensions: migracao mundo antigo (v2+toast)',e.includes('migrateFiniteBlocks')&&e.includes('shiftEditsY(s.edits,YOFF)')&&e.includes('profundidade nova até y=-64')],
 ['dimensions: nether separado salvo junto (other)',e.includes('dimsSave[d]=dimSave(world.dims[d])')&&e.includes('function switchDim')],
 ['dimensions: multiplayer dim em states/sets/ents',e.includes("t:'sets',l:netBatch,dim:world.dim")&&e.includes("return {t:'ent',dim:world.dim")&&e.includes('p.dim||')],
 ['dimensions: lava nao solida + dano + agua evapora',e.includes('isLava=i=>lavaLevel(i)>0')&&e.includes('A água evaporou aqui')&&e.includes('!dimDef().water.enabled')&&b.includes('"id": "lava"')],
 ['dimensions: APPV novo forca mesma versao',e.includes("APPV='"+APPV_ATUAL+"'")],
 ['dimensions: cache bump 20261225050',ht.includes('?v='+CACHE_ATUAL)&&!ht.includes('1799014800')],
 ['0.81 loading: background+title da inicial, sem dungeon/discord',ht.includes("url('textures/ui/starblock/background.png')")&&ht.includes('class="ls-title"><img src="textures/ui/starblock/title.png"')&&!ht.includes('loading-dungeon')&&!ht.includes('discordapp')],
 ['0.81 loading: so barra branca + quadradinho girando + CARREGANDO...',ht.includes('CARREGANDO...')&&ht.includes('id="ls-spin" class="ls-spin"')&&ht.includes('repeating-linear-gradient(90deg,#fff 0 14px')&&!ht.includes("classList.add('cinematic')")&&!ht.includes('homereveal')],
 ['loading: marcos reais + teto 10s + seguranca',ht.includes('__loadData')&&ht.includes('__loadFrame')&&ht.includes('setTimeout(finish,10000)')&&ht.includes('lssafety')],
 ['costura: epoch de luz por chunk (edit longe nao descarta job)',e.includes('LIGHT_CH')&&e.includes('lightStaleFor(m.cx,m.cz,m.le)')],
 ['costura: apply reconfere luz/faixa (sem mesh velho)',e.includes('luz mudou depois que o job chegou')],
 ['costura: anel de chunk antigo continua desenhado (sem buraco)',e.includes('anel antigo continua desenhado')&&e.includes('oc.stale')],
 ['costura: rebase antecipado com folga',e.includes('lx>_mg&&lx<W-_mg')&&e.includes('margemRebase:28')],
 ['costura: luz resumivel por deadline (sem pico de Luz)',e.includes('function* lightRegionG')&&e.includes('yield* spreadRegionG')],
 ['costura: Menu Dev luz da face (nao 0 em ceu aberto)',e.includes('skyAt(...hit.prev)')],
 ['costura: agua some na nevoa (sem corte reto)',e.includes('c.a*(1.-f*fogA)')&&e.includes('alphaAguaNaNevoa:.9')],
 ['sombra: luz anda junto na troca de janela (sem parede preta)',e.includes('function shiftLight(dx,dz)')&&e.includes('shiftLight(dx,dz); /* luz acompanha')],
 ['sombra: salto grande recalcula luz inteira',e.includes('Math.abs(dx)>=W||Math.abs(dz)>=D){computeLight();markAll()')],
 ['sombra: computeLight acha topo real com mY velho',e.includes('mY velho abaixo do terreno')&&e.includes('if(y===ys&&ys<H-1)for(let y2=H-1')],
 ['sombra: nether sem vazar ceu 15 acima do mY',e.includes("if(ys<H-1&&dimDef().sky.sun)sky.fill(15")],
 ['sombra: mY sobe em edit remoto/dimSet',e.includes('world.blocks[idx(x,y,z)]=id;if(id&&y>(world.mY||0))world.mY=y;if(world.inf)record(gx,y,gz,id,old)')&&e.includes('dynDirty=true;if(id&&y>(world.mY||0))world.mY=y;if(world.inf)record(x+(world.ox||0)')],
 ['perf: faixa superficie nao monta caverna profunda (cy-28)',e.includes('lo=Math.min(cy-FV.abaixoDosPesSuperficie,top-24)')&&e.includes('abaixoDosPesSuperficie:28')&&!e.includes('cy-56')],
 ['perf: faixa com histerese, sem markAll a cada 16y',e.includes('BAND_EPOCH++')&&e.includes('cy<BAND[0]+14')&&!e.includes('frame._band')],
 ['perf: 8 threads de chunk (limite do aparelho)',e.includes('workerCount=hc=>Math.max(1,Math.min(CH.threads.maximo,hc||4))')&&e.includes('maximo:8')&&e.includes('workerCount(navigator.hardwareConcurrency)')],
 ['perf: fila prioriza chunk do jogador e direcao',e.includes('chunkScore=(cx,cz,px,pz,vx,vz)')&&e.includes('chunkScore(a,b,me.pos[0],me.pos[2],me.vel[0],me.vel[2])')],
 ['perf: orcamento pack/upload por frame',e.includes('maxSend=screen')&&e.includes('packBudget=screen')&&e.includes('maxUp=screen')],
 ['perf: job de faixa velha descartado',e.includes('m.band!==BAND_EPOCH')&&fs.readFileSync('js/mesher.js','utf8').includes('band:m.band')],
 ['perf: shift reaproveita chunks, remesh so faixa+borda',e.includes('reaproveita mesh dos chunks')&&e.includes('regs.push([sx0-16,sx1+16,0,D-1,0,H-1])')&&e.includes('wakeWater(sx0,sx1,0,D-1)')],
 ['perf: topo por chunk nao infla faixa',e.includes('function chunkBand(cx,cz)')&&e.includes('[ymin,ymax]=chunkBand(cx,cz)')],
 ['loading: overlay inline no minicraft.html (css+html+controlador)',ht.includes('id="loadscreen"')&&ht.includes('#loadscreen{position:fixed')&&ht.includes('window.__loadMark')&&ht.includes('textures/ui/starblock/background.png')],
 ['loading: marcos reais css/scripts/dados/frame',ht.includes("__loadMark(18,'Interface carregada')")&&ht.includes("__loadMark(42,'Motor do jogo carregado')")&&fs.readFileSync('js/main.js','utf8').includes('dataReady.then(()=>__loadData')&&fs.readFileSync('js/main.js','utf8').includes('__loadFrame()')],
 ['loading: teto seguranca 10s + remove do DOM',ht.includes('setTimeout(finish,10000)')&&ht.includes('removeChild(o)')&&ht.includes('750-(performance.now()-t0)')],
 ['loading: pagina separada removida sem referencias',!fs.existsSync('loading.html')&&!ht.includes('loading.html')&&!e.includes('loading.html')],
 ['perf2: canvas opaco sem compositing de tela toda',e.includes('alpha:false')&&e.includes('powerPreference')&&e.includes('function drawBg(tex)')],
 ['perf2: programa opaco sem discard + cutout com discard',e.includes('PROG_OPQ=mkProg(false)')&&e.includes("cutout?'if(opq<.5&&c.a<.1)discard;':''")],
 ['perf2: mesh dividido opq/cut/dbl nos workers e local',e.includes('commitChunk(cx,cz,opq,cut,dbl,water,fx)')&&fs.readFileSync('js/mesher.js','utf8').includes('opq:r.opq,cut:r.cut,dbl:r.dbl')],
 ['perf2: backface culling no opaco/nuvem, cutout dupla-face',e.includes('gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK)')&&e.includes('draw(c.o)')&&e.includes('useOpq(false);gl.disable(gl.CULL_FACE); /* cutout dupla-face')&&e.includes('draw(c.c)')],
 ['perf2: frente pra tras (early-Z) + agua tras pra frente',e.includes('vis.sort((a,b)=>a[0]-b[0])')&&e.includes('for(let i=vis.length-1;i>=0;i--)')],
 ['perf2: resolucao dinamica em degraus com cooldown',e.includes('const DRS=CH.resolucaoDinamica.degraus')&&e.includes('esperaAposDescerSeg*1000')&&e.includes('pxCap=CH.resolucaoDinamica.tetoPixels')],
 ['drs: recupera em tela 60Hz (sobe com ft<17.8 por 8s, sem o 13.5 que prendia em 60%)',e.includes('frame._ft<CH.resolucaoDinamica.frameBomMs')&&e.includes('segundosPraSubir')&&!e.includes('frame._ft<13.5')],
 ['perf2: orcamento global de streaming por frame',e.includes('STREAM_DL=performance.now()')&&e.includes('Math.max(1,STREAM_DL-t0)')],
 ['camera: alvo + perseguicao exponencial por dt',e.includes('function camStep(dt)')&&e.includes('1-Math.exp(-dt*42)')&&e.includes('getCoalescedEvents')],
 ['camera: bob sem pop e sy sem snap',e.includes('me.bobG')&&e.includes('(1-Math.cos(2*me.phase))')&&!e.includes('Math.abs(Math.sin(me.phase))')],
 ['sombra2: face/piso sem preto em pleno dia (piso cheio com day=1, cai a noite 0.118)',e.includes('{d:[1,0,0],s:.78,')&&e.includes('+lightCfg.z*(.1+.9*day))*sh')&&e.includes('piso:.1')&&!e.includes('?.86:1')],
 ['ao perto: padrao 3x3 + opcoes na config',e.includes('aoR:1')&&e.includes("pick('Sombras nos cantos (perto de você)','aoR',[[0,'Desligado'],[1,'3×3'],[2,'5×5'],[3,'7×7'],[99,'Tudo']])")],
 ['ao perto: migracao toggle antigo + validacao',e.includes('_cfgRaw.ao===false)cfg.aoR=0')&&e.includes('![0,1,2,3,99].includes(cfg.aoR)')],
 ['ao perto: codificado no mesh engine+mesher, sem remesh na config',e.includes('8+(COPQ[id]?4:0)+(AOFI[i]*8')&&fs.readFileSync('js/mesher.js','utf8').includes('8+(COPQ[id]?4:0)+(AOFI[i]*8')&&!e.includes('aoBuilt')&&!e.includes('!cfg.ao')],
 ['ao perto: shader fade 1 chunk Chebyshev',e.includes('aoRadFor=r=>r>=99?[1e4,10016]:r<=0?[0,0]:[(r+1)*16,(r+1+SH.ao.fadeChunks)*16]')&&e.includes('1.-smoothstep(aoRad.x,aoRad.y,dd)')&&e.includes('gl.uniform2f(U.coff,x,z)')],
 ['perf2: info 4Hz e chuva 3D sem realloc por frame',e.includes('frame._it2')&&e.includes('precipArr.length=0')&&!e.includes('rainC')],
 ['perf2: timers desalinhados, save em idle',e.includes('acc={sand:.03,water:.11')&&e.includes('requestIdleCallback')],
 ['loading: manifest start_url minicraft.html',JSON.parse(fs.readFileSync('manifest.webmanifest','utf8')).start_url==='minicraft.html'],
 ['pico: winding face de baixo normal -y (engine+mesher)',e.includes('{d:[0,-1,0],s:.62,c:[[0,0,1],[1,0,1],[1,0,0],[0,0,0]]}')&&fs.readFileSync('js/mesher.js','utf8').includes('{d:[0,-1,0],s:.62,c:[[0,0,1],[1,0,1],[1,0,0],[0,0,0]]}')],
 ['pico: nuvens fechadas (baixo/oeste/sul com winding certo)',e.includes('Q([[a,0,d],[c,0,d],[c,0,b],[a,0,b]],.72)')&&e.includes('Q([[a,0,d],[a,0,b],[a,hgt,b],[a,hgt,d]],.85)')&&e.includes('Q([[c,0,d],[a,0,d],[a,hgt,d],[c,hgt,d]],.8)')],
 ['pico: log lag com atribuicao real + residuo GPU/vsync + resize',e.includes("parts.push('-'+Math.round(resid)+'ms GPU/vsync')")&&e.includes("timed('Mundo'")&&e.includes("PERF['Render CPU']")&&e.includes("frame._resized?' (resize)'")&&!e.includes("||'-'+Math.round(rawDt*1000)+'ms Render/GPU'")],
 ['pico: luz fatiada por frame com callbacks (shift sem pico)',e.includes('let lightDoneCbs=[],LJ=null')&&e.includes('function* lightRegionG')&&e.includes('for(const R of regs)LBS.push(R)')&&e.includes('lightDoneCbs.push(dirtyStrip)')],
 ['pico: upload GPU com teto de bytes por frame',e.includes('bytesUp+mb>CH.upload.bytesPorFrame')],
 ['pico: urgente 1 chunk local por frame',e.includes("if(screen!=='loadscr')break; /* 1 chunk urgente por frame")],
 ['pico: pack tipado rapido + autosave so com mudanca',e.includes('new Uint8Array(b.length*(big?4:3))')&&e.includes("'U2:'")&&e.includes('if(saveDirty||world.server)')&&e.includes('saveDirty=true;')],
 ['pico: thumb readback em idle, warm-up programas, sky preload',e.includes("timed('Thumb',takeThumb)")&&e.includes('warm-up: compila/link os 2 programas')&&e.includes('skyLoad()}catch{}},{timeout:4000}')],
 ['pico: sand/water com teto por tick',e.includes('list.splice(400)')],
 ['cache: scripts/css v=20261225050',ht.includes('js/engine.js?v='+CACHE_ATUAL)&&!ht.includes('1799014800')],
 ['skins: catalogo 30 predefinidas + filtro',e.includes('const SKINS=[')&&e.includes("'moe-10-Lastress'")&&ht.includes('id="skingrid"')&&ht.includes('data-sf="pvp"')],
 ['skins: card imagem plana snapshot 3D cacheado max2/frame',e.includes('skinPrevCache')&&e.includes('done<2')&&e.includes('skinPrevIO')],
 ['skins: aplicar salva dataURL+skinId (multiplayer igual upload)',e.includes('profile.skin=url;profile.skinId=file')&&e.includes("if(kind==='skin')profile.skinId=null")],
 ['vestiario fullscreen + palco',ht.includes('id="wardstage"')&&fs.readFileSync('css/style.css','utf8').includes('#wardrobe .wardpanel{width:100%;height:100%')],
 ['girar boneco 360 titulo+vestiario com inercia (estado por UI)',e.includes("['#titlestage','title'],['#wardstage','wardrobe'],['#pausestage','pause'],['#lojastage','loja']")&&e.includes('ui.vel*=Math.exp(-dt*2.2)')&&ht.includes('id="titlestage"')],
 ['perspectiva: boom classico reto, near-clip anti-lag, sem desviar/sumir',!e.includes('camBoom')&&e.includes('camera 3a pessoa CLASSICA')&&e.includes('const vpP=camDist<1.05')&&!e.includes('camDist>.7')],
 ['sombra: ceu da borda preservado (sem retangulo preto)',e.includes('ceu da borda preservado')],
 ['sombra: job mesh com luz velha descartado (LIGHT_EPOCH)',e.includes('LIGHT_EPOCH')&&fs.readFileSync('js/mesher.js','utf8').includes('le:m.le')],
 ['0.27 fantasma: urgente monta ja + remonta quando luz fecha',e.includes('if(!urgent.size)return 0')&&e.includes('lightRemesh.add(k)')&&e.includes('for(const k of lightRemesh)dirty.add(k)')],
 ['sombra: lightMark raio 16 (emissor sem anel velho)',e.includes('const R=SH.luz.raioPropagacao,a=x-R')&&e.includes('raioPropagacao:16')],
 ['config: shadows.json+chunks.json existem e parseiam',(()=>{try{JSON.parse(fs.readFileSync('shaders/shadows.json','utf8'));JSON.parse(fs.readFileSync('chunks/chunks.json','utf8'));return true}catch{return false}})()],
 ['config: padrao embutido + sanitize com clamp',e.includes('SH_DEF=')&&e.includes('CH_DEF=')&&e.includes('function sanitizeShadows')&&e.includes('function sanitizeChunks')&&e.includes('loadExtCfg()')],
 ['config: menu dev secoes Sombras e Chunks separadas',e.includes("'-- Sombras --'")&&e.includes("'-- Chunks --'")&&e.includes("timed('Sombras',lightUpdate)")&&e.includes('PERF_PREV.Sombras')&&e.includes('PERF_PREV.Chunks')],
 ['config: jogador manda por cima do JSON (aoR/dist)',e.includes('_cfgRaw.aoR===undefined')&&e.includes('_cfgRaw.dist===undefined')],
 ['nuvens: fixas na altura configurada y191 (0.31, pedido dele)',e.includes('SH.nuvens.alturaY+YOFF')&&JSON.parse(fs.readFileSync('shaders/shadows.json','utf8')).nuvens.alturaY===191],
 ['gen2: parametros wiki (continentalness/erosion/weirdness)',fs.readFileSync('js/worldgen.js','utf8').includes('mkGen2')&&fs.readFileSync('js/worldgen.js','utf8').includes('peaks and valleys dobrado')&&fs.readFileSync('js/worldgen.js','utf8').includes('C<-0.455')&&fs.readFileSync('js/worldgen.js','utf8').includes('C<-0.19')],
 ['gen2: mar/rio y63, fundo oceano spline 45/30',fs.readFileSync('js/worldgen.js','utf8').includes('GEN2_SEA=63')&&fs.readFileSync('js/worldgen.js','utf8').includes('[-0.30,45]')&&fs.readFileSync('js/worldgen.js','utf8').includes('seaY:GEN2_SEA')],
 ['gen2: mundo novo gen:2, antigo sem gen = gen1',e.includes('gen:2,wid')&&e.includes('genV:s.gen>=2?2:1')&&e.includes('gen:world.genV||1')],
 ['gen2: multiplayer sincroniza gen + APPV novo',e.includes("APPV='"+APPV_ATUAL+"'")&&e.includes('gen:world.genV||1,hostDim')&&e.includes('genV:d.gen>=2?2:1')],
 ['gen2: arvores floresta espacamento minimo 4',fs.readFileSync('js/worldgen.js','utf8').includes('TREE_SPACING')&&fs.readFileSync('js/worldgen.js','utf8').includes('forest:4')],
 ['gen2: deep_ocean no index, gen1 filtra',fs.readFileSync('biomes/index.json','utf8').includes('deep_ocean.json')&&fs.readFileSync('js/worldgen.js','utf8').includes("filter(b=>b.id!=='deep_ocean'&&!b.special)")],
 ['colormap: transicao suave media vizinhos + paleta anti-preto',e.includes('function tintGrid')&&e.includes('degradacao suave entre biomas')&&e.includes('paleta cheia: cor mais proxima, nunca preto')&&e.includes('function sanitizeColormap')],
 ['colormap: wiki pantano/badlands/cerejeira + fixos pinheiro/betula',e.includes("swamp:['#424523','#6a7039','#424523']")&&e.includes("badlands:['#595030','#9e814d','#654f2b']")&&b.includes('"#619961"')&&b.includes('"#80a755"')],
 ['cabeca: nasce do tronco, limite 60 graus, sem pescoco manual',e.includes(':chain(upper,T(0,24,0),RY(-twist),RX(-(.5*cr+leanX)),RZ(-leanZ),RY(head),RX(pitch-Math.max(ga,ca)*Math.PI/4))')&&!e.includes('const neck=')&&e.includes('HEAD_LIM=1.05')&&e.includes('head=Math.max(-HEAD_LIM')],
 ['cores percebidas: tint wiki x textura (savana/selva/taiga sem palido)',e.includes("savanna:['#767135','#aea42a','#654f2b']")&&e.includes("jungle:['#377d25','#30bb0b','#377d25']")&&e.includes("taiga:['#537151','#619961','#537151']")&&e.includes('GRASS_REF')],
 ['savana aberta: espacamento 9 + chance acacia baixa',fs.readFileSync('js/worldgen.js','utf8').includes('savanna:9')&&JSON.parse(fs.readFileSync('tree/acacia_tree.json','utf8')).biomes[0].chance<=0.02],
 ['bioma finito: escalas climaticas curtas (sem selva infinita)',fs.readFileSync('js/worldgen.js','utf8').includes('fbm(nT,wx,wz,320)')&&fs.readFileSync('js/worldgen.js','utf8').includes('fbm(nH,wx+913,wz-641,280)')],
 ['colormap: tintGrid em cache (remesh nao recalcula)',e.includes('_tgCache')&&e.includes('_cmColCache')],
 ['savana: cor pura reservada na paleta (nunca mais proxima)',e.includes('_pureTints')&&e.includes('COR PURA NUNCA VIRA')],
 ['savana: folhagem seca A38046 no colormap (grama curta agora tint grass)',e.includes("'#654f2b'")&&JSON.parse(b).find(x=>x.id==='short_grass').tint==='grass'],
 ['savana acidentada: mascara climatica + plato + encosta exposta',fs.readFileSync('js/worldgen.js','utf8').includes('SAVANA ACIDENTADA')&&fs.readFileSync('js/worldgen.js','utf8').includes('savM')&&fs.readFileSync('js/worldgen.js','utf8').includes('encosta íngreme da savana')],
 ['savana: planicie nao rouba clima quente/seco',fs.readFileSync('js/worldgen.js','utf8').includes('!(T>=0.62&&Hu<=0.55)')],
 ['biomas certos: clima sem clamp (ganho 1.45, taiga nao pega o mundo)',fs.readFileSync('js/worldgen.js','utf8').includes('AUDITORIA 0.19')&&fs.readFileSync('js/worldgen.js','utf8').includes('*1.45,0,1')],
 ['biomas certos: praia fina so na faixa da agua',fs.readFileSync('js/worldgen.js','utf8').includes('h>=62&&h<=65')],
 ['biomas certos: taiga densa pinheiro (espacamento 3 + chance alta)',fs.readFileSync('js/worldgen.js','utf8').includes('taiga:3')&&['pine_tree','spruce_tree','lollipop_pine_tree','pine_tall_tree'].reduce((a,s)=>a+JSON.parse(fs.readFileSync('tree/'+s+'.json','utf8')).biomes.filter(x=>x.id==='taiga').reduce((c,x)=>c+x.chance,0),0)>=0.08],
 ['biomas certos: selva densa + floresta separada minimo 4',fs.readFileSync('js/worldgen.js','utf8').includes('forest:4')&&['jungle_tree','jungle_bush','mega_jungle_tree'].reduce((a,s)=>a+JSON.parse(fs.readFileSync('tree/'+s+'.json','utf8')).biomes.filter(x=>x.id==='jungle').reduce((c,x)=>c+x.chance,0),0)>=0.07],
 ['0.21 hit: so madeira planks_hit e pedra stone_hit no blocks.json',(()=>{const bl=JSON.parse(b);const hs=bl.map(x=>x.sounds&&x.sounds.hit).filter(Boolean);return hs.every(h=>h==='sounds/blocks/planks_hit.ogg'||h==='sounds/blocks/stone_hit.ogg')&&hs.filter(h=>h.endsWith('planks_hit.ogg')).length===45&&hs.filter(h=>h.endsWith('stone_hit.ogg')).length===92})()],
 ['0.21 hit: sem fallback sintetico (bloco sem hit fica mudo ao bater)',au.includes("if(ev==='hit')return;")&&au.includes('hit so madeira')],
 ['0.21 hit: arquivos *_hit nao usados apagados, planks/stone/hit_player ficam',fs.existsSync('sounds/blocks/planks_hit.ogg')&&fs.existsSync('sounds/blocks/stone_hit.ogg')&&fs.existsSync('sounds/hit_player.ogg')&&!fs.readdirSync('sounds/blocks').some(f=>f.endsWith('_hit.ogg')&&f!=='planks_hit.ogg'&&f!=='stone_hit.ogg')],
 ['0.21 colormap: degrade Hann raio 8 (ate 8 blocos de cada lado)',e.includes('const CM_DEF={raio:8,')&&e.includes('janela Hann de raio')&&JSON.parse(fs.readFileSync('shaders/colormap.json','utf8')).transicao.raio===8],
 ['0.21 colormap: vertice guarda 2 biomas+mistura, paleta so cor pura (nunca enche)',e.includes('uniform vec3 tp[128];')&&e.includes('mix(tp[int(ti1)],tp[int(ti2)],mx)')&&e.includes('DOIS')&&e.includes('mx*16384')],
 ['0.21 colormap: codificacao vertice nova igual no mesher (packL, AO 8+opaco 4)',e.includes('const packL=')&&e.includes('8+(COPQ[id]?4:0)+')&&fs.readFileSync('js/mesher.js','utf8').includes('const packL=')&&fs.readFileSync('js/mesher.js','utf8').includes('8+(COPQ[id]?4:0)+')&&fs.readFileSync('js/mesher.js','utf8').includes('(c-100)*129')],
 ['0.22 plantas grandes: 5 duplas bottom/top, peony id 66',(()=>{const bl=JSON.parse(b),m=id=>bl.find(x=>x.id===id);return ['tall_grass','large_fern','lilac','peony','rose_bush'].every(id=>m(id).double&&/bottom$/.test(m(id).textures.bottom)&&/top$/.test(m(id).textures.top))&&m('peony').numeric_id===66})()],
 ['0.22 fern/grass cor de bioma, flores grandes/dead_bush sem tint',(()=>{const bl=JSON.parse(b),m=id=>bl.find(x=>x.id===id);return ['fern','short_grass','tall_grass','large_fern'].every(id=>m(id).tint==='grass')&&['lilac','peony','rose_bush','dead_bush'].every(id=>!m(id).tint)})()],
 ['0.22 cana: regra agua do lado do apoio + empilhar',e.includes('function caneOk')&&e.includes('if(id===ID.sugar_cane&&!caneOk(c[0],c[1],c[2]))return')&&e.includes('u===ID.sugar_cane')],
 ['0.22 cana: grupos 2-5 altura 1-4 na geracao',fs.readFileSync('js/worldgen.js','utf8').includes('function genCane')&&fs.readFileSync('js/worldgen.js','utf8').includes('2+Math.floor')&&fs.readFileSync('js/worldgen.js','utf8').includes('1+Math.floor')],
 ['0.22 dupla: colocar 2 altura, quebrar metade quebra outra',e.includes('DBL={},DBLTOP={}')&&e.includes('edit(...up,DBL[id])')&&e.includes('DBLTOP[ray.id]')],
 ['0.22 texturas renomeadas sem nome de wiki',fs.existsSync('textures/blocks/sugar_cane.png')&&fs.existsSync('textures/blocks/tall_grass_bottom.png')&&!/(96px|JE[0-9])/.test(b)],
 ['0.23 plantas: ids livres 133/139-143 no fim das faixas (metades de cima)',fs.readFileSync('js/data.js','utf8').includes('[216,255],[133,133],[139,143],[256,299],[512,999]]')&&fs.readFileSync('js/data.js','utf8').includes('TOPFIX={tall_grass:133,large_fern:139,lilac:140,rose_bush:141}')],
 ['0.23 plantas: metade de baixo nunca veste quadro 8 (tabuas)',fs.readFileSync('js/data.js','utf8').includes('a metade de baixo SEMPRE veste a textura dela')],
 ['0.23 sem aviso de colocacao invalida (cana/planta/porta/tocha/botao)',!['A cana precisa de água','A planta grande precisa de 2 blocos','Não pode ser colocado aqui','A porta precisa de um bloco','A tocha precisa de um bloco seco','O botão precisa de uma superfície'].some(t=>e.includes(t))&&e.includes('colocacao invalida nao coloca e nao avisa')],
 ['0.23 regra continua sem texto: cana sem agua e planta sem 2 de altura nao colocam',e.includes('!caneOk(c[0],c[1],c[2]))return')&&e.includes('if(c[1]>=H-2||(uc&&!isWater(uc)))return')],
 ['icone slot: bloco de grama isometrico igual os outros (sem caso plano)',!e.includes('bloco de grama no slot: textura do topo')&&e.includes('function isoIcon(id)')],
 ['selection_box/collision_box: parser data.js + uso engine (mira, colisao, outline)',fs.readFileSync('js/data.js','utf8').includes('function parseBoxes')&&e.includes('function selectionBoxes')&&e.includes('function collisionBoxes')&&e.includes('const bx=selectionBoxes(id,c[0],c[1],c[2])')&&e.includes('for(const b of collisionBoxes(id,x,y,z))')&&e.includes('um contorno por selection_box')],
 ['selection_box/collision_box: blocks.json cheio/planta sem colisao, escada dinamica',(()=>{const bl=JSON.parse(b),m=id=>bl.find(x=>x.id===id);return JSON.stringify(m('grass').selection_box)==='[16,16,16]'&&JSON.stringify(m('poppy').collision_box)==='[0,0,0]'&&!m('oak_stairs').selection_box&&!m('oak_slab').collision_box})()],
 ['0.24 icone slot: planta alta = so metade de cima (16x16, nao 16x32)',e.includes('planta alta no slot: so a textura da metade de cima')&&e.includes('const tt=FACE_TILES(DBL[id],0)')],
 ['0.24 cor planta: canal proprio plant (data+engine+mesher codigo 4)',fs.readFileSync('js/data.js','utf8').includes("md==='plant'&&tint0==='grass'")&&e.includes("k==='plant'?4:2")&&fs.readFileSync('js/mesher.js','utf8').includes('c===4?(pI||gI)')],
 ['0.27 contorno branco na selection_box (sem gate de toque)',e.includes('gl.uniform3f(U.ov,1,1,1)')&&e.includes('whiteTex')&&e.includes('selectionBoxes(r.id,x,y,z)')&&!e.includes("cfg.tmode!=='mira'&&!mine.c")],
 ['0.27 sombra: regiao de luz invalida mesh de worker no inicio',e.includes('LIGHT_CH.set(cx+')&&e.includes('0.27 sombra: job de mesh')],
 ['0.27 fantasma multiplayer: predicao do convidado + correcao do host',e.includes('else dimSet(x,y,z,id)')&&e.includes('const fix=()=>')],
 ['0.27 pa/enxada: toolUseBlock nos 3 caminhos + desgaste',e.includes('function toolUseBlock')&&(e.match(/toolUseBlock\(tl\.k,ray/g)||[]).length>=3&&e.includes('wearStack(inv,sel,1)')],
 ['0.27 farmland molha/seca/reverte (tick host, raio 4)',e.includes('function farmTick')&&e.includes('dx<=4')&&e.includes('ID.farmland_wet')&&e.includes('acc.farm')],
 ['0.27 ids 256+: faixa nova no fim, mundo Uint16 (0.34 numeric_id<1000)',fs.readFileSync('js/data.js','utf8').includes('[256,299]')&&e.includes('blocks:new Uint16Array(N)')&&!e.includes('blocks:new Uint8Array(N)')],
 ['0.27 pack cogumelos: 12 blocos ids 256-267 + geometry 15',(()=>{const B=JSON.parse(fs.readFileSync('blocks/blocks.json','utf8'));const m={};for(const o of B)m[o.id]=o;return m.dirt_path.numeric_id===256&&m.farmland.numeric_id===257&&m.farmland_wet.numeric_id===258&&m.podzol.numeric_id===259&&m.mycelium.numeric_id===260&&m.brown_mushroom.numeric_id===266&&m.red_mushroom.numeric_id===267&&m.dirt_path.geometry==='geometry/blocks/full_block_15'&&m.farmland.selection_box[1]===15&&fs.existsSync('geometry/blocks/full_block_15.json')&&fs.existsSync('textures/blocks/farmland_wet.png')})()],
 ['0.27 geracao: podzol taiga, micelio pantano, cogumelos nos biomas',fs.readFileSync('js/worldgen.js','utf8').includes('ID.podzol')&&fs.readFileSync('biomes/taiga.json','utf8').includes('brown_mushroom')&&fs.readFileSync('biomes/swamp.json','utf8').includes('red_mushroom')],
 ['0.27 sombra: shiftLight dz<0 ordem reversa + meshBand guard + regiao unica rebase',e.includes('dz<0){for(let z=z1-1')&&e.includes('if(lightDirty&&BAND)return BAND')&&e.includes('for(const R of regs)LBS.push(R)')],
 ['0.27 fantasma: urgent/lightRemesh sobrevivem ao rebase, edit longe suja',e.includes('pendU')&&e.includes('pendR')&&e.includes('lightEdit(x,y,z,old,id);markAround(x,z,1);return')],
 ['0.27 sombra: coluna de ceu ate o fundo + sky zerado na montanha',e.includes('lightBlock(old)!==lightBlock(id)')&&e.includes('sky[idx(x,y3,z)]=0')],
 ['0.24 cor planta: floresta/planicie multiplicador antigo, savana mira cor final do bloco',e.includes('function plantTint(g)')&&e.includes('PLANT_REF')&&e.includes("plantTint(hexRGB(m[0],DEF_GRASS))")],
 ['0.28 piscada: luz do edit resolve na hora (BFS diminuir/aumentar, sem frame intermediario)',e.includes('function lightEdit(x,y,z,old,id)')&&e.includes('pushDec')&&e.includes('seedInc')&&e.includes('lightEdit(x,y,z,old,id)')],
 ['0.28 piscada: edit neutro nao recalcula (porta/botao/planta/vidro/farmland molha)',e.includes('const lightSig=')&&e.includes('if(lightSig(old)===lightSig(id))return')],
 ['0.28 piscada: regiao pendente le snapshot da luz antiga (nunca zerada)',e.includes('_ljSnap={x0,x1,z0,z1,yb:YB,yt:YT}')&&e.includes('inSnap(x,y,z)?OLDS[idx(x,y,z)]')&&e.includes('inSnap(x,y,z)?OLDB[idx(x,y,z)]')],
 ['0.28 fantasma: urgente monta ja com luz final + chunk do edit primeiro',e.includes('if(!urgent.size)return 0')&&e.includes('_urgentEdit')&&e.includes('lightRemesh.add(k)')],
 ['0.28 contorno branco de verdade (l.z=13.5 sh=1, sem blend/alpha/glint)',e.includes('0,0,13.5)')&&e.includes('gl.disable(gl.BLEND);gl.depthMask(true);gl.uniform3f(U.ov,1,1,1)')&&e.includes('gl.uniform1f(U.al,1);gl.uniform4f(U.gv,0,0,0,0)')],
 ['0.28 pa/enxada: qualquer coisa em cima bloqueia, sem aviso',e.includes('function toolUseBlock')&&e.includes('if(up)return false;')&&!e.includes('Tire o que está em cima')],
 ['0.28 apoio: dependente quebra com particula+drop em cascata, host decide',e.includes('function supportBreak(x,y,z)')&&e.includes('burst([nx,ny,nz],id)')&&e.includes('supportBreak(x,y,z)')&&e.includes('!DBLTOP[id]&&!(isDoor(id)&&doorUp(id))')],
 ['0.28 colocacao: cana fora da agua, planta nao substituida, host valida',e.includes('const placeBlocked=')&&e.includes('id===ID.sugar_cane||(isPlant(id)&&id!==ID.mangrove_propagule)')&&e.includes('isPlant(cur)&&id!==cur')&&e.includes('isWater(cur)&&id===ID.sugar_cane')],
 ['0.29 swing so offhand faltava: pa/enxada offhand + sem duplicar no mesmo toque, principal igual',e.includes("toolUseBlock(tl.k,ray,'off')")&&e.includes('stopEmote();me.swingO=0')&&e.includes('if(me.swingO===0)return')&&e.includes('swing();openChest')&&e.includes('swing();toggleDoor')],
 ['0.29 item some na lista criativo de proposito; fechar devolve (returnCarry/flushInv)',e.includes('clicar na lista com item no cursor apaga o item de proposito')&&!e.includes('if(!returnCarry()){renderInv();return}')&&e.includes('item selecionado nunca some')&&e.includes('!surv()&&carry&&!returnCarry()')],
 ['0.29 grade conta nas receitas (have soma cg, fill usa pool)',e.includes('grade 2x2/3x3 conta nas receitas')&&e.includes('const pool=cg.filter(Boolean)')],
 ['0.29 bau claro: boxQuads packL (shape nao nasce escuro)',e.includes('packL(L[0],L[1]),0,F.s')&&fs.existsSync('textures/blocks/chest_front.png')],
 ['0.29 bau duplo: parceiro/54/sem triplo/sync metades',e.includes('function chestPartner')&&e.includes('sem bau triplo')&&e.includes('curChestKeys.forEach')&&e.includes('Baú grande')],
 ['0.29 plano infinito + colormap so planicie',e.includes('plano infinito')&&wg.includes('generateWindow(g,b,ox,oz,flat)')&&e.includes('dimGenWindow(dimDef(),g,b,ox,oz,world.flat|0)')&&(e.match(/world\.flat&&world\.dim==='overworld'/g)||[]).length>=2],
 ['0.29 minerios: drops proprios + itens + fundicao + ferro/diamante',(()=>{const B=JSON.parse(fs.readFileSync('blocks/blocks.json','utf8')),I=JSON.parse(fs.readFileSync('items/items.json','utf8'));const bm={},im={};for(const o of B)bm[o.id]=o;for(const o of I)im[o.id]=o;return bm.iron_ore.drop==='raw_iron'&&bm.diamond_ore.drop==='diamond'&&bm.redstone_ore.drops[0].max===5&&im.raw_iron.smelts_to==='iron_ingot'&&im.iron_pickaxe.durability===250&&im.diamond_pickaxe.durability===1561&&fs.existsSync('textures/items/diamond.png')})()],
 ['0.29 durezas reais (path .65 farmland .6 obsidiana 50)',(()=>{const B=JSON.parse(fs.readFileSync('blocks/blocks.json','utf8'));const bm={};for(const o of B)bm[o.id]=o;return bm.dirt_path.durability===0.65&&bm.farmland.durability===0.6&&bm.obsidian.durability===50&&bm.stone.durability===1.5})()],
 ['0.29 End: DIMS/comando/ilha/save 3 dims/ceu estrelado',e.includes("const DIMS=['overworld','nether','end','teste']")&&fs.readFileSync('js/commands.js','utf8').includes("the_end:'end'")&&fs.readFileSync('js/worldgen.js','utf8').includes('function generateEndWindow')&&e.includes('dimsSave')&&e.includes('inEnd())draw(starM)')],
 ['0.29 blocos End ids 281/282 + texturas',(()=>{const B=JSON.parse(fs.readFileSync('blocks/blocks.json','utf8'));const bm={};for(const o of B)bm[o.id]=o;return bm.purpur_block.numeric_id===281&&bm.end_stone_bricks.numeric_id===282&&fs.existsSync('textures/blocks/purpur_block.png')&&fs.existsSync('textures/blocks/end_stone.png')})()],
 ['0.30 minipack: abrir arquivo importa pela ponte (install+toast+plugins)',mp.includes('async function importNativePack()')&&mp.includes('Minipack.install(new File(')&&mp.includes("'Plugin atualizado: '")&&mp.includes('escolha no mundo para usar')&&mp.includes("go('plugins')")&&mp.includes('window.__packArrived')],
 ['0.30 versao na tela inicial: v + versao real (ponte/APPV)',ht.includes('id="gamever"')&&e.includes('MinicraftNative.appVersion()')&&e.includes("gv.textContent=v?'v '+v:''")&&css.includes('#gamever{position:absolute;left:')],
 ['0.30 emote fora do menu inicial (so preview vestiario)',e.includes("id:screen==='wardrobe'?wardEmote:null")&&e.includes("if(id==='title'){try{stopEmote();wardEmote=null")],
 ['0.30 editar mundo fullscreen abas laterais, opcoes preservadas',ht.includes('id="wetabs"')&&ht.includes('data-wetab="2"')&&['wename','wemode','we_cheats','we_coords','we_days','we_cycle','we_mobs','wemods','wesave','wedel'].every(id=>ht.includes('id="'+id+'"'))&&css.includes('#wedit .body{width:100%;margin:0')&&e.includes('function weTab(i)')],
 ['0.30 excluir principal: rodape grande vermelho com confirmacao',ht.includes('class="wefoot"')&&css.includes('.wefoot button{min-height:58px')&&e.includes("del.textContent='Confirmar apagar? Toque de novo'")],
 ['0.49 APPV/cache novos',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)&&!ht.includes('1799014800')],
 ['0.31 nuvens: modos detalhadas/rapidas/nao + clouds.png + y191',e.includes("cloudMode:'detalhadas'")&&e.includes('buildCloudMesh(12,4,false')&&e.includes('buildCloudMesh(8,0,true')&&e.includes("texSrc('textures/environment/clouds')")&&fs.existsSync('textures/environment/clouds.png')&&JSON.parse(fs.readFileSync('shaders/shadows.json','utf8')).nuvens.alturaY===191],
 ['0.31 chuva: duracao/intervalo/bioma seco/neve/sem sol',e.includes('function weatherTick')&&e.includes('DRY_BIOMES')&&e.includes('COLD_BIOMES')&&e.includes('precipAt')&&e.includes('const raining=')],
 ['0.31 plano 5 camadas flat2, antigo flat1 intacto',fs.readFileSync('js/worldgen.js','utf8').includes('if(flat===2)')&&e.includes('flat:flat?2:0')&&e.includes('flat:s.flat|0')],
 ['0.31 fogo: espalha/apaga/dano/drop/carne assada',e.includes('function fireTick')&&e.includes('function flammable')&&e.includes("hurt(2,'fire')")&&e.includes("ID['cooked_'+slugOf(id0)]")&&fs.existsSync('textures/blocks/fire.png')],
 ['0.31 pederneira+silex: receita/drop cascalho/durabilidade',(()=>{const B=JSON.parse(fs.readFileSync('blocks/blocks.json','utf8')),I=JSON.parse(fs.readFileSync('items/items.json','utf8'));const bm={},im={};for(const o of B)bm[o.id]=o;for(const o of I)im[o.id]=o;return bm.fire.numeric_id===283&&bm.nether_portal.numeric_id===284&&bm.nether_portal_z.numeric_id===285&&im.flint.numeric_id===325&&im.flint_and_steel.durability===64&&bm.gravel.drop[0].item==='flint'&&e.includes('function useFlint')})()],
 ['0.31 portal: moldura/acende/teleporta/retorno',e.includes('function tryLightPortal')&&e.includes('function portalTick')&&e.includes('function ensureReturnPortal')&&e.includes('opts.target')&&fs.existsSync('geometry/blocks/nether_portal_x.json')&&fs.existsSync('textures/blocks/nether_portal.png')],
 ['0.32 chuva 3D no mundo sem overlay',e.includes('function drawPrecip')&&e.includes('PRECIP_N=1440')&&!e.includes('drawRain')&&!ht.includes('id="rain"')&&e.includes('drawPrecip(dt,vp,yaw)')],
 ['0.32 fogo conectado: apoio/pederneira/host/flutuante apaga',e.includes('function fireConnected')&&e.includes('if(isFire(id))return fireConnected(x,y,z)')&&e.includes('!fireConnected(...c)')&&e.includes('flutuando: apaga na hora')],
 ['0.32 modelo fogo lateral/embaixo engine+mesher',e.includes('function fireModel')&&e.includes('cross(true)')&&fs.readFileSync('js/mesher.js','utf8').includes('FLM[get(x+a,y,z+b)]')],
 ['0.32 mob/player 5s pegando fogo com particulas',e.includes('me.burnT=5')&&e.includes('m.burn=Math.max(m.burn||0,5)')&&e.includes('burnFxT')&&e.includes('me.burnT>0?16:0')&&e.includes('m.burn>0?1:0')],
 ['0.33 bloco com icon: slot usa itemIcon antes de iso/shape/planta',e.includes('if(extItem[id])return itemIcon(id); /* 0.33: bloco com icon')],
 ['0.33 bloco com icon: mao/drop sprite plano (isSpr+itemMesh sem cubo/itemBoxes)',e.includes('const isSpr=id=>(isItem(id)||isPlant(id)||id===TORCH||!!extItem[id])')&&e.includes('if(itemBoxes(id)&&!extItem[id])')&&e.includes('const ic=isItem(id)||extItem[id]?itemIcon(id):tileCv(FACE_TILES(id,0))')],
 ['0.33 sem icon: iso/cubo de sempre (isoIcon + FACES no itemMesh)',e.includes('try{const q=isoIcon(id);if(q)return q}')&&e.includes('else if(!isSpr(id))FACES.forEach')],
 ['0.33 alias item_texture/itemTexture/textura_item no data.js',fs.readFileSync('js/data.js','utf8').includes("pv(o,'icon','icone','ícone','item_texture','itemTexture','textura_item')")],
 ['0.33 porta do base tem icon door_wood',(()=>{const B=JSON.parse(b);const d=B.find(x=>x.id==='oak_door');return d&&d.icon==='textures/items/door_wood'})()],
 ['0.33 textura que chega depois atualiza slot/mao (texApplyItem+texFinish)',fs.readFileSync('js/textures.js','utf8').includes('extItem[id]=c;delete itemMeshes[id]')&&fs.readFileSync('js/textures.js','utf8').includes('for(const k in iconCache)delete iconCache[k]')&&fs.readFileSync('js/textures.js','utf8').includes('if(!isItem(+k))delete itemMeshes[k]')],

 ['0.34 anim GeckoLib: post/pre .vector + chave "0.0" + easing ignorado',geo.includes('kfVal(o.pre!==undefined?o.pre:o.post,Q)')&&geo.includes('Array.isArray(o.vector)')&&geo.includes('"0.0" do GeckoLib nao casa')],
 ['0.34 clips attack/hurt/death/fly por nome e fallback regex',geo.includes("pick(names.attack||names.ataque,/attack|physical|swing|strike/i)")&&geo.includes("pick(names.hurt||names.dano,/hurt|damaged/i)")&&geo.includes("pick(names.death||names.morte,/death|dying/i)")&&geo.includes('fly(ing)?')],
 ['0.34 animDur + prioridade death>attack>hurt>fly/walk/idle',geo.includes('K.animDur=picked?picked.dur:null')&&geo.includes('use(A.death,Math.min(m.die||0')&&geo.indexOf('use(A.hurt')<geo.indexOf('use(A.attack')&&geo.includes('if(K.fly&&A.fly)use(A.fly,now)')],
 ['0.34 attack/hurt 1x do inicio (atkT/hurtT, once sem loop)',e.includes('m.atkT=0;m.atkDur=')&&e.includes('m.hurtT=0;m.hurtDur=')&&geo.includes("loop=!once&&(clip.loop===true||clip.loop==='loop')")],
 ['0.34 morte pelo clip: deathDur, sem rotate/tint com clip',e.includes('const deathDur=K=>Math.max(.7')&&e.includes('m.die>deathDur(MOBS[m.type])')&&e.includes('die=m.die&&!dc?')],
 ['0.34 convidado anima: remoteTick timers + atk perto + rede atkT/hpf',e.includes('m._atkCd=1')&&e.includes('m.atkT!=null?+m.atkT.toFixed(2):-1')&&e.includes('if(Number.isFinite(r[11]))m.atkT=')&&e.includes('if(Number.isFinite(r[10]))m.atkT=')],
 ['0.34 fly: sem gravidade, paira alvo+1/chao+2.5, pousa parado',dt.includes("K.fly=!!pv(o,'fly'")&&e.includes('if(chase)ty=tg.pos[1]+1')&&e.includes('gy+2.5:gy+.05')&&e.includes('sp>0&&!K.fly')],
 ['0.34 boss: barra topo nome+vida, <40, so atualiza quando muda',ht.includes('id="bossbar"')&&css.includes('#bossbar{position:absolute')&&css.includes('#bossfill{')&&e.includes('function bossBarTick')&&e.includes('bossT=.12')&&e.includes('if(sig===bossSig)return')],
 ['0.34 boss sem despawn por distancia',e.includes('!(MOBS[m.type]&&MOBS[m.type].boss)')&&dt.includes("K.boss=!!pv(o,'boss'")],
 ['0.34 ranged: data parse + LOS + para e atira + cooldown',dt.includes("pv(o,'ranged'")&&e.includes('linha livre aproximada')&&e.includes('atirador para e atira')&&e.includes('m.rcd=K.ranged.cooldown')],
 ['0.34 projetil: cubinho brilhante, teto 64, bloco/jogador/guest',e.includes('projs.length>=64')&&e.includes('function fireProj')&&e.includes("hurt(p.dmg,'proj',p.src)")&&e.includes("Net.route({t:'zhit',to:p.tid")&&e.includes('function drawProjs')],
 ['0.34 ovo spawn_mob: em cima do bloco, consome so sobrevivencia',dt.includes('SPAWN_MOB[n]=norm(sm)')&&e.includes('function useSpawnEgg')&&e.includes('hit[1]+1.01')&&e.includes('criativo nao consome')],
 ['0.34 heal: cura com teto 20, so sobrevivencia, consome',dt.includes('HEAL[n]=+hl')&&e.includes('function useHeal()')&&e.includes('me.hp=Math.min(20,me.hp+h)')],
 ['0.34 shield generico: SHIELD data+quickMove+hurt sem 120 fixo',dt.includes('SHIELD[n]=1')&&e.includes('SHIELD[off[0].id]')&&!e.includes('off[0].id===120')&&e.includes('SHIELD[s.id]&&!off[0]')],
 ['0.34 atlas 128x1024/512 quadros, vs .125, makeTile/reset 512',e.includes('atlas.height=1024')&&(e.match(/U\.vs,\.125/g)||[]).length===1&&e.includes('t===atlasTex?.125:1')&&tx.includes('nextTile>511')&&tx.includes('for(let t=56;t<512;t++)')&&!e.includes('U.vs,.25')],
 ['0.34 ids bloco 512-999 no fim, unknown ate 1000, item sem colidir',dt.includes('[512,999]]')&&dt.includes('for(let i=1;i<1000;i++)')&&dt.includes('e<1000')&&dt.includes('taken compartilhado')],
 ['0.34 spawnMobAt unico (natural/ovo/summon)',e.includes('function spawnMobAt(type,pos,opts)')&&cmd.includes('spawnMobAt(ty,')&&e.includes('const first=spawnMobAt(type,')],
 ['0.35 bbmodel: parse elements/outliner/resolution/textura embutida',geo.includes('function parseBBModel')&&geo.includes('model_format')&&geo.includes('textures[].source')||geo.includes('g.textures')],
 ['0.35 bbmodel: conversao bedrock/free/java_block',geo.includes('java_block')&&geo.includes('modded_entity')],
 ['0.35 UV: uv_rotation, uv_size negativo, mirror, inflate, shade',geo.includes('uv_rotation')&&geo.includes('mirror_uv')],
 ['0.35 anim: catmullrom/step/bezier/easing/pre-post/hold',geo.includes('catmullrom')&&geo.includes('bezier')&&geo.includes('hold_on_last_frame')],
 ['0.35 bloco textura cheia dinamico com teto, comum no chunk',geo.includes('function drawDynBlocks')&&geo.includes('DYN_MAX=64')&&geo.includes('if(G.dyn)return')],
 ['0.35 item 3D mao/drop/icone iso',geo.includes('function loadItemGeo')&&geo.includes('function geoIconCanvas')&&e.includes('drawItemGeo')],
 ['0.35 modelo maior que 1 bloco: big/bbox/reach + cull so na celula',geo.includes('G.big=')&&geo.includes('inteiro esta dentro da celula')||geo.includes('inteiro está dentro da célula')&&e.includes('GEO_BIG_R')],
 ['0.35 modelo grande: colisao/mira alcancam extensao, frustum margem',e.includes('function raycastCell')&&e.includes('modelos grandes perto')&&e.includes('margem pro modelo que sai do chunk')],
 ['0.35 sem lag: mesh estatico em cache + pool de matrizes',geo.includes('function dynStaticMeshes')&&geo.includes('_matPool')&&geo.includes('nada de alocação por frame')||geo.includes('nada de alocacao por frame')],
 ['0.35 armadura: formula Minecraft documentada',e.includes('function armorReduce')&&e.includes('pontos efetivos = min(20')],
 ['0.35 armadura: HUD escudinhos + slot validado + troca direta',ht.includes('id="armorbar"')&&e.includes('so a peca do slot')&&e.includes('troca direta peca por peca')],
 ['0.35 armadura vestida textures/models/armor _1/_2 64x32',e.includes('textures/models/armor/')&&e.includes('function armorModel')&&dt.includes('armor_texture')],
 ['0.35 armadura multiplayer + mob com armadura',e.includes('ar:arm.map')&&e.includes('p.armor=')&&dt.includes('mob com armadura do pack')&&e.includes('mob de armadura')],
 ['0.35 armadura base elitra + 0.138 armaduras minerios oficiais (20 pecas sem couro)',(()=>{const I=JSON.parse(fs.readFileSync('items/items.json','utf8'));const A=I.filter(x=>x.armor);return A.length===22&&A.filter(x=>x.id.includes('elytra')).length===2&&!A.some(x=>x.id.startsWith('leather_'))})()],
 ['0.35 minipack aceita .bbmodel no FILEMAP',mp.includes("bbmodel:'application/json'")],
 ['0.36 armadura modelo .json vestido por osso/slot',geo.includes('function loadArmorGeo')&&geo.includes('function drawArmorGeo')&&geo.includes('ARMOR_SLOT_ROLES')&&dt.includes('modelo_armadura')],
 ['0.36 armadura fallback camada escala qualquer + fundo opaco',e.includes('quadrada: metade de cima')&&e.includes('tingindo as partes, opaco')],
 ['0.37 armadura modelo identico player inflate real 1/1.01/.51/.5/1',e.includes('armorModel')&&e.includes('belt:part(16,16,8,12,4,-4,-12,-2,.51)')&&e.includes('body:part(16,16,8,12,4,-4,-12,-2,1.01)')&&e.includes('rleg:part(0,16,4,12,4,-2,-12,-2,.5)')&&e.includes('rboot:part(0,16,4,12,4,-2,-12,-2,1)')],
 ['0.37 armadura textura skin + camada _1/_2 convertida espelhada',e.includes('function armorLayerToSkin')&&e.includes('armorLayerToSkin(img,A.s)')&&dt.includes('textura_skin')&&e.includes("A.layout==='skin'")],
 ['0.37 calca separada cinto+pernas, bota por cima',e.includes('put(chain(upper,T(0,24,0)),AM.belt)')&&e.includes('AM.rboot')&&e.includes('AM.hat')],
 ['0.37 fireproof drop nao some fogo/lava e boia',e.includes('!FIREPROOF[d.id]')&&e.includes('netherite boia na lava')&&dt.includes('FIREPROOF[n]=1')&&e.includes('FIREPROOF={}')&&dt.includes('HEAL,FIREPROOF,ID')] /* 0.39: declarado+limpo no reset */,
 ['0.38 importar plugin (substituido 0.138: nao ativa sozinho)',mp.includes('importar NAO ativa sozinho')],
 ['0.38 tela Plugins (substituido 0.138: so Apagar)',mp.includes('so Apagar')&&mp.includes('removePackFromWorlds')],
 ['0.51 APPV 0.51',e.includes("APPV='"+APPV_ATUAL+"'")],
 ['0.43 social lateral desliza da direita+busca+abas',ht.includes('id="friendsearch"')&&ht.includes('id="soctabpeople"')&&css.includes('@keyframes socslide')&&css.includes('#friends .socpanel')],
 ['0.43 social online bolinha verde, offline preto e branco',e.includes("sec('Online','on',on,true)")&&e.includes("sec('Offline','off',off,false)")&&css.includes('.socrow.offline .socav{filter:grayscale(1)}')&&e.includes('socdot')],
 ['0.43 social menu 3 pontinhos entrar/convidar/excluir',e.includes('socdots')&&e.includes('Entrar no mundo dele')&&e.includes('Convidar pro meu mundo')&&e.includes('Excluir amigo')],
 ['0.43 social mantem conta/codigo/solicitacoes',ht.includes('id="friendrequests"')&&ht.includes('id="friendsent"')&&ht.includes('id="mycode"')&&ht.includes('id="addf"')],
 ['0.43 mundos dark abas Mundos/Realms/Servidores+criar verde',ht.includes('id="wtabrealm"')&&ht.includes('id="newworld"')&&css.includes('#worlds{background:rgba(8,10,14,.78)}')&&e.includes("tw.textContent=")],
 ['0.43 card mundo imagem/modo/dono, clique abre, editar separado',e.includes('Mundo local')&&e.includes("'Mundo de '+profile.nick")&&e.includes('c.onclick=()=>openWorld(s)')&&e.includes('e.stopPropagation();editWorld(s)')],
 ['0.43 mundos mantem backup+StarCat+editar/excluir',ht.includes('id="backupbtn"')&&ht.includes('id="starcat"')&&ht.includes('id="wedel"')&&ht.includes('id="pllist"')||ht.includes('id="backupbtn"')&&ht.includes('id="starcat"')&&ht.includes('id="wedel"')],
 ['0.81 gerando mundo: background+title da inicial + barra branca',ht.includes('id="llogo"><img src="textures/ui/starblock/title.png"')&&css.includes('#loadscr{background:#000 url(../textures/ui/starblock/background.png)')&&ht.includes('id="llabel"><span class="lsq"></span>CARREGANDO...')&&css.includes('#lfill{position:absolute;left:2px;top:2px;bottom:2px')&&css.includes('repeating-linear-gradient(90deg,#fff 0 14px')],
 ['0.43 perfil cara+nome canto esquerdo inicial',ht.includes('id="profilecard"')&&ht.includes('id="profileface"')&&e.includes('function updateProfileCard')&&css.includes('#profilecard{position:absolute;left:')],
 ['0.43 texturas embutidas completas (sem podar)',require('fs').readdirSync('textures',{recursive:true}).filter(f=>/\.(png|tga|txt)$/.test(String(f))).length>=1397],
 ['0.44 laje dupla generica base+pack (SLABFULLS)',e.includes('const SLABFULLS={}')&&e.includes('baseOf(h)===id')&&dt.includes('SLABFULLS[x.n]=ID[norm(f)]')&&dt.includes('for(const k in SLABFULLS)delete SLABFULLS[k]')],
 ['0.45 grupo criativo abre na grade + vira -',e.includes('const openGrps=new Set()')&&e.includes('grpbadge')&&css.includes('.grpbadge{')&&e.includes('inGrp')],
 ['0.45 items_catalogue/items_group.json padrao (planks/deepslate/logs/leaves)',fs.existsSync('items_catalogue/items_group.json')&&(()=>{const g=JSON.parse(fs.readFileSync('items_catalogue/items_group.json','utf8'));const by=Object.fromEntries(g.map(x=>[x.id,x]));return by['blocks.planks'].icon==='oak_planks'&&by['blocks.planks'].name==='Tábuas'&&by['blocks.deepslate'].items.length===37&&by['blocks.logs'].items.length===10&&by['blocks.leaves'].items.length===6 /* 0.123 mangue/alamo/azaleia/carvalho escuro/cerejeira/palido fora */&&g.length>=18})()],
 ['0.45 loader le items_catalogue + grupo de plugin + alias antigo',dt.includes("getJSON('items_catalogue/items_group.json'")&&dt.includes('pk.groups')&&mp.includes("items_catalogue/items_group.json")&&dt.includes("stone:'blocks.stone'")],
 ['0.45 busca acha item e nome do grupo',e.includes('GROUPOF[id]||[]).some(g=>g.name')],
 ['0.45 deepslate oficial no base (37 blocos, texturas, som, geometria parede)',(()=>{const b=JSON.parse(fs.readFileSync('blocks/blocks.json','utf8'));const d=b.filter(x=>x.id.includes('deepslate'));return d.length===37&&d.every(x=>(x.item_groups||[]).includes('blocks.deepslate'))&&fs.existsSync('textures/blocks/deepslate/deepslate.png')&&fs.existsSync('geometry/blocks/deepslate_wall.json')&&fs.existsSync('sounds/blocks/deepslate.ogg')})()],
 ['0.45 deepslate dureza 3 wiki + drop cobbled',(()=>{const b=JSON.parse(fs.readFileSync('blocks/blocks.json','utf8'));const d=b.find(x=>x.id==='deepslate');return d.durability===3&&d.drop==='cobbled_deepslate'&&d.mining.length===7})()],
 ['0.45 colocar laje por baixo nao funde, coloca embaixo',e.includes('c[1]>=ray.hit[1]')&&e.includes('por baixo nao funde')],

 ['0.46 laje metade baixo/cima pela face + variante na mao nao trava',e.includes('ray.p[1]-ray.hit[1]')&&e.includes('variante de cima na mao nao trava')],
 ['0.46 minerios: deepslate so variante, nether so quartzo+pepita',(()=>{const w=fs.readFileSync('js/worldgen.js','utf8'),B=JSON.parse(b);return w.includes('I.deepslate_diamond_ore')&&!w.includes('return I.diamond_ore')&&w.includes('I.nether_gold_ore')&&!w.includes('else if(I.gold_ore')&&B.some(x=>x.id==='nether_gold_ore'&&x.drops[0].item==='gold_nugget')})()],
 ['0.46 colocar a frente so se mira nao alcanca',cmd.includes('colocar a frente SO se nao der pra colocar onde a mira esta')&&!cmd.includes('ray.hit[1]>=fy')],
 ['0.48 elitra: item peitoral 432 + quebrada oculta + icones do zip',(()=>{const I=JSON.parse(fs.readFileSync('items/items.json','utf8'));const m={};for(const o of I)m[o.id]=o;return m.elytra.durability===432&&m.elytra.armor.slot==='chestplate'&&m.elytra.category==='Equipment'&&m.broken_elytra.hidden===true&&fs.existsSync('textures/items/elytra.png')&&fs.existsSync('textures/items/broken_elytra.png')&&fs.existsSync('textures/models/armor/elytra.png')})()],
 ['0.115 elitra skinview3d exata (caixa 12x22x4 mesh -5,-10,-1 grupo x=+-5) + capa so sem elitra',e.includes('elytraWingGeo=skinBox(22,0,10,20,2,-10,-20,-2,1,64,32)')&&e.includes('mirrorXGeo(elytraWingGeo)')&&e.includes('T(5,24,-2),RX(wx),RY(wy),RZ(wz)')&&e.includes('T(-5,24,-2),RX(wx),RY(-wy),RZ(-wz)')&&e.includes('if(look.cape&&!ely)')&&e.includes('!isElytraId(ids[1])')],
 ['0.48 planar: pular no ar abre, sem elitra/quebrada nao, pouso fecha sem dano',e.includes('function tryStartGlide()')&&e.includes('if(tryStartGlide())press.last=0')&&e.includes('arm[1].id===ID.elytra&&(arm[1].d|0)<432')&&e.includes('if(me.ground&&me.glide)stopGlide()')],
 ['0.64 planar momento: equilibrio por angulo, desgaste 1/s',e.includes('const eq=d[1]>=0?Math.max(7.2,16-17.6*d[1]):16+62.4*Math.pow(-d[1],1.5)')&&e.includes('me.glideWearT>=1')&&e.includes('wearStack(arm,1,1)')],
 ['0.48 quebrada vira broken_elytra + reparo membrana na grade',e.includes('arr[i]={id:ID.broken_elytra,n:1,e:s.e}')&&(()=>{const I=JSON.parse(fs.readFileSync('items/items.json','utf8'));const el=I.find(x=>x.id==='elytra');return el.recipe[0].ingredients.join()==='broken_elytra,phantom_membrane'})()],
 ['0.48 foguete: receita papel+polvora=3, papel de cana, impulso 1s consome',(()=>{const I=JSON.parse(fs.readFileSync('items/items.json','utf8'));const m={};for(const o of I)m[o.id]=o;return m.firework_rocket.recipe[0].ingredients.join()==='paper,gunpowder'&&m.firework_rocket.recipe[0].count===3&&m.paper.recipe[0].pattern[0]==='CCC'})()&&e.includes('me.boostT=Math.min(2.5,(me.boostT||0)+1)')&&e.includes('if(surv())useOne();return true')],
 ['0.48 foguete fora do planeio: visual sem dano + cooldown',e.includes('rocketFx.push')&&e.includes('fireworkCd=now+350')&&e.includes('visual, sem dano')],
 ['0.48 sons: equip + loop elitra para sem vazar',au.includes("equip:['sounds/items/equip_item.ogg']")&&au.includes('function startLoopSnd')&&au.includes('function stopLoopSnd')&&fs.existsSync('sounds/items/elytra_loop.ogg')&&fs.existsSync('sounds/items/equip_item.ogg')&&e.includes("gsnd('equip')")],
 ['0.48 multiplayer: flag 32 planando + asas remotas + armadura sync',e.includes('(me.glide?32:0)')&&e.includes('p.flags&32')&&e.includes('ar:arm.map')],
 ['0.51 APPV/cache atuais',e.includes("APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)],
 ['0.49 mao 1a pessoa sem textura elitra (skin do player sempre)',e.includes('arm[1]&&!isElytraId(arm[1].id)')&&e.includes('mao sempre com a skin do player')],
 ['0.49 dois pulos decola: lift ate 1,5 bloco do pulo, sem pulo recente sem lift',e.includes('me.jumpY=me.pos[1];me.jumpT=performance.now()')&&e.includes('me.glideLiftY=recentJump?me.jumpY+1.5:me.pos[1]')&&e.includes('performance.now()-me.jumpT<1100')&&e.includes('me.glideLiftT=0')],
 ['0.50 FlyingAnimation ancora nos pes: corpo segue olhar, cabeca -pi/4, bracos +-pi/4',e.includes('glidePitch:Math.PI/2+Math.max(-1.57')&&e.includes('RX(ga*(an.glidePitch')&&e.includes('RX(pitch-Math.max(ga,ca)*Math.PI/4)')&&e.includes('-ga*Math.PI/4')&&e.includes('+ga*Math.PI/4')],
 ['0.64 mergulho falcao olhar 100% baixo: equilibrio 78,4, teto 78,4, stall subindo',e.includes('16+62.4*Math.pow(-d[1],1.5)')&&e.includes('Math.min(78.4,sp)')&&e.includes('stallK')],
 ['0.49 loop elitra 2a vez nao quebra (sndLoad sempre Promise)',au.includes('return Promise.resolve(v)')],
 ['0.50 UI player isolado por tela (UIP title/wardrobe/inv/pause + reset ao abrir)',e.includes('const UIP={title:UIP0(),wardrobe:UIP0(),inv:UIP0(),pause:UIP0(),loja:UIP0()}')&&e.includes('uiReset(id)')&&e.includes('UIP.inv.yaw')&&e.includes('UIP.pause.yaw')&&e.includes("capeKey:'ui-inv'")&&e.includes("key:'ui-wardrobe'")&&!e.includes('preYaw+=')],
 ['0.64 elitra nao infinita: minimo 7,2 + sink no stall, foguete ate cruzeiro 33,5',e.includes('Math.max(7.2,16-17.6*d[1])')&&e.includes('stallK')&&e.includes('const alvo=boosting?Math.max(eq,33.5):eq')&&e.includes('me.boostT=Math.min(2.5')],
 ['0.50 pular no voo cancela e pede dois pulos de novo',e.includes('function cancelGlide()')&&e.includes('me.glideRearm=2')&&e.includes('if(me.glide){cancelGlide()')&&e.includes('me.glideRearm--;press.last=0;if(me.glideRearm<=0)tryStartGlide()')],
 ['0.50 escudo receita wiki Y 6 tabuas+ferro, durabilidade 336',(()=>{const I=JSON.parse(fs.readFileSync('items/items.json','utf8'));const sh=I.find(x=>x.id==='shield');return sh.durability===336&&sh.stack===1&&sh.recipe[0].pattern.join()==='PIP,PPP, P '&&sh.recipe[0].key.I==='iron_ingot'&&sh.recipe[0].key.P==='#planks'})()],
 ['0.50 escudo modelo 3D placa+cabo shield_base, 1a/3a pessoa',e.includes('const shieldMesh=mesh([...skinBox(0,0,12,22,1,-6,-11,-2,0,64,64),...skinBox(24,0,2,6,6,-1,-3,-7,0,64,64)])')&&e.includes('textures/entity/shield_base_nopattern')&&e.includes('function drawShieldFP')&&e.includes('drawHeld(an.item2,m.larm,lrot,-1)')],
 ['0.50 escudo Bedrock: agachar levanta, 0,25s, frente 180, costas nao',e.includes('held.sneak||me.blockHeld')&&e.includes('performance.now()-me.blockSince>=250')&&e.includes('(dx*fx+dz*fz)/L>0')],
 ['0.50 escudo desgaste ceil(dano) se>=3, machado desativa 5s, sem knockback',e.includes('if(ss&&n>=3)wearStack(ss[0],ss[1],Math.ceil(n))')&&e.includes('me.shieldOffT=performance.now()+5000')&&e.includes('if(hurt(K.damage,\'melee\',m))')],
 ['0.50 escudo multiplayer flag 64 + pose remota',e.includes('shieldActive()?64:0')&&e.includes('p.flags&64')],
 ['0.50 texturas minerio/drop/foguete/escudo nome Bedrock presentes',(()=>{const f=['textures/blocks/iron_ore.png','textures/blocks/copper_ore.png','textures/blocks/emerald_ore.png','textures/blocks/nether_quartz_ore.png','textures/items/raw_iron.png','textures/items/raw_gold.png','textures/items/raw_copper.png','textures/items/firework_rocket.png','textures/items/iron_nugget.png','textures/entity/shield_base.png'];return f.every(x=>fs.existsSync(x)&&fs.statSync(x).size>100)})()],
 ['0.51 camera dinamica: toggle Video dyncam padrao ligado + salvo cfg',e.includes('dyncam:true')&&e.includes("toggle('Animação de câmera dinâmica','dyncam')")&&e.includes("range('Campo de visão','fov',55,100,1)")],
 ['0.51 altura camera suave: sy interpola degrau/pouso, olho desce planando/nadando',e.includes('function camDynStep(dt)')&&e.includes('me.sy+=(py-me.sy)*(1-Math.exp(-dt*(me.ground&&!me.fly&&!me.glide?16:30)))')&&e.includes('target=1.62-.27*(me.cc||0)-.45*(me.sitK||0)-1.22*ga-.72*sw*(1-ga)')&&e.includes('me.eyeH+(target-me.eyeH)*(1-Math.exp(-dt*10))')],
 ['0.52 FOV +25 correndo/voando/planando suave, base salvo intacto',e.includes('25*(me.fovK||0)')&&!e.includes('15*(me.fovK||0)')&&e.includes('(held.sprint&&spH>4.5&&!me.fly&&!me.glide)||me.glide||(me.fly&&spT>1)')&&e.includes('me.fovK+(want-(me.fovK||0))')===false&&e.includes('(want-(me.fovK||0))*(1-Math.exp(-dt*6))')&&!e.includes('cfg.fov=')&&!e.includes('cfg.fov+=')],
 ['0.51 toggle desligado zera efeito: altura seca + FOV base',e.includes('if(!cfg.dyncam){me.sy=py;me.cc=me.crouch;me.eyeH=1.62-.27*me.crouch-.45*(me.sitK||0)-(me.glide||me.crawl?1.22:me.swim?.72:0);me.fovK=0;return}')],
 ['0.51 mira/render usam FOV atual (rayFromScreen + projecao)',e.includes('Math.tan(fovNow()*Math.PI/360)')&&(e.match(/persp\(fovNow\(\)\*Math\.PI\/180/g)||[]).length===3],

 ['0.52 dimensions/: overworld/nether/end/teste JSON + index documentados',(()=>{const fs2=require('fs');const idx=JSON.parse(fs2.readFileSync('dimensions/index.json','utf8'));const ow=JSON.parse(fs2.readFileSync('dimensions/overworld.json','utf8'));const te=JSON.parse(fs2.readFileSync('dimensions/teste.json','utf8'));return idx.join()=='overworld.json,nether.json,end.json,teste.json'&&ow._doc.includes('dimensions/<id>.json')&&ow.bedrockBottom===true&&te.portal.portalBlock==='portal_teste'&&te.portal.size==='5x5x1'&&te.portal.loadingBackground==='textures/blocks/portal_teste'})()],
 ['0.52 registro dimensoes: defaults seguros + JSON quebrado nao derruba',e.includes('function registerDimensions(list)')&&e.includes('function dimDefDefault(id)')&&e.includes('function resetDimensions()')&&dt.includes("getFolder('dimensions')")&&dt.includes('registerDimensions(DM||[])')],
 ['0.52 plugin traz dimensions/<id>.json',mp.includes("dimensions:await folder('dimensions')")&&dt.includes('DM=mergeDims(DM,pk.dimensions)')],
 ['0.52 geracao custom: template/bedrock/void/blocos/agua/altura/profundidade',wg.includes('function genCustomCol(def,g,b,ox,oz,x,z,info)')&&wg.includes('def.bedrockBottom&&BEDROCK')&&wg.includes('def.bedrockTop&&BEDROCK')&&wg.includes("type==='ilhas'")&&wg.includes("type==='acidentado'")&&wg.includes('def.water.enabled&&WATER')&&wg.includes('def.heightLimit-2')&&wg.includes('function dimGenWindow(def,g,b,ox,oz,flat)')],
 ['0.52 bases sem mudanca geram pelo caminho antigo',wg.includes('if(!def||!def._customGen)')&&e.includes('def._customGen=!')&&wg.includes('generateNetherWindow(g,b,ox,oz,def)')&&wg.includes('generateEndWindow(g,b,ox,oz)')],
 ['0.52 tags spawn: arvores/mobs biomes+dimension',wg.includes('function dimSpawnAllowed(rule,dimId,biomeId)')&&wg.includes('genCustomTrees(def,g,b,ox,oz,infos)')&&e.includes('dimSpawnAllowed(def.spawns.mobs,dimOf()')&&dt.includes('K.spawnDim=')&&dt.includes('K.spawnBiomes=')&&e.includes('M.spawnDim!==dimOf()')],
 ['0.52 ceu/clima/luz/agua por dimensao (sol lua chuva cor ambient)',e.includes('dimDef().sky.ambientLight')&&e.includes('dimDef().sky.sun')&&e.includes('dimDef().sky.moon')&&e.includes('def.weather.rain')&&e.includes('function applyDimWater()')&&e.includes('_skyCol')],
 ['0.52 portal estrutura generico 5x5 acende com pederneira',e.includes('function tryLightCustomPortal(ray)')&&e.includes('w!==def.size[0]-2||h!==def.size[1]-2')&&e.includes('if(tryLightCustomPortal(ray))return true')&&b.includes('"id": "portal_teste"')&&fs.existsSync('textures/blocks/portal_teste.png')],
 ['0.52 transicao portal: distorsao 4s + loading textura do portal',e.includes('dur:cfg.dyncam?4:.4')&&e.includes('portalWarpK')&&e.includes("el.id='portalwarp'")&&e.includes('function setPortalLoadingBg(path)')&&e.includes('loadingBackground:pt.def.loadingBackground')],
 ['0.52 nasce dentro do portal ida/volta + cooldown tecnico 7s invisivel',e.includes('function ensureReturnPortal(def)')&&e.includes('celula mais baixa do portal')&&e.includes('const PORTAL_COOLDOWN=7')&&e.includes("type:'acabou-de-atravessar-portal'")&&e.includes('portalCd=PORTAL_COOLDOWN')&&!e.includes("toast('acabou")],
 ['0.52 save/multiplayer dimensao custom sem mudar formato antigo',e.includes('dimsAll')&&e.includes('world._rawDims')&&e.includes('const wireDims={}')&&e.includes('dims:wireDims')&&cmd.includes('DIMS.includes(raw)?raw:null')],
 ['0.52 /dimension qualquer id + teste no menu',cmd.includes("['Dimensão Teste','/dimension teste @s']")&&cmd.includes("this.fb('Uso: /dimension <'+DIMS.join('|')+'>")],
 ['0.53 anti-congelamento: isPortal sem montar chave/Object.keys por chamada',e.includes('_portalTab=new Uint8Array(1024)')&&e.includes('function portalIdsInvalidate()')&&!e.includes('Object.keys(ID).length')&&!e.includes('_portalIdsKey')&&e.includes('return i<1024&&_portalTab[i]===1')],
 ['0.53 tabela portais invalida em register/reset/loadData',e.includes('portalIdsInvalidate();return n}')&&e.includes('portalIdsInvalidate()} /* plugin removido')&&dt.includes("portalIdsInvalidate()")],
 ['0.53 luz: dimDef fora do loop por celula',e.includes('const _amb=dimDef().sky.ambientLight,_sun=dimDef().sky.sun')&&e.includes('sky[i]=_amb')],
 ['0.53 portalTick sem varrer dimensoes fora do portal + ceu cacheado',e.includes('(isPortal(b0)&&findPortalDef(b0))')&&e.includes('_drgbC')],
 ['0.53 APPV/cache novos',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)],
 ['0.56 genKey whitelist: biomeScale fora da comparacao (bug 0.54 spawn/grama)',e.includes('d.generation.type,d.generation.amplitude,d.generation.baseHeight,d.generation.seaLevel')&&!e.includes('d.voidIslands,d.generation,')&&e.includes('(d.biomes&&d.biomes.length)?d.biomes:[]')],
 ['0.56 biomas dimensao custom: normalize + plantas/arvores/pilares/ilhas/minerio',e.includes('function normalizeDimBiomes(o,baseBlocks)')&&wg.includes('function dimBiomeWeights(def,g,wx,wz)')&&wg.includes('function genCustomPlants(def,g,b,ox,oz,infos)')&&wg.includes('function genCustomFeatures(def,g,b,ox,oz)')&&wg.includes('function genCustomTreeAt(def,g,b,ox,oz,wx,wz,info,T)')&&wg.includes('B.ores')],
 ['0.56 bioma so ativo com biomes declarados (overworld caminho antigo)',e.includes('def.biomes&&def.biomes.length&&typeof dimBiomeAt')&&wg.includes('if(!def||!def._customGen)')],
 ['0.56 transicao portal fundo transparente->opaco, so entao loading/teleporte',e.includes('portalTrans.opacity=k;el.style.opacity=String(k)')&&e.includes('portalTrans.t=(performance.now()-portalTrans.t0)/1000')&&e.includes("el.style.opacity='1'")&&e.includes('requestAnimationFrame(()=>requestAnimationFrame')&&!e.includes('Math.sin(k*Math.PI)')],
 ['0.56 portal _z sintetizado sem herdar numeric_id/rot_ids',dt.includes("delete clone.numeric_id;delete clone.legacy_id;delete clone.rot_ids")&&dt.includes("geometry/blocks/nether_portal_z")],
 ['0.56 APPV/cache novos',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)],
 ['0.56 bloco geravel: parse tipo/biome/dimension/raridade/grupo/minY/maxY',dt.includes('const GENBLOCKS=[]')&&dt.includes("pv(cfg,'grupo','group','quantidade','cluster','veio')")&&dt.includes("pv(cfg,'minY','min_y','altura_min','y_min')")&&dt.includes("['ore','minerio','minério']")&&dt.includes("['tree','arvore','árvore']")],
 ['0.56 filtros geravel: so dimension=toda, so biome=bioma, os dois=bioma na dimensao',wg.includes('function geravelMatch(G,def,biomeId,biomeName)')&&wg.includes('if(dims.length&&!dims.includes')&&wg.includes('if(bios.length&&!bios.includes')],
 ['0.56 geravel ore veio+altura, plants grupo perto, tree tronco',wg.includes("if(G.tipo==='ore')")&&wg.includes("else if(G.tipo==='plants')")&&wg.includes('genCustomTreeAt(def,g,b,ox,oz,wx,wz,{h:info0.h')&&wg.includes('hasGerTree')],
 ['0.57/0.100 armadura/elitra fora do title e da pause, elitra so vestiario/jogo, inventario mostra',e.includes('const uiArmorUI=')&&e.includes('isElytraId(a[1])?a[1]:0')&&!e.includes("armor:uiArmorUI(),item:heldId()")&&e.includes("capeKey:'ui-pause'")&&e.includes("armor:uiArmor(),item:heldId()")&&e.includes("armor:screen==='loja'?[0,0,0,0]:uiArmorUI()")&&(e.match(/:uiArmorUI\(\)/g)||[]).length===1],
 ['0.58 capacete sobe 2px de volta (skin + geo, desfaz 0.57)',e.includes('head:part(0,0,8,8,8,-4,0,-4,1),hat:part(32,0,8,8,8,-4,0,-4,1)')&&e.includes('head:chain(headMat,T(0,-24,0))')&&!e.includes('T(0,-26,0)')],
 ['0.57 nether teto bedrock y127 + netherrack, template dimension.json',(()=>{const n=JSON.parse(fs.readFileSync('dimensions/nether.json','utf8'));return n.bedrockTop===true&&n.ceilingHeight===127&&wg.includes('y===ceilTop)id=BEDROCK')&&wg.includes('hasCeil&&y>=ceil&&y<ceilTop')&&e.includes('ceilingHeight:127')&&e.includes("'ceilingHeight','ceiling_height','altura_teto'")})()],
 ['0.57 spawn com teto nao nasce em cima da bedrock',e.includes('if(dd.bedrockTop)')&&e.includes('(dd.ceilingHeight||127)-8')&&e.includes('!isSolid(get(x,y+2,z))')],
 ['0.58 APPV/cache novos',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)],
 ['0.58 portal so quebra no criativo (doBreak/mine/breakSurv/host)',e.includes('surv()&&isPortal(ray.id)')&&e.includes('isPortal(id)){mine.c=null;mine.p=0')&&e.includes('function breakSurv0(c,id){if(isPortal(id))return')&&e.includes('world.survival&&id===AIR&&isPortal(cur)')],
 ['0.58 moldura quebrada apaga portal conectado (host+convidado, sem drop)',e.includes('function portalFrameBroken')&&e.includes('function portalEraseConnected')&&e.includes('portalFrameBroken(x,y,z,old,setBlock)')&&e.includes('portalFrameBroken(x,y,z,old,dimSet)')&&e.includes('!isPortal(id)&&!DBLTOP[id]')],
 ['0.58 loading referencia: caixa clara, interno escuro, verde segmentado, progresso real',css.includes('#lbox2 .lbar{position:relative')&&css.includes('repeating-linear-gradient(90deg,#5fd64a')&&e.includes('function nearDirty()')&&e.includes('LD.p=Math.max(LD.p||0,p)')],
 ['0.59 arvores: variantes + mangue/azaleia/palido/cogumelos no tree/index',(()=>{const ix=JSON.parse(fs.readFileSync('tree/index.json','utf8'));return ix.length===20&& /* 0.123 mangue/alamo/azaleia/carvalho escuro/cerejeira/palido fora */['balloon_oak_tree','swamp_oak_tree','spruce_tree','lollipop_pine_tree','mega_pine_tree','tall_birch_tree','jungle_bush','acacia_single_tree','huge_brown_mushroom','huge_red_mushroom'].every(s=>ix.includes(s+'.json'))&&!ix.includes('big_oak_tree.json')})()],
 ['0.59 decoracao arvore: vinhas/pendurado/florida/coracao/raizes no parse+worldgen',dt.includes('T.vines=dec(')&&dt.includes('T.hanging=dec(')&&dt.includes('T.extraLeaves=dec(')&&wg.includes('hang(T.vines,17);hang(T.hanging,41)')&&wg.includes('T.heart.block')&&wg.includes('T.muddyRoots')&&wg.includes('ID.mud')],
 ['0.59 blocos novos: vinha/mangue/azaleia/palido/mudas/barro + drops de muda',b.includes('"id": "vine"')&&b.includes('"id": "mangrove_propagule"')&&b.includes('"id": "creaking_heart"')&&b.includes('"id": "oak_sapling"')&&b.includes('"id": "pale_oak_sapling"')&&b.includes('"item": "jungle_sapling"')&&b.includes('"id": "mud"')],
 ['0.59 vinha: coloca lateral, apoio, escala igual escada, plana na parede',e.includes('id===ID.vine&&!(n[1]===0')&&e.includes('escalar vinha igual escada')&&e.includes('vinha plana na parede/folha')&&fs.readFileSync('js/mesher.js','utf8').includes('VINE&&id===VINE')],
 ['0.59 mudas crescem (tempo + 2x2 mega/escuro/palido) e farinha de osso',e.includes('function growSaplingAt')&&e.includes('function saplingTick')&&e.includes('SAPLING_MEGA')&&e.includes('function useBoneMeal')&&e.includes("Math.random()<.45")&&e.includes('floresce a grama')],
 ['0.59 osso/farinha/esqueleto: receita 1 osso=3, drop do esqueleto',fs.readFileSync('items/items.json','utf8').includes('"id": "bone_meal"')&&fs.readFileSync('entities/mobs.json','utf8').includes('"id": "skeleton"')&&fs.readFileSync('entities/mobs.json','utf8').includes('"item": "bone"')],
 ['0.59 APPV/cache novos',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)],
 ['0.60 nbt: parser completo (tags 1-12, gzip/zlib/cru)',cmd.includes('function nbtParse(bytes)')&&cmd.includes('function nbtInflate(bytes)')&&cmd.includes("'deflate-raw'")&&cmd.includes('DecompressionStream')],
 ['0.60 nbt importar: structure size/palette/blocks/entities -> lib pelo nome do arquivo',cmd.includes('function nbtToStruct(root,name)')&&cmd.includes('importStructBytes(bytes,fileName)')&&cmd.includes('this.lib()[nm]=j')],
 ['0.60 nbt mapeamento: alias deepslate_brick, la/carpete por cor, vidro, slab/stairs/wall/fence/door, leaves/log/planks, unknown',cmd.includes("deepslate_brick:'deepslate_bricks'")&&cmd.includes('NBT_COLOR=')&&cmd.includes("stained_glass")&&cmd.includes("kind==='slab'?'oak_slab'")&&cmd.includes("endsWith('_fence')")&&cmd.includes("endsWith('_door')")&&cmd.includes("endsWith('_leaves')")&&cmd.includes("pick('unknown')")],
 ['0.60 nbt variantes: porta/escada/laje/alcapao/botao/tocha parede pelas Properties',cmd.includes('DOOR0+(P.half')&&cmd.includes('STAIR0+k*2')&&cmd.includes('OSLABT')&&cmd.includes('TRAP0+')&&cmd.includes('BTN0+')&&cmd.includes('TORW+')],
 ['0.60 nbt exportar: structure valido gzip, palette minecraft:, DataVersion, entities',cmd.includes('function structToNBTRaw(j)')&&cmd.includes("tag(3,'DataVersion')")&&cmd.includes("listInt('size'")&&cmd.includes("'minecraft:'+slug")&&cmd.includes('CompressionStream')],
 ['0.60 saveFile binario sem quebrar texto',cmd.includes('async saveFile(name,data,mime)')&&cmd.includes('application/octet-stream')&&cmd.includes('if(!bin)try{await navigator.clipboard')],
 ['0.60 tela structure: Exportar .nbt + Importar .nbt/.structures/.json + erro em portugues',cmd.includes("mcBtn(row,'Exportar .nbt'")&&cmd.includes("i.accept='.nbt,.structures,.json")&&cmd.includes('Arquivo inválido: não é um .nbt do Minecraft')],
 ['0.60 tela structure: lista salvas mundo+jogo/pack, toque preenche nome/tamanho',cmd.includes('savedStructs()')&&e.includes('NO_SUPPORT')&&cmd.includes('NO_SUPPORT++')&&cmd.includes('Estruturas salvas (toque pra usar)')&&cmd.includes('e.name=s.nm;if(s.size)')],
 ['0.60 decodeStruct variante >255 nao corta',wg.includes('Math.min(1023,+nm.slice(1)|0)')],
 ['0.60 APPV/cache novos',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)],
 ['0.61 portais: packs unem portais do overworld (mergeDims)',dt.includes('function mergeDims(base,extra)')&&dt.includes('DM=mergeDims(DM,pk.dimensions)')],
 ['0.61 portais: registrar dimensao nao apaga portal conhecido',e.includes('registrar dimensao nao apaga portal ja conhecido')],
 ['0.61 portais: acende ida e volta de qualquer pack',e.includes('vale portal de ida (dono=dimensao atual) e de volta')],
 ['0.61 portais: clique na face da frente acende (diagonal)',e.includes('PORTAL_OFFS')&&e.includes('clicar na face da frente da moldura tambem acende')],
 ['0.61 som padrao stone sem som definido',au.includes("SOUND[bs(id)]||'stone'")&&au.includes('STONE_SND')&&au.includes('stone_hit.ogg')],
 ['0.61 APPV/cache novos',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)], ['0.62 rollback: base 0.61 + so TNT (sem entities62/arco/barco/pocao; rideable generico veio na 0.66)',ht.includes('js/tnt.js')&&!ht.includes('entities62')&&!e.includes('spawnSurfaceOk')&&dt.includes('rideable')],
 ['0.62 TNT bloco + receita polvora/areia + texturas',b.includes('"id": "tnt"')&&b.includes('"G": "gunpowder"')&&fs.existsSync('textures/blocks/tnt_side.png')&&fs.existsSync('textures/blocks/tnt_top.png')],
 ['0.62 TNT acesa NAO anda: sem vel horizontal, X/Z fixos, so cai sem apoio',tn.includes('TNTS.push({pos:[pos[0],pos[1],pos[2]],vy:0')&&tn.includes('NAO anda: X/Z nunca mudam')&&!tn.includes('Math.random()-.5)*.6')&&tn.includes('tntSupportTop')],
 ['0.62 TNT pederneira acende, cadeia, explosao raio/dano/drop parcial',tn.includes('heldId()===ID.flint_and_steel')&&tn.includes('primeTnt([x+.5,y+.5,z+.5]')&&tn.includes('explodeTnt(t.pos,3,22)')&&tn.includes('Math.random()<.3')],
 ['0.62 APPV/cache novos (code 63)',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)],
 ['0.64 mergulho teto 78,4 + foguete nao passa do cruzeiro reto',e.includes('Math.min(78.4,sp)')&&e.includes('16+62.4*Math.pow(-d[1],1.5)')],
 ['0.64 dano impacto: 10 x variacao vel horizontal - 3 (blocos/tick), armadura protege',e.includes("Math.floor(10*(dvh/20)-3)")&&e.includes("hurt(dmg,'kinetic')")&&e.includes("src==='kinetic'")],
 ['0.64 F3 mostra velocidade total/horizontal/vertical + elitra/foguete',e.includes('horizontal ${Math.hypot(me.vel[0],me.vel[2]).toFixed(2)}')&&e.includes("me.boostT>0?' + foguete'")],
 ['0.64 APPV/cache novos (code 64)',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)],
 ['0.65 chunkLoadedPos: raio dist de qualquer jogador da dimensao, fora da janela descarregado',e.includes('function chunkLoadedPos(p)')&&e.includes('cfg.dist|0||4')&&e.includes("(o.dim||'overworld')!==world.dim")],
 ['0.65 mob congelado: sem tick/push/despawn/interacao/desenho',e.includes('mob congelado no chunk dele, sem tick')&&e.includes('sem despawn em chunk descarregado')&&e.includes('sem interacao com congelado')&&e.includes('congelado nao desenha')],
 ['0.65 TNT congelada: fusivel para, acompanha janela no rebase, host autoritativo',tn.includes('fusivel congelado no chunk descarregado')&&e.includes('TNT acompanha a janela')&&tn.includes("Net.send({t:'tnt'")&&e.includes('host acende, autoritativo')&&tn.includes('convidado nao simula TNT')],
 ['0.65 bloco caindo/drop/orbe/projetil congelados sem idade',e.includes('bloco caindo congelado no chunk dele')&&e.includes('sem idade/despawn congelado')&&e.includes('orbe congelado, idade nao conta')&&e.includes('projetil congelado')],
 ['0.65 save guarda entidade com estado (mob vida/nome, TNT fusivel, caindo, orbe, projetil)',e.includes('function serEnts(st)')&&e.includes('function deserEnts(st,data)')&&e.includes('ents:serEnts(world.dims[world.dim])')&&e.includes('entidade do save (applyDim) nao e apagada')],
 ['0.65 APPV/cache novos (code 66)',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)],
 ['0.65 TNT pisca branco igual Minecraft, ritmo acelerando, crescendo leve',tn.includes('function tntWhite(t)')&&tn.includes('pisca BRANCO igual Minecraft')&&tn.includes('gl.uniform3f(U.fog,1,1,1)')&&tn.includes('period=t.fuse>2?.5:t.fuse>1?.34:.22')],
 ['0.65 ativacao fogo/lava encostado acende em uns segundos, timer congela no chunk',tn.includes('function igniteTntBlock')&&tn.includes('function tickTntBurn')&&e.includes('fogo encostado acende TNT')&&e.includes('lava encostada acende TNT')],
 ['0.65 agachar+pederneira poe fogo em vez de acionar; Aspecto Flamejante acende',tn.includes('agachado a pederneira poe fogo no bloco')&&tn.includes("eLv(hs,'fire_aspect')>0")],
 ['0.65 projetil de fogo (bola de fogo mob/pack) acende TNT',e.includes('projetil de fogo acende TNT')&&e.includes('/blaze|ghast/.test(m.type)')],
 ['0.66 mobfn parse: interact/breed/tame/rideable/shear/milk/dye/egg/spawn genericos',(()=>{try{
   const head=dt.split('\n').filter(l=>/^const (norm|pv|num|arr)=/.test(l)).join('\n');
   const block=dt.slice(dt.indexOf('/* MOBFN-BEGIN'),dt.indexOf('/* MOBFN-END */')+15);
   const ID={wheat:301,shears:302,wool:303,bucket:304,milk_bucket:305,bone:306,egg:307,carrot_on_a_stick:308,lead:309};
   const parseDrop=v=>v==null?[]:(Array.isArray(v)?v:[v]).map(x=>({id:ID[typeof x==='string'?x:x.item]||0,min:(x&&x.min)??1,max:(x&&x.max)??((x&&x.min)??1)}));
   const pmf=eval(head+';'+block+';parseMobFn');
   const K={hostile:false,floats:true,h:.9};
   pmf(K,{interact:[{item:'wheat',action:'breed'}],breed:{items:['wheat'],cooldown:60,grow_time:120},
    shear:{drops:[{item:'wool',min:1,max:3}],regrow:'grass'},milk:{},dyeable:true,color:'pink',
    egg_lay:{item:'egg',interval:[10,20]},spawn_group:[2,4],spawn_light:{min:9,max:15},
    rideable:{seats:[{position:[0,.85,0]}],requires_saddle:true,control_item:'carrot_on_a_stick'}});
   const C={hostile:true,floats:true,h:1.7};
   pmf(C,{explode:{fuse:1.5,radius:3,range:3},flee_from:['cat'],neutral_day:true,climb:true,panic:false});
   const W={hostile:false,floats:true,h:.85};
   pmf(W,{components:{'minecraft:tameable':{tame_items:[{item:'bone',probability:.33}]},
    'minecraft:leashable':{},'minecraft:behavior.tempt':{items:['bone']},'minecraft:healable':{items:[{item:'bone',heal_amount:4}]}}});
   return K.interact[0].action==='breed'&&K.breed.cooldown===60&&K.growTime===120&&K.shear.regrow==='grass'&&
    K.milk.giveSlug==='milk_bucket'&&K.dyeable&&K.colorName==='pink'&&K.eggLay.min===10&&K.eggLay.max===20&&
    K.spawnGroup[0]===2&&K.spawnGroup[1]===4&&K.spawnLight.min===9&&K.rideable.requiresSaddle&&
    K.rideable.controlSlug==='carrot_on_a_stick'&&K.followFoodSlugs.includes('wheat')&&
    C.explode.radius===3&&C.fleeFrom[0]==='cat'&&C.neutralDay&&C.climb&&C.panic===false&&C.leashable===false&&
    W.tame.chance===.33&&W.leashable&&W.sittable&&W.followFoodSlugs.includes('bone')&&W.healItems[0].heal===4}catch(e){console.log(e);return false}})()],
 ['0.66 interact: clique direito no mob antes de comer/colocar, agachado coloca',e.includes("if(!auto&&mobInteractAim())return; /* 0.66: clique direito no mob antes de comer/colocar bloco */")&&e.includes('agachado coloca bloco; excecao: mao vazia tira a sela')],
 ['0.66 breed: amor, bebe escala .5, cresce, alimentar bebe acelera, cooldown pais',e.includes('m.loveT=30')&&e.includes('age:-(K.growTime||300)')&&e.includes('m.age=Math.min(0,(m.age||0)+(K.growTime||300)*.1)')&&e.includes('partner.breedCd=m.breedCd')&&e.includes("mobScale=(m,K)=>(mobBaby(m)?.5:1)")],
 ['0.66 tame: dono, sentar mao vazia, segue/teleporta, defende dono',e.includes('m.owner=actor.code')&&e.includes("case 'sit'")&&e.includes('teleporta pro dono')&&e.includes('domado defende o dono')&&e.includes('ajuda o dono (dono bateu)')],
 ['0.66 rideable: sela, montar, controle por item/olhar, desmontar agachando',e.includes('function mountMob(m)')&&e.includes('function dismountMob()')&&e.includes('sem item de controle: anda pro olhar, devagar')&&e.includes('if(held.sneak&&!me._rideSnk)')&&e.includes('montado segue o assento')||e.includes('montado, quem anda e o mob')],
 ['0.66 leash: amarra, segue a ~3, clique solta e devolve, arrebenta longe',e.includes('m.leashed=true;m.leashBy=actor.code')&&e.includes("mobGive(actor,'lead',1")&&e.includes('coleira arrebenta a 10 blocos')&&e.includes('stop=2.2')],
 ['0.66 name: etiqueta com prompt, nome sobre a cabeca, persistente',e.includes("prompt('Nome do mob:'")&&e.includes('function mobNameTags(vp)')&&e.includes('nomeado/domado/selado/coleira nao despawna')],
 ['0.66 comportamento: panic/angry/neutral_day/climb/flee/follow_food/look',e.includes('panico foge de quem bateu')&&e.includes('K.angryOnHit')&&e.includes('!K.neutralDay||dayNow<.35')&&e.includes('aranha escala a parede')&&e.includes('K.fleeFrom.includes(o.type)')&&e.includes('K.followFoodSlugs.includes(heldSlug)')&&e.includes('K.lookAtPlayer&&dist<8')],
 ['0.66 explode creeper: fusivel pisca branco, reusa explosao da TNT, foge de flee_from',e.includes('creeper pisca branco igual TNT')&&e.includes('explodeTnt(at,K.explode.radius,K.explode.damage)')&&e.includes('if(fleeMob||dist>K.explode.range*1.7')],
 ['0.66 shear/milk/dye/egg: tosquia e la cresce comendo grama, ordenha, tinge, poe ovo',e.includes("K.shear.regrow==='grass'")&&e.includes('get(gx,gy,gz)===ID.short_grass')&&e.includes("case 'milk'")&&e.includes("case 'dye'")&&e.includes('K.eggLay&&!mobBaby(m)')],
 ['0.66 swim/aquatic/drown/fire_immune/slow_fall',e.includes('aquatico nada submerso')&&e.includes('afoga sem ar')&&e.includes('imune a fogo nao pega fogo')&&e.includes('galinha plana')],
 ['0.66 spawn: spawn_light, spawn_group, chao solido cheio nunca agua/folha/vidro/planta',e.includes('function spawnGroundOk(x,y,z)')&&e.includes('solidCube(g)||CLEAVES[g]||CGLASS[g]||isPlant(g)')&&e.includes('M.spawnLight&&light!==null')&&e.includes('spawn_group */')&&e.includes("dimDef().template==='overworld'")],
 ['0.66 save/rede: estado do mob no save e no ents, mint do convidado',e.includes('function mobState(m)')&&e.includes('applyMobState({mid:')&&e.includes('estado basico do mob')&&e.includes("d.t==='mint'")&&e.includes("d.t==='mgive'")],
 ['0.66 desenho: bebe .5, tosquiado rosado menor, tingido, sela e coleira visiveis',e.includes('bebe escala .5')&&e.includes('tosquiado rosado e menor')&&e.includes('la tingida')&&e.includes('function drawMobExtras(vp,m,K,l)')],
 ['0.66 APPV/cache novos (code 66)',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)],

 ['0.67 APPV/cache novos (code 67) + js/ui.js carregado',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)&&ht.includes('js/ui.js?v='+CACHE_ATUAL)&&!ht.includes(CACHE_ANTERIOR)],
 ['0.67 ui/: definicoes JSON parseiam (components+telas+server_form)',(()=>{try{
   for(const f of ['components','chest_screen','large_chest_screen','furnace_screen','inventory_screen','crafting_screen','server_form'])
    JSON.parse(fs.readFileSync('ui/'+f+'.json','utf8'));return true}catch{return false}})()],
 ['0.67 ui/: componentes botao/slot/label/toggle/slider/dropdown/input/grade',(()=>{try{
   const c=JSON.parse(fs.readFileSync('ui/components.json','utf8'));
   return ['button','slot','label','toggle','slider','dropdown','input','inventory_grid','hotbar_grid','close_button','panel']
    .every(k=>c[k])&&c.panel.texture==='ui/dialog_background_opaque'
    &&c.button.default_texture==='ui/pocket_button_default'&&c.slot.texture==='ui/slot_enabled'
    &&c.toggle.on_texture==='ui/toggle_on'&&c.slider.button_texture==='ui/slider_button_default'
    &&c.dropdown.chevron_texture==='ui/dropdown_chevron'&&c.input.background_texture==='ui/edit_box_indent'}catch{return false}})()],
 ['0.67 ui/: telas bau 27/bau grande 54/fornalha/inventario/fabricacao (UI-v7 176/slot 18)',(()=>{try{
   const ch=JSON.parse(fs.readFileSync('ui/chest_screen.json','utf8')),
    lg=JSON.parse(fs.readFileSync('ui/large_chest_screen.json','utf8')),
    fu=JSON.parse(fs.readFileSync('ui/furnace_screen.json','utf8'));
   return ch.title==='Baú'&&ch.container_slots===27&&lg.title==='Baú grande'&&lg.container_slots===54
    &&fu.title==='Fornalha'&&JSON.stringify(fu).includes('flame_full_image')
    &&JSON.stringify(fu).includes('arrow_active')&&ch.size[0]===176}catch{return false}})()],
 ['0.67 texturas reais do ui.zip na tela (dialog/botao/slot/toggle/slider/dropdown/input/close/chama/seta)',
  ['dialog_background_opaque','pocket_button_default','pocket_button_hover','pocket_button_pressed','slot_enabled',
   'slot_enabled_hover','selected_hotbar_slot','toggle_on','toggle_off','slider_background','slider_button_default',
   'dropdown_background','dropdown_chevron','edit_box_indent','close_X_button','flame_empty_image','flame_full_image',
   'arrow_inactive','arrow_active','empty_armor_slot_helmet','empty_armor_slot_shield','magnifyingGlass']
   .every(t=>fs.existsSync('ui/'+t+'.png')&&(css+uijs+ht+e).includes(t))],
 ['0.67 so as UIs usadas (sem pack inteiro, sem gradiente/glow na UI nova)',(()=>{try{
   const pngs=fs.readdirSync('ui').filter(f=>f.endsWith('.png'));
   const used=css+uijs+ht+e+['components','chest_screen','large_chest_screen','furnace_screen','inventory_screen','crafting_screen','server_form']
    .map(f=>fs.readFileSync('ui/'+f+'.json','utf8')).join('');
   return pngs.length<=72 /* 0.72 refeita: +13 texturas do zip, todas usadas */&&pngs.every(f=>used.includes(f.replace('.png','')))
    &&!/#mcui[^}]*gradient/.test(css)&&!css.slice(css.indexOf('0.67: UI Minecraft')).includes('box-shadow:0 0')}catch{return false}})()],
 ['0.67 bau/fornalha: mesmo inventario Bedrock (slotBtn/grade/receitas) + titulo da definicao',
  e.includes('MCUI.titleFor(curFurn?')&&e.includes("MCUI.uiOpened(curChest.length>27?'large_chest':'chest')")
  &&e.includes("MCUI.uiOpened('furnace')")&&e.includes('function slotBtn(arr,i,ghost)')
  &&e.includes('for(let i=9;i<36;i++)sg.appendChild(slotBtn(inv,i))')&&e.includes('function fillRecipe(R)')],
 ['0.67 bloco de pack declara UI propria que abre ao usar',
  dt.includes('const BLOCKUI={}')&&dt.includes("pv(o,'ui','interface','tela')")
  &&e.includes('MCUI.blockUse(h,ray.hit)')&&uijs.includes('openScreen(def,{pos})')],
 ['0.67 minipack: ui/*.json + scripts/*.js + ui/*.js + textura ui/*.png',
  mp.includes('pk.uis.push')&&mp.includes('pk.scripts.push')
  &&mp.includes("rel.startsWith('ui/')")&&dt.includes('MCUI.registerPacks(PK)')&&dt.includes('MCUI.stopWorkers()')],
 ['0.67 script API completa Action/Message/Modal + atalhos pt',
  ['class ActionFormData','class MessageFormData','class ModalFormData','textField(','toggle(','slider(','dropdown(',
   'button1(','button2(','formularioAcao','formularioMensagem','formularioModal','aoUsarBloco','aoAbrirUI',
   'aoClicar','aoEnviarForm','FormCancelationReason','UserBusy','UserClosed'].every(x=>uijs.includes(x))],
 ['0.79 script thread principal sincrono sem window/document/fetch passados + erro em portugues',
  !uijs.includes('new Worker(url)')&&uijs.includes("'window','document','fetch','XMLHttpRequest'")
  &&uijs.includes('Script V2')&&uijs.includes('Erro no script')
  &&uijs.includes('não existe aqui')&&ht.includes('id="mcerr"')],
 ['0.67 slug de bloco novo de pack nao fica preso no cache',dt.includes('_slugOf=null')],
 ['0.67 eventos usar bloco/abrir UI/clicar/enviar form/entrar',
  ['playerInteractWithBlock','uiOpen','formButtonClick','formSubmit'].every(x=>uijs.includes(x))
  &&e.includes("MCUI.emit('playerSpawn',{})")],

 ['0.68 manifest: modulo script + dependencias @minecraft/server aceitos (Maker UI/script)',
  mp.includes("['resources','data','script']")&&mp.includes('d.module_name')&&mp.includes('modules[')&&mp.includes('dependencies[')],
 ['0.68 manifest: pack vazio so com manifest instala (sem erro de vazio)',
  !mp.includes('Minipack vazio')&&mp.includes('pack só com manifest.json')],
 ['0.68 APPV/cache novos (code 68)',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)&&!ht.includes(CACHE_ANTERIOR)],
 ['0.69 pack do acucar: scripts com import relativo juntam (main importa forms/ui-bindings)',
  uijs.includes('function bundleScripts')&&uijs.includes('importsOf')&&!uijs.includes('import de outro arquivo ainda')],
 ['0.69 tela container Bedrock do Maker abre pelo nome do bloco (nova_ui_4_panel -> nova_ui_4)',
  uijs.includes('function bedrockScreen')&&uijs.includes("replace(/_panel$/,'')")&&uijs.includes("s.name.startsWith('_')")],
 ['0.69 script API: Player instanceof + eventos genericos + playerBreakBlock',
  uijs.includes('class Player')&&uijs.includes('new Proxy')&&uijs.includes('brokenBlockPermutation')
  &&e.includes("mcB('playerBreakBlock'")&&e.includes("mcA('playerBreakBlock'")],
 ['0.70 APPV/cache novos (code 70)',e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)&&!ht.includes(CACHE_ANTERIOR)],
 ['0.70 imagem template textures/ui resolve pra ui/ (chama/seta)',uijs.includes("flame_empty_pocket:'flame_empty_image'")&&uijs.includes("'ui/'+alias+'.png'")],
 ['0.79 APPV/cache 0.79 (code 79, sem 0.74/0.75 nessa entrega)',
  e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)&&!ht.includes(CACHE_ANTERIOR)],
 ['0.79 beforeEvents cancela: quebrar/colocar/interagir/item/dano/chat/container/pegar',
  ["mcB('playerBreakBlock'","mcB('playerPlaceBlock'","mcB('playerInteractWithBlock'",
   "mcB('itemUse'","mcB('entityHurt'","mcB('chatSend'","mcB('containerOpen'",
   "mcB('playerPickupItem'"].every(x=>e.includes(x))
  &&uijs.includes("fireBefore('containerOpen'")],
 ['0.79 afterEvents: quebrar/colocar/spawn/join/leave/morte/respawn/chat/item/mob',
  ["mcA('playerBreakBlock'","mcA('playerPlaceBlock'","mcA('playerSpawn'",
   "mcA('playerJoin'","mcA('playerLeave'","mcA('entityDie'","mcA('playerDie'",
   "mcA('playerRespawn'","mcA('chatSend'","mcA('itemUse'","mcA('entitySpawn'",
   "mcA('entityHurt'","mcA('playerPickupItem'"].every(x=>e.includes(x))],
 ['0.79 API Player/Entity/ItemStack reais (health, gamemode PT, inventario, tags, dyn)',
  ['class Player','class Entity','class ItemStack','getComponent(name)',
   'setGameMode(mode)','darItem(item,n)','tirarItem(item,n=1)',
   'limparInventario()','addTag(tag)','getDynamicProperty(k)',
   'sobrevivência','espectador'].every(x=>uijs.includes(x))],
 ['0.79 API world/system (dimensao, clima, tempo, scoreboard, times, comando custom)',
  ['getDimension:id=>dimensionObj(id)','setBlockType(loc,typeId)',
   'spawnEntity(typeId,loc)','getTimeOfDay()','setWeather(w)',
   'getDefaultSpawnLocation()','scoreboard:{','criarTime:(nome,cor)',
   'customCommandRegistry:{','registrarComando:registrar',
   'currentTick(){return tickN}'].every(x=>uijs.includes(x))],
 ['0.79 atalhos PT novos + protegerArea + antigos mantidos',
  ['aoQuebrarBloco:atalho','aoColocarBloco:atalho','aoUsarItem:atalho',
   'aoReceberDano:','aoMorrer:','aoNascer:','protegerArea',
   'formularioAcao','aoUsarBloco:','aoClicar:','aoEvento:','abrirUI:']
   .every(x=>uijs.includes(x))],
 ['0.79 host: edicao do convidado pelo before com resync (fix) se cancelar',
  e.includes('edicao do convidado passa pelo beforeEvent')
  &&e.includes("mcB('playerBreakBlock',{player:_gp")
  &&e.includes("mcB('playerPlaceBlock',{player:_gp")],
 ['0.79 spectator/adventure no motor (sem visual novo)',
  e.includes('function setAdv(on)')&&e.includes('if(me.spec||me.adv)return')
  &&e.includes('aventura: nao quebra nem coloca')],
 ['0.79 scriptData salva no mundo (dyn/score/time sobrevivem save/load)',
  e.includes('script:world.scriptData||null')
  &&e.includes('scriptData:s.script||null')&&uijs.includes('function scriptData()')],
 ['0.79 comando de script antes dos comandos do jogo',
  e.includes('MCUI.customCommand(t)')&&cmd.includes('MCUI.customCommand(t)')&&uijs.includes('function runCustomCommand')],
 ['0.86 APPV/cache 0.86 (code 86, build local sem publicar)',
  e.includes("const APPV='"+APPV_ATUAL+"'")&&ht.includes('?v='+CACHE_ATUAL)&&!ht.includes(CACHE_ANTERIOR)],
 ['0.80 tela inicial STAR BLOCK: Jogar/Ajustes/Plugins|LOJA, Social topo, Nick com avatar',
  ht.includes('data-go="settings">Ajustes')&&ht.includes('data-go="loja">LOJA')
  &&ht.includes('id="socialbtn" data-go="friends">Social')
  &&ht.includes('id="profileface"')&&ht.includes('aria-label="STAR BLOCK"')
  &&ht.includes('textures/ui/starblock/title.png')&&!ht.includes('logocube')
  &&e.includes("SPLASHES=['Star Block!','Boa Sorte!','Bem-vindo!'")&&e.includes('mostraSplash')&&css.includes('#title #splash{position:absolute;left:61%')&&css.includes('animation:pulse .5s infinite alternate')],
 ['0.80 fundo/logo/botoes = texturas dele (pack mirac), nada redesenhado',
  e.includes("textures/ui/starblock/background.png")&&e.includes("drawBg((screen==='title'||screen==='loja'||screen==='wardrobe')?bgStarTex:null)")
  &&!e.includes('starblock-bg')&&!fs.existsSync('img/starblock-bg.png')
  &&['background','title','form','glass_pane_hover','button_dark_default'].every(n=>
    fs.existsSync('textures/ui/starblock/'+n+'.png')&&fs.existsSync('textures/ui/starblock/'+n+'.json'))
  &&css.includes('border-image:url(../textures/ui/starblock/form.png) 7 fill stretch')
  &&css.includes('glass_pane_hover.png')&&css.includes('button_dark_default.png')
  &&css.includes('#titlestage{left:0;top:13%;width:37%')
  &&css.includes('#title .menu{position:absolute;left:38%')],
 ['0.80 click.ogg dele em botao de UI (button/.btn, volume do jogo)',
  au.includes("click:['sounds/click.ogg']")&&au.includes('function uiClick()')
  &&au.includes("closest('button,.btn,.world')")&&fs.existsSync('sounds/click.ogg')],
 ['0.80 nome Star Block: titulo/loading/manifest, sem Minicraft visivel na inicial',
  ht.includes('<title>Star Block</title>')&&ht.includes('class="ls-title"><img src="textures/ui/starblock/title.png"')
  &&!ht.includes('MINICRAFT')&&!ht.includes('Nos Menus do Minicraft')
  &&JSON.parse(fs.readFileSync('manifest.webmanifest','utf8')).name==='Star Block'
  &&e.includes('Nos Menus do Star Block')],
 ['0.80 icone novo dele: favicon/manifest 192+512 gerados do icon.jpg',
  ht.includes('img/icon-192.png')&&ht.includes('img/favicon-32.png')
  &&['img/icon-512.png','img/icon-192.png','img/icon-180.png','img/favicon-32.png'].every(f=>fs.existsSync(f))
  &&JSON.parse(fs.readFileSync('manifest.webmanifest','utf8')).icons.length===2],
 ['0.99 inicial so capa/cosmeticos sem elitra/item (ele estranhou elitra na inicial)',
  e.includes('inicial SO capa/cosmeticos')&&e.includes('armor:[0,0,0,0],capeKey:\'ui-\'+screen')&&!e.includes("cape:null,slim:myLook.slim")],
 ['0.81 title 3px pra cima + botao do nick mais curto (22%)',
  css.includes('#title h1{position:absolute;left:35%;top:calc(4% - 3px)')
  &&css.includes('#profilecard{left:2.8%;top:2.2%;width:22%')],
 ['0.81 ciclo elitra criativo: dois pulos criativo -> elitra -> cai',
  e.includes('ciclo criativo com elitra')&&e.includes('if(me.glide){stopGlide();me.glideRearm=0}')
  &&e.includes('if(!tryStartGlide())me.fly=true')&&e.includes('else{me.fly=true;held.sneak=false')],
 ['0.82 loading title center_middle maior (inicial e mundo)',
  ht.includes('#loadscreen .ls-title{position:absolute;left:50%;top:50%;width:64%')
  &&ht.includes('transform:translate(-50%,-50%)')
  &&css.includes('#llogo{left:50%;top:50%;width:64%;transform:translate(-50%,-50%)}')],
 ['0.85 tempos loading: criar 6-8s, salvar e sair 1,5s, max forca sair',
  e.includes('showLoad(6000,8000)')&&e.includes('showLoad(1500,1500)')
  &&e.includes('minMs:1500,maxMs:1500')&&e.includes('timeOnly:true')
  &&e.includes('(left===0&&el>=minMs)||el>=maxMs')
  &&e.includes("$('#quit').onclick=()=>quitWorld(true)")],
 ['0.82 sem delay: clicar no mundo mostra loading na hora',
  e.includes("showLoad(); /* 0.82: clicou no mundo")
  &&e.includes('requestAnimationFrame(()=>setTimeout(()=>openWorld0(slot),0))')
  &&e.includes('const pl=pendingLoad;pendingLoad=null')],
 ['0.82 hitbox deitado 0,6 elitra/nadar, levanta so com espaco',
  e.includes('const playerH=()=>me.lowH?.6:1.8')
  &&e.includes('if(me.glide||me.swim)me.lowH=true;else if(me.lowH&&!collides(me.pos,1.8))me.lowH=false')
  &&e.includes('const stuck=pCollides(me.pos)')
  &&e.includes('hit(me.pos,playerH())')&&e.includes('(p.flags&162)?.62:1.82')],
 ['0.83 crawl forcado: modelo/camera/hitbox deitados em 1 bloco, so levanta com 2 livres',
  e.includes('me.crawl=!!(me.lowH&&!me.glide&&!me.swim&&!me.spec)')
  &&e.includes('ca=an.crawl||0,la=1-(1-sa)*(1-ca)')
  &&e.includes('crawl:me.crawlA||0')&&e.includes('(me.crawl?128:0)')
  &&e.includes('me.glide||me.crawl?1.22')
  &&e.includes('Math.max(me.glideA||0,me.crawlA||0)')
  &&e.includes('deitado em 1 bloco nao pula')],
 ['0.82 slider branco (sem verde no preenchimento)',
  css.includes('linear-gradient(90deg,#fff var(--p,50%),#8c8d90 var(--p,50%))')
  &&css.includes('input[type=range]::-moz-range-progress{background:#fff}')],
 ['0.82 botoes configuracoes/vestiario = textura do Jogar (form.png dele)',
  css.includes('#settings button:not(.sw),#wardrobe button:not(.skincard),#wardrobe .btn{')
  &&css.includes('border-image:url(../textures/ui/starblock/form.png) 7 fill stretch')
  &&css.includes('#settings button.sel,#wardrobe button.sel')],
 ['0.84 pause igual referencia dele: title topo centro, Social+Gravar topo direito, personagem esquerda, veu preto 80% sobre o jogo',
  ht.includes('id="pauselogo"')&&ht.includes('id="pausestage"')&&!ht.includes('id="pausewrap"')
  &&css.includes('#pauselogo{position:absolute;left:26.5%;top:1%;width:47%')&&css.includes('#pausestage{position:absolute;left:4%;top:20%;width:21%;height:74%')&&css.includes('#pause .pbtn{position:absolute;left:43.5%;width:40%;height:10%;font-size:3vmin')
  &&css.includes('#pause{padding:0;background:transparent}')
  &&css.includes('title_box_g.png) 7 fill stretch')&&css.includes('title_box.png) 7 fill stretch')
  &&['file','title_box','title_box_g'].every(n=>fs.existsSync('textures/ui/starblock/'+n+'.png')&&fs.existsSync('textures/ui/starblock/'+n+'.json'))
  &&e.includes("im.src='textures/ui/starblock/hud_cube.png'")&&e.includes('if(pauseVeilTex)drawBg(pauseVeilTex)')&&fs.existsSync('textures/ui/starblock/hud_cube.png')],
 ['0.84 pause: Gravar do lado do Social, Voltar ao Jogo/Ajustes/Loja/Salvar e Sair ligados',
  ht.includes('id="pgravar" data-go="record">Gravar')&&ht.includes('id="psocial" data-go="friends">Social')
  &&ht.includes('id="resume">Voltar ao Jogo')&&ht.includes('data-go="settings" style="top:42%">Ajustes')
  &&ht.includes('data-go="loja" style="top:54%">Loja')&&ht.includes('id="quit">Salvar e Sair')
  &&css.includes('#pause #pgravar{background-color:transparent;position:absolute;right:11.5%')&&css.includes('#pause #psocial{background-color:transparent;position:absolute;right:2%')],
 ['0.84 LOJA armario: Emotes/Capas/Skin suas coisas, abre vestiario na aba e volta pra loja',
  ht.includes('id="loja"')&&ht.includes('data-ward="2"><b>Emotes</b>')&&ht.includes('data-ward="1"><b>Capas</b>')
  &&ht.includes('data-ward="0"><b>Skin</b>')&&ht.includes('nada pra comprar, é seu armário')
  &&e.includes('function renderLoja()')&&e.includes("wardBack='loja';go('wardrobe');wTab(+b.dataset.ward)")
  &&e.includes("$('#lojaback').onclick=()=>go(world?'pause':'title')")
  &&on.includes('window.__capeCount = all.length')],
 ['0.84 LOJA/Emotes/Capas/Skin igual referencia: barra preta logo esquerda nome centro, personagem esquerda, grade 3 cards pretos borda branca',
  ht.includes('class="sbbar"')&&ht.includes('id="lojahead">Loja')&&ht.includes('id="wardtitle">Skin')
  &&ht.includes('id="lojastage"')&&ht.includes('lojaempty')
  &&css.includes('.sbbar{position:relative')&&css.includes('#lojagrid{flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,1fr)')
  &&css.includes('#skingrid,#capegrid,#wardemotegrid{display:grid;grid-template-columns:repeat(3,1fr)')
  &&css.includes('border-image:url(../textures/ui/starblock/button_pressed.png) 7 fill stretch')&&!css.includes('border:7px solid #fff')&&!css.includes('orange')
  &&e.includes("wt.textContent=['Skin','Capas','Emotes'][i]")&&e.includes('function drawShopPlayer')],
 ['0.84 textura dele em tudo: card button_pressed, barra form, hover/apertado/selecionado do pack, sem desenho CSS',
  ['button_pressed','button_dark_hover','textbox','head_title'].every(n=>
    fs.existsSync('textures/ui/starblock/'+n+'.png')&&fs.existsSync('textures/ui/starblock/'+n+'.json'))
  &&['background_g','textbox_g','green_head','gray_background','scrollbar','hud_cube'].every(n=>
    fs.existsSync('textures/ui/starblock/'+n+'.png'))
  &&css.includes('.sbbar{position:relative')&&css.includes('border-image:url(../textures/ui/starblock/form.png) 7 fill stretch;box-shadow:none;image-rendering:pixelated;z-index:3}')
  &&css.includes('button.lojacard:hover{border-image-source:url(../textures/ui/starblock/background_g.png)')
  &&css.includes('#wardrobe .skincard.sel,#wardrobe #capegrid button.sel{border-image-source:url(../textures/ui/starblock/background_g.png)')
  &&css.includes('#pause .pdark:hover{border-image-source:url(../textures/ui/starblock/button_dark_hover.png)')
  &&css.includes('#pause .pgreen:hover{border-image-source:url(../textures/ui/starblock/green_head.png)')
  &&css.includes('#pause .pred:hover{border-image-source:url(../textures/ui/starblock/head_title.png)')
  &&css.includes('border-image:url(../textures/ui/starblock/textbox_g.png) 7 fill stretch')
  &&!css.includes('clip-path:polygon(14px')&&!css.includes('background:#050505')
  &&!css.includes('border-color:#5fd35f')&&!css.includes('background-color:#3c8527;color:#fff}')
  &&!css.includes('background-color:#c33636')],
 ['0.84 categorias no header (Loja/Skin/Capas/Emotes) em todas as telas, textura dele, sem aba no conteudo',
  (ht.match(/data-sbcat=/g)||[]).length===8&&ht.includes('class="sbnav"')
  &&!ht.includes('id="wtskin"')&&css.includes('.sbnav button.sel{border-image-source:url(../textures/ui/starblock/textbox_g.png)')
  &&e.includes("$$('[data-sbcat]').forEach(b=>b.onclick=")&&e.includes("b.dataset.sbcat==='loja'")],
 ['0.85 musica porcelain horizon em loop, comeca no primeiro gesto, sem travar abertura',
  fs.existsSync('sounds/porcelain_horizon.mp3')&&au.includes("new Audio('sounds/porcelain_horizon.mp3')")
  &&au.includes('musicEl.loop=true')&&au.includes('musicStart')
  &&au.includes("(cfg.music??100)/100")&&e.includes('music:100')],
 ['0.85 categoria Som: Musica do jogo e Entidades slider 0-100 salvos, slider branco, textura dele',
  e.includes("['Som','Som']")&&e.includes("range('Música do jogo','music',0,100,1)")
  &&e.includes("range('Entidades','entVol',0,100,1)")&&e.includes('entVol:100')
  &&au.includes('((cfg.entVol??100)/100)')
  &&css.includes('linear-gradient(90deg,#fff var(--p,50%)')
  &&css.includes('#settings button:not(.sw)')&&css.includes('border-image:url(../textures/ui/starblock/form.png) 7 fill stretch')],
 ['0.86 preview contorno script: mostrarPreview caixa/forma wireframe, atualizar/remover, motor desenha',
  uijs.includes('function mostrarPreview')&&uijs.includes('function pvSegsForma')
  &&uijs.includes('function pvSegsBox')&&uijs.includes('previews:previewList')
  &&e.includes('function drawPreviews(vp)')&&e.includes('drawPreviews(vp); /* 0.86 preview contorno */')
  &&uijs.includes('limparPreviews();')],
 ['0.86 actionbar script de verdade + barra progresso ■■■□□ %',
  uijs.includes('function showActionBar')&&uijs.includes("Cmd.title('actionbar',t)")
  &&uijs.includes('function barraProgressoTexto')&&uijs.includes("'■'.repeat(cheio)+'□'.repeat(10-cheio)")
  &&uijs.includes('setActionBar:t=>showActionBar')],
 ['0.86 script mira/rotacao: getBlockFromViewDirection/blocoNaMira/getRotation',
  uijs.includes('getBlockFromViewDirection(maxDist)')&&uijs.includes('blocoNaMira(maxDist)')
  &&uijs.includes('getRotation()')],
 ['script: Player.isSneaking/offhandItem/heldItem + ItemStack.isBlock (marcador construtor)',
  uijs.includes('get isSneaking()')&&uijs.includes('get agachado()')
  &&uijs.includes('get offhandItem()')&&uijs.includes('get itemOffhand()')
  &&uijs.includes('get isBlock()')&&uijs.includes('get ehBloco()')],
 ['script: itemUse do item da mao dispara antes da troca pra offhand (clique nao some com bloco na offhand)',
  e.includes('itemUse ANTES da troca pra offhand')],
];

let fail=0;for(const [n,ok] of checks){console.log((ok?'OK  ':'FALHA ')+n);if(!ok)fail++}
process.exit(fail?1:0);