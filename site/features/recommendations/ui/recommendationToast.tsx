import { useCallback, useEffect, useState } from 'react';
import { RecommendationToast as Notice } from '@/storefront/entities/product/ui/product-modal/RecommendationToast';
import {
  RECOMMENDATION_ADDED_EVENT,
  RECOMMENDATION_FEEDBACK_DURATION_MS,
} from '@/site/shared/lib/recommendationFeedback';

export default function RecommendationToast() {
  const [notice, setNotice] = useState<{
    version: number;
    list: HTMLElement;
  } | null>(null);
  const dismiss = useCallback(() => setNotice(null), []);

  useEffect(() => {
    const show = () => {
      const list =
        [
          ...document.querySelectorAll<HTMLElement>(
            '.modalCardItemPC .SecondItem'
          ),
        ].find((node) => node.getBoundingClientRect().width > 0) ||
        document.querySelector<HTMLElement>('#simple-popover .MuiPaper-root') ||
        document.body;
      setNotice((previous) => ({
        version: (previous?.version ?? 0) + 1,
        list,
      }));
    };
    window.addEventListener(RECOMMENDATION_ADDED_EVENT, show);
    return () => window.removeEventListener(RECOMMENDATION_ADDED_EVENT, show);
  }, []);

  return (
    notice && (
      <Notice
        key={notice.version}
        list={notice.list}
        onDismiss={dismiss}
        duration={RECOMMENDATION_FEEDBACK_DURATION_MS}
      />
    )
  );
}
