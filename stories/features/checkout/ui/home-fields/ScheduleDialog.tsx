import { useEffect, useId, useRef, useState } from 'react';
import { Button, Dialog, DialogContent, IconButton } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import useEmblaCarousel from 'embla-carousel-react';
import { WheelGesturesPlugin } from 'embla-carousel-wheel-gestures';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import { IconClose } from '@/ui/Icons';

export type ScheduleState = 'ready' | 'empty' | 'no-slots' | 'error';

interface ScheduleProps {
  state?: ScheduleState;
  mobile: boolean;
  selected: string;
  onClose: () => void;
  onSelect: (date: string) => void;
}

type Slide = { text: string; dow?: string };

// Локальные интервалы вместо getDataPred/getTimesPred. Оба города живут по самарскому времени.
function demoSchedule() {
  const local = new Date();
  const now = dayjs(local).add(local.getTimezoneOffset() + 4 * 60, 'minute').locale('ru');
  return Array.from({ length: 7 }, (_, index) => {
    const date = now.add(index, 'day').startOf('day');
    const slots = Array.from({ length: 24 }, (_, i) => date.hour(10).add(i * 30, 'minute'))
      .filter((time) => time.isAfter(now.add(45, 'minute')))
      .map((time) => ({ text: time.format('HH:mm') + ' - ' + time.add(30, 'minute').format('HH:mm') }));
    const text = ['Сегодня', 'Завтра'][index] ?? date.format('DD MMM').replace('.', '');
    return { text, dow: index ? date.format('dd') : undefined, slots };
  }).filter((day) => day.slots.length > 0);
}

// Перенос DataTime из modules/cartForm/dataTimePicker.js. Колёса управляются также с клавиатуры.
function Wheel({ slides, dates = false, active, onChange, mobile }: {
  slides: Slide[];
  dates?: boolean;
  active: number;
  onChange: (index: number) => void;
  mobile: boolean;
}) {
  const id = useId();
  const title = dates ? 'Дата' : 'Время';
  const initial = useRef(active);
  const [ref, api] = useEmblaCarousel({
    loop: true, axis: 'y', containScroll: 'trimSnaps', skipSnaps: true, startIndex: initial.current,
  }, [WheelGesturesPlugin()]);

  useEffect(() => {
    if (!api) return;
    const select = () => onChange(api.selectedScrollSnap());
    api.on('select', select);
    return () => { api.off('select', select); };
  }, [api, onChange]);

  return (
    <>
      {!mobile && <button type="button" className="embla_button previous" aria-label={dates ? 'Предыдущая дата' : 'Раньше'}
        onClick={() => api?.scrollPrev()}><ArrowBackIosNewIcon /></button>}
      <div className={slides.length < 4 ? 'embla_time' : 'embla'}>
        <div className="embla__viewport" ref={ref} role="listbox" aria-label={title} tabIndex={0}
          aria-activedescendant={id + active}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              if (event.key === 'ArrowDown') api?.scrollNext();
              else api?.scrollPrev();
            }
          }}>
          <div className="embla__container">
            {slides.map(({ text, dow }, index) => (
              <div key={text} id={id + index} role="option" aria-selected={active === index} className="embla__slide"
                onClick={() => api?.scrollTo(index)}
                style={{
                  justifyContent: dates ? dow ? 'space-between' : 'flex-end' : 'center',
                  color: index === active ? 'rgba(0,0,0,.8)' : 'rgba(0,0,0,.2)',
                }}>
                {dow && <span style={{ textTransform: 'uppercase' }}>{dow}</span>}
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {!mobile && <button type="button" className="embla_button next" aria-label={dates ? 'Следующая дата' : 'Позже'}
        onClick={() => api?.scrollNext()}><ArrowBackIosNewIcon /></button>}
    </>
  );
}

export function ScheduleDialog({ mobile, selected, onSelect, onClose, state = 'ready' }: ScheduleProps) {
  const [schedule, setSchedule] = useState(() => {
    if (state === 'empty' || state === 'error') return [];
    const days = demoSchedule();
    if (state === 'no-slots') days[0].slots = [];
    return days;
  });
  const [date, setDate] = useState(() => Math.max(0, schedule.findIndex((item) => selected.startsWith(item.text))));
  const day = schedule[date];
  const [time, setTime] = useState(() => Math.max(0, day?.slots.findIndex((slot) => selected.endsWith(slot.text)) ?? 0));
  const slot = day?.slots[time];
  const title = useId();
  const content = (
    <div className={mobile ? 'ContainerCartList' : 'ContainerDataPickerPC'}>
      {mobile ? <button type="button" className="Line" aria-label="Закрыть" onClick={onClose} /> :
        <IconButton className="closeButton" aria-label="Закрыть" onClick={onClose}><IconClose /></IconButton>}
      <div id={title} className={mobile ? 'loginHeader' : 'pikerLogin'}>Выберите дату и время</div>
      <section className="sandbox__carousel">
        {day && <Wheel slides={schedule} dates mobile={mobile} active={date} onChange={(index) => {
          setTime(Math.max(0, schedule[index].slots.findIndex((option) => option.text === slot?.text)));
          setDate(index);
        }} />}
        {slot ? <Wheel key={day.text} slides={day.slots} mobile={mobile} active={time} onChange={setTime} /> :
          <div className="schedule-empty" role="status">
            {day ? 'Нет свободного времени' : state === 'error' ?
              <>Не удалось загрузить время заказа.<Button onClick={() => setSchedule(demoSchedule())}>Повторить</Button></> :
              'Нет доступных дат'}
          </div>}
      </section>
      <Button className="btnDataTime" disabled={!slot} variant="contained" onClick={() => slot && onSelect(day.text + ' к ' + slot.text)}>
        <span>Выбрать</span>
      </Button>
      <div className="divBackground" />
    </div>
  );
  return (
    <Dialog open aria-labelledby={title} className={`home-schedule ${mobile ? 'cartMenuMobileDataTime' : 'dataTimePickerPC'}`}
      onClose={onClose} fullWidth={mobile}>
      {mobile ? <DialogContent>{content}</DialogContent> : content}
    </Dialog>
  );
}
