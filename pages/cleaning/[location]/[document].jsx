import { useRouter } from 'next/router';
import { useEffect, useRef, useState } from 'react';

import Meta from '@/components/meta';
import { CleaningSchedule } from '@/stories/pages/service/ui/CleaningSchedule';
import {
  getCleaningSchedule,
  getCleaningSchedulePaths,
} from '@/utils/cleaningSchedules';
import { reachGoalAllCounters } from '@/utils/metrika';

const CLEANING_SCHEDULE_GOAL = 'open_cleaning_schedule';
const UNKNOWN_PLACEMENT = 'unknown';

function normalizePlacement(value) {
  const rawValue = Array.isArray(value) ? value[0] : value;
  const normalized = String(rawValue ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 64);

  return normalized || UNKNOWN_PLACEMENT;
}

export default function CleaningSchedulePage({ schedule }) {
  const router = useRouter();
  const trackedRef = useRef(null);
  const [links, setLinks] = useState(null);

  useEffect(() => {
    const version = String(Date.now());
    const direct = new URL(schedule.url);
    direct.searchParams.set('viewer_version', version);
    direct.hash = 'view=FitH';
    const location = encodeURIComponent(schedule.location);
    const documentSlug = encodeURIComponent(schedule.documentSlug);
    setLinks({
      source: schedule.url,
      documentUrl: direct.href,
      viewerUrl: `/api/cleaning/${location}/${documentSlug}?viewer_version=${version}`,
    });
  }, [schedule.url, schedule.location, schedule.documentSlug]);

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
  const current = links?.source === schedule.url ? links : null;

  return (
    <Meta title={pageTitle} robots="noindex, nofollow">
      <CleaningSchedule
        title={schedule.title}
        cafeName={schedule.cafeName}
        documentUrl={current?.documentUrl ?? schedule.url}
        viewerUrl={current?.viewerUrl}
      />
    </Meta>
  );
}

export function getStaticPaths() {
  return {
    paths: getCleaningSchedulePaths(),
    fallback: false,
  };
}

export function getStaticProps({ params }) {
  const schedule = getCleaningSchedule(params?.location, params?.document);

  if (!schedule) {
    return { notFound: true };
  }

  return {
    props: { schedule },
  };
}
