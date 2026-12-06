// Respostas automáticas pré-configuradas — texto, imagem, áudio, menu
// condicional e botões rápidos — que disparam por palavra-chave antes do
// pipeline de FAQ. Tudo local (localStorage), sem servidor e sem LLM.
//
// Modelo: um FLUXO tem gatilhos (palavras) e uma lista de PASSOS. O passo
// 0 roda quando a mensagem casa com um gatilho. Um passo de MENU pergunta
// e guarda o estado da conversa: a próxima mensagem ("1", "2" ou o rótulo)
// avança para o passo apontado — é assim que nasce o menu condicional.

import { normalizar } from './search';

const KEY_FLUXOS = 'ateendi.atendimento.respostas';
const KEY_ESTADO = 'ateendi.atendimento.respostasEstado';

export type TipoPasso = 'texto' | 'imagem' | 'audio' | 'menu';

export interface OpcaoMenu {
  /** Identidade estável (a UI usa como chave React). */
  id: string;
  rotulo: string;
  /** Índice do próximo passo dentro de `passos`; null = encerra o fluxo. */
  proximo: number | null;
}

export interface Passo {
  id: string;
  tipo: TipoPasso;
  /** Texto enviado (resposta simples) ou pergunta do menu. */
  texto: string;
  /** URL da imagem/áudio (tipos `imagem` e `audio`). */
  url: string;
  /** Legenda junto com a mídia. */
  legenda: string;
  /** Opções do menu condicional. */
  opcoes: OpcaoMenu[];
}

export interface FluxoResposta {
  id: string;
  /** Escopo: id do serviço ou "" = todos os apps. */
  servico: string;
  nome: string;
  ativo: boolean;
  /** Palavras que disparam o fluxo (comparadas sem acento/caixa). */
  gatilhos: string[];
  passos: Passo[];
}

export interface RespostaPreparada {
  fluxoId: string;
  fluxoNome: string;
  /** Texto a pré-escrever no campo (resposta simples, pergunta do menu...). */
  texto: string | null;
  /** Mídia a anexar antes do envio (imagem/áudio). */
  midia: { tipo: 'imagem' | 'audio'; url: string } | null;
  /** true quando um menu ficou aberto esperando a escolha do cliente. */
  esperandoOpcao: boolean;
  /** Rótulos das opções abertas (para a fila mostrar). */
  opcoes: string[];
}

interface EstadoConversa {
  fluxoId: string;
  passo: number;
}

function lerJson<T>(chave: string, padrao: T): T {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : padrao;
  } catch {
    return padrao;
  }
}

function gravar(chave: string, valor: unknown): void {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // localStorage cheio: segue sem persistir.
  }
}

function novoId(): string {
  return `flx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Passo em branco para a UI começar a edição. */
export function passoVazio(tipo: TipoPasso): Passo {
  return {
    id: `ps_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    tipo,
    texto: '',
    url: '',
    legenda: '',
    opcoes: [],
  };
}

/** Opção de menu em branco (com id estável para a UI). */
export function novaOpcao(): OpcaoMenu {
  return {
    id: `op_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    rotulo: '',
    proximo: null,
  };
}

export function fluxoVazio(servico: string): FluxoResposta {
  return {
    id: novoId(),
    servico,
    nome: '',
    ativo: true,
    gatilhos: [],
    passos: [passoVazio('texto')],
  };
}

/** Monta o texto que vai para a conversa a partir do passo. */
function textoDoPasso(passo: Passo): string | null {
  if (passo.tipo === 'menu') {
    const linhas = passo.opcoes.map((op, i) => `${i + 1}. ${op.rotulo}`);
    return [passo.texto, ...linhas].filter(Boolean).join('\n');
  }
  if (passo.tipo === 'texto') return passo.texto.trim() || null;
  // mídia: só a legenda (pode não ter)
  return passo.legenda.trim() || null;
}

class RespostasStore {
  fluxos: FluxoResposta[] = [];

  /** Estado por conversa: chave `${servico}|${remetente}`. */
  private estados: Record<string, EstadoConversa> = {};

  constructor() {
    this.fluxos = lerJson<FluxoResposta[]>(KEY_FLUXOS, []);
    this.estados = lerJson<Record<string, EstadoConversa>>(KEY_ESTADO, {});
  }

  listar(servico: string): FluxoResposta[] {
    return this.fluxos.filter(
      f => !servico || !f.servico || f.servico === servico,
    );
  }

  salvar(fluxo: FluxoResposta): void {
    const i = this.fluxos.findIndex(f => f.id === fluxo.id);
    if (i >= 0) this.fluxos[i] = fluxo;
    else this.fluxos = [fluxo, ...this.fluxos];
    this.persistir();
  }

  remover(id: string): void {
    this.fluxos = this.fluxos.filter(f => f.id !== id);
    // Limpa estados apontando para o fluxo excluído.
    const restantes: Record<string, EstadoConversa> = {};
    for (const [chave, est] of Object.entries(this.estados)) {
      if (est.fluxoId !== id) restantes[chave] = est;
    }
    this.estados = restantes;
    this.persistir();
  }

  private persistir(): void {
    gravar(KEY_FLUXOS, this.fluxos);
    gravar(KEY_ESTADO, this.estados);
  }

  /** Zera o estado de uma conversa (menu encerrado). */
  private fechar(chave: string): void {
    if (!(chave in this.estados)) return;
    this.estados = Object.fromEntries(
      Object.entries(this.estados).filter(([k]) => k !== chave),
    );
    gravar(KEY_ESTADO, this.estados);
  }

  /** Escolhe o fluxo que casa com a mensagem (escopo do app primeiro). */
  private combinar(servico: string, texto: string): FluxoResposta | null {
    const alvo = normalizar(texto);
    const candidatos = this.fluxos.filter(
      f =>
        f.ativo &&
        f.gatilhos.length > 0 &&
        f.passos.length > 0 &&
        (!f.servico || f.servico === servico),
    );
    candidatos.sort((a, b) => Number(!!b.servico) - Number(!!a.servico));
    return (
      candidatos.find(f =>
        f.gatilhos.some(g => {
          const gat = normalizar(g).trim();
          return gat.length > 0 && alvo.includes(gat);
        }),
      ) ?? null
    );
  }

  /** Interpreta a resposta do cliente dentro de um menu aberto. */
  private indiceOpcao(passo: Passo, texto: string): number {
    const limpo = normalizar(texto).replaceAll(/[!.?]/g, '').trim();
    const num = Number(limpo);
    if (Number.isInteger(num) && num >= 1 && num <= passo.opcoes.length) {
      return num - 1;
    }
    // Texto vazio/pontuação casaria com qualquer rótulo via includes('').
    if (!limpo) return -1;
    return passo.opcoes.findIndex(op => {
      const rotulo = normalizar(op.rotulo).trim();
      return rotulo.length > 0 && (limpo === rotulo || rotulo.includes(limpo));
    });
  }

  /** Executa um passo do fluxo e devolve o que a conversa deve receber. */
  private executar(
    fluxo: FluxoResposta,
    indice: number,
    chave: string,
  ): RespostaPreparada | null {
    const passo = fluxo.passos[indice];
    if (!passo) {
      this.fechar(chave);
      return null;
    }

    const base = {
      fluxoId: fluxo.id,
      fluxoNome: fluxo.nome,
      midia: null as RespostaPreparada['midia'],
      esperandoOpcao: false,
      opcoes: [] as string[],
    };

    if (passo.tipo === 'menu') {
      if (passo.opcoes.length === 0) {
        this.fechar(chave);
        return null;
      }
      this.estados[chave] = { fluxoId: fluxo.id, passo: indice };
      gravar(KEY_ESTADO, this.estados);
      return {
        ...base,
        texto: textoDoPasso(passo),
        esperandoOpcao: true,
        opcoes: passo.opcoes.map(o => o.rotulo),
      };
    }

    // Fim do fluxo para esta conversa (resposta simples ou mídia).
    this.fechar(chave);

    if (passo.tipo === 'imagem' || passo.tipo === 'audio') {
      if (!passo.url.trim()) return null;
      return {
        ...base,
        texto: textoDoPasso(passo),
        midia: { tipo: passo.tipo, url: passo.url.trim() },
      };
    }

    const texto = passo.texto.trim();
    if (!texto) return null;
    return { ...base, texto };
  }

  /**
   * Processa uma mensagem recebida: primeiro respeita um menu aberto;
   * depois procura gatilho. Devolve null quando nenhuma resposta pré-
   * configurada aplica (aí o pipeline de FAQ/transbordo assume).
   */
  processar(entrada: {
    servico: string;
    remetente: string;
    texto: string;
  }): RespostaPreparada | null {
    const chave = `${entrada.servico}|${entrada.remetente}`;
    const estado = this.estados[chave];

    if (estado) {
      const fluxo = this.fluxos.find(f => f.id === estado.fluxoId);
      const passoAtual = fluxo?.passos[estado.passo];
      if (fluxo && passoAtual?.tipo === 'menu') {
        const idx = this.indiceOpcao(passoAtual, entrada.texto);
        if (idx >= 0) {
          const { proximo } = passoAtual.opcoes[idx];
          if (proximo === null || proximo === undefined) {
            this.fechar(chave);
            return null;
          }
          return this.executar(fluxo, proximo, chave);
        }
        // NÃO é uma escolha do menu. Antes o menu era reenviado aqui, o que
        // fazia toda mensagem da conversa receber a mesma resposta e
        // engolia a configuração de FAQ/transbordo. Agora a mensagem segue
        // para gatilhos → FAQ → transbordo; o menu continua aberto para
        // uma escolha futura ("1"/"2" ainda avançam).
      } else {
        // Estado órfão (fluxo removido/alterado): descarta.
        this.fechar(chave);
      }
    }

    const fluxo = this.combinar(entrada.servico, entrada.texto);
    if (!fluxo) return null;
    return this.executar(fluxo, 0, chave);
  }

  /** Apenas para a UI mostrar se há conversa em menu aberto. */
  get menusAbertos(): number {
    return Object.keys(this.estados).length;
  }
}

export const respostasStore = new RespostasStore();
