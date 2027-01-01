import { useEffect, useId, useState } from 'react';
import {
  ArrowBackIosNewIcon,
  Button,
  Dialog,
  DialogContent,
  IconButton,
} from '@/storefront/shared/ui/PageMaterial';
import useEmblaCarousel from 'embla-carousel-react';
import { WheelGesturesPlugin } from 'embla-carousel-wheel-gestures';
import { IconClose } from '@/storefront/shared/ui/icons/navigation';

type Slide = { text: string; dow?: string };

// Перенос DataTime из site/widgets/cart/ui/dataTimePicker.tsx. Колёса управляются также с клавиатуры.
function Wheel({
  slides,
  dates = false,
  active,
  onChange,
  mobile,
}: {
  slides: Slide[];
  dates?: boolean;
  active: number;
  onChange: (index: number) => void;
  mobile: boolean;
}) {
  const id = useId();
  const title = dates ? 'Дата' : 'Время';
  const [initial] = useState(active);
  const [ref, api] = useEmblaCarousel(
    {
      loop: true,
      axis: 'y',
      containScroll: 'trimSnaps',
      skipSnaps: true,
      startIndex: initial,
    },
    [WheelGesturesPlugin()]
  );

  useEffect(() => {
    if (!api) return;
    const select = () => onChange(api.selectedScrollSnap());
    api.on('select', select);
    return () => {
      api.off('select', select);
    };
  }, [api, onChange]);

  return (
    <>
      {!mobile && (
        <button
          type="button"
          className="embla_button previous"
          aria-label={dates ? 'Предыдущая дата' : 'Раньше'}
          onClick={() => api?.scrollPrev()}
        >
          <ArrowBackIosNewIcon />
        </button>
      )}
      <div className={slides.length < 4 ? 'embla_time' : 'embla'}>
        <div
          className="embla__viewport"
          ref={ref}
          role="listbox"
          aria-label={title}
          tabIndex={0}
          aria-activedescendant={id + active}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              if (event.key === 'ArrowDown') api?.scrollNext();
              else api?.scrollPrev();
            }
          }}
        >
          <div className="embla__container">
            {slides.map(({ text, dow }, index) => (
              <div
                key={text}
                id={id + index}
                role="option"
                aria-selected={active === index}
                className="embla__slide"
                onClick={() => api?.scrollTo(index)}
                style={{
                  justifyContent: dates
                    ? dow
                      ? 'space-between'
                      : 'flex-end'
                    : 'center',
                  color: index === active ? 'rgba(0,0,0,.8)' : 'rgba(0,0,0,.2)',
                }}
              >
                {dow && (
                  <span style={{ textTransform: 'uppercase' }}>{dow}</span>
                )}
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {!mobile && (
        <button
          type="button"
          className="embla_button next"
          aria-label={dates ? 'Следующая дата' : 'Позже'}
          onClick={() => api?.scrollNext()}
        >
          <ArrowBackIosNewIcon />
        </button>
      )}
    </>
  );
}

interface ScheduleViewProps {
  mobile: boolean;
  dates: Slide[];
  times: Slide[];
  date: number;
  time: number;
  onDate: (index: number) => void;
  onTime: (index: number) => void;
  onSelect: () => void;
  onClose: () => void;
  onRetry?: () => void;
  className?: string;
  loading?: boolean;
}

export function ScheduleView({
  mobile,
  dates,
  times,
  date,
  time,
  onDate,
  onTime,
  onSelect,
  onClose,
  onRetry,
  className = '',
  loading,
}: ScheduleViewProps) {
  const day = dates[date];
  const slot = !loading && times[time];
  const title = useId();
  const content = (
    <div className={mobile ? 'ContainerCartList' : 'ContainerDataPickerPC'}>
      {mobile ? (
        <button
          type="button"
          className="Line"
          aria-label="Закрыть"
          onClick={onClose}
        />
      ) : (
        <IconButton
          className="closeButton"
          aria-label="Закрыть"
          onClick={onClose}
        >
          <IconClose />
        </IconButton>
      )}
      <div id={title} className={mobile ? 'loginHeader' : 'pikerLogin'}>
        Выберите дату и время
      </div>
      <section className="sandbox__carousel">
        {day && (
          <Wheel
            slides={dates}
            dates
            mobile={mobile}
            active={date}
            onChange={onDate}
          />
        )}
        {slot && day ? (
          <Wheel
            key={day.text}
            slides={times}
            mobile={mobile}
            active={time}
            onChange={onTime}
          />
        ) : (
          <div className="schedule-empty" role="status">
            {loading ? (
              'Загружаем время заказа…'
            ) : onRetry ? (
              <>
                Не удалось загрузить время заказа.
                <Button onClick={onRetry}>Повторить</Button>
              </>
            ) : day ? (
              'Нет свободного времени'
            ) : (
              'Нет доступных дат'
            )}
          </div>
        )}
      </section>
      <Button
        className="btnDataTime"
        disabled={!slot || !day}
        variant="contained"
        onClick={onSelect}
      >
        <span>Выбрать</span>
      </Button>
      <div className="divBackground" />
    </div>
  );
  return (
    <Dialog
      open
      aria-labelledby={title}
      className={`home-schedule ${className} ${mobile ? 'cartMenuMobileDataTime' : 'dataTimePickerPC'}`}
      onClose={onClose}
      fullWidth={mobile}
    >
      {mobile ? <DialogContent>{content}</DialogContent> : content}
    </Dialog>
  );
}
