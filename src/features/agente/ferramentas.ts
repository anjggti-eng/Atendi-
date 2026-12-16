// Ferramentas que o agente Muse pode chamar dentro do Ateendi+.
//
// Todas rodam localmente: leem a fila do atendimento, a base de FAQ, o
// classificador e conseguem PRÉ-ESCREVER uma resposta no campo de digitação
// da conta escolhida (o mesmo mecanismo do atendimento automático — quem
// envia é o humano, com Enter).

import { classificar } from '../atendimento/classifier';
import { atendimentoInbox } from '../atendimento/inbox';
import { buscarFaqs } from '../atendimento/search';
import {
  carregarBase,
  carregarBaseConfig,
  carregarTransbordo,
} from '../atendimento/storage';

export type FerramentaNome =
  | 'listar_fila'
  | 'consultar_faq'
  | 'classificar_mensagem'
  | 'rascunhar_resposta';

export interface FerramentaDefinicao {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export const FERRAMENTAS: FerramentaDefinicao[] = [
  {
    type: 'function',
    function: {
      name: 'listar_fila',
      description:
        'Lista as contas conectadas e as mensagens recentes capturadas pelo atendimento (remetente, texto, status e resposta já sugerida).',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'consultar_faq',
      description:
        'Busca na base de perguntas frequentes (FAQ) do atendimento. Use antes de responder para saber se o assunto está coberto.',
      parameters: {
        type: 'object',
        properties: {
          pergunta: {
            type: 'string',
            description: 'Mensagem ou dúvida do cliente.',
          },
          servico_id: {
            type: 'string',
            description:
              'Conta específica (opcional); vazio usa a base compartilhada.',
          },
        },
        required: ['pergunta'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'classificar_mensagem',
      description:
        'Classifica a mensagem do cliente (intenção, urgência e justificativa) pelas regras do atendimento.',
      parameters: {
        type: 'object',
        properties: { texto: { type: 'string' } },
        required: ['texto'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'rascunhar_resposta',
      description:
        'Pré-escreve o texto no campo de digitação da conta indicada. NÃO envia: o atendente revisa e aperta Enter.',
      parameters: {
        type: 'object',
        properties: {
          texto: {
            type: 'string',
            description: 'Resposta pronta para o cliente.',
          },
          servico_id: {
            type: 'string',
            description: 'id da conta conectada (veja listar_fila → contas).',
          },
        },
        required: ['texto', 'servico_id'],
      },
    },
  },
];

interface ServicoFerdium {
  id: string;
  name?: string;
  isEnabled?: boolean;
  isTodosService?: boolean;
  recipe?: { id?: string };
}

interface FerdiumGlobal {
  stores?: { services?: { all?: ServicoFerdium[] } };
  actions?: {
    service?: {
      setActive?: (args: { serviceId: string }) => void;
      sendIPCMessage?: (args: {
        serviceId: string;
        channel: string;
        args: Record<string, unknown>;
      }) => void;
    };
  };
}

function obterFerdium(): FerdiumGlobal | undefined {
  const raiz = globalThis as unknown as {
    ferdium?: FerdiumGlobal;
    window?: { ferdium?: FerdiumGlobal };
  };
  return raiz.ferdium ?? raiz.window?.ferdium;
}

function listarContas(ferdium: FerdiumGlobal | undefined) {
  const servicos = ferdium?.stores?.services?.all ?? [];
  return servicos
    .filter(s => s && !s.isTodosService)
    .map(s => ({
      servico_id: s.id,
      nome: s.name ?? s.id,
      app: s.recipe?.id ?? '',
      habilitada: Boolean(s.isEnabled),
    }));
}

export interface ResultadoFerramenta {
  ok: boolean;
  [chave: string]: unknown;
}

function textoDe(args: Record<string, unknown>, campo: string): string {
  const valor = args[campo];
  return typeof valor === 'string' ? valor.trim() : '';
}

export function executarFerramenta(
  nome: string,
  argumentos: unknown,
): ResultadoFerramenta {
  const args =
    argumentos && typeof argumentos === 'object'
      ? (argumentos as Record<string, unknown>)
      : {};
  const ferdium = obterFerdium();

  try {
    switch (nome) {
      case 'listar_fila': {
        const servicos = ferdium?.stores?.services?.all ?? [];
        const nomeConta = (id: string) =>
          servicos.find(s => s.id === id)?.name ?? id;
        const mensagens = atendimentoInbox.mensagens.slice(0, 12).map(m => ({
          id: m.id,
          servico_id: m.servico,
          conta: nomeConta(m.servico),
          remetente: m.remetente,
          texto: m.texto,
          recebidoEm: m.recebidoEm,
          status: m.status,
          resposta_sugerida: m.respostaEnviada,
        }));
        return {
          ok: true,
          contas: listarContas(ferdium),
          total_mensagens: atendimentoInbox.mensagens.length,
          mensagens,
        };
      }

      case 'consultar_faq': {
        const pergunta = textoDe(args, 'pergunta');
        if (!pergunta) return { ok: false, erro: 'Informe a pergunta.' };
        const servicoId = textoDe(args, 'servico_id') || undefined;
        const cfg = carregarBaseConfig(servicoId);
        const trechos = buscarFaqs(
          pergunta,
          carregarBase(servicoId),
          cfg.limiar,
          cfg.top_k,
        );
        return {
          ok: true,
          coberto: trechos.length > 0,
          resultados: trechos.map(t => ({
            topico: t.topico,
            resposta: t.resposta_padrao,
            score: t.score,
          })),
        };
      }

      case 'classificar_mensagem': {
        const texto = textoDe(args, 'texto');
        if (!texto) return { ok: false, erro: 'Informe o texto.' };
        const classificacao = classificar(texto, carregarTransbordo());
        return { ok: true, classificacao };
      }

      case 'rascunhar_resposta': {
        const texto = textoDe(args, 'texto');
        const servicoId = textoDe(args, 'servico_id');
        if (!texto) return { ok: false, erro: 'Informe o texto da resposta.' };
        if (!servicoId) return { ok: false, erro: 'Informe o servico_id.' };

        const servicos = ferdium?.stores?.services?.all ?? [];
        const servico = servicos.find(s => s.id === servicoId);
        if (!servico) {
          return {
            ok: false,
            erro: 'Conta não encontrada. Veja os servico_id em listar_fila → contas.',
          };
        }
        if (!servico.isEnabled) {
          return { ok: false, erro: 'Essa conta está desativada no Ateendi+.' };
        }
        const acoes = ferdium?.actions?.service;
        if (!acoes?.sendIPCMessage) {
          return {
            ok: false,
            erro: 'Ação de envio indisponível neste momento.',
          };
        }

        acoes.setActive?.({ serviceId: servicoId });
        acoes.sendIPCMessage({
          serviceId: servicoId,
          channel: 'atendimento:reply',
          args: { texto, midia: null },
        });

        return {
          ok: true,
          conta: servico.name ?? servicoId,
          aviso:
            'Texto pré-escrito no campo de digitação. O envio continua manual (Enter).',
        };
      }

      default: {
        return { ok: false, erro: `Ferramenta desconhecida: ${nome}` };
      }
    }
  } catch (error) {
    return {
      ok: false,
      erro:
        error instanceof Error
          ? error.message
          : 'Falha ao executar ferramenta.',
    };
  }
}
