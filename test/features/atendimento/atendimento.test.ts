import { classificar } from '../../../src/features/atendimento/classifier';
import {
  DEFAULT_BASE,
  DEFAULT_TRANSBORDO,
} from '../../../src/features/atendimento/data';
import {
  acaoSugerida,
  deveTransbordar,
  montarTicket,
} from '../../../src/features/atendimento/escalation';
import {
  gerarTicket,
  processarAtendimento,
} from '../../../src/features/atendimento/pipeline';
import {
  buscarFaqs,
  pontuarFaqs,
} from '../../../src/features/atendimento/search';
import {
  carregarTickets,
  validarBase,
} from '../../../src/features/atendimento/storage';
import type {
  Classificacao,
  ClienteAtendimento,
} from '../../../src/features/atendimento/types';

const CLIENTE: ClienteAtendimento = {
  cliente_id: 'cli_1',
  nome: 'Cliente Teste',
  telefone: '+5511999999999',
};

describe('atendimento/classifier', () => {
  it('classifica saudação, dúvida comercial, suporte e reclamação crítica', () => {
    expect(classificar('Oi!')).toMatchObject({
      intencao: 'saudacao',
      urgencia: 'baixa',
    });
    expect(classificar('Qual o prazo de entrega?')).toMatchObject({
      intencao: 'duvida_comercial',
      urgencia: 'media',
    });
    expect(classificar('O app travou e o login não carrega')).toMatchObject({
      intencao: 'suporte_tecnico',
    });
    expect(
      classificar(
        'Quero reembolso, vou falar com meu advogado no Procon',
        DEFAULT_TRANSBORDO,
      ),
    ).toMatchObject({
      intencao: 'reclamacao_critica',
      urgencia: 'critica',
    });
  });

  it('cai em fora_de_escopo para texto vazio ou sem regra', () => {
    expect(classificar('')).toMatchObject({
      intencao: 'fora_de_escopo',
      urgencia: 'media',
    });
    expect(classificar('xyzabc')).toMatchObject({
      intencao: 'fora_de_escopo',
    });
  });
});

describe('atendimento/search', () => {
  it('encontra o tópico certo na base padrão e informa cobertura', () => {
    const trechos = buscarFaqs(
      'Qual o prazo de entrega?',
      DEFAULT_BASE,
      0.1,
      3,
    );
    expect(trechos.length).toBeGreaterThan(0);
    expect(trechos[0].topico).toBe('Prazo de entrega');
    expect(trechos[0].resposta_padrao).toContain('Sudeste');

    expect(
      pontuarFaqs('Qual o prazo de entrega?', DEFAULT_BASE, 0.1, 3).cobre,
    ).toBe(true);
    expect(pontuarFaqs('xyzabc qwerty', DEFAULT_BASE, 0.1, 3).cobre).toBe(
      false,
    );
  });
});

describe('atendimento/escalation', () => {
  const base: Classificacao = {
    intencao: 'duvida_comercial',
    urgencia: 'media',
    justificativa: 'teste',
  };

  it('não transborda dúvida coberta pela base', () => {
    expect(
      deveTransbordar(
        base,
        'Resposta coberta',
        'Qual o prazo?',
        DEFAULT_TRANSBORDO,
      ),
    ).toEqual({ transbordo: false, motivo: null });
  });

  it('transborda reclamação crítica, termo crítico urgente, não coberto e fora de escopo urgente', () => {
    expect(
      deveTransbordar(
        { ...base, intencao: 'reclamacao_critica', urgencia: 'critica' },
        'Resposta',
        'vou ao Procon',
        DEFAULT_TRANSBORDO,
      ),
    ).toEqual({ transbordo: true, motivo: 'reclamacao_critica' });

    expect(
      deveTransbordar(
        { ...base, urgencia: 'critica' },
        'Resposta',
        'Quero cancelar agora',
        DEFAULT_TRANSBORDO,
      ),
    ).toEqual({
      transbordo: true,
      motivo: 'cancelamento_ou_reembolso_critico',
    });

    expect(
      deveTransbordar(
        base,
        'NAO_COBERTO',
        'Pergunta estranha',
        DEFAULT_TRANSBORDO,
      ),
    ).toEqual({ transbordo: true, motivo: 'nao_coberto_pela_base' });

    expect(
      deveTransbordar(
        { ...base, intencao: 'fora_de_escopo', urgencia: 'alta' },
        'Resposta',
        'Assunto aleatório',
        DEFAULT_TRANSBORDO,
      ),
    ).toEqual({ transbordo: true, motivo: 'fora_de_escopo_urgente' });
  });

  it('respeita regras desligadas e sugere prazo pela urgência', () => {
    const cfg = {
      ...DEFAULT_TRANSBORDO,
      reclamacao_critica: false,
      termos_criticos_urgentes: false,
      sem_cobertura: false,
      fora_de_escopo_urgente: false,
    };
    expect(
      deveTransbordar(
        { ...base, intencao: 'reclamacao_critica', urgencia: 'critica' },
        'NAO_COBERTO',
        'vou ao Procon',
        cfg,
      ),
    ).toEqual({ transbordo: false, motivo: null });
    expect(acaoSugerida('critica', DEFAULT_TRANSBORDO)).toContain('1 hora');
    expect(acaoSugerida('baixa', DEFAULT_TRANSBORDO)).toContain('2 dias');
  });

  it('monta ticket com resumo estruturado e campos obrigatórios', () => {
    const classificacao = classificar(
      'Quero reembolso, vou no Procon',
      DEFAULT_TRANSBORDO,
    );
    const ticket = montarTicket(
      'TKT-20261221-001',
      '2026-12-21T12:00:00.000Z',
      CLIENTE,
      'Quero reembolso, vou no Procon',
      classificacao,
      'reclamacao_critica',
      DEFAULT_TRANSBORDO,
    );
    expect(ticket).toMatchObject({
      ticket_id: 'TKT-20261221-001',
      status: 'ABERTO',
      cliente: CLIENTE,
      classificacao,
      motivo_transbordo: 'reclamacao_critica',
    });
    expect(ticket.resumo_estruturado).toContain('Cliente Teste');
    expect(ticket.resumo_estruturado).toContain('reclamacao_critica');
    expect(ticket.acao_sugerida.length).toBeGreaterThan(0);
  });
});

describe('atendimento/pipeline', () => {
  it('responde automaticamente quando a FAQ cobre a mensagem', () => {
    const r = processarAtendimento({
      mensagem: 'Qual o prazo de entrega?',
      cliente: CLIENTE,
      base: DEFAULT_BASE,
    });
    expect(r.status).toBe('RESPONDIDO_AUTOMATICO');
    expect(r.transbordo).toBe(false);
    expect(r.resposta).toContain('Sudeste');
    expect(r.trechos[0].topico).toBe('Prazo de entrega');
  });

  it('transborda reclamação crítica sem resposta automática', () => {
    const r = processarAtendimento({
      mensagem: 'Quero cancelar e vou falar com meu advogado no Procon',
      cliente: CLIENTE,
      base: DEFAULT_BASE,
    });
    expect(r.status).toBe('TRANSBORDADO');
    expect(r.transbordo).toBe(true);
    expect(r.motivo_transbordo).toBe('reclamacao_critica');
    expect(r.acao_sugerida).toBeTruthy();
  });

  it('transborda quando a base não cobre a pergunta', () => {
    const r = processarAtendimento({
      mensagem: 'vocês vendem peças de xadrez?',
      cliente: CLIENTE,
      base: DEFAULT_BASE,
    });
    expect(r.status).toBe('TRANSBORDADO');
    expect(r.resposta).toBe('NAO_COBERTO');
    expect(r.motivo_transbordo).toBe('nao_coberto_pela_base');
  });
});

describe('atendimento/storage', () => {
  it('valida a base e rejeita entradas inválidas', () => {
    expect(validarBase(DEFAULT_BASE).faqs.length).toBe(5);
    expect(() => validarBase({})).toThrow(/FAQ/);
    expect(() =>
      validarBase({
        empresa: 'X',
        faqs: [
          {
            id: 'faq_1',
            topico: 'A',
            palavras_chave: ['a'],
            resposta_padrao: 'r',
          },
          {
            id: 'faq_1',
            topico: 'B',
            palavras_chave: ['b'],
            resposta_padrao: 'r',
          },
        ],
      }),
    ).toThrow(/repetido/);
    expect(() =>
      validarBase({
        empresa: 'X',
        faqs: [
          {
            id: 'ID INVALIDO',
            topico: 'A',
            palavras_chave: ['a'],
            resposta_padrao: 'r',
          },
        ],
      }),
    ).toThrow(/id/);
  });

  it('grava e incrementa tickets no localStorage', () => {
    const memoria = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => memoria.get(k) ?? null,
      setItem: (k: string, v: string) => memoria.set(k, v),
      removeItem: (k: string) => memoria.delete(k),
    };
    try {
      const entrada = {
        mensagem: 'Quero reembolso, vou no Procon',
        cliente: CLIENTE,
        base: DEFAULT_BASE,
      };
      const r1 = processarAtendimento(entrada);
      const t1 = gerarTicket(r1, entrada);
      expect(t1.ticket_id).toMatch(/^TKT-\d{8}-001$/);

      const r2 = processarAtendimento(entrada);
      const t2 = gerarTicket(r2, entrada);
      expect(t2.ticket_id).toMatch(/^TKT-\d{8}-002$/);
      expect(carregarTickets().map(t => t.ticket_id)).toEqual([
        t2.ticket_id,
        t1.ticket_id,
      ]);
    } finally {
      delete (globalThis as any).localStorage;
    }
  });
});
