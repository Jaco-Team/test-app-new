import { sampleGroups, tags, page } from '@stories/entities/product/model/fixtures';
import { allergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import { banners } from '@stories/widgets/home/ui/banner-list/banners';

export const homeFixture = {
  groups: sampleGroups,
  tags,
  allergensUrl,
  // Выдача корзины при заказе пиццы. На сайте рекомендации рассчитываются сервером.
  cartRecommendationIds: ['83', '131', '172', '48', '211', '122'],
  banners,
  city: 'Тольятти',
  page,
};
