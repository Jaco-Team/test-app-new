import { useEffect } from 'react';
import { canRunForegroundOrderPoll } from '@/site/shared/lib/orderHistory';

export function useOrderPolling(
  enabled: boolean,
  refresh: () => void | Promise<unknown>
) {
  useEffect(() => {
    if (!enabled) return;
    const poll = () => {
      if (canRunForegroundOrderPoll()) refresh();
    };
    const timer = window.setInterval(poll, 30000);
    window.addEventListener('online', poll);
    document.addEventListener('visibilitychange', poll);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', poll);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [enabled, refresh]);
}
