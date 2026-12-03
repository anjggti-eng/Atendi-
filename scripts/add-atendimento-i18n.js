const fs = require('node:fs');

const PT = {
  'settings.navigation.atendimento': 'Atendimento',
  'settings.atendimento.headline': 'Qualificação de atendimento',
  'settings.atendimento.intro':
    'Classifique mensagens de clientes, responda pela base de FAQ e encaminhe para um humano quando houver risco — tudo local, no seu navegador.',
  'settings.atendimento.tabBase': 'Base de FAQ',
  'settings.atendimento.tabClassificar': 'Classificar mensagem',
  'settings.atendimento.tabRegras': 'Regras de transbordo',
  'settings.atendimento.tabHistorico': 'Histórico',
  'settings.atendimento.empresa': 'Nome da empresa',
  'settings.atendimento.faqId': 'ID (minúsculas, hífen)',
  'settings.atendimento.faqTopico': 'Tópico',
  'settings.atendimento.faqPalavras': 'Palavras-chave (separadas por vírgula)',
  'settings.atendimento.faqResposta': 'Resposta padrão',
  'settings.atendimento.addFaq': '+ Adicionar FAQ',
  'settings.atendimento.editFaq': 'Editar',
  'settings.atendimento.removeFaq': 'Remover',
  'settings.atendimento.saveBase': 'Salvar base',
  'settings.atendimento.baseSaved': 'Base salva com sucesso.',
  'settings.atendimento.limiar': 'Limiar de corte (0–1)',
  'settings.atendimento.topK': 'Máximo de FAQs por busca',
  'settings.atendimento.clienteNome': 'Nome do cliente',
  'settings.atendimento.clienteId': 'ID do cliente',
  'settings.atendimento.clienteTelefone': 'Telefone',
  'settings.atendimento.mensagem': 'Mensagem do cliente',
  'settings.atendimento.classificarBtn': 'Classificar',
  'settings.atendimento.intencao': 'Intenção',
  'settings.atendimento.urgencia': 'Urgência',
  'settings.atendimento.justificativa': 'Justificativa',
  'settings.atendimento.resposta': 'Resposta sugerida',
  'settings.atendimento.naoCoberto':
    'Não coberto pela base — responder manualmente.',
  'settings.atendimento.trechos': 'FAQs encontradas',
  'settings.atendimento.transbordar': 'Encaminhar para humano',
  'settings.atendimento.motivo': 'Motivo',
  'settings.atendimento.acao': 'Ação sugerida',
  'settings.atendimento.gerarTicket': 'Gerar ticket',
  'settings.atendimento.ticketGerado':
    'Ticket {id} gerado e salvo no histórico.',
  'settings.atendimento.semResultado': 'Envie uma mensagem para classificar.',
  'settings.atendimento.regrasIntro':
    'Ligue ou desligue cada regra de transbordo. Elas são aplicadas nesta ordem.',
  'settings.atendimento.regraReclamacao':
    'Reclamação crítica sempre vai para humano',
  'settings.atendimento.regraTermos':
    'Termos críticos em mensagens urgentes forçam transbordo',
  'settings.atendimento.regraSemCobertura':
    'Sem cobertura na base força transbordo',
  'settings.atendimento.regraForaEscopo':
    'Fora de escopo com urgência alta/crítica força transbordo',
  'settings.atendimento.termosCriticos': 'Termos críticos (um por linha)',
  'settings.atendimento.prazos': 'Prazos por urgência',
  'settings.atendimento.saveRegras': 'Salvar regras',
  'settings.atendimento.regrasSaved': 'Regras salvas com sucesso.',
  'settings.atendimento.exportCsv': 'Exportar CSV',
  'settings.atendimento.clearHistory': 'Limpar histórico',
  'settings.atendimento.emptyHistory': 'Nenhum ticket registrado ainda.',
  'settings.atendimento.aberto': 'ABERTO',
  'settings.atendimento.tabPainel': 'Painel',
  'settings.atendimento.selecionarApp': 'App de origem do atendimento',
  'settings.atendimento.todosApps': 'Todos os apps',
  'settings.atendimento.statsIntro': 'Controle de atendimento por app:',
  'settings.atendimento.statTickets': 'Tickets',
  'settings.atendimento.statTransbordados': 'Transbordados',
  'settings.atendimento.statAuto': 'Respondidos automaticamente',
  'settings.atendimento.statIntencao': 'Intenção mais frequente',
  'settings.atendimento.statUltimo': 'Último ticket',
  'settings.atendimento.semTickets': 'Sem tickets.',
  'settings.atendimento.nenhumApp':
    'Nenhum app configurado. Adicione serviços na barra lateral para controlar o atendimento de cada um.',
  'settings.atendimento.semAppTicket': 'Sem app identificado',
  'settings.atendimento.app': 'App',
  'settings.atendimento.tabAutomatico': 'Automático',
  'settings.atendimento.autoIntro':
    'Mensagens recebidas nos apps são classificadas automaticamente. Quando a base cobre o tema, a resposta fica pré-escrita na conversa — você só aperta Enter. Quando transborda, um ticket é gerado.',
  'settings.atendimento.autoLigado': 'Atendimento automático ligado',
  'settings.atendimento.autoDesligado': 'Atendimento automático desligado',
  'settings.atendimento.autoVazio': 'Nenhuma mensagem capturada ainda.',
  'settings.atendimento.autoAguardando':
    'Resposta pré-escrita — aperte Enter na conversa para enviar.',
  'settings.atendimento.autoTransbordo':
    'Transbordado — ticket gerado, atenda manualmente.',
  'settings.atendimento.autoIgnorada': 'Recebida com automação desligada.',
  'settings.atendimento.autoRemetente': 'De',
  'settings.atendimento.autoCopiar': 'Copiar resposta',
  'settings.atendimento.autoDescartar': 'Descartar',
  'settings.atendimento.autoLimpar': 'Limpar fila',
  'settings.atendimento.autoCopiado': 'Resposta copiada.',
};

const EN = {
  'settings.navigation.atendimento': 'Support desk',
  'settings.atendimento.headline': 'Support qualification',
  'settings.atendimento.intro':
    'Classify customer messages, answer from the FAQ base and escalate to a human when there is risk — all local, in your browser.',
  'settings.atendimento.tabBase': 'FAQ base',
  'settings.atendimento.tabClassificar': 'Classify message',
  'settings.atendimento.tabRegras': 'Escalation rules',
  'settings.atendimento.tabHistorico': 'History',
  'settings.atendimento.empresa': 'Company name',
  'settings.atendimento.faqId': 'ID (lowercase, hyphen)',
  'settings.atendimento.faqTopico': 'Topic',
  'settings.atendimento.faqPalavras': 'Keywords (comma separated)',
  'settings.atendimento.faqResposta': 'Default answer',
  'settings.atendimento.addFaq': '+ Add FAQ',
  'settings.atendimento.editFaq': 'Edit',
  'settings.atendimento.removeFaq': 'Remove',
  'settings.atendimento.saveBase': 'Save base',
  'settings.atendimento.baseSaved': 'Base saved successfully.',
  'settings.atendimento.limiar': 'Cut-off threshold (0–1)',
  'settings.atendimento.topK': 'Maximum FAQs per search',
  'settings.atendimento.clienteNome': 'Customer name',
  'settings.atendimento.clienteId': 'Customer ID',
  'settings.atendimento.clienteTelefone': 'Phone',
  'settings.atendimento.mensagem': 'Customer message',
  'settings.atendimento.classificarBtn': 'Classify',
  'settings.atendimento.intencao': 'Intent',
  'settings.atendimento.urgencia': 'Urgency',
  'settings.atendimento.justificativa': 'Rationale',
  'settings.atendimento.resposta': 'Suggested answer',
  'settings.atendimento.naoCoberto':
    'Not covered by the base — answer manually.',
  'settings.atendimento.trechos': 'Matched FAQs',
  'settings.atendimento.transbordar': 'Escalate to a human',
  'settings.atendimento.motivo': 'Reason',
  'settings.atendimento.acao': 'Suggested action',
  'settings.atendimento.gerarTicket': 'Create ticket',
  'settings.atendimento.ticketGerado':
    'Ticket {id} created and saved to history.',
  'settings.atendimento.semResultado': 'Send a message to classify.',
  'settings.atendimento.regrasIntro':
    'Turn each escalation rule on or off. They are applied in this order.',
  'settings.atendimento.regraReclamacao':
    'Critical complaint always escalates to a human',
  'settings.atendimento.regraTermos':
    'Critical terms in urgent messages force escalation',
  'settings.atendimento.regraSemCobertura':
    'No coverage in the base forces escalation',
  'settings.atendimento.regraForaEscopo':
    'Out of scope with high/critical urgency forces escalation',
  'settings.atendimento.termosCriticos': 'Critical terms (one per line)',
  'settings.atendimento.prazos': 'Deadlines by urgency',
  'settings.atendimento.saveRegras': 'Save rules',
  'settings.atendimento.regrasSaved': 'Rules saved successfully.',
  'settings.atendimento.exportCsv': 'Export CSV',
  'settings.atendimento.clearHistory': 'Clear history',
  'settings.atendimento.emptyHistory': 'No tickets recorded yet.',
  'settings.atendimento.aberto': 'OPEN',
  'settings.atendimento.tabPainel': 'Dashboard',
  'settings.atendimento.selecionarApp': 'Support source app',
  'settings.atendimento.todosApps': 'All apps',
  'settings.atendimento.statsIntro': 'Support control per app:',
  'settings.atendimento.statTickets': 'Tickets',
  'settings.atendimento.statTransbordados': 'Escalated',
  'settings.atendimento.statAuto': 'Auto-answered',
  'settings.atendimento.statIntencao': 'Top intent',
  'settings.atendimento.statUltimo': 'Last ticket',
  'settings.atendimento.semTickets': 'No tickets.',
  'settings.atendimento.nenhumApp':
    'No app configured. Add services in the sidebar to control support for each one.',
  'settings.atendimento.semAppTicket': 'No app identified',
  'settings.atendimento.app': 'App',
  'settings.atendimento.tabAutomatico': 'Automatic',
  'settings.atendimento.autoIntro':
    'Messages received in the apps are classified automatically. When the base covers the topic, the reply is pre-written in the conversation — you just press Enter. When it escalates, a ticket is created.',
  'settings.atendimento.autoLigado': 'Automatic support is on',
  'settings.atendimento.autoDesligado': 'Automatic support is off',
  'settings.atendimento.autoVazio': 'No message captured yet.',
  'settings.atendimento.autoAguardando':
    'Reply pre-written — press Enter in the conversation to send.',
  'settings.atendimento.autoTransbordo':
    'Escalated — ticket created, handle it manually.',
  'settings.atendimento.autoIgnorada': 'Received while automation was off.',
  'settings.atendimento.autoRemetente': 'From',
  'settings.atendimento.autoCopiar': 'Copy reply',
  'settings.atendimento.autoDescartar': 'Discard',
  'settings.atendimento.autoLimpar': 'Clear queue',
  'settings.atendimento.autoCopiado': 'Reply copied.',
};

function merge(file, additions) {
  const raw = fs.readFileSync(file, 'utf8');
  const json = JSON.parse(raw);
  let added = 0;
  for (const [k, v] of Object.entries(additions)) {
    if (!(k in json)) added += 1;
    json[k] = v;
  }
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const indentMatch = raw.match(/^(\s+)"/m);
  const indent = indentMatch ? indentMatch[1].length : 2;
  const out =
    JSON.stringify(json, null, indent).replaceAll('\n', eol) +
    (raw.endsWith(eol) ? eol : '');
  fs.writeFileSync(file, out);
  console.log(`${file}: ${added} chaves novas`);
}

const root = 'C:/Users/JOHN/Documents/ateendi-plus/src/i18n/locales/';
merge(`${root}pt-BR.json`, PT);
merge(`${root}en-US.json`, EN);
