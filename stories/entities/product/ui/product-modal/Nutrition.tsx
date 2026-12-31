import { useState } from 'react';
import { Typography } from '@/site/shared/ui/PageMaterial';
import type { ProductItem } from '../product-card/model/types';

const calories = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const grams = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const nutrients = [
  ['proteins', 'белки'],
  ['fats', 'жиры'],
  ['carbohydrates', 'углеводы'],
] as const;

interface NutritionProps {
  product: ProductItem;
  mobile: boolean;
  allergensUrl?: string;
  whole: boolean;
  onModeChange: (whole: boolean) => void;
  onClose: () => void;
}

export function Nutrition({
  product,
  mobile,
  allergensUrl,
  whole,
  onModeChange,
  onClose,
}: NutritionProps) {
  const [shadow, setShadow] = useState(false);
  const rows = product.rollsData?.length ? product.rollsData : [product];
  const many = rows.length > 1;
  const pizza = product.cat_id === '14';
  const canScale = rows.every(
    (item) => Number(item.weight ?? product.weight) > 0
  );
  const hasValues = rows.some(
    (item) => item.calories != null || item.nutrition
  );
  const link = allergensUrl && (
    <>
      Полное описание состава {mobile && 'всех '}блюд, калорийности и возможных
      аллергенов можно{' '}
      <a
        href={allergensUrl}
        target="_blank"
        rel="noreferrer"
        style={{ color: '#dd1a32' }}
      >
        скачать в формате PDF
      </a>
    </>
  );
  const modes = hasValues && canScale && (
    <div className="ValueModeButtons">
      {[false, true].map((mode) => (
        <button
          type="button"
          key={String(mode)}
          aria-pressed={mode === whole}
          className={`ValueModeBtn ItemTitleValue ${mode === whole ? 'active' : ''}`}
          onClick={() => onModeChange(mode)}
        >
          {mode ? 'на всё блюдо' : 'на 100 г'}
        </button>
      ))}
    </div>
  );
  const values = rows.map((item, index) => {
    const { nutrition } = item;
    const weight = Number(item.weight ?? product.weight);
    const amount = (value: number) => (whole ? (value * weight) / 100 : value);
    const finalRow = index === rows.length - 1;
    const ingredients =
      item.ingredients ??
      ('tmp_desc' in item ? item.tmp_desc : item.description);
    const composition = ingredients
      ? `Состав: ${ingredients}`
      : 'Состав не указан';
    return (
      <div
        key={`${item.id}-${index}`}
        className={
          mobile
            ? many
              ? 'ValueItem'
              : 'ValueItemOne'
            : `ValueItem ${finalRow ? 'valueItemLastLong' : ''}`
        }
        style={
          mobile && many
            ? {
                marginTop:
                  index === 0 ? '5.1282051282051vw' : '3.4188034188034vw',
              }
            : undefined
        }
      >
        {(!mobile || many) && (
          <div className={mobile ? 'itemIndex' : 'itemNumber'}>
            <span className="ItemDesk">{index + 1}.</span>
          </div>
        )}
        <div className="itemValueColumn">
          <div className="itemValueRowMain">
            <div className="ItemTitleSet">
              {mobile ? <span>{item.name}</span> : item.name}
            </div>
            {item.calories != null && (
              <div>
                <span className="ItemTitleStart">
                  {calories.format(amount(item.calories))}
                </span>
                <span className="ItemTitleValue">ккал</span>
              </div>
            )}
          </div>
          <div className="itemValueRow">
            <div className="ItemTitleValue">
              {mobile ? <span>{composition}</span> : composition}
            </div>
            <div>
              {nutrition ? (
                nutrients.map(([key, title]) => (
                  <div key={key}>
                    <span className="ItemTitleValue">{title}</span>
                    <span className="dot" />
                    <span className="ItemTitleValue">
                      {nutrition[key] == null
                        ? '—'
                        : `${grams.format(amount(nutrition[key]))} г`}
                    </span>
                  </div>
                ))
              ) : (
                <span className="ItemTitleValue">
                  Нет данных о пищевой ценности
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  });
  const note = pizza && (
    <div className={mobile ? 'ValueFootnoteMobile' : 'ValueFootnote'}>
      <Typography
        component="p"
        className={mobile ? 'ItemPizzaMobile' : 'ItemPizza'}
      >
        * Размер заготовки. После&nbsp;выпекания возможно изменение размера
        на&nbsp;1–2&nbsp;см.
      </Typography>
    </div>
  );

  if (mobile) {
    return (
      <div className="ContainerModalCardMobileValue">
        <button
          type="button"
          className="lineModalCardMobileValue story-modal-handle"
          aria-label="Закрыть таблицу"
          onClick={onClose}
        />
        <div className="TitleModalCardModileValue">
          <span>Пищевая ценность</span>
        </div>
        {link && (
          <div className="dop_text_value">
            <span>{link}</span>
          </div>
        )}
        {modes}
        {many && <div className="lineModalCardMobileValue2" />}
        <div className="ValueScrollBoundary" aria-hidden="true">
          {shadow && <div className="blockShadowModalCardItemValue" />}
        </div>
        <div
          className="ContainerValue"
          style={
            many
              ? undefined
              : {
                  marginRight: '6.8376068376068vw',
                  marginBottom: pizza
                    ? '6.8376068376068vw'
                    : '17.094017094017vw',
                }
          }
        >
          <div
            className="ItemModalCardMobileValue"
            style={{ overflowY: 'auto' }}
            onScroll={(event) => setShadow(event.currentTarget.scrollTop > 0)}
          >
            <div className={many ? 'ListValue' : 'ListValueOne'}>{values}</div>
          </div>
        </div>
        {note}
      </div>
    );
  }
  return (
    <div className="FirstItem">
      <div className="Table">
        <div className="Title">
          <Typography variant="h5" component="h2" className="ItemTitleSet">
            Таблица пищевой ценности
          </Typography>
          {link && (
            <div className="ValueTitle">
              <Typography
                variant="h5"
                component="h2"
                className="ItemTitleValue"
              >
                {link}
              </Typography>
            </div>
          )}
          {modes}
        </div>
        <div className="List">{values}</div>
        {note}
      </div>
    </div>
  );
}
