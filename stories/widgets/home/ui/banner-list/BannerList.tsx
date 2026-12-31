import { useCallback, useEffect, useRef, useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import type { Swiper as SwiperInstance } from 'swiper';
import { ArrowIcon, NextIcon } from '@/ui/Icons';
import { useHomeMobileLayout } from '@/utils/useHomeMobileLayout';
import { Autoplay, A11y, Navigation, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import { PromoModal, type BannerActions } from '../banner-modal/PromoModal';
import type { Banner } from './model/types';
import { BannerMedia } from './BannerMedia';
import './BannerList.scss';

export function BannerList({ bannerList = [], paused, ...actions }: { bannerList?: Banner[]; paused?: boolean } & BannerActions) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<string>();
  const current = bannerList[index];
  const video = current?.type_illustration === 'video' && failed !== current.id;
  const unavailable = useCallback(() => setFailed(current?.id), [current?.id]);
  const [selected, setSelected] = useState<Banner | null>(null);
  const mobile = useHomeMobileLayout();
  const allowMotion = !useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true });
  const slider = useRef<SwiperInstance | null>(null);
  const prevRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLDivElement>(null);
  const multiple = bannerList.length > 1;
  useEffect(() => {
    const swiper = slider.current;
    if (!swiper || swiper.destroyed || !multiple) return;
    if (selected || paused || video || !allowMotion) swiper.autoplay.stop();
    else if (!swiper.autoplay.running) swiper.autoplay.start();
  }, [selected, paused, video, mobile, multiple, allowMotion]);

  if (!bannerList.length) return null;
  const arrows = multiple && !mobile;

  return (
    <section className="home-banners" aria-label="Специальные предложения">
      <div className={mobile ? 'BannerMobile' : 'BannerPC BannerFontPC'}>
      <Swiper
        onSwiper={(swiper) => { slider.current = swiper; setIndex(swiper.realIndex); }}
        onSlideChange={swiper => setIndex(swiper.realIndex)}
        key={String(mobile) + String(allowMotion) + bannerList.map(({ id }) => id).join(',')}
        modules={[Autoplay, Navigation, Pagination, A11y]}
        autoplay={multiple && allowMotion && {
          delay: 5000, disableOnInteraction: false, pauseOnMouseEnter: true,
        }}
        slidesPerView={1}
        loop={multiple}
        speed={allowMotion ? (mobile ? 300 : 2500) : 0}
        navigation={arrows ? { prevEl: null, nextEl: null } : false}
        onBeforeInit={(swiper) => {
          if (arrows && typeof swiper.params.navigation === 'object') {
            swiper.params.navigation.prevEl = prevRef.current;
            swiper.params.navigation.nextEl = nextRef.current;
          }
        }}
        pagination={multiple && { clickable: true }}
        allowTouchMove={multiple}
        a11y={{
          prevSlideMessage: 'Предыдущий баннер',
          nextSlideMessage: 'Следующий баннер',
          paginationBulletMessage: 'Показать баннер {{index}}',
        }}
      >
        {bannerList.map((banner) => (
          <SwiperSlide key={banner.id}>
            {({ isActive }) => (
              <button
                type="button"
                className="home-banners__open"
                tabIndex={isActive ? 0 : -1}
                aria-label={banner.title}
                onClick={() => setSelected(banner)}
              >
                <BannerMedia banner={banner} mobile={mobile} active={isActive} paused={paused || Boolean(selected)}
                  onUnavailable={unavailable}
                  onEnded={() => { if (multiple && !selected && !paused) slider.current?.slideNext(); }} />
              </button>
            )}
          </SwiperSlide>
        ))}
        {arrows && <div ref={prevRef} className="swiper-button-prev"><ArrowIcon /></div>}
        {arrows && <div ref={nextRef} className="swiper-button-next"><NextIcon /></div>}
      </Swiper>
      </div>
      {selected && (
        <PromoModal {...actions} banner={selected} isOpen onClose={() => setSelected(null)} />
      )}
    </section>
  );
}
