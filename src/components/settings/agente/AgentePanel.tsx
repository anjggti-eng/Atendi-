import { mdiCreationOutline, mdiKeyOutline, mdiOpenInNew } from '@mdi/js';
import { observer } from 'mobx-react';
import { useEffect, useState } from 'react';
import { defineMessages, useIntl } from 'react-intl';

import { MODELOS_MUSE, agenteStore } from '../../../features/agente';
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
      'Muse, o agente que ajuda você a atender melhor dentro do Ateendi+.',
  },
  heroTitulo: {
    id: 'settings.agente.heroTitulo',
    defaultMessage: 'Seu agente Muse, com a sua conta Meta',
  },
  heroTexto: {
    id: 'settings.agente.heroTexto',
    defaultMessage:
      'Cada pessoa conecta a própria conta Meta (Model API). A chave é criada em dev.meta.ai, fica criptografada neste computador e as chamadas vão direto para a Meta — nada passa pelos servidores do Ateendi+.',
  },
  comoUsarTitulo: {
    id: 'settings.agente.comoUsarTitulo',
    defaultMessage: 'Como usar',
  },
  comoUsarTexto: {
    id: 'settings.agente.comoUsarTexto',
    defaultMessage:
      'Abra o agente pelo botão de brilho na barra lateral. Ele lê a fila do atendimento, consulta a base de FAQ, classifica mensagens e pré-escreve respostas no campo de digitação da conta escolhida. Quem envia é você, com Enter.',
  },
  contaTitulo: {
    id: 'settings.agente.contaTitulo',
    defaultMessage: 'Conta Meta',
  },
  conectado: {
    id: 'settings.agente.conectado',
    defaultMessage: 'Conectado',
  },
  conectadoSemVerificar: {
    id: 'settings.agente.conectadoSemVerificar',
    defaultMessage: 'Conectado (sem verificar agora)',
  },
  chaveRecusada: {
    id: 'settings.agente.chaveRecusada',
    defaultMessage: 'Chave recusada',
  },
  contaAjuda: {
    id: 'settings.agente.contaAjuda',
    defaultMessage: 'A chave fica guardada só neste computador.',
  },
  formDica: {
    id: 'settings.agente.formDica',
    defaultMessage:
      'Ao conectar, a chave é testada na hora contra a API da Meta. Se a Meta recusar, nada é salvo.',
  },
  modeloTitulo: {
    id: 'settings.agente.modeloTitulo',
    defaultMessage: 'Modelo',
  },
  naoConectado: {
    id: 'settings.agente.naoConectado',
    defaultMessage: 'Nenhuma conta conectada',
  },
  chaveRotulo: {
    id: 'settings.agente.chaveRotulo',
    defaultMessage: 'Chave da API (Model API)',
  },
  chavePlaceholder: {
    id: 'settings.agente.chavePlaceholder',
    defaultMessage: 'Cole aqui a chave criada em dev.meta.ai',
  },
  mostrar: {
    id: 'settings.agente.mostrar',
    defaultMessage: 'Mostrar',
  },
  ocultar: {
    id: 'settings.agente.ocultar',
    defaultMessage: 'Ocultar',
  },
  conectar: {
    id: 'settings.agente.conectar',
    defaultMessage: 'Conectar conta Meta',
  },
  conectando: {
    id: 'settings.agente.conectando',
    defaultMessage: 'Conectando…',
  },
  testar: {
    id: 'settings.agente.testar',
    defaultMessage: 'Testar conexão',
  },
  testando: {
    id: 'settings.agente.testando',
    defaultMessage: 'Testando…',
  },
  desconectar: {
    id: 'settings.agente.desconectar',
    defaultMessage: 'Desconectar',
  },
  trocarChave: {
    id: 'settings.agente.trocarChave',
    defaultMessage: 'Usar outra chave',
  },
  cancelarTroca: {
    id: 'settings.agente.cancelarTroca',
    defaultMessage: 'Cancelar',
  },
  criarChave: {
    id: 'settings.agente.criarChave',
    defaultMessage: 'Criar chave em dev.meta.ai',
  },
  conexaoOk: {
    id: 'settings.agente.conexaoOk',
    defaultMessage: 'Conexão com a Meta funcionando.',
  },
  contaConectada: {
    id: 'settings.agente.contaConectada',
    defaultMessage: 'Conta Meta conectada. Já pode conversar com o Muse.',
  },
  chaveSalvaOffline: {
    id: 'settings.agente.chaveSalvaOffline',
    defaultMessage:
      'Chave salva. Sem conexão com a Meta agora; vou testar de novo quando você usar o agente.',
  },
  contaDesconectada: {
    id: 'settings.agente.contaDesconectada',
    defaultMessage:
      'Conta desconectada, chave removida deste computador e conversa limpa.',
  },
  falhaTeste: {
    id: 'settings.agente.falhaTeste',
    defaultMessage:
      'Não consegui falar com a Meta agora. Verifique a internet.',
  },
  modeloAjuda: {
    id: 'settings.agente.modeloAjuda',
    defaultMessage: 'O modelo escolhido vale para as próximas mensagens.',
  },
  privacidadeTitulo: {
    id: 'settings.agente.privacidadeTitulo',
    defaultMessage: 'Privacidade, custos e limites',
  },
  privacidade1: {
    id: 'settings.agente.privacidade1',
    defaultMessage:
      'A chave fica criptografada no cofre do sistema operacional (DPAPI no Windows, Keychain no macOS, libsecret no Linux) e não é exibida de volta. Apagar a conta nas configurações remove a chave do computador.',
  },
  privacidade2: {
    id: 'settings.agente.privacidade2',
    defaultMessage:
      'Quando você usa o agente, o texto que digita e o contexto consultado (fila do atendimento, FAQs) são enviados à Meta para gerar a resposta. Sem usar o agente, nada é enviado.',
  },
  privacidade3: {
    id: 'settings.agente.privacidade3',
    defaultMessage:
      'O uso e a cobrança da Model API ficam na sua conta Meta. Limites de uso também são os da sua conta.',
  },
  privacidade4: {
    id: 'settings.agente.privacidade4',
    defaultMessage:
      'O agente apenas pré-escreve rascunhos no campo de digitação. Nenhuma mensagem é enviada automaticamente.',
  },
  ferramentasTitulo: {
    id: 'settings.agente.ferramentasTitulo',
    defaultMessage: 'O que o agente pode fazer',
  },
  ferramentaFilaTitulo: {
    id: 'settings.agente.ferramentaFilaTitulo',
    defaultMessage: 'Ler a fila do atendimento',
  },
  ferramentaFilaTexto: {
    id: 'settings.agente.ferramentaFilaTexto',
    defaultMessage:
      'Lista as contas conectadas e as mensagens recentes capturadas, com status e resposta sugerida.',
  },
  ferramentaFaqTitulo: {
    id: 'settings.agente.ferramentaFaqTitulo',
    defaultMessage: 'Consultar a base de FAQ',
  },
  ferramentaFaqTexto: {
    id: 'settings.agente.ferramentaFaqTexto',
    defaultMessage:
      'Busca na base de perguntas frequentes e diz se o assunto está coberto.',
  },
  ferramentaClassificarTitulo: {
    id: 'settings.agente.ferramentaClassificarTitulo',
    defaultMessage: 'Classificar mensagens',
  },
  ferramentaClassificarTexto: {
    id: 'settings.agente.ferramentaClassificarTexto',
    defaultMessage:
      'Mostra intenção, urgência e justificativa pelas regras do atendimento.',
  },
  ferramentaRascunhoTitulo: {
    id: 'settings.agente.ferramentaRascunhoTitulo',
    defaultMessage: 'Pré-escrever respostas',
  },
  ferramentaRascunhoTexto: {
    id: 'settings.agente.ferramentaRascunhoTexto',
    defaultMessage:
      'Coloca o rascunho no campo de digitação da conta escolhida, sem enviar.',
  },
});

const AgentePanel = observer(function AgentePanel() {
  const intl = useIntl();
  const [chave, setChave] = useState('');
  const [mostrarChave, setMostrarChave] = useState(false);
  const [trocarChave, setTrocarChave] = useState(false);
  const [feedback, setFeedback] = useState<{
    tipo: 'ok' | 'erro';
    texto: string;
  } | null>(null);

  useEffect(() => {
    agenteStore.inicializar();
  }, []);

  const { conectado, mascarada, testando, modelo, statusConexao, erro } =
    agenteStore;

  const conectar = async () => {
    if (!chave.trim() || testando) return;
    setFeedback(null);
    const r = await agenteStore.conectar(chave);
    if (r.ok) {
      setChave('');
      setMostrarChave(false);
      setTrocarChave(false);
      const semRede = agenteStore.statusConexao !== 'ok';
      setFeedback({
        tipo: 'ok',
        texto: semRede
          ? intl.formatMessage(messages.chaveSalvaOffline)
          : intl.formatMessage(messages.contaConectada),
      });
    }
  };

  const testar = async () => {
    setFeedback(null);
    const ok = await agenteStore.testar();
    setFeedback(
      ok
        ? { tipo: 'ok', texto: intl.formatMessage(messages.conexaoOk) }
        : {
            tipo: 'erro',
            texto: agenteStore.erro ?? intl.formatMessage(messages.falhaTeste),
          },
    );
  };

  const desconectar = async () => {
    setFeedback(null);
    await agenteStore.desconectar();
    setFeedback({
      tipo: 'ok',
      texto: intl.formatMessage(messages.contaDesconectada),
    });
  };

  const mostrarFormulario = !conectado || trocarChave;

  return (
    <div className="settings__main">
      <div className="settings__header">
        <span className="settings__header-item">
          {intl.formatMessage(messages.titulo)}
        </span>
      </div>
      <div className="settings__body">
        <div className="agente-painel">
          <div className="agente-painel__hero">
            <span className="agente-painel__hero-icone" aria-hidden="true">
              <Icon icon={mdiCreationOutline} size={1.45} />
            </span>
            <div className="agente-painel__hero-texto">
              <p className="agente-painel__subtitulo">
                {intl.formatMessage(messages.subtitulo)}
              </p>
              <h2>{intl.formatMessage(messages.heroTitulo)}</h2>
              <p>{intl.formatMessage(messages.heroTexto)}</p>
            </div>
          </div>

          <section className="agente-painel__card">
            <header className="agente-painel__card-head">
              <h3>{intl.formatMessage(messages.contaTitulo)}</h3>
              {conectado ? (
                <span
                  className={`agente-painel__badge${
                    statusConexao === 'erro' ? ' is-erro' : ''
                  }`}
                >
                  <span className="agente-painel__dot" aria-hidden="true" />
                  {statusConexao === 'ok'
                    ? intl.formatMessage(messages.conectado)
                    : statusConexao === 'erro'
                      ? intl.formatMessage(messages.chaveRecusada)
                      : intl.formatMessage(messages.conectadoSemVerificar)}
                </span>
              ) : (
                <span className="agente-painel__badge is-off">
                  {intl.formatMessage(messages.naoConectado)}
                </span>
              )}
            </header>

            {conectado && !trocarChave && (
              <div className="agente-painel__conta">
                <div className="agente-painel__conta-chave">
                  <span className="agente-painel__rotulo">
                    {intl.formatMessage(messages.chaveRotulo)}
                  </span>
                  <code>{mascarada}</code>
                  <small>{intl.formatMessage(messages.contaAjuda)}</small>
                </div>
                <div className="agente-painel__acoes">
                  <button
                    type="button"
                    className="franz-form__button agente-painel__botao"
                    onClick={testar}
                    disabled={testando}
                  >
                    {testando
                      ? intl.formatMessage(messages.testando)
                      : intl.formatMessage(messages.testar)}
                  </button>
                  <button
                    type="button"
                    className="franz-form__button franz-form__button--secondary agente-painel__botao"
                    onClick={desconectar}
                    disabled={testando}
                  >
                    {intl.formatMessage(messages.desconectar)}
                  </button>
                  <button
                    type="button"
                    className="agente-painel__link"
                    onClick={() => {
                      setTrocarChave(true);
                      setFeedback(null);
                    }}
                  >
                    {intl.formatMessage(messages.trocarChave)}
                  </button>
                </div>
              </div>
            )}

            {mostrarFormulario && (
              <div className="agente-painel__form">
                <label
                  className="agente-painel__campo"
                  htmlFor="agente-painel-chave"
                >
                  <span>{intl.formatMessage(messages.chaveRotulo)}</span>
                  <div className="agente-painel__campo-linha">
                    <input
                      id="agente-painel-chave"
                      type={mostrarChave ? 'text' : 'password'}
                      value={chave}
                      spellCheck={false}
                      autoComplete="off"
                      placeholder={intl.formatMessage(
                        messages.chavePlaceholder,
                      )}
                      onChange={e => setChave(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') conectar();
                      }}
                    />
                    <button
                      type="button"
                      className="agente-painel__olho"
                      onClick={() => setMostrarChave(v => !v)}
                      aria-label={
                        mostrarChave
                          ? intl.formatMessage(messages.ocultar)
                          : intl.formatMessage(messages.mostrar)
                      }
                    >
                      {mostrarChave
                        ? intl.formatMessage(messages.ocultar)
                        : intl.formatMessage(messages.mostrar)}
                    </button>
                  </div>
                </label>

                <div className="agente-painel__form-acoes">
                  <button
                    type="button"
                    className="franz-form__button agente-painel__botao"
                    onClick={conectar}
                    disabled={!chave.trim() || testando}
                  >
                    <Icon icon={mdiKeyOutline} size={0.95} />
                    {testando
                      ? intl.formatMessage(messages.conectando)
                      : intl.formatMessage(messages.conectar)}
                  </button>
                  <button
                    type="button"
                    className="agente-painel__link"
                    onClick={() => openExternalUrl('https://dev.meta.ai', true)}
                  >
                    {intl.formatMessage(messages.criarChave)}
                    <Icon icon={mdiOpenInNew} size={0.8} />
                  </button>
                  {conectado && trocarChave && (
                    <button
                      type="button"
                      className="agente-painel__link"
                      onClick={() => {
                        setTrocarChave(false);
                        setChave('');
                        setMostrarChave(false);
                      }}
                      disabled={testando}
                    >
                      {intl.formatMessage(messages.cancelarTroca)}
                    </button>
                  )}
                </div>

                <p className="agente-painel__dica">
                  {intl.formatMessage(messages.formDica)}
                </p>
              </div>
            )}

            {erro && (
              <p className="agente-painel__erro" role="alert">
                {erro}
              </p>
            )}
            {feedback && (
              <p
                className={
                  feedback.tipo === 'ok'
                    ? 'agente-painel__sucesso'
                    : 'agente-painel__erro'
                }
                role={feedback.tipo === 'ok' ? 'status' : 'alert'}
              >
                {feedback.texto}
              </p>
            )}
          </section>

          <section className="agente-painel__card">
            <header className="agente-painel__card-head">
              <h3>{intl.formatMessage(messages.modeloTitulo)}</h3>
              <span className="agente-painel__card-nota">
                {intl.formatMessage(messages.modeloAjuda)}
              </span>
            </header>
            <div
              className="agente-painel__modelos"
              role="radiogroup"
              aria-label={intl.formatMessage(messages.modeloTitulo)}
            >
              {MODELOS_MUSE.map(m => {
                const ativo = modelo === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    className={`agente-painel__modelo${
                      ativo ? ' is-selecionado' : ''
                    }`}
                    onClick={() => agenteStore.setModelo(m.id)}
                  >
                    <span
                      className="agente-painel__modelo-radio"
                      aria-hidden="true"
                    />
                    <span className="agente-painel__modelo-texto">
                      <strong>{m.nome}</strong>
                      <code>{m.id}</code>
                      <small>{m.resumo}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="agente-painel__card">
            <header className="agente-painel__card-head">
              <h3>{intl.formatMessage(messages.ferramentasTitulo)}</h3>
            </header>
            <div className="agente-painel__ferramentas">
              <div className="agente-painel__ferramenta">
                <strong>
                  {intl.formatMessage(messages.ferramentaFilaTitulo)}
                </strong>
                <p>{intl.formatMessage(messages.ferramentaFilaTexto)}</p>
              </div>
              <div className="agente-painel__ferramenta">
                <strong>
                  {intl.formatMessage(messages.ferramentaFaqTitulo)}
                </strong>
                <p>{intl.formatMessage(messages.ferramentaFaqTexto)}</p>
              </div>
              <div className="agente-painel__ferramenta">
                <strong>
                  {intl.formatMessage(messages.ferramentaClassificarTitulo)}
                </strong>
                <p>{intl.formatMessage(messages.ferramentaClassificarTexto)}</p>
              </div>
              <div className="agente-painel__ferramenta">
                <strong>
                  {intl.formatMessage(messages.ferramentaRascunhoTitulo)}
                </strong>
                <p>{intl.formatMessage(messages.ferramentaRascunhoTexto)}</p>
              </div>
            </div>
            <p className="agente-painel__como-usar">
              <strong>{intl.formatMessage(messages.comoUsarTitulo)}:</strong>{' '}
              {intl.formatMessage(messages.comoUsarTexto)}
            </p>
          </section>

          <section className="agente-painel__card">
            <header className="agente-painel__card-head">
              <h3>{intl.formatMessage(messages.privacidadeTitulo)}</h3>
            </header>
            <ul className="agente-painel__lista">
              <li>{intl.formatMessage(messages.privacidade1)}</li>
              <li>{intl.formatMessage(messages.privacidade2)}</li>
              <li>{intl.formatMessage(messages.privacidade3)}</li>
              <li>{intl.formatMessage(messages.privacidade4)}</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
});

export default AgentePanel;
