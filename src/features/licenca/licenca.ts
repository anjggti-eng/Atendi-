// Licença do Ateendi+ — 7 dias grátis + planos pagos (1 mês, 6 meses, 1 ano),
// validação 100% OFFLINE com chave assinada (Ed25519).
//
// Regras combinadas com o dono:
//   • Durante os 7 dias grátis o cliente NÃO vê nada de licença (sem banner,
//     sem aviso, sem data). O app funciona normal.
//   • Terminou o trial → o APP INTEIRO é bloqueado por um overlay que cobre
//     tudo; só a chave do dono destrava.
//   • A chave carrega o plano e a expiração; o app libera pelo tempo
//     vinculado e volta a bloquear sozinho quando expira.
//   • O dono emite as chaves com `node scripts/emitir-licenca.js` (a chave
//     privada nunca vai para o git).
//
// Anti-rollback: o maior horário já visto fica salvo; se o relógio da
// máquina voltar, continua contando a partir do horário máximo (senão o
// cliente "voltaria" o trial ou a licença).

import { createPublicKey, verify } from 'node:crypto';

import { makeAutoObservable } from 'mobx';

import { CHAVE_PUBLICA_LICENCA } from './chave-publica';
import { codigoMaquina, normalizarCodigo } from './maquina';

const KEY_PRIMEIRO_USO = 'ateendi.licenca.primeiroUso';
const KEY_CHAVE = 'ateendi.licenca.chave';
const KEY_RELOGIO = 'ateendi.licenca.relogio';

export const DIAS_TESTE = 7;
const MS_POR_DIA = 86_400_000;

export type EstadoLicenca = 'trial' | 'ativa' | 'bloqueada';

export type MotivoErro =
  | 'formato' // não é uma chave ATP1
  | 'assinatura' // assinatura inválida (chave forjada/corrompida)
  | 'maquina' // licença emitida para outro computador
  | 'expirada'; // chave válida, mas o plano já venceu

interface CargaLicenca {
  v: number;
  cliente: string;
  plano: string;
  emitido: string;
  expira: string;
  /** Código do computador (opcional: chaves antigas não têm amarração). */
  maquina?: string;
}

type Resultado =
  | { ok: true; carga: CargaLicenca }
  | { ok: false; motivo: MotivoErro };

/**
 * Relógio confiável: nunca anda para trás. Se o usuário voltar a data da
 * máquina, o trial/licença continua a contar do maior horário já visto.
 */
function relogioConfiavel(): number {
  const agora = Date.now();
  try {
    const salvo = Number(localStorage.getItem(KEY_RELOGIO)) || 0;
    if (agora >= salvo) {
      localStorage.setItem(KEY_RELOGIO, String(agora));
      return agora;
    }
    return salvo;
  } catch {
    return agora;
  }
}

function lerPrimeiroUso(): number {
  try {
    const salvo = Number(localStorage.getItem(KEY_PRIMEIRO_USO)) || 0;
    if (salvo > 0) return salvo;
    const agora = relogioConfiavel();
    localStorage.setItem(KEY_PRIMEIRO_USO, String(agora));
    return agora;
  } catch {
    return Date.now();
  }
}

/** Valida a chave no formato ATP1.<payload>.<assinatura> (offline). */
export function validarChave(bruta: string): Resultado {
  const chave = bruta.trim();
  if (!chave.startsWith('ATP1.')) return { ok: false, motivo: 'formato' };

  const partes = chave.split('.');
  if (partes.length !== 3 || partes[1].length === 0 || partes[2].length === 0) {
    return { ok: false, motivo: 'formato' };
  }

  let carga: CargaLicenca;
  try {
    const payload = Buffer.from(partes[1], 'base64url').toString('utf8');
    carga = JSON.parse(payload) as CargaLicenca;
    if (
      !carga ||
      carga.v !== 1 ||
      typeof carga.expira !== 'string' ||
      typeof carga.plano !== 'string'
    ) {
      return { ok: false, motivo: 'formato' };
    }

    const assinatura = Buffer.from(partes[2], 'base64url');
    const chavePublica = createPublicKey(CHAVE_PUBLICA_LICENCA);
    const valida = verify(
      null,
      Buffer.from(partes[1], 'utf8'),
      chavePublica,
      assinatura,
    );
    if (!valida) return { ok: false, motivo: 'assinatura' };
  } catch {
    return { ok: false, motivo: 'formato' };
  }

  if (Number.isNaN(Date.parse(carga.expira))) {
    return { ok: false, motivo: 'formato' };
  }

  // Amarração ao computador: só vale se o código do payload é o desta máquina.
  // Chaves antigas (sem `maquina`) continuam valendo em qualquer PC.
  if (
    carga.maquina &&
    normalizarCodigo(carga.maquina) !== normalizarCodigo(codigoMaquina())
  ) {
    return { ok: false, motivo: 'maquina' };
  }

  if (Date.parse(carga.expira) <= relogioConfiavel()) {
    return { ok: false, motivo: 'expirada' };
  }

  return { ok: true, carga };
}

class LicencaStore {
  estado: EstadoLicenca = 'trial';

  /** Motivo da última tentativa de ativação falha (para a UI). */
  erroAtivacao: MotivoErro | null = null;

  /** Dados da licença ativa (só quando `estado === 'ativa'`). */
  cliente = '';

  plano = '';

  expiraEm = '';

  /** Milissegundos restantes do trial (só informativo; sem UI no trial). */
  restanteTrialMs = 0;

  private codigoCache: string | null = null;

  constructor() {
    makeAutoObservable(this);
    this.avaliar();
  }

  /** Código deste computador (calculado na primeira leitura). */
  get codigoComputador(): string {
    if (this.codigoCache === null) {
      try {
        this.codigoCache = codigoMaquina();
      } catch {
        this.codigoCache = '';
      }
    }
    return this.codigoCache;
  }

  /** Recalcula o estado (trial / ativa / bloqueada). */
  avaliar(): void {
    const agora = relogioConfiavel();

    // 1) Chave salva e ainda válida → app liberado pelo tempo do plano.
    try {
      const salva = localStorage.getItem(KEY_CHAVE);
      if (salva) {
        const resultado = validarChave(salva);
        if (resultado.ok) {
          this.preencher(resultado.carga);
          this.estado = 'ativa';
          return;
        }
        // Chave inválida/expirada: descarta e cai no trial/bloqueio.
        localStorage.removeItem(KEY_CHAVE);
      }
    } catch {
      // localStorage indisponível: segue pelo trial.
    }

    this.cliente = '';
    this.plano = '';
    this.expiraEm = '';

    // 2) Dentro dos 7 dias de trial → nada de UI de licença.
    const fimTrial = lerPrimeiroUso() + DIAS_TESTE * MS_POR_DIA;
    this.restanteTrialMs = Math.max(0, fimTrial - agora);
    if (agora < fimTrial) {
      this.estado = 'trial';
      return;
    }

    // 3) Trial venceu → o app inteiro bloqueia.
    this.estado = 'bloqueada';
  }

  private preencher(carga: CargaLicenca): void {
    this.cliente = carga.cliente;
    this.plano = carga.plano;
    this.expiraEm = carga.expira;
    this.restanteTrialMs = 0;
  }

  /** Tenta ativar uma chave digitada. true = liberou o app. */
  ativar(bruta: string): boolean {
    const resultado = validarChave(bruta);
    if (!resultado.ok) {
      this.erroAtivacao = resultado.motivo;
      return false;
    }

    try {
      localStorage.setItem(KEY_CHAVE, bruta.trim());
    } catch {
      this.erroAtivacao = 'formato';
      return false;
    }

    this.erroAtivacao = null;
    this.avaliar();
    return this.estado === 'ativa';
  }

  /** Limpa o erro quando o usuário volta a digitar. */
  limparErro(): void {
    this.erroAtivacao = null;
  }

  get bloqueada(): boolean {
    return this.estado === 'bloqueada';
  }

  get diasRestantesTrial(): number {
    return Math.ceil(this.restanteTrialMs / MS_POR_DIA);
  }
}

export const licencaStore = new LicencaStore();
