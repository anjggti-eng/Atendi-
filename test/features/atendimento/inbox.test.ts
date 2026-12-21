import {
  type EntradaCopiloto,
  atendimentoInbox,
  definirAnalisadorCopiloto,
} from '../../../src/features/atendimento/inbox';
import { carregarTickets } from '../../../src/features/atendimento/storage';

const AGORA = '2026-12-21T12:00:00.000Z';

function instalarStorage(): Map<string, string> {
  const memoria = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (chave: string) => memoria.get(chave) ?? null,
    setItem: (chave: string, valor: string) => {
      memoria.set(chave, valor);
    },
    removeItem: (chave: string) => {
      memoria.delete(chave);
    },
  };
  return memoria;
}

async function flush(): Promise<void> {
  await new Promise<void>(resolve => {
    setTimeout(resolve, 0);
  });
}

describe('atendimento/inbox + copiloto na bolha', () => {
  beforeEach(() => {
    instalarStorage();
    (globalThis as any).window = globalThis;
    atendimentoInbox.limpar();
    atendimentoInbox.dispensarNotificacao();
    atendimentoInbox.setAutoAtivo(true);
    atendimentoInbox.setCopilotoAtivo(true);
    definirAnalisadorCopiloto(null);
  });

  afterEach(() => {
    definirAnalisadorCopiloto(null);
    delete (globalThis as any).ferdium;
  });

  it('mensagem coberta pela FAQ já chega com resumo, rascunho e selo de cobertura', () => {
    const envio = atendimentoInbox.receber({
      servico: 'svc_1',
      remetente: 'Ana',
      texto: 'Qual o prazo de entrega?',
      recebidoEm: AGORA,
    });

    expect(envio?.texto).toContain('Sudeste');
    const msg = atendimentoInbox.mensagens[0];
    expect(msg).toMatchObject({
      status: 'RESPONDIDO',
      copiloto: 'pronto',
      origemRascunho: 'faq',
      resumo: 'Assunto: Prazo de entrega',
    });
    expect(msg.rascunho).toContain('Sudeste');
    expect(atendimentoInbox.notificacao).toMatchObject({
      id: msg.id,
      remetente: 'Ana',
      status: 'RESPONDIDO',
      copiloto: 'pronto',
      origemRascunho: 'faq',
      rascunho: msg.rascunho,
      resumo: 'Assunto: Prazo de entrega',
      topico: 'Prazo de entrega',
    });
  });

  it('transbordo dispara o copiloto em segundo plano e atualiza a bolha ao responder', async () => {
    const chamadas: EntradaCopiloto[] = [];
    let resolver!: (valor: { resumo: string; rascunho: string }) => void;

    definirAnalisadorCopiloto(async entrada => {
      chamadas.push(entrada);
      return new Promise(resolve => {
        resolver = resolve;
      });
    });

    const envio = atendimentoInbox.receber({
      servico: 'svc_1',
      remetente: 'Bravo',
      texto: 'Quero cancelar e vou falar com meu advogado no Procon',
      recebidoEm: AGORA,
    });

    expect(envio).toBeNull();
    const msg = atendimentoInbox.mensagens[0];
    expect(msg).toMatchObject({
      status: 'TRANSBORDADO',
      copiloto: 'analisando',
      origemRascunho: null,
      rascunho: null,
    });
    expect(msg.ticketId).toMatch(/^TKT-\d{8}-001$/);
    expect(atendimentoInbox.notificacao).toMatchObject({
      id: msg.id,
      status: 'TRANSBORDADO',
      copiloto: 'analisando',
      motivo: 'reclamacao_critica',
      resumo: 'Motivo: reclamação crítica',
      ticketId: msg.ticketId,
    });

    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]).toMatchObject({
      remetente: 'Bravo',
      servico: 'svc_1',
      intencao: 'reclamacao_critica',
      urgencia: 'critica',
      motivo: 'reclamacao_critica',
    });

    resolver({
      resumo: 'Cliente quer cancelar e cita Procon',
      rascunho: 'Sinto muito pelo transtorno. Vou encaminhar seu caso.',
    });
    await flush();
    await flush();

    expect(atendimentoInbox.mensagens[0]).toMatchObject({
      copiloto: 'pronto',
      resumo: 'Cliente quer cancelar e cita Procon',
      rascunho: 'Sinto muito pelo transtorno. Vou encaminhar seu caso.',
      origemRascunho: 'agente',
    });
    expect(atendimentoInbox.notificacao).toMatchObject({
      id: msg.id,
      copiloto: 'pronto',
      resumo: 'Cliente quer cancelar e cita Procon',
      rascunho: 'Sinto muito pelo transtorno. Vou encaminhar seu caso.',
      origemRascunho: 'agente',
    });
  });

  it('não chama o agente com o copiloto desligado', () => {
    const analisador = jest.fn();
    definirAnalisadorCopiloto(analisador);
    atendimentoInbox.setCopilotoAtivo(false);

    atendimentoInbox.receber({
      servico: 'svc_1',
      remetente: 'Bravo',
      texto: 'Quero cancelar e vou falar com meu advogado no Procon',
      recebidoEm: AGORA,
    });

    expect(analisador).not.toHaveBeenCalled();
    expect(atendimentoInbox.mensagens[0]).toMatchObject({
      status: 'TRANSBORDADO',
      copiloto: 'desligado',
      rascunho: null,
    });
    expect(atendimentoInbox.notificacao?.copiloto).toBe('desligado');
    expect(
      JSON.parse(
        localStorage.getItem('ateendi.atendimento.copilotoAtivo') ?? 'true',
      ),
    ).toBe(false);
  });

  it('sem chave conectada (analisador devolve null) a bolha segue sem rascunho', async () => {
    definirAnalisadorCopiloto(async () => null);

    atendimentoInbox.receber({
      servico: 'svc_1',
      remetente: 'Bravo',
      texto: 'Quero cancelar e vou falar com meu advogado no Procon',
      recebidoEm: AGORA,
    });
    await flush();
    await flush();

    expect(atendimentoInbox.mensagens[0]).toMatchObject({
      status: 'TRANSBORDADO',
      copiloto: 'desligado',
      rascunho: null,
      resumo: 'Motivo: reclamação crítica',
    });
    expect(atendimentoInbox.notificacao?.copiloto).toBe('desligado');
  });

  it('erro do agente vira estado de erro na bolha sem derrubar a fila', async () => {
    definirAnalisadorCopiloto(async () => {
      throw new Error('O provedor recusou a chave.');
    });

    atendimentoInbox.receber({
      servico: 'svc_1',
      remetente: 'Bravo',
      texto: 'Quero cancelar e vou falar com meu advogado no Procon',
      recebidoEm: AGORA,
    });
    await flush();
    await flush();

    expect(atendimentoInbox.mensagens[0]).toMatchObject({
      status: 'TRANSBORDADO',
      copiloto: 'erro',
      copilotoErro: 'O provedor recusou a chave.',
    });
    expect(atendimentoInbox.notificacao).toMatchObject({
      copiloto: 'erro',
      copilotoErro: 'O provedor recusou a chave.',
    });
  });

  it('"Usar rascunho" pré-escreve no campo via atendimento:reply sem enviar', () => {
    const setActive = jest.fn();
    const sendIPCMessage = jest.fn();
    (globalThis as any).ferdium = {
      actions: { service: { setActive, sendIPCMessage } },
    };

    atendimentoInbox.receber({
      servico: 'svc_1',
      remetente: 'Ana',
      texto: 'Qual o prazo de entrega?',
      recebidoEm: AGORA,
    });
    const msg = atendimentoInbox.mensagens[0];

    expect(atendimentoInbox.usarRascunho(msg.id)).toBe(true);
    expect(setActive).toHaveBeenCalledWith({ serviceId: 'svc_1' });
    expect(sendIPCMessage).toHaveBeenCalledTimes(1);
    expect(sendIPCMessage).toHaveBeenCalledWith({
      serviceId: 'svc_1',
      channel: 'atendimento:reply',
      args: {
        texto: expect.stringContaining('Sudeste'),
        midia: null,
      },
    });
    expect(atendimentoInbox.usarRascunho('msg_inexistente')).toBe(false);
  });

  it('não pré-escreve rascunho vazio (transbordo sem agente)', () => {
    const sendIPCMessage = jest.fn();
    (globalThis as any).ferdium = {
      actions: { service: { setActive: jest.fn(), sendIPCMessage } },
    };

    atendimentoInbox.receber({
      servico: 'svc_1',
      remetente: 'Bravo',
      texto: 'Quero cancelar e vou falar com meu advogado no Procon',
      recebidoEm: AGORA,
    });
    const msg = atendimentoInbox.mensagens[0];

    expect(atendimentoInbox.rascunhoDe(msg.id)).toBeNull();
    expect(atendimentoInbox.usarRascunho(msg.id)).toBe(false);
    expect(sendIPCMessage).not.toHaveBeenCalled();
  });

  it('"Transbordar" abre ticket manual uma única vez e atualiza a bolha', () => {
    atendimentoInbox.receber({
      servico: 'svc_1',
      remetente: 'Ana',
      texto: 'Qual o prazo de entrega?',
      recebidoEm: AGORA,
    });
    const msg = atendimentoInbox.mensagens[0];
    expect(msg.status).toBe('RESPONDIDO');

    const primeiro = atendimentoInbox.transbordar(msg.id);
    expect(primeiro).toMatchObject({
      status: 'ABERTO',
      motivo_transbordo: 'transbordo_manual',
      mensagem_original: 'Qual o prazo de entrega?',
    });
    expect(atendimentoInbox.mensagens[0]).toMatchObject({
      status: 'TRANSBORDADO',
      ticketId: primeiro?.ticket_id,
    });
    expect(atendimentoInbox.notificacao).toMatchObject({
      id: msg.id,
      status: 'TRANSBORDADO',
      ticketId: primeiro?.ticket_id,
    });
    expect(carregarTickets()).toHaveLength(1);
    expect(carregarTickets()[0].motivo_transbordo).toBe('transbordo_manual');

    const segundo = atendimentoInbox.transbordar(msg.id);
    expect(segundo?.ticket_id).toBe(primeiro?.ticket_id);
    expect(carregarTickets()).toHaveLength(1);
    expect(atendimentoInbox.transbordar('msg_inexistente')).toBeNull();
  });

  it('com atendimento automático desligado ainda sugere rascunho da FAQ', () => {
    atendimentoInbox.setAutoAtivo(false);

    const envio = atendimentoInbox.receber({
      servico: 'svc_1',
      remetente: 'Ana',
      texto: 'Qual o prazo de entrega?',
      recebidoEm: AGORA,
    });

    expect(envio).toBeNull();
    expect(atendimentoInbox.mensagens[0]).toMatchObject({
      status: 'IGNORADA',
      copiloto: 'pronto',
      origemRascunho: 'faq',
    });
    expect(
      atendimentoInbox.rascunhoDe(atendimentoInbox.mensagens[0].id),
    ).toContain('Sudeste');
    expect(atendimentoInbox.notificacao?.status).toBe('IGNORADA');
  });
});
