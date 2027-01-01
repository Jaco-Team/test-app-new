import { useRouter } from 'next/router';
import { useEffect, useRef, useState } from 'react';

import Meta from '@/site/shared/ui/Meta';
import { CleaningSchedule } from '@/storefront/pages/service/ui/CleaningSchedule';
import type { getCleaningSchedule } from '@/storefront/shared/lib/cleaningSchedules';
import { useHydrated } from '@/storefront/shared/lib/useHydrated';
import { reachGoalAllCounters } from '@/site/shared/analytics/metrika';

const CLEANING_SCHEDULE_GOAL = 'open_cleaning_schedule';
const UNKNOWN_PLACEMENT = 'unknown';

function normalizePlacement(value: unknown) {
  const rawValue = Array.isArray(value) ? value[0] : value;
  const normalized = String(rawValue ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 64);

  return normalized || UNKNOWN_PLACEMENT;
}

type ScheduleProps = {
  schedule: NonNullable<ReturnType<typeof getCleaningSchedule>>;
};

function ScheduleDocument({ schedule }: ScheduleProps) {
  const [version] = useState(() => String(Date.now()));
  const direct = new URL(schedule.url);
  direct.searchParams.set('viewer_version', version);
  direct.hash = 'view=FitH';
  const location = encodeURIComponent(schedule.location);
  const documentSlug = encodeURIComponent(schedule.documentSlug);
  return (
    <CleaningSchedule
      title={schedule.title}
      cafeName={schedule.cafeName}
      documentUrl={direct.href}
      viewerUrl={`/api/cleaning/${location}/${documentSlug}?viewer_version=${version}`}
    />
  );
}

export default function CleaningSchedulePage({ schedule }: ScheduleProps) {
  const router = useRouter();
  const trackedRef = useRef<string>(null);
  const hydrated = useHydrated();

  useEffect(() => {
    if (!router.isReady || trackedRef.current === schedule.goalId) return;

    trackedRef.current = schedule.goalId;
    const goalParams = {
      location: schedule.location,
      document: schedule.documentSlug,
      placement: normalizePlacement(router.query.placement),
      channel: 'qr',
    };

    reachGoalAllCounters(CLEANING_SCHEDULE_GOAL, goalParams);
    reachGoalAllCounters(schedule.goalId, goalParams);
  }, [router.isReady, router.query.placement, schedule]);

  const pageTitle = `${schedule.title} — кафе Жако, ${schedule.cafeName}`;

  return (
    <Meta title={pageTitle} robots="noindex, nofollow">
      {hydrated ? (
        <ScheduleDocument key={schedule.url} schedule={schedule} />
      ) : (
        <CleaningSchedule
          title={schedule.title}
          cafeName={schedule.cafeName}
          documentUrl={schedule.url}
        />
      )}
    </Meta>
  );
}
