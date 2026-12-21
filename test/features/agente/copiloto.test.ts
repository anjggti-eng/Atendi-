import {
  agenteStore,
  interpretarSugestaoCopiloto,
} from '../../../src/features/agente/agente';

describe('agente/interpretarSugestaoCopiloto', () => {
  it('lê JSON puro, JSON em bloco markdown e texto livre', () => {
    expect(
      interpretarSugestaoCopiloto(
        '{"resumo":"Quer reembolso","rascunho":"Vou encaminhar seu caso."}',
      ),
    ).toEqual({
      resumo: 'Quer reembolso',
      rascunho: 'Vou encaminhar seu caso.',
    });

    expect(
      interpretarSugestaoCopiloto(
        'Claro!\n```json\n{"resumo":"Dúvida de troca","rascunho":"Pode me informar o pedido?"}\n```',
      ),
    ).toEqual({
      resumo: 'Dúvida de troca',
      rascunho: 'Pode me informar o pedido?',
    });

    expect(
      interpretarSugestaoCopiloto('Pode me passar o número do pedido?'),
    ).toEqual({
      resumo: '',
      rascunho: 'Pode me passar o número do pedido?',
    });
  });

  it('devolve null para vazio e aceita só um dos campos', () => {
    expect(interpretarSugestaoCopiloto('   ')).toBeNull();
    expect(interpretarSugestaoCopiloto('{"resumo":"Só resumo"}')).toEqual({
      resumo: 'Só resumo',
      rascunho: '',
    });
    expect(
      interpretarSugestaoCopiloto('{"rascunho":"Olá! Como posso ajudar?"}'),
    ).toEqual({ resumo: '', rascunho: 'Olá! Como posso ajudar?' });
  });
});

describe('agente/analisarParaCopiloto', () => {
  const ENTRADA = {
    remetente: 'Bravo',
    mensagem: 'Quero cancelar e vou falar com meu advogado no Procon',
    intencao: 'reclamacao_critica',
    urgencia: 'critica',
    motivo: 'reclamacao_critica',
  };

  let lerChave: jest.Mock;
  let requisitar: jest.Mock;

  beforeEach(() => {
    (globalThis as any).window = globalThis;
    lerChave = jest.fn();
    requisitar = jest.fn();
    (globalThis as any).ferdium = {
      agenteLerChave: lerChave,
      agenteRequisitar: requisitar,
    };
  });

  afterEach(() => {
    delete (globalThis as any).ferdium;
  });

  it('devolve null e não chama o provedor sem chave conectada', async () => {
    lerChave.mockResolvedValue({ conectado: false });

    await expect(agenteStore.analisarParaCopiloto(ENTRADA)).resolves.toBeNull();
    expect(requisitar).not.toHaveBeenCalled();
  });

  it('pede resumo e rascunho em JSON ao provedor conectado sem ferramentas', async () => {
    lerChave.mockResolvedValue({ conectado: true, sufixo: '1234' });
    requisitar.mockResolvedValue({
      ok: true,
      status: 200,
      json: {
        choices: [
          {
            message: {
              content:
                '{"resumo":"Cliente quer cancelar e cita Procon","rascunho":"Sinto muito. Vou encaminhar seu caso à equipe."}',
            },
          },
        ],
      },
    });

    const r = await agenteStore.analisarParaCopiloto(ENTRADA);

    expect(r).toEqual({
      resumo: 'Cliente quer cancelar e cita Procon',
      rascunho: 'Sinto muito. Vou encaminhar seu caso à equipe.',
    });
    expect(requisitar).toHaveBeenCalledTimes(1);
    const pedido = requisitar.mock.calls[0][0];
    expect(pedido).toMatchObject({
      baseUrl: agenteStore.baseUrlEfetiva,
      caminho: '/chat/completions',
      metodo: 'POST',
    });
    expect(pedido.corpo.model).toBe(agenteStore.modelo);
    expect(pedido.corpo.tools).toBeUndefined();
    expect(pedido.corpo.messages).toHaveLength(2);
    expect(pedido.corpo.messages[0]).toMatchObject({
      role: 'system',
      content: expect.stringContaining('copiloto'),
    });
    const contexto = JSON.parse(pedido.corpo.messages[1].content);
    expect(contexto).toMatchObject({
      remetente: 'Bravo',
      mensagem: ENTRADA.mensagem,
      intencao: 'reclamacao_critica',
      urgencia: 'critica',
      motivo_transbordo: 'reclamacao_critica',
    });
  });

  it('propaga erro HTTP legível quando o provedor recusa a chave', async () => {
    lerChave.mockResolvedValue({ conectado: true, sufixo: '1234' });
    requisitar.mockResolvedValue({ ok: false, status: 401, json: {} });

    await expect(agenteStore.analisarParaCopiloto(ENTRADA)).rejects.toThrow(
      /recusou a chave/,
    );
  });

  it('usa texto livre como rascunho quando o modelo ignora o JSON', async () => {
    lerChave.mockResolvedValue({ conectado: true, sufixo: '1234' });
    requisitar.mockResolvedValue({
      ok: true,
      status: 200,
      json: {
        choices: [
          { message: { content: 'Olá! Pode me informar o número do pedido?' } },
        ],
      },
    });

    await expect(agenteStore.analisarParaCopiloto(ENTRADA)).resolves.toEqual({
      resumo: '',
      rascunho: 'Olá! Pode me informar o número do pedido?',
    });
  });

  it('devolve null quando o provedor responde vazio', async () => {
    lerChave.mockResolvedValue({ conectado: true, sufixo: '1234' });
    requisitar.mockResolvedValue({
      ok: true,
      status: 200,
      json: { choices: [{ message: { content: '   ' } }] },
    });

    await expect(agenteStore.analisarParaCopiloto(ENTRADA)).resolves.toBeNull();
  });
});
