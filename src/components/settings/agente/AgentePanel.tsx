import { mdiCreationOutline, mdiKeyOutline, mdiOpenInNew } from '@mdi/js';
import { observer } from 'mobx-react';
import { useEffect, useState } from 'react';
import { defineMessages, useIntl } from 'react-intl';

import { agenteStore } from '../../../features/agente';
import { openExternalUrl } from '../../../helpers/url-helpers';
import Icon from '../../ui/icon';

const messages = defineMessages({
  titulo: {
    id: 'settings.agente.titulo',
    defaultMessage: 'Agente IA',
  },
  subtitulo: {
    id: 'settings.agente.subtitulo',
    defaultMessage:
      'Agente integrado às suas abas. Conecte uma LLM (pode ser grátis) para ler a fila e rascunhar respostas.',
  },
  heroTitulo: {
    id: 'settings.agente.heroTitulo',
    defaultMessage: 'Agente integrado, com a sua própria conta',
  },
  heroTexto: {
    id: 'settings.agente.heroTexto',
    defaultMessage:
      'Escolha um provedor, cole a chave da sua conta e pronto. A chave fica criptografada neste computador e as chamadas vão direto do seu PC para o provedor. Nada passa pelos servidores do Ateendi+.',
  },
  statusConectado: {
    id: 'settings.agente.statusConectado',
    defaultMessage: 'Conectado',
  },
  statusDesconectado: {
    id: 'settings.agente.statusDesconectado',
    defaultMessage: 'Nenhuma chave conectada',
  },
  provedor: {
    id: 'settings.agente.provedor',
    defaultMessage: 'Provedor',
  },
  baseUrl: {
    id: 'settings.agente.baseUrl',
    defaultMessage: 'Base URL (OpenAI-compatible)',
  },
  modelo: {
    id: 'settings.agente.modelo',
    defaultMessage: 'Modelo',
  },
  modeloLivre: {
    id: 'settings.agente.modeloLivre',
    defaultMessage: 'Ou digite o nome do modelo',
  },
  chave: {
    id: 'settings.agente.chave',
    defaultMessage: 'Chave da API',
  },
  chavePlaceholder: {
    id: 'settings.agente.chavePlaceholder',
    defaultMessage: 'Cole aqui a chave da sua conta',
  },
  conectar: {
    id: 'settings.agente.conectar',
    defaultMessage: 'Conectar',
  },
  conectando: {
    id: 'settings.agente.conectando',
    defaultMessage: 'Conectando…',
  },
  desconectar: {
    id: 'settings.agente.desconectar',
    defaultMessage: 'Desconectar',
  },
  abrirSite: {
    id: 'settings.agente.abrirSite',
    defaultMessage: 'Gerar chave no provedor',
  },
  testar: {
    id: 'settings.agente.testar',
    defaultMessage: 'Testar conexão',
  },
  testando: {
    id: 'settings.agente.testando',
    defaultMessage: 'Testando…',
  },
  conectadoOk: {
    id: 'settings.agente.conectadoOk',
    defaultMessage: 'Conexão OK. O agente já pode responder.',
  },
  erroPadrao: {
    id: 'settings.agente.erroPadrao',
    defaultMessage: 'Não foi possível conectar. Confira a chave e a Base URL.',
  },
  notaSeguranca: {
    id: 'settings.agente.notaSeguranca',
    defaultMessage:
      'O agente só rascunha respostas no campo de digitação. Nada é enviado automaticamente.',
  },
  ferramentasTitulo: {
    id: 'settings.agente.ferramentasTitulo',
    defaultMessage: 'O que o agente pode fazer',
  },
  f1: {
    id: 'settings.agente.f1',
    defaultMessage: 'Ler as contas/abas conectadas',
  },
  f2: { id: 'settings.agente.f2', defaultMessage: 'Consultar sua base de FAQ' },
  f3: { id: 'settings.agente.f3', defaultMessage: 'Classificar mensagens' },
  f4: {
    id: 'settings.agente.f4',
    defaultMessage: 'Rascunhar resposta no campo (você aperta Enter)',
  },
});

const AgentePanel = observer(function AgentePanel() {
  const intl = useIntl();
  const [chave, setChave] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [testando, setTestando] = useState(false);
  const [msgOk, setMsgOk] = useState('');

  useEffect(() => {
    agenteStore.iniciar();
  }, []);

  const { provedor } = agenteStore;

  const conectar = async () => {
    if (!chave.trim() || carregando) return;
    setCarregando(true);
    setMsgOk('');
    const ok = await agenteStore.conectar(chave);
    setCarregando(false);
    if (ok) {
      setChave('');
      setMsgOk(intl.formatMessage(messages.conectadoOk));
    }
  };

  const testar = async () => {
    setTestando(true);
    setMsgOk('');
    try {
      const r = await window['ferdium'].agenteTestarChave({
        baseUrl: agenteStore.baseUrlEfetiva,
      });
      if (r.ok) setMsgOk(intl.formatMessage(messages.conectadoOk));
      else agenteStore.erroConexao = intl.formatMessage(messages.erroPadrao);
    } catch {
      agenteStore.erroConexao = intl.formatMessage(messages.erroPadrao);
    } finally {
      setTestando(false);
    }
  };

  return (
    <div className="settings__main">
      <div className="settings__header">
        <span className="settings__header-item">
          {intl.formatMessage(messages.titulo)}
        </span>
      </div>
      <div className="settings__body">
        <p className="settings__message">
          {intl.formatMessage(messages.subtitulo)}
        </p>

        <div className="agente-painel">
          <div className="agente-painel__hero">
            <div className="agente-painel__hero-icone" aria-hidden="true">
              <Icon icon={mdiCreationOutline} size={1.4} />
            </div>
            <div>
              <h2>{intl.formatMessage(messages.heroTitulo)}</h2>
              <p>{intl.formatMessage(messages.heroTexto)}</p>
            </div>
          </div>

          <div className="agente-painel__card">
            <div className="agente-painel__status">
              <span
                className={`agente-painel__badge ${agenteStore.conectado ? 'is-ok' : ''}`}
              >
                {agenteStore.conectado
                  ? `${intl.formatMessage(messages.statusConectado)} ${agenteStore.sufixoChave}`
                  : intl.formatMessage(messages.statusDesconectado)}
              </span>
            </div>

            <label className="agente-painel__campo" htmlFor="agente-provedor">
              <span>{intl.formatMessage(messages.provedor)}</span>
              <select
                id="agente-provedor"
                value={agenteStore.provedorId}
                onChange={e => agenteStore.definirProvedor(e.target.value)}
              >
                {agenteStore.provedores.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>

            <label className="agente-painel__campo" htmlFor="agente-baseurl">
              <span>{intl.formatMessage(messages.baseUrl)}</span>
              <input
                id="agente-baseurl"
                type="text"
                value={agenteStore.baseUrl}
                onChange={e => agenteStore.definirBaseUrl(e.target.value)}
                placeholder="https://api.groq.com/openai/v1"
                spellCheck={false}
                autoComplete="off"
              />
            </label>

            <label className="agente-painel__campo" htmlFor="agente-modelo">
              <span>{intl.formatMessage(messages.modelo)}</span>
              {provedor.modelos.length > 0 ? (
                <select
                  id="agente-modelo"
                  value={agenteStore.modelo}
                  onChange={e => agenteStore.definirModelo(e.target.value)}
                >
                  {provedor.modelos.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.nome} — {m.id}
                    </option>
                  ))}
                </select>
              ) : null}
              <input
                type="text"
                value={agenteStore.modelo}
                onChange={e => agenteStore.definirModelo(e.target.value)}
                placeholder={intl.formatMessage(messages.modeloLivre)}
                spellCheck={false}
                autoComplete="off"
              />
            </label>

            <label
              className="agente-painel__campo"
              htmlFor="agente-painel-chave"
            >
              <span>{intl.formatMessage(messages.chave)}</span>
              <input
                id="agente-painel-chave"
                type="password"
                value={chave}
                onChange={e => setChave(e.target.value)}
                placeholder={intl.formatMessage(messages.chavePlaceholder)}
                spellCheck={false}
                autoComplete="off"
              />
            </label>

            <p className="agente-painel__dica">{provedor.ajudaChave}</p>

            {agenteStore.erroConexao ? (
              <p className="agente-painel__erro" role="alert">
                {agenteStore.erroConexao}
              </p>
            ) : null}
            {msgOk ? <p className="agente-painel__sucesso">{msgOk}</p> : null}

            <div className="agente-painel__form-acoes">
              {agenteStore.conectado ? (
                <>
                  <button
                    type="button"
                    className="agente-painel__botao"
                    disabled={testando}
                    onClick={testar}
                  >
                    {testando
                      ? intl.formatMessage(messages.testando)
                      : intl.formatMessage(messages.testar)}
                  </button>
                  <button
                    type="button"
                    className="agente-painel__botao is-secundario"
                    onClick={() => {
                      setMsgOk('');
                      agenteStore.desconectar();
                    }}
                  >
                    {intl.formatMessage(messages.desconectar)}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="agente-painel__botao"
                  disabled={!chave.trim() || carregando}
                  onClick={conectar}
                >
                  <Icon icon={mdiKeyOutline} size={0.9} />
                  {carregando
                    ? intl.formatMessage(messages.conectando)
                    : intl.formatMessage(messages.conectar)}
                </button>
              )}

              {provedor.siteChave ? (
                <button
                  type="button"
                  className="agente-painel__link"
                  onClick={() => openExternalUrl(provedor.siteChave, true)}
                >
                  <Icon icon={mdiOpenInNew} size={0.8} />
                  {intl.formatMessage(messages.abrirSite)}
                </button>
              ) : null}
            </div>

            <p className="agente-painel__nota-seguranca">
              {intl.formatMessage(messages.notaSeguranca)}
            </p>
          </div>

          <div className="agente-painel__card">
            <h3>{intl.formatMessage(messages.ferramentasTitulo)}</h3>
            <ul className="agente-painel__lista">
              <li>{intl.formatMessage(messages.f1)}</li>
              <li>{intl.formatMessage(messages.f2)}</li>
              <li>{intl.formatMessage(messages.f3)}</li>
              <li>{intl.formatMessage(messages.f4)}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
});

export default AgentePanel;
