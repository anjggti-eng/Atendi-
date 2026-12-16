import { inject, observer } from 'mobx-react';

import AgentePanel from '../../components/settings/agente/AgentePanel';
import ErrorBoundary from '../../components/util/ErrorBoundary';

const AgenteScreen = () => {
  return (
    <ErrorBoundary>
      <AgentePanel />
    </ErrorBoundary>
  );
};

export default inject('stores', 'actions')(observer(AgenteScreen));
