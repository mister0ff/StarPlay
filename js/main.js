'use strict';
/* ---------- início ---------- */
/* 0.73: ?teste=1 abre direto no mundo de teste (js/teste.js), sem tela
   inicial, sem login e sem Net; jogo normal identico ao de sempre. */
let dataReady=window.__testeMode&&window.__testeStart?window.__testeStart():loadData([]);
if(!window.__testeMode)go('title');
renderHotbar();requestAnimationFrame(frame);
if(!window.__testeMode)Net.start();

/* loading screen do minicraft.html: fecha quando dados + primeiro frame chegam */
try{
 if(window.__loadData)dataReady.then(()=>__loadData(window.__testeMode||(typeof ALL!=='undefined'&&ALL.length>0))).catch(()=>__loadData(false));
 if(window.__loadFrame)requestAnimationFrame(()=>requestAnimationFrame(()=>__loadFrame()));
}catch{}

try{loadMcFont(typeof texSrc==='function'?texSrc('font/glyph_FD'):'font/glyph_FD.png')}catch{}
