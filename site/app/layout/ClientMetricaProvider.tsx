import {
  useEffect,
  useState,
  type ContextType,
  type PropsWithChildren,
} from 'react';
import {
  MetricaExperimentsContext,
  useExperiments,
} from 'yandex-metrica-ab-react';
import { useHydrated } from '@/storefront/shared/lib/useHydrated';
import { isIsolatedSite } from '@/site/shared/routing/tracking';

type Experiments = ContextType<typeof MetricaExperimentsContext>;
const disabled: Experiments = { flags: {}, ready: true };

// SDK читает window.location уже при рендере. Подключаем его рядом со страницей
// после гидратации, чтобы не менять родителя страницы и не терять ввод и фокус.
function ExperimentLoader({
  onReady,
}: {
  onReady: (value: Experiments) => void;
}) {
  const experiments = useExperiments({ clientId: 'metrika.47085879' });
  useEffect(() => {
    if (experiments.ready) onReady(experiments);
  }, [experiments, onReady]);
  return null;
}

export function ClientMetricaProvider({ children }: PropsWithChildren) {
  const hydrated = useHydrated();
  const isolated = isIsolatedSite();
  const [experiments, setExperiments] = useState<Experiments>({
    flags: {},
    ready: false,
  });

  return (
    <>
      <MetricaExperimentsContext.Provider
        value={isolated ? disabled : experiments}
      >
        {children}
      </MetricaExperimentsContext.Provider>
      {hydrated && !isolated && <ExperimentLoader onReady={setExperiments} />}
    </>
  );
}
