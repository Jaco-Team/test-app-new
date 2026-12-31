import { useState } from 'react';
import { Grid, Typography } from '@mui/material';
import { sanitizeHtml } from '@/utils/sanitizeHtml';
import type { Promotion } from '../../model/fixtures';
import { PromotionProducts } from './PromotionProducts';
import './BannerFullPC.scss';

export interface PromotionActions {
  city: string;
  counts: Record<string, number>;
  onSelect: (slug: string) => void;
  onApply: (code: string) => boolean;
  onQuantityChange: (id: string, n: number) => void;
}

interface PromotionDetailProps extends PromotionActions {
  promotion: Promotion;
  mobile: boolean;
  standalone?: boolean;
}

function Terms({ promotion, onApply }: Pick<PromotionDetailProps, 'promotion' | 'onApply'>) {
  const { text } = promotion;
  const promoCode = promotion.info ? undefined : promotion.promoCode;
  const [result, setResult] = useState<boolean | null>(null);
  // Сохраняем исходную разметку и даём применить выделенный в тексте промокод.
  const markup = sanitizeHtml(text).replace(/<strong>(\s*)([А-ЯЁ]+)(\s*)<\/strong>/gu,
    (match, space, code, trailing) => code === promoCode
      ? `${space}<button type="button" class="offer-code" aria-label="Применить промокод ${code}">${code}</button>${trailing}`
      : match
  );
  return (
    <>
      <Grid
        className="FullText"
        onClick={(event) => {
          if (promoCode && event.target instanceof HTMLButtonElement && event.target.classList.contains('offer-code')) {
            setResult(onApply(promoCode));
          }
        }}
        dangerouslySetInnerHTML={{ __html: markup }}
      />
      {result !== null && (
        <p role="status">{result ? 'Промокод активирован' : 'Не удалось применить промокод'}</p>
      )}
    </>
  );
}

export function BannerFullPC({
  promotion, standalone, city, mobile, onSelect, onApply, counts, onQuantityChange,
}: PromotionDetailProps) {
  const { slug, title, img, mobileImg, info } = promotion;
  // Как в dataForActia, у скидки нет списка, у подарков и спеццен свои наборы блюд.
  const items = !info ? promotion.items : info.promo_action === 2 ? info.items_add
    : info.promo_action === 3 ? info.items_on_price : [];
  const [applied, setApplied] = useState<boolean>();
  const cityPath = city === 'Самара' ? 'samara' : 'togliatti';
  const Heading = standalone ? 'h1' : 'h2';
  const picture = (
    <picture>
      <source media="(max-width: 667px)" srcSet={mobileImg} />
      <img alt={title} src={img} width={mobile ? 1000 : 3700} height={mobile ? 500 : 1000} loading="lazy" />
    </picture>
  );
  const description = (
    <Grid className={mobile ? 'FirstItemMobile' : 'SecondItem'}>
      {mobile
        ? <Typography className="title" variant="h5" component={Heading}>{title}</Typography>
        : <Heading>{title}</Heading>}
      <Terms promotion={promotion} onApply={onApply} />
    </Grid>
  );
  const composition = (
    <Grid className={mobile ? 'SecondItemMobile' : 'FirstItem'}>
      {!!items.length && (
        <Typography variant="h5" component={standalone ? 'h2' : 'h3'} className={mobile ? 'itemTitle' : 'title'}>
          Состав
        </Typography>
      )}
      <PromotionProducts city={city} items={items} mobile={mobile} counts={counts}
        gift={info?.promo_action === 2} onQuantityChange={onQuantityChange} />
      {info?.name && (
        <div className="containerBTN">
          <button type="button" onClick={() => setApplied(onApply(info.name))}>Воспользоваться акцией</button>
          {applied !== undefined && (
            <p role={applied ? 'status' : 'alert'}>{applied ? 'Промокод активирован' : 'Не удалось применить промокод «' + info.name + '».'}</p>
          )}
        </div>
      )}
    </Grid>
  );

  return (
    <Grid container component="article" id={slug} className={mobile ? 'containerAcciaMobile' : 'containerAccia'}>
      <a
        className="offer-link" href={standalone ? `/${cityPath}/akcii` : `/${cityPath}/akcii/${slug}`}
        aria-label={standalone ? 'Все акции' : undefined}
        onClick={(event) => { event.preventDefault(); onSelect(standalone ? '' : slug); }}
      >
        {picture}
      </a>
      <Grid className={mobile ? 'DescItemMobile' : 'DescItem'}>
        {mobile ? description : composition}
        {mobile ? composition : description}
      </Grid>
    </Grid>
  );
}
