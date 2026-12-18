import { observer } from 'mobx-react';
import { useEffect, useState } from 'react';

import { atendimentoInbox } from '../../features/atendimento/inbox';

const NotificacaoBubble = observer(function NotificacaoBubble() {
  const n = atendimentoInbox.notificacao;
  const [visivel, setVisivel] = useState(false);
  const [atual, setAtual] = useState(n);

  useEffect(() => {
    let cleanup = () => {};
    if (n) {
      setAtual(n);
      // entra
      const tIn = window.setTimeout(() => setVisivel(true), 30);
      // sai devagar
      const tOut = window.setTimeout(() => setVisivel(false), 5200);
      const tDrop = window.setTimeout(() => {
        atendimentoInbox.dispensarNotificacao(n.id);
      }, 6200);
      cleanup = () => {
        window.clearTimeout(tIn);
        window.clearTimeout(tOut);
        window.clearTimeout(tDrop);
      };
    } else {
      setVisivel(false);
    }
    return cleanup;
  }, [n?.id]);

  if (!atual) return null;

  const texto = (atual.texto || '').trim();
  const curto = texto.length > 70 ? `${texto.slice(0, 70)}…` : texto;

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

  return (
    <button
      type="button"
      className={`atendimento-bubble ${visivel ? 'is-visivel' : ''} is-${atual.status.toLowerCase()}`}
      onClick={abrirConversa}
      aria-live="polite"
      title={texto ? `Abrir conversa: ${texto}` : 'Abrir conversa'}
    >
      <span className="atendimento-bubble__dot" aria-hidden="true">
        <span className="atendimento-bubble__dot-pulse" />
      </span>
      <span className="atendimento-bubble__corpo">
        <span className="atendimento-bubble__nome">
          {atual.remetente || 'Nova mensagem'}
        </span>
        <span className="atendimento-bubble__texto">
          {curto || 'Nova mensagem recebida'}
        </span>
      </span>
      <span className="atendimento-bubble__acao" aria-hidden="true">
        Ver
      </span>
    </button>
  );
});

export default NotificacaoBubble;
