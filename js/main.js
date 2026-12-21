'use strict';
/* ---------- início ---------- */
let dataReady=loadData([]);
go('title');renderHotbar();requestAnimationFrame(frame);Net.start();

/* loading screen do minicraft.html: fecha quando dados + primeiro frame chegam */
try{
 if(window.__loadData)dataReady.then(()=>__loadData(typeof ALL!=='undefined'&&ALL.length>0)).catch(()=>__loadData(false));
 if(window.__loadFrame)requestAnimationFrame(()=>requestAnimationFrame(()=>__loadFrame()));
}catch{}

try{loadMcFont(typeof texSrc==='function'?texSrc('font/glyph_FD'):'font/glyph_FD.png')}catch{}
