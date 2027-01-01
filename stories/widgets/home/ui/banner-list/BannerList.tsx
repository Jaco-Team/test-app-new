import { useState } from 'react';
import { PromoModal, type BannerActions } from '../banner-modal/PromoModal';
import type { Banner } from '@/storefront/widgets/home/ui/banner-list/model/types';
import { BannerCarousel } from '@/storefront/widgets/home/ui/banner-list/BannerCarousel';
import './BannerList.scss';

export function BannerList({
  bannerList = [],
  paused,
  ...actions
}: { bannerList?: Banner[]; paused?: boolean } & BannerActions) {
  const [selected, setSelected] = useState<Banner | null>(null);
  return (
    <>
      <BannerCarousel
        bannerList={bannerList}
        paused={paused || Boolean(selected)}
        onSelect={setSelected}
      />
      {selected && (
        <PromoModal
          {...actions}
          banner={selected}
          isOpen
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
