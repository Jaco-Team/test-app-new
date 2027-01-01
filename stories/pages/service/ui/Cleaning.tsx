import { getCleaningSchedule } from '@/storefront/shared/lib/cleaningSchedules';
import {
  CleaningSchedule,
  type ViewerState,
} from '@/storefront/pages/service/ui/CleaningSchedule';

interface CleaningProps {
  location: string;
  documentSlug: string;
  state?: ViewerState;
}

// В Storybook и просмотр, и отдельная вкладка используют один обезличенный образец.
const sample = new URL('./cleaning-example.pdf', import.meta.url).href;

export function Cleaning({ location, documentSlug, state }: CleaningProps) {
  const schedule = getCleaningSchedule(location, documentSlug);
  if (!schedule) return <p role="alert">График не найден.</p>;

  return (
    <CleaningSchedule
      title={schedule.title}
      cafeName={schedule.cafeName}
      documentUrl={sample + '#view=FitH'}
      viewerUrl={sample}
      state={state}
    />
  );
}
