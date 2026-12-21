// Ponte do agente entre o renderer e o processo principal.
//
// A chave da API nunca volta para o renderer: o main guarda criptografada
// (safeStorage) e devolve apenas o status e o sufixo mascarado.

export interface RespostaSalvarChave {
  ok: boolean;
  criptografada?: boolean;
  sufixo?: string;
  erro?: string;
}

export interface RespostaLerChave {
  conectado: boolean;
  sufixo?: string;
}

export interface RespostaTestarChave {
  ok: boolean;
  status: number;
  json?: unknown;
  erro?: string;
}

export interface RespostaRequisitar {
  ok: boolean;
  status: number;
  json: unknown;
}

export interface OpcoesTestarChave {
  baseUrl?: string;
}

export interface OpcoesRequisitar {
  baseUrl?: string;
  caminho: string;
  metodo?: string;
  corpo?: unknown;
}

export interface AgenteBridge {
  agenteSalvarChave: (chave: string) => Promise<RespostaSalvarChave>;
  agenteRemoverChave: () => Promise<{ ok: boolean }>;
  agenteLerChave: () => Promise<RespostaLerChave>;
  agenteTestarChave: (
    opcoes?: OpcoesTestarChave,
  ) => Promise<RespostaTestarChave>;
  agenteRequisitar: (opcoes: OpcoesRequisitar) => Promise<RespostaRequisitar>;
}

export interface IpcInvoke {
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
}

export function criarAgenteBridge(ipc: IpcInvoke): AgenteBridge {
  return {
    agenteSalvarChave: chave =>
      ipc.invoke('agente:salvar-chave', chave) as Promise<RespostaSalvarChave>,
    agenteRemoverChave: () =>
      ipc.invoke('agente:remover-chave') as Promise<{ ok: boolean }>,
    agenteLerChave: () =>
      ipc.invoke('agente:ler-chave') as Promise<RespostaLerChave>,
    agenteTestarChave: opcoes =>
      ipc.invoke('agente:testar-chave', opcoes) as Promise<RespostaTestarChave>,
    agenteRequisitar: opcoes =>
      ipc.invoke('agente:requisitar', opcoes) as Promise<RespostaRequisitar>,
  };
}
