'use strict';
/* ---------- início ---------- */
let dataReady=loadData([]);
go('title');renderHotbar();requestAnimationFrame(frame);Net.start();

try{loadMcFont(typeof texSrc==='function'?texSrc('font/glyph_FD'):'font/glyph_FD.png')}catch{}
