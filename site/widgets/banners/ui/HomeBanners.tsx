import type { Swiper } from 'swiper';
import { useMemo } from 'react';
import { BannerCarousel } from '@/storefront/widgets/home/ui/banner-list/BannerCarousel';
import { useHomeStore } from '@/site/entities/session';
import { getPromotionMedia } from '@/site/features/promotion/model/promotionData';
import { reachGoal } from '@/site/shared/analytics/metrika';

export default function HomeBanners({
  city,
  mobile,
}: {
  city: string;
  mobile: boolean;
}) {
  const banners = useHomeStore((state) =>
    !state.bannersCity || state.bannersCity === city ? state.bannerList : null
  );
  const active = useHomeStore((state) => state.activeSlider);

  const slides = useMemo(
    () =>
      (banners ?? []).flatMap((item) => {
        if (Number(item.is_active_home) !== 1) return [];
        const media = getPromotionMedia(item);
        if (!media) return [];
        return [
          {
            ...media,
            id: String(item.id),
            title: item.title || item.name || '',
            type_illustration: item.type_illustration,
            source: item,
          },
        ];
      }),
    [banners]
  );

  function openBanner({ source }: (typeof slides)[number], swiper: Swiper) {
    useHomeStore.getState().setActiveBanner(true, source, swiper);
    window.ymDataLayer?.push({
      ecommerce: {
        promoClick: {
          promotions: [
            {
              id: source.id,
              name: source.title,
              creative: source.name,
              position: 1,
            },
          ],
        },
      },
    });
    reachGoal('open_banner', { akcia_name: source.title });
  }

  if (!slides.length) {
    // Фиксированная шапка не должна перекрывать H1 в городе без баннера.
    return (
      <div
        aria-hidden
        className={
          mobile
            ? 'BannerMobile home-banners-empty'
            : 'BannerPC home-banners-empty'
        }
      />
    );
  }
  return (
    <BannerCarousel
      bannerList={slides}
      paused={!active}
      onSelect={openBanner}
    />
  );
}
