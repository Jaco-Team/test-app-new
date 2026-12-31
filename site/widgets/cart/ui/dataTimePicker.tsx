import type { Id } from '@/site/entities/session/model/contracts';
import { useEffect, useRef, useState } from 'react';
import { useCartStore } from '@/site/entities/session';
import { useHomeMobileLayout } from '@/site/shared/lib/useHomeMobileLayout';
import { ScheduleView } from '@stories/features/checkout/ui/home-fields/ScheduleView';
import { roboto } from '@/site/shared/ui/Font';

export default function DataTimePicker() {
  const open = useCartStore((state) => state.openDataTimePicker);
  return open ? <Schedule /> : null;
}

function Schedule() {
  const mobile = useHomeMobileLayout();
  const loadedPoint = useRef<Id | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [time, setTime] = useState(0);
  const [status, setStatus] = useState('loading');
  const [
    dates,
    times,
    current,
    point,
    pickup,
    getDates,
    getTimes,
    save,
    close,
  ] = useCartStore((state) => [
    state.datePreOrder,
    state.timePreOrder,
    state.dateTimeOrder,
    state.typeOrder === 'pic'
      ? state.orderPic
        ? state.orderPic.id
        : undefined
      : state.orderAddr?.point_id,
    state.typeOrder === 'pic',
    state.getDataPred,
    state.getTimesPred,
    state.setDataTimeOrder,
    state.setActiveDataTimePicker,
  ]);

  // При смене дня не позволяем подтвердить время, оставшееся от предыдущего запроса.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setStatus('loading');
      if (!picked && (await getDates()) === 'error') {
        if (!cancelled) setStatus('error');
        return;
      }
      if (cancelled) return;
      const days = useCartStore.getState().datePreOrder;
      if (!days?.length || !point) {
        setStatus('empty');
        return;
      }
      const selected =
        days.find((day) => day.date === (picked ?? current?.date)) ?? days[0];
      const result =
        picked && loadedPoint.current === point
          ? await getTimes(null, selected.date, null, [])
          : await getTimes(point, selected.date, pickup ? 1 : 0, []);
      if (cancelled) return;
      if (result === 'error') {
        setStatus('error');
        return;
      }
      const slots = useCartStore.getState().timePreOrder ?? [];
      if (slots.length) loadedPoint.current = point;
      setTime(
        Math.max(
          0,
          slots.findIndex((slot) => slot.id === current?.id)
        )
      );
      setStatus('ready');
    }
    load().catch(() => {
      if (!cancelled) setStatus('error');
    });
    return () => {
      cancelled = true;
    };
  }, [getDates, getTimes, picked, point, pickup, current, retry]);

  const date = Math.max(
    0,
    (dates ?? []).findIndex((day) => day.date === (picked ?? current?.date))
  );
  const onClose = () => close(false);

  return (
    <ScheduleView
      mobile={mobile}
      className={roboto.variable}
      date={date}
      time={time}
      dates={(!picked && status === 'loading' ? [] : (dates ?? [])).map(
        (day) => ({
          text: day.text ?? '',
          dow:
            day.text === 'Сегодня' || day.dow == null
              ? undefined
              : String(day.dow),
        })
      )}
      times={
        status === 'ready'
          ? (times ?? []).map((slot) => ({ text: slot.name ?? '' }))
          : []
      }
      loading={status === 'loading'}
      onClose={onClose}
      onTime={setTime}
      onRetry={
        status === 'error' ? () => setRetry((value) => value + 1) : undefined
      }
      onDate={(index) => {
        const selectedDate = dates?.[index]?.date;
        if (index !== date && selectedDate) {
          setStatus('loading');
          setPicked(selectedDate);
        }
      }}
      onSelect={() => {
        if (status !== 'ready' || !dates?.[date] || !times?.[time]) return;
        save({ ...dates[date], ...times[time] });
        onClose();
      }}
    />
  );
}
