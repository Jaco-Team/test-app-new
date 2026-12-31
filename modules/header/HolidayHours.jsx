import { useLayoutEffect, useRef, useState } from 'react';
import { getSessionStorageItem, setSessionStorageItem } from '@/utils/browserStorage';
import { holidayHoursEnd, holidayHoursId } from '@/utils/holidayHours';
import styles from './HolidayHours.module.scss';

const dismissedKey = 'holiday-hours-2027-dismissed';

export default function HolidayHours() {
  const notice = useRef(null);
  const [visible, setVisible] = useState(() => Date.now() < holidayHoursEnd);

  useLayoutEffect(() => {
    if (!visible) return;
    const remaining = holidayHoursEnd - Date.now();
    if (remaining <= 0 || getSessionStorageItem(dismissedKey)) {
      setVisible(false);
      return;
    }

    // У шапки и всплывающих панелей MUI разные корни в DOM.
    const root = document.documentElement;
    let height;
    let lastOffset;
    const updateOffset = () => {
      const offset = Math.max(0, height - Math.max(0, window.scrollY));
      if (offset === lastOffset) return;
      lastOffset = offset;
      root.style.setProperty('--holiday-offset', offset + 'px');
    };
    const measure = () => {
      height = notice.current.getBoundingClientRect().height;
      updateOffset();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(notice.current);
    window.addEventListener('scroll', updateOffset, { passive: true });
    // У setTimeout есть предел длительности, если объявление выложат заранее.
    let timer;
    const checkDeadline = () => {
      const delay = holidayHoursEnd - Date.now();
      if (delay <= 0) setVisible(false);
      else timer = window.setTimeout(checkDeadline, Math.min(delay, 86400000));
    };
    checkDeadline();

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', updateOffset);
      observer.disconnect();
      root.style.removeProperty('--holiday-offset');
    };
  }, [visible]);

  if (!visible) return null;

  function dismiss() {
    setSessionStorageItem(dismissedKey, '1');
    setVisible(false);
  }

  return (
    <aside ref={notice} id={holidayHoursId} className={styles.notice} aria-labelledby="holiday-title">
      <div id="holiday-title" className={styles.title}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <rect x="2" y="4" width="20" height="18" rx="3" />
          <path d="M7 2v5m10-5v5M2 11h20M6 15h2m4 0h2m-8 4h2" />
        </svg>
        <span><strong>Уважаемые клиенты!</strong> График работы в праздничные дни:</span>
      </div>
      <button type="button" className={styles.close} onClick={dismiss} aria-label="Закрыть праздничный график">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor"
          strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M4 4l10 10M4 14l10-10" />
        </svg>
      </button>
      <dl className={styles.schedule}>
        <div>
          <dt>31 декабря</dt>
          <dd>принимаем заказы до <strong>19:00</strong>, выдаём до <strong>20:00</strong>.</dd>
        </div>
        <div>
          <dt>1 января</dt>
          <dd>— выходной день, заказы не принимаем.</dd>
        </div>
        <div>
          <dt>Со 2 января</dt>
          <dd>работаем в обычном режиме с <strong>10:00</strong> до <strong>21:30</strong>.</dd>
        </div>
      </dl>
    </aside>
  );
}
