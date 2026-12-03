// Classificação de intenção e urgência — port de classifier.py.
//
// O sistema antigo usava um LLM com validação defensiva. Aqui a classificação
// é 100% determinística e offline: regras de termos na mesma ordem de
// prioridade do prompt original, com fallback seguro para fora_de_escopo/media.

import { normalizar } from './search';
import type {
  Classificacao,
  Intencao,
  TransbordoConfig,
  Urgencia,
} from './types';

const SAUDACAO =
  /^(oi|ola|opa|e ai|eai|bom dia|boa tarde|boa noite|olá|hey|hi)[\s!.?]*$/;

const TERMOS_TECNICOS = [
  'login',
  'senha',
  'entrar',
  'acesso',
  'bug',
  'erro',
  'travou',
  'trava',
  'crash',
  'nao abre',
  'nao carrega',
  'instalar',
  'atualizar',
  'atualizacao',
  'integracao',
  'configurar',
  'sincronizar',
  'notificacao',
  'lentidao',
  'carregando',
  'conectar',
  'conexão',
  'app',
];

const TERMOS_COMERCIAIS = [
  'prazo',
  'entrega',
  'frete',
  'cep',
  'preco',
  'valor',
  'custa',
  'pagamento',
  'parcela',
  'produto',
  'estoque',
  'disponivel',
  'comprar',
  'pedido',
  'assinatura',
  'plano',
  'mensalidade',
  'horario',
  'atendimento',
];

const TERMOS_RAIVA = [
  'raiva',
  'odio',
  'lixo',
  'pessimo',
  'pessima',
  'horrivel',
  'indignado',
  'insatisfeito',
  'arrependido',
  'vergonha',
  'absurdo',
  'urgente',
  'socorro',
];

function primeiroTermo(texto: string, termos: string[]): string | null {
  for (const termo of termos) {
    if (texto.includes(normalizar(termo))) return termo;
  }
  return null;
}

function urgenciaPorTecnico(texto: string): Urgencia {
  if (
    /(nao consigo|não consigo|parou de funcionar|urgente|nao da|não dá)/.test(
      texto,
    )
  ) {
    return 'alta';
  }
  return 'media';
}

/**
 * Classifica a mensagem sem LLM: qualquer entrada vazia ou sem regra clara
 * cai em fora_de_escopo/media (mesma filosofia defensiva do original).
 */
export function classificar(
  mensagem: string,
  transbordo?: TransbordoConfig,
): Classificacao {
  const texto = normalizar(mensagem || '').trim();

  if (!texto) {
    return {
      intencao: 'fora_de_escopo',
      urgencia: 'media',
      justificativa: 'Mensagem vazia; encaminhado por segurança.',
    };
  }

  if (SAUDACAO.test(texto)) {
    return {
      intencao: 'saudacao',
      urgencia: 'baixa',
      justificativa: 'Mensagem de saudação, sem pedido explícito.',
    };
  }

  const termoCritico = primeiroTermo(texto, transbordo?.termos_criticos ?? []);
  if (termoCritico) {
    return {
      intencao: 'reclamacao_critica',
      urgencia: 'critica',
      justificativa: `Termo crítico presente: "${termoCritico}".`,
    };
  }

  const termoRaiva = primeiroTermo(texto, TERMOS_RAIVA);
  if (termoRaiva) {
    return {
      intencao: 'reclamacao_critica',
      urgencia: 'alta',
      justificativa: `Tom de insatisfação/urgência detectado: "${termoRaiva}".`,
    };
  }

  const termoTecnico = primeiroTermo(texto, TERMOS_TECNICOS);
  if (termoTecnico) {
    return {
      intencao: 'suporte_tecnico',
      urgencia: urgenciaPorTecnico(texto),
      justificativa: `Termos técnicos presentes: "${termoTecnico}".`,
    };
  }

  const termoComercial = primeiroTermo(texto, TERMOS_COMERCIAIS);
  if (termoComercial) {
    return {
      intencao: 'duvida_comercial',
      urgencia: 'media',
      justificativa: `Termos comerciais presentes: "${termoComercial}".`,
    };
  }

  return {
    intencao: 'fora_de_escopo',
    urgencia: 'media',
    justificativa:
      'Nenhuma intenção clara correspondeu às regras; encaminhado por segurança.',
  };
}

export const INTENCOES: Intencao[] = [
  'duvida_comercial',
  'suporte_tecnico',
  'reclamacao_critica',
  'fora_de_escopo',
  'saudacao',
];

export const URGENCIAS: Urgencia[] = ['baixa', 'media', 'alta', 'critica'];
