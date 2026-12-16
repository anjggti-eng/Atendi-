# Agente Muse (Meta Model API)

O Agente Muse é o assistente opcional dentro do Ateendi+. Ele fica na barra
lateral (ícone de brilho) e ajuda o atendente a ler a fila do atendimento,
consultar a base de FAQ, classificar mensagens e **rascunhar** respostas.

## Cada pessoa conecta a própria conta Meta

O app não inclui chave de API e não intermedia as chamadas. Cada usuário cria a
própria chave no painel da Meta Model API (`https://dev.meta.ai` → Model API →
API keys) e conecta em **Configurações → Agente IA**.

- A chave é salva pelo processo principal do Electron com `safeStorage`
  (DPAPI no Windows, Keychain no macOS, libsecret no Linux) no arquivo
  `agente-meta.bin` dentro da pasta de dados do app.
- O renderer nunca recebe a chave inteira: só o estado conectado e os quatro
  últimos caracteres (`••••••••abcd`).
- As chamadas vão do computador do usuário direto para `https://api.meta.ai/v1`
  (Chat Completions). Nenhum servidor do Ateendi+ participa.
- Modelo padrão: `muse-spark-1.3`. O catálogo em `src/features/agente/modelos.ts`
  também oferece `muse-ember-1.0` e `muse-wonder-1.0`.
- O histórico da conversa e o modelo escolhido ficam no `localStorage` do app,
  apenas neste computador.

Sem chave conectada, o botão abre um convite para conectar a conta; o resto do
app continua funcionando normalmente.

## Ferramentas do agente

Definidas em `src/features/agente/ferramentas.ts` e executadas localmente no
renderer, com os mesmos dados que o painel de atendimento usa:

| Ferramenta             | O que faz                                                                 |
| ---------------------- | ------------------------------------------------------------------------- |
| `listar_fila`          | Lista contas conectadas e as mensagens capturadas pelo atendimento        |
| `consultar_faq`        | Busca respostas na base de FAQ local e informa se o assunto está coberto  |
| `classificar_mensagem` | Classifica intenção e urgência pelas regras locais                        |
| `rascunhar_resposta`   | Pré-escreve o texto no campo de digitação da conta — **não envia**        |

O agente só rascunha: o envio continua sendo decisão humana (Enter na conta).
O loop de conversa faz no máximo 7 idas ao modelo por mensagem.

## Privacidade e custos

- O uso da Model API é cobrado pela Meta na conta de cada usuário.
- O agente nunca envia mensagens sozinho e não grava nada fora do computador.
- Se a chave for recusada (401/403), o app apaga a chave e pede uma nova. Sem
  internet, a chave fica guardada para tentar de novo depois.

## Verificação técnica

- `test/features/agente/agente.test.ts` cobre catálogo de modelos, definição das
  ferramentas e execução local (fila, FAQ, classificação, rascunho).
- IPC em `src/electron/ipc-api/agente.ts`: `agente:salvar-chave`,
  `agente:ler-chave`, `agente:remover-chave`, `agente:testar-chave` e
  `agente:requisitar` (apenas `/models` e `/chat/completions`).
