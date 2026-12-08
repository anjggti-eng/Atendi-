import { inject, observer } from 'mobx-react';

import LicencaPanel from '../../components/settings/licenca/LicencaPanel';
import ErrorBoundary from '../../components/util/ErrorBoundary';

const LicencaScreen = () => {
  return (
    <ErrorBoundary>
      <LicencaPanel />
    </ErrorBoundary>
  );
};

export default inject('stores', 'actions')(observer(LicencaScreen));
