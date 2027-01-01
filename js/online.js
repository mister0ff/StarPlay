'use strict';
/* ============================================================
   Online (Firebase): conta, nick fixo, capas, redeem, amigos.
   Nenhuma capa fica fixa no jogo: o vestiário só mostra as capas
   da conta (users/{uid}/capes) cruzadas com o catálogo (capes).
   Catálogo no Firestore, documento capes/{id}:
     { nome: "Capa Rei", id: "rei", textura: "textures/capes/rei.png", ativo: true }
   A textura pode ser caminho local (textures/...) ou URL https.
   Sem config em js/firebase-config.js o jogo segue offline/local.
   ============================================================ */
const Online = (() => {
  const cfg = window.MINICRAFT_FIREBASE_CONFIG || {};
  const configured = !!(cfg.apiKey && !String(cfg.apiKey).includes('COLE_AQUI') && cfg.projectId && !String(cfg.projectId).includes('COLE_AQUI'));
  let auth = null, db = null, user = null, mode = 'login', authBack = 'title';
  let catalog = new Map(), owned = new Set(), capesLoaded = false, unsubs = [], ownedEmotes = new Set();
  /* 0.89: presenca real pro "Online <qtd>" da inicial: heartbeat em
     users/{uid}.lastSeen (campo novo, regras atuais ja permitem: dono
     atualiza o proprio doc e logado le users). Conta quem bateu nos
     ultimos 120s, ao vivo por onSnapshot + relogio local pra expirar.
     So conta jogador LOGADO na versao com heartbeat; sem conta mostra
     traco, nunca numero inventado. */
  let presenceTimer = null, presenceUnsub = null, presenceSeen = new Map(), presenceUsers = new Map(), onlineCount = null, isAdmin = false; /* 0.97: admins/{uid} */
  /* 0.124: nick escolhido ao criar conta nao vira Jogador */
  const pendingNick = () => { try { const n = localStorage.getItem('cubo.pendingNick') || ''; return validNick(n) && n !== 'Jogador' ? n : ''; } catch { return ''; } };
  const setPendingNick = n => { try { n ? localStorage.setItem('cubo.pendingNick', n) : localStorage.removeItem('cubo.pendingNick'); } catch {} };
  const realNick = n => validNick(n) && n !== 'Jogador' ? n : '';
  const PRESENCE_WINDOW = 120000;
  const presenceCount = (seenList, now) => seenList.filter(t => typeof t === 'number' && now - t < PRESENCE_WINDOW && t - now < PRESENCE_WINDOW).length;
  function recountPresence() {
    onlineCount = user ? presenceCount([...presenceSeen.values()], Date.now()) : null;
    if (window.setOnlineCount) setOnlineCount(onlineCount);
  }
  function heartbeat() {
    if (!user || !db || document.hidden) return;
    /* 0.124: publica mundo atual (aba Mundos do amigo) e nunca grava
       'Jogador' por cima do nick escolhido da conta */
    const w = window.presenceWorldInfo ? window.presenceWorldInfo() : null;
    const doc = { code: profile.code, capeId: profile.capeId || null, skin: profile.skin || null, slim: !!profile.slim, world: w || null, lastSeen: firebase.firestore.FieldValue.serverTimestamp() };
    const nk = realNick(profile.nick) || pendingNick(); if (nk) doc.nick = nk;
    db.collection('users').doc(user.uid).set(doc, { merge: true }).catch(e => console.error(e));
  }
  const publishPresence = () => heartbeat();
  /* 0.124: amigos online jogando num mundo aberto (card Multiplayer) */
  function friendWorlds() {
    const now = Date.now(), out = [];
    for (const u of presenceUsers.values()) {
      if (!u.code || !u.world || !u.world.name || !u.lastSeen || now - u.lastSeen > 150000) continue;
      const f = profile.friends.find(a => a.code === u.code); if (!f) continue;
      out.push({ code: u.code, nick: realNick(u.nick) || f.name, name: String(u.world.name).slice(0, 30), mode: u.world.mode || '' });
    }
    return out;
  }
  function stopPresence() {
    if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
    if (presenceUnsub) { try { presenceUnsub(); } catch {} presenceUnsub = null; }
    presenceSeen = new Map(); presenceUsers = new Map(); onlineCount = null;
    if (window.setOnlineCount) setOnlineCount(null);
  }
  function startPresence() {
    stopPresence();
    if (!user || !db) return;
    heartbeat();
    const since = firebase.firestore.Timestamp.fromMillis(Date.now() - 10 * 60000);
    presenceUnsub = db.collection('users').where('lastSeen', '>', since).onSnapshot(snap => {
      presenceSeen = new Map(); presenceUsers = new Map();
      snap.forEach(d => { const a = d.data() || {}, t = a.lastSeen; const ms = t && t.toMillis ? t.toMillis() : null;
        presenceSeen.set(d.id, ms);
        presenceUsers.set(d.id, { uid: d.id, code: a.code || '', nick: a.nick || '', world: a.world || null, lastSeen: ms }); });
      if (window.__presenceFriends) __presenceFriends([...presenceUsers.values()].filter(u => u.lastSeen && Date.now() - u.lastSeen < 150000));
      /* o proprio heartbeat pode nao ter voltado ainda: conta a si mesmo */
      if (user && !presenceSeen.has(user.uid)) presenceSeen.set(user.uid, Date.now());
      recountPresence();
    }, e => { console.error(e); if (window.setOnlineCount) setOnlineCount(null); });
    presenceTimer = setInterval(() => { heartbeat(); recountPresence(); }, 30000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { heartbeat(); recountPresence(); } });
  const $id = id => document.getElementById(id);
  const validNick = n => /^[A-Za-z0-9]{3,10}$/.test(n || '');
  const capeName = c => c.nome || c.name || c.id;
  const capeTex = c => { let t = String(c.textura || c.texture || c.path || '').trim(); if (!t) return ''; if (/^(https?:|data:)/.test(t)) return t; t = t.replace(/^\.?\//, ''); return t.includes('/') ? t : 'textures/capes/' + t; };

  function setAuthState(m) { const e = $id('authstate'); if (e) e.textContent = m; }
  function refreshAccountUI() {
    const label = user ? profile.nick : 'Conta';
    if ($id('accountbtn')) $id('accountbtn').textContent = label;
    if ($id('accountstate')) $id('accountstate').textContent = user ? ('Logado como ' + profile.nick + ' (' + (user.email || '') + ')') : (configured ? 'Sem conta conectada' : 'Firebase não configurado (js/firebase-config.js)');
    if ($id('socialaccount')) $id('socialaccount').textContent = user ? 'Minha conta' : 'Entrar / criar conta';
    if ($id('authlogout')) $id('authlogout').style.display = user ? '' : 'none';
    const nick = $id('nick');
    if (nick) { nick.value = profile.nick; nick.disabled = !!user; nick.title = user ? 'Nick da conta (fixo)' : ''; }
    if ($id('mycode')) $id('mycode').textContent = profile.code;
    if (window.updateProfileCard) updateProfileCard();
  }

  /* ---------- SDK (só baixa se tiver config) ---------- */
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  async function initFirebase() {
    setTimeout(() => { if (onlineCount === null && window.setOnlineCount) setOnlineCount(null); }, 15000); /* sem sinal em 15s: traco, nao fica "..." pra sempre */
    if (!configured) { setAuthState('Firebase não configurado ainda: cole sua config em js/firebase-config.js (veja FIREBASE-SETUP.md). O jogo funciona offline enquanto isso.'); refreshAccountUI(); renderCapes(); return; }
    try {
      const base = 'https://www.gstatic.com/firebasejs/10.14.1/';
      await loadScript(base + 'firebase-app-compat.js');
      await loadScript(base + 'firebase-auth-compat.js');
      await loadScript(base + 'firebase-firestore-compat.js');
      if (!firebase.apps.length) firebase.initializeApp(cfg);
      auth = firebase.auth(); db = firebase.firestore();
      auth.onAuthStateChanged(async u => { user = u; isAdmin = false; const oc=document.getElementById('onlinecount'); if (oc) oc.classList.remove('admin'); profile.uid = u ? u.uid : null; saveProfile(); stopListeners(); stopPresence(); if (!u && typeof setOwnedEmotes === 'function') setOwnedEmotes([], null); if (u) { await loadAccount(); startListeners(); startPresence(); checkAdmin(); } refreshAccountUI(); renderCapes(); if (typeof renderWardEmotes === 'function') renderWardEmotes(); renderRequests([], []); });
    } catch (e) { console.error(e); setAuthState('Não consegui carregar o Firebase. Confira a internet e a config.'); if (window.setOnlineCount) setOnlineCount(null); }
  }

  /* ---------- conta ---------- */
  async function loadAccount() {
    try {
      const ref = db.collection('users').doc(user.uid), snap = await ref.get();
      if (snap.exists) {
        const d = snap.data(), oldCode = profile.code;
        const pend = pendingNick(), local = realNick(profile.nick);
        if (pend && d.nick !== pend) {
          /* 0.124: acabou de criar a conta: o nick escolhido manda, mesmo
             se o doc nasceu 'Jogador' na corrida do onAuthStateChanged */
          profile.nick = pend;
          try { await ref.set({ nick: pend }, { merge: true }); } catch (e) { console.error(e); }
          setPendingNick('');
        } else if (realNick(d.nick)) { profile.nick = d.nick; if (pend === d.nick) setPendingNick(''); }
        else if (local) { profile.nick = local; try { await ref.set({ nick: local }, { merge: true }); } catch (e) { console.error(e); } }
        /* doc 'Jogador' + local 'Jogador': fica Jogador (conta sem nick) */
        if (/^[A-Z0-9]{6}$/.test(d.code || '')) profile.code = d.code;
        if (d.capeId !== undefined) profile.capeId = d.capeId || null;
        saveProfile();
        /* código da conta diferente do local: reabre a presença (Peer) no código certo, senão convites caem no vazio */
        if (profile.code !== oldCode && typeof Net !== 'undefined') Net.start().then(ok => ok && Net.pingFriends());
      } else {
        /* conta criada fora do jogo (ex.: pelo admin): cria o perfil com o nick atual */
        let nick = pendingNick() || realNick(profile.nick) || 'Jogador'; /* 0.124: nick escolhido antes do doc existir */
        for (let i = 0; i < 20; i++) {
          const cand = i ? (nick.slice(0, 8) + i) : nick;
          const taken = await db.collection('usernames').doc(cand.toLowerCase()).get();
          if (!taken.exists) { nick = cand; break; }
        }
        await db.runTransaction(async tx => {
          tx.set(db.collection('usernames').doc(nick.toLowerCase()), { uid: user.uid, nick });
          tx.set(ref, { nick, code: profile.code, capeId: profile.capeId || null, email: user.email || '', createdAt: firebase.firestore.FieldValue.serverTimestamp() });
        });
        profile.nick = nick; saveProfile(); if (pendingNick() === nick) setPendingNick('');
      }
      refreshAccountUI(); if (typeof renderFriends === 'function') renderFriends();
      setAuthState('Logado como ' + profile.nick + '.');
    } catch (e) { console.error(e); setAuthState('Logado, mas não consegui ler seu perfil: ' + (e.message || e)); }
  }
  async function syncProfile() {
    refreshAccountUI();
    if (!user || !db) return;
    try { const doc = { code: profile.code, capeId: profile.capeId || null, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }; const nk = realNick(profile.nick) || pendingNick(); if (nk) doc.nick = nk; /* 0.124 */ await db.collection('users').doc(user.uid).set(doc, { merge: true }); } catch (e) { console.error(e); }
  }
  async function submitAuth() {
    if (!configured) return toast('Cole a config do Firebase em js/firebase-config.js primeiro');
    if (!auth) return toast('Firebase ainda carregando...');
    const email = $id('authemail').value.trim(), pass = $id('authpass').value;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('E-mail inválido');
    if (pass.length < 6) return toast('Senha com pelo menos 6 caracteres');
    const btn = $id('authsubmit'); btn.disabled = true;
    try {
      if (mode === 'register') {
        const nick = $id('authnick').value;
        if (!validNick(nick)) { toast('Nick: só letras e números, de 3 a 10, sem emoji'); return; }
        const taken = await db.collection('usernames').doc(nick.toLowerCase()).get();
        if (taken.exists) { toast('Esse nick já existe'); return; }
        setPendingNick(nick); profile.nick = nick; saveProfile(); refreshAccountUI(); /* 0.124: antes do createUser, senao loadAccount/heartbeat viam Jogador */
        const cred = await auth.createUserWithEmailAndPassword(email, pass);
        try {
          await db.runTransaction(async tx => {
            const uRef = db.collection('usernames').doc(nick.toLowerCase());
            if ((await tx.get(uRef)).exists) throw new Error('nick-taken');
            tx.set(uRef, { uid: cred.user.uid, nick });
            tx.set(db.collection('users').doc(cred.user.uid), { nick, code: profile.code, capeId: null, email, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
          });
        } catch (e) { await cred.user.delete().catch(() => {}); throw e; }
        profile.nick = nick; saveProfile(); refreshAccountUI(); heartbeat(); toast('Conta criada! Bem-vindo, ' + nick); /* 0.124: mantem o nick escolhido */
      } else {
        await auth.signInWithEmailAndPassword(email, pass);
        toast('Bem-vindo de volta!');
      }
      { const dest = authBack || 'title'; authBack = 'title'; go(dest); }
    } catch (e) {
      const m = { 'auth/email-already-in-use': 'Esse e-mail já tem conta. Use Entrar.', 'auth/invalid-credential': 'E-mail ou senha errados.', 'auth/wrong-password': 'Senha errada.', 'auth/user-not-found': 'Conta não encontrada. Crie uma.', 'auth/weak-password': 'Senha fraca (mínimo 6).', 'nick-taken': 'Esse nick já existe.' }[e.code || e.message] || ('Erro: ' + (e.message || e));
      toast(m); setAuthState(m);
    } finally { btn.disabled = false; }
  }

  /* 0.97: admin = admins/{uid} com admin:true (mesma regra do painel) */
  async function checkAdmin() {
    try {
      const snap = await db.collection('admins').doc(user.uid).get();
      isAdmin = !!(snap.exists && snap.data().admin === true);
    } catch (e) { isAdmin = false; }
    const oc = $id('onlinecount'); if (oc) oc.classList.toggle('admin', isAdmin);
  }
  /* 0.97: menu do admin — quem ta online + todas as contas com avatar */
  async function openAdminOnline() {
    if (!isAdmin || !user || !db) return; /* jogador comum nao abre */
    go('adminonline');
    try {
      const snap = await db.collection('users').get();
      const now = Date.now(), list = [];
      snap.forEach(d => { const a = d.data() || {}; const t = a.lastSeen && a.lastSeen.toMillis ? a.lastSeen.toMillis() : (typeof a.lastSeen === 'number' ? a.lastSeen : null);
        list.push({ uid: d.id, nick: a.nick || 'Jogador', code: a.code || '', capeId: a.capeId || null, skin: a.skin || null, lastSeen: t, online: !!(t && now - t < PRESENCE_WINDOW) }); });
      list.sort((x, y) => (y.online - x.online) || String(x.nick).localeCompare(String(y.nick)));
      if (window.renderAdminOnline) renderAdminOnline(list);
    } catch (e) { console.error(e); toast('Não consegui carregar as contas: ' + (e.message || e)); }
  }

  /* ---------- capas (só do Firebase) ---------- */
  function stopListeners() { unsubs.forEach(u => { try { u(); } catch {} }); unsubs = []; catalog = new Map(); owned = new Set(); ownedEmotes = new Set(); capesLoaded = false; }
  function startListeners() {
    unsubs.push(db.collection('capes').onSnapshot(s => {
      catalog = new Map();
      s.forEach(d => { const c = Object.assign({ id: d.id }, d.data()); if (c.ativo !== false && c.active !== false) catalog.set(c.id, c); });
      capesLoaded = true; renderCapes();
    }, e => console.error(e)));
    unsubs.push(db.collection('users').doc(user.uid).collection('capes').onSnapshot(s => {
      owned = new Set(); s.forEach(d => owned.add(d.id));
      if (profile.capeId && !String(profile.capeId).startsWith('hot:') && capesLoaded && !owned.has(profile.capeId)) { profile.cape = null; profile.capeId = null; saveProfile(); relook(); }
      renderCapes();
    }, e => console.error(e)));
    unsubs.push(db.collection('users').doc(user.uid).collection('emotes').onSnapshot(s => {
      ownedEmotes = new Set(); s.forEach(d => ownedEmotes.add(d.id));
      if (typeof setOwnedEmotes === 'function') setOwnedEmotes([...ownedEmotes], user.uid);
    }, e => console.error(e)));
    unsubs.push(db.collection('friendRequests').where('toUid', '==', user.uid).onSnapshot(s => { window._reqIn = s.docs.map(d => Object.assign({ id: d.id }, d.data())); renderRequests(); }, e => console.error(e)));
    /* 0.124: convites pendentes — recebe ao entrar, mesmo convidado offline */
    unsubs.push(db.collection('invites').where('toUid', '==', user.uid).onSnapshot(s => {
      for (const d of s.docs) { const r = d.data() || {}; if (r.status !== 'pending') continue;
        const at = r.createdAt && r.createdAt.toMillis ? r.createdAt.toMillis() : 0;
        if (at && Date.now() - at > 7 * 86400000) { d.ref.update({ status: 'expired' }).catch(() => {}); continue; }
        if (typeof ask === 'function') ask((cleanNick(r.fromNick) || 'Amigo') + ' convidou você para o mundo dele' + (r.world ? ' (' + String(r.world).slice(0, 30) + ')' : ''),
          () => { d.ref.update({ status: 'accepted' }).catch(() => {}); if (typeof Net !== 'undefined') Net.start().then(ok => ok && Net.join(r.fromCode)); },
          () => d.ref.update({ status: 'declined' }).catch(() => {}), 'invpend' + d.id, 60000);
      }
    }, e => console.error(e)));
    unsubs.push(db.collection('invites').where('fromUid', '==', user.uid).onSnapshot(s => {
      window._invOut = s.docs.map(d => Object.assign({ id: d.id }, d.data()));
      for (const r of window._invOut) if (r.status === 'accepted' && !r._avisado) { r._avisado = 1; toast((cleanNick(r.toNick) || 'Amigo') + ' aceitou seu convite!'); }
    }, e => console.error(e)));
    unsubs.push(db.collection('friendRequests').where('fromUid', '==', user.uid).onSnapshot(s => {
      window._reqOut = s.docs.map(d => Object.assign({ id: d.id }, d.data()));
      for (const r of window._reqOut) if (r.status === 'accepted' && r.toCode) { const ex = profile.friends.find(f => f.code === r.toCode); if (!ex) profile.friends.push({ code: r.toCode, name: cleanNick(r.toNick) || 'Amigo' }); else if (cleanNick(r.toNick)) ex.name = cleanNick(r.toNick); saveProfile(); }
      renderRequests(); renderFriends();
    }, e => console.error(e)));
  }
  function textureToDataURL(path) {
    return new Promise((res, rej) => {
      const img = new Image();
      if (/^https?:/.test(path)) img.crossOrigin = 'anonymous';
      img.onload = () => {
        try { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, 64, 32); res(c.toDataURL('image/png')); } /* 0.110: capa HD/fora de 64x32 normaliza e equipa, nao recusa */
        catch (e) { rej(new Error('Não consegui ler a textura (CORS). Use caminho textures/... ou URL com CORS liberado.')); }
      };
      img.onerror = () => rej(new Error('Textura não encontrada: ' + path));
      img.src = path;
    });
  }
  async function equipCape(c) {
    try {
      profile.cape = await textureToDataURL(capeTex(c));
      profile.capeId = c.id; saveProfile(); await setLook(myLook, profile.skin, profile.cape, profile.slim);
      renderCapes(); syncProfile(); toast('Capa equipada: ' + capeName(c));
    } catch (e) { toast(e.message || 'Erro ao equipar a capa'); }
  }
  renderCapes = function () {
    const g = $id('capegrid'); if (!g) return;
    g.textContent = '';
    if ($id('nocape')) $id('nocape').classList.toggle('sel', !profile.capeId);
    const st = $id('capestate');
    /* 0.91: capas quentes — imagem upada em textures/capes/ no repo aparece
       aqui ao abrir a Loja/Capas, sem atualizar o APK e sem conta */
    const hot = (window.HotTex ? HotTex.capes : []).map(c => ({ id: c.id, nome: c.name, textura: c.url, hot: true }));
    const mine = (configured && user) ? [...owned].map(id => catalog.get(id)).filter(Boolean) : [];
    /* 0.116: deduplica capa repetida — a mesma capa vinha do Firebase
       (Capa de Natal/Primordial/Neve) E da pasta textures/capes/ quente
       (Natal Cape/Primordial Cape/Snow Cape), ids diferentes. Chave =
       arquivo da textura sem _cape + nome sem capa/cape/de. Fica a da
       conta (id/equipada preservados), mas com a textura quente que
       carrega de verdade quando o arquivo e o mesmo. */
    const stem = c => { const t = String(capeTex(c) || '').split('?')[0].split('/').pop() || ''; return t.replace(/\.png$/i, '').toLowerCase().replace(/[_-]?cape$/, ''); };
    const nkey = c => String(capeName(c) || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(capa|cape|de|do|da)\b/g, '').replace(/[^a-z0-9]/g, '');
    const all = [], seenStem = new Set(), seenName = new Set();
    for (const c of [...mine, ...hot]) {
      const st = stem(c), nk = nkey(c);
      const dup = all.find(a => (st && stem(a) === st) || (nk && nkey(a) === nk));
      if (dup) { if (c.hot && st && stem(dup) === st) dup.textura = c.textura; continue; }
      all.push({ ...c });
    }
    window.__capeCount = all.length; if (typeof renderLoja === 'function' && document.querySelector('#loja.on')) renderLoja(); /* 0.84: contagem de capas no armario */
    if (st) st.textContent = all.length ? 'Suas capas:' : (user ? 'Você ainda não tem capa. Resgate um código aqui embaixo.' : 'Entre na sua conta para ver suas capas.');
    for (const c of all) {
      const b = document.createElement('button');
      b.title = capeName(c);
      if (profile.capeId === c.id) b.className = 'sel'; /* 0.84: card preto borda branca, selecionado verde (CSS) */
      const cv = document.createElement('canvas'); cv.width = 10; cv.height = 16;
      cv.style.cssText = 'width:40px;height:64px;image-rendering:pixelated';
      const im = new Image(); im.onload = () => cv.getContext('2d').drawImage(im, 1, 1, 10, 16, 0, 0, 10, 16); im.src = capeTex(c);
      const nm = document.createElement('span'); nm.className = 'capename'; nm.textContent = capeName(c);
      b.append(cv, nm); b.onclick = () => equipCape(c); g.appendChild(b);
    }
  };

  /* ---------- redeem (capa OU emote) ---------- */
  async function redeemFrom(inputId, btnId) {
    const code = $id(inputId).value.trim().toUpperCase().replace(/\s+/g, '');
    if (!configured) return toast('Firebase não configurado ainda');
    if (!user) { toast('Entre na conta para resgatar'); go('auth'); return; }
    if (!code) return toast('Digite o código');
    const btn = $id(btnId); btn.disabled = true;
    try {
      let capeId = null, emoteId = null;
      await db.runTransaction(async tx => {
        const codeRef = db.collection('redeemCodes').doc(code);
        const snap = await tx.get(codeRef);
        if (!snap.exists) throw new Error('Código inválido');
        const d = snap.data();
        if (d.active === false || d.ativo === false) throw new Error('Esse código foi desativado');
        const exp = d.expiresAt && d.expiresAt.toMillis ? d.expiresAt.toMillis() : d.expiresAt;
        if (exp && Date.now() > exp) throw new Error('Esse código expirou');
        const max = d.maxUses == null ? 1 : d.maxUses, uses = d.uses || 0;
        if (uses >= max) throw new Error('Esse código já foi usado');
        capeId = d.capeId || null; emoteId = d.emoteId || null;
        if (!capeId && !emoteId) throw new Error('Código sem capa nem emote (avisa o admin)');
        if (emoteId && typeof EMOTES !== 'undefined' && !EMOTES.some(e => e[0] === emoteId)) throw new Error('Emote desse código não existe (avisa o admin)');
        const mineRef = capeId
          ? db.collection('users').doc(user.uid).collection('capes').doc(capeId)
          : db.collection('users').doc(user.uid).collection('emotes').doc(emoteId);
        if ((await tx.get(mineRef)).exists) throw new Error(capeId ? 'Você já tem essa capa' : 'Você já tem esse emote');
        const byRef = codeRef.collection('redeemedBy').doc(user.uid);
        if ((await tx.get(byRef)).exists) throw new Error('Você já resgatou esse código');
        tx.set(byRef, { uid: user.uid, nick: profile.nick, at: firebase.firestore.FieldValue.serverTimestamp() });
        tx.update(codeRef, { uses: uses + 1 });
        tx.set(mineRef, capeId
          ? { capeId, code, via: 'redeem', redeemedAt: firebase.firestore.FieldValue.serverTimestamp() }
          : { emoteId, code, via: 'redeem', redeemedAt: firebase.firestore.FieldValue.serverTimestamp() });
      });
      $id(inputId).value = '';
      if (emoteId) {
        const e = (typeof EMOTES !== 'undefined') ? EMOTES.find(x => x[0] === emoteId) : null;
        toast('Emote resgatado' + (e ? ': ' + e[1] : '') + '!');
        if (typeof renderWardEmotes === 'function') renderWardEmotes();
      } else {
        const c = catalog.get(capeId);
        toast('Capa resgatada' + (c ? ': ' + capeName(c) : '') + '!');
        if (c) equipCape(c);
      }
    } catch (e) { toast(e.message || 'Erro ao resgatar'); }
    finally { btn.disabled = false; }
  }
  const redeem = () => redeemFrom('redeemcode', 'redeembtn');

  /* ---------- solicitações de amizade ---------- */
  function reqRow(r, actions) {
    const row = document.createElement('div'); row.className = 'reqrow';
    const who = document.createElement('div'); who.className = 'who';
    who.innerHTML = '<b></b><br><small></small>';
    who.querySelector('b').textContent = r._nick; who.querySelector('small').textContent = r._sub;
    row.appendChild(who);
    for (const [label, cls, fn] of actions) { const b = document.createElement('button'); if (cls) b.className = cls;
    if (cls === 'red') { b.classList.add('trashbtn'); b.title = label; b.setAttribute('aria-label', label);
      b.innerHTML = '<svg viewBox="0 0 16 16"><path d="M6 1h4v2h4v2H2V3h4V1zm-2 5h8l-.7 9H4.7L4 6zm2.5 2v5h1V8h-1zm2 0v5h1V8h-1z"/></svg>'; }
    else b.textContent = label;
    b.onclick = fn; row.appendChild(b); }
    return row;
  }
  function renderRequests() {
    const inBox = $id('friendrequests'), outBox = $id('friendsent'); if (!inBox || !outBox) return;
    const inc = (window._reqIn || []).filter(r => r.status === 'pending');
    const out = (window._reqOut || []).filter(r => r.status === 'pending');
    inBox.textContent = ''; outBox.textContent = '';
    if (!user) { inBox.innerHTML = '<small>Entre na conta para receber solicitações.</small>'; outBox.innerHTML = '<small>Entre na conta para enviar solicitações.</small>'; return; }
    if (!inc.length) inBox.innerHTML = '<small>Nenhuma solicitação.</small>';
    for (const r of inc) inBox.appendChild(reqRow({ _nick: cleanNick(r.fromNick) || 'Jogador', _sub: 'Código ' + (r.fromCode || '') }, [
      ['Aceitar', 'green', async () => {
        await db.collection('friendRequests').doc(r.id).update({ status: 'accepted' });
        if (r.fromCode) { const ex = profile.friends.find(f => f.code === r.fromCode); if (!ex) profile.friends.push({ code: r.fromCode, name: cleanNick(r.fromNick) || 'Amigo' }); else if (cleanNick(r.fromNick)) ex.name = cleanNick(r.fromNick); saveProfile(); }
        renderFriends(); toast('Amigo adicionado!');
      }],
      ['Recusar', 'red', () => db.collection('friendRequests').doc(r.id).update({ status: 'declined' })]
    ]));
    if (!out.length) outBox.innerHTML = '<small>Nenhuma solicitação enviada.</small>';
    for (const r of out) outBox.appendChild(reqRow({ _nick: cleanNick(r.toNick) || 'Jogador', _sub: 'Aguardando resposta · ' + (r.toCode || '') }, [
      ['Cancelar', 'red', () => db.collection('friendRequests').doc(r.id).delete()]
    ]));
  }
  async function addFriend() {
    const code = $id('fcode').value.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return toast('O código tem 6 letras/números');
    if (code === profile.code) return toast('Esse é o seu código');
    if (user && db) {
      try {
        const q = await db.collection('users').where('code', '==', code).limit(1).get();
        if (q.empty) return toast('Nenhuma conta com esse código');
        const to = q.docs[0];
        const jaAmigo = profile.friends.find(f => f.code === code);
        if (jaAmigo) { if (cleanNick(to.data().nick)) { jaAmigo.name = cleanNick(to.data().nick); saveProfile(); renderFriends(); } return toast('Vocês já são amigos'); }
        await db.collection('friendRequests').doc(user.uid + '_' + to.id).set({
          fromUid: user.uid, fromNick: profile.nick, fromCode: profile.code,
          toUid: to.id, toNick: to.data().nick || '', toCode: code,
          status: 'pending', createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        $id('fcode').value = ''; toast('Solicitação enviada para ' + (to.data().nick || code));
        return;
      } catch (e) { console.error(e); toast('Erro ao enviar solicitação: ' + (e.message || e)); return; }
    }
    /* sem conta: comportamento antigo, só local */
    if (!profile.friends.some(f => f.code === code)) { profile.friends.push({ code, name: 'Amigo' }); saveProfile(); }
    $id('fcode').value = ''; renderFriends(); Net.start().then(ok => ok && Net.pingFriends());
    toast('Adicionado localmente. Entre na conta para mandar solicitação de verdade.');
  }

  /* 0.124: deixa convite pendente pro amigo offline (ele recebe ao entrar).
     Precisa os dois com conta; sem conta retorna false e o jogo avisa. */
  async function queueInvite(code, worldName) {
    if (!user || !db) return false;
    const q = await db.collection('users').where('code', '==', code).limit(1).get();
    if (q.empty) return false;
    const to = q.docs[0];
    await db.collection('invites').doc(user.uid + '_' + to.id).set({
      fromUid: user.uid, fromNick: realNick(profile.nick) || profile.nick, fromCode: profile.code,
      toUid: to.id, toNick: to.data().nick || '', toCode: code,
      world: String(worldName || '').slice(0, 30), status: 'pending',
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    return true;
  }

  /* ---------- backup / pasta do app (APK) ---------- */
  function backupData() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('cubo.')) data[k] = localStorage.getItem(k); }
    return { app: 'minicraft', version: 1, exportedAt: new Date().toISOString(), data };
  }
  async function writeAppFolder() {
    const FS = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Filesystem;
    if (!FS) return false;
    try {
      await FS.mkdir({ path: 'Minicraft/mundos', directory: 'DOCUMENTS', recursive: true }).catch(() => {});
      await FS.writeFile({ path: 'Minicraft/backup.json', directory: 'DOCUMENTS', encoding: 'utf8', data: JSON.stringify(backupData()) });
      for (let s = 0; s < 5; s++) {
        const w = localStorage.getItem('cubo.world' + s);
        if (w) await FS.writeFile({ path: 'Minicraft/mundos/mundo-' + (s + 1) + '.json', directory: 'DOCUMENTS', encoding: 'utf8', data: w });
      }
      const st = $id('backupstate'); if (st) st.textContent = 'Mundos copiados para Documentos/Minicraft/mundos neste aparelho.';
      return true;
    } catch (e) { console.error(e); return false; }
  }
  let lastBackupHash = '';
  setInterval(() => { const j = JSON.stringify(backupData().data); if (j !== lastBackupHash) { lastBackupHash = j; writeAppFolder(); } }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) writeAppFolder(); });

  /* ---------- ligações de UI ---------- */
  function setMode(m) {
    mode = m;
    $id('authnickbox').style.display = m === 'register' ? '' : 'none';
    $id('authsubmit').textContent = m === 'register' ? 'Criar conta' : 'Entrar';
    $id('authtablogin').classList.toggle('sel', m === 'login');
    $id('authtabregister').classList.toggle('sel', m === 'register');
    $id('authpass').autocomplete = m === 'register' ? 'new-password' : 'current-password';
  }
  $id('authtablogin').onclick = () => setMode('login');
  $id('authtabregister').onclick = () => setMode('register');
  $id('authsubmit').onclick = submitAuth;
  $id('authlogout').onclick = async () => { if (auth) await auth.signOut(); toast('Você saiu da conta'); go('title'); };
  $id('authnick').addEventListener('input', e => { e.target.value = cleanNick(e.target.value); });
  for (const id of ['authemail', 'authpass', 'authnick']) $id(id).addEventListener('keydown', e => { if (e.key === 'Enter') submitAuth(); });
  $id('redeembtn').onclick = redeem;
  $id('redeemcode').addEventListener('keydown', e => { if (e.key === 'Enter') redeem(); });
  if ($id('emotereedeembtn')) $id('emotereedeembtn').onclick = () => redeemFrom('emotereedeemcode', 'emotereedeembtn');
  if ($id('emotereedeemcode')) $id('emotereedeemcode').addEventListener('keydown', e => { if (e.key === 'Enter') redeemFrom('emotereedeemcode', 'emotereedeembtn'); });
  $id('addf').onclick = addFriend;
  for (const id of ['accountbtn', 'socialaccount']) { const b = $id(id); if (b) b.onclick = () => { authBack = screen || 'title'; go('auth'); }; }
  const authBackBtn = document.querySelector('#auth .head .x'); if (authBackBtn) authBackBtn.onclick = () => { const dest = authBack || 'title'; authBack = 'title'; go(dest); }
  $id('backupbtn').onclick = async () => {
    if (await writeAppFolder()) { toast('Backup salvo em Documentos/Minicraft'); return; }
    const blob = new Blob([JSON.stringify(backupData(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'minicraft-backup.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Backup baixado');
  };
  $id('restorebtn').onclick = () => $id('restorefile').click();
  $id('restorefile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || j.app !== 'minicraft' || !j.data) throw new Error('arquivo inválido');
      for (const [k, v] of Object.entries(j.data)) if (k.startsWith('cubo.')) localStorage.setItem(k, v);
      toast('Backup importado! Reabrindo o jogo...'); setTimeout(() => location.reload(), 800);
    } catch (err) { toast('Não consegui importar: ' + (err.message || err)); }
  };

  /* amigos: nick sempre limpo e curto na lista */
  const _renderFriends = renderFriends;
  renderFriends = function () { profile.friends.forEach(f => { f.name = cleanNick(f.name) || 'Amigo'; }); _renderFriends(); };

  /* 0.139: sem conta tentando criar mundo: tela de conta na aba Criar conta,
     com aviso visivel; depois de criar/entrar volta pra Mundos. */
  function openCreateAccount(back) {
    authBack = back || 'worlds'; setMode('register');
    setAuthState('Crie uma conta para criar um mundo. Já tem conta? Toque em Entrar.');
    toast('Crie uma conta para criar um mundo'); go('auth');
  }
  refreshAccountUI(); renderRequests(); renderCapes(); initFirebase(); writeAppFolder();
  return { syncProfile, openCreateAccount, redeem, openAdminOnline, publishPresence, friendWorlds, queueInvite, _presenceCount: presenceCount, get onlineCount() { return onlineCount; }, get isAdmin() { return isAdmin; }, get user() { return user; }, get configured() { return configured; } };
})();
window.Online = Online;
