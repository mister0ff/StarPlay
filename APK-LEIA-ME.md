# APK — pasta do app, mundos e "manter arquivos" ao desinstalar

No zip só veio a pasta `www` (o jogo web), sem o projeto Android. Então:

## O que já está no jogo (www)
- **Backup/exportar/importar** no painel **Social**: baixa um
  `minicraft-backup.json` com mundos, perfil e configs, e importa de volta.
- Se o APK usar **Capacitor** com o plugin `@capacitor/filesystem`, o jogo
  copia sozinho (a cada minuto e ao minimizar) para:
  - `Documentos/Minicraft/backup.json`
  - `Documentos/Minicraft/mundos/mundo-1.json` … `mundo-5.json`

  Instale o plugin no projeto do APK: `npm i @capacitor/filesystem` e
  `npx cap sync`. Sem o plugin, essa cópia simplesmente não acontece
  (o exportar manual continua funcionando).

## Perguntar "manter arquivos?" ao apagar o app
Isso é do **Android**, não do HTML. Quem faz o sistema perguntar se quer
manter os dados ao desinstalar é este atributo no `AndroidManifest.xml`
(Android 10+):

```xml
<application
    android:hasFragileUserData="true"
    ... >
```

Veja `android/AndroidManifest-trecho.xml`. Com ele, ao desinstalar o Android
mostra a opção de manter os dados do app; se a pessoa manter e reinstalar,
os mundos (localStorage/WebView) voltam.

Observações honestas:
- A pergunta é do sistema e aparece na desinstalação pela tela de apps;
  nenhum código do jogo consegue forçar essa tela.
- Arquivos em `Documentos/Minicraft/` (plugin Filesystem) ficam no aparelho
  mesmo desinstalando, porque estão fora da pasta privada do app.
- Se o APK for gerado por algum conversor de site (WebView wrapper), procure
  nas configurações dele a opção de editar o AndroidManifest ou
  "hasFragileUserData"; sem acesso ao manifest, não dá para ligar isso.
