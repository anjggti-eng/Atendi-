import { observer } from 'mobx-react';
import { useEffect, useState } from 'react';
import { defineMessages, useIntl } from 'react-intl';
import type { StoresProps } from '../../../@types/ferdium-components.types';
import { agenteStore } from '../../../features/agente';
import {
  type BaseConfig,
  BaseInvalida,
  type ClienteAtendimento,
  type Faq,
  type FluxoResposta,
  INTENCAO_LABELS,
  type KnowledgeBase,
  type Passo,
  type ResultadoAtendimento,
  type Ticket,
  type TipoPasso,
  type TransbordoConfig,
  URGENCIA_LABELS,
  type Urgencia,
  atendimentoInbox,
  carregarBase,
  carregarBaseConfig,
  carregarTickets,
  carregarTransbordo,
  exportarCsv,
  fluxoVazio,
  gerarTicket,
  novaOpcao,
  passoVazio,
  processarAtendimento,
  respostasStore,
  salvarBase,
  salvarBaseConfig,
  salvarTickets,
  salvarTransbordo,
} from '../../../features/atendimento';

const messages = defineMessages({
  headline: {
    id: 'settings.atendimento.headline',
    defaultMessage: 'Qualificação de atendimento',
  },
  intro: {
    id: 'settings.atendimento.intro',
    defaultMessage:
      'Classifique mensagens de clientes, responda pela base de FAQ e encaminhe para um humano quando houver risco — tudo local, no seu navegador.',
  },
  tabPainel: { id: 'settings.atendimento.tabPainel', defaultMessage: 'Painel' },
  tabAutomatico: {
    id: 'settings.atendimento.tabAutomatico',
    defaultMessage: 'Automático',
  },
  tabBase: {
    id: 'settings.atendimento.tabBase',
    defaultMessage: 'Base de FAQ',
  },
  tabClassificar: {
    id: 'settings.atendimento.tabClassificar',
    defaultMessage: 'Classificar mensagem',
  },
  tabRegras: {
    id: 'settings.atendimento.tabRegras',
    defaultMessage: 'Regras de transbordo',
  },
  tabHistorico: {
    id: 'settings.atendimento.tabHistorico',
    defaultMessage: 'Histórico',
  },
  // seletor de app
  selecionarApp: {
    id: 'settings.atendimento.selecionarApp',
    defaultMessage: 'App de origem do atendimento',
  },
  todosApps: {
    id: 'settings.atendimento.todosApps',
    defaultMessage: 'Todos os apps',
  },
  // painel / estatísticas
  statsIntro: {
    id: 'settings.atendimento.statsIntro',
    defaultMessage: 'Controle de atendimento por app:',
  },
  statTickets: {
    id: 'settings.atendimento.statTickets',
    defaultMessage: 'Tickets',
  },
  statTransbordados: {
    id: 'settings.atendimento.statTransbordados',
    defaultMessage: 'Transbordados',
  },
  statAuto: {
    id: 'settings.atendimento.statAuto',
    defaultMessage: 'Respondidos automaticamente',
  },
  statIntencao: {
    id: 'settings.atendimento.statIntencao',
    defaultMessage: 'Intenção mais frequente',
  },
  statUltimo: {
    id: 'settings.atendimento.statUltimo',
    defaultMessage: 'Último ticket',
  },
  semTickets: {
    id: 'settings.atendimento.semTickets',
    defaultMessage: 'Sem tickets.',
  },
  nenhumApp: {
    id: 'settings.atendimento.nenhumApp',
    defaultMessage:
      'Nenhum app configurado. Adicione serviços na barra lateral para controlar o atendimento de cada um.',
  },
  semAppTicket: {
    id: 'settings.atendimento.semAppTicket',
    defaultMessage: 'Sem app identificado',
  },
  // base
  empresa: {
    id: 'settings.atendimento.empresa',
    defaultMessage: 'Nome da empresa',
  },
  faqId: {
    id: 'settings.atendimento.faqId',
    defaultMessage: 'ID (minúsculas, hífen)',
  },
  faqTopico: { id: 'settings.atendimento.faqTopico', defaultMessage: 'Tópico' },
  faqPalavras: {
    id: 'settings.atendimento.faqPalavras',
    defaultMessage: 'Palavras-chave (separadas por vírgula)',
  },
  faqResposta: {
    id: 'settings.atendimento.faqResposta',
    defaultMessage: 'Resposta padrão',
  },
  addFaq: {
    id: 'settings.atendimento.addFaq',
    defaultMessage: '+ Adicionar FAQ',
  },
  editFaq: { id: 'settings.atendimento.editFaq', defaultMessage: 'Editar' },
  removeFaq: {
    id: 'settings.atendimento.removeFaq',
    defaultMessage: 'Remover',
  },
  saveBase: {
    id: 'settings.atendimento.saveBase',
    defaultMessage: 'Salvar base',
  },
  baseSaved: {
    id: 'settings.atendimento.baseSaved',
    defaultMessage: 'Base salva com sucesso.',
  },
  limiar: {
    id: 'settings.atendimento.limiar',
    defaultMessage: 'Limiar de corte (0–1)',
  },
  topK: {
    id: 'settings.atendimento.topK',
    defaultMessage: 'Máximo de FAQs por busca',
  },
  // classificar
  clienteNome: {
    id: 'settings.atendimento.clienteNome',
    defaultMessage: 'Nome do cliente',
  },
  clienteId: {
    id: 'settings.atendimento.clienteId',
    defaultMessage: 'ID do cliente',
  },
  clienteTelefone: {
    id: 'settings.atendimento.clienteTelefone',
    defaultMessage: 'Telefone',
  },
  mensagem: {
    id: 'settings.atendimento.mensagem',
    defaultMessage: 'Mensagem do cliente',
  },
  classificarBtn: {
    id: 'settings.atendimento.classificarBtn',
    defaultMessage: 'Classificar',
  },
  intencao: { id: 'settings.atendimento.intencao', defaultMessage: 'Intenção' },
  urgencia: { id: 'settings.atendimento.urgencia', defaultMessage: 'Urgência' },
  justificativa: {
    id: 'settings.atendimento.justificativa',
    defaultMessage: 'Justificativa',
  },
  resposta: {
    id: 'settings.atendimento.resposta',
    defaultMessage: 'Resposta sugerida',
  },
  naoCoberto: {
    id: 'settings.atendimento.naoCoberto',
    defaultMessage: 'Não coberto pela base — responder manualmente.',
  },
  trechos: {
    id: 'settings.atendimento.trechos',
    defaultMessage: 'FAQs encontradas',
  },
  transbordar: {
    id: 'settings.atendimento.transbordar',
    defaultMessage: 'Encaminhar para humano',
  },
  motivo: { id: 'settings.atendimento.motivo', defaultMessage: 'Motivo' },
  acao: { id: 'settings.atendimento.acao', defaultMessage: 'Ação sugerida' },
  gerarTicket: {
    id: 'settings.atendimento.gerarTicket',
    defaultMessage: 'Gerar ticket',
  },
  ticketGerado: {
    id: 'settings.atendimento.ticketGerado',
    defaultMessage: 'Ticket {id} gerado e salvo no histórico.',
  },
  semResultado: {
    id: 'settings.atendimento.semResultado',
    defaultMessage: 'Envie uma mensagem para classificar.',
  },
  // regras
  regrasIntro: {
    id: 'settings.atendimento.regrasIntro',
    defaultMessage:
      'Ligue ou desligue cada regra de transbordo. Elas são aplicadas nesta ordem.',
  },
  regraReclamacao: {
    id: 'settings.atendimento.regraReclamacao',
    defaultMessage: 'Reclamação crítica sempre vai para humano',
  },
  regraTermos: {
    id: 'settings.atendimento.regraTermos',
    defaultMessage: 'Termos críticos em mensagens urgentes forçam transbordo',
  },
  regraSemCobertura: {
    id: 'settings.atendimento.regraSemCobertura',
    defaultMessage: 'Sem cobertura na base força transbordo',
  },
  regraForaEscopo: {
    id: 'settings.atendimento.regraForaEscopo',
    defaultMessage: 'Fora de escopo com urgência alta/crítica força transbordo',
  },
  termosCriticos: {
    id: 'settings.atendimento.termosCriticos',
    defaultMessage: 'Termos críticos (um por linha)',
  },
  prazos: {
    id: 'settings.atendimento.prazos',
    defaultMessage: 'Prazos por urgência',
  },
  saveRegras: {
    id: 'settings.atendimento.saveRegras',
    defaultMessage: 'Salvar regras',
  },
  regrasSaved: {
    id: 'settings.atendimento.regrasSaved',
    defaultMessage: 'Regras salvas com sucesso.',
  },
  // histórico
  exportCsv: {
    id: 'settings.atendimento.exportCsv',
    defaultMessage: 'Exportar CSV',
  },
  clearHistory: {
    id: 'settings.atendimento.clearHistory',
    defaultMessage: 'Limpar histórico',
  },
  emptyHistory: {
    id: 'settings.atendimento.emptyHistory',
    defaultMessage: 'Nenhum ticket registrado ainda.',
  },
  aberto: { id: 'settings.atendimento.aberto', defaultMessage: 'ABERTO' },
  app: { id: 'settings.atendimento.app', defaultMessage: 'App' },
  // automático
  autoIntro: {
    id: 'settings.atendimento.autoIntro',
    defaultMessage:
      'Mensagens recebidas nos apps são classificadas automaticamente. Quando a base cobre o tema, a resposta fica pré-escrita na conversa — você só aperta Enter. Quando transborda, um ticket é gerado.',
  },
  autoLigado: {
    id: 'settings.atendimento.autoLigado',
    defaultMessage: 'Atendimento automático ligado',
  },
  autoDesligado: {
    id: 'settings.atendimento.autoDesligado',
    defaultMessage: 'Atendimento automático desligado',
  },
  autoVazio: {
    id: 'settings.atendimento.autoVazio',
    defaultMessage: 'Nenhuma mensagem capturada ainda.',
  },
  autoAguardando: {
    id: 'settings.atendimento.autoAguardando',
    defaultMessage:
      'Resposta pré-escrita — aperte Enter na conversa para enviar.',
  },
  autoTransbordo: {
    id: 'settings.atendimento.autoTransbordo',
    defaultMessage: 'Transbordado — ticket gerado, atenda manualmente.',
  },
  autoIgnorada: {
    id: 'settings.atendimento.autoIgnorada',
    defaultMessage: 'Recebida com automação desligada.',
  },
  autoRemetente: {
    id: 'settings.atendimento.autoRemetente',
    defaultMessage: 'De',
  },
  autoCopiar: {
    id: 'settings.atendimento.autoCopiar',
    defaultMessage: 'Copiar resposta',
  },
  autoDescartar: {
    id: 'settings.atendimento.autoDescartar',
    defaultMessage: 'Descartar',
  },
  autoLimpar: {
    id: 'settings.atendimento.autoLimpar',
    defaultMessage: 'Limpar fila',
  },
  autoCopiado: {
    id: 'settings.atendimento.autoCopiado',
    defaultMessage: 'Resposta copiada.',
  },
  // copiloto na bolha
  autoUsarRascunho: {
    id: 'settings.atendimento.autoUsarRascunho',
    defaultMessage: 'Usar rascunho',
  },
  autoRascunhoPronto: {
    id: 'settings.atendimento.autoRascunhoPronto',
    defaultMessage:
      'Rascunho pré-escrito na conversa — revise e aperte Enter para enviar.',
  },
  autoTransbordar: {
    id: 'settings.atendimento.autoTransbordar',
    defaultMessage: 'Transbordar',
  },
  autoCopilotoRotulo: {
    id: 'settings.atendimento.autoCopilotoRotulo',
    defaultMessage: 'Copiloto',
  },
  autoRascunhoRotulo: {
    id: 'settings.atendimento.autoRascunhoRotulo',
    defaultMessage: 'Rascunho',
  },
  copilotoTitulo: {
    id: 'settings.atendimento.copilotoTitulo',
    defaultMessage: 'Copiloto na bolha',
  },
  copilotoTexto: {
    id: 'settings.atendimento.copilotoTexto',
    defaultMessage:
      'Quando chega uma mensagem que a base de FAQ não cobre e você tem uma chave de IA conectada, o agente prepara um resumo e um rascunho de resposta na bolha. Você escolhe: usar o rascunho (só pré-escreve no campo — o envio continua no Enter), transbordar ou abrir a conversa.',
  },
  copilotoLigado: {
    id: 'settings.atendimento.copilotoLigado',
    defaultMessage: 'Copiloto ligado',
  },
  copilotoDesligado: {
    id: 'settings.atendimento.copilotoDesligado',
    defaultMessage: 'Copiloto desligado',
  },
  copilotoSemChave: {
    id: 'settings.atendimento.copilotoSemChave',
    defaultMessage:
      'Conecte sua chave em Configurações > Agente IA para o copiloto gerar rascunhos nas mensagens que transbordam.',
  },
  // respostas pré-configuradas
  resIntro: {
    id: 'settings.atendimento.resIntro',
    defaultMessage:
      'Respostas pré-configuradas: disparam sozinhas quando o cliente fala uma palavra-chave. Dá para mandar texto, imagem, áudio, menu com opções numeradas (condicional: cada opção leva a uma resposta diferente) e botões rápidos. Rodam antes do FAQ.',
  },
  resNova: {
    id: 'settings.atendimento.resNova',
    defaultMessage: '+ Nova resposta automática',
  },
  resVazia: {
    id: 'settings.atendimento.resVazia',
    defaultMessage: 'Nenhuma resposta pré-configurada ainda.',
  },
  resNome: {
    id: 'settings.atendimento.resNome',
    defaultMessage: 'Nome da resposta',
  },
  resGatilhos: {
    id: 'settings.atendimento.resGatilhos',
    defaultMessage: 'Palavras que disparam (separadas por vírgula)',
  },
  resGatilhosHint: {
    id: 'settings.atendimento.resGatilhosHint',
    defaultMessage:
      'A mensagem é comparada sem acento e sem maiúsculas. Ex.: "cancelar, cancelamento, desistir".',
  },
  resPassos: {
    id: 'settings.atendimento.resPassos',
    defaultMessage: 'Passos (ordem de envio)',
  },
  resTipo: {
    id: 'settings.atendimento.resTipo',
    defaultMessage: 'Tipo',
  },
  resTipoTexto: {
    id: 'settings.atendimento.resTipoTexto',
    defaultMessage: 'Texto',
  },
  resTipoImagem: {
    id: 'settings.atendimento.resTipoImagem',
    defaultMessage: 'Imagem',
  },
  resTipoAudio: {
    id: 'settings.atendimento.resTipoAudio',
    defaultMessage: 'Áudio',
  },
  resTipoMenu: {
    id: 'settings.atendimento.resTipoMenu',
    defaultMessage: 'Menu / botões',
  },
  resTexto: {
    id: 'settings.atendimento.resTexto',
    defaultMessage: 'Texto enviado',
  },
  resUrl: {
    id: 'settings.atendimento.resUrl',
    defaultMessage: 'URL da imagem ou áudio',
  },
  resLegenda: {
    id: 'settings.atendimento.resLegenda',
    defaultMessage: 'Legenda (opcional)',
  },
  resPergunta: {
    id: 'settings.atendimento.resPergunta',
    defaultMessage: 'Pergunta / cabeçalho do menu',
  },
  resOpcoes: {
    id: 'settings.atendimento.resOpcoes',
    defaultMessage: 'Opções',
  },
  resRotulo: {
    id: 'settings.atendimento.resRotulo',
    defaultMessage: 'Rótulo da opção',
  },
  resDestino: {
    id: 'settings.atendimento.resDestino',
    defaultMessage: 'O que enviar ao escolher',
  },
  resEncerrar: {
    id: 'settings.atendimento.resEncerrar',
    defaultMessage: 'Encerrar conversa',
  },
  resAddTexto: {
    id: 'settings.atendimento.resAddTexto',
    defaultMessage: '+ Texto',
  },
  resAddImagem: {
    id: 'settings.atendimento.resAddImagem',
    defaultMessage: '+ Imagem',
  },
  resAddAudio: {
    id: 'settings.atendimento.resAddAudio',
    defaultMessage: '+ Áudio',
  },
  resAddMenu: {
    id: 'settings.atendimento.resAddMenu',
    defaultMessage: '+ Menu',
  },
  resRemoverPasso: {
    id: 'settings.atendimento.resRemoverPasso',
    defaultMessage: 'Remover passo',
  },
  resAdicionarOpcao: {
    id: 'settings.atendimento.resAdicionarOpcao',
    defaultMessage: '+ Opção',
  },
  resSalvar: {
    id: 'settings.atendimento.resSalvar',
    defaultMessage: 'Salvar resposta',
  },
  resCancelar: {
    id: 'settings.atendimento.resCancelar',
    defaultMessage: 'Cancelar',
  },
  resExcluir: {
    id: 'settings.atendimento.resExcluir',
    defaultMessage: 'Excluir',
  },
  resAtiva: { id: 'settings.atendimento.resAtiva', defaultMessage: 'Ativa' },
  resInativa: {
    id: 'settings.atendimento.resInativa',
    defaultMessage: 'Inativa',
  },
  resSalva: {
    id: 'settings.atendimento.resSalva',
    defaultMessage: 'Resposta pré-configurada salva.',
  },
  resErroNome: {
    id: 'settings.atendimento.resErroNome',
    defaultMessage: 'Dê um nome para a resposta.',
  },
  resErroGatilho: {
    id: 'settings.atendimento.resErroGatilho',
    defaultMessage: 'Informe ao menos uma palavra que dispara a resposta.',
  },
  resErroPasso: {
    id: 'settings.atendimento.resErroPasso',
    defaultMessage:
      'Preencha o texto dos passos e a URL de imagem/áudio, ou adicione ao menos uma opção no menu.',
  },
  resPasso: {
    id: 'settings.atendimento.resPasso',
    defaultMessage: 'Passo',
  },
});

/** Resumo de um passo para a lista de respostas pré-configuradas. */
function resumoPasso(p: Passo): string {
  if (p.tipo === 'menu') {
    return `menu: ${p.texto || '…'} [${p.opcoes
      .map(o => o.rotulo || '…')
      .join(' | ')}]`;
  }
  if (p.tipo === 'imagem') return `imagem: ${p.url || '…'}`;
  if (p.tipo === 'audio') return `áudio: ${p.url || '…'}`;
  return p.texto || '…';
}

type Tab =
  | 'painel'
  | 'automatico'
  | 'classificar'
  | 'base'
  | 'regras'
  | 'historico';

const VAZIO_CLIENTE: ClienteAtendimento = {
  cliente_id: '',
  nome: '',
  telefone: '',
};

interface IProps {
  stores?: StoresProps['stores'];
}

/** Rótulos de exibição (não dependem do componente). */
const intencaoLabel = (v: string) => INTENCAO_LABELS[v] ?? v;
const urgenciaLabel = (v: string) => URGENCIA_LABELS[v] ?? v;

const AtendimentoDashboard = ({ stores }: IProps) => {
  const intl = useIntl();

  const servicos = (stores?.services?.all ?? []).filter(s => !s.isTodosService);
  const nomeApp = (id?: string) => {
    if (!id) return intl.formatMessage(messages.semAppTicket);
    const svc = servicos.find(s => s.id === id);
    return svc ? svc.name : id;
  };

  const [tab, setTab] = useState<Tab>('painel');
  const [servicoId, setServicoId] = useState<string>(''); // '' = todos os apps
  const escopo = servicoId || undefined;

  const [base, setBase] = useState<KnowledgeBase>(() => carregarBase());
  const [baseConfig, setBaseConfig] = useState<BaseConfig>(() =>
    carregarBaseConfig(),
  );
  const [transbordo, setTransbordo] = useState<TransbordoConfig>(() =>
    carregarTransbordo(),
  );
  const [tickets, setTickets] = useState<Ticket[]>(() => carregarTickets());

  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // edição de FAQ
  const [editando, setEditando] = useState<Faq | null>(null);

  // classificação
  const [mensagem, setMensagem] = useState('');
  const [cliente, setCliente] = useState<ClienteAtendimento>(VAZIO_CLIENTE);
  const [resultado, setResultado] = useState<ResultadoAtendimento | null>(null);

  // respostas pré-configuradas (texto/imagem/áudio/menu)
  const [fluxos, setFluxos] = useState<FluxoResposta[]>([]);
  const [editandoResposta, setEditandoResposta] =
    useState<FluxoResposta | null>(null);

  // Garante que o status de conexão do Agente IA esteja carregado aqui.
  useEffect(() => {
    agenteStore.iniciar();
  }, []);

  // Recarrega a configuração do escopo selecionado (por app)
  useEffect(() => {
    setBase(carregarBase(escopo));
    setBaseConfig(carregarBaseConfig(escopo));
    setTransbordo(carregarTransbordo(escopo));
    setResultado(null);
    setEditando(null);
    setErro(null);
    setAviso(null);
    setFluxos(respostasStore.listar(escopo ?? ''));
    setEditandoResposta(null);
  }, [escopo]);

  const novoFaq = (): Faq => ({
    id: `faq_${Date.now().toString(36)}`,
    topico: '',
    palavras_chave: [],
    resposta_padrao: '',
  });

  const salvarBaseAtual = () => {
    try {
      const salva = salvarBase(base, escopo);
      setBase(salva);
      setErro(null);
      setAviso(intl.formatMessage(messages.baseSaved));
    } catch (error) {
      setAviso(null);
      setErro(error instanceof BaseInvalida ? error.message : String(error));
    }
  };

  const salvarRegras = () => {
    salvarTransbordo(transbordo, escopo);
    salvarBaseConfig(baseConfig, escopo);
    setErro(null);
    setAviso(intl.formatMessage(messages.regrasSaved));
  };

  const classificar = () => {
    setAviso(null);
    setErro(null);
    if (!mensagem.trim()) {
      setResultado(null);
      setErro(intl.formatMessage(messages.semResultado));
      return;
    }
    setResultado(processarAtendimento({ mensagem, cliente, servico: escopo }));
  };

  const gerarTicketAtual = () => {
    if (!resultado) return;
    const ticket = gerarTicket(resultado, {
      mensagem,
      cliente,
      servico: escopo,
    });
    setTickets(carregarTickets());
    setAviso(
      intl.formatMessage(messages.ticketGerado, { id: ticket.ticket_id }),
    );
  };

  // Tickets do escopo atual ("" = todos)
  const ticketsVisiveis = servicoId
    ? tickets.filter(t => t.servico === servicoId)
    : tickets;

  // ---- respostas pré-configuradas (texto/imagem/áudio/menu) ----

  const recarregarRespostas = () =>
    setFluxos(respostasStore.listar(escopo ?? ''));

  const editarPasso = (idx: number, mudanca: Partial<Passo>) => {
    if (!editandoResposta) return;
    setEditandoResposta({
      ...editandoResposta,
      passos: editandoResposta.passos.map((p, i) =>
        i === idx ? { ...p, ...mudanca } : p,
      ),
    });
  };

  const addPasso = (tipo: TipoPasso) => {
    if (!editandoResposta) return;
    setEditandoResposta({
      ...editandoResposta,
      passos: [...editandoResposta.passos, passoVazio(tipo)],
    });
  };

  const removerPasso = (idx: number) => {
    if (!editandoResposta || editandoResposta.passos.length <= 1) return;
    setEditandoResposta({
      ...editandoResposta,
      passos: editandoResposta.passos
        .filter((_, i) => i !== idx)
        .map(p =>
          p.tipo === 'menu'
            ? {
                ...p,
                opcoes: p.opcoes.map(o => ({
                  ...o,
                  proximo:
                    o.proximo === null || o.proximo === undefined
                      ? null
                      : o.proximo === idx
                        ? null
                        : o.proximo > idx
                          ? o.proximo - 1
                          : o.proximo,
                })),
              }
            : p,
        ),
    });
  };

  const editarOpcao = (
    idxPasso: number,
    idxOp: number,
    mudanca: Partial<{ rotulo: string; proximo: number | null }>,
  ) => {
    if (!editandoResposta) return;
    setEditandoResposta({
      ...editandoResposta,
      passos: editandoResposta.passos.map((p, i) =>
        i === idxPasso
          ? {
              ...p,
              opcoes: p.opcoes.map((o, j) =>
                j === idxOp ? { ...o, ...mudanca } : o,
              ),
            }
          : p,
      ),
    });
  };

  const addOpcao = (idxPasso: number) => {
    if (!editandoResposta) return;
    setEditandoResposta({
      ...editandoResposta,
      passos: editandoResposta.passos.map((p, i) =>
        i === idxPasso ? { ...p, opcoes: [...p.opcoes, novaOpcao()] } : p,
      ),
    });
  };

  const removerOpcao = (idxPasso: number, idxOp: number) => {
    if (!editandoResposta) return;
    setEditandoResposta({
      ...editandoResposta,
      passos: editandoResposta.passos.map((p, i) =>
        i === idxPasso
          ? { ...p, opcoes: p.opcoes.filter((_, j) => j !== idxOp) }
          : p,
      ),
    });
  };

  const salvarResposta = () => {
    if (!editandoResposta) return;
    if (!editandoResposta.nome.trim()) {
      setErro(intl.formatMessage(messages.resErroNome));
      return;
    }
    if (!editandoResposta.gatilhos.some(g => g.trim())) {
      setErro(intl.formatMessage(messages.resErroGatilho));
      return;
    }
    const passoInvalido = editandoResposta.passos.some(p => {
      if (p.tipo === 'texto') return !p.texto.trim();
      if (p.tipo === 'imagem' || p.tipo === 'audio') return !p.url.trim();
      return p.opcoes.length === 0 || p.opcoes.some(o => !o.rotulo.trim());
    });
    if (passoInvalido) {
      setErro(intl.formatMessage(messages.resErroPasso));
      return;
    }

    respostasStore.salvar({
      ...editandoResposta,
      gatilhos: editandoResposta.gatilhos.map(g => g.trim()).filter(Boolean),
    });
    setEditandoResposta(null);
    recarregarRespostas();
    setErro(null);
    setAviso(intl.formatMessage(messages.resSalva));
  };

  const alternarFluxo = (fluxo: FluxoResposta) => {
    respostasStore.salvar({ ...fluxo, ativo: !fluxo.ativo });
    recarregarRespostas();
  };

  const excluirFluxo = (fluxo: FluxoResposta) => {
    respostasStore.remover(fluxo.id);
    recarregarRespostas();
    if (editandoResposta?.id === fluxo.id) setEditandoResposta(null);
  };

  const exportar = () => {
    const csv = exportarCsv(ticketsVisiveis);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'atendimentos.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Estatísticas por app para o painel
  const statsPorApp = servicos.map(svc => {
    const doApp = tickets.filter(t => t.servico === svc.id);
    const contagens = new Map<string, number>();
    for (const t of doApp) {
      contagens.set(
        t.classificacao.intencao,
        (contagens.get(t.classificacao.intencao) ?? 0) + 1,
      );
    }
    let maisFrequente = '';
    let maior = 0;
    for (const [k, v] of contagens) {
      if (v > maior) {
        maisFrequente = k;
        maior = v;
      }
    }
    return {
      id: svc.id,
      nome: svc.name,
      icon: svc.icon,
      total: doApp.length,
      transbordados: doApp.filter(t => t.motivo_transbordo).length,
      automaticos: doApp.filter(t => !t.motivo_transbordo).length,
      intencao: maisFrequente,
      ultimo: doApp[0]?.criado_em ?? '',
    };
  });

  const tabBtn = (id: Tab, label: string) => (
    <button
      type="button"
      className={`atendimento__tab${tab === id ? ' is-active' : ''}`}
      onClick={() => {
        setTab(id);
        setErro(null);
        setAviso(null);
      }}
    >
      {label}
    </button>
  );

  const seletorApp = (
    <div className="atendimento__apps">
      <span className="atendimento__apps-label">
        {intl.formatMessage(messages.selecionarApp)}:
      </span>
      <button
        type="button"
        className={`atendimento__app${servicoId === '' ? ' is-active' : ''}`}
        onClick={() => setServicoId('')}
      >
        {intl.formatMessage(messages.todosApps)}
      </button>
      {servicos.map(svc => (
        <button
          key={svc.id}
          type="button"
          className={`atendimento__app${servicoId === svc.id ? ' is-active' : ''}`}
          onClick={() => setServicoId(svc.id)}
        >
          {svc.icon && (
            <img src={svc.icon} alt="" className="atendimento__app-icon" />
          )}
          {svc.name}
        </button>
      ))}
    </div>
  );

  return (
    <div className="settings__main">
      <div className="settings__header">
        <span className="settings__header-item">
          {intl.formatMessage(messages.headline)}
        </span>
      </div>
      <div className="settings__body">
        <p className="settings__message">
          {intl.formatMessage(messages.intro)}
        </p>

        {seletorApp}

        <div className="atendimento__tabs">
          {tabBtn('painel', intl.formatMessage(messages.tabPainel))}
          {tabBtn('automatico', intl.formatMessage(messages.tabAutomatico))}
          {tabBtn('classificar', intl.formatMessage(messages.tabClassificar))}
          {tabBtn('base', intl.formatMessage(messages.tabBase))}
          {tabBtn('regras', intl.formatMessage(messages.tabRegras))}
          {tabBtn('historico', intl.formatMessage(messages.tabHistorico))}
        </div>

        {erro && <div className="atendimento__erro">{erro}</div>}
        {aviso && <div className="atendimento__aviso">{aviso}</div>}

        {tab === 'automatico' && (
          <div className="atendimento__card">
            <p className="settings__message">
              {intl.formatMessage(messages.autoIntro)}
            </p>

            <div className="atendimento__acoes">
              <button
                type="button"
                className={`franz-form__button${
                  atendimentoInbox.autoAtivo
                    ? ''
                    : ' franz-form__button--secondary'
                }`}
                onClick={() =>
                  atendimentoInbox.setAutoAtivo(!atendimentoInbox.autoAtivo)
                }
              >
                {atendimentoInbox.autoAtivo
                  ? intl.formatMessage(messages.autoLigado)
                  : intl.formatMessage(messages.autoDesligado)}
              </button>
              <button
                type="button"
                className="franz-form__button franz-form__button--secondary"
                onClick={() => {
                  atendimentoInbox.limpar();
                  setAviso(null);
                }}
                disabled={atendimentoInbox.mensagens.length === 0}
              >
                {intl.formatMessage(messages.autoLimpar)}
              </button>
            </div>

            <div className="atendimento__copiloto">
              <div className="atendimento__copiloto-topo">
                <strong>{intl.formatMessage(messages.copilotoTitulo)}</strong>
                <button
                  type="button"
                  className={`franz-form__button${
                    atendimentoInbox.copilotoAtivo
                      ? ''
                      : ' franz-form__button--secondary'
                  }`}
                  onClick={() =>
                    atendimentoInbox.setCopilotoAtivo(
                      !atendimentoInbox.copilotoAtivo,
                    )
                  }
                >
                  {atendimentoInbox.copilotoAtivo
                    ? intl.formatMessage(messages.copilotoLigado)
                    : intl.formatMessage(messages.copilotoDesligado)}
                </button>
              </div>
              <p className="settings__message">
                {intl.formatMessage(messages.copilotoTexto)}
              </p>
              {atendimentoInbox.copilotoAtivo && !agenteStore.conectado && (
                <p className="atendimento__faq-palavras">
                  {intl.formatMessage(messages.copilotoSemChave)}
                </p>
              )}
            </div>

            {atendimentoInbox.mensagens.length === 0 && (
              <p className="settings__message">
                {intl.formatMessage(messages.autoVazio)}
              </p>
            )}

            <ul className="atendimento__tickets">
              {atendimentoInbox.mensagens
                .filter(m => !escopo || m.servico === escopo)
                .map(m => (
                  <li key={m.id} className="atendimento__ticket">
                    <div className="atendimento__ticket-head">
                      <strong>
                        {intl.formatMessage(messages.autoRemetente)}:{' '}
                        {m.remetente ||
                          intl.formatMessage(messages.semAppTicket)}
                      </strong>
                      <span className="atendimento__faq-id">
                        {nomeApp(m.servico)}
                      </span>
                      <span
                        className={`atendimento__badge ${
                          m.status === 'TRANSBORDADO'
                            ? 'atendimento__badge--transbordo'
                            : m.status === 'RESPONDIDO'
                              ? 'atendimento__badge--ok'
                              : 'atendimento__badge--fora_de_escopo'
                        }`}
                      >
                        {m.status === 'TRANSBORDADO'
                          ? intl.formatMessage(messages.autoTransbordo)
                          : m.status === 'RESPONDIDO'
                            ? intl.formatMessage(messages.autoAguardando)
                            : intl.formatMessage(messages.autoIgnorada)}
                      </span>
                      <span className="atendimento__faq-id">
                        {m.recebidoEm}
                      </span>
                    </div>

                    <p className="settings__message">{m.texto}</p>

                    {m.respostaEnviada && (
                      <p className="atendimento__faq-palavras">
                        <strong>
                          {intl.formatMessage(messages.resposta)}:
                        </strong>{' '}
                        {m.respostaEnviada}
                      </p>
                    )}

                    {m.resumo && (
                      <p className="atendimento__faq-palavras">
                        <strong>
                          {intl.formatMessage(messages.autoCopilotoRotulo)}:
                        </strong>{' '}
                        {m.resumo}
                      </p>
                    )}

                    {m.rascunho && m.rascunho !== m.respostaEnviada && (
                      <p className="atendimento__faq-palavras">
                        <strong>
                          {intl.formatMessage(messages.autoRascunhoRotulo)}:
                        </strong>{' '}
                        {m.rascunho}
                      </p>
                    )}

                    <div className="atendimento__acoes">
                      {atendimentoInbox.rascunhoDe(m.id) && (
                        <button
                          type="button"
                          className="franz-form__button"
                          onClick={() => {
                            if (atendimentoInbox.usarRascunho(m.id)) {
                              setAviso(
                                intl.formatMessage(messages.autoRascunhoPronto),
                              );
                            }
                          }}
                        >
                          {intl.formatMessage(messages.autoUsarRascunho)}
                        </button>
                      )}
                      {m.status !== 'TRANSBORDADO' && (
                        <button
                          type="button"
                          className="franz-form__button franz-form__button--secondary"
                          onClick={() => atendimentoInbox.transbordar(m.id)}
                        >
                          {intl.formatMessage(messages.autoTransbordar)}
                        </button>
                      )}
                      {m.respostaEnviada && (
                        <button
                          type="button"
                          className="franz-form__button franz-form__button--secondary"
                          onClick={() => {
                            navigator.clipboard
                              ?.writeText(m.respostaEnviada ?? '')
                              .then(() =>
                                setAviso(
                                  intl.formatMessage(messages.autoCopiado),
                                ),
                              )
                              .catch(() => setErro('Clipboard indisponível'));
                          }}
                        >
                          {intl.formatMessage(messages.autoCopiar)}
                        </button>
                      )}
                      <button
                        type="button"
                        className="franz-form__button franz-form__button--secondary"
                        onClick={() => atendimentoInbox.descartar(m.id)}
                      >
                        {intl.formatMessage(messages.autoDescartar)}
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
          </div>
        )}

        {tab === 'automatico' && editandoResposta && (
          <div className="atendimento__card">
            <p className="settings__message">
              {intl.formatMessage(messages.resIntro)}
            </p>

            <label className="franz-form__field" htmlFor="res-nome">
              <span className="franz-form__label">
                {intl.formatMessage(messages.resNome)}
              </span>
              <input
                id="res-nome"
                className="franz-form__input"
                value={editandoResposta.nome}
                onChange={e =>
                  setEditandoResposta({
                    ...editandoResposta,
                    nome: e.target.value,
                  })
                }
              />
            </label>

            <label className="franz-form__field" htmlFor="res-gatilhos">
              <span className="franz-form__label">
                {intl.formatMessage(messages.resGatilhos)}
              </span>
              <input
                id="res-gatilhos"
                className="franz-form__input"
                value={editandoResposta.gatilhos.join(', ')}
                onChange={e =>
                  setEditandoResposta({
                    ...editandoResposta,
                    gatilhos: e.target.value.split(',').map(g => g.trim()),
                  })
                }
              />
            </label>
            <p className="atendimento__faq-palavras">
              {intl.formatMessage(messages.resGatilhosHint)}
            </p>

            <h4 className="atendimento__subtitulo">
              {intl.formatMessage(messages.resPassos)}
            </h4>

            {editandoResposta.passos.map((passo, idx) => (
              <div key={passo.id} className="atendimento__passo">
                <div className="atendimento__passo-head">
                  <strong>
                    {intl.formatMessage(messages.resPasso)} {idx + 1}
                  </strong>
                  <select
                    aria-label={intl.formatMessage(messages.resTipo)}
                    className="franz-form__input atendimento__passo-tipo"
                    value={passo.tipo}
                    onChange={e =>
                      editarPasso(idx, {
                        tipo: e.target.value as TipoPasso,
                        opcoes:
                          e.target.value === 'menu' && passo.opcoes.length === 0
                            ? [novaOpcao()]
                            : passo.opcoes,
                      })
                    }
                  >
                    <option value="texto">
                      {intl.formatMessage(messages.resTipoTexto)}
                    </option>
                    <option value="imagem">
                      {intl.formatMessage(messages.resTipoImagem)}
                    </option>
                    <option value="audio">
                      {intl.formatMessage(messages.resTipoAudio)}
                    </option>
                    <option value="menu">
                      {intl.formatMessage(messages.resTipoMenu)}
                    </option>
                  </select>
                  <button
                    type="button"
                    className="franz-form__button franz-form__button--secondary"
                    onClick={() => removerPasso(idx)}
                    disabled={editandoResposta.passos.length <= 1}
                  >
                    {intl.formatMessage(messages.resRemoverPasso)}
                  </button>
                </div>

                {passo.tipo === 'menu' && (
                  <>
                    <label
                      className="franz-form__field"
                      htmlFor={`res-pergunta-${passo.id}`}
                    >
                      <span className="franz-form__label">
                        {intl.formatMessage(messages.resPergunta)}
                      </span>
                      <textarea
                        id={`res-pergunta-${passo.id}`}
                        className="franz-form__input"
                        rows={2}
                        value={passo.texto}
                        onChange={e =>
                          editarPasso(idx, { texto: e.target.value })
                        }
                      />
                    </label>
                    <span className="franz-form__label">
                      {intl.formatMessage(messages.resOpcoes)}
                    </span>
                    {passo.opcoes.map((op, j) => (
                      <div key={op.id} className="atendimento__opcao">
                        <input
                          aria-label={intl.formatMessage(messages.resRotulo)}
                          className="franz-form__input"
                          placeholder={intl.formatMessage(messages.resRotulo)}
                          value={op.rotulo}
                          onChange={e =>
                            editarOpcao(idx, j, { rotulo: e.target.value })
                          }
                        />
                        <select
                          aria-label={intl.formatMessage(messages.resDestino)}
                          className="franz-form__input"
                          value={op.proximo === null ? '' : String(op.proximo)}
                          onChange={e =>
                            editarOpcao(idx, j, {
                              proximo:
                                e.target.value === ''
                                  ? null
                                  : Number(e.target.value),
                            })
                          }
                        >
                          <option value="">
                            {intl.formatMessage(messages.resEncerrar)}
                          </option>
                          {editandoResposta.passos.map((p2, i2) => (
                            <option key={p2.id} value={String(i2)}>
                              {`${intl.formatMessage(messages.resPasso)} ${i2 + 1} — ${resumoPasso(p2).slice(0, 32)}`}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="franz-form__button franz-form__button--secondary"
                          onClick={() => removerOpcao(idx, j)}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="franz-form__button franz-form__button--secondary"
                      onClick={() => addOpcao(idx)}
                    >
                      {intl.formatMessage(messages.resAdicionarOpcao)}
                    </button>
                  </>
                )}

                {passo.tipo === 'texto' && (
                  <label
                    className="franz-form__field"
                    htmlFor={`res-texto-${passo.id}`}
                  >
                    <span className="franz-form__label">
                      {intl.formatMessage(messages.resTexto)}
                    </span>
                    <textarea
                      id={`res-texto-${passo.id}`}
                      className="franz-form__input"
                      rows={3}
                      value={passo.texto}
                      onChange={e =>
                        editarPasso(idx, { texto: e.target.value })
                      }
                    />
                  </label>
                )}

                {(passo.tipo === 'imagem' || passo.tipo === 'audio') && (
                  <>
                    <label
                      className="franz-form__field"
                      htmlFor={`res-url-${passo.id}`}
                    >
                      <span className="franz-form__label">
                        {intl.formatMessage(messages.resUrl)}
                      </span>
                      <input
                        id={`res-url-${passo.id}`}
                        className="franz-form__input"
                        placeholder="https://…"
                        value={passo.url}
                        onChange={e =>
                          editarPasso(idx, { url: e.target.value })
                        }
                      />
                    </label>
                    <label
                      className="franz-form__field"
                      htmlFor={`res-legenda-${passo.id}`}
                    >
                      <span className="franz-form__label">
                        {intl.formatMessage(messages.resLegenda)}
                      </span>
                      <input
                        id={`res-legenda-${passo.id}`}
                        className="franz-form__input"
                        value={passo.legenda}
                        onChange={e =>
                          editarPasso(idx, { legenda: e.target.value })
                        }
                      />
                    </label>
                  </>
                )}
              </div>
            ))}

            <div className="atendimento__acoes">
              <button
                type="button"
                className="franz-form__button franz-form__button--secondary"
                onClick={() => addPasso('texto')}
              >
                {intl.formatMessage(messages.resAddTexto)}
              </button>
              <button
                type="button"
                className="franz-form__button franz-form__button--secondary"
                onClick={() => addPasso('imagem')}
              >
                {intl.formatMessage(messages.resAddImagem)}
              </button>
              <button
                type="button"
                className="franz-form__button franz-form__button--secondary"
                onClick={() => addPasso('audio')}
              >
                {intl.formatMessage(messages.resAddAudio)}
              </button>
              <button
                type="button"
                className="franz-form__button franz-form__button--secondary"
                onClick={() => addPasso('menu')}
              >
                {intl.formatMessage(messages.resAddMenu)}
              </button>
            </div>

            <div className="atendimento__acoes">
              <button
                type="button"
                className="franz-form__button"
                onClick={salvarResposta}
              >
                {intl.formatMessage(messages.resSalvar)}
              </button>
              <button
                type="button"
                className="franz-form__button franz-form__button--secondary"
                onClick={() => {
                  setEditandoResposta(null);
                  setErro(null);
                }}
              >
                {intl.formatMessage(messages.resCancelar)}
              </button>
            </div>
          </div>
        )}

        {tab === 'automatico' && !editandoResposta && (
          <div className="atendimento__card">
            <p className="settings__message">
              {intl.formatMessage(messages.resIntro)}
            </p>

            <div className="atendimento__acoes">
              <button
                type="button"
                className="franz-form__button"
                onClick={() => setEditandoResposta(fluxoVazio(escopo ?? ''))}
              >
                {intl.formatMessage(messages.resNova)}
              </button>
            </div>

            {fluxos.length === 0 && (
              <p className="settings__message">
                {intl.formatMessage(messages.resVazia)}
              </p>
            )}

            <ul className="atendimento__tickets">
              {fluxos.map(fluxo => (
                <li key={fluxo.id} className="atendimento__ticket">
                  <div className="atendimento__ticket-head">
                    <strong>{fluxo.nome}</strong>
                    <span className="atendimento__faq-id">
                      {fluxo.gatilhos.join(', ')}
                    </span>
                    <span
                      className={`atendimento__badge ${
                        fluxo.ativo
                          ? 'atendimento__badge--ok'
                          : 'atendimento__badge--fora_de_escopo'
                      }`}
                    >
                      {fluxo.ativo
                        ? intl.formatMessage(messages.resAtiva)
                        : intl.formatMessage(messages.resInativa)}
                    </span>
                    <span className="atendimento__faq-id">
                      {fluxo.passos.length}
                    </span>
                  </div>

                  <p className="atendimento__faq-palavras">
                    {fluxo.passos.map(p => resumoPasso(p)).join('  →  ')}
                  </p>

                  <div className="atendimento__acoes">
                    <button
                      type="button"
                      className="franz-form__button franz-form__button--secondary"
                      onClick={() => alternarFluxo(fluxo)}
                    >
                      {fluxo.ativo
                        ? intl.formatMessage(messages.resInativa)
                        : intl.formatMessage(messages.resAtiva)}
                    </button>
                    <button
                      type="button"
                      className="franz-form__button franz-form__button--secondary"
                      onClick={() => setEditandoResposta(fluxo)}
                    >
                      {intl.formatMessage(messages.editFaq)}
                    </button>
                    <button
                      type="button"
                      className="franz-form__button franz-form__button--secondary"
                      onClick={() => excluirFluxo(fluxo)}
                    >
                      {intl.formatMessage(messages.resExcluir)}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {tab === 'painel' && (
          <div className="atendimento__card">
            <p className="settings__message">
              <strong>{intl.formatMessage(messages.statsIntro)}</strong>
            </p>
            {servicos.length === 0 && (
              <p className="settings__message">
                {intl.formatMessage(messages.nenhumApp)}
              </p>
            )}
            <div className="atendimento__stats">
              {statsPorApp.map(s => (
                <div key={s.id} className="atendimento__stat">
                  <div className="atendimento__stat-head">
                    {s.icon && (
                      <img
                        src={s.icon}
                        alt=""
                        className="atendimento__app-icon"
                      />
                    )}
                    <strong>{s.nome}</strong>
                  </div>
                  <dl className="atendimento__stat-grid">
                    <dt>{intl.formatMessage(messages.statTickets)}</dt>
                    <dd>{s.total}</dd>
                    <dt>{intl.formatMessage(messages.statTransbordados)}</dt>
                    <dd>{s.transbordados}</dd>
                    <dt>{intl.formatMessage(messages.statAuto)}</dt>
                    <dd>{s.automaticos}</dd>
                    <dt>{intl.formatMessage(messages.statIntencao)}</dt>
                    <dd>{s.intencao ? intencaoLabel(s.intencao) : '—'}</dd>
                    <dt>{intl.formatMessage(messages.statUltimo)}</dt>
                    <dd>
                      {s.ultimo
                        ? s.ultimo.replace('T', ' ').replace('Z', '')
                        : '—'}
                    </dd>
                  </dl>
                  <button
                    type="button"
                    className="franz-form__button franz-form__button--secondary"
                    onClick={() => {
                      setServicoId(s.id);
                      setTab('classificar');
                    }}
                  >
                    {intl.formatMessage(messages.tabClassificar)}
                  </button>
                </div>
              ))}
            </div>
            {servicos.length > 0 && (
              <p className="settings__message">
                {intl.formatMessage(messages.statTickets)}: {tickets.length}
              </p>
            )}
          </div>
        )}

        {tab === 'classificar' && (
          <div className="atendimento__card">
            <div className="atendimento__grid">
              <label htmlFor="atlbl1" className="franz-form__field">
                <span className="franz-form__label">
                  {intl.formatMessage(messages.clienteNome)}
                </span>
                <input
                  id="atlbl1"
                  className="franz-form__input"
                  value={cliente.nome}
                  onChange={e =>
                    setCliente({ ...cliente, nome: e.target.value })
                  }
                />
              </label>
              <label htmlFor="atlbl2" className="franz-form__field">
                <span className="franz-form__label">
                  {intl.formatMessage(messages.clienteId)}
                </span>
                <input
                  id="atlbl2"
                  className="franz-form__input"
                  value={cliente.cliente_id}
                  onChange={e =>
                    setCliente({ ...cliente, cliente_id: e.target.value })
                  }
                />
              </label>
              <label htmlFor="atlbl3" className="franz-form__field">
                <span className="franz-form__label">
                  {intl.formatMessage(messages.clienteTelefone)}
                </span>
                <input
                  id="atlbl3"
                  className="franz-form__input"
                  value={cliente.telefone}
                  onChange={e =>
                    setCliente({ ...cliente, telefone: e.target.value })
                  }
                />
              </label>
            </div>

            <label htmlFor="atlbl4" className="franz-form__field">
              <span className="franz-form__label">
                {intl.formatMessage(messages.mensagem)}
              </span>
              <textarea
                id="atlbl4"
                className="franz-form__input atendimento__textarea"
                rows={4}
                value={mensagem}
                onChange={e => setMensagem(e.target.value)}
              />
            </label>

            <div className="atendimento__acoes">
              <button
                type="button"
                className="franz-form__button"
                onClick={classificar}
              >
                {intl.formatMessage(messages.classificarBtn)}
              </button>
              <span className="atendimento__escopo">
                {intl.formatMessage(messages.app)}:{' '}
                {servicoId
                  ? nomeApp(servicoId)
                  : intl.formatMessage(messages.todosApps)}
              </span>
            </div>

            {!resultado && (
              <p className="settings__message">
                {intl.formatMessage(messages.semResultado)}
              </p>
            )}

            {resultado && (
              <div className="atendimento__resultado">
                <div className="atendimento__badges">
                  <span
                    className={`atendimento__badge atendimento__badge--${resultado.classificacao.intencao}`}
                  >
                    {intl.formatMessage(messages.intencao)}:{' '}
                    {intencaoLabel(resultado.classificacao.intencao)}
                  </span>
                  <span
                    className={`atendimento__badge atendimento__badge--urgencia-${resultado.classificacao.urgencia}`}
                  >
                    {intl.formatMessage(messages.urgencia)}:{' '}
                    {urgenciaLabel(resultado.classificacao.urgencia)}
                  </span>
                  <span
                    className={`atendimento__badge ${
                      resultado.transbordo
                        ? 'atendimento__badge--transbordo'
                        : 'atendimento__badge--ok'
                    }`}
                  >
                    {resultado.status}
                  </span>
                </div>

                <p className="settings__message">
                  <strong>{intl.formatMessage(messages.justificativa)}:</strong>{' '}
                  {resultado.classificacao.justificativa}
                </p>

                {resultado.trechos.length > 0 && (
                  <>
                    <p className="settings__message">
                      <strong>{intl.formatMessage(messages.trechos)}:</strong>
                    </p>
                    <ul className="atendimento__lista">
                      {resultado.trechos.map(t => (
                        <li key={t.id}>
                          <span className="atendimento__score">{t.score}</span>{' '}
                          {t.topico}
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                <p className="settings__message">
                  <strong>{intl.formatMessage(messages.resposta)}:</strong>{' '}
                  {resultado.resposta.includes('NAO_COBERTO')
                    ? intl.formatMessage(messages.naoCoberto)
                    : resultado.resposta}
                </p>

                {resultado.transbordo && (
                  <div className="atendimento__transbordo">
                    <p className="settings__message">
                      <strong>
                        {intl.formatMessage(messages.transbordar)}
                      </strong>
                      <br />
                      {intl.formatMessage(messages.motivo)}:{' '}
                      {resultado.motivo_transbordo}
                      <br />
                      {intl.formatMessage(messages.acao)}:{' '}
                      {resultado.acao_sugerida}
                    </p>
                    <button
                      type="button"
                      className="franz-form__button"
                      onClick={gerarTicketAtual}
                    >
                      {intl.formatMessage(messages.gerarTicket)}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'base' && (
          <div className="atendimento__card">
            <p className="settings__message">
              {intl.formatMessage(messages.app)}:{' '}
              <strong>
                {servicoId
                  ? nomeApp(servicoId)
                  : intl.formatMessage(messages.todosApps)}
              </strong>
            </p>
            <label htmlFor="atlbl5" className="franz-form__field">
              <span className="franz-form__label">
                {intl.formatMessage(messages.empresa)}
              </span>
              <input
                id="atlbl5"
                className="franz-form__input"
                value={base.empresa}
                onChange={e => setBase({ ...base, empresa: e.target.value })}
              />
            </label>

            <div className="atendimento__grid">
              <label htmlFor="atlbl6" className="franz-form__field">
                <span className="franz-form__label">
                  {intl.formatMessage(messages.limiar)}
                </span>
                <input
                  id="atlbl6"
                  className="franz-form__input"
                  type="number"
                  min={0}
                  max={1}
                  step={0.05}
                  value={baseConfig.limiar}
                  onChange={e =>
                    setBaseConfig({
                      ...baseConfig,
                      limiar: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label htmlFor="atlbl7" className="franz-form__field">
                <span className="franz-form__label">
                  {intl.formatMessage(messages.topK)}
                </span>
                <input
                  id="atlbl7"
                  className="franz-form__input"
                  type="number"
                  min={1}
                  max={10}
                  value={baseConfig.top_k}
                  onChange={e =>
                    setBaseConfig({
                      ...baseConfig,
                      top_k: Number(e.target.value),
                    })
                  }
                />
              </label>
            </div>

            <ul className="atendimento__faqs">
              {base.faqs.map(faq => (
                <li key={faq.id} className="atendimento__faq">
                  <div className="atendimento__faq-head">
                    <strong>{faq.topico}</strong>
                    <span className="atendimento__faq-id">{faq.id}</span>
                    <span className="atendimento__faq-acoes">
                      <button
                        type="button"
                        className="franz-form__button franz-form__button--secondary"
                        onClick={() =>
                          setEditando(editando?.id === faq.id ? null : faq)
                        }
                      >
                        {intl.formatMessage(messages.editFaq)}
                      </button>
                      <button
                        type="button"
                        className="franz-form__button franz-form__button--secondary"
                        onClick={() =>
                          setBase({
                            ...base,
                            faqs: base.faqs.filter(f => f.id !== faq.id),
                          })
                        }
                      >
                        {intl.formatMessage(messages.removeFaq)}
                      </button>
                    </span>
                  </div>
                  <p className="atendimento__faq-palavras">
                    {faq.palavras_chave.join(', ')}
                  </p>
                  {editando?.id === faq.id && (
                    <div className="atendimento__faq-form">
                      <label htmlFor="atlbl8" className="franz-form__field">
                        <span className="franz-form__label">
                          {intl.formatMessage(messages.faqId)}
                        </span>
                        <input
                          id="atlbl8"
                          className="franz-form__input"
                          value={editando.id}
                          onChange={e =>
                            setEditando({ ...editando, id: e.target.value })
                          }
                        />
                      </label>
                      <label htmlFor="atlbl9" className="franz-form__field">
                        <span className="franz-form__label">
                          {intl.formatMessage(messages.faqTopico)}
                        </span>
                        <input
                          id="atlbl9"
                          className="franz-form__input"
                          value={editando.topico}
                          onChange={e =>
                            setEditando({ ...editando, topico: e.target.value })
                          }
                        />
                      </label>
                      <label htmlFor="atlbl10" className="franz-form__field">
                        <span className="franz-form__label">
                          {intl.formatMessage(messages.faqPalavras)}
                        </span>
                        <input
                          id="atlbl10"
                          className="franz-form__input"
                          value={editando.palavras_chave.join(', ')}
                          onChange={e =>
                            setEditando({
                              ...editando,
                              palavras_chave: e.target.value
                                .split(',')
                                .map(p => p.trim())
                                .filter(Boolean),
                            })
                          }
                        />
                      </label>
                      <label htmlFor="atlbl11" className="franz-form__field">
                        <span className="franz-form__label">
                          {intl.formatMessage(messages.faqResposta)}
                        </span>
                        <textarea
                          id="atlbl11"
                          className="franz-form__input atendimento__textarea"
                          rows={4}
                          value={editando.resposta_padrao}
                          onChange={e =>
                            setEditando({
                              ...editando,
                              resposta_padrao: e.target.value,
                            })
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className="franz-form__button"
                        onClick={() => {
                          setBase({
                            ...base,
                            faqs: base.faqs.map(f =>
                              f.id === editando.id ? editando : f,
                            ),
                          });
                          setEditando(null);
                        }}
                      >
                        OK
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>

            <div className="atendimento__acoes">
              <button
                type="button"
                className="franz-form__button franz-form__button--secondary"
                onClick={() => {
                  const faq = novoFaq();
                  setEditando(faq);
                  setBase({ ...base, faqs: [...base.faqs, faq] });
                }}
              >
                {intl.formatMessage(messages.addFaq)}
              </button>
              <button
                type="button"
                className="franz-form__button"
                onClick={salvarBaseAtual}
              >
                {intl.formatMessage(messages.saveBase)}
              </button>
            </div>
          </div>
        )}

        {tab === 'regras' && (
          <div className="atendimento__card">
            <p className="settings__message">
              {intl.formatMessage(messages.app)}:{' '}
              <strong>
                {servicoId
                  ? nomeApp(servicoId)
                  : intl.formatMessage(messages.todosApps)}
              </strong>
            </p>
            <p className="settings__message">
              {intl.formatMessage(messages.regrasIntro)}
            </p>

            {(
              [
                ['reclamacao_critica', messages.regraReclamacao],
                ['termos_criticos_urgentes', messages.regraTermos],
                ['sem_cobertura', messages.regraSemCobertura],
                ['fora_de_escopo_urgente', messages.regraForaEscopo],
              ] as [keyof TransbordoConfig, typeof messages.regraReclamacao][]
            ).map(([chave, msg]) => (
              <label
                htmlFor={`atlbl-${chave}`}
                key={chave}
                className="atendimento__toggle"
              >
                <input
                  id={`atlbl-${chave}`}
                  type="checkbox"
                  checked={Boolean(transbordo[chave])}
                  onChange={e =>
                    setTransbordo({
                      ...transbordo,
                      [chave]: e.target.checked,
                    } as TransbordoConfig)
                  }
                />
                {intl.formatMessage(msg)}
              </label>
            ))}

            <label htmlFor="atlbl13" className="franz-form__field">
              <span className="franz-form__label">
                {intl.formatMessage(messages.termosCriticos)}
              </span>
              <textarea
                id="atlbl13"
                className="franz-form__input atendimento__textarea"
                rows={6}
                value={transbordo.termos_criticos.join('\n')}
                onChange={e =>
                  setTransbordo({
                    ...transbordo,
                    termos_criticos: e.target.value
                      .split('\n')
                      .map(t => t.trim())
                      .filter(Boolean),
                  })
                }
              />
            </label>

            <p className="settings__message">
              <strong>{intl.formatMessage(messages.prazos)}</strong>
            </p>
            <div className="atendimento__grid">
              {(['critica', 'alta', 'media', 'baixa'] as Urgencia[]).map(u => (
                <label
                  htmlFor={`atlbl-${u}`}
                  key={u}
                  className="franz-form__field"
                >
                  <span className="franz-form__label">{urgenciaLabel(u)}</span>
                  <input
                    id={`atlbl-${u}`}
                    className="franz-form__input"
                    value={transbordo.prazos[u]}
                    onChange={e =>
                      setTransbordo({
                        ...transbordo,
                        prazos: { ...transbordo.prazos, [u]: e.target.value },
                      })
                    }
                  />
                </label>
              ))}
            </div>

            <button
              type="button"
              className="franz-form__button"
              onClick={salvarRegras}
            >
              {intl.formatMessage(messages.saveRegras)}
            </button>
          </div>
        )}

        {tab === 'historico' && (
          <div className="atendimento__card">
            <p className="settings__message">
              {intl.formatMessage(messages.app)}:{' '}
              <strong>
                {servicoId
                  ? nomeApp(servicoId)
                  : intl.formatMessage(messages.todosApps)}
              </strong>
            </p>
            <div className="atendimento__acoes">
              <button
                type="button"
                className="franz-form__button franz-form__button--secondary"
                onClick={exportar}
                disabled={ticketsVisiveis.length === 0}
              >
                {intl.formatMessage(messages.exportCsv)}
              </button>
              <button
                type="button"
                className="franz-form__button franz-form__button--secondary"
                onClick={() => {
                  const restantes = servicoId
                    ? tickets.filter(t => t.servico !== servicoId)
                    : [];
                  salvarTickets(restantes);
                  setTickets(restantes);
                }}
                disabled={ticketsVisiveis.length === 0}
              >
                {intl.formatMessage(messages.clearHistory)}
              </button>
            </div>

            {ticketsVisiveis.length === 0 && (
              <p className="settings__message">
                {intl.formatMessage(messages.emptyHistory)}
              </p>
            )}

            <ul className="atendimento__tickets">
              {ticketsVisiveis.map(t => (
                <li key={t.ticket_id} className="atendimento__ticket">
                  <div className="atendimento__ticket-head">
                    <strong>{t.ticket_id}</strong>
                    <span className="atendimento__faq-id">{t.criado_em}</span>
                    <span className="atendimento__badge atendimento__badge--transbordo">
                      {intl.formatMessage(messages.aberto)}
                    </span>
                    <span className="atendimento__badge">
                      {t.servico
                        ? nomeApp(t.servico)
                        : intl.formatMessage(messages.semAppTicket)}
                    </span>
                  </div>
                  <p className="settings__message">{t.resumo_estruturado}</p>
                  <p className="atendimento__faq-palavras">
                    {intencaoLabel(t.classificacao.intencao)} ·{' '}
                    {urgenciaLabel(t.classificacao.urgencia)} ·{' '}
                    {t.motivo_transbordo}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default observer(AtendimentoDashboard);
