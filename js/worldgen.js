'use strict';
/* ---------- geração do mundo ----------
   Tudo vem dos JSON: biomes/*.json (biomas, rios, cavernas) e tree/*.json (árvores).
   Sem nenhum bioma carregado o mundo é uma planície infinita com colinas suaves. */
const STRUCTS={},CMDB={},STRB={},TINTB={};const DEF_GRASS=[48/255,119/255,0],DEF_LEAVES=[157/255,1,0]; /* cor final da grama de planicie/floresta (a de sempre) */function hexRGB(s,def){s=String(s||'').replace('#','');if(!/^[0-9a-f]{6}$/i.test(s))return def;return [parseInt(s.slice(0,2),16)/255,parseInt(s.slice(2,4),16)/255,parseInt(s.slice(4,6),16)/255]}
const BIOMES=[],RIVERS=[],CAVES=[],TREEDEFS={},TREES_BY_BIOME={};let DEFBIOME=null;
const CELL=96;

/* ================= GERAÇÃO 2 (mundo novo, estilo wiki do Minecraft) =================
   Parâmetros climáticos como na wiki (World generation): continentalness decide
   oceano/costa/terra, erosion decide plano x montanhoso, weirdness/ridges vira
   peaks-and-valleys dobrado, temperatura/umidade decidem o bioma.
   Alturas na coordenada exibida: água de rio/mar y=63, fundo do oceano ~45,
   oceano profundo ~30, planície 63..70, picos podem passar da nuvem (y90).
   Mundo antigo continua na geração 1 (mkGen sem genV), sem penhasco na borda. */
const GEN2_SEA=63;
function mkGen2(seed){
 const list=BIOMES.length?BIOMES:[DEFBIOME],byId={};for(const b of list)byId[b.id]=b;
 const deep=byId.deep_ocean||Object.assign({},byId.ocean||DEFBIOME,{id:'deep_ocean',name:'Oceano profundo'});
 /* 0.73 modo teste: bioma escolhido limita a geracao — clima que pediria
    bioma fora da selecao cai num dos escolhidos (1 escolhido = so ele),
    nunca num bioma do base nao escolhido. Jogo normal intacto. */
 const B=id=>{if(byId[id])return byId[id];
  if(typeof window!=='undefined'&&window.__testeMode&&BIOMES.length){
   if(list.length===1)return list[0];
   let h=0;for(const c of id)h=(Math.imul(h,31)+c.charCodeAt(0))>>>0;
   return list[h%list.length]}
  return byId.plains||DEFBIOME};
 const nh=noise(seed),hash=(x,z)=>hash2(seed,x,z);
 const cn=CAVES.map((c,i)=>[noise3(seed^(0xca7e+i*31)),noise3(seed^(0xca7f+i*57))]),oreN={},
  dn=[noise3(seed^0xd330),noise3(seed^0xd340),noise3(seed^0xd350)],ln=noise(seed^0x1a7a);
 const oreNoise=id=>oreN[id]||(oreN[id]=noise(seed^(9999+id*7919)));
 const nC=noise(seed^0xc011),nE=noise(seed^0xe205),nW=noise(seed^0x9e12),nT=noise(seed^0x7e3),nH=noise(seed^0x4ad),nD=noise(seed^0xde7a),nS=noise(seed^0x5a7a);
 const R0=RIVERS[0]||{scale:170,width:.03,depth:4},rn=noise(seed^0x7a11),rw=noise(seed^0x3b0d);
 const fbm=(n,x,z,s)=>n(x/s,z/s)*.65+n(x/(s*.45)+13.7,z/(s*.45)-7.9)*.35;
 const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=t=>t*t*(3-2*t);
 /* spline por pontos [x,y] com interpolação suave */
 const spline=pts=>v=>{if(v<=pts[0][0])return pts[0][1];
  for(let i=1;i<pts.length;i++){if(v<=pts[i][0]){const [x0,y0]=pts[i-1],[x1,y1]=pts[i];
   return y0+(y1-y0)*smooth(clamp((v-x0)/(x1-x0),0,1))}}
  return pts[pts.length-1][1]};
 /* altura-base pela continentalness (faixas da wiki) */
 const baseH=spline([[-1.2,25],[-0.8,28],[-0.455,34],[-0.30,45],[-0.19,55],[-0.11,63.5],[0.03,66],[0.3,68],[1,71]]);
 /* amplitude do relevo pela erosion: alta = plano de verdade, baixa = montanhoso */
 const ampE=spline([[-1,26],[-0.78,21],[-0.375,14],[-0.2225,9],[0.05,4.5],[0.45,2.2],[0.55,1.6],[1,1.1]]);
 /* pico extra quando peaks-and-valleys está alto e erosion baixa */
 const peakE=spline([[-1,32],[-0.78,28],[-0.375,17],[-0.2225,9],[0.05,2.5],[0.45,0],[1,0]]);
 /* escalas curtas de proposito: bioma finito estilo Minecraft (troca andando
    algumas centenas de blocos); escala longa = selva infinita. Faixas da wiki iguais. */
 /* AUDITORIA 0.19: ganho 2.2 em temperatura/umidade clampava 7-9% do mapa
    em 0 e 7-9% em 1 (print do usuario: Temp 0.00, taiga pegando o mundo,
    16,1% de frio). Ganho menor + escala mais curta = clima equilibrado,
    bioma finito e nenhum dominante; faixas da wiki continuam as mesmas. */
 const params=(wx,wz)=>{
  const C=clamp((fbm(nC,wx,wz,560)-.5)*2.2+0.02,-1.2,1);
  const E=clamp((fbm(nE,wx+371,wz-193,540)-.5)*2.05,-1,1);
  const Wd=clamp((fbm(nW,wx-517,wz+281,300)-.5)*2.3,-1,1);
  const T=clamp(.5+(fbm(nT,wx,wz,320)-.5)*1.45,0,1);
  const Hu=clamp(.5+(fbm(nH,wx+913,wz-641,280)-.5)*1.45,0,1);
  return [C,E,Wd,T,Hu]};
 const climate=(wx,wz)=>{const p=params(wx,wz);return [p[3],p[4]]};
 function biomeFor(C,E,Wd,T,Hu,h){
  if(C<-0.455)return deep;
  if(C<-0.19)return B('ocean');
  if(C<-0.11&&h>=62&&h<=65)return B('beach'); /* praia fina: so a faixa da agua, nao o fundo raso inteiro */
  if(h<=61)return h<=38?deep:B('ocean'); /* fundo do mar e oceano, nao floresta submersa */
  /* picos: erosion baixa + altura (meadows/snowy slopes/stony/jagged/frozen) */
  /* colina de savana continua savana (cor amarelada) ate bem alto */
  if(E<-0.28&&h>=75&&!(T>=0.62&&Hu<=0.58&&h<84))return T<0.30?B('snowy'):B('mountains');
  if(E<-0.50&&h>=71&&!(T>=0.62&&Hu<=0.58&&h<84))return B('mountains');
  /* planícies grandes: erosion alta, clima ameno, sem umidade extrema.
     Clima quente e seco (T>=0.62, Hu<=0.55) NÃO vira planície: é savana,
     senão a grama verde de planície roubava a savana amarelada. */
  if(E>0.52&&T>0.30&&T<0.76&&Hu<0.66&&!(T>=0.62&&Hu<=0.55))return B('plains');
  if(T<0.15)return Hu>0.45?B('taiga'):B('snowy');
  if(T<0.30)return Hu>0.62?B('taiga'):Hu>0.48?(Wd>0.05?B('autumn_forest'):B('forest')):B('plains');
  if(T<0.62){
   if(Hu>0.80)return T>0.52?B('swamp'):B('forest'); /* 0.123 carvalho escuro/cerejeira/palido fora */
   if(Hu>0.60)return Wd>0.35?B('forest'):Wd>0.12?B('birch_forest'):B('forest');
   if(Hu>0.36)return Wd>0.35?B('forest'):Wd>0.05?B('birch_forest'):Wd<-0.45?B('autumn_forest'):B('forest') /* 0.123 alamo removido: vira floresta */;
   if(Hu>0.26)return E>0.0?B('plains'):B('forest');
   return B('plains')}
  if(T<0.80){
   if(Hu>0.66)return B('jungle');
   if(Hu>0.56)return B('forest');
   if(Hu>0.34)return B('savanna');
   return B('desert') /* 0.141 sem bioma arenito vermelho */}
  if(Hu>0.72)return B('jungle');
  if(Hu>0.45)return B('savanna');
  return B('desert')}
 const col=(wx,wz)=>{
  const [C,E,Wd,T,Hu]=params(wx,wz);
  const pv=1-Math.abs(Math.abs(3*Wd)-2); /* peaks and valleys dobrado (gráfico da wiki) */
  let h=baseH(C);
  const inland=clamp((C+0.19)/0.22,0,1); /* 0 no oceano, 1 na terra firme */
  let amp=ampE(E);amp=amp*inland+Math.min(amp,C<-0.455?3:4)*(1-inland);
  h+=(nD(wx/90,wz/90)-.5)*amp*.95+(nD(wx/27+7.3,wz/27-3.1)-.5)*amp*.38+(nD(wx/9-2.7,wz/9+5.9)-.5)*Math.min(amp,3)*.3;
  if(pv>0)h+=pv*pv*peakE(E)*inland;
  else if(pv<-0.55&&E>-0.4)h+=(pv+0.55)*4*inland; /* vale */
  /* SAVANA ACIDENTADA (referência do usuário): colinas e platôs com desnível
     de verdade, encosta íngreme e vale, não tapete plano. Máscara climática
     suave (quente + seco, terra firme) = relevo contínuo na borda do bioma,
     sem penhasco de costura; planície de clima ameno não recebe nada. */
  const savM=smooth(clamp((T-0.58)/0.08,0,1))*smooth(clamp((0.66-Hu)/0.14,0,1))*smooth(clamp((Hu-0.24)/0.08,0,1))*inland;
  if(savM>0.01){
   const p=fbm(nS,wx+211,wz-157,85); /* platô/colina em escala larga */
   let r=(p-0.40)*30; /* vale ~-9 .. topo de platô ~+16 */
   const st=Math.floor(r/3)*3; /* degrau de platô a cada 3 blocos */
   r=st*0.55+r*0.45;
   const ridge=1-Math.abs(2*fbm(nS,wx-97,wz+61,34)-1); /* crista/encosta */
   h+=savM*(r+ridge*ridge*7+(nS(wx/11+3.1,wz/11-8.4)-0.5)*3.6);
  }
  /* 0.141 colinas em floresta/deserto/taiga/selva: mascara climatica suave
     (sem costura), relevo largo + crista, planicie continua plana. */
  const hillM=Math.max(
   smooth(clamp((Hu-0.34)/0.12,0,1))*smooth(clamp((0.82-T)/0.10,0,1)), /* floresta/taiga/selva umida */
   smooth(clamp((T-0.66)/0.08,0,1))*smooth(clamp((0.36-Hu)/0.10,0,1)))*inland; /* deserto quente seco */
  if(hillM>0.01&&E<0.62){const hp=fbm(nS,wx-431,wz+287,105),hr=1-Math.abs(2*fbm(nS,wx+733,wz-619,46)-1);
   h+=hillM*((hp-0.46)*17+hr*hr*5.5+(nS(wx/13-5.2,wz/13+2.8)-0.5)*2.4)}
  /* 0.121 ACOSTAMENTO de verdade (prints dele: floresta toda areia e
     parede reta de areia na agua). Causas da 0.120: piso 64 em toda a
     terra firme = planicie plana de areia (shore h<=sea+1) longe da
     agua, com arvore em cima; e o rio cortava seco no E=-0.62, virando
     parede de 6 blocos. Agora: piso sobe pra 65 terra adentro (64 so na
     faixa da costa), fundo raso desce em rampa pra dentro do mar, teto
     da costa libera sem degrau, margem do rio sobe em curva suave e o
     rio some gradual com a erosion em vez de cortar. Areia de margem
     so perto da agua de verdade (genCol). Rio escava depois. */
  /* config do acostamento vem dos JSON: beach_river.json manda na costa,
     river.json manda no rio (fallback = valores de sempre) */
  const BC=(byId.beach_river&&byId.beach_river.acost)||{},AC=R0.acost||{};
  if(C<0.20)h=Math.min(h,64+smooth(clamp((C+0.11)/(BC.rampa_continentalness??.14),0,1))*(BC.teto_altura??10)+Math.max(0,C-0.03)*60);
  if(C>=-0.11)h=Math.max(h,64+smooth(clamp((C+0.11)/0.10,0,1))*(BC.piso_terra??1));
  else if(C>=-0.30)h=Math.max(h,63-(-0.11-C)*(BC.fundo_raso_inclinacao??48));
  let river=false,rchan=false,bank=false; /* rchan = faixa do rio; bank = margem (bioma river/beach_river) */
  if(C>-0.28){
   const v=rn(wx/R0.scale+rw(wx/(R0.scale*.5),wz/(R0.scale*.5))*.35,wz/R0.scale),d=Math.abs(v-.5),wid=R0.width*(AC.canal_fator??.62);
   /* margem do rio em curva: 64 na beira, subindo devagar perto e
      liberando longe (sem degrau onde o teto acaba) */
   if(d<wid*(AC.rampa_largura??6)&&h>GEN2_SEA+1){const u=Math.max(0,d/wid-1);h=Math.min(h,GEN2_SEA+1+u*u*(AC.rampa_curva??1.2))}
   bank=d<wid*(AC.margem_fator??1.8);
   if(d<wid){rchan=true;const prof=.5+.5*Math.cos(Math.PI*d/wid); /* perfil do canal: encosta suave na beira */
    const ef=smooth(clamp((E-(AC.erosion_inicio??-0.78))/(AC.erosion_faixa??.30),0,1)); /* rio some gradual na montanha, sem parede no corte */
    const t=prof*ef,bed=GEN2_SEA-Math.max(3,R0.depth+1);
    if(h>bed)h=h*(1-t)+bed*t;if(t>.35&&h<=GEN2_SEA)river=true}}
  h=clamp(Math.floor(h),24,94);
  let b=biomeFor(C,E,Wd,T,Hu,h);
  /* rio e bioma: canal e margem viram river (beira grama); perto da
     costa viram beach_river (margem areia de praia). Deserto continua
     deserto (topo areia dele), praia vira beach_river na foz. */
  if(river)b=(C<=(BC.continentalness_max??-0.02)&&byId.beach_river)?byId.beach_river:(byId.river||b);
  else if(bank&&h>=GEN2_SEA&&h<=GEN2_SEA+(AC.altura_margem??3)&&b.top!==(typeof ID!=='undefined'&&ID.sand))
   b=(C<=(BC.continentalness_max??-0.02)&&byId.beach_river)?byId.beach_river:(byId.river||b);
  else if(bank&&h>GEN2_SEA&&C<=(BC.continentalness_max??-0.02)&&byId.beach_river)b=byId.beach_river;
  return {h,b,river,rchan,cl:[C,E,Wd,T,Hu]}};
 return {col,climate,params,hash,hash2:(x,z)=>hash2(seed^0x9e3,x,z),list,cn,oreNoise,seed,nh,dn,ln,genV:2,seaY:GEN2_SEA}}


function mkGen(seed,genV){
 if(genV>=2)return mkGen2(seed|0);
 const list=(BIOMES.length?BIOMES:[DEFBIOME]).filter(b=>b.id!=='deep_ocean'&&!b.special) /* river/beach_river so gen2, nao sorteia na gen1 */,nh=noise(seed),hash=(x,z)=>hash2(seed,x,z);
 const tot=list.reduce((a,b)=>a+b.weight,0)||1,totR=list.reduce((a,b)=>a+b.weight*b.radius*b.radius,0)||1,maxR=Math.max(...list.map(b=>b.radius)),RG=maxR>1.4?2:1,pts=new Map(),rn=RIVERS.map((r,i)=>noise(seed^(0x7a11+i*977))),rw=RIVERS.map((r,i)=>noise(seed^(0x3b0d+i*613)));
 const cn=CAVES.map((c,i)=>[noise3(seed^(0xca7e+i*31)),noise3(seed^(0xca7f+i*57))]),oreN={},dn=[noise3(seed^0xd330),noise3(seed^0xd340),noise3(seed^0xd350)],ln=noise(seed^0x1a7a);
 const oreNoise=id=>oreN[id]||(oreN[id]=noise(seed^(9999+id*7919)));
 const fn={},tn=noise(seed^0x7e3),hn=noise(seed^0x4ad),anyC=list.some(b=>b.hasClimate),CS=520;
 const climate=(x,z)=>{const f=v=>Math.max(0,Math.min(1,.5+(v-.5)*2.3));return [f(tn(x/CS,z/CS)),f(hn(x/CS+31.7,z/CS-17.3))]};
 const cellPt=(cx,cz)=>{const k=cx+','+cz;let p=pts.get(k);if(p)return p;
  const px=(cx+.15+.7*hash2(seed^0x51,cx,cz))*CELL,pz=(cz+.15+.7*hash2(seed^0x52,cx,cz))*CELL;
  let b=list[list.length-1];
  if(anyC){const [t,h]=climate(px,pz),ew=list.map(x=>x.weight*x.radius*x.radius*(x.hasClimate?Math.exp(-((t-x.temp)**2+(h-x.humid)**2)/(2*.2*.2))+.01:.45)),et=ew.reduce((a,c)=>a+c,0)||1;let r=hash2(seed^0xb10e,cx*7+1,cz*13+5)*et;for(let i=0;i<list.length;i++){if((r-=ew[i])<0){b=list[i];break}}}
  else{let r=hash2(seed^0xb10e,cx*7+1,cz*13+5)*totR;for(const x of list){if((r-=x.weight*x.radius*x.radius)<0){b=x;break}}}
  p={x:px,z:pz,b};pts.set(k,p);if(pts.size>4000)pts.clear();return p};
 const col=(wx,wz)=>{const cx=Math.floor(wx/CELL),cz=Math.floor(wz/CELL),S=CELL*.38;let best=1e18,nb=list[0],ws=0,base=0,vr=0,sc=0;const wb=new Map();
  for(let dz=-RG;dz<=RG;dz++)for(let dx=-RG;dx<=RG;dx++){const p=cellPt(cx+dx,cz+dz),d2=(wx-p.x)**2+(wz-p.z)**2,Sp=S*p.b.radius;if(d2/(p.b.radius**2)<best){best=d2/(p.b.radius**2);nb=p.b}
   const w=Math.exp(-d2/(2*Sp*Sp));ws+=w;wb.set(p.b,(wb.get(p.b)||0)+w);base+=w*p.b.base;vr+=w*p.b.variation;sc+=w*p.b.scale}
  base/=ws;vr/=ws;sc=(sc/ws)||1;
  let h=base+nh(wx/(70*sc),wz/(70*sc))*vr+nh(wx/(22*sc),wz/(22*sc))*vr/2+nh(wx/(7*sc),wz/(7*sc))*vr/7,river=false;
  for(const [bb,w] of wb){if(!bb.formations||!bb.formations.length)continue;const share=w/ws;
   bb.formations.forEach((F,fi)=>{const key=bb.id+':'+fi,nf=fn[key]||(fn[key]=[noise(seed^(0x6f1+fi*101+bb.id.length*17)),noise(seed^(0x2c9+fi*59+bb.id.length*31))]),fs=F.scale;
    const m=nf[0](wx/(150*fs),wz/(150*fs)),cut=.72-F.chance*.3,u=Math.max(0,Math.min(1,(m-cut)/.2)),mask=u*u*(3-2*u);if(mask<=0)return;
    const n=nf[1](wx/(48*fs),wz/(48*fs))*.7+nf[1](wx/(17*fs)+9,wz/(17*fs)-4)*.3,shape=Math.max(0,Math.min(1,(n-.25)/.55));
    h+=share*mask*(F.min+(F.max-F.min)*shape*shape*(3-2*shape))})}
  for(let i=0;i<RIVERS.length;i++){const R=RIVERS[i];if(R.only&&!R.only.has(nb.id))continue;if(R.exclude&&R.exclude.has(nb.id))continue;
   const v=rn[i](wx/R.scale+rw[i](wx/(R.scale*.5),wz/(R.scale*.5))*.35,wz/R.scale),d=Math.abs(v-.5);
   if(d<R.width){let t=1-d/R.width;t=t*t*(3-2*t);const bed=17-R.depth;if(h>bed)h=h*(1-t)+bed*t;if(t>.35)river=true}}
  h=Math.max(2,Math.min(88,Math.floor(h)));
  return {h,b:nb,river}};
 return {col,climate,hash,hash2:(x,z)=>hash2(seed^0x9e3,x,z),list,cn,oreNoise,seed,nh,dn,ln,genV:1,seaY:17}}

/* terreno + plantas + árvores dentro da janela W x D que começa em (ox,oz).
   Coordenadas internas: y 0..159; exibido no Overworld = interno-64 (superfície antiga
   continua nos mesmos números, subsolo novo ocupa -64..-1). */
const YOFFW=typeof YOFF!=='undefined'?YOFF:64;
function deepOreId(g,wx,dy,wz){const I=ID;let r=g.hash(wx*31+dy*17,wz*37-dy*13);
 /* 0.46: camada de deepslate so gera minerio de deepslate, nunca o normal de pedra */
 if(dy<-24&&I.deepslate_diamond_ore){const p=.0012+(-dy-24)*.00004;if(r<p)return I.deepslate_diamond_ore;r-=p}
 if(dy<-32&&I.deepslate_redstone_ore){if(r<.003)return I.deepslate_redstone_ore;r-=.003}
 if(dy<-16&&I.deepslate_gold_ore){if(r<.002)return I.deepslate_gold_ore;r-=.002}
 if(dy>=-40&&dy<=-8&&I.deepslate_lapis_ore){if(r<.0015)return I.deepslate_lapis_ore;r-=.0015}
 if(I.deepslate_copper_ore){if(r<.0025)return I.deepslate_copper_ore;r-=.0025}
 if(dy<-32&&I.deepslate_emerald_ore){if(r<.0006)return I.deepslate_emerald_ore;r-=.0006}
 if(I.deepslate_iron_ore){if(r<.004)return I.deepslate_iron_ore;r-=.004}
 if(I.deepslate_coal_ore){if(r<.003)return I.deepslate_coal_ore;r-=.003}
 if(r<.008&&I.tuff)return I.tuff;
 return 0}
function makeDeepGrid(g,ox,oz){if(!g.dn)return null;const [n1,n2,n3]=g.dn,GX=23,GY=18,GZ=23;
 const A=new Float32Array(GX*GY*GZ),B=new Float32Array(GX*GY*GZ),C=new Float32Array(GX*GY*GZ);
 for(let gy=0;gy<GY;gy++)for(let gz=0;gz<GZ;gz++)for(let gx=0;gx<GX;gx++){const wx=ox-4+gx*4,y=gy*4,wz=oz-4+gz*4,i=gx+GX*(gz+GZ*gy);
  A[i]=n1(wx/15,y/10,wz/15);B[i]=n2(wx/15,y/10,wz/15);C[i]=n3(wx/27,y/17,wz/27)}
 return {ox,oz,A,B,C,GX,GY,GZ}}
function gridAt(gr,arr,wx,y,wz){const fx=Math.max(0,Math.min(gr.GX-1.001,(wx-(gr.ox-4))/4)),fy=Math.max(0,Math.min(gr.GY-1.001,y/4)),fz=Math.max(0,Math.min(gr.GZ-1.001,(wz-(gr.oz-4))/4));
 const x0=fx|0,y0=fy|0,z0=fz|0,tx=fx-x0,ty=fy-y0,tz=fz-z0,GX=gr.GX,GZ=gr.GZ;
 const v=(dx,dy,dz)=>arr[x0+dx+GX*(z0+dz+GZ*(y0+dy))];
 const l=(a,b,t)=>a+(b-a)*t;
 return l(l(l(v(0,0,0),v(1,0,0),tx),l(v(0,1,0),v(1,1,0),tx),ty),l(l(v(0,0,1),v(1,0,1),tx),l(v(0,1,1),v(1,1,1),tx),ty),tz)}
function genDeepCol(g,b,x,z,wx,wz,flat,grid){const DSL=(typeof ID!=='undefined'&&ID.deepslate)||0,LAVAID=(typeof ID!=='undefined'&&ID.lava)||0,MAG=(typeof ID!=='undefined'&&ID.magma_block)||0;
 const lake=!flat&&g.ln&&g.ln(wx/18+7.3,wz/18-3.1)>.74,[n1,n2,n3]=g.dn||[];
 let cave=false,cavern=false,colA=null,colB=null,colC=null;
 if(grid&&!flat){const fx=Math.max(0,Math.min(grid.GX-1.001,(wx-(grid.ox-4))/4)),fz=Math.max(0,Math.min(grid.GZ-1.001,(wz-(grid.oz-4))/4));
  const x0=fx|0,z0=fz|0,tx=fx-x0,tz=fz-z0,GX=grid.GX,GZ=grid.GZ;
  const col=arr=>{const o=new Float32Array(grid.GY);for(let gy=0;gy<grid.GY;gy++){const i=x0+GX*(z0+GZ*gy);
   o[gy]=(arr[i]*(1-tx)+arr[i+1]*tx)*(1-tz)+(arr[i+GX]*(1-tx)+arr[i+GX+1]*tx)*tz}return o};
  colA=col(grid.A);colB=col(grid.B);colC=col(grid.C)}
 const colAtY=(col,y)=>{const fy=Math.max(0,Math.min(16.999,y/4)),y0=fy|0,t=fy-y0;return col[y0]*(1-t)+col[y0+1]*t};
 for(let y=0;y<YOFFW;y++){const dy=y-YOFFW;let id=DSL;
  if(y===0||(y<=4&&g.hash(wx*13+y*101,wz*17+y*7)<(5-y)*.18)){b[idx(x,y,z)]=BEDROCK;continue}
  if(lake&&y>=5&&y<=12){id=y===7&&LAVAID?LAVAID:y<7?(MAG&&g.hash(wx*3+y,wz*5-y)<.5)?MAG:DSL:0;if(id)b[idx(x,y,z)]=id;continue}
  if(!flat&&y>=5&&n1){const wdt=dy<-16?.075:.058;let cv=false;
   if(colA){const fy=y/4,y0=fy|0,t=fy-y0;
    cv=Math.abs(colA[y0]*(1-t)+colA[y0+1]*t-.5)<wdt&&Math.abs(colB[y0]*(1-t)+colB[y0+1]*t-.5)<wdt;
    if(!cv&&dy<-20)cv=colC[y0]*(1-t)+colC[y0+1]*t>.83}
   else if(y%2===1){cave=Math.abs(n1(wx/15,y/10,wz/15)-.5)<wdt&&Math.abs(n2(wx/15,y/10,wz/15)-.5)<wdt;
    cavern=dy<-20&&n3(wx/27,y/17,wz/27)>.83;cv=cave||cavern}
   else cv=cave||cavern;
   if(cv){if(y<=7&&LAVAID)b[idx(x,y,z)]=LAVAID;continue}}
  const o=deepOreId(g,wx,dy,wz);b[idx(x,y,z)]=o||DSL}}
/* 0.121: agua de verdade por perto (coluna com fundo no nivel do mar ou
   abaixo)? Areia de margem so ai; longe da agua o topo volta a ser o do
   bioma (grama na floresta), mesmo na altura 64. E areia e coisa de
   PRAIA: beira de rio (agua com flag river) fica grama, so a costa do
   mar (agua sem flag river) ganha areia. */
function nearWaterCol(colAt,wx,wz,seaY,r){for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){
 if(!dx&&!dz)continue;if(colAt(wx+dx,wz+dz).h<=seaY)return true}return false}
let _brCfg=null;function beachRiverCfg(){if(_brCfg)return _brCfg;const b=BIOMES.find(x=>x.id==='beach_river');_brCfg=(b&&b.acost)||{};return _brCfg}
let _rvCfg=null;function riverCfg(){if(_rvCfg)return _rvCfg;const b=BIOMES.find(x=>x.id==='river');_rvCfg=(b&&b.acost)||{};return _rvCfg}
/* 0.122 mancha suave (ruido de escala larga, 2 oitavas): areia de praia em
   aglomerados e fundo de rio em manchas, sem listra seguindo a altura */
function patchNoise(g,wx,wz,scale,ox,oz){const n=g.nh;if(!n)return .5;return n(wx/scale+ox,wz/scale+oz)*.65+n(wx/(scale*.42)+ox*2.7,wz/(scale*.42)+oz*2.7)*.35}
function nearOceanCol(colAt,wx,wz,seaY,r){for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){
 if(!dx&&!dz)continue;const n=colAt(wx+dx,wz+dz);if(n.h<=seaY&&!n.river&&!n.rchan&&(!n.cl||n.cl[0]<=-0.08))return true /* mar de verdade: continentalness baixa; beirinha de rio nao e praia */}return false}
function genCol(g,b,ox,oz,x,z,flat,colAt,grid){const DSL=(typeof ID!=='undefined'&&ID.deepslate)||0,wx=ox+x,wz=oz+z,gen2=g.genV>=2,seaY=g.seaY||17;
 if(flat===2){/* 0.31: plano 5 camadas (bedrock y59, terra 60-62, grama 63; spawn y64),
    infinito e colormap so planicie. Mundo plano antigo: superficie na mesma
    altura e construcoes (edits) ficam; o miolo de pedra some nas areas geradas. */
  const B=DEFBIOME,ft=GEN2_SEA;
  b[idx(x,ft-4+YOFFW,z)]=(typeof BEDROCK!=='undefined'&&BEDROCK)||B.stone;
  for(let y=ft-3;y<ft;y++)b[idx(x,y+YOFFW,z)]=B.filler;
  b[idx(x,ft+YOFFW,z)]=B.top;return}
 genDeepCol(g,b,x,z,wx,wz,flat,grid);
 if(flat){const B=DEFBIOME,ft=gen2?GEN2_SEA:18;for(let y=0;y<=ft;y++)b[idx(x,y+YOFFW,z)]=y<ft-3?B.stone:y<ft?B.filler:B.top;return}
 const c=colAt(wx,wz),h=c.h,B=c.b;
 /* 0.121 areia SO na margem: coluna na altura da margem mas longe da
    agua (planicie 64 terra adentro) nao e praia, e grama do bioma.
    Praia (biome beach) longe da agua tambem volta grama. Deserto nao
    entra: areia dele e o topo do bioma, nao margem. */
 let shore=h<=seaY+1||c.river||(h===seaY+2&&(colAt(wx+1,wz).h<=seaY||colAt(wx-1,wz).h<=seaY||colAt(wx,wz+1).h<=seaY||colAt(wx,wz-1).h<=seaY));
 const _ml=beachRiverCfg().margem_largura||3; /* largura da margem de areia vem do beach_river.json */
 if(shore&&h>=seaY+1&&(B.id==='river'||!nearOceanCol(colAt,wx,wz,seaY,_ml)))shore=false; /* beira de rio = grama; areia so na praia */
 let top=shore&&B.shore?B.shore:B.top,fill=shore&&B.shore?B.shore:B.filler;const fd=B.fillerDepth;
 if((B.id==='beach'||B.id==='beach_river')&&h>=seaY+1&&!nearOceanCol(colAt,wx,wz,seaY,_ml)){top=(typeof ID!=='undefined'&&ID.grass)||top;fill=(typeof ID!=='undefined'&&ID.dirt)||fill}
 /* 0.122 areia de praia em MANCHAS (print dele: listra areia-grama-areia
    seguindo a curva de altura): aglomerado de areia onde o ruido suave
    passa do limiar do beach_river.json, fora dele grama/terra. Deserto e
    badlands nao entram (areia deles e o bioma). */
 const _bc=beachRiverCfg();
 if(typeof ID!=='undefined'&&ID.sand&&top===ID.sand&&B.id!=='desert'&&B.id!=='badlands'
    &&patchNoise(g,wx,wz,_bc.areia_manchas_escala||26,41.3,-17.9)<(_bc.areia_manchas_limiar??.52)){
  if(h<seaY){top=ID.dirt||top;fill=ID.dirt||fill}else{top=ID.grass||top;fill=ID.dirt||fill}}
 /* 0.122 fundo do rio SEM grama (print dele: leito verde debaixo da agua):
    terra/areia/cascalho em manchas, lista vem do river.json (fundo_blocos) */
 if(h<seaY&&(c.river||c.rchan||B.id==='river'||B.id==='beach_river')&&typeof ID!=='undefined'){
  const fb=(riverCfg().fundo_blocos||['dirt','sand','gravel']).map(n=>ID[n]).filter(Boolean);
  if(fb.length){const pn=patchNoise(g,wx,wz,riverCfg().fundo_escala||14,-63.1,29.7),lim=riverCfg().fundo_limiares||[.47,.53];
   top=pn<lim[0]?fb[0]:pn>lim[1]?(fb[2]||fb[0]):(fb[1]||fb[0]);fill=ID.dirt||fill}}
 if(gen2&&h>=88&&typeof ID!=='undefined'&&ID.snow&&B.id==='mountains')top=ID.snow; /* pico nevado */
 /* encosta íngreme da savana expõe terra e pedra, igual à referência:
    desnível >=3 pro vizinho = terra, >=5 = pedra (só savana gen2, custo
    só nessas colunas e com o cache de colunas da janela) */
 if(gen2&&!shore&&B.id==='savanna'){
  const sl=Math.max(Math.abs(colAt(wx+1,wz).h-h),Math.abs(colAt(wx-1,wz).h-h),Math.abs(colAt(wx,wz+1).h-h),Math.abs(colAt(wx,wz-1).h-h));
  if(sl>=5)top=B.stone;else if(sl>=3)top=B.filler;
 }
 for(let y=0;y<=h;y++){let id=y<h-fd?B.stone:y<h?fill:top;
  if(id===B.stone&&DSL&&y<9&&(y<4||g.hash(wx*5+y*3,wz*11+y*29)<(9-y)/5))id=DSL;
  if((id===B.stone||id===DSL)&&y>0){
   if(gen2){/* minério por hash único: superfície no y63 sem custo de ruído por bloco */
    const r=g.hash(wx*41+y*19,wz*43-y*23);
    const deep=id===DSL; /* 0.46: onde ja e deepslate, minerio de deepslate */
    if(y<=24&&(deep?ID.deepslate_iron_ore:ID.iron_ore)&&r<.0025)id=deep?ID.deepslate_iron_ore:ID.iron_ore;
    else if(y<8&&(deep?ID.deepslate_gold_ore:ID.gold_ore)&&r<.0033)id=deep?ID.deepslate_gold_ore:ID.gold_ore;
    else if((deep?ID.deepslate_coal_ore:ID.coal_ore)&&r<.0075)id=deep?ID.deepslate_coal_ore:ID.coal_ore;
    else if(r<.0195){const t=[ID.granite,ID.diorite,ID.andesite,ID.tuff][Math.floor(r*1000)%4];if(t)id=t}
    else if(ID.gravel&&r<.0225)id=ID.gravel}
   else{const deep=id===DSL; /* 0.46: gen1 idem, sem minerio normal na deepslate */
    if(!deep)for(const o of B.ores)if(y>=o.min&&y<=o.max&&g.oreNoise(o.id)(wx*o.scale+y*3.1,wz*o.scale+y*1.7)>o.threshold){id=o.id;break}
    if((id===B.stone||id===DSL)&&y>=2){const r=g.hash(wx*41+y*19,wz*43-y*23);
     if(y<=24&&(deep?ID.deepslate_iron_ore:ID.iron_ore)&&r<.0025)id=deep?ID.deepslate_iron_ore:ID.iron_ore;
     else if(y<8&&(deep?ID.deepslate_gold_ore:ID.gold_ore)&&r<.0033)id=deep?ID.deepslate_gold_ore:ID.gold_ore}}}
  b[idx(x,y+YOFFW,z)]=id}
 /* manchas de podzol na taiga e micelio raro no pantano (hash global, sem costura) */
 if(!shore&&top===ID.grass&&typeof ID!=='undefined'){
  if(B.id==='taiga'&&ID.podzol&&g.hash((wx>>2)*13+7,(wz>>2)*17+3)<.16&&g.hash(wx*13+7,wz*17+3)<.75){b[idx(x,h+YOFFW,z)]=ID.podzol;top=ID.podzol}
  else if(B.id==='swamp'&&ID.mycelium&&g.hash((wx>>2)*29+11,(wz>>2)*31+5)<.05&&g.hash(wx*29+11,wz*31+5)<.7){b[idx(x,h+YOFFW,z)]=ID.mycelium;top=ID.mycelium}
  else if(B.id==='swamp'&&ID.mud&&g.hash((wx>>2)*37+3,(wz>>2)*41+9)<.22&&g.hash(wx*37+3,wz*41+9)<.8){b[idx(x,h+YOFFW,z)]=ID.mud;top=ID.mud}} /* 0.59 manchas de barro no pantano (mangue) */
 if(typeof window==='undefined'||!window.__testeMode||(typeof ID!=='undefined'&&ID.water))
  for(let y=h+1;y<=seaY;y++)b[idx(x,y+YOFFW,z)]=WATER; /* 0.73: no teste, agua so se escolhida/do pack */
 if(!shore&&B.plants.length){const r=g.hash(wx*3+1,wz*5+2);let acc=0;
  for(const p of B.plants){acc+=p.c;if(r<acc){const id=p.ids.length>1?p.ids[((wx*7+wz*13)%p.ids.length+p.ids.length)%p.ids.length]:p.ids[0],po=PLACEON[id];if(!po||po.has(top)){b[idx(x,h+1+YOFFW,z)]=id;if(typeof DBL!=='undefined'&&DBL[id])b[idx(x,h+2+YOFFW,z)]=DBL[id]}break}}}
 /* 0.141 poca de lava na superficie (print dele): celula 64, ~1 em 3
    celulas, irregular, borda pedra/cascalho, longe de rio/praia. */
 if(gen2&&h>seaY&&h<82&&!c.river&&!shore&&typeof ID!=='undefined'&&ID.lava){
  const cell=64,cx=Math.floor(wx/cell),cz=Math.floor(wz/cell);
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
   const gx=cx+dx,gz=cz+dz;if(g.hash(gx*71+13,gz*83+7)>.34)continue;
   const px=Math.floor((gx+.25+g.hash(gx*17+3,gz*19+5)*.5)*cell),pz=Math.floor((gz+.25+g.hash(gx*23+9,gz*29+11)*.5)*cell);
   const pc=colAt(px,pz);if(pc.river||pc.h<=seaY||pc.h>80)continue;
   const R=2.2+g.hash(gx*31+1,gz*37+2)*2.1,dist=Math.hypot(wx-px,wz-pz),edge=R+(patchNoise(g,wx,wz,7,91.7,-43.1)-.5)*1.8,py=pc.h-1;
   if(Math.abs(h-pc.h)>3)continue;
   if(dist<edge){for(let y=py+1;y<=h+2;y++)b[idx(x,y+YOFFW,z)]=0;
    b[idx(x,py+YOFFW,z)]=ID.lava;b[idx(x,py-1+YOFFW,z)]=ID.stone||b[idx(x,py-1+YOFFW,z)]}
   else if(dist<edge+1.4&&h>=py&&h<=py+2){b[idx(x,h+YOFFW,z)]=g.hash(wx*7+3,wz*11+5)<.55?(ID.stone||top):(ID.gravel||top);
    if(b[idx(x,h+1+YOFFW,z)]&&CROSS[b[idx(x,h+1+YOFFW,z)]]===1)b[idx(x,h+1+YOFFW,z)]=0}}}
 /* cavernas: gen1 y exibido 2..30; gen2 sobe até perto da superfície nova,
    amostrando de 2 em 2 pra não custar mais que antes */
 for(let i=0;i<CAVES.length;i++){const C=CAVES[i],[n1,n2]=g.cn[i],
   top2=gen2?h-1:Math.min(C.maxY,h-C.gap); /* 0.141 caverna abre na superficie */
  let cv=false;
  for(let y=Math.max(0,C.minY-2);y<=top2;y++){const k=idx(x,y+YOFFW,z),cur=b[k];if(!cur||CUNBREAK[cur])continue;
   if(!gen2||y%2===0)cv=Math.abs(n1(wx/C.scale,y/C.yscale,wz/C.scale)-.5)<C.width&&Math.abs(n2(wx/C.scale,y/C.yscale,wz/C.scale)-.5)<C.width;
   if(cv)b[k]=0}}}
/* espaçamento mínimo entre troncos na geração 2: floresta separada, sem copa
   virando teto fechado. Prioridade pelo hash: só cresce quem é o menor do raio,
   então vale igual em qualquer janela (sem costura). Gen1 não muda. */
const TREE_SPACING={forest:4,birch_forest:4,autumn_forest:4,taiga:3,snowy:3,plains:6,savanna:9,jungle:3,swamp:3}; /* taiga densa de pinheiro (referencia); floresta continua separada minimo 4 */ /* savana aberta: acacia isolada, copa (raio 3) nunca encosta */
function treeAt(g,b,ox,oz,wx,wz,colAt){
 const r=g.hash(wx*7+3,wz*11+5);if(r>=TREE_MAXCHANCE)return;
 const c=colAt(wx,wz),L=TREES_BY_BIOME[c.b.id];if(!L)return;
 const seaY=g.seaY||17,top=c.h<=seaY||c.river?-1:(c.h===seaY+1&&nearOceanCol(colAt,wx,wz,seaY,2)?(c.b.shore||-1):c.b.top); /* 0.121 arvore nao nasce na areia da praia; na grama da beira do rio nasce */let acc=0;
 for(const e of L){acc+=e.chance;if(r<acc){
  if(g.genV>=2||c.b.id==='savanna'){const sp=TREE_SPACING[c.b.id]||3; /* savana aberta tambem na gen1 */
   /* vizinho so suprime se ele mesmo cresceria uma arvore no bioma DELE:
      teto global (chance da taiga densa) apagava arvore da floresta, e
      ignorar o vizinho de outro bioma colava tronco na fronteira */
   for(let dz=-sp+1;dz<sp;dz++)for(let dx=-sp+1;dx<sp;dx++){
    if(!dx&&!dz)continue;if(dx*dx+dz*dz>=sp*sp)continue;
    const r2=g.hash((wx+dx)*7+3,(wz+dz)*11+5);if(r2>=r)continue;
    const L2=TREES_BY_BIOME[colAt(wx+dx,wz+dz).b.id];if(!L2)continue;
    if(r2<L2.reduce((a,e2)=>a+e2.chance,0))return}}
  const T=e.tree;if(T.growsOn.has(top)||(T.rootsBlock&&c.h>=seaY-1))growTree(g,b,ox,oz,wx,wz,c.h+YOFFW,T);break}}} /* 0.59 mangue tambem na agua rasa da beira */
function genTrees(g,b,ox,oz,colAt){const M=Math.min(10,TREE_MARGIN());
 for(let wz=oz-M;wz<oz+D+M;wz++)for(let wx=ox-M;wx<ox+W+M;wx++)treeAt(g,b,ox,oz,wx,wz,colAt);
 if(typeof placeStructures==='function')placeStructures(g,b,ox,oz,colAt)}
/* cana-de-acucar: grupos de 2 a 5 pes na praia/margem, cada pe 1 a 4 de altura.
   Pe valido = apoio terra/grama/areia na altura da agua (h=seaY) com agua do
   lado do apoio (vizinho com fundo abaixo do seaY). Deterministico por hash,
   com margem pra grupo nascido fora da janela nao cortar na costura. */
function caneFoot(g,colAt,wx,wz){const seaY=g.seaY||17,c=colAt(wx,wz);
 if(c.h!==seaY)return null;
 const shore=c.h<=seaY+1||c.river,top=shore&&c.b.shore?c.b.shore:c.b.top;
 if(top!==ID.grass&&top!==ID.dirt&&top!==ID.sand)return null;
 for(const [a,bb] of [[1,0],[-1,0],[0,1],[0,-1]])if(colAt(wx+a,wz+bb).h<seaY)return c;
 return null}
function genCane(g,b,ox,oz,colAt){const CANE=typeof ID!=='undefined'&&ID.sugar_cane;if(!CANE)return;
 const seaY=g.seaY||17;
 for(let wz=oz-3;wz<oz+D+3;wz++)for(let wx=ox-3;wx<ox+W+3;wx++){
  const r=g.hash(wx*17+5,wz*23+9);if(r>=0.05)continue;
  if(!caneFoot(g,colAt,wx,wz))continue;
  let suppressed=false;
  for(let dz=-5;dz<=5&&!suppressed;dz++)for(let dx=-5;dx<=5;dx++){
   if(!dx&&!dz)continue;if(dx*dx+dz*dz>25)continue;
   const r2=g.hash((wx+dx)*17+5,(wz+dz)*23+9);
   if(r2<r&&caneFoot(g,colAt,wx+dx,wz+dz)){suppressed=true;break}}
  if(suppressed)continue;
  const size=2+Math.floor(g.hash(wx*31+1,wz*37+2)*4); /* 2 a 5 pes */
  const near=[];
  for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
   if(!dx&&!dz)continue;
   if(caneFoot(g,colAt,wx+dx,wz+dz))near.push([g.hash((wx+dx)*41+3,(wz+dz)*43+4),wx+dx,wz+dz])}
  near.sort((a,bb)=>a[0]-bb[0]);
  const feet=[[wx,wz],...near.slice(0,size-1).map(p=>[p[1],p[2]])];
  if(feet.length<2)continue; /* grupo de verdade: no minimo 2 pes */
  for(const [fx,fz] of feet){
   const hgt=1+Math.floor(g.hash(fx*53+7,fz*59+8)*4); /* 1 a 4 blocos */
   const x=fx-ox,z=fz-oz;if(x<0||z<0||x>=W||z>=D)continue;
   let free=true;
   for(let y=1;y<=hgt;y++)if(b[idx(x,seaY+y+YOFFW,z)]){free=false;break}
   if(!free)continue;
   for(let y=1;y<=hgt;y++)b[idx(x,seaY+y+YOFFW,z)]=CANE}}}
function generateWindow(g,b,ox,oz,flat){const cache=new Map(),colAt=(x,z)=>{const k=x+','+z;let c=cache.get(k);if(!c){c=g.col(x,z);cache.set(k,c)}return c},grid=flat?null:makeDeepGrid(g,ox,oz);
 for(let z=0;z<D;z++)for(let x=0;x<W;x++)genCol(g,b,ox,oz,x,z,flat,colAt,grid);
 if(!flat){genTrees(g,b,ox,oz,colAt);genCane(g,b,ox,oz,colAt)
 if(typeof GENBLOCKS!=='undefined'&&GENBLOCKS.length&&typeof dimDef==='function')
  genGeravel(dimDef('overworld'),g,b,ox,oz,(wx,wz)=>{const c=colAt(wx,wz);return {h:c.h,biomeId:c.b.id,biomeName:c.b.name}},null);}}
function* generateWindowG(g,b,ox,oz,flat){const cache=new Map(),colAt=(x,z)=>{const k=x+','+z;let c=cache.get(k);if(!c){c=g.col(x,z);cache.set(k,c)}return c},grid=flat?null:makeDeepGrid(g,ox,oz);
 for(let z=0;z<D;z++){if(z%2===0)yield;for(let x=0;x<W;x++)genCol(g,b,ox,oz,x,z,flat,colAt,grid)}
 if(flat)return;
 const M=Math.min(10,TREE_MARGIN());
 for(let wz=oz-M;wz<oz+D+M;wz++){if(wz%4===0)yield;for(let wx=ox-M;wx<ox+W+M;wx++)treeAt(g,b,ox,oz,wx,wz,colAt)}
 genCane(g,b,ox,oz,colAt);
 if(typeof GENBLOCKS!=='undefined'&&GENBLOCKS.length&&typeof dimDef==='function')
  genGeravel(dimDef('overworld'),g,b,ox,oz,(wx,wz)=>{const c=colAt(wx,wz);return {h:c.h,biomeId:c.b.id,biomeName:c.b.name}},null);
 if(typeof placeStructures==='function')placeStructures(g,b,ox,oz,colAt)}
/* ================= NETHER =================
   y exibido = interno (0..127): chao de bedrock, mar de lava em y<=27,
   glowstone pendurado, quartzo/ouro, basalto/blackstone/magma.
   0.57 teto igual ao Minecraft original (pedido dele): a caverna fecha com
   netherrack (parte de baixo do teto ondulando ~112..121), netherrack
   compondo o teto ate perto do topo e bedrock irregular nas ultimas
   camadas com a camada de cima garantida em ceilingHeight (padrao 127).
   Template nether em dimension.json: bedrockTop + ceilingHeight mandam;
   bedrockTop:false = sem teto (comportamento antigo via dimRemapWindow). */
function genNetherCol(g,b,ox,oz,x,z,def){const wx=ox+x,wz=oz+z,I=ID,NR=I.netherrack||ID.stone,LAVAID=I.lava||0;
 const ceilTop=Math.max(32,Math.min(127,(def&&def.ceilingHeight)||127));
 const hasCeil=!def||def.bedrockTop!==false;
 const ceil=hasCeil?Math.min(ceilTop-6,112+Math.floor(g.nh(wx/38+91.7,wz/38-47.3)*10))
                   :116+Math.floor(g.nh(wx/38+91.7,wz/38-47.3)*10);
 const fh=17+Math.floor(g.nh(wx/30+13.1,wz/30+71.9)*27+g.nh(wx/9-5.5,wz/9+2.2)*7);
 const patch=g.nh(wx/22-31.4,wz/22+19.8),glow=g.nh(wx/7+31.7,wz/7+17.9)>.855;
 for(let y=0;y<=127;y++){let id=0;
  if(y===0||(y<=4&&g.hash(wx*13+y*101,wz*17+y*7)<(5-y)*.18))id=BEDROCK;
  else if(hasCeil&&y===ceilTop)id=BEDROCK; /* camada de cima do teto, sempre */
  else if(hasCeil&&y>ceilTop-4&&y<ceilTop&&g.hash(wx*17-y*91,wz*13+y*7)<(y-(ceilTop-4))*.24)id=BEDROCK; /* bedrock irregular abaixo do topo */
  else if(!hasCeil&&(y>=ceil||(y>=ceil-4&&y<ceil&&g.hash(wx*17-y*91,wz*13+y*7)<(y-(ceil-5))*.16)))id=BEDROCK;
  else if(hasCeil&&y>=ceil&&y<ceilTop){id=NR;const r=g.hash(wx*29+y*11,wz*31-y*7); /* netherrack do teto, com minerio igual ao chao */
   if(I.nether_quartz_ore&&r<.006)id=I.nether_quartz_ore;
   else if(I.nether_gold_ore&&r<.009)id=I.nether_gold_ore}
  else if(y<=fh){id=NR;const r=g.hash(wx*29+y*11,wz*31-y*7);
   if(I.nether_quartz_ore&&r<.006)id=I.nether_quartz_ore; /* 0.46: Nether so quartzo e pepita de ouro */
   else if(I.nether_gold_ore&&r<.009)id=I.nether_gold_ore;
   else if(patch>.78&&I.basalt)id=g.hash(wx+y,wz-y)<.3&&I.smooth_basalt?I.smooth_basalt:I.basalt;
   else if(patch<.16&&I.blackstone)id=I.blackstone;
   else if(y<=30&&I.magma_block&&g.hash(wx*3-y,wz*5+y)<.25)id=I.magma_block}
  else if(y<=27&&LAVAID)id=LAVAID;
  if(id===NR||id===I.basalt||id===I.blackstone){const [n1,n2]=g.dn;
   if(y>30&&y<ceil-6&&Math.abs(n1(wx/16,y/11,wz/16)-.5)<.072&&Math.abs(n2(wx/16,y/11,wz/16)-.5)<.072)id=0}
  if(!id&&glow&&I.glowstone&&y<ceil&&y>=ceil-3&&g.hash(wx*7+y*31,wz*11-y*17)<.75-(ceil-1-y)*.22)id=I.glowstone;
  if(id)b[idx(x,y,z)]=id}
 /* 0.31: fogo nasce no Nether sobre netherrack/magma expostos */
 if(I.fire){for(let y=28;y<ceil-4;y++){const u=b[idx(x,y,z)];
  if((u===NR||u===I.magma_block)&&!b[idx(x,y+1,z)]&&g.hash(wx*17+7,wz*19+3)<.012){b[idx(x,y+1,z)]=I.fire;break}}}}
function generateNetherWindow(g,b,ox,oz,def){for(let z=0;z<D;z++)for(let x=0;x<W;x++)genNetherCol(g,b,ox,oz,x,z,def)}
function* generateNetherWindowG(g,b,ox,oz,def){for(let z=0;z<D;z++){if(z%2===0)yield;for(let x=0;x<W;x++)genNetherCol(g,b,ox,oz,x,z,def)}}
function generateNether(seed){const b=new Uint16Array(N);generateNetherWindow(mkGen(seed^0x6e657468),b,0,0);return b}
/* ================= END (0.29) =================
   Ilha principal de end stone centrada em 0,0 (raio ~42, topo y~64), pilares
   de obsidiana em anel, ilhotas longe. y interno = exibido (igual Nether). */
function genEndCol(g,b,ox,oz,x,z){const wx=ox+x,wz=oz+z,I=ID,ES=I.end_stone||ID.stone;
 const d=Math.hypot(wx,wz),edge=42+g.nh(wx/17+3.1,wz/17-8.4)*7;
 let top=-1,bot=0;
 if(d<edge){const t=1-d/edge;top=63+Math.floor(g.nh(wx/11-2.2,wz/11+5.6)*3+t*2);bot=Math.max(38,Math.floor(top-4-t*t*22-g.nh(wx/7+9.3,wz/7-1.7)*3))}
 else{const cx=Math.floor(wx/64),cz=Math.floor(wz/64);
  for(let a=-1;a<=1&&top<0;a++)for(let c=-1;c<=1;c++){const hx=cx+a,hz=cz+c;
   if(Math.hypot(hx,hz)<2)continue;const h=g.hash2(hx*733+11,hz*911-7);if(h>.42)continue;
   const px=hx*64+8+g.hash2(hx*31,hz*57)*48,pz=hz*64+8+g.hash2(hx*71,hz*13)*48,r=5+g.hash2(hx*17,hz*41)*8,dd=Math.hypot(wx-px,wz-pz);
   if(dd<r){const t=1-dd/r;top=56+Math.floor(g.hash2(hx*3,hz*9)*14+t*2);bot=Math.floor(top-3-t*t*10)}}}
 if(top<0)return;
 for(let y=bot;y<=top;y++)b[idx(x,y,z)]=ES;
 /* pilares de obsidiana em anel (10, raio 27) */
 for(let k=0;k<10;k++){const a=k/10*Math.PI*2,px=Math.round(Math.cos(a)*27),pz=Math.round(Math.sin(a)*27);
  if(Math.abs(wx-px)<=1&&Math.abs(wz-pz)<=1){const h=76+((k*37)%23);
   for(let y=top+1;y<=h;y++)b[idx(x,y,z)]=I.obsidian||ES;
   if(wx===px&&wz===pz)b[idx(x,h+1,z)]=BEDROCK}}
 /* fonte de retorno simples no centro: bedrock + purpur */
 if(Math.abs(wx)<=2&&Math.abs(wz)<=2&&d<edge){const pb=I.purpur_block||ES;
  if(Math.abs(wx)===2||Math.abs(wz)===2)b[idx(x,top+1,z)]=pb;
  if(wx===0&&wz===0){b[idx(x,top+1,z)]=BEDROCK;b[idx(x,top+2,z)]=BEDROCK;b[idx(x,top+3,z)]=BEDROCK}}}
function generateEndWindow(g,b,ox,oz){for(let z=0;z<D;z++)for(let x=0;x<W;x++)genEndCol(g,b,ox,oz,x,z)}
function* generateEndWindowG(g,b,ox,oz){for(let z=0;z<D;z++){if(z%2===0)yield;for(let x=0;x<W;x++)genEndCol(g,b,ox,oz,x,z)}}
function generateEnd(seed){const b=new Uint16Array(N);generateEndWindow(mkGen(seed^0x656e6421),b,-40,-40);return b}

function growTree(g,b,ox,oz,wx,wz,h,T){
 const pick=(a,x,y)=>a[0]+Math.floor(g.hash2(wx*x+y,wz*y+x)*(a[1]-a[0]+1)),
  th=pick(T.height,3,1),tw=T.width,R=pick(T.radius,5,2),CH=pick(T.crownH,7,3),half=(tw-1)/2,lx=wx-ox,lz=wz-oz,cx=half,cz=half;
 const base=th+T.offset;
 for(let j=0;j<CH;j++){let rr;const mid=(CH-1)/2;
  if(T.layers)rr=T.layers[Math.min(j,T.layers.length-1)];
  else switch(T.shape){
   case'oak':rr=j<Math.ceil(CH/2)?R:Math.max(1,R-1);break;
   case'cone':rr=Math.max(0,Math.round(R*(1-j/CH)));if(j===CH-1)rr=0;break;
   case'spruce':rr=j===CH-1?0:Math.max(1,R-Math.floor(j/2));if(j%2===1)rr=Math.max(1,rr-1);break;
   case'acacia':rr=j<CH-1?Math.max(1,R-1):R;break;
   case'dark_oak':rr=j===0?R:j<CH-1?R:Math.max(1,R-1);break;
   case'cherry':rr=j===0?Math.max(1,R-1):R;break;
   case'flat':rr=R;break;
   default:{const t=(j-mid)/(CH/2+.5);rr=Math.max(0,Math.round(R*Math.sqrt(Math.max(0,1-t*t))))}}
  const Y=h+base+j;
  for(let dz=-rr;dz<=rr+tw-1;dz++)for(let dx=-rr;dx<=rr+tw-1;dx++){
   const ax=Math.abs(dx-cx),az=Math.abs(dz-cz),lim=rr+half;if(ax>lim||az>lim)continue;
   if(T.trim&&rr>=2&&ax===lim&&az===lim)continue;
   if(j<CH-1&&T.density<1&&g.hash2(wx*3+dx*7+j*131,wz*5+dz*11+j*17)>T.density)continue; /* 0.141 topo inteiro, sem furo/partido */
   const X=lx+dx,Z=lz+dz;if(!inb(X,Y,Z))continue;const k=idx(X,Y,Z);if(b[k]===0||CROSS[b[k]]===1)b[k]=(T.extraLeaves&&g.hash2(wx*7+dx*13+j*71,wz*11+dz*17+j*37)<T.extraLeaves.chance)?T.extraLeaves.block:T.leaves}}
 const leanX=T.lean&&g.hash2(wx*13,wz*17)<T.lean?(g.hash2(wx*19,wz*23)<.5?-1:1):0,leanZ=T.lean&&!leanX&&g.hash2(wx*29,wz*31)<T.lean?(g.hash2(wx*37,wz*41)<.5?-1:1):0;
 for(let y=1;y<=th;y++){const sh=y>th-2?1:0;for(let dz=0;dz<tw;dz++)for(let dx=0;dx<tw;dx++){const X=lx+dx+leanX*sh,Z=lz+dz+leanZ*sh;if(!inb(X,h+y,Z))continue;const k=idx(X,h+y,Z);
  if(y===base+CH-1&&b[k]===T.leaves)continue; /* 0.141 cogumelo: caule nao fura o topo da copa (quadrado branco no meio) */
  b[k]=T.log}}
 if(T.roots)for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){const X=lx+dx,Z=lz+dz;if(inb(X,h+1,Z)&&!b[idx(X,h+1,Z)])b[idx(X,h+1,Z)]=T.log}
 for(let i=0;i<T.branches;i++){const dir=[[1,0],[-1,0],[0,1],[0,-1]][Math.floor(g.hash2(wx*43+i*7,wz*47+i*11)*4)],by=h+Math.max(2,th-2-Math.floor(g.hash2(wx*53+i,wz*59+i)*3)),bl=T.branchLen[0]+Math.floor(g.hash2(wx*61+i,wz*67+i)*(T.branchLen[1]-T.branchLen[0]+1));
  for(let k=1;k<=bl;k++){const X=lx+dir[0]*k,Z=lz+dir[1]*k,Y=by+(k>1?1:0);if(inb(X,Y,Z))b[idx(X,Y,Z)]=T.log;
   for(const [ex,ey,ez] of [[0,1,0],[dir[1],0,dir[0]],[-dir[1],0,-dir[0]]]){const X2=X+ex,Y2=Y+ey,Z2=Z+ez;if(inb(X2,Y2,Z2)&&!b[idx(X2,Y2,Z2)])b[idx(X2,Y2,Z2)]=T.leaves}}}
 /* 0.59 decoracao: vinhas/propagulo/musgo pendurados da borda da copa,
    coracao de rangente raro no tronco, raizes de mangue + barro vizinho
    virando raizes barrentas. Deterministico por hash (sem costura). */
 const hang=(dec,salt)=>{if(!dec)return;const RR=R+tw;
  for(let dz=-RR;dz<=RR;dz++)for(let dx=-RR;dx<=RR;dx++){const X=lx+dx,Z=lz+dz;
   for(let Y=h+2;Y<=h+base+CH-1;Y++){if(!inb(X,Y,Z))continue;const id=b[idx(X,Y,Z)];
    if(id!==T.leaves&&(!T.extraLeaves||id!==T.extraLeaves.block))continue;
    if(inb(X,Y-1,Z)&&b[idx(X,Y-1,Z)]!==0&&!CROSS[b[idx(X,Y-1,Z)]])continue; /* so a folha de baixo da copa pendura */
    if(g.hash2(wx*101+dx*7+salt,wz*103+dz*11+salt*3)>=dec.chance)break;
    const len=dec.length[0]+Math.floor(g.hash2(wx*107+dx,wz*109+dz+salt)*(dec.length[1]-dec.length[0]+1));
    for(let k=1;k<=len;k++){const Y2=Y-k;if(!inb(X,Y2,Z))break;const cur=b[idx(X,Y2,Z)];
     if(cur!==0&&!CROSS[cur])break;b[idx(X,Y2,Z)]=dec.block}
    break}}};
 hang(T.vines,17);hang(T.hanging,41);
 if(T.heart&&g.hash2(wx*113+7,wz*127+3)<T.heart.chance){const Y=h+2+Math.floor(g.hash2(wx*131,wz*137)*Math.max(1,th-3));
  if(inb(lx,Y,lz))b[idx(lx,Y,lz)]=T.heart.block}
 if(T.rootsBlock){for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]){
   const X=lx+dx,Z=lz+dz;if(inb(X,h+1,Z)&&(!b[idx(X,h+1,Z)]||isWater(b[idx(X,h+1,Z)])))b[idx(X,h+1,Z)]=T.rootsBlock;
   if(T.muddyRoots&&inb(X,h,Z)&&typeof ID!=='undefined'&&b[idx(X,h,Z)]===ID.mud)b[idx(X,h,Z)]=T.muddyRoots}
  if(T.muddyRoots&&inb(lx,h,lz)&&typeof ID!=='undefined'&&b[idx(lx,h,lz)]===ID.mud)b[idx(lx,h,lz)]=T.muddyRoots}}
const TREE_MARGIN=()=>Object.values(TREEDEFS).reduce((m,T)=>Math.max(m,T.radius[1]+T.width+1),3);
let TREE_MAXCHANCE=0;

function generate(seed,flat,genV){const b=new Uint16Array(N);generateWindow(mkGen(seed,genV),b,0,0,flat);return b}

/* ================= ESTRUTURAS (pasta structures/) ================= */
/* .structures = JSON: {format:1,name,size:[x,y,z],palette:["air","stone","#190"],blocks:[idxPaleta,qtd,idxPaleta,qtd,...]}
   ordem dos blocos: i = x + sx*(z + sz*y) (y mais lento), em runs (RLE) */
function decodeStruct(j){if(!j||!Array.isArray(j.size)||!Array.isArray(j.palette)||!Array.isArray(j.blocks))return null;
 const [sx,sy,sz]=j.size.map(v=>Math.max(1,v|0)),n=sx*sy*sz;if(n>2e6)return null;
 const pal=j.palette.map(nm=>{nm=String(nm).toLowerCase().replace(/^minecraft:/,'');if(nm==='air')return 0;if(nm[0]==='#')return Math.max(0,Math.min(1023,+nm.slice(1)|0)) /* 0.60: variante de pack pode passar de 255 */;const v=ID[nm];return v===undefined?(ID.unknown||0):v});
 const d=new Uint16Array(n);let k=0;for(let i=0;i+1<j.blocks.length&&k<n;i+=2){const v=pal[j.blocks[i]]||0,c=j.blocks[i+1]|0;if(v)d.fill(v,k,Math.min(n,k+c));k+=c}
 return {sx,sy,sz,d,ents:Array.isArray(j.entities)?j.entities:[]}}
function encodeStruct(name,sx,sy,sz,get,ents){const pal=['air'],pm={0:0},inv_={};for(const k in ID)if(inv_[ID[k]]===undefined)inv_[ID[k]]=k;
 const out=[];let last=-1,cnt=0;
 for(let y=0;y<sy;y++)for(let z=0;z<sz;z++)for(let x=0;x<sx;x++){const v=get(x,y,z)|0;let pi=pm[v];if(pi===undefined){pi=pal.length;pal.push(v===0?'air':(inv_[v]||('#'+v)));pm[v]=pi}
  if(pi===last)cnt++;else{if(cnt)out.push(last,cnt);last=pi;cnt=1}}
 if(cnt)out.push(last,cnt);return {format:1,name,size:[sx,sy,sz],palette:pal,blocks:out,entities:ents||[]}}
async function loadStructs(list){
 for(const o of list||[]){const id=norm(o.id);if(!id)continue;
  const M={id,rarity:Math.max(0,Math.min(1,+(o.rarity??o.raridade??0)||0)),spacing:Math.max(16,+(o.spacing??o.espacamento)||64),biomes:new Set((Array.isArray(o.biomes)?o.biomes:[]).map(norm)),
   adjust:(o.adjust_to_ground??o.ajustar_ao_chao)!==false,ignoreAir:(o.ignore_air??o.ignorar_ar)!==false,offset:Array.isArray(o.offset)?[+o.offset[0]||0,+o.offset[1]||0,+o.offset[2]||0]:[0,0,0],
   y:Number.isFinite(+o.y)&&o.y!==undefined&&o.y!==null?+o.y:null,foundation:o.foundation===false?false:(o.foundation?String(o.foundation):null),clearVeg:o.clear_vegetation!==false,allowWater:!!o.allow_water,
   center:o.center?norm(o.center):null,children:Array.isArray(o.children)?o.children:[],file:o.file||o.structure||null,data:null,underground:!!o.underground,yRange:Array.isArray(o.y_range)?o.y_range:null};
  if(M.file){const f=String(M.file),u=(typeof FILEMAP!=='undefined'&&FILEMAP.get(fkey(f)))||f;try{const j=await getObj(u);M.data=decodeStruct(j);if(!M.data)console.warn('Estrutura inválida:',f)}catch(e){console.warn('Estrutura não carregou',f)}}
  STRUCTS[id]=M}
 for(const M of Object.values(STRUCTS)){if(!M.data&&M.center&&STRUCTS[M.center])M.data=STRUCTS[M.center].data}}
const _sCache=new Map();
function structRng(a){let s=a|0||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return((s>>>0)%1000003)/1000003}}
function sHash(str){let h=2166136261;for(const c of str){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h|0}
function sReach(M,d=0){if(d>5)return 0;const e=M.data?Math.max(M.data.sx,M.data.sz):8;let r=e;for(const C of M.children||[]){const d1=Array.isArray(C.distance)?+C.distance[1]||0:+C.distance||0;for(const cid of C.ids||[]){const m=STRUCTS[norm(cid)];if(m)r=Math.max(r,d1+sReach(m,d+1)+(C.children?24:0))}}return Math.min(r,300)}
function structLayout(g,M,cx,cz){const key=g.seed+'|'+M.id+'|'+cx+'|'+cz;if(_sCache.has(key))return _sCache.get(key);
 const rng=structRng(Math.imul(cx,73856093)^Math.imul(cz,19349663)^sHash(M.id)^g.seed),S=M.spacing;
 let res=[];const gate=g.hash2(cx*131+sHash(M.id)%997,cz*137+7);
 if(gate<M.rarity){const x=Math.floor((cx+.1+.8*rng())*S),z=Math.floor((cz+.1+.8*rng())*S),placed=[];
  const okSpot=(m,px,pz)=>{const c=g.col(px,pz);if(!m.allowWater&&(c.h<=(g.seaY||17)||c.river))return false;if(m.biomes.size&&!m.biomes.has(c.b.id))return false;return true};
  const tryPut=(m,px,pz,force)=>{const d=m.data;if(!d)return null;const x0=Math.floor(px-d.sx/2),z0=Math.floor(pz-d.sz/2);
   if(!force){if(!okSpot(m,px,pz))return null;for(const p of placed)if(x0<p.x0+p.m.data.sx+2&&x0+d.sx+2>p.x0&&z0<p.z0+p.m.data.sz+2&&z0+d.sz+2>p.z0)return null}
   const P={m,x0,z0};placed.push(P);return P};
  const grow=(m,px,pz,depth)=>{for(const C of m.children||[]){if(!C||!Array.isArray(C.ids)||!C.ids.length)continue;const mn=Math.max(0,C.min|0),mx=Math.max(mn,C.max===undefined?mn:C.max|0),cnt=mn+Math.floor(rng()*(mx-mn+1)),dist=Array.isArray(C.distance)?C.distance:[+C.distance||10,+C.distance||10];
    for(let k=0;k<cnt;k++){const cid=norm(C.ids[Math.floor(rng()*C.ids.length)]),cm=STRUCTS[cid];if(!cm||!cm.data)continue;
     for(let t=0;t<14;t++){const a=rng()*Math.PI*2,r=dist[0]+rng()*Math.max(0,dist[1]-dist[0]),qx=px+Math.cos(a)*r,qz=pz+Math.sin(a)*r,P=tryPut(cm,qx,qz,false);
      if(P){if(depth<4){grow(cm,qx,qz,depth+1);for(const C2 of (C.children||[]))grow({children:[C2]},qx,qz,depth+1)}break}}}}};
  const root=tryPut(M,x,z,true);if(root||!M.data){if(!M.data)placed.push({m:M,x0:x,z0:z,none:1});grow(M,x,z,0)}
  res=placed.filter(p=>!p.none)}
 if(_sCache.size>400)_sCache.clear();_sCache.set(key,res);return res}
function placeStructures(g,b,ox,oz,colAt){const roots=Object.values(STRUCTS).filter(m=>m.rarity>0&&(m.data||m.children.length));if(!roots.length)return;
 for(const M of roots){const S=M.spacing,R=sReach(M)+8,c0=Math.floor((ox-R)/S),c1=Math.floor((ox+W+R)/S),r0=Math.floor((oz-R)/S),r1=Math.floor((oz+D+R)/S);
  for(let cz=r0;cz<=r1;cz++)for(let cx=c0;cx<=c1;cx++){for(const P of structLayout(g,M,cx,cz)){const m=P.m,d=m.data;if(P.x0+d.sx<=ox||P.x0>=ox+W||P.z0+d.sz<=oz||P.z0>=oz+D)continue;pasteStruct(g,b,ox,oz,P,colAt)}}}}
function pasteStruct(g,b,ox,oz,P,colAt){const m=P.m,d=m.data;let y0;
 if(m.adjust){let hm=0;const pts=[[.5,.5],[0,0],[1,0],[0,1],[1,1]];for(const [fx,fz] of pts)hm=Math.max(hm,colAt(Math.floor(P.x0+fx*(d.sx-1)),Math.floor(P.z0+fz*(d.sz-1))).h);y0=hm+YOFFW+m.offset[1]}
 else y0=(m.y!==null?m.y:(m.underground&&m.yRange?Math.floor(m.yRange[0]+g.hash2(P.x0,P.z0)*(m.yRange[1]-m.yRange[0])):20))+YOFFW+m.offset[1];
 if(y0<1)y0=1;if(y0>=H-1)return;const fnd=m.foundation===false?0:(m.foundation&&ID[norm(m.foundation)])||0;
 for(let z=0;z<d.sz;z++)for(let x=0;x<d.sx;x++){const lx=P.x0+x+m.offset[0]-ox,lz=P.z0+z+m.offset[2]-oz;if(lx<0||lz<0||lx>=W||lz>=D)continue;
  if(m.adjust&&m.foundation!==false&&d.d[x+d.sx*z]){const c=colAt(lx+ox,lz+oz),fb=fnd||c.b.filler||c.b.top;
   /* fundacao ate o chao de verdade: atravessa ar, agua, folha e tronco (casa na
      margem/declive nao flutua nem fica cortada na borda do rio) */
   for(let y=y0-1;y>=Math.max(1,y0-48);y--){const k=idx(lx,y,lz),cur=b[k];
    if(cur&&cur!==WATER&&!CROSS[cur]&&!CLEAVES[cur]&&!(typeof LOGBASE!=='undefined'&&LOGBASE[cur]))break;b[k]=fb}}
  if(m.clearVeg)for(let y=0;y<d.sy;y++){const Y=y0+y;if(Y>=H)break;const k=idx(lx,Y,lz),cur=b[k];if(cur&&(CLEAVES[cur]||CROSS[cur]||(typeof LOGBASE!=='undefined'&&LOGBASE[cur])))b[k]=0}
  for(let y=0;y<d.sy;y++){const Y=y0+y;if(Y>=H||Y<1)continue;const v=d.d[x+d.sx*(z+d.sz*y)];if(!v&&m.ignoreAir)continue;const k=idx(lx,Y,lz);if(b[k]===BEDROCK&&BEDROCK)continue;b[k]=v}}}

/* ================= DIMENSÕES CUSTOMIZÁVEIS (0.52) =================
   dimensions/<id>.json (base ou plugin .minipack) define template, bedrock
   no fundo/teto, void+ilhas, tipo de geração, altura limite, profundidade,
   blocos que compõem, água (liga/cor), chuva, sol/lua e tags de spawn.
   Dimensão base sem mudança no JSON gera EXATAMENTE como antes (caminho
   antigo); só entra aqui quem é custom ou mudou campo de geração. */
function dimSpawnAllowed(rule,dimId,biomeId){ /* tag: true/false ou {biomes:[...],dimension:'nether'} */
 if(rule===false||rule===null)return false;
 if(!rule||rule===true)return true;
 if(typeof rule==='object'){
  const dims=rule.dimension||rule.dimensions||rule.dimensao;
  if(dims){const list=Array.isArray(dims)?dims:[dims];if(!list.map(s=>String(s).toLowerCase()).includes(String(dimId).toLowerCase()))return false}
  const bios=rule.biomes||rule.biome||rule.biomas;
  if(bios&&biomeId){const list=Array.isArray(bios)?bios:[bios];if(!list.map(s=>String(s).toLowerCase()).includes(String(biomeId).toLowerCase()))return false}
  return true}
 return true}
const dimBlockId=(name,fb)=>{const v=typeof ID!=='undefined'?ID[String(name||'').toLowerCase().replace(/^minecraft:/,'')]:0;return v||fb||0};
/* 0.56 biomas por regiao (refeito da 0.54 rejeitada; so dimensao custom entra aqui) em dimensao custom (JSON do pack):
   selecao deterministica por dois campos de ruido suaves + clima/peso do
   bioma; altura mescla os dois biomas dominantes pra nao abrir penhasco na
   fronteira. Tudo calculado na geracao da janela/chunk (cache local de
   coluna), nada por frame e nada por bloco alem do hash de planta/minerio. */
function dimBiomeWeights(def,g,wx,wz){
 const list=def&&def.biomes;if(!list||!list.length)return null;
 const scale=Math.max(32,(def.generation&&def.generation.biomeScale)||120);
 const fbm=(ox,oz)=>g.nh(wx/scale+ox,wz/scale+oz)*.68+g.nh(wx/(scale*.42)+ox*1.7+13.7,wz/(scale*.42)+oz*1.7-7.9)*.32;
 const u=Math.max(0,Math.min(1,.5+(fbm(101.3,-57.1)-.5)*1.85));
 const v=Math.max(0,Math.min(1,.5+(fbm(-73.9,149.7)-.5)*1.85));
 const out=[];
 for(let i=0;i<list.length;i++){const B=list[i];
  const c=B.climate||[.5+.42*Math.cos(i*2.399963),.5+.42*Math.sin(i*2.399963)];
  const d2=(u-c[0])*(u-c[0])+(v-c[1])*(v-c[1]);
  out.push({biome:B,w:Math.max(.05,B.weight||1)*Math.exp(-d2/(2*.24*.24))})}
 out.sort((a,b)=>b.w-a.w);return out}
function dimBiomeAt(def,g,wx,wz){const w=dimBiomeWeights(def,g,wx,wz);return w?w[0].biome:null}
function dimTerrainNoise(g,wx,wz){
 return {broad:g.nh(wx/38+5.3,wz/38-9.1),detail:g.nh(wx/11-2.2,wz/11+6.6),
  ridge:1-Math.abs(2*g.nh(wx/34-7.7,wz/34+11.9)-1),
  normal:g.nh(wx/45+1.9,wz/45-4.4),normalDetail:g.nh(wx/13-6.1,wz/13+2.8),
  island:g.nh(wx/52+31.7,wz/52-17.3),islandDetail:g.nh(wx/13+3.1,wz/13-8.4)}}
function dimHeightFor(def,biome,n){
 const gen=def.generation||{},type=gen.type||'normal';
 const amp=Math.max(0,Math.min(6,+gen.amplitude||1))*(biome?biome.amplitudeScale:1);
 const rough=biome?biome.roughness:1,base=(+gen.baseHeight||64)+(biome?biome.heightOffset:0);
 let h;
 if(type==='plano')h=base;
 else if(type==='ilhas')h=base+(n.island-.52)*46+(n.islandDetail-.5)*4*rough;
 else if(type==='acidentado')h=base+(n.broad-.5)*amp*22+(n.detail-.5)*amp*6*rough+n.ridge*n.ridge*amp*8;
 else h=base+(n.normal-.5)*amp*10+(n.normalDetail-.5)*amp*3*rough;
 if(biome&&biome.terrace>0){const t=biome.terrace,q=Math.floor(h/t)*t;h=q*.62+h*.38}
 return h}
function dimColumnInfo(def,g,wx,wz){
 const weights=dimBiomeWeights(def,g,wx,wz),n=dimTerrainNoise(g,wx,wz);
 let h;
 if(!weights||!weights.length)h=dimHeightFor(def,null,n);
 else{let sw=0,sh=0;for(let i=0;i<Math.min(2,weights.length);i++){
   const w=Math.pow(weights[i].w,2.2);sw+=w;sh+=w*dimHeightFor(def,weights[i].biome,n)}
  h=sh/Math.max(1e-9,sw)}
 const type=(def.generation||{}).type||'normal';
 const voidCol=type==='ilhas'&&n.island<.52&&!(weights&&weights.length);
 h=Math.max(def.depth+2,Math.min(def.heightLimit-2,Math.floor(h)));
 return {biome:weights&&weights.length?weights[0].biome:null,weights,h,voidCol}}
function genCustomCol(def,g,b,ox,oz,x,z,info){
 const wx=ox+x,wz=oz+z,gen=def.generation||{},type=gen.type||'normal';
 const yOff=def.template==='overworld'?YOFFW:0;
 const depthI=Math.max(0,Math.min(H-8,(def.depth|0)+yOff));
 const heightI=Math.max(depthI+8,Math.min(H-1,(def.heightLimit|0)+yOff));
 const seaI=Math.max(0,Math.min(H-2,Math.round((gen.seaLevel??63)+yOff)));
 info=info||dimColumnInfo(def,g,wx,wz);
 if(info.voidCol){if(def.bedrockBottom&&BEDROCK)b[idx(x,depthI,z)]=BEDROCK;return info}
 const B=info.biome,blk=(B&&B.blocks)||def.blocks;
 const surf=dimBlockId(blk.surface,ID.grass||ID.stone),sub=dimBlockId(blk.subsurface,ID.dirt||surf),
  stone=dimBlockId(blk.stone,ID.stone||surf),shore=dimBlockId(blk.shore,surf);
 const h=info.h,hI=h+yOff;
 let top=(h<=(gen.seaLevel??63)+1&&def.water.enabled)?shore:surf;
 if(info.slope>=8)top=stone;else if(info.slope>=5)top=sub; /* encosta expoe subsolo/pedra */
 const strata=B&&B.strata?B.strata.map(r=>({id:dimBlockId(r.block,stone),depth:r.depth})):null;
 const ores=B&&B.ores?B.ores.map(r=>({id:dimBlockId(r.block,0),chance:r.chance,minY:r.minY,maxY:r.maxY})).filter(r=>r.id):null;
 for(let y=depthI;y<=hI&&y<heightI;y++){
  const dy=hI-y;let id;
  if(dy===0)id=top;
  else if(strata&&strata.length){let acc=0;id=stone;
   for(const r of strata){acc+=r.depth;if(dy<=acc){id=r.id;break}}}
  else id=dy<4?sub:stone;
  if(def.bedrockBottom&&BEDROCK&&(y===depthI||(y<=depthI+3&&g.hash(wx*13+y*101,wz*17+y*7)<(depthI+4-y)*.18)))id=BEDROCK;
  else if(ores&&dy>2&&id!==top){const yy=y-yOff,r=g.hash(wx*41+y*19,wz*43-y*23);let acc=0;
   for(const o of ores){acc+=o.chance;if(yy>=o.minY&&yy<=o.maxY&&r<acc){id=o.id;break}}}
  if(type==='caverna'&&y>depthI+4&&y<hI-3&&g.dn){const [n1,n2]=g.dn;
   if(Math.abs(n1(wx/15,y/10,wz/15)-.5)<.07&&Math.abs(n2(wx/15,y/10,wz/15)-.5)<.07)continue}
  b[idx(x,y,z)]=id}
 if(def.water.enabled&&WATER)for(let y=hI+1;y<=seaI&&y<heightI;y++)b[idx(x,y,z)]=WATER;
 if(def.bedrockTop&&BEDROCK){b[idx(x,heightI,z)]=BEDROCK;
  for(let y=heightI-3;y<heightI;y++)if(g.hash(wx*17-y*91,wz*13+y*7)<(y-(heightI-4))*.16)b[idx(x,y,z)]=BEDROCK}
 return info}
function dimSurfaceY(def,b,x,z,seaI){
 for(let y=H-3;y>seaI;y--){const id=b[idx(x,y,z)];if(id&&!isWater(id))return y}
 return -1}

/* 0.56: geracao pelo JSON do BLOCO (geravel:true). Filtros do usuario:
   so dimension = nasce na dimensao toda; so biome = naquele bioma onde
   existir; os dois = so naquele bioma dentro daquela dimensao. String ou
   lista, sem diferenciar maiuscula (norm no parse). Sem geravel no pack,
   nada muda: overworld segue byte a byte o caminho da 0.53. */
function geravelMatch(G,def,biomeId,biomeName){
 const dims=G.dimensions.map(x=>String(x).toLowerCase()),bios=G.biomes.map(x=>String(x).toLowerCase());
 if(dims.length&&!dims.includes(String(def.id).toLowerCase()))return false;
 if(bios.length&&!bios.includes(String(biomeId||'').toLowerCase())&&
    !bios.includes(String(biomeName||'').toLowerCase().replace(/\s+/g,'_')))return false;
 return true}
function geravelRaridade(G,def,biomeId){
 if(G.rarMap)return G.rarMap[String(biomeId||'').toLowerCase()]??G.rarMap[String(def.id).toLowerCase()]??0;
 return G.raridade}
function genGeravel(def,g,b,ox,oz,infoAt,tipos){
 if(typeof GENBLOCKS==='undefined'||!GENBLOCKS.length)return;
 const yOff=def.template==='overworld'?YOFFW:0,sea=(def.generation.seaLevel??63);
 for(const G of GENBLOCKS){if(tipos&&!tipos.includes(G.tipo))continue;
  if(G.dimensions.length&&!G.dimensions.includes(String(def.id).toLowerCase()))continue;
  const seed=Math.abs(sHash(G.slug))%100000,M=G.tipo==='tree'?8:G.tipo==='plants'?G.raioGrupo+1:2;
  const repl=G.substitui.length?new Set(G.substitui.map(nm=>dimBlockId(nm,0)).filter(Boolean)):null;
  for(let wz=oz-M;wz<oz+D+M;wz++)for(let wx=ox-M;wx<ox+W+M;wx++){
   const r=g.hash(wx*31+seed,wz*37-seed);
   const info0=infoAt(wx,wz);if(!info0||info0.voidCol)continue;
   if(!geravelMatch(G,def,info0.biomeId,info0.biomeName))continue;
   if(r>=geravelRaridade(G,def,info0.biomeId))continue;
   const cnt=G.grupoMin+Math.floor(g.hash2(wx*13+seed,wz*17-seed)*(G.grupoMax-G.grupoMin+1));
   if(G.tipo==='ore'){ /* veio: quantidade juntas, altura minY..maxY */
    let px=wx,py=Math.floor(Math.min(G.minY,G.maxY)+g.hash2(wx*7+seed,wz*11-seed)*(Math.abs(G.maxY-G.minY)+1)),pz=wz;
    for(let i=0;i<cnt;i++){
     const X=px-ox,Z=pz-oz,Y=py+yOff;
     if(inb(X,Y,Z)){const cur=b[idx(X,Y,Z)],inf=infoAt(px,pz);
      if(cur&&cur!==BEDROCK&&!CROSS[cur]&&!CLEAVES[cur]&&!isWater(cur)&&Y<inf.h+yOff-1&&(!repl||repl.has(cur)))b[idx(X,Y,Z)]=G.id}
     px+=Math.floor(g.hash2(wx*19+i*131+seed,wz*23-i*57)*3)-1;
     py+=Math.floor(g.hash2(wx*29-i*71+seed,wz*31+i*97)*3)-1;
     pz+=Math.floor(g.hash2(wx*37+i*53+seed,wz*41-i*83)*3)-1;
     py=Math.max(Math.min(G.minY,G.maxY),Math.min(Math.max(G.minY,G.maxY),py))}}
   else if(G.tipo==='plants'){ /* grupo de plantas juntas perto, na superficie */
    for(let i=0;i<cnt;i++){
     const dx=i===0?0:Math.round((g.hash2(wx*43+i*101+seed,wz*47-i*61)*2-1)*G.raioGrupo);
     const dz=i===0?0:Math.round((g.hash2(wx*53-i*67+seed,wz*59+i*113)*2-1)*G.raioGrupo);
     const tx=wx+dx,tz=wz+dz,X=tx-ox,Z=tz-oz;if(X<0||X>=W||Z<0||Z>=D)continue;
     const inf=infoAt(tx,tz);if(!inf||inf.voidCol||inf.h<=sea)continue;
     if(!geravelMatch(G,def,inf.biomeId,inf.biomeName))continue;
     const top=inf.h+yOff;if(top+1>=H)continue;
     const ground=b[idx(X,top,Z)];if(!ground||b[idx(X,top+1,Z)])continue;
     const po=typeof PLACEON!=='undefined'?PLACEON[G.id]:null;
     if(G.cresceEm.length){if(!G.cresceEm.some(nm=>dimBlockId(nm,0)===ground))continue}
     else if(po&&!po.has(ground))continue;
     b[idx(X,top+1,Z)]=G.id;
     if(typeof DBL!=='undefined'&&DBL[G.id]&&top+2<H&&!b[idx(X,top+2,Z)])b[idx(X,top+2,Z)]=DBL[G.id]}}
   else{ /* tree: tronco geravel, copa/cipo do JSON do bloco */
    let suppressed=false;
    for(let dz=-4;dz<=4&&!suppressed;dz++)for(let dx=-4;dx<=4;dx++){
     if(!dx&&!dz)continue;if(dx*dx+dz*dz>20)continue;
     if(g.hash((wx+dx)*31+seed,(wz+dz)*37-seed)<r)suppressed=true}
    if(suppressed||info0.h<=sea)continue;
    genCustomTreeAt(def,g,b,ox,oz,wx,wz,{h:info0.h,biome:info0.biome||null},
     {log:G.slug,leaves:G.folhas||'oak_leaves',height:G.alturaTronco,radius:G.raio,
      crownHeight:G.copa,shape:G.formato,trunkWidth:G.larguraTronco,
      vines:G.cipo&&G.cipo.block?G.cipo:null,growsOn:G.cresceEm})}}}}
const geravelInfoCustom=(def,g)=>(wx,wz)=>{const i=dimColumnInfo(def,g,wx,wz);
 return {h:i.h,voidCol:i.voidCol,biome:i.biome,biomeId:i.biome?i.biome.id:null,biomeName:i.biome?i.biome.name:null}};
function genCustomPlants(def,g,b,ox,oz,infos){
 const yOff=def.template==='overworld'?YOFFW:0,seaI=((def.generation.seaLevel??63)+yOff)|0;
 for(let z=0;z<D;z++)for(let x=0;x<W;x++){
  const info=infos[x+W*z],B=info&&info.biome;if(!B||!B.plants||!B.plants.length||info.voidCol)continue;
  const wx=ox+x,wz=oz+z,r=g.hash(wx*3+101,wz*5+202);let acc=0,pick=null;
  for(const p of B.plants){acc+=p.chance;if(r<acc){pick=p;break}}
  if(!pick)continue;
  const top=info.h+yOff;if(top<=seaI)continue;
  const ground=b[idx(x,top,z)],pid=dimBlockId(pick.block,0);
  if(!pid||b[idx(x,top+1,z)])continue;
  const po=typeof PLACEON!=='undefined'?PLACEON[pid]:null;
  if(po&&!po.has(ground))continue;
  if(!po&&ground!==dimBlockId(B.blocks.surface,0)&&ground!==dimBlockId(B.blocks.shore,0))continue;
  b[idx(x,top+1,z)]=pid;
  if(typeof DBL!=='undefined'&&DBL[pid]&&!b[idx(x,top+2,z)])b[idx(x,top+2,z)]=DBL[pid]}}
function genCustomTreeAt(def,g,b,ox,oz,wx,wz,info,T){
 const x=wx-ox,z=wz-oz,yOff=def.template==='overworld'?YOFFW:0;
 const top=info.h+yOff,ground=b[idx(x,top,z)];
 const log=dimBlockId(T.log,0),leaves=dimBlockId(T.leaves,0);if(!log||!leaves)return;
 if(T.growsOn&&T.growsOn.length&&!T.growsOn.some(nm=>dimBlockId(nm,0)===ground))return;
 if(!T.growsOn||!T.growsOn.length){const surf=dimBlockId(info.biome?info.biome.blocks.surface:def.blocks.surface,0);
  if(ground!==surf&&ground!==ID.grass&&ground!==ID.dirt&&ground!==ID.mycelium&&ground!==ID.podzol)return}
 const pick=(range,a,bb)=>range[0]+Math.floor(g.hash2(wx*a+bb,wz*bb+a)*(range[1]-range[0]+1));
 const th=pick(T.height,3,1),R=pick(T.radius,5,2),CH=pick(T.crownHeight,7,3),tw=T.trunkWidth||1,half=(tw-1)/2;
 const base=th-2;
 for(let j=0;j<CH;j++){let rr;
  if(T.shape==='flat')rr=j===0?Math.max(1,R-1):R;
  else if(T.shape==='dark_oak')rr=j===0?R:j<CH-1?R:Math.max(1,R-1);
  else rr=j<Math.ceil(CH/2)?R:Math.max(1,R-1);
  const Y=top+base+j;
  for(let dz=-rr;dz<=rr+tw-1;dz++)for(let dx=-rr;dx<=rr+tw-1;dx++){
   const ax=Math.abs(dx-half),az=Math.abs(dz-half),lim=rr+half;if(ax>lim||az>lim)continue;
   if(rr>=2&&ax===lim&&az===lim&&g.hash2(wx*3+dx*7+j*131,wz*5+dz*11+j*17)<.55)continue;
   const X=x+dx,Z=z+dz;if(!inb(X,Y,Z))continue;const k=idx(X,Y,Z);
   if(b[k]===0||CROSS[b[k]]===1)b[k]=leaves}}
 for(let y=1;y<=th;y++)for(let dz=0;dz<tw;dz++)for(let dx=0;dx<tw;dx++){
  const X=x+dx,Z=z+dz;if(!inb(X,top+y,Z))continue;const k=idx(X,top+y,Z);
  if(y===base+CH-1&&b[k]===leaves)continue; /* 0.141 cogumelo: caule nao fura o topo da copa */
  b[k]=log}
 if(T.vines){const vid=dimBlockId(T.vines.block,leaves),Y=top+base;
  for(let dz=-R;dz<=R+tw-1;dz++)for(let dx=-R;dx<=R+tw-1;dx++){
   if(Math.abs(dx-half)<R-0.5&&Math.abs(dz-half)<R-0.5)continue;
   if(g.hash2(wx*17+dx*7,wz*19+dz*11)>=T.vines.chance)continue;
   const len=T.vines.length[0]+Math.floor(g.hash2(wx*23+dx,wz*29+dz)*(T.vines.length[1]-T.vines.length[0]+1));
   for(let y=1;y<=len;y++){const X=x+dx,Z=z+dz,YY=Y-y;
    if(inb(X,YY,Z)&&!b[idx(X,YY,Z)])b[idx(X,YY,Z)]=vid;else break}}}}
function genCustomTrees(def,g,b,ox,oz,infos){
 const rule=def.spawns?def.spawns.trees:true;
 if(rule===false)return;
 if(!dimSpawnAllowed(rule,def.id,null))return;
 const yOff=def.template==='overworld'?YOFFW:0,sea=(def.generation.seaLevel??63)+yOff;
 const hasBiomeTrees=def.biomes&&def.biomes.some(B=>B.trees&&B.trees.length);
 const hasGerTree=typeof GENBLOCKS!=='undefined'&&GENBLOCKS.some(G=>G.tipo==='tree'&&(!G.dimensions.length||G.dimensions.includes(def.id)));
 if(!hasBiomeTrees&&hasGerTree)return; /* arvores vem do bloco geravel, sem carvalho generico */
 if(!hasBiomeTrees){ /* caminho antigo: carvalho generico */
  const log=ID.oak_log||ID.log,leaves=ID.oak_leaves||ID.leaves;if(!log||!leaves)return;
  for(let z=2;z<D-2;z++)for(let x=2;x<W-2;x++){const wx=ox+x,wz=oz+z,r=g.hash(wx*7+3,wz*11+5);
   if(r>=.012)continue;
   let suppressed=false;
   for(let dz=-3;dz<=3&&!suppressed;dz++)for(let dx=-3;dx<=3;dx++)
    if((dx||dz)&&g.hash((wx+dx)*7+3,(wz+dz)*11+5)<r)suppressed=true;
   if(suppressed)continue;
   if(rule&&typeof rule==='object'&&(rule.biomes||rule.biome)){let bid=null;try{bid=g.col(wx,wz).b.id}catch{}
    if(!dimSpawnAllowed(rule,def.id,bid))continue}
   const info=infos&&infos[x+W*z];let top=info?info.h+yOff:-1;
   if(!info){top=-1;for(let y=H-3;y>sea;y--){if(b[idx(x,y,z)]){top=y;break}}}
   if(top<=sea)continue;const ground=b[idx(x,top,z)];
   if(ground!==ID.grass&&ground!==ID.dirt&&ground!==ID.mycelium&&ground!==ID.podzol)continue;
   genCustomTreeAt(def,g,b,ox,oz,wx,wz,{h:top-yOff,biome:null},
    {log:'oak_log',leaves:'oak_leaves',height:[4,5],radius:[2,2],crownHeight:[3,3],shape:'oak',trunkWidth:1,growsOn:[]})}
  return}
 /* arvores do JSON por bioma, com margem pra copa nao cortar na costura */
 const M=8;
 for(let wz=oz-M;wz<oz+D+M;wz++)for(let wx=ox-M;wx<ox+W+M;wx++){
  const info=dimColumnInfo(def,g,wx,wz),B=info.biome;
  if(!B||!B.trees||!B.trees.length||info.voidCol)continue;
  if(!dimSpawnAllowed(rule,def.id,B.id))continue;
  const total=B.trees.reduce((a,t)=>a+t.chance,0),r=g.hash(wx*7+3,wz*11+5);
  if(r>=total)continue;
  let suppressed=false;
  for(let dz=-4;dz<=4&&!suppressed;dz++)for(let dx=-4;dx<=4;dx++){
   if(!dx&&!dz)continue;if(dx*dx+dz*dz>20)continue;
   const r2=g.hash((wx+dx)*7+3,(wz+dz)*11+5);if(r2>=r)continue;
   const B2=dimBiomeAt(def,g,wx+dx,wz+dz);
   if(B2&&B2.trees&&r2<B2.trees.reduce((a,t)=>a+t.chance,0))suppressed=true}
  if(suppressed)continue;
  let acc=0,T=null;for(const t of B.trees){acc+=t.chance;if(r<acc){T=t;break}}
  if(T&&info.h>(def.generation.seaLevel??63))genCustomTreeAt(def,g,b,ox,oz,wx,wz,info,T)}}
function genCustomFeatures(def,g,b,ox,oz){
 if(!def.biomes||!def.biomes.length)return;
 const yOff=def.template==='overworld'?YOFFW:0;
 for(const B of def.biomes)for(const F of B.features||[]){
  const cell=F.cell,Rmax=F.radius[1];
  const cx0=Math.floor((ox-Rmax-2)/cell),cx1=Math.floor((ox+W+Rmax+2)/cell);
  const cz0=Math.floor((oz-Rmax-2)/cell),cz1=Math.floor((oz+D+Rmax+2)/cell);
  for(let cz=cz0;cz<=cz1;cz++)for(let cx=cx0;cx<=cx1;cx++){
   const seedOff=(B.id.length*131+F.type.length*17);
   if(g.hash2(cx*733+seedOff,cz*911-seedOff)>=F.chance)continue;
   const px=Math.floor((cx+.18+.64*g.hash2(cx*31+seedOff,cz*57))*cell);
   const pz=Math.floor((cz+.18+.64*g.hash2(cx*71,cz*13+seedOff))*cell);
   const center=dimColumnInfo(def,g,px,pz);
   if(!center.biome||center.biome.id!==B.id)continue;
   const radius=F.radius[0]+g.hash2(cx*17+seedOff,cz*41)*(F.radius[1]-F.radius[0]);
   const height=F.height[0]+g.hash2(cx*43,cz*47+seedOff)*(F.height[1]-F.height[0]);
   const block=dimBlockId(F.block,ID.stone),surf=dimBlockId(F.surface,block),sub=dimBlockId(F.subsurface,block);
   const topBlock=F.topBlock?dimBlockId(F.topBlock,surf):surf;
   const x0=Math.max(0,Math.floor(px-radius)-ox),x1=Math.min(W-1,Math.ceil(px+radius)-ox);
   const z0=Math.max(0,Math.floor(pz-radius)-oz),z1=Math.min(D-1,Math.ceil(pz+radius)-oz);
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const wx=ox+x,wz=oz+z,d=Math.hypot(wx-px,wz-pz);if(d>radius+1)continue;
    if(F.type==='pillars'){
     const info=dimColumnInfo(def,g,wx,wz);if(info.voidCol)continue;
     if(d>radius)continue;
     const prof=d/Math.max(1,radius);
     const topY=Math.floor(info.h+height*(1-.38*prof*prof)); /* torre afunilando, sem laje-chapeu */
     for(let y=info.h+1;y<=topY;y++){const Y=y+yOff;if(!inb(x,Y,z))continue;
      b[idx(x,Y,z)]=y===topY&&prof<.62?topBlock:y>topY-3?sub:block}
    }else{ /* floating_islands: disco com fundo afunilado */
     const t=1-d/(radius+1);if(t<=0)continue;
     const baseY=F.y[0]+g.hash2(cx*53+seedOff,cz*59)*(F.y[1]-F.y[0]);
     const topY=Math.floor(baseY+t*2),botY=Math.floor(topY-2-t*t*7);
     for(let y=botY;y<=topY;y++){const Y=y+yOff;if(!inb(x,Y,z))continue;
      if(b[idx(x,Y,z)])continue;
      b[idx(x,Y,z)]=y===topY?surf:y>topY-3?sub:block}
     if(d<1.2&&g.hash2(px*3,pz*5)<.7){ /* arvorezinha na ilha */
      const B2=B;if(B2.trees&&B2.trees.length)
       genCustomTreeAt(def,g,b,ox,oz,wx,wz,{h:topY,biome:B},B2.trees[0])}
    }}}}}
function dimRemapWindow(def,b){ /* template nether/end com blocos/teto/fundo trocados */
 const surf=dimBlockId(def.blocks.surface,0),stone=dimBlockId(def.blocks.stone,0);
 const yOff=def.template==='overworld'?YOFFW:0;
 const depthI=Math.max(0,Math.min(H-8,(def.depth|0)+yOff));
 const heightI=Math.max(depthI+8,Math.min(H-1,(def.heightLimit|0)+yOff));
 for(let y=0;y<H;y++)for(let i=y*W*D;i<(y+1)*W*D;i++){let id=b[i];if(!id)continue;
  if(y>heightI){b[i]=0;continue}
  if(def.template==='nether'&&stone&&(id===ID.netherrack))id=stone;
  if((def.template==='end'||def.template==='void')&&surf&&id===ID.end_stone)id=surf;
  if(id===BEDROCK&&!def.bedrockBottom&&y<=depthI+3)id=stone||surf||id;
  if(id===BEDROCK&&!def.bedrockTop&&def.template==='nether'&&y>110)id=0; /* sem teto: limpa a bedrock do alto */
  b[i]=id}
 if(def.bedrockBottom&&BEDROCK&&def.template!=='overworld')
  for(let i=depthI*W*D;i<(depthI+1)*W*D;i++)if(!b[i])b[i]=BEDROCK;
 if(!def.water.enabled)for(let i=0;i<b.length;i++)if(isWater(b[i]))b[i]=0}
function dimGenWindow(def,g,b,ox,oz,flat){
 if(!def||!def._customGen){ /* base intacta: caminho de sempre */
  if(def&&def.template==='nether')return generateNetherWindow(g,b,ox,oz,def);
  if(def&&(def.template==='end'||def.template==='void'))return generateEndWindow(g,b,ox,oz);
  return generateWindow(g,b,ox,oz,flat)}
 if(def.template==='nether'){generateNetherWindow(g,b,ox,oz,def);dimRemapWindow(def,b);return}
 if(def.template==='end'||def.template==='void'||def.voidIslands){generateEndWindow(g,b,ox,oz);dimRemapWindow(def,b);return}
 const infos=new Array(W*D);
 for(let z=0;z<D;z++)for(let x=0;x<W;x++)infos[x+W*z]=dimColumnInfo(def,g,ox+x,oz+z);
 for(let z=0;z<D;z++)for(let x=0;x<W;x++){const info=infos[x+W*z];
  info.slope=Math.max(
   Math.abs(info.h-infos[Math.max(0,x-1)+W*z].h),Math.abs(info.h-infos[Math.min(W-1,x+1)+W*z].h),
   Math.abs(info.h-infos[x+W*Math.max(0,z-1)].h),Math.abs(info.h-infos[x+W*Math.min(D-1,z+1)].h));
  genCustomCol(def,g,b,ox,oz,x,z,info)}
 genCustomFeatures(def,g,b,ox,oz);
 genGeravel(def,g,b,ox,oz,geravelInfoCustom(def,g),['ore','tree']);
 genCustomTrees(def,g,b,ox,oz,infos);
 genCustomPlants(def,g,b,ox,oz,infos);
 genGeravel(def,g,b,ox,oz,geravelInfoCustom(def,g),['plants'])}
function* dimGenWindowG(def,g,b,ox,oz,flat){ /* fatiado igual ao rebase atual, sem lag */
 if(!def||!def._customGen){
  if(def&&def.template==='nether'){yield* generateNetherWindowG(g,b,ox,oz,def);return}
  if(def&&(def.template==='end'||def.template==='void')){yield* generateEndWindowG(g,b,ox,oz);return}
  yield* generateWindowG(g,b,ox,oz,flat);return}
 if(def.template==='nether'||def.template==='end'||def.template==='void'||def.voidIslands){
  dimGenWindow(def,g,b,ox,oz,flat);yield;return}
 const infos=new Array(W*D);
 for(let z=0;z<D;z++){if(z%2===0)yield;for(let x=0;x<W;x++)infos[x+W*z]=dimColumnInfo(def,g,ox+x,oz+z)}
 for(let z=0;z<D;z++){if(z%2===0)yield;for(let x=0;x<W;x++){const info=infos[x+W*z];
  info.slope=Math.max(
   Math.abs(info.h-infos[Math.max(0,x-1)+W*z].h),Math.abs(info.h-infos[Math.min(W-1,x+1)+W*z].h),
   Math.abs(info.h-infos[x+W*Math.max(0,z-1)].h),Math.abs(info.h-infos[x+W*Math.min(D-1,z+1)].h));
  genCustomCol(def,g,b,ox,oz,x,z,info)}}
 yield;genCustomFeatures(def,g,b,ox,oz);
 yield;genGeravel(def,g,b,ox,oz,geravelInfoCustom(def,g),['ore','tree']);
 yield;genCustomTrees(def,g,b,ox,oz,infos);
 yield;genCustomPlants(def,g,b,ox,oz,infos);
 yield;genGeravel(def,g,b,ox,oz,geravelInfoCustom(def,g),['plants'])}
function generateDimension(def,g,flat){const b=new Uint16Array(N);
 const off=(def.template==='end'||def.template==='void'||def.voidIslands)?-40:0;
 dimGenWindow(def,g,b,off,off,flat);return b}
