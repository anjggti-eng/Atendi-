import { observer } from 'mobx-react';
import { useEffect, useState } from 'react';
import { defineMessages, useIntl } from 'react-intl';

import { copiarTexto } from '../../../features/licenca/copiar';
import { licencaStore } from '../../../features/licenca/licenca';

const messages = defineMessages({
  titulo: {
    id: 'licenca.painel.titulo',
    defaultMessage: 'Licença',
  },
  subtitulo: {
    id: 'licenca.painel.subtitulo',
    defaultMessage: 'Seu plano do Ateendi+',
  },
  statusAtiva: {
    id: 'licenca.painel.statusAtiva',
    defaultMessage: 'Licença ativa',
  },
  statusTrial: {
    id: 'licenca.painel.statusTrial',
    defaultMessage: 'Período de teste',
  },
  statusBloqueada: {
    id: 'licenca.painel.statusBloqueada',
    defaultMessage: 'Licença necessária',
  },
  trialRestante: {
    id: 'licenca.painel.trialRestante',
    defaultMessage: 'Você está no teste grátis. Restam {dias} dia(s).',
  },
  ativaDetalhe: {
    id: 'licenca.painel.ativaDetalhe',
    defaultMessage: 'Plano {plano} · válida até {data}',
  },
  clienteDetalhe: {
    id: 'licenca.painel.clienteDetalhe',
    defaultMessage: 'Licenciado para {cliente}',
  },
  bloqueadaDetalhe: {
    id: 'licenca.painel.bloqueadaDetalhe',
    defaultMessage:
      'O período gratuito terminou. Ative uma chave para liberar o aplicativo.',
  },
  campo: {
    id: 'licenca.painel.campo',
    defaultMessage: 'Chave de licença',
  },
  placeholder: {
    id: 'licenca.painel.placeholder',
    defaultMessage: 'ATP1.…',
  },
  ativar: {
    id: 'licenca.painel.ativar',
    defaultMessage: 'Ativar licença',
  },
  ativando: {
    id: 'licenca.painel.ativando',
    defaultMessage: 'Verificando…',
  },
  sucesso: {
    id: 'licenca.painel.sucesso',
    defaultMessage: 'Licença ativada. O aplicativo está liberado até {data}.',
  },
  dica: {
    id: 'licenca.painel.dica',
    defaultMessage:
      'A chave é enviada pelo suporte após a compra. Guarde-a: ela vale até a data de validade e pode ser usada para renovar.',
  },
  plano1mes: {
    id: 'licenca.painel.plano1mes',
    defaultMessage: '1 mês',
  },
  plano6meses: {
    id: 'licenca.painel.plano6meses',
    defaultMessage: '6 meses',
  },
  plano1ano: {
    id: 'licenca.painel.plano1ano',
    defaultMessage: '1 ano',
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
});

const rotuloPlano = (plano: string): string => {
  if (plano === '1mes') return '1 mês';
  if (plano === '6meses') return '6 meses';
  if (plano === '1ano') return '1 ano';
  return plano;
};

/**
 * Aba "Licença" das configurações: mostra o estado atual e permite ativar uma
 * chave A QUALQUER MOMENTO (inclusive durante o teste grátis). Antes, a chave
 * só podia ser digitada quando o app bloqueava — o que impedia quem comprava
 * no primeiro dia de ativar na hora.
 */
const LicencaPanel = observer(function LicencaPanel() {
  const intl = useIntl();
  const [chave, setChave] = useState('');
  const [verificando, setVerificando] = useState(false);
  const [sucesso, setSucesso] = useState(false);
  const [copiado, setCopiado] = useState(false);

  // Recalcula ao abrir a aba (o app pode ter ficado aberto além do trial).
  useEffect(() => {
    licencaStore.avaliar();
  }, []);

  const { estado, erroAtivacao: erro } = licencaStore;

  const copiarCodigo = async () => {
    const ok = await copiarTexto(licencaStore.codigoComputador);
    if (!ok) return;
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2000);
  };

  const ativar = () => {
    if (!chave.trim() || verificando) return;
    setVerificando(true);
    // A verificação é local (Ed25519), síncrona; o atraso só evita duplo clique.
    window.setTimeout(() => {
      const liberou = licencaStore.ativar(chave);
      setVerificando(false);
      if (liberou) {
        setSucesso(true);
        setChave('');
      }
    }, 150);
  };

  const dataExpiracao = licencaStore.expiraEm
    ? intl.formatDate(new Date(licencaStore.expiraEm))
    : '';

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

        <div className="licenca-painel">
          <div
            className={`licenca-painel__card licenca-painel__card--${estado}`}
            data-estado={estado}
          >
            <div className="licenca-painel__status">
              <span className={`licenca-painel__badge is-${estado}`}>
                {estado === 'ativa'
                  ? intl.formatMessage(messages.statusAtiva)
                  : estado === 'trial'
                    ? intl.formatMessage(messages.statusTrial)
                    : intl.formatMessage(messages.statusBloqueada)}
              </span>
            </div>

            {estado === 'ativa' && (
              <>
                <p className="licenca-painel__detalhe">
                  {intl.formatMessage(messages.ativaDetalhe, {
                    plano: rotuloPlano(licencaStore.plano),
                    data: dataExpiracao,
                  })}
                </p>
                {licencaStore.cliente && (
                  <p className="licenca-painel__detalhe licenca-painel__detalhe--fraca">
                    {intl.formatMessage(messages.clienteDetalhe, {
                      cliente: licencaStore.cliente,
                    })}
                  </p>
                )}
              </>
            )}

            {estado === 'trial' && (
              <p className="licenca-painel__detalhe">
                {intl.formatMessage(messages.trialRestante, {
                  dias: licencaStore.diasRestantesTrial,
                })}
              </p>
            )}

            {estado === 'bloqueada' && (
              <p className="licenca-painel__detalhe">
                {intl.formatMessage(messages.bloqueadaDetalhe)}
              </p>
            )}
          </div>

          <div className="licenca-painel__card licenca-painel__maquina">
            <div className="licenca-painel__maquina-texto">
              <span className="licenca-painel__maquina-rotulo">
                {intl.formatMessage(messages.codigoRotulo)}
              </span>
              <code>{licencaStore.codigoComputador || '—'}</code>
              <span className="licenca-painel__maquina-ajuda">
                {intl.formatMessage(messages.codigoAjuda)}
              </span>
            </div>
            <button
              type="button"
              className="licenca-painel__copiar"
              disabled={!licencaStore.codigoComputador}
              onClick={copiarCodigo}
            >
              {copiado
                ? intl.formatMessage(messages.copiado)
                : intl.formatMessage(messages.copiar)}
            </button>
          </div>

          <div className="licenca-painel__card">
            <label
              className="licenca-painel__campo"
              htmlFor="licenca-painel-chave"
            >
              <span>{intl.formatMessage(messages.campo)}</span>
              <input
                id="licenca-painel-chave"
                type="text"
                spellCheck={false}
                autoComplete="off"
                placeholder={intl.formatMessage(messages.placeholder)}
                value={chave}
                onChange={e => {
                  setChave(e.target.value);
                  setSucesso(false);
                  if (licencaStore.erroAtivacao) licencaStore.limparErro();
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter') ativar();
                }}
              />
            </label>

            {erro && (
              <p className="licenca-painel__erro" role="alert">
                {erro === 'assinatura'
                  ? intl.formatMessage(messages.erroAssinatura)
                  : erro === 'expirada'
                    ? intl.formatMessage(messages.erroExpirada)
                    : erro === 'maquina'
                      ? intl.formatMessage(messages.erroMaquina)
                      : intl.formatMessage(messages.erroFormato)}
              </p>
            )}

            {sucesso && estado === 'ativa' && (
              <p className="licenca-painel__sucesso" role="status">
                {intl.formatMessage(messages.sucesso, { data: dataExpiracao })}
              </p>
            )}

            <button
              type="button"
              className="licenca-painel__botao"
              disabled={!chave.trim() || verificando}
              onClick={ativar}
            >
              {verificando
                ? intl.formatMessage(messages.ativando)
                : intl.formatMessage(messages.ativar)}
            </button>

            <p className="licenca-painel__dica">
              {intl.formatMessage(messages.dica)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});

export default LicencaPanel;
