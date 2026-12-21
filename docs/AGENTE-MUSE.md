# Agente IA integrado

O Agente é o assistente opcional dentro do Ateendi+. Ele fica na barra lateral
(ícone de brilho) e ajuda o atendente a ler a fila do atendimento, consultar a
base de FAQ, classificar mensagens e **rascunhar** respostas.

## Cada pessoa conecta a própria conta/chave

O app não inclui chave de API e não intermedia as chamadas. Cada usuário conecta
o provedor que preferir em **Configurações → Agente IA**:

- **Groq (padrão, grátis)** — `https://console.groq.com/keys`
- **Google Gemini (grátis)** — `https://aistudio.google.com/apikey`
- **Meta (Muse API)** — `https://dev.meta.ai`
- **OpenRouter** — `https://openrouter.ai/keys`
- **Outro (OpenAI-compatible)** — informe Base URL, chave e modelo

Todos usam a API no formato OpenAI-compatible (`/chat/completions`).

- A chave é salva pelo processo principal do Electron com `safeStorage`
  (DPAPI no Windows, Keychain no macOS, libsecret no Linux) no arquivo
  `agente-meta.bin` dentro da pasta de dados do app.
- O renderer nunca recebe a chave inteira: só o estado conectado e os quatro
  últimos caracteres (`••••••••abcd`).
- As chamadas vão do computador do usuário direto para o provedor escolhido.
  Nenhum servidor do Ateendi+ participa.
- O catálogo de provedores/modelos fica em `src/features/agente/modelos.ts`.
- O histórico da conversa e o provedor/modelo escolhidos ficam no `localStorage`
  do app, apenas neste computador.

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

## Copiloto na bolha

Quando chega uma mensagem, a bolha flutuante resume o que aconteceu e oferece
ações — sem enviar nada sozinha:

- **Resposta pré-configurada ou FAQ** cobriu o assunto: a bolha mostra o selo
  de resposta pronta e o rascunho que já pode ser pré-escrito, sem gastar
  tokens.
- **Transbordo** com o copiloto ligado (Configurações → Atendimento →
  Automático) e uma chave conectada: o agente analisa em segundo plano e
  preenche a bolha com um resumo de uma linha e um rascunho sugerido.
- **Transbordo sem chave**: a bolha segue só com o motivo e o ticket gerado.

Botões: **Ver** abre a conversa; **Usar rascunho** pré-escreve o texto no campo
para revisão e Enter; **Transbordar** abre um ticket manual. A bolha pausa o
fechamento automático enquanto está em foco ou sob o mouse.

## Privacidade e custos

- O uso de cada provedor é cobrado (ou limitado) na conta de cada usuário.
- O agente nunca envia mensagens sozinho e não grava nada fora do computador.
- Se a chave for recusada (401/403), o app apaga a chave e pede uma nova. Sem
  internet, a chave fica guardada para tentar de novo depois.

## Verificação técnica

- `test/features/agente/agente.test.ts` cobre catálogo de provedores/modelos,
  definição das ferramentas e execução local (fila, FAQ, classificação,
  rascunho). `test/features/agente/copiloto.test.ts` cobre o parser da sugestão
  e a análise do copiloto; `test/features/atendimento/inbox.test.ts` cobre a
  bolha, o "Usar rascunho" e o transbordo manual.
- IPC em `src/electron/ipc-api/agente.ts`: `agente:salvar-chave`,
  `agente:ler-chave`, `agente:remover-chave`, `agente:testar-chave` e
  `agente:requisitar` (apenas `/models` e `/chat/completions`).
