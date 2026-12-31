import { useEffect, useRef, useState } from 'react';
import AcUnitRounded from '@mui/icons-material/AcUnitRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import PauseRounded from '@mui/icons-material/PauseRounded';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import RestartAltRounded from '@mui/icons-material/RestartAltRounded';

import Snowfall from './Snowfall';
import { loadSnowSprites, snowShapes } from './snowShapes';
import { driftShapes } from './driftShapes';
import useSnowdrifts, { type Placement } from './useSnowdrifts';
import driftStyles from './snowdrifts.module.scss';
import styles from './winterPreview.module.scss';

const defaults = {
  shape: 'mixed',
  intensity: 5,
  speed: 4,
  density: 5,
  direction: 10,
  size: 5,
  driftShape: 'soft',
  driftHeight: 'medium',
  driftPlacement: 'photo' as Placement,
};

const shapes = [...snowShapes, { id: 'mixed', label: 'Смесь всех форм' }];
const driftChoices = [...driftShapes, { id: 'mixed', label: 'Смесь сугробов' }];
const sections = [
  { id: 'flakes', label: 'Снежинки' },
  { id: 'drifts', label: 'Сугробы' },
];

const sliders = [
  ['intensity', 'Интенсивность'],
  ['density', 'Плотность'],
  ['speed', 'Скорость падения'],
  ['size', 'Размер снежинок'],
  ['direction', 'Направление'],
] as const;

function directionLabel(angle: number) {
  if (angle === 0) return 'Вертикально';
  return Math.abs(angle) + '° ' + (angle < 0 ? 'влево' : 'вправо');
}

function SnowSample({ shape }: { shape: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    loadSnowSprites().then((sprites) => {
      if (!active) return;
      const ctx = ref.current?.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, 128, 128);
      const draw = (
        id: Parameters<typeof sprites.get>[0],
        x: number,
        y: number,
        size: number
      ) => {
        const sprite = sprites.get(id);
        if (sprite) ctx.drawImage(sprite, x, y, size, size);
      };
      if (shape === 'mixed') {
        draw('fern', 0, 6, 74);
        draw('whirl', 54, 51, 74);
        draw('crown', 82, 4, 42);
      } else {
        draw(shape, 0, 0, 128);
      }
    });
    return () => {
      active = false;
    };
  }, [shape]);
  return <canvas ref={ref} width={128} height={128} aria-hidden="true" />;
}

function DriftSample({ shape, height }: { shape: string; height: string }) {
  const variants = shape === 'mixed' ? ['soft', 'frost', 'ridge'] : [shape];
  return (
    <span
      className={styles.driftSample}
      data-drift-height={height}
      aria-hidden="true"
    >
      {variants.map((variant) => (
        <span key={variant} data-drift-shape={variant}>
          <span className={driftStyles.bank + ' ' + driftStyles.full} />
        </span>
      ))}
    </span>
  );
}

function ShapePicker({
  title,
  name,
  options,
  value,
  onChange,
  sample,
}: {
  title: string;
  name: string;
  options: { id: string; label: string }[];
  value: string;
  onChange(id: string): void;
  sample(id: string): React.ReactNode;
}) {
  return (
    <fieldset className={styles.shapes}>
      <legend>{title}</legend>
      <div>
        {options.map(({ id, label }) => (
          <label key={id} className={id === 'mixed' ? styles.mixed : undefined}>
            <input
              type="radio"
              name={name}
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
            />
            <span className={styles.choice}>
              {sample(id)}
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function WinterPreview({
  children,
}: {
  children: React.ReactNode;
}) {
  const homeRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState('flakes');
  const [settings, setSettings] = useState(defaults);
  const [drifts, setDrifts] = useState(false);
  const [paused, setPaused] = useState(true);
  const showSnowdrifts = useSnowdrifts(
    homeRef,
    drifts,
    paused,
    settings.driftPlacement
  );

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPaused(preference.matches);
    sync();
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (open) closeRef.current?.focus({ preventScroll: true });
  }, [open]);

  function closePanel() {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }

  function update<K extends keyof typeof defaults>(
    key: K,
    value: (typeof defaults)[K]
  ) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function reset() {
    setSettings(defaults);
    setDrifts(false);
    setPaused(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  return (
    <>
      <div
        ref={homeRef}
        data-drift-shape={
          settings.driftPlacement === 'screen' ? undefined : settings.driftShape
        }
        data-drift-height={settings.driftHeight}
      >
        {children}
        <div
          className={driftStyles.screenEdge}
          data-snow-screen
          aria-hidden="true"
        >
          <span data-snow-ground />
        </div>
      </div>
      <Snowfall settings={settings} paused={paused} />
      <div
        className={styles.controls}
        onKeyDown={(event) => {
          if (open && event.key === 'Escape') {
            event.stopPropagation();
            closePanel();
          }
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          className={styles.launcher}
          aria-expanded={open}
          aria-controls="winter-settings"
          onClick={() => setOpen(!open)}
        >
          <AcUnitRounded fontSize="small" /> Настроить снег
        </button>
        {open && (
          <section
            id="winter-settings"
            aria-labelledby="winter-title"
            className={styles.panel}
          >
            <header className={styles.panelHeader}>
              <span className={styles.emblem}>
                <AcUnitRounded />
              </span>
              <h2 id="winter-title">Снегопад</h2>
              <button
                type="button"
                ref={closeRef}
                className={styles.close}
                aria-label="Закрыть настройки снега"
                onClick={closePanel}
              >
                <CloseRounded fontSize="small" />
              </button>
            </header>
            <div
              className={styles.tabs}
              role="tablist"
              aria-label="Настройки снега"
            >
              {sections.map(({ id, label }) => (
                <button
                  type="button"
                  key={id}
                  id={'winter-tab-' + id}
                  role="tab"
                  aria-selected={section === id}
                  aria-controls={'winter-panel-' + id}
                  tabIndex={section === id ? 0 : -1}
                  onClick={() => setSection(id)}
                  onKeyDown={(event) => {
                    if (
                      !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(
                        event.key
                      )
                    )
                      return;
                    event.preventDefault();
                    let next = id === 'flakes' ? 'drifts' : 'flakes';
                    if (event.key === 'Home') next = 'flakes';
                    if (event.key === 'End') next = 'drifts';
                    setSection(next);
                    document.getElementById('winter-tab-' + next)?.focus();
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div
              id="winter-panel-flakes"
              className={styles.body}
              role="tabpanel"
              aria-labelledby="winter-tab-flakes"
              hidden={section !== 'flakes'}
            >
              <ShapePicker
                title="Форма снежинок"
                name="winter-shape"
                options={shapes}
                value={settings.shape}
                onChange={(shape) => update('shape', shape)}
                sample={(shape) => <SnowSample shape={shape} />}
              />
              <div className={styles.sliders}>
                {sliders.map(([key, name]) => {
                  const direction = key === 'direction';
                  const value = settings[key];
                  const valueText = direction
                    ? directionLabel(value)
                    : value + ' из 10';
                  return (
                    <div className={styles.slider} key={key}>
                      <label htmlFor={'winter-' + key}>{name}</label>
                      <span aria-hidden="true">
                        {direction ? valueText : value}
                      </span>
                      <input
                        id={'winter-' + key}
                        type="range"
                        min={direction ? -60 : 1}
                        max={direction ? 60 : 10}
                        step={direction ? 5 : 1}
                        value={value}
                        aria-valuetext={valueText}
                        onChange={(event) =>
                          update(key, Number(event.target.value))
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
            <div
              id="winter-panel-drifts"
              className={styles.body}
              role="tabpanel"
              aria-labelledby="winter-tab-drifts"
              hidden={section !== 'drifts'}
            >
              <div className={styles.drifts}>
                <label className={styles.driftToggle}>
                  <input
                    type="checkbox"
                    checked={drifts}
                    onChange={(event) => setDrifts(event.target.checked)}
                  />
                  Включить сугробы
                </label>
                <p>
                  Появятся через 20 секунд покоя. Прокрутите страницу, чтобы
                  стряхнуть снег.
                </p>
                {drifts && (
                  <div className={styles.driftOptions}>
                    <label className={styles.driftSetting}>
                      Где лежит снег
                      <select
                        value={settings.driftPlacement}
                        onChange={(event) =>
                          update(
                            'driftPlacement',
                            event.target.value as Placement
                          )
                        }
                      >
                        <option value="photo">На фото</option>
                        <option value="title">На названии</option>
                        <option value="cart">На кнопке корзины</option>
                        <option value="screen">Внизу экрана</option>
                      </select>
                    </label>
                    {settings.driftPlacement !== 'screen' && (
                      <ShapePicker
                        title="Форма сугробов"
                        name="winter-drift-shape"
                        options={driftChoices}
                        value={settings.driftShape}
                        onChange={(shape) => update('driftShape', shape)}
                        sample={(shape) => (
                          <DriftSample
                            shape={shape}
                            height={settings.driftHeight}
                          />
                        )}
                      />
                    )}
                    <label className={styles.driftSetting}>
                      Высота сугробов
                      <select
                        value={settings.driftHeight}
                        onChange={(event) =>
                          update('driftHeight', event.target.value)
                        }
                      >
                        <option value="low">Низкие</option>
                        <option value="medium">Средние</option>
                        <option value="high">Высокие</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      className={styles.previewDrifts}
                      disabled={paused}
                      onClick={() => {
                        closePanel();
                        showSnowdrifts();
                      }}
                    >
                      Показать сугробы сейчас
                    </button>
                  </div>
                )}
              </div>
            </div>
            <footer className={styles.actions}>
              <button
                type="button"
                className={styles.pause}
                onClick={() => setPaused(!paused)}
              >
                {paused ? (
                  <PlayArrowRounded fontSize="small" />
                ) : (
                  <PauseRounded fontSize="small" />
                )}
                {paused ? 'Продолжить' : 'Пауза'}
              </button>
              <button type="button" className={styles.reset} onClick={reset}>
                <RestartAltRounded fontSize="small" /> Сбросить
              </button>
            </footer>
          </section>
        )}
      </div>
    </>
  );
}
