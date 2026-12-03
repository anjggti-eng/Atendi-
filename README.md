# Atendi- (Ateendi+)

App de mensagens desktop com visual glass estilo Apple — um fork renomeado do
[Ferdium](https://github.com/ferdium/ferdium-app) que reúne seus serviços de
conversa num só lugar, com um sistema de **qualificação e resposta de
atendimento** integrado nativamente.

![Ateendi+](build-helpers/images/icon.png)

## Serviços incluídos

WhatsApp · Telegram · Gmail · Discord · YouTube

## O que tem de diferente do Ferdium

- **Visual "Apple glass"**: painéis translúcidos com `backdrop-filter`, raios
  maiores, pills 999px e gradiente `#7367F0 → #9B8CF8` sobre um fundo aurora
  violeta. O design system está em [`visual-style.md`](visual-style.md).
- **Atendimento (`src/features/atendimento/`)**: classificador determinístico
  por regras com TF-IDF puro em TypeScript (sem Python/LLM), base de FAQ,
  regras de transbordo, tickets `TKT-AAAAMMDD-NNN` com export CSV.
- **Resposta automática com aprovação**: o preload observa o DOM do webview
  (`src/webview/atendimento.ts`), classifica a mensagem entrante e **pré-escreve
  a resposta no campo de conversa** — você só aperta Enter. Quando o tema
  transborda a base, um ticket é gerado para um humano.
- **Drawer na barra lateral**: botão `sidebar__button--atendimento` abre o
  painel com a fila de mensagens reais e o ligar/desligar da automação
  (`src/components/atendimento/AtendimentoDrawer.tsx`).

## Desenvolvimento

```bash
pnpm install
node esbuild.mjs                  # monta ./build
./node_modules/.bin/electron.cmd ./build
```

Typecheck e lint:

```bash
npx tsc --noEmit
pnpm lint
```

Ícones (gera o monograma A+ em todos os tamanhos):

```bash
python scripts/make-icons.py
```

## Gerar instaladores

**Windows** (gera `out/Ateendi+-win-AutoSetup-*.exe`):

```bash
node esbuild.mjs
npx electron-builder --win nsis --x64
```

**macOS** (só roda em um Mac): `npx electron-builder --mac dmg zip --x64 --arm64`

O **GitHub Actions** (`.github/workflows/build.yml`) builda Windows e macOS a
cada push — baixe os instaladores na aba *Actions → artefato*.

## Atalhos de teste

- `scripts/cdp-eval.js "<js>"` — avalia JS na janela (porta via `CDP_PORT`)
- `scripts/cdp-screenshot.js <porta> <arquivo.png>` — captura via CDP
- `scripts/cdp-menu-shot.js <porta> <arquivo.png> <índice>` — abre um menu e captura
- `scripts/inject-fake-message.js` — injeta mensagem fake no webview

## Licença e créditos

Apache-2.0 (herdado do Ferdium). Rebranding e sistema de atendimento por
**William John**.
