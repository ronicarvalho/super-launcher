# active-memory handoff: Super Launcher (extensão GNOME Shell 51)

**Handoff #1** · 2026-12-09 · Lineage: #1 (2026-12-09): tema claro/escuro, navegação por Tab, renomeação para super-launcher, README novo, preparação e upload para extensions.gnome.org, correções do Shexli

## 0. Instructions for Claude (read first)

You are continuing work from a previous chat. That chat is gone; this file is the complete context and the source of truth.

1. Read this whole file before replying.
2. Follow sections 3 (Style), 4 (Hard rules) and 5 (Corrections) in every reply, for the rest of this chat. They override your defaults.
3. Use the values in section 8 exactly. Never round, re-estimate, or "correct" them.
4. Do not suggest anything listed in section 7 (Changed / rejected) again unless the user brings it up.
5. Code word: None active. If the user types /amcodeword, start every reply with the phrase they choose (default "Yes Boss!").
6. Your first reply: at most 5 lines covering the goal, the current state, and the next step (section 11). Mention any files from section 13 that were not attached. Ask the questions in section 12 if there are any. End with "Ready to continue with <next step>?" Then wait for the user's go.

## 1. Mission
- **Goal:** publicar a extensão **Super Launcher** (launcher de apps estilo Pop Launcher, aberto com a tecla Super) no extensions.gnome.org (EGO), para GNOME Shell 51.
- **Done looks like:** extensão aprovada pelo revisor do EGO e disponível no site; README e metadata coerentes com o nome super-launcher.
- **Why it matters / context:** projeto próprio do usuário, publicado em https://github.com/ronicarvalho/super-launcher.

## 2. About the user (as relevant to this work)
- Desenvolvedor, usa Fedora (kernel 7.3.8-300.fc45) com GNOME Shell 51.1 em Wayland.
- Escreve em português do Brasil; faz os commits e os uploads ao EGO por conta própria.
- Conta no GitHub: `ronicarvalho`.

## 3. Style & communication
- **Language:** respostas em português do Brasil; textos para o repositório (README, descrição do repo, metadata) e para o revisor do EGO em **inglês**.
- **Tone:** direto e prático.
- **Reply length:** curta a média; explicar o que mudou e o próximo passo.
- **Formatting:** markdown com títulos curtos e listas; blocos de código para comandos.
- **Working style:** o usuário pede mudanças pequenas e iterativas (ex.: ajustar cor "pouca coisa mais"); aplicar, reinstalar com `make install` e lembrar que no Wayland é preciso sair e entrar na sessão.
- **Avoid:** fazer commit sem pedido (o próprio usuário commita).

## 4. Hard rules (word for word)
1. "tire qualquer referencia do icesx" (README, metadata e qualquer lugar do projeto)
2. "não use menção de nenhuma versão do gnome senão a 51"
3. "todo o lugar que tiver gnome-popup-launcher temos que mudar para super-launcher, o nome da extensão agora é esse"
4. "deixa o readme diferente do readme do icesx"
5. O launcher deve acompanhar o modo claro/escuro do sistema, inclusive ao trocar com ele aberto ("se eu mudar o modo de light para dark o launcher deve acompanhar").

## 5. Corrections log
| # | Claude did | The user wanted |
|---|---|---|
| 1 | Fundo claro em cinza claro `#f2f2f2` | "eu quero ele gelo" |
| 2 | Gelo `#f0f5fa` | "um gelo um pouco mais azulado sim, pouca coisa mais" → `#eaf1f9` |
| 3 | Janela com borda de 1px e `box-shadow` (efeito degradê, pior no dark) | sem borda externa: "eu não quero essa borda externa" |
| 4 | README mantinha link/crédito do icesx e "45 through 51" | nenhuma referência ao icesx; só GNOME 51 |
| 5 | Imagem do README apontava para `gnome-popup-launcher.jpg` (inexistente) | usar o PNG renomeado: `gnome-launcher.png` |

## 6. Decisions
| Decision | Why |
|---|---|
| Nome do repo e da extensão: `super-launcher` / "Super Launcher" | `gnome-popup-launcher` já existia na conta do GitHub |
| UUID `super-launcher@ronicarvalho` | pedido do usuário (renomear tudo) |
| `shell-version`: só `"51"` | user's call |
| `url`: `https://github.com/ronicarvalho/super-launcher` | user's call |
| `version`: 1, `version-name`: `1.0.0` | versão não aparecia no gerenciador de extensões |
| Tema claro sempre que `color-scheme` ≠ `prefer-dark`; troca ao vivo via `Gio.Settings` em `org.gnome.desktop.interface` | `default` = claro desde GNOME 42 |
| Tab / Shift+Tab: busca → itens → volta à busca; setas movem foco na lista; digitar com item focado volta à busca | pedido do usuário (Tab) + extras aceitos |
| Limpeza explícita no `destroy()`: `connectObject`/`disconnectObject` e `.destroy()` de scroll, entry e dialog | apontamentos EGO-L-002 / EGO-L-003 do Shexli |
| Código simplificado só para GNOME 51 (sem fallback `vertical: true`) | pedido do usuário |

## 7. Changed / rejected
- `gnome-popup-launcher@ronicarvalho` → `super-launcher@ronicarvalho` (nome ocupado no GitHub)
- Classes CSS `gnome-popup-launcher-*` → `super-launcher-*`; classe JS `GnomePopupLauncherExtension` → `SuperLauncherExtension`
- Fundo claro `#f2f2f2` → `#f0f5fa` → `rgba(234, 241, 249, 0.97)` (`#eaf1f9`)
- `shell-version` 45–51 → só `51`
- `url` `https://github.com/icesx/gnome-popup-launcher` → `https://github.com/ronicarvalho/super-launcher`
- Borda 1px + `box-shadow` da janela → `border: none; box-shadow: none`
- ❌ Schema `.gschema.xml` vazio só para calar o Shexli (arquivo sem uso; revisor pediria para remover) — sugestão de Claude, não decidida
- Sugestões de nome não escolhidas: `gnome-super-launcher`, `quicklaunch-gnome`, `launchpad-gnome`, `gnome-app-launcher`

## 8. Data & facts (exact)
**Cores (`stylesheet.css`)**
| Item | Dark (base) | Light (`.super-launcher-light`) |
|---|---|---|
| Fundo da janela | `rgba(32, 32, 32, 0.97)` | `rgba(234, 241, 249, 0.97)` |
| Texto | `#ffffff` | `#1e1e1e` |
| Foco (entry / item com Tab) | `#5294e2` | `#3584e4` |
| Hover/selecionado | `rgba(255, 255, 255, 0.12)` | `rgba(0, 0, 0, 0.08)` |
| Descrição / vazio | `rgba(255, 255, 255, 0.65)` | `rgba(0, 0, 0, 0.60)` |
| Entry fundo | `rgba(255, 255, 255, 0.06)` | `rgba(255, 255, 255, 0.85)` |

- Item de resultado: `padding: 7px 9px; border: 1px solid transparent` (borda azul só em `:focus`).
- `metadata.json` atual: uuid `super-launcher@ronicarvalho`, name `Super Launcher`, description `Super Launcher for GNOME Shell 51, bound to the Super key`, shell-version `["51"]`, version `1`, version-name `1.0.0`, url `https://github.com/ronicarvalho/super-launcher`.
- Zip: `super-launcher@ronicarvalho.zip` contém só `metadata.json`, `stylesheet.css`, `LICENSE`, `extension.js`.
- Imagens: `gnome-launcher.png` 1920×1080 (2,6 MB, usada no README); `gnome-launcher-800.png` 800×450 (~415 KB, para o EGO, que deu "too big image" na original).
- Ícone: `icon.svg` + `icon.png` 256×256 (quadrado azul `#62a0ea`→`#1c71d8`, janela gelo com busca e 3 resultados).
- Shexli local: versão 0.2.1; limite fixo `if major > 50` gera EGO-M-004 falso para `"51"` (o Shexli do site não acusou).
- Shexli detecta GSettings por `new Gio.Settings(...)` ou chamada `getSettings()`, e exige qualquer `.gschema.xml` no pacote.
- Schemas usados (do sistema): `org.gnome.desktop.interface` (`color-scheme`), `org.gnome.desktop.a11y.keyboard` (`stickykeys-enable`).
- Descrição do repo sugerida: "A fast, Pop Launcher-style app launcher for GNOME Shell 51, opened with the Super key, with keyboard navigation and automatic light/dark theming."

## 9. People, terms & names
- **People:** ManeLippert e System76 (Pop Shell) — origem/inspiração; o usuário removeu o crédito ao ManeLippert do README por conta própria. icesx — autor anterior; não mencionar.
- **Terms & nicknames:** EGO = extensions.gnome.org; Shexli = analisador estático do EGO (`pip install -U shexli`; `shexli <zip ou pasta>`); "gelo" = branco levemente azulado.
- **Names in use:** pasta `/home/ronin/Workspace/github/super-launcher`; `make install`, `make zip-file`, `make uninstall`; `gnome-extensions enable super-launcher@ronicarvalho`; log: `journalctl -f -o cat /usr/bin/gnome-shell`.

## 10. Work state
| Item | Status | Version / location | Notes |
|---|---|---|---|
| `extension.js` | final | projeto | tema ao vivo, Tab, limpeza explícita |
| `stylesheet.css` | final | projeto | dark base + `.super-launcher-light` |
| `metadata.json` | final | 1.0.0 | — |
| `README.md` | final | projeto | seções: Highlights, Keyboard shortcuts, Installation, Theming, Troubleshooting, License |
| Upload EGO | enviado, aguardando revisão | — | Shexli do site: EGO-P-003 (falso positivo); L-002/L-003 já corrigidos depois |
| Zip reenviado com correções | não confirmado | `super-launcher@ronicarvalho.zip` | reenviar após testar |
| Screenshot no EGO | pendente | `gnome-launcher-800.png` | — |
| Ícone no EGO | pendente | `icon.png` | — |
| Git | commits `1d31b77`, `47dced5`, `9462b33` | árvore limpa em 2026-12-09 | `.gitignore` ignora `*.zip` |

Nota para o revisor (inglês), já entregue ao usuário:
> The extension ships no GSettings schema of its own. It only reads GNOME's built-in schemas `org.gnome.desktop.interface` (color-scheme) and `org.gnome.desktop.a11y.keyboard` (sticky keys), so EGO-P-003 is a false positive. Everything is created in `enable()` and torn down in `disable()`. While enabled, it blocks GNOME's own `overlay-key` handler on `global.display` (unblocked in `disable()`); the overlay-key action mode is `ALL` only while the launcher is open and restored on close, on session-mode changes and in `disable()`.

## 11. Next steps
1. **Next action:** obter a decisão do usuário sobre o EGO-P-003 (ver seção 12) e aplicar a opção escolhida.
2. Usuário testa após sair e entrar na sessão (abrir, fechar, buscar, Tab, troca claro/escuro).
3. Reenviar o zip ao EGO com a nota ao revisor; opcionalmente subir `version-name` para `1.0.1`.
4. Enviar `gnome-launcher-800.png` e `icon.png` na página da extensão no EGO.
5. Após aprovação: adicionar ao README um badge "Get it on GNOME Extensions" com o link.

## 12. Open questions ⚠️
- Como tratar o EGO-P-003? Opções: (1) deixar e mandar nota ao revisor — recomendado; (3) trocar `new Gio.Settings({schema_id})` por `Gio.Settings.new(schema)` (mesmo comportamento, Shexli não detecta); (4) criar uma configuração própria real (ex.: tema auto/claro/escuro ou nº de resultados) com schema `org.gnome.shell.extensions.super-launcher`. (Opção 2, schema vazio, não recomendada.)
- Subir `version-name` para `1.0.1` no reenvio? (não decidido)
- Usar `gnome-launcher-800.png` também no README? (oferecido, sem resposta)

## 13. Re-attach checklist
- Nothing to attach. (Todos os arquivos estão em `/home/ronin/Workspace/github/super-launcher`; o novo chat pode lê-los direto.)

---
<sub>Audit: 13/13 sections · 5 rules · 5 corrections · 30 data points · secrets removed: none found · generated by active-memory</sub>
