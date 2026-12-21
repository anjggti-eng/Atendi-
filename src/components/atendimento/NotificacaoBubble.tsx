import { observer } from 'mobx-react';
import { useEffect, useState } from 'react';

import {
  type NotificacaoAtendimento,
  atendimentoInbox,
} from '../../features/atendimento/inbox';

const DURACAO_ANALISANDO = 25_000;
const DURACAO_COM_ACOES = 14_000;
const DURACAO_PADRAO = 8000;

function seloDaNotificacao(n: NotificacaoAtendimento): {
  classe: string;
  texto: string;
} {
  if (n.status === 'TRANSBORDADO') {
    return { classe: 'is-transbordo', texto: 'Precisa de humano' };
  }
  if (n.fluxoNome) {
    return { classe: 'is-ok', texto: 'Resposta pronta' };
  }
  if (n.status === 'RESPONDIDO') {
    return { classe: 'is-ok', texto: 'Coberto pela FAQ' };
  }
  return { classe: 'is-neutro', texto: 'Automático desligado' };
}

function rotuloRascunho(n: NotificacaoAtendimento): string {
  switch (n.origemRascunho) {
    case 'agente': {
      return 'Rascunho sugerido pelo agente';
    }
    case 'faq': {
      return 'Resposta da base de FAQ';
    }
    case 'fluxo': {
      return 'Resposta pronta';
    }
    default: {
      return 'Rascunho';
    }
  }
}

const NotificacaoBubble = observer(function NotificacaoBubble() {
  const n = atendimentoInbox.notificacao;
  const [visivel, setVisivel] = useState(false);
  const [atual, setAtual] = useState(n);
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    if (!n) {
      setVisivel(false);
      return () => {};
    }

    setAtual(n);
    if (pausado) {
      setVisivel(true);
      return () => {};
    }

    const temAcoes = Boolean(n.rascunho) || n.status === 'TRANSBORDADO';
    const duracao =
      n.copiloto === 'analisando'
        ? DURACAO_ANALISANDO
        : temAcoes
          ? DURACAO_COM_ACOES
          : DURACAO_PADRAO;

    // entra
    const tIn = window.setTimeout(() => setVisivel(true), 30);
    // sai devagar
    const tOut = window.setTimeout(
      () => setVisivel(false),
      Math.max(duracao - 900, 1000),
    );
    const tDrop = window.setTimeout(() => {
      atendimentoInbox.dispensarNotificacao(n.id);
    }, duracao);

    return () => {
      window.clearTimeout(tIn);
      window.clearTimeout(tOut);
      window.clearTimeout(tDrop);
    };
  }, [n, pausado]);

  if (!atual) return null;

  const texto = (atual.texto || '').trim();
  const curto = texto.length > 110 ? `${texto.slice(0, 110)}…` : texto;
  const selo = seloDaNotificacao(atual);
  const resumo = (atual.resumo || '').trim();
  const rascunho = (atual.rascunho || '').trim();
  const analisando = atual.copiloto === 'analisando';
  const erroCopiloto =
    atual.copiloto === 'erro'
      ? (atual.copilotoErro || 'O agente não conseguiu analisar.').trim()
      : '';

  const abrirConversa = () => {
    try {
      const { ferdium } = window as any;
      if (atual.servico && ferdium?.actions?.service?.setActive) {
        ferdium.actions.service.setActive({ serviceId: atual.servico });
      }
    } catch {
      // sem janela/serviço
    }
    setVisivel(false);
    window.setTimeout(
      () => atendimentoInbox.dispensarNotificacao(atual.id),
      350,
    );
  };

  const usarRascunho = () => {
    if (!atendimentoInbox.usarRascunho(atual.id)) return;
    setVisivel(false);
    window.setTimeout(
      () => atendimentoInbox.dispensarNotificacao(atual.id),
      350,
    );
  };

  const transbordar = () => {
    atendimentoInbox.transbordar(atual.id);
  };

  return (
    <div
      className={`atendimento-bubble ${visivel ? 'is-visivel' : ''} is-${atual.status.toLowerCase()}${rascunho ? ' tem-rascunho' : ''}`}
      role="dialog"
      aria-label="Notificação de atendimento"
      aria-live="polite"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocusCapture={() => setPausado(true)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPausado(false);
        }
      }}
    >
      <span className="atendimento-bubble__dot" aria-hidden="true">
        <span className="atendimento-bubble__dot-pulse" />
      </span>

      <div className="atendimento-bubble__corpo">
        <div className="atendimento-bubble__topo">
          <span className="atendimento-bubble__nome">
            {atual.remetente || 'Nova mensagem'}
          </span>
          <span className={`atendimento-bubble__selo ${selo.classe}`}>
            {selo.texto}
          </span>
        </div>

        <span className="atendimento-bubble__texto" title={texto}>
          {curto || 'Nova mensagem recebida'}
        </span>

        {analisando && (
          <span className="atendimento-bubble__copiloto is-analisando">
            <span className="atendimento-bubble__spinner" aria-hidden="true" />
            Agente analisando a mensagem…
          </span>
        )}

        {!analisando && resumo && (
          <span className="atendimento-bubble__copiloto">{resumo}</span>
        )}

        {!analisando && erroCopiloto && (
          <span className="atendimento-bubble__copiloto is-erro">
            {erroCopiloto}
          </span>
        )}

        {!analisando && rascunho && (
          <span className="atendimento-bubble__rascunho" title={rascunho}>
            <span className="atendimento-bubble__rascunho-rotulo">
              {rotuloRascunho(atual)}
            </span>
            {rascunho}
          </span>
        )}

        <div className="atendimento-bubble__acoes">
          <button
            type="button"
            className="atendimento-bubble__btn"
            onClick={abrirConversa}
          >
            Ver
          </button>
          {rascunho && (
            <button
              type="button"
              className="atendimento-bubble__btn atendimento-bubble__btn--primario"
              onClick={usarRascunho}
              title="Pré-escreve no campo da conversa; você revisa e aperta Enter"
            >
              Usar rascunho
            </button>
          )}
          {atual.status === 'TRANSBORDADO' ? (
            <span className="atendimento-bubble__ticket">
              {atual.ticketId ? `Ticket ${atual.ticketId}` : 'Transbordado'}
            </span>
          ) : (
            <button
              type="button"
              className="atendimento-bubble__btn"
              onClick={transbordar}
              title="Abrir um ticket para atendimento humano"
            >
              Transbordar
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

export default NotificacaoBubble;
