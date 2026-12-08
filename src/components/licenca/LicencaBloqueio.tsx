import { observer } from 'mobx-react';
import { useState } from 'react';
import { defineMessages, useIntl } from 'react-intl';

import { copiarTexto } from '../../features/licenca/copiar';
import { licencaStore } from '../../features/licenca/licenca';

const messages = defineMessages({
  titulo: {
    id: 'licenca.bloqueio.titulo',
    defaultMessage: 'Ateendi+',
  },
  subtitulo: {
    id: 'licenca.bloqueio.subtitulo',
    defaultMessage: 'Período gratuito encerrado',
  },
  texto: {
    id: 'licenca.bloqueio.texto',
    defaultMessage:
      'Os 7 dias grátis do Ateendi+ terminaram. Digite a chave de licença para liberar o aplicativo. Ela é válida pelo tempo do plano contratado (1 mês, 6 meses ou 1 ano).',
  },
  campo: {
    id: 'licenca.bloqueio.campo',
    defaultMessage: 'Chave de licença',
  },
  ativar: {
    id: 'licenca.bloqueio.ativar',
    defaultMessage: 'Ativar',
  },
  ativarAguardando: {
    id: 'licenca.bloqueio.ativarAguardando',
    defaultMessage: 'Verificando…',
  },
  placeholder: {
    id: 'licenca.bloqueio.placeholder',
    defaultMessage: 'ATP1.…',
  },
  erroFormato: {
    id: 'licenca.bloqueio.erroFormato',
    defaultMessage: 'Chave inválida. Confira se copiou a chave inteira.',
  },
  erroAssinatura: {
    id: 'licenca.bloqueio.erroAssinatura',
    defaultMessage: 'Chave não reconhecida. Ela não foi emitida para você.',
  },
  erroExpirada: {
    id: 'licenca.bloqueio.erroExpirada',
    defaultMessage: 'Esta licença já expirou. Renove o plano para continuar.',
  },
  erroMaquina: {
    id: 'licenca.bloqueio.erroMaquina',
    defaultMessage:
      'Esta licença foi emitida para outro computador. Peça uma chave usando o código acima.',
  },
  codigoRotulo: {
    id: 'licenca.bloqueio.codigoRotulo',
    defaultMessage: 'Código deste computador',
  },
  codigoAjuda: {
    id: 'licenca.bloqueio.codigoAjuda',
    defaultMessage:
      'Envie este código ao suporte junto com o comprovante para receber a chave deste PC.',
  },
  copiar: {
    id: 'licenca.bloqueio.copiar',
    defaultMessage: 'Copiar',
  },
  copiado: {
    id: 'licenca.bloqueio.copiado',
    defaultMessage: 'Copiado!',
  },
  contato: {
    id: 'licenca.bloqueio.contato',
    defaultMessage:
      'Não tem uma chave? Adquira um plano com o suporte e receba a sua.',
  },
});

/**
 * Overlay de bloqueio que cobre o APP INTEIRO quando o trial de 7 dias
 * expira (ou quando a licença vence). Não é possível fechar sem uma chave
 * válida — é o "firewall" do Ateendi+.
 */
const LicencaBloqueio = observer(function LicencaBloqueio() {
  const intl = useIntl();
  const [chave, setChave] = useState('');
  const [verificando, setVerificando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  if (!licencaStore.bloqueada) return null;

  const erro = licencaStore.erroAtivacao;

  const copiarCodigo = async () => {
    const ok = await copiarTexto(licencaStore.codigoComputador);
    if (!ok) return;
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2000);
  };

  const ativar = () => {
    if (!chave.trim() || verificando) return;
    setVerificando(true);
    // Verificação local é síncrona; o "…" só evita duplo clique.
    window.setTimeout(() => {
      licencaStore.ativar(chave);
      setVerificando(false);
    }, 150);
  };

  return (
    <div className="licenca-bloqueio" role="dialog" aria-modal="true">
      <div className="licenca-bloqueio__card">
        <div className="licenca-bloqueio__logo" aria-hidden="true">
          A+
        </div>

        <h1 className="licenca-bloqueio__titulo">
          {intl.formatMessage(messages.titulo)}
        </h1>
        <h2 className="licenca-bloqueio__subtitulo">
          {intl.formatMessage(messages.subtitulo)}
        </h2>

        <p className="licenca-bloqueio__texto">
          {intl.formatMessage(messages.texto)}
        </p>

        <div className="licenca-bloqueio__maquina">
          <span className="licenca-bloqueio__maquina-rotulo">
            {intl.formatMessage(messages.codigoRotulo)}
          </span>
          <div className="licenca-bloqueio__maquina-linha">
            <code>{licencaStore.codigoComputador || '—'}</code>
            <button
              type="button"
              className="licenca-bloqueio__copiar"
              disabled={!licencaStore.codigoComputador}
              onClick={copiarCodigo}
            >
              {copiado
                ? intl.formatMessage(messages.copiado)
                : intl.formatMessage(messages.copiar)}
            </button>
          </div>
          <span className="licenca-bloqueio__maquina-ajuda">
            {intl.formatMessage(messages.codigoAjuda)}
          </span>
        </div>

        <label className="licenca-bloqueio__campo" htmlFor="licenca-chave">
          <span>{intl.formatMessage(messages.campo)}</span>
          <input
            id="licenca-chave"
            type="text"
            spellCheck={false}
            autoComplete="off"
            placeholder={intl.formatMessage(messages.placeholder)}
            value={chave}
            onChange={e => {
              setChave(e.target.value);
              if (licencaStore.erroAtivacao) licencaStore.limparErro();
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') ativar();
            }}
          />
        </label>

        {erro && (
          <p className="licenca-bloqueio__erro" role="alert">
            {erro === 'assinatura'
              ? intl.formatMessage(messages.erroAssinatura)
              : erro === 'expirada'
                ? intl.formatMessage(messages.erroExpirada)
                : erro === 'maquina'
                  ? intl.formatMessage(messages.erroMaquina)
                  : intl.formatMessage(messages.erroFormato)}
          </p>
        )}

        <button
          type="button"
          className="licenca-bloqueio__botao"
          disabled={!chave.trim() || verificando}
          onClick={ativar}
        >
          {verificando
            ? intl.formatMessage(messages.ativarAguardando)
            : intl.formatMessage(messages.ativar)}
        </button>

        <p className="licenca-bloqueio__contato">
          {intl.formatMessage(messages.contato)}
        </p>
      </div>
    </div>
  );
});

export default LicencaBloqueio;
