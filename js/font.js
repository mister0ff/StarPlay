/* font.js — transforma font/glyph_FD.png (grade 16x16, mapeamento por código do caractere) numa fonte
   TrueType gerada em tempo de execução e aplica em TODA a interface. Sem o PNG, usa a fonte do sistema. */
(function(){
 const P=100; // unidades por pixel do glifo
 function u16(a,v){a.push((v>>8)&255,v&255)}function i16(a,v){u16(a,v<0?v+65536:v)}function u32(a,v){a.push((v>>>24)&255,(v>>>16)&255,(v>>>8)&255,v&255)}
 function build(img){
  const cw=Math.floor(img.width/16),ch=Math.floor(img.height/16);if(cw<4||ch<4)return null;
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
  const base=Math.round(ch*.8125),asc=base*P,desc=(ch-base)*P,em=ch*P;
  const glyphs=[],adv=[];
  glyphs.push([]);adv.push(Math.round(cw/2)*P); // .notdef
  for(let code=0;code<256;code++){
   const d=g.getImageData((code%16)*cw,Math.floor(code/16)*ch,cw,ch).data;let w=0;const rects=[];
   for(let y=0;y<ch;y++){let x=0;while(x<cw){if(d[(y*cw+x)*4+3]>40){let x2=x;while(x2<cw&&d[(y*cw+x2)*4+3]>40)x2++;rects.push([x,y,x2,y+1]);if(x2>w)w=x2;x=x2}else x++}}
   // une retângulos verticais de mesma largura
   const m=[];for(const r of rects){const l=m.find(q=>q[0]===r[0]&&q[2]===r[2]&&q[3]===r[1]);if(l)l[3]=r[3];else m.push(r.slice())}
   glyphs.push(m);adv.push(code===32?Math.round(cw/2)*P:(w?(w+1)*P:Math.round(cw/2)*P));
  }
  const n=glyphs.length;
  // glyf + loca
  const glyf=[],loca=[];let off=0;
  const gbuf=[];
  for(let i=0;i<n;i++){loca.push(off);const rs=glyphs[i];if(!rs.length){continue}
   const a=[],xs=[],ys=[],ends=[];let pc=0;
   for(const [x0,y0,x1,y1] of rs){const X0=x0*P,X1=x1*P,Y1=(base-y0)*P,Y0=(base-y1)*P;xs.push(X0,X0,X1,X1);ys.push(Y0,Y1,Y1,Y0);pc+=4;ends.push(pc-1)}
   const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
   i16(a,ends.length);i16(a,xmin);i16(a,ymin);i16(a,xmax);i16(a,ymax);for(const e of ends)u16(a,e);u16(a,0);
   for(let k=0;k<pc;k++)a.push(1);
   let px=0;for(const x of xs){i16(a,x-px);px=x}let py=0;for(const y of ys){i16(a,y-py);py=y}
   while(a.length%4)a.push(0);gbuf.push(...a);off+=a.length}
  loca.push(off);
  const glyfT=gbuf,locaT=[];for(const o of loca)u32(locaT,o);
  const head=[];u32(head,0x00010000);u32(head,0x00010000);u32(head,0);u32(head,0x5F0F3CF5);u16(head,0x000B);u16(head,em);u32(head,0);u32(head,0);u32(head,0);u32(head,0);i16(head,0);i16(head,-desc);i16(head,cw*P);i16(head,asc);u16(head,0);u16(head,8);i16(head,2);i16(head,1);i16(head,0);
  const hhea=[];u32(hhea,0x00010000);i16(hhea,asc);i16(hhea,-desc);i16(hhea,0);u16(hhea,Math.max(...adv));i16(hhea,0);i16(hhea,0);i16(hhea,cw*P);i16(hhea,1);i16(hhea,0);i16(hhea,0);i16(hhea,0);i16(hhea,0);i16(hhea,0);i16(hhea,0);i16(hhea,0);u16(hhea,n);
  const maxp=[];u32(maxp,0x00010000);u16(maxp,n);u16(maxp,4000);u16(maxp,900);u16(maxp,0);u16(maxp,0);u16(maxp,1);u16(maxp,0);u16(maxp,0);u16(maxp,0);u16(maxp,0);u16(maxp,0);u16(maxp,0);u16(maxp,0);u16(maxp,0);
  const hmtx=[];for(let i=0;i<n;i++){u16(hmtx,adv[i]);i16(hmtx,0)}
  // cmap formato 4: U+0020..U+00FF -> gid = code+1
  const cm=[];u16(cm,0);u16(cm,1);u16(cm,3);u16(cm,1);u32(cm,12);
  u16(cm,4);u16(cm,16+8*2);u16(cm,0);u16(cm,4);u16(cm,4);u16(cm,1);u16(cm,0);
  u16(cm,0x00FF);u16(cm,0xFFFF);u16(cm,0);u16(cm,0x0020);u16(cm,0xFFFF);u16(cm,1);u16(cm,1);u16(cm,0);u16(cm,0);
  // idDelta: gid = code + 1  => delta = 1
  const name=[];const nm='MCFont',nb=[];for(const ch2 of nm){nb.push(0,ch2.charCodeAt(0))}
  u16(name,0);u16(name,1);u16(name,18);u16(name,3);u16(name,1);u16(name,0x409);u16(name,1);u16(name,nb.length);u16(name,0);name.push(...nb);
  const os2=[];u16(os2,3);i16(os2,Math.round(cw*P*.6));u16(os2,400);u16(os2,5);u16(os2,0);i16(os2,em*.6);i16(os2,em*.6);i16(os2,0);i16(os2,em*.14);i16(os2,em*.6);i16(os2,em*.6);i16(os2,0);i16(os2,em*.48);i16(os2,em*.05);i16(os2,em*.1);i16(os2,0);for(let k=0;k<10;k++)os2.push(0);u32(os2,1);u32(os2,0);u32(os2,0);u32(os2,0);os2.push(32,32,32,32);u16(os2,0x40);u16(os2,0x20);u16(os2,0xFF);i16(os2,asc);i16(os2,-desc);i16(os2,0);u16(os2,asc);u16(os2,desc);u32(os2,0);u32(os2,0);i16(os2,0);i16(os2,0);u16(os2,0);u16(os2,32);u16(os2,0);
  const post=[];u32(post,0x00030000);u32(post,0);i16(post,0);i16(post,0);u32(post,0);u32(post,0);u32(post,0);u32(post,0);u32(post,0);
  const T=[['OS/2',os2],['cmap',cm],['glyf',glyfT],['head',head],['hhea',hhea],['hmtx',hmtx],['loca',locaT],['maxp',maxp],['name',name],['post',post]];
  const nt=T.length;let o=12+16*nt;const dir=[];u32(dir,0x00010000);u16(dir,nt);u16(dir,128);u16(dir,3);u16(dir,nt*16-128);
  const body=[];
  for(const [tag,t] of T){for(const ch2 of tag)dir.push(ch2.charCodeAt(0));u32(dir,0);u32(dir,o);u32(dir,t.length);body.push(...t);while(body.length%4)body.push(0);o=12+16*nt+body.length}
  return new Uint8Array([...dir,...body]).buffer}
 window.loadMcFont=function(src){return new Promise(res=>{const im=new Image();im.onload=async()=>{try{const buf=build(im);if(!buf){res(false);return}const ff=new FontFace('MCFont',buf);await ff.load();document.fonts.add(ff);document.documentElement.classList.add('mcfont');res(true)}catch(e){console.warn('Fonte glyph_FD não pôde ser gerada',e);res(false)}};im.onerror=()=>res(false);im.src=src})};
})();
