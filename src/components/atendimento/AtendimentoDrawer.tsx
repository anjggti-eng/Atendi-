import { mdiClose, mdiCogOutline, mdiMessageProcessingOutline } from '@mdi/js';
import { inject, observer } from 'mobx-react';
import { useState } from 'react';
import { defineMessages, useIntl } from 'react-intl';

import type { StoresProps } from '../../@types/ferdium-components.types';
import {
  atendimentoDrawer,
  atendimentoInbox,
} from '../../features/atendimento';
import Icon from '../ui/icon';

// As strings de status/fila já existem no painel de Atendimento — reusamos os
// mesmos ids para o drawer e as Configurações falarem a mesma língua.
const messages = defineMessages({
  titulo: {
    id: 'settings.atendimento.drawerTitulo',
    defaultMessage: 'Resposta automática',
  },
  fechar: {
    id: 'settings.atendimento.drawerFechar',
    defaultMessage: 'Fechar',
  },
  pendentes: {
    id: 'settings.atendimento.drawerPendentes',
    defaultMessage: 'Aguardando Enter',
  },
  transbordados: {
    id: 'settings.atendimento.drawerTransbordados',
    defaultMessage: 'Transbordados',
  },
  total: {
    id: 'settings.atendimento.drawerTotal',
    defaultMessage: 'Na fila',
  },
  vazioHint: {
    id: 'settings.atendimento.drawerVazioHint',
    defaultMessage:
      'Abra o WhatsApp ou o Telegram na barra lateral e faça login — as mensagens reais aparecem aqui assim que chegarem.',
  },
  config: {
    id: 'settings.atendimento.drawerConfig',
    defaultMessage: 'Configurações completas',
  },
  autoLigado: {
    id: 'settings.atendimento.autoLigado',
    defaultMessage: 'Atendimento automático ligado',
  },
  autoDesligado: {
    id: 'settings.atendimento.autoDesligado',
    defaultMessage: 'Atendimento automático desligado',
  },
  autoVazio: {
    id: 'settings.atendimento.autoVazio',
    defaultMessage: 'Nenhuma mensagem capturada ainda.',
  },
  autoAguardando: {
    id: 'settings.atendimento.autoAguardando',
    defaultMessage:
      'Resposta pré-escrita — aperte Enter na conversa para enviar.',
  },
  autoTransbordo: {
    id: 'settings.atendimento.autoTransbordo',
    defaultMessage: 'Transbordado — ticket gerado, atenda manualmente.',
  },
  autoIgnorada: {
    id: 'settings.atendimento.autoIgnorada',
    defaultMessage: 'Recebida com automação desligada.',
  },
  autoRemetente: {
    id: 'settings.atendimento.autoRemetente',
    defaultMessage: 'De',
  },
  autoCopiar: {
    id: 'settings.atendimento.autoCopiar',
    defaultMessage: 'Copiar resposta',
  },
  autoCopiado: {
    id: 'settings.atendimento.autoCopiado',
    defaultMessage: 'Resposta copiada.',
  },
  autoDescartar: {
    id: 'settings.atendimento.autoDescartar',
    defaultMessage: 'Descartar',
  },
  autoLimpar: {
    id: 'settings.atendimento.autoLimpar',
    defaultMessage: 'Limpar fila',
  },
  resposta: {
    id: 'settings.atendimento.resposta',
    defaultMessage: 'Resposta sugerida',
  },
  semAppTicket: {
    id: 'settings.atendimento.appDesconhecido',
    defaultMessage: 'App desconhecido',
  },
});

// stores/actions chegam do Provider via inject — declarados opcionais.
/** Classe CSS do badge de status da fila. */
const statusClass = (status: string) =>
  status === 'TRANSBORDADO'
    ? 'atendimento__badge--transbordo'
    : status === 'RESPONDIDO'
      ? 'atendimento__badge--ok'
      : 'atendimento__badge--fora_de_escopo';

const AtendimentoDrawer = ({ stores, actions }: Partial<StoresProps>) => {
  const intl = useIntl();

  const servicos = (stores?.services?.all ?? []).filter(s => !s.isTodosService);
  const nomeApp = (id?: string) => {
    if (!id) return intl.formatMessage(messages.semAppTicket);
    const svc = servicos.find(s => s.id === id);
    return svc ? svc.name : id;
  };

  const { mensagens } = atendimentoInbox;
  const { aberto } = atendimentoDrawer;
  const ligado = atendimentoInbox.autoAtivo;
  const [aviso, setAviso] = useState<string | null>(null);

  const statusLabel = (status: string) =>
    status === 'TRANSBORDADO'
      ? intl.formatMessage(messages.autoTransbordo)
      : status === 'RESPONDIDO'
        ? intl.formatMessage(messages.autoAguardando)
        : intl.formatMessage(messages.autoIgnorada);

  return (
    <aside
      className={`atendimento-drawer${aberto ? ' is-aberto' : ''}`}
      aria-hidden={!aberto}
      aria-label={intl.formatMessage(messages.titulo)}
    >
      <header className="atendimento-drawer__head">
        <span className="atendimento-drawer__titulo">
          <Icon icon={mdiMessageProcessingOutline} size={1.15} />
          {intl.formatMessage(messages.titulo)}
        </span>
        <button
          type="button"
          className="atendimento-drawer__fechar"
          onClick={() => atendimentoDrawer.fechar()}
          aria-label={intl.formatMessage(messages.fechar)}
        >
          <Icon icon={mdiClose} size={1.1} />
        </button>
      </header>

      <div className="atendimento-drawer__corpo">
        <div className="atendimento-drawer__controles">
          <button
            type="button"
            className={`franz-form__button${ligado ? '' : ' franz-form__button--secondary'}`}
            onClick={() => atendimentoInbox.setAutoAtivo(!ligado)}
          >
            {ligado
              ? intl.formatMessage(messages.autoLigado)
              : intl.formatMessage(messages.autoDesligado)}
          </button>
          <button
            type="button"
            className="franz-form__button franz-form__button--secondary"
            onClick={() => {
              atendimentoInbox.limpar();
              setAviso(null);
            }}
            disabled={mensagens.length === 0}
          >
            {intl.formatMessage(messages.autoLimpar)}
          </button>
        </div>

        <div className="atendimento-drawer__stats">
          <span className="atendimento-drawer__stat">
            <b>{atendimentoInbox.pendentes.length}</b>
            {intl.formatMessage(messages.pendentes)}
          </span>
          <span className="atendimento-drawer__stat">
            <b>{atendimentoInbox.transbordadas.length}</b>
            {intl.formatMessage(messages.transbordados)}
          </span>
          <span className="atendimento-drawer__stat">
            <b>{mensagens.length}</b>
            {intl.formatMessage(messages.total)}
          </span>
        </div>

        {atendimentoInbox.ultimoErro && (
          <div className="atendimento__erro">{atendimentoInbox.ultimoErro}</div>
        )}
        {aviso && <div className="atendimento__aviso">{aviso}</div>}

        {mensagens.length === 0 ? (
          <div className="atendimento-drawer__vazio">
            <p className="settings__message">
              {intl.formatMessage(messages.autoVazio)}
            </p>
            <p className="settings__message">
              {intl.formatMessage(messages.vazioHint)}
            </p>
          </div>
        ) : (
          <ul className="atendimento__tickets">
            {mensagens.map(m => (
              <li key={m.id} className="atendimento__ticket">
                <div className="atendimento__ticket-head">
                  <strong>
                    {intl.formatMessage(messages.autoRemetente)}:{' '}
                    {m.remetente || intl.formatMessage(messages.semAppTicket)}
                  </strong>
                  <span className="atendimento__faq-id">
                    {nomeApp(m.servico)}
                  </span>
                  <span
                    className={`atendimento__badge ${statusClass(m.status)}`}
                  >
                    {statusLabel(m.status)}
                  </span>
                </div>

                <p className="settings__message">{m.texto}</p>

                {m.respostaEnviada && (
                  <p className="atendimento__faq-palavras">
                    <strong>{intl.formatMessage(messages.resposta)}:</strong>{' '}
                    {m.respostaEnviada}
                  </p>
                )}

                <div className="atendimento__acoes">
                  {m.respostaEnviada && (
                    <button
                      type="button"
                      className="franz-form__button franz-form__button--secondary"
                      onClick={() => {
                        navigator.clipboard
                          ?.writeText(m.respostaEnviada ?? '')
                          .then(() =>
                            setAviso(intl.formatMessage(messages.autoCopiado)),
                          )
                          .catch(() => setAviso('Clipboard indisponível'));
                      }}
                    >
                      {intl.formatMessage(messages.autoCopiar)}
                    </button>
                  )}
                  <button
                    type="button"
                    className="franz-form__button franz-form__button--secondary"
                    onClick={() => atendimentoInbox.descartar(m.id)}
                  >
                    {intl.formatMessage(messages.autoDescartar)}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <footer className="atendimento-drawer__foot">
        <button
          type="button"
          className="franz-form__button franz-form__button--secondary"
          onClick={() => {
            actions?.ui.openSettings({ path: 'atendimento' });
            atendimentoDrawer.fechar();
          }}
        >
          <Icon icon={mdiCogOutline} size={1} />
          {intl.formatMessage(messages.config)}
        </button>
      </footer>
    </aside>
  );
};

export default inject('stores', 'actions')(observer(AtendimentoDrawer));
