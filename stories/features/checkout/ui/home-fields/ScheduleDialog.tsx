import { useState } from 'react';
import { ScheduleView } from '@/storefront/features/checkout/ui/home-fields/ScheduleView';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';

export type ScheduleState = 'ready' | 'empty' | 'no-slots' | 'error';

interface ScheduleProps {
  state?: ScheduleState;
  mobile: boolean;
  selected: string;
  onClose: () => void;
  onSelect: (date: string) => void;
}

// Локальные интервалы вместо getDataPred/getTimesPred. Оба города живут по самарскому времени.
function demoSchedule() {
  const local = new Date();
  const now = dayjs(local)
    .add(local.getTimezoneOffset() + 4 * 60, 'minute')
    .locale('ru');
  return Array.from({ length: 7 }, (_, index) => {
    const date = now.add(index, 'day').startOf('day');
    const slots = Array.from({ length: 24 }, (_, i) =>
      date.hour(10).add(i * 30, 'minute')
    )
      .filter((time) => time.isAfter(now.add(45, 'minute')))
      .map((time) => ({
        text:
          time.format('HH:mm') + ' - ' + time.add(30, 'minute').format('HH:mm'),
      }));
    const text =
      ['Сегодня', 'Завтра'][index] ?? date.format('DD MMM').replace('.', '');
    return { text, dow: index ? date.format('dd') : undefined, slots };
  }).filter((day) => day.slots.length > 0);
}

export function ScheduleDialog({
  mobile,
  selected,
  onSelect,
  onClose,
  state = 'ready',
}: ScheduleProps) {
  const [schedule, setSchedule] = useState(() => {
    if (state === 'empty' || state === 'error') return [];
    const days = demoSchedule();
    if (state === 'no-slots') days[0].slots = [];
    return days;
  });
  const [date, setDate] = useState(() =>
    Math.max(
      0,
      schedule.findIndex((item) => selected.startsWith(item.text))
    )
  );
  const day = schedule[date];
  const [time, setTime] = useState(() =>
    Math.max(
      0,
      day?.slots.findIndex((slot) => selected.endsWith(slot.text)) ?? 0
    )
  );
  const slot = day?.slots[time];
  return (
    <ScheduleView
      mobile={mobile}
      dates={schedule}
      times={day?.slots ?? []}
      date={date}
      time={time}
      onClose={onClose}
      onTime={setTime}
      onDate={(index) => {
        setTime(
          Math.max(
            0,
            schedule[index].slots.findIndex(
              (option) => option.text === slot?.text
            )
          )
        );
        setDate(index);
      }}
      onSelect={() => slot && onSelect(day.text + ' к ' + slot.text)}
      onRetry={
        state === 'error' && !schedule.length
          ? () => setSchedule(demoSchedule())
          : undefined
      }
    />
  );
}
