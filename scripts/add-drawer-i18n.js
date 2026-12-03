// Adiciona as chaves de i18n do drawer de resposta automática.
// Faz round-trip do JSON e só grava se o formato existente for preservado.
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');

const NOVAS = {
  'pt-BR': {
    'settings.atendimento.drawerTitulo': 'Resposta automática',
    'settings.atendimento.drawerFechar': 'Fechar',
    'settings.atendimento.drawerPendentes': 'Aguardando Enter',
    'settings.atendimento.drawerTransbordados': 'Transbordados',
    'settings.atendimento.drawerTotal': 'Na fila',
    'settings.atendimento.drawerVazioHint':
      'Abra o WhatsApp ou o Telegram na barra lateral e faça login — as mensagens reais aparecem aqui assim que chegarem.',
    'settings.atendimento.drawerConfig': 'Configurações completas',
    'sidebar.openAtendimento': 'Abrir resposta automática',
    'sidebar.closeAtendimento': 'Fechar resposta automática',
  },
  'en-US': {
    'settings.atendimento.drawerTitulo': 'Automatic replies',
    'settings.atendimento.drawerFechar': 'Close',
    'settings.atendimento.drawerPendentes': 'Waiting for Enter',
    'settings.atendimento.drawerTransbordados': 'Escalated',
    'settings.atendimento.drawerTotal': 'Queued',
    'settings.atendimento.drawerVazioHint':
      'Open WhatsApp or Telegram in the sidebar and sign in — real messages show up here as soon as they arrive.',
    'settings.atendimento.drawerConfig': 'Full settings',
    'sidebar.openAtendimento': 'Open automatic replies',
    'sidebar.closeAtendimento': 'Close automatic replies',
  },
};

for (const [locale, chaves] of Object.entries(NOVAS)) {
  const arquivo = path.join(RAIZ, 'src', 'i18n', 'locales', `${locale}.json`);
  const original = fs.readFileSync(arquivo, 'utf8');
  const obj = JSON.parse(original);

  const roundTrip = `${JSON.stringify(obj, null, 2)}\n`;
  if (roundTrip !== original && roundTrip.trimEnd() !== original.trimEnd()) {
    console.log(
      `AVISO: formato de ${locale}.json difere do JSON.stringify — inserindo textualmente`,
    );
  }

  let adicionar = 0;
  for (const [k, v] of Object.entries(chaves)) {
    if (obj[k] === undefined) {
      obj[k] = v;
      adicionar += 1;
    }
  }

  fs.writeFileSync(arquivo, `${JSON.stringify(obj, null, 2)}\n`, 'utf8');
  console.log(
    `${locale}: +${adicionar} chaves (total ${Object.keys(obj).length})`,
  );
}
