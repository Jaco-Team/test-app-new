import Link from 'next/link';
import Grid from '@mui/material/Grid';
import { ArrowRightMobile } from '@/ui/Icons.js';

import { useFooterStore } from '@/components/store.js';
import { reachGoal } from '@/utils/metrika';

export default function DocumentPageMobile({ cityName }) {
  const [links] = useFooterStore((state) => [state.links]);

  const goToPage = (page) => {
    reachGoal('Клик в шапке ' + page);
  };

  const handleClick = () => {
    reachGoal('health_reminder');
  };

  return (
    <Grid
      className="pageDocumentMobile"
      sx={{ display: { xs: 'flex', md: 'flex', sm: 'none' } }}
    >
      <div className="containerDocumentMobile">
        <div className="listDocumentMobile">
          <Link
            href={'/' + cityName + '/about'}
            onClick={() => goToPage('О компании')}
          >
            <div className="linkDocumentMobile">
              <span>О компании</span>
              <ArrowRightMobile />
            </div>
          </Link>
          <Link
            href={'/' + cityName + '/jobs'}
            onClick={() => goToPage('Вакансии')}
          >
            <div className="linkDocumentMobile">
              <span>Вакансии</span>
              <ArrowRightMobile />
            </div>
          </Link>
          <Link
            href={'/' + cityName + '/publichnaya-oferta'}
            onClick={() => goToPage('Публичная оферта')}
          >
            <div className="linkDocumentMobile">
              <span>Публичная оферта</span>
              <ArrowRightMobile />
            </div>
          </Link>
          <Link
            href={'/' + cityName + '/politika-konfidencialnosti'}
            onClick={() => goToPage('Политика')}
          >
            <div className="linkDocumentMobile">
              <span>Политика конфиденциальности</span>
              <ArrowRightMobile />
            </div>
          </Link>
          <Link
            href={'/' + cityName + '/instpayorders'}
            onClick={() => goToPage('Правила оплаты')}
          >
            <div className="linkDocumentMobile">
              <span>Правила оплаты</span>
              <ArrowRightMobile />
            </div>
          </Link>
          <Link href={'/' + cityName + '/legal'}>
            <div className="linkDocumentMobile">
              <span>Согласие на обработку персональных данных</span>
              <ArrowRightMobile />
            </div>
          </Link>
          <Link href={'/' + cityName + '/poluchateli_pd'}>
            <div className="linkDocumentMobile">
              <span>Получатели персональных данных</span>
              <ArrowRightMobile />
            </div>
          </Link>
          <Link href={'/' + cityName + '/politika-legal'}>
            <div className="linkDocumentMobile">
              <span>Политика в отношении обработки метрических данных</span>
              <ArrowRightMobile />
            </div>
          </Link>

          <Link
            href={links?.link_allergens ?? links}
            target="_blank"
            onClick={() => goToPage('Пищевая ценность')}
          >
            <div className="linkDocumentMobile">
              <span>Калорийность, состав, БЖУ</span>
              <ArrowRightMobile />
            </div>
          </Link>

          <Link
            href={'/' + cityName + '/pamiatka_po_sohraneniiu_zdorovia'}
            onClick={handleClick}
          >
            <div className="linkDocumentMobile">
              <span>Памятка по сохранению здоровья</span>
              <ArrowRightMobile />
            </div>
          </Link>

          <Link
            href={
              '/' + cityName + '/sroki_godnosti_i_usloviia_hraneniia_gotovyh_bliud'
            }
            onClick={() =>
              goToPage('Сроки годности и условия хранения готовых блюд')
            }
          >
            <div className="linkDocumentMobile">
              <span>Сроки годности и условия хранения готовых блюд</span>
              <ArrowRightMobile />
            </div>
          </Link>
        </div>
      </div>
    </Grid>
  );
}
