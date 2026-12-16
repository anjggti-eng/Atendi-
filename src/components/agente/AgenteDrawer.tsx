import {
  mdiClose,
  mdiCogOutline,
  mdiCreationOutline,
  mdiKeyOutline,
  mdiSendOutline,
  mdiTrashCanOutline,
} from '@mdi/js';
import { inject, observer } from 'mobx-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { defineMessages, useIntl } from 'react-intl';

import type { StoresProps } from '../../@types/ferdium-components.types';
import {
  type MensagemAgente,
  agenteDrawer,
  agenteStore,
} from '../../features/agente';
import Icon from '../ui/icon';

const messages = defineMessages({
  titulo: {
    id: 'settings.agente.drawerTitulo',
    defaultMessage: 'Agente IA',
  },
  fechar: {
    id: 'settings.agente.drawerFechar',
    defaultMessage: 'Fechar',
  },
  conectado: {
    id: 'settings.agente.drawerConectado',
    defaultMessage: 'Conta conectada',
  },
  semConexao: {
    id: 'settings.agente.drawerSemConexao',
    defaultMessage: 'Nenhuma chave conectada',
  },
  conectarTitulo: {
    id: 'settings.agente.drawerConectarTitulo',
    defaultMessage: 'Conecte sua chave de LLM',
  },
  conectarTexto: {
    id: 'settings.agente.drawerConectarTexto',
    defaultMessage:
      'Use uma chave da sua própria conta (Groq, Gemini, OpenRouter etc.). A chave fica criptografada neste computador e as chamadas vão direto para o provedor.',
  },
  conectarBotao: {
    id: 'settings.agente.drawerConectarBotao',
    defaultMessage: 'Conectar chave',
  },
  boasVindas: {
    id: 'settings.agente.drawerBoasVindas',
    defaultMessage:
      'Pergunte sobre as mensagens que chegaram, consulte a base de FAQ ou peça um rascunho de resposta. Eu só pré-escrevo no campo — quem envia é você.',
  },
  sugestao1: {
    id: 'settings.agente.drawerSugestao1',
    defaultMessage: 'Resumir as mensagens recentes',
  },
  sugestao2: {
    id: 'settings.agente.drawerSugestao2',
    defaultMessage: 'Tem mensagem sem cobertura na base?',
  },
  sugestao3: {
    id: 'settings.agente.drawerSugestao3',
    defaultMessage: 'Sugerir resposta para a última mensagem',
  },
  pensando: {
    id: 'settings.agente.drawerPensando',
    defaultMessage: 'Muse está pensando…',
  },
  limpar: {
    id: 'settings.agente.drawerLimpar',
    defaultMessage: 'Limpar conversa',
  },
  config: {
    id: 'settings.agente.drawerConfig',
    defaultMessage: 'Configurações do agente',
  },
  placeholder: {
    id: 'settings.agente.drawerPlaceholder',
    defaultMessage: 'Pergunte ao Muse…',
  },
  placeholderOff: {
    id: 'settings.agente.drawerPlaceholderOff',
    defaultMessage: 'Conecte uma chave para usar o agente',
  },
  enviar: {
    id: 'settings.agente.drawerEnviar',
    defaultMessage: 'Enviar mensagem',
  },
  entradaRotulo: {
    id: 'settings.agente.drawerEntradaRotulo',
    defaultMessage: 'Mensagem para o agente',
  },
  voce: {
    id: 'settings.agente.drawerVoce',
    defaultMessage: 'Você',
  },
  muse: {
    id: 'settings.agente.drawerMuse',
    defaultMessage: 'Agente',
  },
  ferramentaListar: {
    id: 'settings.agente.ferramentaListar',
    defaultMessage: 'leu a fila do atendimento',
  },
  ferramentaFaq: {
    id: 'settings.agente.ferramentaFaq',
    defaultMessage: 'consultou a base de FAQ',
  },
  ferramentaClassificar: {
    id: 'settings.agente.ferramentaClassificar',
    defaultMessage: 'classificou uma mensagem',
  },
  ferramentaRascunho: {
    id: 'settings.agente.ferramentaRascunho',
    defaultMessage: 'pré-escreveu uma resposta',
  },
});

const rotuloFerramenta: Record<string, keyof typeof messages> = {
  listar_fila: 'ferramentaListar',
  consultar_faq: 'ferramentaFaq',
  classificar_mensagem: 'ferramentaClassificar',
  rascunhar_resposta: 'ferramentaRascunho',
};

function iniciais(texto: string): string {
  const partes = texto.trim().split(/\s+/).slice(0, 2);
  return partes.map(p => p[0]?.toUpperCase() ?? '').join('') || '?';
}

/** Ferramentas usadas por uma mensagem, com chave única mesmo se repetirem. */
function ferramentasComChave(m: MensagemAgente) {
  const contagem = new Map<string, number>();
  return (m.ferramenta ? [m.ferramenta] : []).map(nome => {
    const vez = (contagem.get(nome) ?? 0) + 1;
    contagem.set(nome, vez);
    return { nome, chave: `${m.id}-${nome}-${vez}` };
  });
}

const AgenteDrawer = ({ actions }: Partial<StoresProps>) => {
  const intl = useIntl();
  const [texto, setTexto] = useState('');
  const [posicao, setPosicao] = useState<{
    top: number;
    left: number;
    bottom: number;
  } | null>(null);
  const corpoRef = useRef<HTMLDivElement>(null);
  const campoRef = useRef<HTMLTextAreaElement>(null);

  const { aberto } = agenteDrawer;
  const {
    conectado,
    sufixoChave: mascarada,
    mensagens,
    digitando: enviando,
    erroConexao: erro,
  } = agenteStore;

  useEffect(() => {
    agenteStore.iniciar();
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const corpo = corpoRef.current;
    if (!corpo) return;
    // Só rola quando há conversa ou enquanto o Muse está respondendo.
    if (mensagens.length === 0 && !enviando) return;
    corpo.scrollTop = corpo.scrollHeight;
  }, [aberto, mensagens.length, enviando]);

  useEffect(() => {
    if (aberto && conectado) campoRef.current?.focus();
  }, [aberto, conectado]);

  // O drawer é um portal no body (para ficar acima das configurações), então
  // copia a área do serviço: abaixo da barra de título e à direita do trilho.
  useEffect(() => {
    const medir = () => {
      const servico = document.querySelector('.app__service');
      if (!servico) return;
      const r = servico.getBoundingClientRect();
      setPosicao({
        top: r.top,
        left: r.left,
        bottom: Math.max(0, window.innerHeight - r.bottom),
      });
    };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);

  const abrirConfiguracoes = () => {
    actions?.ui.openSettings({ path: 'agente' });
    agenteDrawer.fechar();
  };

  const enviarTexto = (valor: string) => {
    const limpo = valor.trim();
    if (!limpo || enviando || !conectado) return;
    setTexto('');
    agenteStore.enviar(limpo);
  };

  const sugestoes = [
    intl.formatMessage(messages.sugestao1),
    intl.formatMessage(messages.sugestao2),
    intl.formatMessage(messages.sugestao3),
  ];
  const semConta = !conectado;

  // Portal para o body: fica acima da tela de configurações (que tem z-index
  // próprio e não é filha do layout com transform onde o drawer é montado).
  return createPortal(
    <aside
      className={`agente-drawer${aberto ? ' is-aberto' : ''}`}
      aria-hidden={!aberto}
      aria-label={intl.formatMessage(messages.titulo)}
      style={posicao ?? {}}
    >
      <header className="agente-drawer__head">
        <span className="agente-drawer__titulo">
          <span className="agente-drawer__marca" aria-hidden="true">
            <Icon icon={mdiCreationOutline} size={0.95} />
          </span>
          <span className="agente-drawer__titulo-texto">
            {intl.formatMessage(messages.titulo)}
            <small>
              {conectado
                ? `${intl.formatMessage(messages.conectado)} · ${mascarada}`
                : intl.formatMessage(messages.semConexao)}
            </small>
          </span>
        </span>
        <button
          type="button"
          className="agente-drawer__fechar"
          onClick={() => agenteDrawer.fechar()}
          aria-label={intl.formatMessage(messages.fechar)}
        >
          <Icon icon={mdiClose} size={1.1} />
        </button>
      </header>

      <div className="agente-drawer__corpo" ref={corpoRef}>
        {semConta ? (
          <div className="agente-drawer__conectar">
            <span className="agente-drawer__conectar-icone" aria-hidden="true">
              <Icon icon={mdiKeyOutline} size={1.35} />
            </span>
            <strong>{intl.formatMessage(messages.conectarTitulo)}</strong>
            <p>{intl.formatMessage(messages.conectarTexto)}</p>
            <button
              type="button"
              className="franz-form__button agente-drawer__conectar-botao"
              onClick={abrirConfiguracoes}
            >
              <Icon icon={mdiKeyOutline} size={1} />
              {intl.formatMessage(messages.conectarBotao)}
            </button>
          </div>
        ) : (
          <>
            <div className="agente-drawer__status">
              <span className="agente-drawer__status-conta">
                <span className="agente-drawer__dot" aria-hidden="true" />
                {intl.formatMessage(messages.conectado)}
                <code>{mascarada}</code>
              </span>
              <span
                className="agente-drawer__modelo"
                title={agenteStore.modelo}
              >
                {agenteStore.modelo}
              </span>
            </div>

            {erro && (
              <div className="agente-drawer__erro" role="alert">
                {erro}
              </div>
            )}

            {mensagens.length === 0 && !enviando ? (
              <div className="agente-drawer__intro">
                <span className="agente-drawer__intro-icone" aria-hidden="true">
                  <Icon icon={mdiCreationOutline} size={1.5} />
                </span>
                <p>{intl.formatMessage(messages.boasVindas)}</p>
                <div className="agente-drawer__sugestoes">
                  {sugestoes.map(s => (
                    <button
                      key={s}
                      type="button"
                      className="agente-drawer__sugestao"
                      onClick={() => enviarTexto(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div
                className="agente-drawer__mensagens"
                role="log"
                aria-live="polite"
              >
                {mensagens.map(m => {
                  const ferramentas = ferramentasComChave(m);
                  return (
                    <div
                      key={m.id}
                      className={`agente-msg agente-msg--${m.papel}${''}`}
                    >
                      <span className="agente-msg__avatar" aria-hidden="true">
                        {m.papel === 'agente' ? (
                          <Icon icon={mdiCreationOutline} size={0.85} />
                        ) : (
                          iniciais(intl.formatMessage(messages.voce))
                        )}
                      </span>
                      <div className="agente-msg__conteudo">
                        <span className="agente-msg__autor">
                          {m.papel === 'agente'
                            ? intl.formatMessage(messages.muse)
                            : intl.formatMessage(messages.voce)}
                        </span>
                        <div className="agente-msg__bolha">{m.texto}</div>
                        {ferramentas.length > 0 && (
                          <div className="agente-msg__ferramentas">
                            {ferramentas.map(({ nome, chave }) => (
                              <span
                                key={chave}
                                className="agente-msg__ferramenta"
                              >
                                {rotuloFerramenta[nome]
                                  ? intl.formatMessage(
                                      messages[rotuloFerramenta[nome]],
                                    )
                                  : nome}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {enviando && (
                  <div className="agente-msg agente-msg--assistant">
                    <span className="agente-msg__avatar" aria-hidden="true">
                      <Icon icon={mdiCreationOutline} size={0.85} />
                    </span>
                    <div className="agente-msg__conteudo">
                      <span className="agente-msg__autor">
                        {intl.formatMessage(messages.muse)}
                      </span>
                      <div className="agente-msg__bolha agente-msg__bolha--pensando">
                        <span className="agente-drawer__pontos">
                          <i />
                          <i />
                          <i />
                        </span>
                        {intl.formatMessage(messages.pensando)}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <footer className="agente-drawer__foot">
        <div className="agente-drawer__composer">
          <textarea
            ref={campoRef}
            className="agente-drawer__campo"
            rows={1}
            value={texto}
            disabled={!conectado || enviando}
            aria-label={intl.formatMessage(messages.entradaRotulo)}
            placeholder={
              conectado
                ? intl.formatMessage(messages.placeholder)
                : intl.formatMessage(messages.placeholderOff)
            }
            onChange={e => setTexto(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                enviarTexto(texto);
              }
            }}
          />
          <button
            type="button"
            className="agente-drawer__enviar"
            disabled={!conectado || enviando || !texto.trim()}
            onClick={() => enviarTexto(texto)}
            aria-label={intl.formatMessage(messages.enviar)}
            title={intl.formatMessage(messages.enviar)}
          >
            <Icon icon={mdiSendOutline} size={1.05} />
          </button>
        </div>

        <div className="agente-drawer__acoes">
          <button
            type="button"
            className="agente-drawer__acao"
            onClick={abrirConfiguracoes}
          >
            <Icon icon={mdiCogOutline} size={0.95} />
            {intl.formatMessage(messages.config)}
          </button>
          {mensagens.length > 0 && (
            <button
              type="button"
              className="agente-drawer__acao"
              onClick={() => {
                agenteStore.mensagens = [];
              }}
              disabled={enviando}
            >
              <Icon icon={mdiTrashCanOutline} size={0.95} />
              {intl.formatMessage(messages.limpar)}
            </button>
          )}
        </div>
      </footer>
    </aside>,
    document.body,
  );
};

export default inject('stores', 'actions')(observer(AgenteDrawer));
