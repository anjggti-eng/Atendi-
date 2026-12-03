import { inject, observer } from 'mobx-react';

import type { StoresProps } from '../../@types/ferdium-components.types';

import AtendimentoDashboard from '../../components/settings/atendimento/AtendimentoDashboard';
import ErrorBoundary from '../../components/util/ErrorBoundary';

const AtendimentoScreen = ({ stores }: StoresProps) => {
  return (
    <ErrorBoundary>
      <AtendimentoDashboard stores={stores} />
    </ErrorBoundary>
  );
};

export default inject('stores', 'actions')(observer(AtendimentoScreen));
