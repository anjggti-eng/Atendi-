import { defineMessages, useIntl } from 'react-intl';
import { FERDIUM_TRANSLATION } from '../../../config';

const messages = defineMessages({
  headline: {
    id: 'settings.supportFerdium.headline',
    defaultMessage: 'About Ateendi+',
  },
  aboutIntro: {
    id: 'settings.supportFerdium.aboutIntro',
    defaultMessage: 'Este projeto é mantido por William John.',
  },
  about: {
    id: 'settings.supportFerdium.about',
    defaultMessage:
      'Ateendi+ é um projeto de William John, com visual glass e os serviços WhatsApp, Telegram, Gmail, Discord e YouTube reunidos em um só lugar.',
  },
  credit: {
    id: 'settings.supportFerdium.credit',
    defaultMessage: 'William John — autor e mantenedor do Ateendi+.',
  },
});

const SupportFerdiumDashboard = () => {
  const intl = useIntl();

  return (
    <div className="settings__main">
      <div className="settings__header">
        <span className="settings__header-item">
          {intl.formatMessage(messages.headline)}
        </span>
      </div>
      <div className="settings__body">
        <div>
          <p className="settings__support-badges">
            <a
              href={FERDIUM_TRANSLATION}
              target="_blank"
              rel="noreferrer noopener"
            >
              <img
                alt="Ateendi+"
                src="./assets/images/logo.svg"
                width={72}
                height={72}
              />
            </a>
          </p>
          <p>{intl.formatMessage(messages.aboutIntro)}</p>
          <p className="settings__message">
            {intl.formatMessage(messages.about)}
          </p>
          <p className="settings__message">
            <strong>{intl.formatMessage(messages.credit)}</strong>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SupportFerdiumDashboard;
