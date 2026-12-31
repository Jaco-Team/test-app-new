import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  getSessionStorageItem,
  setSessionStorageItem,
} from '@/site/shared/lib/browserStorage';
import {
  holidayHoursEnd,
  holidayHoursId,
} from '@/site/shared/lib/holidayHours';
import styles from './HolidayHours.module.scss';

const dismissedKey = 'holiday-hours-2027-dismissed';

function beforeDeadline() {
  return Date.now() < holidayHoursEnd;
}

function visibleInSession() {
  return beforeDeadline() && !getSessionStorageItem(dismissedKey);
}

function subscribeDeadline(notify: () => void) {
  let timer: number;
  function schedule() {
    const delay = holidayHoursEnd - Date.now();
    if (delay <= 0) notify();
    else timer = window.setTimeout(schedule, Math.min(delay, 86400000));
  }
  if (beforeDeadline()) schedule();
  return () => window.clearTimeout(timer);
}

export default function HolidayHours() {
  const notice = useRef<HTMLElement>(null);
  const [dismissed, setDismissed] = useState(false);
  const visible =
    useSyncExternalStore(subscribeDeadline, visibleInSession, beforeDeadline) &&
    !dismissed;

  useLayoutEffect(() => {
    const element = notice.current;
    if (!visible || !element) return;

    // У шапки и всплывающих панелей MUI разные корни в DOM.
    const root = document.documentElement;
    let height: number;
    let lastOffset: number;
    const updateOffset = () => {
      const offset = Math.max(0, height - Math.max(0, window.scrollY));
      if (offset === lastOffset) return;
      lastOffset = offset;
      root.style.setProperty('--holiday-offset', offset + 'px');
    };
    const measure = () => {
      height = element.getBoundingClientRect().height;
      updateOffset();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('scroll', updateOffset, { passive: true });

    return () => {
      window.removeEventListener('scroll', updateOffset);
      observer.disconnect();
      root.style.removeProperty('--holiday-offset');
    };
  }, [visible]);

  if (!visible) return null;

  function dismiss() {
    setSessionStorageItem(dismissedKey, '1');
    setDismissed(true);
  }

  return (
    <aside
      ref={notice}
      id={holidayHoursId}
      className={styles.notice}
      aria-labelledby="holiday-title"
    >
      <div id="holiday-title" className={styles.title}>
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <rect x="2" y="4" width="20" height="18" rx="3" />
          <path d="M7 2v5m10-5v5M2 11h20M6 15h2m4 0h2m-8 4h2" />
        </svg>
        <span>
          <strong>Уважаемые клиенты!</strong> График работы в праздничные дни:
        </span>
      </div>
      <button
        type="button"
        className={styles.close}
        onClick={dismiss}
        aria-label="Закрыть праздничный график"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 4l10 10M4 14l10-10" />
        </svg>
      </button>
      <dl className={styles.schedule}>
        <div>
          <dt>31 декабря</dt>
          <dd>
            принимаем заказы до <strong>19:00</strong>, выдаём до{' '}
            <strong>20:00</strong>.
          </dd>
        </div>
        <div>
          <dt>1 января</dt>
          <dd>— выходной день, заказы не принимаем.</dd>
        </div>
        <div>
          <dt>Со 2 января</dt>
          <dd>
            работаем в обычном режиме с <strong>10:00</strong> до{' '}
            <strong>21:30</strong>.
          </dd>
        </div>
      </dl>
    </aside>
  );
}
