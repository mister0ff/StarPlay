# UI do Minicraft (0.67)

Pasta `ui/` = definições JSON das telas/componentes + só as texturas do
pack de UI que o jogo realmente usa (baú, baú grande, fornalha, inventário,
fabricação e forms). Nada do pack inteiro entrou.

- `components.json` — botão, slot, label, toggle, slider, dropdown, input,
  grade de inventário/hotbar, botão de fechar, painéis.
- `chest_screen.json` / `large_chest_screen.json` — baú (27) e baú grande (54).
- `furnace_screen.json` — fornalha (chama e seta reais: `flame_*`, `arrow_*`).
- `inventory_screen.json` / `crafting_screen.json` — inventário e mesa.
- `server_form.json` — telas dos forms do script.
- `*.png` + `*.json` de mesmo nome — textura real + `nineslice_size` dela
  (ex.: `dialog_background_opaque.png` é o fundo de todas as janelas).

Coordenadas no espaço do UI-v7/Bedrock: janela com 176 de largura,
slot 18×18, grade de 9 colunas.

## Tela própria num bloco de .minipack

No bloco (`blocks/blocks.json`): `"ui": "maquina"` e no pack
`ui/maquina.json`:

```json
{
  "namespace": "maquina",
  "title": "Máquina de Teste",
  "size": [176, 166],
  "container": 9,
  "elements": [
    {"type": "label", "x": 7, "y": 20, "text": "Oi!"},
    {"type": "grid", "collection": "container", "columns": 9, "rows": 1, "x": 7, "y": 34},
    {"type": "inventory_grid", "columns": 9, "rows": 3, "x": 7, "y": 66},
    {"type": "button", "x": 7, "y": 126, "w": 80, "h": 20, "text": "Abrir form", "action": "submit"},
    {"type": "button", "x": 93, "y": 126, "w": 76, "h": 20, "text": "Fechar", "action": "close"}
  ]
}
```

Tipos de elemento: `label`, `button` (`action`: `close`/`submit`,
`comando`, `abrir`), `image`, `slot`, `grid`, `inventory_grid`,
`toggle`, `slider`, `dropdown`, `input`, `close`.
Também aceita `"ui": { ...definição... }` direto no bloco.

## Script estilo Minecraft (mais fácil)

Arquivo `scripts/main.js` (ou `ui/*.js`) dentro do `.minipack`.
Roda isolado (sem `window`/`document`/rede); erro aparece na tela
em português. Nomes iguais à Script API + atalhos em português:

```js
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";

aoUsarBloco(async (ev) => {
  const r = await new ActionFormData()
    .title("Menu").body("Escolhe:")
    .button("Ganhar maçã", "minecraft:apple")
    .button("Fechar")
    .show(ev.player);
  if (!r.canceled && r.selection === 0) darItem("minecraft:apple", 1);
}, { bloco: "meu_bloco" });

aoClicar(async (ev) => {           // botão de tela/form
  const r = await new ModalFormData()
    .title("Configurar")
    .toggle("Ligada", true)
    .textField("Nome", "Digite aqui")
    .slider("Velocidade", 0, 10, 1, 5)
    .dropdown("Modo", ["Normal", "Turbo"], 0)
    .show(ev.player);
  if (!r.canceled) mensagem("Valores: " + JSON.stringify(r.formValues));
});
```

Também tem: `MessageFormData` (`button1`/`button2`), `world.afterEvents`
(`playerInteractWithBlock`, `playerSpawn`, `uiOpen`, `formButtonClick`,
`formSubmit`), `system.run/runTimeout/runInterval`, `jogador.sendMessage`,
`jogador.runCommand`, `titulo()`, `comando()`, `abrirUI("maquina")`,
`fecharUI()` e os atalhos `formularioAcao()`, `formularioMensagem()`,
`formularioModal()`, `aoAbrirUI()`, `aoEnviarForm()`.
Resposta do form: `{canceled, selection}` ou `{canceled, formValues}`;
fechar na mão = `canceled` com `cancelationReason: "UserClosed"`,
outro form aberto = `"UserBusy"`.
