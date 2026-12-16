import {
  FERRAMENTAS,
  executarFerramenta,
} from '../../../src/features/agente/ferramentas';
import {
  MODELOS_MUSE,
  MODELO_PADRAO,
  modeloValido,
} from '../../../src/features/agente/modelos';

describe('agente/models', () => {
  it('expõe modelos Muse e um padrão válido', () => {
    expect(MODELOS_MUSE.length).toBeGreaterThanOrEqual(2);
    expect(MODELO_PADRAO).toBe('muse-spark-1.3');
    expect(modeloValido(MODELO_PADRAO)).toBe(true);
    expect(modeloValido('modelo-inexistente')).toBe(false);
  });
});

describe('agente/ferramentas', () => {
  const sendIPCMessage = jest.fn();
  const setActive = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (globalThis as unknown as { ferdium?: unknown }).ferdium = {
      stores: {
        services: {
          all: [
            {
              id: 'svc_whats_1',
              name: 'WhatsApp 1',
              isEnabled: true,
              recipe: { id: 'whatsapp' },
            },
            {
              id: 'svc_whats_2',
              name: 'WhatsApp 2',
              isEnabled: false,
              recipe: { id: 'whatsapp' },
            },
            { id: 'todos', name: 'Todos', isTodosService: true },
          ],
        },
      },
      actions: { service: { setActive, sendIPCMessage } },
    };
  });

  afterEach(() => {
    delete (globalThis as unknown as { ferdium?: unknown }).ferdium;
  });

  it('documenta todas as ferramentas em formato de function calling', () => {
    expect(FERRAMENTAS.map(f => f.function.name)).toEqual([
      'listar_fila',
      'consultar_faq',
      'classificar_mensagem',
      'rascunhar_resposta',
    ]);
    for (const ferramenta of FERRAMENTAS) {
      expect(ferramenta.type).toBe('function');
      expect(ferramenta.function.parameters).toMatchObject({
        type: 'object',
      });
    }
  });

  it('lista as contas conectadas sem o serviço "Todos"', () => {
    const r = executarFerramenta('listar_fila', {});
    expect(r.ok).toBe(true);
    const contas = r.contas as { servico_id: string; nome: string }[];
    expect(contas).toEqual([
      {
        servico_id: 'svc_whats_1',
        nome: 'WhatsApp 1',
        app: 'whatsapp',
        habilitada: true,
      },
      {
        servico_id: 'svc_whats_2',
        nome: 'WhatsApp 2',
        app: 'whatsapp',
        habilitada: false,
      },
    ]);
  });

  it('consulta a base de FAQ padrão e informa cobertura', () => {
    const coberto = executarFerramenta('consultar_faq', {
      pergunta: 'qual o prazo de entrega?',
    });
    expect(coberto.ok).toBe(true);
    expect(coberto.coberto).toBe(true);
    const resultados = coberto.resultados as { topico: string }[];
    expect(resultados[0].topico).toBe('Prazo de entrega');

    const vazio = executarFerramenta('consultar_faq', { pergunta: '   ' });
    expect(vazio.ok).toBe(false);
  });

  it('classifica uma mensagem pelas regras locais', () => {
    const r = executarFerramenta('classificar_mensagem', {
      texto: 'Olá!',
    });
    expect(r.ok).toBe(true);
    expect(r.classificacao).toMatchObject({ intencao: 'saudacao' });

    expect(executarFerramenta('classificar_mensagem', { texto: '' }).ok).toBe(
      false,
    );
  });

  it('pré-escreve a resposta no campo da conta, sem enviar', () => {
    const r = executarFerramenta('rascunhar_resposta', {
      servico_id: 'svc_whats_1',
      texto: 'Olá! Seu pedido sai hoje.',
    });
    expect(r.ok).toBe(true);
    expect(setActive).toHaveBeenCalledWith({ serviceId: 'svc_whats_1' });
    expect(sendIPCMessage).toHaveBeenCalledWith({
      serviceId: 'svc_whats_1',
      channel: 'atendimento:reply',
      args: { texto: 'Olá! Seu pedido sai hoje.', midia: null },
    });
    expect(r.aviso).toContain('manual');
  });

  it('recusa conta desconhecida, desativada ou argumentos vazios', () => {
    expect(
      executarFerramenta('rascunhar_resposta', {
        servico_id: 'nao_existe',
        texto: 'Oi',
      }).ok,
    ).toBe(false);

    expect(
      executarFerramenta('rascunhar_resposta', {
        servico_id: 'svc_whats_2',
        texto: 'Oi',
      }).ok,
    ).toBe(false);

    expect(
      executarFerramenta('rascunhar_resposta', {
        servico_id: 'svc_whats_1',
        texto: '   ',
      }).ok,
    ).toBe(false);

    expect(sendIPCMessage).not.toHaveBeenCalled();
  });

  it('devolve erro para ferramenta desconhecida', () => {
    const r = executarFerramenta('apagar_tudo', {});
    expect(r.ok).toBe(false);
    expect(r.erro).toContain('desconhecida');
  });
});
