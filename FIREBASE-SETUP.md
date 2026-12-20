# Minicraft + Firebase — passo a passo

O jogo já vem com conta, capas, redeem e solicitações de amizade prontos.
Falta só ligar no **seu** projeto do Firebase (no zip não veio nenhuma config).

## 1. Criar o projeto e pegar a config
1. https://console.firebase.google.com → **Adicionar projeto**.
2. Dentro do projeto: **Adicionar app → Web `</>`** → registrar.
3. Copie o bloco `firebaseConfig` e cole os valores em **`js/firebase-config.js`**
   (troque todos os `COLE_AQUI`).

## 2. Ligar login por e-mail/senha
Console → **Authentication → Começar → E-mail/senha → Ativar**.

## 3. Criar o banco e publicar as regras
1. Console → **Firestore Database → Criar banco** (modo de produção).
2. Aba **Regras** → apague tudo, cole o conteúdo de **`firestore.rules`** → **Publicar**.

## 4. Virar admin
1. Crie sua conta pelo jogo (tela inicial → **Conta → Criar conta**) ou pelo
   Authentication do console.
2. Pegue seu **UID** (Authentication → Usuários, ou abra o `admin.html`, faça
   login e ele mostra o UID).
3. Firestore → **Iniciar coleção** `admins` → ID do documento = seu UID →
   campo `admin` = `true` (booleano).
4. Abra o **`admin.html`** (na mesma pasta do jogo, ou cole a config nele),
   faça login e controle tudo por lá.

## Como os dados ficam

| Coleção | Documento | Campos |
|---|---|---|
| `users` | `{uid}` | `nick`, `code` (código de amigo), `capeId`, `email` |
| `usernames` | `{nickMinusculo}` | `uid`, `nick` (garante nick único) |
| `capes` | `{id}` | `nome`, `id`, `textura` (`textures/capes/rei.png` ou URL), `ativo` |
| `users/{uid}/capes` | `{capeId}` | `capeId`, `via` (`redeem`/`admin`), `code` |
| `redeemCodes` | `{CODIGO}` | `capeId`, `uses`, `maxUses`, `active`, `expiresAt` (opcional) |
| `friendRequests` | `{fromUid_toUid}` | `fromNick/fromCode`, `toNick/toCode`, `status` |

## Capas
- **Nenhuma capa fica fixa no jogo.** O vestiário só mostra as capas da conta.
- Para criar uma capa: coloque o PNG **64x32** em `textures/capes/` (ex.:
  `textures/capes/rei.png`), inclua no zip/APK, e cadastre no `admin.html`
  com nome, id e esse caminho em **textura**.
- Também aceita URL https da imagem (precisa liberar CORS, senão o navegador
  bloqueia a leitura da textura).
- Para dar capa: crie um **código de resgate** no admin e passe pro jogador
  (ele digita em Vestiário → Capas → Resgatar), ou entregue direto na aba
  **Usuários** do admin.

## Nick
- Só letras e números, de 3 a 10 caracteres, sem emoji/unicode. Vale na
  criação da conta, no painel social e no nick que aparece sobre o player
  (tamanho fixo na tela).
- Nick é único (coleção `usernames`) e fica fixo depois de criar a conta.
