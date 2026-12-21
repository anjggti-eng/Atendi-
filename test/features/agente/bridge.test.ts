import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { criarAgenteBridge } from '../../../src/features/agente/bridge';

const CHAVES = [
  'agente:salvar-chave',
  'agente:remover-chave',
  'agente:ler-chave',
  'agente:testar-chave',
  'agente:requisitar',
];

describe('agente/bridge', () => {
  it('encaminha cada metodo para o canal IPC correto', async () => {
    const invoke = jest.fn(async () => ({ ok: true }));
    const bridge = criarAgenteBridge({ invoke });

    await bridge.agenteSalvarChave('chave-1234567890');
    await bridge.agenteRemoverChave();
    await bridge.agenteLerChave();
    await bridge.agenteTestarChave({ baseUrl: 'https://exemplo.test/v1' });
    await bridge.agenteRequisitar({
      baseUrl: 'https://exemplo.test/v1',
      caminho: '/chat/completions',
      metodo: 'POST',
      corpo: { model: 'x' },
    });

    expect(invoke.mock.calls).toEqual([
      ['agente:salvar-chave', 'chave-1234567890'],
      ['agente:remover-chave'],
      ['agente:ler-chave'],
      ['agente:testar-chave', { baseUrl: 'https://exemplo.test/v1' }],
      [
        'agente:requisitar',
        {
          baseUrl: 'https://exemplo.test/v1',
          caminho: '/chat/completions',
          metodo: 'POST',
          corpo: { model: 'x' },
        },
      ],
    ]);
  });
});

describe('agente/ipc + fluxo do store', () => {
  let dir = '';
  let ipcMain: any;
  let agenteIpc: () => void;
  let agenteStore: typeof import('../../../src/features/agente/agente').agenteStore;
  const fetchOriginal = globalThis.fetch;

  beforeAll(() => {
    jest.resetModules();
    jest.doMock('electron', () => {
      const handlers: Record<string, (...args: any[]) => any> = {};
      return {
        app: {
          getPath: () => process.env.FERDIUM_TEST_USERDATA!,
        },
        ipcMain: {
          handle: (channel: string, listener: (...args: any[]) => any) => {
            handlers[channel] = listener;
          },
          _handlers: handlers,
        },
        safeStorage: {
          isEncryptionAvailable: () => true,
          encryptString: (texto: string) =>
            Buffer.from(Buffer.from(texto, 'utf8').toString('base64'), 'utf8'),
          decryptString: (dados: Buffer) =>
            Buffer.from(dados.toString('utf8'), 'base64').toString('utf8'),
        },
      };
    });

    dir = mkdtempSync(join(tmpdir(), 'ateendi-agente-'));
    process.env.FERDIUM_TEST_USERDATA = dir;

    // eslint-disable-next-line global-require
    ipcMain = require('electron').ipcMain;
    // eslint-disable-next-line global-require
    agenteIpc = require('../../../src/electron/ipc-api/agente').default;
    // eslint-disable-next-line global-require
    agenteStore = require('../../../src/features/agente/agente').agenteStore;
    agenteIpc();
    const handlers = ipcMain._handlers as Record<
      string,
      (event: unknown, ...args: unknown[]) => unknown
    >;
    (globalThis as any).window = globalThis;
    (globalThis as any).ferdium = {
      ...criarAgenteBridge({
        invoke: async (channel, ...args) => handlers[channel]({}, ...args),
      }),
    };
  });

  beforeEach(() => {
    (globalThis as any).fetch = jest.fn();
  });

  afterEach(() => {
    (globalThis as any).fetch = fetchOriginal;
  });

  afterAll(() => {
    delete (globalThis as any).ferdium;
    delete (globalThis as any).window;
    delete process.env.FERDIUM_TEST_USERDATA;
    jest.dontMock('electron');
    rmSync(dir, { recursive: true, force: true });
  });

  it('registra todos os canais do agente no processo principal', () => {
    const handlers = ipcMain._handlers as Record<string, unknown>;
    for (const canal of CHAVES) {
      expect(typeof handlers[canal]).toBe('function');
    }
  });

  it('recusa chave curta sem gravar arquivo', async () => {
    const r = await (globalThis as any).ferdium.agenteSalvarChave('curta');
    expect(r).toEqual({ ok: false, erro: 'INVALIDO' });
    const lido = await (globalThis as any).ferdium.agenteLerChave();
    expect(lido).toEqual({ conectado: false });
  });

  it('salva criptografada, mascara o sufixo e remove', async () => {
    const { ferdium } = globalThis as any;
    const salvo = await ferdium.agenteSalvarChave('gsk_chave-secreta-ABCD');
    expect(salvo.ok).toBe(true);
    expect(salvo.criptografada).toBe(true);
    expect(salvo.sufixo).not.toContain('secreta');
    expect(salvo.sufixo.endsWith('ABCD')).toBe(true);

    const arquivo = readFileSync(join(dir, 'agente-meta.bin'));
    expect(arquivo[0]).toBe(1);
    expect(arquivo.toString('utf8')).not.toContain('gsk_chave-secreta-ABCD');

    const lido = await ferdium.agenteLerChave();
    expect(lido).toEqual({ conectado: true, sufixo: salvo.sufixo });

    await ferdium.agenteRemoverChave();
    expect(await ferdium.agenteLerChave()).toEqual({ conectado: false });
  });

  it('conecta quando o provedor aceita e desconecta quando recusa a chave', async () => {
    const { ferdium } = globalThis as any;

    (globalThis as any).fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ data: [{ id: 'modelo' }] }),
    }));
    const conectou = await agenteStore.conectar('gsk_chave-valida-123456');
    expect(conectou).toBe(true);
    expect(agenteStore.conectado).toBe(true);
    expect(agenteStore.statusConexao).toBe('ok');
    expect(agenteStore.sufixoChave).not.toContain('valida');
    expect((globalThis as any).fetch).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/models',
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer gsk_chave-valida-123456' },
      }),
    );

    (globalThis as any).fetch = jest.fn(async () => ({
      ok: false,
      status: 401,
      text: async () => JSON.stringify({ error: { message: 'invalid key' } }),
    }));
    const recusou = await agenteStore.conectar('gsk_chave-invalida-123456');
    expect(recusou).toBe(false);
    expect(agenteStore.conectado).toBe(false);
    expect(agenteStore.statusConexao).toBe('erro');
    expect(agenteStore.erroConexao).toContain('recusou esta chave');
    expect(await ferdium.agenteLerChave()).toEqual({ conectado: false });
  });

  it('permite apenas /models e /chat/completions e forca https', async () => {
    const chamadas: string[] = [];
    (globalThis as any).fetch = jest.fn(async (url: string) => {
      chamadas.push(url);
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ choices: [] }),
      };
    });
    await (globalThis as any).ferdium.agenteSalvarChave(
      'gsk_chave-valida-123456',
    );

    const bloqueado = await (globalThis as any).ferdium.agenteRequisitar({
      baseUrl: 'https://api.groq.com/openai/v1',
      caminho: '/../../admin',
      metodo: 'POST',
      corpo: {},
    });
    expect(bloqueado.ok).toBe(false);
    expect(bloqueado.status).toBe(400);
    expect((globalThis as any).fetch).not.toHaveBeenCalled();

    const inseguro = await (globalThis as any).ferdium.agenteRequisitar({
      baseUrl: 'http://exemplo.test/v1',
      caminho: '/chat/completions',
      metodo: 'POST',
      corpo: { model: 'm' },
    });
    expect(inseguro.ok).toBe(true);
    expect(chamadas).toEqual([
      'https://api.groq.com/openai/v1/chat/completions',
    ]);
  });

  it('executa o loop do agente com ferramenta e rascunho manual', async () => {
    const sendIPCMessage = jest.fn();
    const setActive = jest.fn();
    const { ferdium } = globalThis as any;
    ferdium.stores = {
      services: {
        all: [
          {
            id: 'svc_1',
            name: 'WhatsApp',
            isEnabled: true,
            recipe: { id: 'whatsapp' },
          },
        ],
      },
    };
    ferdium.actions = { service: { setActive, sendIPCMessage } };

    const respostas = [
      {
        choices: [
          {
            message: {
              content: null,
              tool_calls: [
                {
                  id: 'call_1',
                  type: 'function',
                  function: {
                    name: 'rascunhar_resposta',
                    arguments: JSON.stringify({
                      servico_id: 'svc_1',
                      texto: 'Oi! Seu pedido sai hoje.',
                    }),
                  },
                },
              ],
            },
          },
        ],
      },
      {
        choices: [
          { message: { content: 'Rascunho pronto no campo de digitação.' } },
        ],
      },
    ];
    (globalThis as any).fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(respostas.shift()),
    }));

    agenteStore.conectado = true;
    agenteStore.digitando = false;
    agenteStore.mensagens = [];
    await agenteStore.enviar('Prepare a resposta para o cliente');
    expect(setActive).toHaveBeenCalledWith({ serviceId: 'svc_1' });
    expect(sendIPCMessage).toHaveBeenCalledWith({
      serviceId: 'svc_1',
      channel: 'atendimento:reply',
      args: { texto: 'Oi! Seu pedido sai hoje.', midia: null },
    });
    expect(
      agenteStore.mensagens.some(
        m => m.papel === 'agente' && m.texto.includes('Rascunho pronto'),
      ),
    ).toBe(true);
    const ultimo = agenteStore.mensagens.at(-1);
    expect(ultimo?.papel).toBe('agente');
  });
});
